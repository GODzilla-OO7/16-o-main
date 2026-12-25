// The career home: your overall, your next match, your three numbers and your last scores. Everything else is one tap away.
import * as L from './life.js'
import { lazy, Suspense } from 'react'
import { kit } from './look.js'
import { row } from '../career/core.js'
import { Btn, Doors, tap } from './bits.jsx'
import { snap, SN } from './shop.js'
const { C, T, GN } = L, Fig = lazy(() => import('./Figure.jsx')), blank = <img className="lf-fig" src="/art/swing/hero-ready.webp" alt="" />
export const Figure = p => <Suspense fallback={blank}><Fig {...p} /></Suspense>
export const Shirt = ({ on, me, n }) => <svg viewBox="0 0 40 40" className={`lf-shirt ${me ? 'me' : on ? 'on' : ''}`} aria-hidden="true"><path d="M13 5 4 10l3 9 5-2v18h16V17l5 2 3-9-9-5c-2 4-12 4-14 0z" />{n && <text x="20" y="28" textAnchor="middle">{n}</text>}</svg>
/** Places in the side as shirts on pegs. Yours is the bright one, on a peg or waiting under them. */
export const Pegs = ({ at, of }) => { const N = Math.max(of, Math.min(at, of + 3)); return <div className="lf-pegs">{Array.from({ length: N }, (_, i) => <span key={i} className={i >= of ? 'out' : ''}><Shirt on={i < of} me={i + 1 === at} />{i === of - 1 && <i />}</span>)}</div> }
export const daysTo = (s, d) => d <= s.d ? 'Today' : d === s.d + 1 ? 'Tomorrow' : C.fmtD(s, d)
export const num = n => Math.round(n).toLocaleString('en-IN')
/** Batting, bowling, fielding. With `was`, it also says how much each one went up. */
export const Stats = ({ now, was }) => <div className="lf-stats three">{['bat', 'bowl', 'field'].map(k => { const v = Math.floor(now[k] + 1e-6), g = was ? Math.round((now[k] - was[k]) * 10) / 10 : 0; return <div key={k} className="sw-tile t-navy"><p><b>{v}</b><span>{SN[k]}{was && <em className={g > 0 ? 'up' : ''}>{g > 0 ? `+${g.toFixed(1)}` : g < 0 ? g.toFixed(1) : 'same'}</em>}</span></p><div className={`sw-bar t-${{ bat: 'orange', bowl: 'teal', field: 'green' }[k]}`}><i style={{ width: `${Math.min(100, now[k])}%` }} /></div></div> })}</div>
/** The line of small buttons at the top of both homes. */
export const Top = ({ s, go, onMenu }) => <header className="lf-top"><button onClick={() => { tap(); onMenu() }}>Menu</button><time>{C.fmtD(s, s.d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</time>{s.press.length > 0 && <button onClick={() => { tap(); go('paper') }}>Paper</button>}{s.inbox.length > 0 && <button onClick={() => { tap(); go('inbox') }}>Inbox{s.inbox.some(x => !x.read) && <i aria-label="new" />}</button>}</header>
export default function Home({ s, act, go, forward, onMenu, onPlay, onSim }) {
  const h = s.h, key = L.wearing(s), k = kit(s, key), N = L.upNext(s), m = N.m, out = L.hurt(s), back = out ? h.inj - s.y * 400 : 0, B = m && C.COMP[m.c], X = m && L.lineup(s, m), day = d => C.fmtD(s, d, { weekday: 'long', day: 'numeric', month: 'long' })
  return <div className="lf-home">
    <Top s={s} go={go} onMenu={onMenu} />
    <section className="lf-me" onClick={() => go('you')}><Figure row={row({ ...s.face, role: h.r })} kit={k} name={h.n} no={s.face.no} /><div className="lf-ov"><strong>{L.overall(h)}</strong><small>Overall</small></div><aside><span className="sw-slab t-navy"><b className="sw-coins">{num(h.coins)}</b></span><p>{h.n}</p><p>{C.tn(s, key)}</p></aside></section>
    {s.notice && <p className="lf-notice" role="status">{s.notice}<button onClick={() => act(s => { s.notice = null })}>OK</button></p>}
    <section className="lf-next">{out ? <><small>Not fit</small><h2>{h.injN === 'rest' ? 'You are resting' : `${h.injN[0].toUpperCase()}${h.injN.slice(1)}`}</h2><p>Back around {C.fmtD(s, back)}.</p><Btn onClick={() => forward(back)}>Go to {C.fmtD(s, back, { day: 'numeric', month: 'long' })}</Btn></>
      : m ? <><small>Next match, {m.d <= s.d ? 'today' : day(m.d)}</small><h2>{C.tn(s, m.opp)}</h2><p>{T.COMPN(s, m.c)}{m.ko ? `, ${m.ko.toLowerCase()}` : ''}. {B.f === 'fc' ? `${m.days} days` : L.S.FMT[B.f].n}. {X.in ? L.bats(h) ? h.r === 'opener' ? 'You open the batting.' : 'You are in the eleven.' : 'You are in the eleven to bowl.' : 'You are in the squad but may not play.'}</p><div className="lf-acts">{X.in && <Btn go cls="big" onClick={onPlay}>Play</Btn>}<Btn quiet onClick={onSim}>Sim it</Btn></div></>
        : <><small>{daysTo(s, N.d)}</small><h2>{N.e?.n || 'End of the year'}</h2><p>{NOTE[N.e?.t] || 'Nothing to play until then.'}</p><Btn onClick={() => forward(N.d)}>{N.d <= s.d ? 'Carry on' : `Go to ${day(N.d)}`}</Btn></>}</section>
    <Stats now={snap(h)} />
    {h.last.length > 0 && <section className="lf-last"><h2>Your last {Math.min(5, h.last.length) > 1 ? `${['two', 'three', 'four', 'five'][Math.min(5, h.last.length) - 2]} matches` : 'match'}</h2><ol>{h.last.slice(0, 5).map((x, i) => <li key={i} className={x.k >= 7 ? 'hi' : x.k < 4.2 ? 'lo' : ''}>{x.t}</li>)}</ol></section>}
    <Doors go={go} list={[['you', 'Your player', 'Get better'], ['clubs', 'Clubs', s.req ? `Trial on ${C.fmtD(s, s.req.d, { day: 'numeric', month: 'long' })}` : 'Ask for a move'], ['cal', 'Calendar', 'Jump ahead'], ['team', 'Team', 'Eleven and table']]} />
  </div>
}
export const NOTE = { mtrial: 'Two short tests you play yourself. They also look at your overall.', trial: 'Two short tests you play yourself. Your club form and your coach’s word count too.', otrial: 'Two short tests in front of the T20 league sides.', ftrial: 'Two short tests in front of their scouts.', dlist: 'The list goes up on the wall.', tlist: 'Six sides, fifteen names each.', jlist: 'Fifteen or sixteen names for the whole state.', klist: 'The last step before the senior side.', slist: 'The selectors sit down that morning.', auction: 'Your name is read out, or it is not.', keep: 'Each side says who it keeps for next season.', review: 'Nothing left to play this year.' }
