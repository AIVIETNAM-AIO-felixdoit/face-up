import { invoke, Modal, realtime, rovo, router, view } from '@forge/bridge';
import type { Check, Reading } from '../../../src/lib/types.ts';

export type ShownReading = Omit<Reading, 'answers'> & { answers?: Reading['answers'] };
export type Board = {
  issue: { id: string; key: string; summary: string; statusCategory: string }; me: string;
  check: (Omit<Check, 'readings'> & { stale: boolean; readings: ShownReading[] }) | null;
};
export type Home = {
  me: string; admin: boolean; projects: { id: string; key: string; name: string }[];
  checks: { key: string; status: Check['status']; situations: number; split: number | null; summary: string; jiraStatus: string; createdAt: string }[];
};
export type Gate = { on: boolean; transitions: number; workflows: string[] };

const mock = import.meta.env.MODE === 'mock' ? await import('./mock.ts') : null;

export async function call<T>(name: string, payload: Record<string, unknown> = {}): Promise<T> {
  const r = mock ? await mock.invoke(name, payload) : await invoke<any>(name, payload);
  if (!r?.ok) throw new Error(r?.error ?? 'Face Up did not answer. Try again.');
  return r.data as T;
}
export const getContext = async (): Promise<any> => (mock ? mock.context() : view.getContext());
export const enableTheme = () => { if (!mock) view.theme.enable().catch(() => {}); };
export const openTicket = (key: string) => (mock ? undefined : router.open(`/browse/${key}`));
/** Rovo opens beside the ticket, so the board has to get out of its way first. The panel that opened the board asks. */
export const closeAndAsk = () => (mock ? undefined : view.close({ askAgain: true }));

export async function onChange(issueId: string, cb: () => void): Promise<() => void> {
  if (mock) return mock.onChange(cb);
  const sub = await realtime.subscribeGlobal(`faceup-${issueId}`, cb);
  return () => { void sub.unsubscribe(); };
}
export function openBoard(issueKey: string, onClose: (result?: { askAgain?: boolean }) => void) {
  if (mock) { location.search = '?view=board'; return; }
  void new Modal({ resource: 'app', size: 'xlarge', context: { view: 'board', issue: issueKey }, onClose }).open();
}
export async function askReader(prompt: string) {
  if (mock) return mock.rovo(prompt);
  if ((await rovo.isEnabled()) === false) throw new Error('Rovo is turned off on this site. Ask a site admin to turn it on, then try again.');
  await rovo.open({ type: 'forge', agentName: 'Face Up Reader', agentKey: 'faceup-reader', prompt });
}
