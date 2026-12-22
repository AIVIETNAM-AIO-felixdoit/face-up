import api, { route, type Route } from '@forge/api';
import { adfToText, withoutAgreement } from './adf';

export class UserError extends Error {}
const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' };

export async function jira(path: Route, init?: { method?: string; body?: unknown; as?: 'user' | 'app' }): Promise<any> {
  const client = init?.as === 'app' ? api.asApp() : api.asUser();
  const res = await client.requestJira(path, {
    method: init?.method ?? 'GET', headers: JSON_HEADERS, ...(init?.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const body = await res.text();
  if (!res.ok) {
    console.error('jira', res.status, body.slice(0, 1500));
    if (res.status === 404) throw new UserError('That ticket does not exist, or you cannot see it.');
    if (res.status === 401 || res.status === 403) throw new UserError('Your Jira account does not have permission for this.');
    let detail = '';
    try { const j = JSON.parse(body); detail = [...(j.errorMessages ?? []), ...Object.values(j.errors ?? {})].map((e: any) => e?.message ?? e).join(' '); } catch { /* not JSON */ }
    throw new UserError(`Jira could not do that (${res.status}). ${detail}`.trim());
  }
  return body ? JSON.parse(body) : undefined;
}

export type Issue = { id: string; key: string; summary: string; description: any; text: string; statusCategory: string; projectKey: string };

/** Always called as the current user by default, so Jira itself decides whether they may see the ticket. */
export async function getIssue(idOrKey: string, as: 'user' | 'app' = 'user'): Promise<Issue> {
  const i = await jira(route`/rest/api/3/issue/${idOrKey}?fields=summary,description,status,project`, { as });
  return {
    id: i.id, key: i.key, summary: i.fields.summary, description: i.fields.description,
    text: `${i.fields.summary}\n${adfToText(withoutAgreement(i.fields.description))}`,
    statusCategory: i.fields.status?.statusCategory?.key, projectKey: i.fields.project?.key,
  };
}

export const me = () => jira(route`/rest/api/3/myself`) as Promise<{ accountId: string; displayName: string; avatarUrls?: Record<string, string> }>;
