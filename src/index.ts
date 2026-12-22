import Resolver from '@forge/resolver';
import { route } from '@forge/api';
import type { Check, Reading, Role } from './lib/types';
import { answerLabel, gateResult, hashText, parseAnswers, parseSituations, reveal } from './lib/logic';
import { adfToText, withAgreement, withoutAgreement } from './lib/adf';
import { clearCheck, getCheck, getReading, listChecks, listReadings, saveCheck, saveReading } from './lib/store';
import { getIssue, jira, me, UserError, type Issue } from './lib/jira';
import { gateState, setGate } from './lib/gate';
import { SAMPLE_AI, SAMPLE_DESCRIPTION, SAMPLE_READERS, SAMPLE_SITUATIONS, SAMPLE_SUMMARY } from './lib/sample';

const now = () => new Date().toISOString();
const ROLES: Role[] = ['product', 'engineering', 'qa', 'design'];
const r = new Resolver();

/** Errors meant for people come back as data; anything else is logged and hidden. */
const define = (name: string, fn: (payload: any, ctx: any) => Promise<any>) =>
  r.define(name, async ({ payload, context }: any) => {
    try { return { ok: true, data: await fn(payload ?? {}, context) }; } catch (e: any) {
      if (e instanceof UserError) return { ok: false, error: e.message };
      console.error(name, e?.stack ?? e);
      return { ok: false, error: 'Something went wrong in Face Up. Try again.' };
    }
  });

const issueRef = (payload: any, ctx: any) => {
  const ref = payload.issue ?? ctx.extension?.issue?.key;
  if (!ref) throw new UserError('Open a ticket first.');
  return String(ref);
};
const requireCheck = async (issue: Issue) => {
  const check = await getCheck(issue.id);
  if (!check) throw new UserError('This ticket has not been checked yet.');
  return check;
};

/** What the browser may see. Until the cards are turned over it gets names only, never anybody else's answers. */
async function board(issue: Issue, accountId: string) {
  const check = await getCheck(issue.id);
  const head = { issue: { id: issue.id, key: issue.key, summary: issue.summary, statusCategory: issue.statusCategory }, me: accountId };
  if (!check) return { ...head, check: null };
  const readings = check.readings ?? await listReadings(issue.id, accountId);
  const faceDown = check.status === 'reading';
  return { ...head, check: {
    ...check,
    stale: check.status === 'agreed' && hashText(issue.text) !== check.textHash,
    readings: readings.map(({ answers, ...rest }) => (faceDown && rest.readerId !== accountId ? rest : { ...rest, answers })),
  } };
}

define('board', async (p, ctx) => board(await getIssue(issueRef(p, ctx)), ctx.accountId));

define('submitReading', async (p, ctx) => {
  const issue = await getIssue(issueRef(p, ctx));
  const check = await requireCheck(issue);
  if (check.status !== 'reading') throw new UserError('The cards are already turned over, so new answers cannot be added.');
  if (!ROLES.includes(p.role)) throw new UserError('Pick your role first.');
  const { answers, errors } = parseAnswers(p.answers, check.situations);
  if (errors.length) throw new UserError('Answer every situation first.');
  const user = await me();
  await saveReading(issue.id, { readerId: ctx.accountId, name: user.displayName, avatar: user.avatarUrls?.['48x48'], role: p.role, answers, at: now() });
  return board(issue, ctx.accountId);
});

async function writeAgreement(issue: Issue, check: Check): Promise<Check> {
  await jira(route`/rest/api/3/issue/${issue.id}`, { method: 'PUT', body: { fields: { description: withAgreement(issue.description, check.situations) } } });
  return { ...check, textHash: hashText(issue.text) };
}

define('reveal', async (p, ctx) => {
  const issue = await getIssue(issueRef(p, ctx));
  const check = await requireCheck(issue);
  if (check.status !== 'reading') return board(issue, ctx.accountId);
  const readings = await listReadings(issue.id, ctx.accountId);
  if (!readings.some((x) => x.readerId === ctx.accountId)) throw new UserError('Answer first, so the other readings cannot influence yours.');
  if (readings.length < 2) throw new UserError('At least two readings are needed before the cards can turn over.');
  let next = reveal(check, readings, now());
  if (next.status === 'agreed') next = await writeAgreement(issue, next);
  await saveCheck(next);
  return board(issue, ctx.accountId);
});

