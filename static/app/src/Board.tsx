import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { answerLabel, groupReadings } from '../../../src/lib/logic.ts';
import type { Answers, Reading, Role, Situation } from '../../../src/lib/types.ts';
import { askReader, call, closeAndAsk, onChange, openBoard, type Board as B } from './api.ts';
import { Cards } from './Cards.tsx';
import { Button, Dots, plural, Problem, ROLE } from './ui.tsx';

const FIND = (key: string) => `Job 1: find what ${key} leaves open, save the situations, then submit your own reading.`;
const AGAIN = (key: string) => `Job 2: the team agreed on ${key}. Read it again and submit your reading.`;

export function useBoard(issue?: string) {
  const [board, setBoard] = useState<B | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const act = useCallback(async (name: string, payload = {}) => {
    setBusy(true); setError('');
    try { setBoard(await call<B>(name, { issue, ...payload })); return true; } catch (e: any) { setError(e.message); return false; } finally { setBusy(false); }
  }, [issue]);
  const refresh = useCallback(async () => { try { setBoard(await call<B>('board', { issue })); } catch (e: any) { setError(e.message); } }, [issue]);
  useEffect(() => { void refresh(); }, [refresh]);
  const id = board?.issue.id;
  useEffect(() => {
    if (!id) return;
    let stop = () => {}, gone = false;
    onChange(id, () => void refresh()).then((s) => { if (gone) s(); else stop = s; }).catch(() => {});
    // Realtime is the fast path. This slower check covers a dropped connection.
    const t = setInterval(() => { if (!document.hidden) void refresh(); }, 6000);
    return () => { gone = true; stop(); clearInterval(t); };
  }, [id, refresh]);
  return { board, error, setError, busy, act, refresh };
}
type Ctl = ReturnType<typeof useBoard>;

function useAsk(ctl: Ctl, done: boolean) {
  const [asking, setAsking] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => { if (done) setAsking(false); }, [done]);
  useEffect(() => { if (!asking) return setSlow(false); const t = setTimeout(() => setSlow(true), 45000); return () => clearTimeout(t); }, [asking]);
  const ask = async (prompt: string) => { ctl.setError(''); setAsking(true); try { await askReader(prompt); } catch (e: any) { setAsking(false); ctl.setError(e.message); } };
  return { asking, slow, ask };
}

export function Board({ issue, compact, modal }: { issue?: string; compact?: boolean; modal?: boolean }) {
  const ctl = useBoard(issue);
  const { board, error } = ctl;
  if (!board) return <div className="p-4 text-soft">{error ? <Problem>{error}</Problem> : 'Opening…'}</div>;
  if (compact) return <Compact ctl={ctl} board={board} />;
  return (
    <main className="mx-auto max-w-5xl p-5">
      {!board.check ? <Start ctl={ctl} board={board} /> : board.check.status === 'reading' ? <Read ctl={ctl} board={board} /> : <Compare ctl={ctl} board={board} modal={modal} />}
      <Problem>{error}</Problem>
    </main>
  );
}

function Start({ ctl, board, compact }: { ctl: Ctl; board: B; compact?: boolean }) {
  const { asking, slow, ask } = useAsk(ctl, false);
  return (
    <section>
      <h1 className={`m-0 font-head font-bold text-balance ${compact ? 'text-lg leading-tight' : 'text-3xl leading-tight'}`}>Would everyone build the same thing from this ticket?</h1>
      <p className="mt-2 mb-4 max-w-[60ch] text-soft">Rovo finds the situations this ticket leaves open. Your team and the AI answer them separately, then all the cards turn over at once.</p>
      <Button disabled={asking} onClick={() => ask(FIND(board.issue.key))}>{asking ? <>Rovo is reading <Dots /></> : 'Find what it leaves open'}</Button>
      {asking && <p className="mt-3 text-sm text-soft">Rovo shows you what it wants to save. Choose Confirm selected each time it asks: once for the situations, once for its own answers.</p>}
      {slow && <Button kind="quiet" className="mt-1" onClick={() => ask(FIND(board.issue.key))}>Ask Rovo again</Button>}
    </section>
  );
}

function Quote({ s }: { s: Situation }) {
  return <p className="m-0 text-sm text-soft">The ticket only says <q className="bg-mark px-1 font-medium text-ink [quotes:'“'_'”']">{s.quote}</q></p>;
}

