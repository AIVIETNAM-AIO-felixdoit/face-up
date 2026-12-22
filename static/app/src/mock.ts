// Local preview data for `npm run dev`. It is not part of the production bundle.
import { groupReadings, reveal, answerLabel } from '../../../src/lib/logic.ts';
const q = new URLSearchParams(location.search);
const situations: any[] = [
  { id: 's1', title: 'Yearly plan, cancelled early', situation: 'A customer pays $120 for a year and cancels after 3 months. What happens?', quote: 'Customers are only charged for what they use.', options: [
    { id: 'a', label: 'Access runs to the end of the year. No money back.' }, { id: 'b', label: 'Access ends today. $90 goes back for the 9 unused months.' },
    { id: 'c', label: 'Access runs to the end of the year, and $90 goes back too.' }, { id: 'd', label: 'Access ends today. No money back.' }] },
  { id: 's2', title: 'Coming back later', situation: 'A customer cancels in March and signs up again in November. What do they see?', quote: 'Customer data is kept in case they come back.', options: [
    { id: 'a', label: 'Everything exactly as they left it.' }, { id: 'b', label: 'An empty account, because data is kept for 90 days.' }] },
];
const P = (id: string, name: string, role: string, s1: string) => ({ readerId: id, name, role, answers: { s1, s2: 'a' }, at: '1', sample: true });
let readings: any[] = [P('pm', 'Maya', 'product', 'a'), P('qa', 'Tom', 'qa', 'c'), { ...P('ai', 'Coding agent', 'ai', 'd'), sample: false, recorded: true }];
let check: any = q.get('phase') === 'none' ? null : { issueId: '1', issueKey: 'FACE-1', status: 'reading', situations, createdAt: '1', textHash: '' };
if (['revealed', 'agreed'].includes(q.get('phase') ?? '')) { readings.push({ ...P('me', 'You', 'engineering', 'b'), sample: false }); check = reveal(check, readings, '2'); }
if (q.get('phase') === 'agreed') { check.status = 'agreed'; check.situations[0].decision = { optionId: 'a', label: situations[0].options[0].label, reason: 'Matches what we sell on the pricing page.', by: 'You', at: '3' }; if (q.get('after')) check.aiAfter = { answers: { s1: 'a', s2: 'a' }, at: '4' }; }
const subs = new Set<() => void>(); const ping = () => subs.forEach((f) => f());
const board = () => ({ issue: { id: '1', key: 'FACE-1', summary: 'Customers can cancel their plan anytime', statusCategory: 'new' }, me: 'me', check: check && { ...check, stale: false, readings: check.readings ?? readings.map((r) => r.readerId === 'me' ? r : { ...r, answers: undefined }) } });
export const context = () => ({ extension: { type: q.get('view') === 'context' ? 'jira:issueContext' : q.get('view') === 'home' ? 'jira:globalPage' : 'jira:issuePanel', issue: { key: 'FACE-1' } } });
export const onChange = (cb: () => void) => { subs.add(cb); return () => subs.delete(cb); };
export const rovo = async (_: string) => { setTimeout(() => { if (!check) check = { issueId: '1', issueKey: 'FACE-1', status: 'reading', situations }; else check.aiAfter = { answers: { s1: check.situations[0].decision.optionId, s2: 'a' }, at: '4' }; ping(); }, 1500); };
export async function invoke(name: string, p: any): Promise<any> {
  await new Promise((r) => setTimeout(r, 150)); const ok = (data: any) => ({ ok: true, data });
  if (name === 'submitReading') { readings = [...readings.filter((r) => r.readerId !== 'me'), { readerId: 'me', name: 'You', role: p.role, answers: p.answers, at: '2' }]; return ok(board()); }
  if (name === 'reveal') { check = reveal(check, readings, '2'); return ok(board()); }
  if (name === 'decide') { const s = check.situations.find((x: any) => x.id === p.situationId); s.decision = { optionId: p.answer, label: answerLabel(s, p.answer), reason: p.reason, by: 'You', at: '3' }; if (check.situations.every((x: any) => x.decision)) check.status = 'agreed'; return ok(board()); }
  if (name === 'startOver') { check = null; return ok(board()); }
  if (name === 'home') return ok({ me: 'me', admin: true, projects: [{ id: '1', key: 'PAY', name: 'Payments' }], checks: q.get('empty') ? [] : [
    { key: 'FACE-1', status: 'agreed', situations: 2, split: 1, summary: 'Customers can cancel their plan anytime', jiraStatus: 'In Progress', createdAt: '3' }, { key: 'PAY-12', status: 'revealed', situations: 3, split: 2, summary: 'Send a receipt after every payment', jiraStatus: 'To Do', createdAt: '2' }, { key: 'PAY-15', status: 'reading', situations: 3, split: null, summary: 'Let team owners remove members', jiraStatus: 'To Do', createdAt: '1' }] });
  if (name === 'gateState') return ok({ on: false, transitions: 1, workflows: ['PAY workflow'] });
  if (name === 'setGate') return ok({ on: p.on, transitions: 1, workflows: ['PAY workflow'] });
  if (name === 'setupDemo') return ok({ key: 'FACE-1', gateOn: true });
  return ok(board());
}
void groupReadings;