define('decide', async (p, ctx) => {
  const issue = await getIssue(issueRef(p, ctx));
  const check = await requireCheck(issue);
  if (check.status === 'reading') throw new UserError('Turn the cards over first.');
  const s = check.situations.find((x) => x.id === p.situationId);
  if (!s) throw new UserError('That situation no longer exists.');
  const { answers, errors } = parseAnswers({ [s.id]: p.answer }, [s]);
  if (errors.length) throw new UserError('Choose an answer first.');
  const user = await me();
  const decision = { optionId: answers[s.id], label: answerLabel(s, answers[s.id]), reason: String(p.reason ?? '').trim().slice(0, 240) || undefined, by: user.displayName, at: now() };
  const situations = check.situations.map((x) => (x.id === s.id ? { ...x, decision } : x));
  let next: Check = { ...check, situations, aiAfter: undefined };
  if (situations.every((x) => x.decision)) next = await writeAgreement(issue, { ...next, status: 'agreed', agreedAt: now() });
  await saveCheck(next);
  return board(await getIssue(issue.id), ctx.accountId);
});

define('startOver', async (p, ctx) => {
  const issue = await getIssue(issueRef(p, ctx));
  const cleaned = withoutAgreement(issue.description);
  if ((issue.description?.content?.length ?? 0) !== cleaned.content!.length) {
    await jira(route`/rest/api/3/issue/${issue.id}`, { method: 'PUT', body: { fields: { description: cleaned } } });
  }
  await clearCheck(issue.id);
  return board(issue, ctx.accountId);
});

// ---- Home page ----