function Read({ ctl, board }: { ctl: Ctl; board: B }) {
  const check = board.check!;
  const mine = check.readings.find((r) => r.readerId === board.me);
  const [editing, setEditing] = useState(false);
  const [role, setRole] = useState<Role | null>(mine?.role ?? null);
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const s = check.situations[Math.min(step, check.situations.length - 1)];
  const last = step === check.situations.length - 1;
  const value = answers[s.id];
  const own = value?.startsWith('own:');

  if (mine && !editing) {
    const enough = check.readings.length > 1;
    return (
      <section>
        <h1 className="m-0 font-head text-3xl leading-tight font-bold">{plural(check.readings.length, 'reading')} on the table, face down</h1>
        <p className="mt-2 mb-6 max-w-[72ch] text-pretty text-soft">{enough ? 'Turn them over when everyone who will build or check this ticket has read it.' : 'Your card is down. At least one more reader is needed, so share this ticket with a teammate.'}</p>
        <Cards readings={check.readings} up={false} />
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button disabled={!enough || ctl.busy} onClick={() => ctl.act('reveal')}>Turn the cards over</Button>
          <Button kind="quiet" onClick={() => { setAnswers(mine.answers ?? {}); setStep(0); setEditing(true); }}>Change my answers</Button>
          <StartOver ctl={ctl} text="This removes the situations and every answer." />
        </div>
      </section>
    );
  }
  const others = check.readings.filter((r) => r.readerId !== board.me);
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <fieldset className="m-0 flex flex-wrap items-center gap-1.5 border-0 p-0">
          <legend className="float-left mr-2 p-0 text-sm font-semibold">I am reading as</legend>
          {(['product', 'engineering', 'qa', 'design'] as Role[]).map((r) => (
            <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)} className={`min-h-8 rounded-md px-3 text-sm font-semibold transition ${role === r ? `${ROLE[r].bg} ${ROLE[r].fg}` : 'bg-sheet text-ink hover:bg-line'}`}>{ROLE[r].label}</button>
          ))}
        </fieldset>
        <span className="text-sm text-soft">{others.length ? `Already read by ${others.map((r) => r.name).join(', ')}` : 'You are the first to read it'}</span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={s.id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="mt-6">
          <h1 className="m-0 mb-3 max-w-[26ch] font-head text-3xl leading-tight font-bold text-balance">{s.situation}</h1>
          <Quote s={s} />
          <div role="radiogroup" aria-label={s.title} className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {s.options.map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => setAnswers({ ...answers, [s.id]: o.id })}
                className={`min-h-16 rounded-lg px-4 py-3 text-left text-[15px] leading-snug font-medium transition ${value === o.id ? 'bg-ink text-page' : 'bg-sheet hover:bg-line'}`}>{o.label}</button>
            ))}
          </div>
          <label className="mt-3 block text-sm text-soft">None of these? Write what you would build.
            <input value={own ? value.slice(4) : ''} maxLength={200} onChange={(e) => setAnswers({ ...answers, [s.id]: e.target.value ? `own:${e.target.value}` : '' })} className="mt-1 block h-10 w-full rounded-md border border-line bg-page px-3 text-[15px] text-ink" />
          </label>
        </motion.div>
      </AnimatePresence>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {step > 0 && <Button kind="plain" onClick={() => setStep(step - 1)}>Back</Button>}
        {last
          ? <Button disabled={!value?.replace('own:', '').trim() || !role || ctl.busy} onClick={async () => { if (await ctl.act('submitReading', { role, answers })) setEditing(false); }}>Put my card face down</Button>
          : <Button disabled={!value?.replace('own:', '').trim()} onClick={() => setStep(step + 1)}>Next situation</Button>}
        <span className="text-sm text-soft tabular-nums">{step + 1} of {check.situations.length}{last && !role ? '. Pick your role above to finish.' : ''}</span>
        {!others.some((r) => r.role !== 'ai') && <StartOver ctl={ctl} text="This removes these situations so Rovo can look again." />}
      </div>
    </section>
  );
}

const headline = (readers: number, groups: number) =>
  groups === 1 ? `${readers} readers, one answer` : groups === readers ? `${readers} readers. ${groups} different products.` : `${readers} readers. ${groups} different answers.`;

