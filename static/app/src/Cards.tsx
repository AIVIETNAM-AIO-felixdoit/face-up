import { motion, useReducedMotion } from 'motion/react';
import type { ShownReading } from './api.ts';
import { answerLabel } from '../../../src/lib/logic.ts';
import type { Situation } from '../../../src/lib/types.ts';
import { ROLE } from './ui.tsx';

const TILT = [-2.2, 1.4, -1, 2, -1.6];
const note = (r: ShownReading) => (r.sample ? 'Sample reader' : r.recorded ? 'Recorded Rovo run' : '');

/** One card per reader. Everyone's turn over together, in a quick left-to-right wave. */
export function Cards({ readings, situation, up, split }: { readings: ShownReading[]; situation?: Situation; up: boolean; split?: boolean }) {
  const still = useReducedMotion();
  return (
    <ul className="m-0 grid list-none gap-4 p-0 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))] [perspective:1400px]">
      {readings.map((r, i) => {
        const c = ROLE[r.role];
        const label = situation && r.answers ? answerLabel(situation, r.answers[situation.id]) : '';
        return (
          <motion.li key={r.readerId} className="card3d relative h-56"
            initial={still ? false : { opacity: 0, y: 24, rotate: 0, rotateY: 0 }}
            animate={{ opacity: 1, y: 0, rotate: up && !split ? 0 : TILT[i % 5], rotateY: up ? 180 : 0 }}
            transition={still ? { duration: 0 } : { duration: 0.7, delay: up ? 0.35 + i * 0.14 : i * 0.06, ease: [0.3, 1.25, 0.5, 1] }}>
            <div aria-hidden={up} className={`side lines absolute inset-0 flex flex-col justify-between rounded-xl p-4 shadow-md ${c.bg} ${c.fg}`}>
              <span className="font-head text-2xl leading-none font-bold">{c.label}</span>
              <span className="text-sm font-medium">{r.name}<br /><span className="opacity-85">has read it</span></span>
            </div>
            <div aria-hidden={!up} className="side absolute inset-0 flex [transform:rotateY(180deg)] flex-col overflow-hidden rounded-xl bg-face shadow-md ring-1 ring-line">
              <div className={`px-4 py-2 text-sm font-bold ${c.bg} ${c.fg}`}>{c.label}</div>
              <p className="m-0 flex-1 px-4 pt-3 font-head text-[17px] leading-snug font-semibold">{label}</p>
              <p className="m-0 px-4 pb-3 text-xs text-soft">{r.name}{note(r) && <><br />{note(r)}</>}</p>
            </div>
          </motion.li>
        );
      })}
    </ul>
  );
}
