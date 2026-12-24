// Pro Career: an unscripted life as a player or a manager. The story career next door is untouched.
import { useEffect, useMemo, useState, lazy, Suspense } from 'react'
import '../story/story.css'
import '../career/career.css'
import '../career/hub.css'
import './pro.css'
import { Create } from '../career/Career.jsx'
import { kitFor, row } from '../career/core.js'
import { setLook } from '../match3d/looks.js'
import { audio } from '../match3d/audio.js'
import * as H from './hero.js'
import * as M from './manager.js'
import * as A from './ahead.js'
import * as W from './world.js'
import { LEAGUES, NATS } from './data.js'
import { around, lookRow } from './match.js'
import { index, load, save, drop, live } from './store.js'
import { Btn, Link, Opt, Sheet, Result, kit, tap, Badge } from './ui.jsx'
import Player, { TABS as PT, prepare as pp } from './Player.jsx'
import Manager, { TABS as MT, prepare as mp } from './Manager.jsx'
const Match3D = lazy(() => import('../match3d/Match3D.jsx'))
const noteOf = s => s.mode === 'manager' ? { mode: 'manager', t: s.m.c >= 0 ? `${W.cn(s.m.c)}, season ${s.year}` : `Looking for a club, season ${s.year}` } : { mode: 'player', t: `${H.me(s)?.c >= 0 ? W.cn(H.me(s).c) : s.phase === 'end' ? 'Retired' : 'No club yet'}, season ${s.year}` }

