import { getAppContext, route } from '@forge/api';
import { jira } from './jira';

const RULE = 'forge:expression-validator';
const isGate = (v: any) => v.ruleKey === RULE && String(v.parameters?.key ?? '').endsWith('/static/faceup-gate');

function gateKey() {
  const { appAri, environmentAri } = getAppContext() as any;
  const app = String(appAri?.appId ?? String(appAri).split('/').pop());
  const env = String(environmentAri?.environmentId ?? String(environmentAri).split('/').pop());
  return `ari:cloud:ecosystem::extension/${app}/${env}/static/faceup-gate`;
}

async function readWorkflows(projectId: string) {
  const project = await jira(route`/rest/api/3/project/${projectId}`);
  const pairs = project.issueTypes.filter((t: any) => !t.subtask).map((t: any) => ({ projectId: project.id, issueTypeId: t.id }));
  const res = await jira(route`/rest/api/3/workflows`, { method: 'POST', body: { projectAndIssueTypes: pairs } });
  const category = new Map<string, string>(res.statuses.map((s: any) => [s.statusReference, s.statusCategory]));
  const startsWork = (t: any) => category.get(t.toStatusReference) === 'IN_PROGRESS' && t.type !== 'INITIAL';
  return { res, startsWork };
}

export async function gateState(projectId: string) {
  const { res, startsWork } = await readWorkflows(projectId);
  const ts = res.workflows.flatMap((w: any) => w.transitions.filter(startsWork));
  return { on: ts.length > 0 && ts.every((t: any) => (t.validators ?? []).some(isGate)), transitions: ts.length, workflows: res.workflows.map((w: any) => w.name) };
}

/** Adds or removes the validator on every transition that moves work into an in-progress status. Other rules stay untouched. */
export async function setGate(projectId: string, on: boolean) {
  const { res, startsWork } = await readWorkflows(projectId);
  for (const w of res.workflows) {
    if (w.isEditable === false) continue;
    const refs = new Set(w.statuses.map((s: any) => s.statusReference));
    const transitions = w.transitions.map((t: any) => {
      if (!startsWork(t)) return t;
      const others = (t.validators ?? []).filter((v: any) => !isGate(v));
      const rule = { ruleKey: RULE, parameters: { key: gateKey(), config: '{}', id: crypto.randomUUID(), disabled: 'false', tag: '' } };
      return { ...t, validators: on ? [...others, rule] : others };
    });
    await jira(route`/rest/api/3/workflows/update`, { method: 'POST', body: {
      statuses: res.statuses.filter((s: any) => refs.has(s.statusReference)).map(({ id, name, description, statusCategory, statusReference }: any) => ({ id, name, description: description ?? '', statusCategory, statusReference })),
      workflows: [{ id: w.id, version: w.version, description: w.description ?? '', startPointLayout: w.startPointLayout, loopedTransitionContainerLayout: w.loopedTransitionContainerLayout,
        statuses: w.statuses.map(({ statusReference, layout, properties, approvalConfiguration }: any) => ({ statusReference, layout, properties: properties ?? {}, ...(approvalConfiguration ? { approvalConfiguration } : {}) })), transitions }],
    } });
  }
  return gateState(projectId);
}
