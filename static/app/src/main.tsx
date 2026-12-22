import { createRoot } from 'react-dom/client';
import './styles.css';
import { enableTheme, getContext } from './api.ts';
import { Board } from './Board.tsx';
import { Home } from './Home.tsx';

enableTheme();
const ctx = await getContext();
const modal = ctx.extension?.modal;
createRoot(document.getElementById('root')!).render(
  modal?.view === 'board' ? <Board modal issue={modal.issue} />
  : ctx.extension?.type === 'jira:globalPage' ? <Home />
  : <Board issue={ctx.extension?.issue?.key} compact={ctx.extension?.type === 'jira:issueContext'} />,
);