export default function Pro({ onHome }) {
  const [s, setS] = useState(null), [, tick] = useState(0), [step, setStep] = useState('start'), [look, setLook_] = useState(null), [L, setL] = useState(index), [tab, setTab] = useState('home'), [menu, setMenu] = useState(false), [full, setFull] = useState(false), [res, setRes] = useState(null), [ask, setAsk] = useState(null), [boss, setBoss] = useState({ n: '', sex: 'm', err: 0 })
  const keep = x => { setFull(!save(x, noteOf(x))) }, act = f => { const r = f(s); if (r === 'boss') { M.fromPlayer(s, H.legacy(s).score); s.label = s.look.name; setTab('match') } keep(s); tick(n => n + 1) }, open = x => { if (!x) return; if (x.look?.hair) setLook(x.look.name, row({ ...x.look, role: x.look.role })); setS(x); setTab('match'); setStep('hub'); keep(x) }
  const match = useMemo(() => {
    if (step !== 'match' || !s?.play) return null; const P = s.play, me = s.mode === 'player' ? s.look.name : null, data = live.get(s.id), sex = s.sex
    for (const p of s.players) if (p.id !== 'hero') if (P.A.some(x => x.id === p.id) || P.B.some(x => x.id === p.id)) setLook(p.n, lookRow(p, sex)); if (me) setLook(me, row(s.look))
    return { ...P, story: { ...P.story, kit: P.nat ? kitFor(P.us) : kit(P.c), home: onHome, resume: data || undefined, save: d => live.set(s.id, d), first: false, firstBowl: false } }
  }, [step]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = '16-0 · Pro Career'; return () => { document.title = '16-0 · Can you go unbeaten?' } }, [])
  const start = () => { audio.unlock(); audio.load('match').catch(() => 0); act(s => { s.play ||= s.mode === 'manager' ? mp(s) : pp(s) }); setStep('match') }
  const done = o => { let r; act(s => { const P = s.play, S = { ...P, in: s.mode === 'player' }; r = s.mode === 'manager' ? M.finish(s, around(s, S, o)) : A.finish(s, around(s, S, o)); s.play = null; live.set(s.id, null) }); setRes(r); setStep('hub') }
  if (step === 'match' && match) return <Suspense fallback={<div className="st" />}><Match3D userXI={match.A} oppXI={match.B} userName={match.us} oppName={match.them} stage={match.nat ? 'Nations Cup' : LEAGUES[s.clubs[match.c].lg].n} ratingType="season" story={match.story} onQuit={() => setStep('hub')} onDone={done} /></Suspense>
  if (step === 'edit') return <Create init={s.look} onHome={() => setStep('hub')} onDone={p => { act(s => { const m = H.me(s); s.look = { ...s.look, ...p, role: s.look.role, nation: s.look.nation }; if (m) { delete s.used[m.n]; m.n = p.name; s.used[p.name] = 1 } s.label = p.name }); setStep('hub') }} />
  if (step === 'create') return <Create pro={kit(-1)} onHome={() => setStep('start')} onDone={p => { setLook_(p); setStep('path') }} />
  if (step === 'path') return <div className="st st-pick"><h2>How do you play?</h2><p>This decides where you start, and how far you could go.</p>{H.PATHS.map(p => <Opt key={p.id} t={p.n} d={p.d} onClick={() => { const x = H.newHero(look, p.id); open(x); setTab('moves') }} />)}<Link onClick={() => setStep('create')}>Back</Link></div>
  if (step === 'boss') return <div className="st hb-start"><header><Link onClick={() => setStep('start')}>Back</Link></header><div><h1>Your name</h1><label><span className="sr">Manager name</span><input value={boss.n} maxLength={26} autoFocus placeholder="First and last name" onChange={e => setBoss({ ...boss, n: e.target.value, err: 0 })} /></label>{boss.err > 0 && <p className="hb-err" role="alert">Write your name first.</p>}<div className="pr-seg">{[['m', 'Men’s cricket'], ['w', 'Women’s cricket']].map(([k, n]) => <button key={k} className={boss.sex === k ? 'on' : ''} aria-pressed={boss.sex === k} onClick={() => { tap(); setBoss({ ...boss, sex: k }) }}>{n}</button>)}</div><Btn onClick={() => { if (!boss.n.trim()) return setBoss({ ...boss, err: 1 }); open(M.newBoss(boss.n.trim(), undefined, { sex: boss.sex })) }}>Look for a club</Btn></div></div>
  if (step === 'start' || !s) return <div className="st hb-start pr-start"><header><Link onClick={onHome}>Main menu</Link></header><div><h1>Pro Career</h1><p>Nothing is written in advance. Every club, offer and headline comes from how you play.</p><Btn onClick={() => setStep('create')}>Player career</Btn><p>Start at 17 or 18 with nothing but talent. Win your place, change clubs, play for your country.</p><Btn quiet onClick={() => setStep('boss')}>Manager career</Btn><p>Take a small club. Buy, sell, bid at the auction, keep the board happy, and move up.</p>
    {L.length > 0 && <><h2>Carry on</h2><ul className="hb-slots">{L.map(x => <li key={x.id}><button onClick={() => { tap('ui_confirm'); open(load(x.id)) }}><span><b>{x.n}</b><small>{x.mode === 'manager' ? 'Manager' : 'Player'}. {x.t}</small></span></button>{ask === x.id ? <Link cls="hot" onClick={() => { drop(x.id); setL(index()); setAsk(null) }}>Really delete</Link> : <Link onClick={() => setAsk(x.id)}>Delete</Link>}</li>)}</ul></>}</div></div>
  const T = s.mode === 'manager' ? MT : PT, unread = (s.inbox || []).filter(m => !m.read).length, wait = !!s.ev, jobs = s.phase === 'jobs' || s.phase === 'end', c = s.mode === 'manager' ? s.m.c : H.me(s)?.c, K = kit(c)
  return <div className="hb" style={{ '--a': K.c1, '--b': K.c2 }}><header className="hb-top"><Link onClick={() => setMenu(true)}>Menu</Link><span>{c >= 0 ? W.cn(c) : s.label}</span>{!jobs && [['inbox', 'Inbox', 'M3 5h18v14H3zM3 6l9 7 9-7'], ['news', 'News', 'M4 4h13v16H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-3 1M7 8h7M7 12h7M7 16h4']].map(([k, n, d]) => <button key={k} className={`pr-ico ${tab === k ? 'on' : ''}`} aria-label={k === 'inbox' ? wait ? 'Inbox, a message needs your answer' : `Inbox, ${unread} unread` : n} aria-current={tab === k ? 'page' : undefined} onClick={() => { tap('ui_swipe'); setTab(k) }}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={d} /></svg>{k === 'inbox' && (wait || unread > 0) && <i className={`pr-dot ${wait ? 'hot' : ''}`}>{wait ? '!' : unread}</i>}</button>)}</header>
    {!jobs && <nav className="pr-nav">{T.map(([k, n]) => <button key={k} className={`${tab === k ? 'on' : ''} ${k === 'match' ? 'mid' : ''}`} aria-current={tab === k ? 'page' : undefined} onClick={() => { tap('ui_swipe'); setTab(k) }}>{n}</button>)}</nav>}
    {full && <p className="pr-full" role="alert">This device is out of space, so your career is not being saved. Delete an old career to make room.</p>}
    {s.mode === 'manager' ? <Manager s={s} act={act} tab={tab} setTab={setTab} onMatch={start} /> : <Player s={s} act={act} tab={tab} setTab={setTab} onMatch={start} onEdit={() => setStep('edit')} onHome={() => { setL(index()); setS(null); setStep('start') }} />}
    {res && <Result r={res} onNext={() => setRes(null)} />}
    {menu && <Sheet title={s.label} onClose={() => setMenu(false)}><p>Your career saves itself.</p><Btn onClick={() => setMenu(false)}>Carry on</Btn><Btn quiet onClick={() => { setMenu(false); setL(index()); setS(null); setStep('start') }}>All careers</Btn><Btn quiet onClick={onHome}>Main menu</Btn></Sheet>}</div>
}