define('home', async (_p, ctx) => {
  const checks = await listChecks();
  let visible: Record<string, { summary: string; jiraStatus: string }> = {};
  if (checks.length) {
    const ids = checks.slice(0, 100).map((c) => c.issueId).join(',');
    const found = await jira(route`/rest/api/3/search/jql`, { method: 'POST', body: { jql: `id in (${ids})`, fields: ['summary', 'status'], maxResults: 100 } });
    visible = Object.fromEntries(found.issues.map((i: any) => [i.id, { summary: i.fields.summary, jiraStatus: i.fields.status.name }]));
  }
  const projects = await jira(route`/rest/api/3/project/search?maxResults=50&orderBy=name&typeKey=software`);
  const perms = await jira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  return {
    me: ctx.accountId, admin: Boolean(perms.permissions?.ADMINISTER?.havePermission),
    projects: projects.values.map((x: any) => ({ id: x.id, key: x.key, name: x.name })),
    checks: checks.filter((c) => visible[c.issueId]).map((c) => {
      const split = c.readings ? c.situations.filter((s) => !s.decision?.unanimous).length : null;
      return { key: c.issueKey, status: c.status, situations: c.situations.length, split, createdAt: c.createdAt, ...visible[c.issueId] };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
});

define('gateState', async (p) => gateState(String(p.projectId)));
define('setGate', async (p) => setGate(String(p.projectId), Boolean(p.on)));

async function ensureDemoProject() {
  const found = await jira(route`/rest/api/3/project/search?query=${'Face Up demo'}`);
  const existing = found.values.find((x: any) => x.name === 'Face Up demo');
  if (existing) return existing;
  const user = await me();
  for (const key of ['FACE', 'FACEUP', 'FACEUPDEMO']) {
    try {
      return await jira(route`/rest/api/3/project`, { method: 'POST', body: {
        key, name: 'Face Up demo', projectTypeKey: 'software', leadAccountId: user.accountId, assigneeType: 'UNASSIGNED',
        projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-kanban-classic',
      } });
    } catch (e) { if (key === 'FACEUPDEMO') throw e; }
  }
}

/** One click for a first try: its own project, the gate switched on, and a ticket that is waiting for you. */
define('setupDemo', async (p) => {
  const { id } = await ensureDemoProject();
  const project = await jira(route`/rest/api/3/project/${id}`);
  const gate = await setGate(project.id, true);
  const type = project.issueTypes.find((t: any) => t.name === 'Story') ?? project.issueTypes.find((t: any) => !t.subtask && t.name !== 'Epic');
  const created = await jira(route`/rest/api/3/issue`, { method: 'POST', body: { fields: { project: { id: project.id }, issuetype: { id: type.id }, summary: SAMPLE_SUMMARY, description: SAMPLE_DESCRIPTION } } });
  if (!p.blank && SAMPLE_SITUATIONS.length) {
    const issue = await getIssue(created.id);
    const at = now();
    const readers: Reading[] = SAMPLE_READERS.map((x) => ({ readerId: x.id, name: x.name, role: x.role, answers: x.answers, at, sample: true }));
    readers.push({ readerId: 'ai', name: 'Coding agent', role: 'ai', answers: SAMPLE_AI, at, recorded: true });
    await Promise.all(readers.map((x) => saveReading(issue.id, x)));
    await saveCheck({ issueId: issue.id, issueKey: issue.key, status: 'reading', situations: SAMPLE_SITUATIONS, textHash: hashText(issue.text), createdAt: at, sample: true });
  }
  return { key: created.key, gateOn: gate.on };
});

export const resolver = r.getDefinitions();

// ---- Workflow gate ----

export async function gate(args: any) {
  try {
    const check = await getCheck(String(args.issue.id));
    const current = check?.status === 'agreed' ? hashText((await getIssue(String(args.issue.id), 'app')).text) : undefined;
    return gateResult(check, current);
  } catch (e: any) {
    // A fault in Face Up must never freeze somebody's board.
    console.error('gate', e?.stack ?? e);
    return { result: true };
  }
}

// ---- Actions, shared by the Rovo agent and the MCP server ----

const action = (fn: (issue: Issue, payload: any) => Promise<any>) => async (payload: any) => {
  try {
    const key = String(payload.issueKey ?? '').trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(key)) return { error: 'issueKey must look like PAY-12.' };
    return await fn(await getIssue(key), payload);
  } catch (e: any) {
    if (e instanceof UserError) return { error: e.message };
    console.error('action', e?.stack ?? e);
    return { error: 'Face Up could not do that. Try again.' };
  }
};

export const getTicketAction = action(async (issue) => {
  const full = await jira(route`/rest/api/3/issue/${issue.id}?fields=comment,issuelinks,labels,parent`);
  return {
    key: issue.key, title: issue.summary, description: adfToText(issue.description),
    comments: (full.fields.comment?.comments ?? []).slice(-15).map((c: any) => ({ author: c.author?.displayName, text: adfToText(c.body).trim() })),
    parent: full.fields.parent ? `${full.fields.parent.key} ${full.fields.parent.fields?.summary}` : undefined,
    linked: (full.fields.issuelinks ?? []).map((l: any) => { const o = l.outwardIssue ?? l.inwardIssue; return `${o.key} ${o.fields?.summary}`; }),
  };
});

export const saveSituationsAction = action(async (issue, payload) => {
  const existing = await getCheck(issue.id);
  if (existing && existing.status !== 'reading') return { error: 'The team already turned the cards over on this ticket. They must start over in Face Up before new situations can be saved.' };
  if (existing && (await listReadings(issue.id)).some((x) => x.role !== 'ai')) return { error: 'People have already answered the current situations, so they cannot be replaced.' };
  const { situations, errors } = parseSituations(String(payload.situationsJson ?? ''), issue.text);
  if (errors.length) return { saved: false, errors };
  await saveCheck({ issueId: issue.id, issueKey: issue.key, status: 'reading', situations, textHash: hashText(issue.text), createdAt: now() });
  return { saved: true, count: situations.length };
});

export const getSituationsAction = action(async (issue) => {
  const check = await getCheck(issue.id);
  if (!check) return { error: 'No situations are saved for this ticket yet.' };
  return { key: issue.key, ticketText: adfToText(issue.description), situations: check.situations.map(({ id, title, situation, options }) => ({ id, title, situation, options })) };
});

export const submitAiAction = action(async (issue, payload) => {
  const check = await getCheck(issue.id);
  if (!check) return { error: 'No situations are saved for this ticket yet.' };
  if (check.status === 'revealed') return { error: 'The cards are turned over. Wait until the team has settled every difference.' };
  const { answers, errors } = parseAnswers(payload.answersJson, check.situations);
  if (errors.length) return { saved: false, errors };
  if (check.status === 'agreed') await saveCheck({ ...check, aiAfter: { answers, at: now() } });
  else await saveReading(issue.id, { readerId: 'ai', name: 'Coding agent', role: 'ai', answers, at: now() });
  return { saved: true };
});

export const getAgreedAction = action(async (issue) => {
  const check = await getCheck(issue.id);
  if (!check) return { key: issue.key, agreed: false, note: 'Nobody has checked how the team reads this ticket. Do not guess: ask the team to open Face Up first.' };
  const settled = check.situations.filter((s) => s.decision).map((s) => ({ situation: s.situation, behavior: s.decision!.label, why: s.decision!.reason, decidedBy: s.decision!.by }));
  const stale = hashText(issue.text) !== check.textHash;
  return {
    key: issue.key, title: issue.summary, agreed: check.status === 'agreed' && !stale, behavior: settled,
    stillOpen: check.situations.filter((s) => !s.decision).map((s) => s.situation),
    note: stale ? 'The ticket changed after the team agreed. Ask them to read it again.' : check.status === 'agreed' ? 'Build exactly this.' : 'Not settled yet. Do not build the open situations.',
  };
});
