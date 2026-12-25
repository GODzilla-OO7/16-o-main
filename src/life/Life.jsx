// The player career. One home page; calendar, team and you open from it and close back to it.
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import '../story/story.css'
import '../career/career.css'
import '../career/hub.css'
import '../pro/pro.css'
import './life.css'
import { Create } from '../career/Career.jsx'
import { row } from '../career/core.js'
import { setLook } from '../match3d/looks.js'
import { audio } from '../match3d/audio.js'
import * as L from './life.js'
import * as S from './sim.js'
import { answer } from './asks.js'
import { kit, dress, face } from './look.js'
import { index, load, save, drop, live } from './store.js'
import { Btn, Link, Sheet, tap } from './bits.jsx'
import Home from './Home.jsx'
import { Calendar, Team, You, Clubs, Call, Inbox, Paper, Card, Trip, List, Trial, Auction, Review, Ask, Ground } from './Pages.jsx'
const Boss = lazy(() => import('./Boss.jsx'))
const Match3D = lazy(() => import('../match3d/Match3D.jsx'))
const { STATES, HOMES, C, T } = L
const DARK = { c1: '#f2efe6', c2: '#8a6a3a', c3: '#ffffff', ink: '#2a2c34', pattern: 'plain', sponsor: '' }
const crowdOf = lv => lv >= 9 ? 1 : lv === 7 ? .3 : .12
/** What has to be seen before the home page comes back, in order. It is read from the save, so nothing is lost if the phone goes off. */
const pending = s => s.trip && !s.seen && (s.trip.M.length || s.trip.items.length) ? 'trip' : s.ask ? 'ask' : s.trial && !s.trial.shut ? 'trial' : s.call ? 'call' : s.show ? 'list' : s.auc && !s.auc.shut ? 'auction' : s.review ? 'review' : null
export default function Life({ onHome }) {
  const [s, setS] = useState(null), [, tick] = useState(0), [step, setStep] = useState('start'), [p, setP] = useState(null), [st, setSt] = useState(null), [view, setView] = useState('home'), [arg, setArg] = useState(null), [menu, setMenu] = useState(false), [ask, setAsk] = useState(null), [full, setFull] = useState(false), [list, setList] = useState(index), top = useRef(null)
  const keep = x => setFull(!save(x, `${x.h.a}, ${teamNow(x)}`)), act = f => { const r = f(s); keep(s); tick(n => n + 1); return r }, go = (v, a = null) => { setView(v); setArg(a) }
  const open = x => { if (!x) return; x.h.coins ??= 300; x.h.own ??= []; x.h.done_ ??= []; setLook(x.h.n, row({ ...x.face, role: x.h.r })); setS(x); setView('home'); setStep('hub'); keep(x) }
  useEffect(() => { document.title = '16-0 · Career'; return () => { document.title = '16-0 · Can you go unbeaten?' } }, [])
  useEffect(() => { top.current?.scrollIntoView?.({ block: 'start' }) }, [view, arg, s?.d, s?.seen, s?.ask, s?.show])
  const forward = (to, how) => { act(s => { s.how ??= 'all'; s.notice = null; L.go(s, to, how || s.how) }); setView(s.stop === 'match' ? 'ground' : 'home') }
  // ── Playing ──
  const game = useMemo(() => {
    if (step !== 'match' || !s) return null; const me = s.h.n, asXI = l => l.map(q => ({ id: q.id, name: q.n, role: q.r, nationality: 'India', batting: Math.round(48 + q.b * .48), bowling: q.w < 22 ? 10 : Math.round(46 + q.w * .5), overall: 70 })), looks = l => l.forEach(q => q.id !== 'hero' && setLook(q.n, face(q))); setLook(me, row({ ...s.face, role: s.h.r })); const saved = live.get(s.id)
    if (s.trial && !s.trial.shut && !s.play) {
      const t = s.trial, q = t.tests[t.got.length], key = t.key || (t.fr != null ? 'f' + t.fr : 'd' + s.di), k = kit(s, key), l = C.squad(s, key).filter(x => x.id !== 'hero'), xi = L.choose(l, 'od').map(x => ({ ...x, b: x.b, w: x.w })), bat = q.kind === 'chase' || q.kind === 'survive', mine = [{ id: 'hero', n: me, r: s.h.r, b: L.heroB(s.h, 'od'), w: Math.max(30, L.heroW(s.h, 'od')) }, ...xi.slice(0, 10)]; looks(xi)
      const other = L.choose(C.squad(s, t.key ? t.key : t.fr != null ? 'f' + (t.fr + 3) % 10 : 'd' + (s.di + 1) % 4).filter(x => x.id !== 'hero'), 'od'); looks(other); return { us: 'Trial A', them: 'Trial B', stage: t.k === 'mv' ? `Trial: ${C.tn(s, t.key)}` : t.k === 'dist' ? 'District trial' : t.k === 'u23' ? 'Under-23 trial' : 'Open nets', A: asXI(mine), B: asXI(other.map(x => ({ ...x }))), test: true, story: { kind: q.kind, need: q.need, balls: q.balls, down: 0, no: t.no, boss: 0, lives: 0, perks: [], hero: me, solo: bat, place: 'maidan', time: 'day', overs: 20, base: bat ? 60 : 90, kit: t.fr != null || t.key ? k : DARK, card: bat ? [[me, 0, 0, 1, 1], [mine[1].n, 0, 0, 1]] : undefined, brief: `Test ${t.got.length + 1} of 2. ${q.n}.`, home: onHome, resume: saved || undefined, save: d => live.set(s.id, d), first: t.k === 'dist' && s.y === 2026, firstBowl: t.k === 'dist' && s.y === 2026 } }
    }
    const P = s.play; if (!P) return null; const g = P.g, M = P.mo, i = S.cur(g), lv = C.COMP[P.c].lv, big = g.f === 'fc', b = P.b, us = g.S[b], them = g.S[1 - b]; looks(us.xi); looks(them.xi); const k1 = dress(s, P.key); dress(s, P.opp)
    const card = i.bat.map((q, k) => [g.S[i.t].xi[k].n, q[0], q[1], q[2], g.S[i.t].xi[k].id === 'hero' ? 1 : 0]).filter(q => q[3]), base = i.target && (M.kind === 'chase' || M.kind === 'defend') ? i.target : i.runs, start = !s.fl.shot; return { us: us.n, them: them.n, stage: L.C.COMP[P.c].n + (P.ko ? ` ${P.ko.toLowerCase()}` : ''), A: asXI(us.xi), B: asXI(them.xi), story: { kind: M.kind, need: M.need, balls: M.balls, down: M.down, no: P.no, boss: 0, lives: 0, perks: [], hero: s.h.n, card, base, overs: big ? Math.ceil((i.balls + M.balls) / 6) : S.FMT[g.f].ov, long: big ? S.dayOf(g) : undefined, place: lv <= 3 ? 'maidan' : undefined, crowd: crowdOf(lv), time: 'day', kit: k1, brief: T.scene(s, P), home: onHome, resume: saved || undefined, save: d => live.set(s.id, d), first: start, firstBowl: start } }
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps
  const play = () => { audio.unlock(); audio.load('match').catch(() => 0); const ok = act(s => { s.seen = 1; return s.play || L.prepare(s, L.next(s), s.fl.go ? undefined : L.bats(s.h) ? ['chase'] : ['defend']) }); if (ok) return setStep('match'); act(s => { const c = L.quick(s); s.last = c.rain ? null : c.id; s.notice = c.rain ? T.rain(s, { opp: 'c0' }).split('.')[0] + '.' : 'The match never came down to you today, so it was played out.' }); go(s.last ? 'card' : 'home', s.last) }
  const done = o => { live.set(s.id, null); if (game.test) { act(s => { const v = L.testMark(s.trial.tests[s.trial.got.length], o); L.testDone(s, v); s.fl.shot = 1; trialEnd(s) }); setStep('hub'); return go('home') } const c = act(s => { s.fl.go = 1; s.fl.shot = 1; const r = L.played(s, o); s.last = r.id; return r }); setStep('hub'); go('card', c.id) }
  const simOne = () => { const c = act(s => { s.seen = 1; const c = L.quick(s); s.last = c.rain ? null : c.id; if (c.rain) s.notice = s.trip?.items.at(-1)?.t; return c }); c.rain ? go('home') : go('card', c.id) }
  /** From the home page: go to the match day and straight on, unless something on the way needs you first. */
  const onto = f => () => { const m = L.next(s); act(s => { s.notice = null; if (m.d > s.d) L.go(s, m.d, 'mine') }); const q = L.next(s); if (q?.d === s.d && (s.stop === 'match' || !pending(s)) && !s.ask && !L.hurt(s)) return f(); setView('home') }
  if (step === 'match' && game) return <Suspense fallback={<div className="st" />}><Match3D userXI={game.A} oppXI={game.B} userName={game.us} oppName={game.them} stage={game.stage} ratingType="season" story={game.story} onQuit={() => setStep('hub')} onDone={done} /></Suspense>
  if (step === 'boss') return <Suspense fallback={<div className="st" />}><Boss save={st} onHome={onHome} onBack={() => { setSt(null); setList(index()); setStep('start') }} /></Suspense>
  // ── Beginning ──
  if (step === 'create') return <Create pro={{ ...DARK, simple: true }} onHome={() => setStep('start')} onDone={q => { setP(q); setStep('where') }} />
  if (step === 'edit') return <Create init={s.face} onHome={() => setStep('hub')} onDone={q => { act(s => { s.face = { ...s.face, ...q, role: s.h.r }; if (q.name !== s.h.n) { for (const c of Object.values(s.comps)) if (c.P.hero) c.P.hero.n = q.name; s.h.n = q.name; s.label = q.name } setLook(q.name, row({ ...s.face })) }); setStep('hub') }} />
  if (step === 'where') return <Where st={st} setSt={setSt} onBack={() => st == null ? setStep('create') : setSt(null)} onDone={(a, d) => { open(L.newLife(p, a, d)); setView('hello') }} />
  if (step === 'start' || !s) return <div className="st sw lf-start"><header><Link onClick={onHome}>Main menu</Link></header><div><h1>Career</h1><p>Be a player: start at 17 with a small club and work your way up. Or be a manager: take any side you like today.</p><Btn onClick={() => { setP(null); setSt(null); setStep('create') }}>New player</Btn><Btn quiet onClick={() => { setSt(null); setStep('boss') }}>New manager</Btn>{list.length > 0 && <><h2>Carry on</h2><ul className="lf-saves">{list.map(x => <li key={x.id}><button onClick={() => { tap('ui_confirm'); if (x.id[0] === 'b') { setSt(load(x.id)); setStep('boss') } else open(load(x.id)) }}><b>{x.n}</b><small>{x.t}</small></button>{ask === x.id ? <Link cls="hot" onClick={() => { drop(x.id); setList(index()); setAsk(null) }}>Really delete</Link> : <Link onClick={() => setAsk(x.id)}>Delete</Link>}</li>)}</ul></>}<p className="lf-dim lf-credit">Players, sides and dates are real, from July to December 2026. Ratings are the game's own, worked out in part from match data by Cricsheet (cricsheet.org), used under the Open Data Commons Attribution License. Everything that happens after you start is made up by the game. Not connected with any player, board or league.</p></div></div>
  if (view === 'hello') { const m = L.next(s); return <Hello s={s} m={m} onGo={() => { act(s => { L.go(s, m.d, 'mine'); s.seen = 1 }); go('ground') }} /> }
  const q = view === 'card' ? null : pending(s), K = kit(s, L.wearing(s)), P = { s, act, go, arg, forward, back: () => go('home') }, page = q || view
  const seen = f => () => { act(f); }, body = page === 'trip' ? <Trip {...P} onNext={() => { act(s => { s.seen = 1 }); setView(s.stop === 'match' ? 'ground' : 'home') }} /> : page === 'ask' ? <Ask {...P} onPick={i => act(s => { s.notice = answer(s, i) })} /> : page === 'trial' ? <Trial {...P} onPlay={() => { audio.unlock(); audio.load('match').catch(() => 0); setStep('match') }} onSim={() => act(s => { L.testDone(s, L.testSim(s)); trialEnd(s) })} onShut={seen(s => { s.trial.shut = 1 })} /> : page === 'call' ? <Call {...P} onShut={seen(s => { s.call = null })} /> : page === 'list' ? <List {...P} onShut={seen(s => { s.show = null })} /> : page === 'auction' ? <Auction {...P} onShut={seen(s => { s.auc.shut = 1 })} /> : page === 'review' ? <Review {...P} onNext={() => { act(s => { L.nextYear(s); s.how ??= 'all' }); go('home') }} />
    : page === 'cal' ? <Calendar {...P} /> : page === 'team' ? <Team {...P} /> : page === 'you' ? <You {...P} onEdit={() => setStep('edit')} /> : page === 'clubs' ? <Clubs {...P} /> : page === 'inbox' ? <Inbox {...P} /> : page === 'paper' ? <Paper {...P} /> : page === 'card' ? <Card {...P} /> : page === 'ground' && L.next(s)?.d === s.d ? <Ground {...P} onPlay={play} onSim={simOne} /> : <Home {...P} onPlay={onto(play)} onSim={onto(simOne)} onMenu={() => setMenu(true)} />
  return <div className="lf sw" ref={top} style={{ '--a': K.c1, '--b': K.c2, '--i': K.ink }}>{full && <p className="lf-full" role="alert">This phone is out of space, so your career is not being saved. Delete an old one to make room.</p>}{body}{menu && <Sheet title={s.label} onClose={() => setMenu(false)}><p>Your career saves itself after everything you do.</p><Btn onClick={() => setMenu(false)}>Carry on</Btn><Btn quiet onClick={() => { setMenu(false); setList(index()); setS(null); setStep('start') }}>All careers</Btn><Btn quiet onClick={onHome}>Main menu</Btn></Sheet>}</div>
}
export const teamNow = s => C.tn(s, L.wearing(s))
const trialEnd = s => { if (s.trial.total != null && s.trial.fr != null && s.h.reg) s.h.reg.mark = s.trial.total }
function Hello({ s, m, onGo }) { return <div className="lf sw lf-hello" style={{ '--a': kit(s, m.key).c1, '--b': kit(s, m.key).c2 }}><main><h1>You are 17.</h1><p>You play for <b>{C.tn(s, m.key)}</b> on a public ground with trees for a boundary. Nobody gets paid.</p><p>The first match of the year is on {C.fmtD(s, m.d)}, against {C.tn(s, m.opp)}.</p><Btn onClick={onGo}>Go to the ground</Btn></main></div> }
const crowd = q => q >= 64 ? 'Very hard to get into' : q >= 60 ? 'Hard to get into' : q >= 55 ? 'A fair chance' : 'Quicker way in, weaker side'
function Where({ st, setSt, onBack, onDone }) {
  const [q, setQ] = useState(''), X = HOMES.filter(t => t.n.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => a.n < b.n ? -1 : 1), t = st != null && STATES[st]
  if (t) return <div className="st sw lf-where"><header><Link onClick={onBack}>Back</Link></header><main><h1>Where in {t.n}?</h1><p>Your club is here, and this is the district side you will try to get into.</p><div className="lf-picks">{t.d.map((d, i) => <button key={d} onClick={() => { tap('ui_confirm'); onDone(st, i) }}><b>{d}</b></button>)}</div></main></div>
  return <div className="st sw lf-where"><header><Link onClick={onBack}>Back</Link></header><main><h1>Where are you from?</h1><p>This is the state you will try to play for. A strong side is harder to get into, and more people watch it.</p><label className="lf-find"><span className="sr">Find a state</span><input value={q} placeholder="Find a state" onChange={e => setQ(e.target.value)} /></label><div className="lf-picks one">{X.map(t => <button key={t.id} onClick={() => { tap(); setSt(t.id); setQ('') }}><i style={{ background: `linear-gradient(120deg, ${t.c1} 62%, ${t.c2} 62%)` }} /><b>{t.n}</b><small>{crowd(t.q)}</small></button>)}{!X.length && <p>No state by that name.</p>}</div></main></div>
}
