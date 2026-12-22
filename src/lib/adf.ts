import type { Situation } from './types';

export const MARK = 'Agreed reading (Face Up)';
type Node = { type: string; text?: string; content?: Node[]; attrs?: any; marks?: any[]; version?: number };

export function adfToText(node?: Node | string | null): string {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'mention' || node.type === 'status') return node.attrs?.text ?? '';
  if (node.type === 'inlineCard') return node.attrs?.url ?? '';
  const inner = (node.content ?? []).map(adfToText).join('');
  return ['paragraph', 'heading', 'listItem', 'codeBlock', 'tableRow', 'panel'].includes(node.type) ? inner.trimEnd() + '\n' : inner;
}

const text = (t: string, strong = false): Node => ({ type: 'text', text: t, ...(strong ? { marks: [{ type: 'strong' }] } : {}) });
const isOurs = (n: Node) => n.type === 'panel' && adfToText(n).startsWith(MARK);

export const withoutAgreement = (doc?: Node | null): Node => ({ type: 'doc', version: 1, content: (doc?.content ?? []).filter((n) => !isOurs(n)) });

/** Replaces any earlier Face Up panel, so agreeing twice never leaves two versions in the ticket. */
export function withAgreement(doc: Node | null | undefined, situations: Situation[]): Node {
  const items = situations.filter((s) => s.decision).map((s): Node => ({
    type: 'listItem',
    content: [{ type: 'paragraph', content: [
      text(`${s.situation} `, true), text(s.decision!.label),
      ...(s.decision!.reason ? [text(` Why: ${s.decision!.reason}`)] : []),
    ] }],
  }));
  const base = withoutAgreement(doc);
  return { ...base, content: [...base.content!, { type: 'panel', attrs: { panelType: 'success' }, content: [
    { type: 'paragraph', content: [text(MARK, true)] }, { type: 'bulletList', content: items },
  ] }] };
}
