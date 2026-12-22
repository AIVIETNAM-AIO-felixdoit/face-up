import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Role } from '../../../src/lib/types.ts';

export const ROLE: Record<Role, { label: string; bg: string; fg: string }> = {
  product: { label: 'Product', bg: 'bg-product', fg: 'text-white' },
  engineering: { label: 'Engineering', bg: 'bg-engineering', fg: 'text-white' },
  qa: { label: 'QA', bg: 'bg-qa', fg: 'text-[#14171f]' },
  design: { label: 'Design', bg: 'bg-design', fg: 'text-white' },
  ai: { label: 'AI', bg: 'bg-ai', fg: 'text-white' },
};
export function Button({ kind = 'main', className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: 'main' | 'plain' | 'quiet' }) {
  const look = { main: 'bg-ink text-page hover:opacity-90', plain: 'border border-line bg-page text-ink hover:bg-sheet', quiet: 'text-soft underline-offset-4 hover:text-ink hover:underline px-1' }[kind];
  return <button type="button" className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition ${look} ${className}`} {...p} />;
}
export const Problem = ({ children }: { children?: ReactNode }) => (children ? <p role="alert" className="mt-3 text-sm font-medium text-bad">{children}</p> : null);
export const Dots = () => <span aria-hidden className="inline-flex gap-1">{[0, 1, 2].map((i) => <i key={i} className="size-1.5 animate-pulse rounded-full bg-current" style={{ animationDelay: `${i * 180}ms` }} />)}</span>;
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
