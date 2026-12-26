// Career mode: create a player, then live ten seasons of scenes, choices and matches.
import { createContext, useContext, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import '../story/story.css'
import './career.css'
import './hub.css'
import Hub, { Menu, Teams, Bars } from './Hub.jsx'
import { Doors, MakeManager, Desk, ManagerDesk } from './Desk.jsx'
import { migrate, xiOf } from './economy.js'
import { fixtures as mgrFixtures, recordFixture } from './manager.js'
import { opponentXI } from '../season/engine.js'
import { SEASONS, CAST, TROPHY, HEARTBREAK, ENDINGS, EPILOGUE, NEWS, BANTER } from './script.js'
import { PERKS, mission } from '../story/data.js'
import { SKIN, setLook } from '../match3d/looks.js'
import { Burst } from '../ui/Burst.jsx'
import { teamStyle } from '../ui/teams.js'
import { NATIONS, IPL, OPT, HAIR_W, DEF, row, kitFor, load, store, clamp, ok, pick, foe, mine, say, beside, squad, rivals, live, fixtures, table, record, saves } from './core.js'
import { audio } from '../match3d/audio.js'
import { FixFace, warmFaces } from './Face.jsx'
import { Cine, Choice, Tools } from './scene.jsx'
import { Create } from './MakePlayer.jsx'
import { startMusic } from '../utils/audioEngine.js'
const Match3D = lazy(() => import('../match3d/Match3D.jsx')), Preview = lazy(() => import('./Preview.jsx'))
const Cup = () => <svg viewBox="0 0 200 240" className="cr-cup" aria-hidden="true"><defs><linearGradient id="cg" x1="0" x2="1"><stop offset="0" stopColor="#8f5a00" /><stop offset=".35" stopColor="#ffd23f" /><stop offset=".55" stopColor="#fff6c9" /><stop offset="1" stopColor="#b06f00" /></linearGradient></defs><path fill="none" stroke="url(#cg)" strokeWidth="11" d="M52 48C8 40 14 108 72 116M148 48c44-8 38 60-20 68" /><path fill="url(#cg)" d="M46 26h108c0 70-18 108-44 118v28h22l12 26H56l12-26h22v-28C64 134 46 96 46 26z" /><path fill="#1b1f3f" d="M44 198h112v26H44z" /></svg>
// ── The ten seasons ──────────────────────────────────────────────────────
// A career plays matches. Scenes and decisions belong to the stories, never to a career.
const isMatch = (beat, v) => !!beat?.m && (!beat.m.when || ok(beat.m.when, v))
/** A player career only ever stands on a match: scenes and decisions live in the stories. */
const normBeat = v => { if (!v || v.role === 'manager') return v; const T = SEASONS[v.season] || SEASONS[0]; let b = v.beat || 0; while (T.beats[b] && !isMatch(T.beats[b], v)) b++; return b === v.beat ? v : { ...v, beat: b } }
const open_ = v => { if (v) { v.id ||= `c${Date.now()}`; v.label ||= v.p?.name || v.m?.name || 'My career'; v.log ||= []; migrate(v); if (v.role !== 'manager') { let b = v.beat || 0; while (SEASONS[v.season || 0].beats[b] && !isMatch(SEASONS[v.season || 0].beats[b], v)) b++; v.beat = b } if (v.p) setLook(v.p.name, row(v.p)) } return v }
const newCareer = p => ({ id: `c${Date.now()}`, label: p.name, role: 'player', contract: { fee: 0.4, years: 3, signed: 0, club: p.team }, log: [], p, season: 0, beat: 0, heart: 50, fame: 20, honour: 50, flags: [], perks: [], cups: [], w: 0, l: 0, salt: Math.floor(Math.random() * 3) })
const newManager = m => ({ id: `c${Date.now()}`, label: m.name, role: 'manager', m: { ...m, xi: [], tactics: { approach: 60, newBall: 45, field: 55 }, purse: 92, signings: [], round: 0 }, log: [], season: 0, beat: 0, heart: 50, fame: 30, honour: 50, flags: [], perks: [], cups: [], w: 0, l: 0, salt: Math.floor(Math.random() * 3) })
export default function Career({ onHome }) {
  const [c, setC] = useState(null), [step, setStep] = useState('card'), [label, setLabel] = useState(null), [mode, setMode] = useState(null), [mm, setMM] = useState(null), [menu, setMenu] = useState(false), [saved, setSaved] = useState(false), [out, setOut] = useState(null), [key, setKey] = useState(0), midC = useRef(null)
  useEffect(() => () => { audio.scene(null); try { if (localStorage.getItem('cricket-music-muted') !== 'true') startMusic() } catch { /* fine */ } }, [])
  useEffect(() => { if (step === 'card' && c?.beat) audio.scene('warm'); if (step === 'review' || step === 'end') audio.scene('glory') }, [step]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { warmFaces() }, [])
  const S = c && SEASONS[c.season], beat = S?.beats[c.beat], put = v => setC(q => store(normBeat({ ...q, ...v })))
  const apply = (v, fx) => ({ heart: clamp(v.heart + (fx.heart || 0)), fame: clamp(v.fame + (fx.fame || 0)), honour: clamp(v.honour + (fx.honour || 0)), hard: fx.hard || 0, flags: [...new Set([...v.flags, ...(fx.set || [])])], perks: fx.perk ? [...new Set([...v.perks, fx.perk])] : v.perks })
  // Move on, stepping over beats whose condition is not met.
  const advance = (extra = {}, to = 'play') => { const v = { ...c, ...midC.current, ...extra }; midC.current = null; let s = v.season, b = v.beat + 1; while (SEASONS[s].beats[b] && !isMatch(SEASONS[s].beats[b], v)) b++; setOut(null); if (b >= SEASONS[s].beats.length) { setC(store({ ...v, beat: b - 1, done: true })); return setStep(to === 'card' ? 'card' : 'review') } setC(store({ ...v, beat: b })); setStep(to) }
  const m = beat?.m, opp = m && foe(m, c)
  const game = useMemo(() => {
    if (!m || step !== 'match') return null
    const L = live.get(c); if (L?.mid) midC.current = L.mid
    const me = mine(m, c), no = Math.min(16, 1 + Math.round(c.season * 1.5)), hard = c.hard || 0, story = { ...m, need: m.kind === 'chase' ? m.need + hard : m.kind === 'defend' ? m.need - hard : m.need, no, lives: 3, home: onHome, resume: L?.data, save: data => live.set(c, data, midC.current), first: c.season === 0 && !c.taught, firstBowl: false, perks: c.perks, hero: c.p.name, partner: beside(m, c).find(q => q.id === 'dev')?.name, kit: m.village ? { c1: '#f2efe6', c2: '#8a6a3a', c3: '#fff', ink: '#2a2c34', pattern: 'plain', sponsor: 'DEPOT' } : m.nat ? kitFor(c.p.nation) : c.season >= 8 ? { c1: '#15161c', c2: '#ffd23f', c3: '#fff', ink: '#ffd23f', pattern: 'slash', sponsor: 'N1GHT' } : kitFor(c.p.team) }
    if (m.mid || m.midD) story.mid = (go, st = {}) => <Mid m={m} c={{ ...c, flags: st.out ? [...c.flags, 'wasout'] : c.flags }} x={{ made: st.runs ?? 0 }} onDone={fx => { if (fx) { midC.current = apply(c, fx); if (fx.hard) story.need += (m.kind === 'chase' ? 1 : m.kind === 'defend' ? -1 : 0) * fx.hard } go() }} />
    const here = beside(m, c).map(q => q.id), used = new Set(), fits = t => !t || (t === 'village' ? m.village : t[0] === 's' ? (t.endsWith('+') ? c.season + 1 >= parseInt(t.slice(1)) : c.season + 1 === +t.slice(1)) : here.includes(t))
    story.banter = (ev, foe, ctx = {}) => { const L = (BANTER[ev] || []).filter(l => fits(l[2]) && (l[0] !== 'dev' || ctx.dev) && (!ctx.out || ['foe', 'zara', 'kane', 'dada'].includes(l[0])) && !used.has(l[1]) && !(m.village && l[0] === 'zara')); if (!L.length) return null; const l = L[Math.floor(Math.random() * L.length)]; used.add(l[1]); return { name: l[0] === 'foe' ? foe : say(CAST[l[0]][0], c), img: l[0] === 'foe' ? null : `/art/cast/${l[0]}.webp`, text: say(l[1], c, { BRO: c.p.sex === 'w' ? 'SISTER' : 'BROTHER' }) } }
    return { me, story, userXI: squad(m, c), oppXI: rivals(m, c, opp) }
  }, [step, key]) // eslint-disable-line react-hooks/exhaustive-deps
  const openCareer = v => { store(open_(v)); setC(open_(v)); setMenu(false); setLabel(null); setStep('card') }, fresh = () => { setMenu(false); setC(null); setLabel(null); setStep('card') }, save = () => { store(c); setSaved(true); audio.play('ui_confirm'); setTimeout(() => setSaved(false), 1600) }
  if (!c && !mode) return <Doors onHome={onHome} saves={saves()} onLoad={openCareer} onPlayer={() => setMode('player')} onManager={() => setMode('manager')} />
  if (!c && mode === 'manager') return <MakeManager onHome={() => setMode(null)} onDone={m => { setC(store(open_(newManager(m)))); setMode(null); setStep('card') }} />
  if (!c) return <Create onHome={() => setMode(null)} onDone={p => { setC(store(normBeat(open_(newCareer(p))))); setMode(null); setStep('card') }} />
  if (step === 'edit') return <Create init={c.p} onHome={() => setStep('card')} onDone={p => { put({ p }); setStep('card') }} />
  return <Tools.Provider value={() => setMenu(true)}>{view()}{step !== 'match' && c.p && <FixFace c={c} onFace={f => put({ p: { ...c.p, face_: f } })} />}{menu && <Menu c={c} inScene={step !== 'card'} onClose={() => setMenu(false)} onHub={() => { setMenu(false); setStep('card') }} onHome={onHome} onSave={() => { save(); setMenu(false) }} onLoad={openCareer} onNew={fresh} />}</Tools.Provider>
  function view() {
  if (step === 'end') { const e = ENDINGS[c.heart < 40 ? 'alone' : c.honour >= Math.max(c.heart, c.fame) ? 'honour' : c.heart >= c.fame ? 'family' : 'legend']; return <div className="st st-pick cr-end">{c.cups.length > 0 && <Cup />}<h2>{say(e[0], c)}</h2><p className="st-why">{say(e[1], c)}</p><p>{c.p.name}. Ten seasons, {c.w} won, {c.l} lost. {c.cups.length ? `Won: ${c.cups.join(', ')}.` : 'No trophies, and a story nobody will forget.'}</p><Bars c={c} /><h3>Every team you played for</h3><Teams c={c} /><h3>What became of them</h3><dl className="cr-epi">{EPILOGUE.filter(x => ok(x[2], c)).map(x => <div key={x[1]}><dt>{x[0]}</dt><dd>{x[1]}</dd></div>)}</dl><p>There are four endings. Your choices picked this one.</p><button className="sx sx-btn" onClick={fresh}>Live another life</button><button className="ui-link" onClick={onHome}>Home</button></div> }
  if (step === 'review') { const list = PERKS.filter(p => !c.perks.includes(p.id)).sort((a, b) => (a.id.charCodeAt(1) * (c.season + 3)) % 17 - (b.id.charCodeAt(1) * (c.season + 3)) % 17).slice(0, 3), next = v => { if (c.season === 9) return setStep('end'); const w = { ...c, ...v, season: c.season + 1 }; let b = 0; while (SEASONS[w.season].beats[b] && !isMatch(SEASONS[w.season].beats[b], w)) b++; put({ season: c.season + 1, beat: b, done: false, hard: 0, ...v }); setStep('card') }
    return <div className="st st-pick cr-review"><p className="cr-no">Season {c.season + 1} of 10 is over</p><h2>{S.t}</h2><Bars c={c} /><p>{c.w} won, {c.l} lost. {c.cups.length ? `Trophies: ${c.cups.join(', ')}.` : 'No trophies yet.'}</p><h3>Teams you played for</h3><Teams c={c} season={c.season} />{c.season < 9 && list.length > 0 ? <><h3>What do you work on this winter?</h3>{list.map(p => <button key={p.id} className="st-opt" style={{ '--c': p.c }} onClick={() => { audio.play('slot_win'); next({ perks: [...c.perks, p.id] }) }}><b>{p.n}</b><span>{p.d}</span></button>)}</> : <button className="sx sx-btn" onClick={() => next({})}>{c.season === 9 ? 'See how it ends' : 'Next season'}</button>}</div> }
  if (step === 'desk') return <Desk c={c} put={put} onHome={onHome} onBack={() => setStep('card')} onSave={save} saved={saved} />
  if (c.role === 'manager') {
    if (mm == null) return <ManagerDesk c={c} put={put} onHome={onHome} onSave={save} saved={saved} onPlay={i => setMM(i)} />
    const fx = mgrFixtures(c).find(x => x.i === mm) || mgrFixtures(c)[0]
    const mx = xiOf(c).map(p => ({ ...p, batting: p.ovr, bowling: p.ovr, overall: p.ovr, nationality: p.overseas ? 'Overseas' : c.m.club }))
    return <Suspense fallback={<div className="st" />}><Match3D key={`m${mm}`} userXI={mx} oppXI={opponentXI(fx.opp, 'ipl').xi} userName={c.m.club} oppName={fx.opp} stage={fx.cup ? 'Cup' : `Round ${fx.round}`} ratingType="season"
      story={{ kind: 'chase', need: 12, balls: 6, down: 5, lives: 3, home: onHome, perks: [], hero: mx[0]?.name, kit: kitFor(c.m.club) }}
      onQuit={() => setMM(null)} onDone={o => { setMM(null); const r = recordFixture(c, mm, !!o?.won, o?.forfeit ? 'forfeit' : 'played'); if (r.career) put(r.career) }} /></Suspense>
  }
  if (step === 'card') return <Hub c={c} saved={saved} onDesk={() => setStep('desk')} onSave={save} onMenu={() => setMenu(true)} onHome={onHome} onEdit={() => setStep('edit')} onPlay={() => { audio.unlock(); audio.load('match').catch(() => 0); audio.play('ui_confirm'); const L = live.get(c); setKey(v => v + 1); if (L) audio.scene(null); setStep(c.done ? 'review' : L ? 'match' : 'play') }} />
  const k = `${c.season}-${c.beat}-${step}-${key}`
  if (beat.s) return <Cine key={k} lines={beat.s} c={c} bg={beat.bg} film={beat.film && { lot: beat.film === 2, kit: kitFor(c.p.team), foe: kitFor(pick(IPL, c.p.team, 10 + c.salt)), hero: c.p.name }} head={c.beat === 0 ? [`Season ${c.season + 1}`, S.t] : null} onDone={() => advance()} />
  if (beat.d) return <Choice key={k} d={beat.d} c={c} onPick={q => advance(apply(c, q.fx))} />
  if (beat.loss) return <Cine key={k} lines={beat.lines} c={c} bg="rain" onDone={() => advance({ last: 'lost', fame: clamp(c.fame - 20), l: c.l + 1, log: [...(c.log || []), { s: c.season, b: c.beat, team: c.p.team, opp: pick(IPL, c.p.team, 10 + c.salt), won: false, t: 'IPL final', cup: 'IPL', h: c.half }] })} />
  if (step === 'match' && game) return <Suspense fallback={<div className="st" />}><Match3D key={key} userXI={game.userXI} oppXI={game.oppXI} userName={game.me} oppName={opp} stage={m.t} ratingType="season" story={game.story} onQuit={() => setStep('card')} onDone={o => { live.set(c, null); setOut(o); setStep('after'); put({ taught: true }) }} /></Suspense>
  if (step === 'after') { const won = out?.won, cup = m.final && won, entry = { s: c.season, b: c.beat, team: mine(m, c), opp, won: !!won, t: m.t, nat: m.nat, village: m.village, cup: m.final, h: out?.hero }, end = () => advance({ hard: 0, last: won ? 'won' : 'lost', ...(m.half ? { half: out?.hero } : { log: [...(c.log || []), entry], w: c.w + (won ? 1 : 0), l: c.l + (won ? 0 : 1) }), fame: clamp((midC.current?.fame ?? c.fame) + (won ? m.final ? 15 : 5 : -3)), cups: cup ? [...c.cups, m.final] : c.cups }, m.half ? 'play' : 'card'), v = { ...c, ...midC.current }
    const L = m.final ? (won ? TROPHY : HEARTBREAK) : (won ? m.win : m.lose); return <>{cup && <><Cup /><Burst color="#FFD23F" tier={3} y="34%" /></>}<Cine key={k} lines={L || []} c={v} bg={won ? cup ? 'gold' : 'stadium' : 'rain'} x={{ cup: m.final, opp }} onDone={end} /></> }
  return <Cine key={k} lines={[...(m.pre || []), ['n', `${m.t}. ${mine(m, c)} against ${opp}. ${mission(m)}.`, 0, '', 'me']]} c={c} bg={m.village ? 'street' : 'dressing'} head={c.beat === 0 ? null : [m.final ? `${m.final} final` : m.nat ? c.p.nation : 'League', m.t]} onDone={() => { audio.scene(null); setStep('match') }} />
}
}
function Mid({ m, c, x, onDone }) { const [d, setD] = useState(!m.mid); return d ? m.midD ? <Choice d={m.midD} c={c} onPick={q => onDone(q.fx)} /> : null : <Cine lines={m.mid} c={c} x={x} bg="stadium" live onDone={() => m.midD ? setD(true) : onDone()} /> }
