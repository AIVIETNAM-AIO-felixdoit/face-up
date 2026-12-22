import { kvs, WhereConditions } from '@forge/kvs';
import { publishGlobal } from '@forge/realtime';
import type { Check, Reading } from './types';

const checkKey = (id: string) => `check:${id}`;
const readPrefix = (id: string) => `reading:${id}:`;
const safe = (id: string) => id.replace(/[^a-zA-Z0-9._-]/g, '_');

export const getCheck = (issueId: string) => kvs.get<Check>(checkKey(issueId));

/** Tells open tickets to refetch. It carries no ticket content, because global channels are not tied to Jira permissions. */
export async function ping(issueId: string) {
  try { await publishGlobal(`faceup-${issueId}`, { changed: true }); } catch (e) { console.warn('realtime', String(e)); }
}

export async function saveCheck(check: Check) {
  await kvs.set(checkKey(check.issueId), check);
  await ping(check.issueId);
}

export const getReading = (issueId: string, readerId: string) => kvs.get<Reading>(readPrefix(issueId) + safe(readerId));

export async function saveReading(issueId: string, r: Reading) {
  await kvs.set(readPrefix(issueId) + safe(r.readerId), r);
  await ping(issueId);
}

/** Queries lag slightly behind writes, so the caller's own reading and the AI's are fetched directly. */
export async function listReadings(issueId: string, alsoReader?: string): Promise<Reading[]> {
  const [page, ...direct] = await Promise.all([
    kvs.query().where('key', WhereConditions.beginsWith(readPrefix(issueId))).limit(50).getMany<Reading>(),
    getReading(issueId, 'ai'),
    alsoReader ? getReading(issueId, alsoReader) : undefined,
  ]);
  const byId = new Map(page.results.map((r) => [r.value.readerId, r.value]));
  for (const r of direct) if (r) byId.set(r.readerId, r);
  return [...byId.values()].sort((a, b) => a.at.localeCompare(b.at));
}

export async function clearCheck(issueId: string) {
  const readings = await kvs.query().where('key', WhereConditions.beginsWith(readPrefix(issueId))).limit(50).getMany();
  await Promise.all([kvs.delete(checkKey(issueId)), kvs.delete(readPrefix(issueId) + 'ai'), ...readings.results.map((r) => kvs.delete(r.key))]);
  await ping(issueId);
}

export async function listChecks(): Promise<Check[]> {
  const out: Check[] = [];
  let cursor: string | undefined;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith('check:')).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany<Check>();
    out.push(...page.results.map((r) => r.value));
    cursor = page.nextCursor;
  } while (cursor && out.length < 500);
  return out;
}