function Compare({ ctl, board, modal }: { ctl: Ctl; board: B; modal?: boolean }) {
  const check = board.check!;
  const readings = check.readings as Reading[];
  const firstOpen = check.situations.find((s) => !s.decision) ?? check.situations.find((s) => !s.decision?.unanimous) ?? check.situations[0];
  const [picked, setPicked] = useState<string | null>(null);
  const s = check.situations.find((x) => x.id === picked) ?? firstOpen;
  const [up, setUp] = useState(false);
  const [review, setReview] = useState(false);
  const shown = useRef('');
  useEffect(() => { if (shown.current === s.id) return; shown.current = s.id; setUp(false); const t = setTimeout(() => setUp(true), 380); return () => clearTimeout(t); }, [s.id]);
  const groups = groupReadings(s, readings);
  if (check.status === 'agreed' && !review) return <Agreed ctl={ctl} board={board} modal={modal} onReview={() => { shown.current = ''; setUp(false); setReview(true); }} />;
  return (
    <section>
      {check.situations.length > 1 && (
        <nav aria-label="Situations" className="mb-5 flex flex-wrap gap-2">
          {check.situations.map((x) => {
            const n = groupReadings(x, readings).length;
            return <button key={x.id} type="button" aria-current={x.id === s.id} onClick={() => setPicked(x.id)} className={`min-h-9 rounded-md px-3 text-left text-sm font-semibold ${x.id === s.id ? 'bg-ink text-page' : 'bg-sheet hover:bg-line'}`}>{x.title} <span className="font-normal opacity-75">{x.decision ? (x.decision.unanimous ? 'same reading' : 'settled') : `${n} answers`}</span></button>;
          })}
        </nav>
      )}
      <p className="m-0 max-w-[70ch] text-[17px] font-medium">{s.situation}</p>
      <motion.h1 key={`h-${s.id}`} initial={{ opacity: 0 }} animate={{ opacity: up ? 1 : 0 }} transition={{ delay: up ? 0.5 + readings.length * 0.14 : 0 }} className="mt-1 mb-5 font-head text-4xl leading-tight font-bold text-balance">{headline(readings.length, groups.length)}</motion.h1>
      <Cards key={`c-${s.id}`} readings={readings} situation={s} up={up} split={groups.length > 1} />
      <div className="mt-7"><Quote s={s} /></div>
      {s.decision ? <p className="mt-4 rounded-lg bg-goodbg px-4 py-3 font-medium">{s.decision.unanimous ? 'Everyone read this the same way, so there is nothing to discuss.' : `Settled by ${s.decision.by}: ${s.decision.label}`}</p> : <Settle key={`d-${s.id}`} ctl={ctl} s={s} readings={readings} onDone={() => setPicked(null)} />}
      {review && <Button kind="plain" className="mt-5" onClick={() => setReview(false)}>Back to what was agreed</Button>}
    </section>
  );
}

