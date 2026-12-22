import { useEffect, useState } from 'react';
import { call, openTicket, type Gate, type Home as H } from './api.ts';
import { Button, Dots, plural, Problem } from './ui.tsx';

const STATUS = { reading: 'Cards face down', revealed: 'Read differently', agreed: 'Agreed' };

export function Home() {
  const [home, setHome] = useState<H | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<string | null>(null);
  const load = () => call<H>('home').then(setHome).catch((e) => setError(e.message));
  useEffect(() => { void load(); }, []);
  if (!home) return <div className="p-6 text-soft">{error ? <Problem>{error}</Problem> : 'Opening…'}</div>;
  const setup = async (blank: boolean) => { setBusy(true); setError(''); try { const d = await call<{ key: string }>('setupDemo', { blank }); setDemo(d.key); void load(); } catch (e: any) { setError(e.message); } setBusy(false); };
  const compared = home.checks.filter((c) => c.split !== null);
  const caught = compared.reduce((n, c) => n + (c.split ?? 0), 0);
  return (
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="m-0 max-w-[22ch] font-head text-5xl leading-[1.05] font-bold text-balance">{caught ? `${plural(caught, 'misreading')} caught before anyone wrote code` : '“The ticket is clear” is worth checking'}</h1>
      <p className="mt-3 max-w-[62ch] text-base text-soft">Face Up asks everyone who touches a ticket, including the AI, what they would build. It shows where the answers differ and holds the ticket until the team picks one.</p>

      <section className="mt-6 rounded-xl bg-sheet p-5">
        {demo
          ? <><h2 className="m-0 font-head text-xl font-bold">{demo} is ready, and three readers have gone first</h2><p className="mt-1 mb-4 max-w-[64ch] text-soft">Open it, try to move it to In Progress, and see what stops you. Then find Face Up in the ticket and read it as the engineer.</p><Button onClick={() => openTicket(demo)}>Open {demo}</Button></>
          : <><h2 className="m-0 font-head text-xl font-bold">Try it on a sample ticket</h2><p className="mt-1 mb-4 max-w-[64ch] text-soft">Creates a separate project called Face Up demo with the gate switched on. Your other projects stay as they are.</p><Button disabled={busy || !home.admin} onClick={() => setup(false)}>{busy ? <>Setting up <Dots /></> : 'Set up the demo'}</Button>{!home.admin && <p className="mb-0 text-sm text-soft">A Jira admin needs to do this step.</p>}</>}
        <Problem>{error}</Problem>
      </section>

      <h2 className="mt-10 mb-2 font-head text-2xl font-bold">Tickets</h2>
      {home.checks.length ? (
        <ul className="m-0 list-none divide-y divide-line border-y border-line p-0">
          {home.checks.map((c) => (
            <li key={c.key}><button type="button" onClick={() => openTicket(c.key)} className="grid w-full grid-cols-[5.5rem_1fr_auto] items-center gap-4 px-1 py-3 text-left hover:bg-sheet">
              <span className="font-semibold text-soft tabular-nums">{c.key}</span>
              <span><span className="font-medium">{c.summary}</span><br /><span className="text-sm text-soft">{c.split === null ? `${plural(c.situations, 'situation')} to read` : c.split ? `Read differently in ${c.split} of ${plural(c.situations, 'situation')}` : 'Everyone read it the same way'}</span></span>
              <span className={`rounded-md px-2.5 py-1 text-sm font-semibold ${c.status === 'agreed' ? 'bg-goodbg text-good' : c.status === 'revealed' ? 'bg-mark' : 'bg-sheet'}`}>{STATUS[c.status]}</span>
            </button></li>
          ))}
        </ul>
      ) : <p className="text-soft">No tickets checked yet. Open any ticket and choose Face Up to start one.</p>}

      {home.admin && home.projects.length > 0 && <GateSettings projects={home.projects} />}
    </main>
  );
}

function GateSettings({ projects }: { projects: H['projects'] }) {
  const [id, setId] = useState('');
  const [gate, setGate] = useState<Gate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (name: string, payload: object) => { setBusy(true); setError(''); try { setGate(await call<Gate>(name, { ...payload })); } catch (e: any) { setError(e.message); } setBusy(false); };
  return (
    <section className="mt-10">
      <h2 className="m-0 font-head text-2xl font-bold">Hold tickets until they are agreed</h2>
      <p className="mt-1 mb-3 max-w-[64ch] text-soft">With the gate on, a ticket in this project cannot start until the team has settled how to read it.</p>
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label="Project" value={id} onChange={(e) => { setId(e.target.value); setGate(null); if (e.target.value) void run('gateState', { projectId: e.target.value }); }} className="h-10 min-w-60 rounded-md border border-line bg-page px-3 text-ink">
          <option value="">Choose a project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.key})</option>)}
        </select>
        {busy ? <Dots /> : gate && (gate.transitions === 0 ? <span className="text-soft">This workflow has no in-progress step to hold.</span> : <><Button kind={gate.on ? 'plain' : 'main'} onClick={() => run('setGate', { projectId: id, on: !gate.on })}>{gate.on ? 'Turn the gate off' : 'Turn the gate on'}</Button><span className="text-sm text-soft">{gate.on ? 'The gate is on.' : 'The gate is off.'} Workflow: {gate.workflows.join(', ')}. Projects that share it are affected too.</span></>)}
      </div>
      <Problem>{error}</Problem>
    </section>
  );
}
