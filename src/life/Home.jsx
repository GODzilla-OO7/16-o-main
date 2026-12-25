// The career home: who you are, what is next, how close the next step is. Everything else is one tap away.
import * as L from './life.js'
import { lazy, Suspense } from 'react'
import { kit } from './look.js'
import { row } from '../career/core.js'
import { aims, aimNow } from './asks.js'
import { Btn, tap } from './bits.jsx'
const { C, T, GN } = L, Fig = lazy(() => import('./Figure.jsx')), blank = <span className="lf-fig" aria-hidden="true" />
const Figure = p => <Suspense fallback={blank}><Fig {...p} /></Suspense>
export const Shirt = ({ on, me, n }) => <svg viewBox="0 0 40 40" className={`lf-shirt ${me ? 'me' : on ? 'on' : ''}`} aria-hidden="true"><path d="M13 5 4 10l3 9 5-2v18h16V17l5 2 3-9-9-5c-2 4-12 4-14 0z" />{n && <text x="20" y="28" textAnchor="middle">{n}</text>}</svg>
/** Places in the side as shirts on pegs. Yours is the bright one, on a peg or waiting under them. */
export const Pegs = ({ at, of }) => { const N = Math.max(of, Math.min(at, of + 3)); return <div className="lf-pegs">{Array.from({ length: N }, (_, i) => <span key={i} className={i >= of ? 'out' : ''}><Shirt on={i < of} me={i + 1 === at} />{i === of - 1 && <i />}</span>)}</div> }
export const daysTo = (s, d) => d <= s.d ? 'Today' : d === s.d + 1 ? 'Tomorrow' : C.fmtD(s, d)
export default function Home({ s, act, go, forward, onMenu }) {
  const h = s.h, key = L.wearing(s), k = kit(s, key), N = L.upNext(s), st = L.ladder(s), a = aimNow(s), m = N.m, now = N.d <= s.d, out = L.hurt(s), back = out ? h.inj - s.y * 400 : 0, B = m && C.COMP[m.c], X = m && L.lineup(s, m)
  return <div className="lf-home">
    <header className="lf-top"><button onClick={() => { tap(); onMenu() }}>Menu</button><time>{C.fmtD(s, s.d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</time>{s.press.length > 0 && <button onClick={() => { tap(); go('paper') }}>Paper</button>}{s.inbox.length > 0 && <button onClick={() => { tap(); go('inbox') }}>Inbox{s.inbox.some(x => !x.read) && <i aria-label="new" />}</button>}</header>
    <section className="lf-me" onClick={() => go('you')}><Figure row={row({ ...s.face, role: h.r })} kit={k} name={h.n} no={s.face.no} /><div><h1>{h.n.split(' ')[0]}<br />{h.n.split(' ').slice(1).join(' ')}</h1><p>{h.a}. {T.ROLE[h.r]}</p><b>{C.tn(s, key)}</b>{h.last.length > 0 && <ol aria-label="Last scores">{h.last.slice(0, 5).map((x, i) => <li key={i} className={x.k >= 7 ? 'hi' : x.k < 4.2 ? 'lo' : ''}>{x.t}</li>)}</ol>}</div></section>
    {s.notice && <p className="lf-notice" role="status">{s.notice}<button onClick={() => act(s => { s.notice = null })}>OK</button></p>}
    <section className="lf-next"><small>{out ? 'Not fit' : daysTo(s, N.d)}</small>{out ? <><h2>{h.injN === 'rest' ? 'You are resting' : `${h.injN[0].toUpperCase()}${h.injN.slice(1)}`}</h2><p>Back around {C.fmtD(s, back)}.</p><Btn onClick={() => forward(back)}>Go to {C.fmtD(s, back, { day: 'numeric', month: 'long' })}</Btn></>
      : m ? <><h2>{C.tn(s, m.opp)}</h2><p>{L.C.COMP[m.c].lv === 1 ? L.T.COMPN(s, m.c) : B.n}{m.ko ? `, ${m.ko.toLowerCase()}` : ''}. {B.f === 'fc' ? `${m.days} days` : L.S.FMT[B.f].n}.{X.in ? '' : ' You are in the squad but may not play.'}</p><Btn onClick={() => now && X.in ? go('ground') : forward(now ? s.d + 1 : m.d)}>{now ? X.in ? 'Go to the ground' : 'Travel with the team' : `Go to ${C.fmtD(s, m.d, { weekday: 'long', day: 'numeric', month: 'long' })}`}</Btn></>
        : <><h2>{N.e?.n || 'End of the year'}</h2><p>{NOTE[N.e?.t] || 'Nothing to play until then.'}</p><Btn onClick={() => forward(N.d)}>{now ? 'Carry on' : `Go to ${C.fmtD(s, N.d, { weekday: 'long', day: 'numeric', month: 'long' })}`}</Btn></>}</section>
    {st && <section className="lf-step"><small>{st.xi ? 'Your place' : 'Next step up'}</small><h2>{st.n}</h2>{st.trial ? <><p>Trial on {C.fmtD(s, st.when, { day: 'numeric', month: 'long' })}. {st.m ? `Your club form so far: ${st.club.toFixed(1)} out of 10. It counts for a quarter.` : 'How you do for your club before then counts for a quarter.'}</p></> : <><Pegs at={st.at} of={st.of} /><p>{st.of} place{st.of > 1 ? 's' : ''} for {st.of > 1 ? GN[st.g][1] : `a ${GN[st.g][0]}`}, and you are {T.nth(st.at)} in line.{st.at > st.of ? ` ${st.names.at(-1)} has the last one.` : ''}{st.when != null ? ` Named on ${C.fmtD(s, st.when, { day: 'numeric', month: 'long' })}.` : ''}</p></>}</section>}
    {a ? <section className="lf-aim"><p><b>{a.n}</b><span>{a.done ? 'Done' : a.of > 1 ? `${a.now} of ${a.of}` : 'Not yet'}</span></p>{a.of > 1 && <i><b style={{ width: `${Math.min(100, a.now / a.of * 100)}%` }} /></i>}</section> : null}
    <nav className="lf-doors">{[['cal', 'Calendar', C.fmtD(s, s.d, { month: 'long' })], ['team', 'Team', 'Eleven and table'], ['you', 'You', 'Training and record']].map(([v, n, d]) => <button key={v} onClick={() => { tap('ui_swipe'); go(v) }}><b>{n}</b><small>{d}</small></button>)}</nav>
  </div>
}
export const NOTE = { trial: 'Two short tests you play yourself. Your club form and your coach’s word count too.', otrial: 'Two short tests in front of the T20 league sides.', ftrial: 'Two short tests in front of their scouts.', dlist: 'The list goes up on the wall.', tlist: 'Six sides, fifteen names each.', jlist: 'Fifteen or sixteen names for the whole state.', klist: 'The last step before the senior side.', slist: 'The selectors sit down that morning.', auction: 'Your name is read out, or it is not.', keep: 'Each side says who it keeps for next season.', review: 'Nothing left to play this year.' }
export { aims }
