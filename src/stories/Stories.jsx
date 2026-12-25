// Story mode: pick the story you want to live. Each one keeps its own progress.
import { lazy, Suspense, useState } from 'react'
import './stories.css'
import { load as career } from '../career/core.js'
import { loadRun } from '../story/run.js'
import { audio } from '../match3d/audio.js'
import { summary } from './list/List.jsx'
const List = lazy(() => import('./list/List.jsx')), Career = lazy(() => import('../career/Career.jsx'))
/** Everything the choosing screen needs to know about a story. Another story is one more entry. */
export const STORIES = [
  { id: 'list', t: 'The List', line: 'From the school ground at twelve to a legend at thirty-eight. Every season starts with a list on a wall.', size: 'Twelve seasons. Season one is ready.', at: summary },
  { id: 'blood', t: 'Blood and Leather', line: 'A bus driver\'s child, a best friend, and a billionaire who wants you to lose.', size: 'Ten seasons', at: () => { const c = career(); return c ? { name: c.p.name, face: c.p.face_, line: `Season ${c.season + 1} of 10`, part: (c.season + (c.done ? 1 : 0)) / 10 } : null } },
  { id: 'unbeaten', t: 'The last unbeaten', line: 'A bankrupt club, a coach with a secret, and sixteen matches without a defeat.', size: 'Sixteen matches', at: () => { const r = loadRun(); return r ? { name: 'Your eleven', line: r.ch >= 16 ? 'Finished' : `Match ${r.ch + 1} of 16`, part: r.ch / 16, done: r.ch >= 16 } : null } },
]
export default function Stories({ onHome, onUnbeaten }) {
  const [open, setOpen] = useState(null), back = () => setOpen(null)
  if (open) return <Suspense fallback={<div className="sm" />}>{open === 'list' ? <List onHome={back} /> : <Career onHome={back} />}</Suspense>
  return <div className="sm"><header><button className="ui-link" onClick={onHome}>Home</button><h1>Choose a story</h1></header><main>{STORIES.filter(s => s.id !== 'unbeaten' || onUnbeaten).map(s => { const a = s.at(); return <button key={s.id} className={`sm-card ${s.id}`} onClick={() => { audio.unlock(); audio.play('ui_confirm'); s.id === 'unbeaten' ? onUnbeaten() : setOpen(s.id) }}><span className="sm-pic" aria-hidden="true" /><span className="sm-txt"><b>{s.t}</b><span>{s.line}</span><em>{a ? <>{a.name}. {a.line}</> : s.size}</em>{a && <i style={{ '--v': `${Math.max(2, a.part * 100)}%` }} />}</span><strong>{a ? (a.done ? 'Play again' : 'Continue') : 'Start'}</strong></button> })}</main></div>
}
