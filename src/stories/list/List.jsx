// The List: a whole life in cricket. This draws season by season what s1.js (and later s2.js ...) says.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import '../../story/story.css'
import '../../career/career.css'
import './list.css'
import { Cine, Choice, People, Tools } from '../../career/Career.jsx'
import { ok, say } from '../../career/core.js'
import { audio } from '../../match3d/audio.js'
import { setLook } from '../../match3d/looks.js'
import { mission } from '../../story/data.js'
import { SEASONS, TOTAL, load, store, wipe, fresh, beatOf, nextBeat, progress, apply, after, edge, deeds, painted, rowOf, sides, WHITES, FOES } from './core.js'
const Match3D = lazy(() => import('../../match3d/Match3D.jsx')), Preview = lazy(() => import('../../career/Preview.jsx'))
const CAST = { me: ['{me}', 'You'], raghav: ['Baba', 'Your father'], usha: ['Usha ma\'am', 'Games teacher'], kabir: ['Kabir Suri', 'The new boy'], bala: ['Bala', 'Opening bowler'], n: ['', ''] }
const SCHOOL = { c1: '#f4f4ee', c2: '#1d5f8a', c3: '#f4f4ee', ink: '#f4f4ee', pattern: 'plain', sponsor: ' ', trousers: '#6f7688' }
const PEOPLE = { cast: CAST, dress: c => ({ hero: { name: c.p.name, no: 12 }, tint: ['#1d5f8a', '#e0a13a'], kits: {}, own: { me: SCHOOL }, kids: c.season === 0 ? ['me', 'kabir', 'bala'] : [] }) }
const LIVE = 'story_list_live', live = { get: c => { try { const v = JSON.parse(localStorage.getItem(LIVE)); return v?.id === c.id && v.at === c.at ? v.data : null } catch { return null } }, set: (c, data) => { try { data ? localStorage.setItem(LIVE, JSON.stringify({ id: c.id, at: c.at, data })) : localStorage.removeItem(LIVE) } catch { /* fine */ } } }
const dressUp = c => { if (c) setLook(c.p.name, rowOf(c.p)); return c }, tap = () => { audio.unlock(); audio.play('ui_confirm') }
const Chips = ({ list, on, set }) => <div className="ls-chips">{list.map(([v, n]) => <button key={v} type="button" aria-pressed={on === v} className={on === v ? 'on' : ''} onClick={() => { audio.play('ui_tap'); set(v) }}>{n}</button>)}</div>
const FEEL = [['home', 'Baba', ['Hurt', 'Quiet', 'At ease', 'Proud']], ['coach', 'Usha ma\'am', ['Doubtful', 'Watching', 'Trusting', 'Sure of you']], ['kab', 'Kabir', ['Cold', 'Polite', 'A friend', 'A best friend']]]
/** How people feel about you, in a word. */
const People_ = ({ c }) => <ul className="ls-feel">{FEEL.map(([k, n, w]) => <li key={k}><b>{n}</b><span>{w[Math.min(3, Math.floor(c[k] / 25.01))]}</span></li>)}</ul>
const Body = ({ c }) => <p className="ls-body"><span>Form <i style={{ '--v': `${c.form}%` }} /></span><span>Legs <i style={{ '--v': `${c.energy}%` }} /></span></p>
/** The list itself: a typed sheet pinned to the wall. */
function Sheet({ l, c, mini }) { const rows = [...l.names.map((n, i) => ({ n, no: i + 1 })), ...(l.me ? [{ n: c.p.name, no: l.me, me: true }] : [])].sort((a, b) => a.no - b.no); return <div className={`ls-paper ${mini ? 'mini' : ''}`}><i className="ls-pin" /><h2>{l.t}</h2><ol>{rows.map((r, i) => <li key={r.n} className={r.me ? 'me' : ''} style={{ '--i': i }}><span>{r.no}.</span>{r.n}</li>)}{(l.out || []).map(n => <li key={n} className="out"><span />{n}</li>)}</ol><p>{l.by}</p></div> }
const Wall = ({ children, foot }) => <div className="ls"><main>{children}</main><footer>{foot}</footer></div>
const Next = ({ on, children = 'Carry on' }) => <button className="ls-btn" onClick={() => { tap(); on() }}>{children}</button>
function Start({ onHome, onDone }) {
  const [p, setP] = useState({ name: '', sex: 'm', role: 'all-rounder', hand: 'R', skin: 6, hair: 'short', nation: 'India', no: 12, age: 12 }), [err, setErr] = useState(false), snap = useRef(null), set = k => v => setP(q => ({ ...q, [k]: v, ...(k === 'sex' ? { hair: v === 'w' ? 'highpony' : 'short' } : {}) })), row = useMemo(() => rowOf(p), [p.sex, p.role, p.hand, p.skin, p.hair]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = () => { if (!p.name.trim()) return setErr(true); tap(); onDone({ ...p, name: p.name.trim().includes(' ') ? p.name.trim() : `${p.name.trim()} Naik`, face_: snap.current?.() || null }) }
  return <div className="ls ls-start"><header><button className="ui-link" onClick={onHome}>Back</button></header><div className="ls-you"><Suspense fallback={null}><Preview row={row} kit={WHITES} name=" " no="" close={0} snap={snap} /></Suspense></div>
    <main><h1>You are twelve. Who are you?</h1><label>Your name<input value={p.name} maxLength={22} autoComplete="off" onChange={e => { set('name')(e.target.value); setErr(false) }} /></label>{err && <p className="ls-err" role="alert">Your teacher needs a name for the list.</p>}
      <Chips list={[['m', 'Boy'], ['w', 'Girl']]} on={p.sex} set={set('sex')} /><h3>What do you love most?</h3><Chips list={[['opener', 'Batting'], ['pace-bowler', 'Fast bowling'], ['spin-bowler', 'Spin'], ['all-rounder', 'All of it']]} on={p.role} set={set('role')} /><h3>Which hand?</h3><Chips list={[['R', 'Right'], ['L', 'Left']]} on={p.hand} set={set('hand')} />
      <h3>Hair</h3><Chips list={p.sex === 'w' ? [['highpony', 'Ponytail'], ['plait', 'Plait'], ['bob', 'Bob'], ['curls', 'Curls']] : [['short', 'Short'], ['curly', 'Curly'], ['side', 'Side part'], ['spiky', 'Messy']]} on={p.hair} set={set('hair')} /><h3>Skin</h3><div className="ls-dots">{['#c88a63', '#b2744d', '#965c3a', '#784529', '#5b331e'].map((col, i) => <button key={col} type="button" aria-label={`Skin tone ${i + 1}`} aria-pressed={p.skin === i + 4} style={{ background: col }} onClick={() => set('skin')(i + 4)} />)}</div></main>
    <footer><button className="ls-btn" onClick={go}>Go to school</button></footer></div>
}
function Hub({ c, onPlay, onHome, onRestart }) {
  const [tab, setTab] = useState(null), [ask, setAsk] = useState(false), S = SEASONS[c.season], L = S.beats, at = L.findIndex(b => b.id === c.at), seen = L.slice(0, c.done ? L.length : at).filter(b => b.list).at(-1), b = beatOf(c), day = L.slice(0, at + 1).filter(x => x.day && (!x.when || ok(x.when, c))).at(-1)?.day, D = deeds(c)
  useEffect(() => { audio.scene('warm') }, [])
  const what = c.done ? 'The season is over' : b.m ? `${b.m.t}: ${b.m.opp}` : b.week ? 'After school' : b.d ? 'Something to answer' : b.list ? 'A new list is up' : at === 0 ? 'Begin' : 'The story goes on'
  if (tab === 'did') return <Wall foot={<Next on={() => setTab(null)}>Back</Next>}><h1>What you did</h1>{D.length ? <ul className="ls-did">{D.map(d => <li key={d.t}><b>{d.t}</b>{d.so.map(s => <span key={s}>{s}</span>)}</li>)}</ul> : <p className="ls-lead">Nothing yet. It will not stay empty.</p>}<p className="ls-lead">Some of these are not finished with you.</p></Wall>
  if (tab === 'board') return <Wall foot={<Next on={() => setTab(null)}>Back</Next>}><Board c={c} add={painted(c)} /></Wall>
  return <div className="ls ls-hub"><header><button className="ui-link" onClick={onHome}>Stories</button><span>Season {c.season + 1} of {TOTAL}</span></header><main>
    <div className="ls-me">{c.p.face_ ? <img src={c.p.face_} alt="" /> : <i />}<div><h1>{c.p.name}</h1><p>{S.age} years old. {seen ? (seen.list.me > 11 ? 'Twelfth in the school eleven.' : 'In the school eleven.') : 'Not on any list yet.'}</p></div></div>
    {seen ? <Sheet l={seen.list} c={c} mini /> : <div className="ls-paper mini empty"><i className="ls-pin" /><h2>{S.list}</h2><p>Goes up on Monday.</p></div>}
    <p className="ls-goal">{S.aim}</p><People_ c={c} /><Body c={c} />
    <div className="ls-links"><button onClick={() => { audio.play('ui_tap'); setTab('did') }}>What you did</button><button onClick={() => { audio.play('ui_tap'); setTab('board') }}>The school board</button></div>
    {ask ? <p className="ls-ask">This rubs out the whole story. <button onClick={onRestart}>Start again</button> <button onClick={() => setAsk(false)}>Keep it</button></p> : <button className="ls-small" onClick={() => setAsk(true)}>Start this story again</button>}</main>
    <footer><button className="ls-btn" onClick={() => { tap(); onPlay() }}><small>{day}</small>{live.get(c) ? 'Back to the match' : what}</button></footer></div>
}
function Board({ c, add = [] }) { const OLD = [['P. Toppo, first to finish school cricket at 40 not out', '1974'], ['S. Mohanty, hat-trick', '1981'], ['K. Ekka, caught six in a day', '1983'], ['The 1986 eleven, beat the railway men', '1986'], ['R. Sahu, district side', '1990'], ['M. Khan, bowled all day', '1994'], ['L. Kindo, district side', '1997'], ['A. Das, umpire, state', '2001'], ['J. Tirkey, district side', '2005']]; return <div className="ls-board"><h1>First from this school</h1><ol>{OLD.map(([t, y]) => <li key={t}><span>{t}</span><em>{y}</em></li>)}{add.map(([k, t, y]) => <li key={k} className={t ? 'new' : 'gap'}><span>{say(t, c)}</span><em>{y}</em></li>)}</ol></div> }
function Week({ w, c, onDo, onDrill, onDone }) {
  const got = c.wk?.id === c.at ? c.wk.got : [], left = w.n - got.length, [now, setNow] = useState(null)
  if (now) return <Cine lines={now.s} c={c} bg={now.bg} onDone={() => setNow(null)} />
  return <Wall foot={left <= 0 ? <Next on={onDone} /> : <p className="ls-left">{left} left to pick</p>}><h1>{w.t}</h1><p className="ls-lead">{w.q}</p><div className="ls-acts">{w.acts.map(a => <button key={a.id} disabled={got.includes(a.id) || left <= 0} className={got.includes(a.id) ? 'did' : ''} onClick={() => { tap(); onDo(a, { id: c.at, got: [...got, a.id] }); setNow(a) }}>{a.l}</button>)}<button disabled={got.includes('drill') || left <= 0} className={got.includes('drill') ? 'did' : ''} onClick={onDrill}>Six balls against Kabir, you play</button></div><Body c={c} /></Wall>
}
function Result({ s, c, onDone }) { useEffect(() => { audio.play(s.won ? 'crowd_cheer' : 'crowd_groan', { vol: .35 }) }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Wall foot={<Next on={onDone} />}><p className="ls-lead">Kesarpur Cup, first match</p><h1>{s.won ? 'Won' : 'Lost'} against {s.opp}</h1><div className="ls-score"><p><b>Model School</b>{s.us}</p><p><b>{s.opp}</b>{s.them}</p></div><p className="ls-lead">{s.line}</p>{s.saw.filter(x => ok(x[0], c)).map(x => <p key={x[0]} className="ls-lead"><strong>{x[1]}</strong></p>)}</Wall> }
function End({ c, onHome }) { const S = SEASONS[c.season], D = deeds(c); return <Wall foot={<Next on={onHome}>Back to the stories</Next>}><p className="ls-lead">Season {c.season + 1} of {TOTAL} is over</p><h1>{S.t}</h1><p className="ls-lead">You played {c.log.length} matches and won {c.w}.</p><h2>What you did</h2><ul className="ls-did">{D.map(d => <li key={d.t}><b>{d.t}</b>{d.so.map(s => <span key={s}>{s}</span>)}</li>)}</ul><p className="ls-lead">{S.after} It is not written yet. Your story is saved and will carry on from here.</p></Wall> }
export default function List({ onHome }) {
  const [c, setC] = useState(() => dressUp(load())), [step, setStep] = useState('hub'), [out, setOut] = useState(null), [key, setKey] = useState(0), put = v => setC(q => store({ ...q, ...v }))
  useEffect(() => () => audio.scene(null), [])
  const beat = c && beatOf(c), drill = c?.drill, m = drill ? { t: 'Six balls against Kabir', opp: 'Kabir\'s side', kind: 'chase', need: 9, balls: 6, down: 4 } : beat?.m
  const game = useMemo(() => { if (!m || step !== 'match') return null; const hard = drill ? 0 : edge(c), resume = drill ? null : live.get(c), at = c
    const chat = { four: ['kabir', 'That one is gone.'], six: ['kabir', 'It is in the neem tree!'], wicket: ['usha', 'Good. Again.'], dot: ['usha', 'Watch the ball, not the boy.'], out: ['usha', 'Next one. It is only a ball.'] }, used = {}
    return { ...sides(c, m), story: { ...m, need: m.kind === 'chase' ? Math.max(4, m.need + hard) : m.need, place: 'school', time: m.final ? 'sunset' : 'day', no: m.ease ? 0 : 1, lives: 3, home: onHome, resume, save: d => !drill && live.set(at, d), first: !c.taught, firstBowl: m.kind === 'hunt', perks: [], hero: c.p.name, partner: 'Kabir Suri', kit: WHITES, okit: FOES[m.opp],
      banter: ev => { const l = chat[ev]; if (!l || (used[ev] = (used[ev] || 0) + 1) > 1) return null; return { name: CAST[l[0]][0], img: `/art/cast/${l[0]}.webp`, text: l[1] } } } } }, [step, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <Start onHome={onHome} onDone={p => setC(store(dressUp(fresh(p))))} />
  const advance = v => { const q = { ...c, ...v, wk: null }, n = nextBeat(q); setOut(null); setC(store(n ? { ...q, at: n.id } : { ...q, done: true })); setStep(!n ? 'end' : n.m || n.week ? 'hub' : 'play') }
  const view = () => {
    if (step === 'end' || (c.done && step === 'play')) return <End c={c} onHome={onHome} />
    if (step === 'hub') return <Hub c={c} onHome={onHome} onRestart={() => { wipe(); live.set(c, null); setC(null) }} onPlay={() => { audio.load('match').catch(() => 0); setKey(k => k + 1); setStep(live.get(c) ? 'match' : 'play') }} />
    if (step === 'match' && game) { const names = drill ? ['Your side', m.opp] : [m.home || 'Model School', m.opp]; return <Suspense fallback={<div className="ls" />}><Match3D key={key} userXI={game.userXI} oppXI={game.oppXI} userName={names[0]} oppName={names[1]} stage={m.t} ratingType="season" story={game.story} onQuit={() => { put({ drill: null }); setStep('hub') }} onDone={o => { if (drill) { put({ ...apply(c, { form: o?.won ? 14 : 6, energy: -10, kab: 4 }), drill: null, taught: true, wk: { id: c.at, got: [...(c.wk?.id === c.at ? c.wk.got : []), 'drill'] } }); return setStep('play') } live.set(c, null); setOut(o); put({ taught: true }); setStep('after') }} /></Suspense> }
    const k = `${c.at}-${step}-${key}`
    if (beat.m && step === 'after') { const v = after(c, m, out), L = out?.won ? m.win : m.lose; return L ? <Cine key={k} lines={L} c={v} bg="street" onDone={() => advance(v)} /> : <Skip key={k} on={() => advance(v)} /> }
    if (beat.m) return <Cine key={k} lines={[...m.pre, ['n', `${m.t}. ${mission({ ...m, need: m.kind === 'chase' ? Math.max(4, m.need + edge(c)) : m.need })}.`, 0, '', 'me', 'idle@school']]} c={c} bg="street" head={[beat.day || 'Kesarpur Cup', m.t]} onDone={() => { audio.scene(null); setKey(q => q + 1); setStep('match') }} />
    if (beat.s) return <Cine key={k} lines={beat.s} c={c} bg={beat.bg} head={beat.head || (beat.day ? [beat.day, ''] : null)} onDone={() => advance()} />
    if (beat.d) return <Choice key={k} d={{ ...beat.d, q: beat.d.q }} c={c} small={beat.small} onPick={q => advance(apply(c, q.fx))} />
    if (beat.week) return <Week key={k} w={beat.week} c={c} onDo={(a, wk) => put({ ...apply(c, a.fx), wk })} onDrill={() => { tap(); put({ drill: true }); setKey(q => q + 1); setStep('match') }} onDone={() => advance()} />
    if (beat.list) return <Wall key={k} foot={<Next on={() => advance()} />}><Sheet l={beat.list} c={c} /><p className="ls-lead">{beat.list.note}</p></Wall>
    if (beat.board) return <Wall key={k} foot={<Next on={() => advance()} />}><Board c={c} add={(beat.board.add || []).filter(a => ok(a[0], c))} /></Wall>
    if (beat.sim) return <Result key={k} s={beat.sim} c={c} onDone={() => advance()} />
    return null
  }
  return <People.Provider value={PEOPLE}><Tools.Provider value={() => setStep('hub')}>{view()}</Tools.Provider></People.Provider>
}
function Skip({ on }) { useEffect(() => { on() }, []); return <div className="ls" /> } // eslint-disable-line react-hooks/exhaustive-deps
export const summary = () => { const c = load(); return c ? { name: c.p.name, face: c.p.face_, line: `Season ${c.season + 1} of ${TOTAL}, age ${SEASONS[c.season].age}`, part: (c.season + progress(c)) / TOTAL, done: false } : null }
