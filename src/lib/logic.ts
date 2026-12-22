import type { Answers, Check, Option, Reading, Situation } from './types';

const OWN = 'own:';
const LETTERS = 'abcd';

/** Straightens quotes and collapses spaces so a copied quote still matches the ticket. */
export const normalize = (s: string) =>
  s.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim();

export const hashText = (s: string) => {
  let h = 5381;
  for (const c of normalize(s)) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0;
  return h.toString(36);
};

/** Agents sometimes wrap JSON in a code fence. */
const parseJson = (raw: string) => JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));

export function parseSituations(raw: string, ticketText: string): { situations: Situation[]; errors: string[] } {
  let data: unknown;
  try { data = parseJson(raw); } catch { return { situations: [], errors: ['situationsJson is not valid JSON.'] }; }
  if (!Array.isArray(data) || data.length < 1 || data.length > 4) return { situations: [], errors: ['Send an array of 1 to 4 situations.'] };
  const haystack = normalize(ticketText);
  const errors: string[] = [];
  const situations = data.map((d: any, i): Situation => {
    const at = `Situation ${i + 1}`;
    const text = (k: string, max: number) => {
      const v = typeof d?.[k] === 'string' ? d[k].trim() : '';
      if (!v) errors.push(`${at}: "${k}" is missing.`);
      else if (v.length > max) errors.push(`${at}: "${k}" is longer than ${max} characters.`);
      return v;
    };
    const title = text('title', 60), situation = text('situation', 260), quote = text('quote', 240);
    if (quote && !haystack.includes(normalize(quote))) errors.push(`${at}: the quote is not in the ticket. Copy it word for word.`);
    const labels: string[] = Array.isArray(d?.options) ? d.options.map((o: any) => String(o?.label ?? o).trim()).filter(Boolean) : [];
    if (labels.length < 2 || labels.length > 4) errors.push(`${at}: give 2 to 4 options.`);
    if (new Set(labels.map(normalize)).size !== labels.length) errors.push(`${at}: two options say the same thing.`);
    if (labels.some((l) => l.length > 140)) errors.push(`${at}: keep each option under 140 characters.`);
    return { id: `s${i + 1}`, title, situation, quote, options: labels.slice(0, 4).map((label, n): Option => ({ id: LETTERS[n], label })) };
  });
  return { situations: errors.length ? [] : situations, errors };
}

export function parseAnswers(raw: unknown, situations: Situation[]): { answers: Answers; errors: string[] } {
  let data: any = raw;
  if (typeof raw === 'string') { try { data = parseJson(raw); } catch { return { answers: {}, errors: ['answersJson is not valid JSON.'] }; } }
  const answers: Answers = {}, errors: string[] = [];
  for (const s of situations) {
    const v = data?.[s.id];
    if (typeof v !== 'string' || !v.trim()) errors.push(`${s.id}: no answer.`);
    else if (v.startsWith(OWN) && v.slice(OWN.length).trim()) answers[s.id] = OWN + v.slice(OWN.length).trim().slice(0, 200);
    else if (s.options.some((o) => o.id === v)) answers[s.id] = v;
    else errors.push(`${s.id}: "${v.slice(0, 40)}" is not one of ${s.options.map((o) => o.id).join(', ')}.`);
  }
  return { answers, errors };
}

export const answerLabel = (s: Situation, a?: string) =>
  !a ? '' : a.startsWith(OWN) ? a.slice(OWN.length) : s.options.find((o) => o.id === a)?.label ?? a;

/** Groups readers by answer, biggest group first. More than one group means the ticket was read differently. */
export function groupReadings(s: Situation, readings: Reading[]) {
  const groups = new Map<string, { answer: string; label: string; readers: Reading[] }>();
  for (const r of readings) {
    const a = r.answers[s.id];
    if (!a) continue;
    const key = a.startsWith(OWN) ? OWN + normalize(a.slice(OWN.length)) : a;
    const g = groups.get(key) ?? { answer: a, label: answerLabel(s, a), readers: [] };
    g.readers.push(r);
    groups.set(key, g);
  }
  return [...groups.values()].sort((x, y) => y.readers.length - x.readers.length);
}

export function reveal(check: Check, readings: Reading[], at: string): Check {
  const situations = check.situations.map((s) => {
    const groups = groupReadings(s, readings);
    return groups.length === 1
      ? { ...s, decision: { optionId: groups[0].answer, label: groups[0].label, by: 'Everyone', at, unanimous: true } }
      : s;
  });
  const agreed = situations.every((s) => s.decision);
  return { ...check, situations, readings, revealedAt: at, status: agreed ? 'agreed' : 'revealed', ...(agreed ? { agreedAt: at } : {}) };
}

export function gateResult(check: Check | undefined, currentHash: string | undefined): { result: boolean; errorMessage?: string } {
  const no = (errorMessage: string) => ({ result: false, errorMessage });
  if (!check) return no('Nobody has checked whether the team reads this ticket the same way. Open Face Up on this ticket to find out.');
  if (check.status === 'reading') return no('The team is still reading this ticket. Turn the cards over in Face Up first.');
  if (check.status === 'revealed') {
    const open = check.situations.filter((s) => !s.decision);
    return no(`The team read this ticket differently. Still to settle in Face Up: ${open.map((s) => s.title).join('; ')}.`);
  }
  if (currentHash && currentHash !== check.textHash) return no('This ticket changed after the team agreed on it. Read it again in Face Up.');
  return { result: true };
}