function Settle({ ctl, s, readings, onDone }: { ctl: Ctl; s: Situation; readings: Reading[]; onDone: () => void }) {
  const groups = groupReadings(s, readings);
  const [answer, setAnswer] = useState('');
  const [reason, setReason] = useState('');
  return (
    <div className="mt-6 border-t border-line pt-5">
      <h2 className="m-0 font-head text-xl font-bold">Which one do we build?</h2>
      <div role="radiogroup" aria-label="Which one do we build?" className="mt-3 grid gap-2">
        {groups.map((g) => (
          <button key={g.answer} type="button" role="radio" aria-checked={answer === g.answer} onClick={() => setAnswer(g.answer)} className={`flex min-h-11 items-center gap-3 rounded-lg px-4 py-2 text-left font-medium ${answer === g.answer ? 'bg-ink text-page' : 'bg-sheet hover:bg-line'}`}>
            <span className="flex gap-1">{g.readers.map((r) => <i key={r.readerId} title={ROLE[r.role].label} className={`h-5 w-3.5 rounded-[3px] ring-1 ring-white/40 ${ROLE[r.role].bg}`} />)}</span>{g.label}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-60 flex-1 text-sm text-soft">Why? One line is enough.
          <input value={reason} maxLength={240} onChange={(e) => setReason(e.target.value)} className="mt-1 block h-10 w-full rounded-md border border-line bg-page px-3 text-[15px] text-ink" />
        </label>
        <Button disabled={!answer || ctl.busy} onClick={async () => { if (await ctl.act('decide', { situationId: s.id, answer, reason })) onDone(); }}>Make this the rule</Button>
      </div>
    </div>
  );
}

/** How often the AI's reading matches what the team settled, before and after the rules went into the ticket. */
function aiScore(check: NonNullable<B['check']>) {
  const before = (check.readings.find((r) => r.role === 'ai') as Reading | undefined)?.answers;
  const right = (a?: Answers) => check.situations.filter((s) => a?.[s.id] === s.decision?.optionId).length;
  return { before, after: check.aiAfter?.answers, was: right(before), now: right(check.aiAfter?.answers), n: check.situations.length };
}

function Agreed({ ctl, board, modal, onReview }: { ctl: Ctl; board: B; modal?: boolean; onReview: () => void }) {
  const check = board.check!;
  const { asking, slow, ask } = useAsk(ctl, Boolean(check.aiAfter));
  const { before, after, was, now, n } = aiScore(check);
  return (
    <section>
      <h1 className="m-0 font-head text-3xl leading-tight font-bold">{check.stale ? 'The ticket changed after you agreed' : 'Everyone is building the same thing now'}</h1>
      <p className="mt-2 mb-5 max-w-[64ch] text-soft">{check.stale ? 'Somebody edited the ticket, so this agreement may no longer hold. Start over to read it again.' : 'These rules are written into the ticket. Work can start, and coding agents can read them through Rovo or MCP.'}</p>
      <ul className="m-0 list-none divide-y divide-line border-y border-line p-0">
        {check.situations.map((s) => (
          <li key={s.id} className="py-4">
            <p className="m-0 text-soft">{s.situation}</p>
            <p className="m-0 mt-1 font-head text-xl leading-snug font-semibold">{s.decision?.label}</p>
            <p className="m-0 mt-1 text-sm text-soft">{s.decision?.unanimous ? 'Everyone read it this way.' : <>Settled by {s.decision?.by}{s.decision?.reason ? `: ${s.decision.reason}` : ''}</>}</p>
            {after && before && <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="m-0 mt-2 text-sm"><b>AI before</b> <span className={before[s.id] === s.decision?.optionId ? '' : 'line-through decoration-2'}>{answerLabel(s, before[s.id])}</span><br /><b>AI now</b> {answerLabel(s, after[s.id])}</motion.p>}
          </li>
        ))}
      </ul>
      {before && !check.stale && (
        <div className="mt-6 rounded-xl bg-sheet p-5">
          {after
            ? <p className="m-0 font-head text-2xl font-bold">The AI matched the team on {was} of {n} before, and {now} of {n} now.</p>
            : <><p className="m-0 mb-3 font-head text-xl font-bold">The AI matched the team on {was} of {n}. Does it read the ticket correctly now?</p>
              <Button disabled={asking} onClick={() => (modal ? closeAndAsk() : ask(AGAIN(board.issue.key)))}>{asking ? <>Rovo is reading again <Dots /></> : 'Ask the AI again'}</Button>
              {asking && <p className="mt-3 mb-0 text-sm text-soft">When Rovo shows its answers, choose Confirm selected to save them.</p>}
              {slow && <Button kind="quiet" onClick={() => ask(AGAIN(board.issue.key))}>Ask Rovo again</Button>}</>}
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button kind="plain" onClick={onReview}>See the cards again</Button>
        <StartOver ctl={ctl} text="This removes every answer and the rules in the ticket." />
      </div>
    </section>
  );
}

function StartOver({ ctl, text }: { ctl: Ctl; text: string }) {
  const [sure, setSure] = useState(false);
  return sure
    ? <span className="flex flex-wrap items-center gap-2 text-sm">{text}<Button kind="plain" disabled={ctl.busy} onClick={() => ctl.act('startOver')}>Yes, start over</Button><Button kind="quiet" onClick={() => setSure(false)}>Keep it</Button></span>
    : <Button kind="quiet" onClick={() => setSure(true)}>Start over</Button>;
}

function Compact({ ctl, board }: { ctl: Ctl; board: B }) {
  const check = board.check;
  const { asking, slow, ask } = useAsk(ctl, Boolean(check?.aiAfter));
  if (!check) return <div className="p-3"><Start compact ctl={ctl} board={board} /><Problem>{ctl.error}</Problem></div>;
  const mine = check.readings.some((r) => r.readerId === board.me);
  const score = aiScore(check);
  const open = check.situations.filter((s) => !s.decision).length;
  const [title, body, cta] =
    check.status === 'reading' ? [mine ? 'Your card is face down' : `${plural(check.situations.length, 'situation')} to read`, `${check.readings.map((r) => ROLE[r.role].label).join(', ') || 'Nobody'} read it so far.`, mine ? 'Turn the cards over' : 'Read it yourself']
    : check.status === 'revealed' ? ['The team read it differently', `${plural(open, 'situation')} still to settle before work can start.`, 'Settle it']
    : check.stale ? ['The ticket changed', 'It was edited after the team agreed.', 'Take a look'] : ['Everyone reads it the same way', score.after ? `Work can start. The AI matched the team on ${score.was} of ${score.n} before, and ${score.now} of ${score.n} now.` : asking ? 'Rovo is reading the ticket again. When it shows its answers, choose Confirm selected.' : 'Work can start.', 'See what was agreed'];
  return (
    <div className="p-3">
      <div className="mb-3 flex h-12 items-end gap-1.5">{check.readings.map((r, i) => <i key={r.readerId} title={ROLE[r.role].label} className={`lines h-11 w-8 rounded-md shadow-sm ${ROLE[r.role].bg}`} style={{ rotate: `${i % 2 ? 3 : -3}deg` }} />)}</div>
      <h1 className="m-0 font-head text-lg leading-tight font-bold">{title}</h1>
      <p className="mt-1 mb-3 text-soft">{body}</p>
      <Button onClick={() => openBoard(board.issue.key, (r) => { void ctl.refresh(); if (r?.askAgain) void ask(AGAIN(board.issue.key)); })}>{cta}</Button>
      {slow && <Button kind="quiet" className="mt-1" onClick={() => ask(AGAIN(board.issue.key))}>Ask Rovo again</Button>}
      <Problem>{ctl.error}</Problem>
    </div>
  );
}
