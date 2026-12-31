// Quick match: a full game, or one of three ways to be in the middle of the last over within
// seconds. The short ones run as a streak: win and the next is harder, lose and it starts again.
import { useEffect, useState, lazy, Suspense } from 'react'
import './story.css'
import SpinDraft from './SpinDraft.jsx'
import { exhibitionTeams } from '../match3d/exhibition.js'
import { audio } from '../match3d/audio.js'
const Match3D = lazy(() => import('../match3d/Match3D.jsx'))
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window */ } }
/** Each win makes the next one harder, up to a point where only good hitting or bowling wins it. */
const MODES = {
  chase: { n: 'Last-over chase', d: 'Six balls. Runs to get. You bat.', t: '1 minute', img: '/art/feed/quick.webp', make: n => ({ kind: 'chase', need: Math.min(20, 9 + n), balls: 6, down: 5 }), say: s => `${s.need} runs off 6 balls` },
  defend: { n: 'Hold your nerve', d: 'Six balls. They need runs. You bowl.', t: '1 minute', img: '/art/feed/bowl.webp', make: n => ({ kind: 'defend', need: Math.max(7, 14 - Math.ceil(n * .7)), balls: 6, down: 5 }), say: s => `Stop them getting ${s.need} off 6 balls` },
  shoot: { n: 'One over each', d: 'You bat six balls, they bat six balls. Highest wins.', t: '3 minutes', img: '/art/feed/career.webp' },
}
export default function Quick({ onHome, now }) {
  const [view, setView] = useState('menu'), [m, setM] = useState(null), [best, setBest] = useState(() => get('quick_best', {})), last = get('quick_xi', null)
  const start = (id, run = 0, xi = last?.length === 11 ? last : null) => { audio.unlock(); audio.play('ui_confirm'); const e = exhibitionTeams(xi), k = MODES[id], s = k?.make?.(run); setM({ id, run, key: e.key, ...e.match, ...(s ? { stage: k.n, story: { ...s, no: Math.min(16, 2 + run), lives: 0, perks: [], quick: true } } : id === 'shoot' ? { stage: k.n, overs: 1 } : {}) }); setView('match') }
  useEffect(() => { if (MODES[now]) start(now) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ended = o => {
    if (!m.story) return setView('menu')
    const run = o?.won ? m.run + 1 : 0, top = Math.max(best[m.id] || 0, run), b = { ...best, [m.id]: top }; set('quick_best', b); setBest(b); setM({ ...m, was: m.run, run, won: !!o?.won, record: o?.won && run > (best[m.id] || 0) }); setView('next')
  }
  if (view === 'match') return <Suspense fallback={<div className="st" />}><Match3D key={m.key} userXI={m.userXI} oppXI={m.oppXI} oppName={m.oppName} stage={m.stage} ratingType={m.ratingType} overs={m.overs} story={m.story} onQuit={() => setView('menu')} onDone={ended} /></Suspense>
  if (view === 'draft') return <SpinDraft title="Quick match" last={last} onBack={() => setView('menu')} onDone={xi => { set('quick_xi', xi); start('full', 0, xi) }} />
  if (view === 'next') { const k = MODES[m.id], s = k.make(m.run); return <div className="st st-pick qk-next"><h2>{m.won ? `${m.run} in a row` : m.was ? `It ends at ${m.was}` : 'Not this time'}</h2><p className="st-why">{m.record ? 'Your best run yet.' : best[m.id] ? `Your best run is ${best[m.id]}.` : 'Win one to start a run.'}</p><p><b>{m.won ? 'Next' : 'Back to the start'}:</b> {k.say(s)}.</p><button className="sx sx-btn" autoFocus onClick={() => start(m.id, m.run)}>{m.won ? 'Next one' : 'Try again'}</button><button className="ui-link" onClick={() => setView('menu')}>Quick match menu</button><button className="ui-link" onClick={onHome}>Home</button></div> }
  return <div className="st qk"><header className="pg-top"><button className="ui-link" onClick={onHome}>Home</button><h1>Quick match</h1></header>
    <main className="pg-cards">
      <button className="pg-card" onClick={() => { audio.unlock(); audio.play('ui_confirm'); setView('draft') }}><img src="/art/feed/go.webp" alt="" /><b>Full match</b><span>Spin for a team, toss, and play the overs that decide it.</span><i>10 minutes</i></button>
      {Object.entries(MODES).map(([id, k]) => <button key={id} className="pg-card" onClick={() => start(id)}><img src={k.img} alt="" /><b>{k.n}</b><span>{k.d}</span><i>{best[id] > 0 ? `Your best run: ${best[id]}` : k.t}</i></button>)}
    </main></div>
}
