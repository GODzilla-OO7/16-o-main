// Career mode: create a player, then live ten seasons of scenes, choices and matches.
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import '../story/story.css'
import './career.css'
import { SEASONS, CAST, TROPHY, HEARTBREAK, ENDINGS } from './script.js'
import { PERKS, mission } from '../story/data.js'
import { opponentXI } from '../season/engine.js'
import { oppKit } from '../match3d/locker.js'
import { SKIN, setLook } from '../match3d/looks.js'
import { Burst } from '../ui/Burst.jsx'
import { teamStyle } from '../ui/teams.js'
import { audio } from '../match3d/audio.js'
const Match3D = lazy(() => import('../match3d/Match3D.jsx')), Preview = lazy(() => import('./Preview.jsx'))
const KEY = 'career_v1'
export const NATIONS = ['India', 'Australia', 'England', 'Pakistan', 'South Africa', 'New Zealand', 'West Indies', 'Sri Lanka', 'Bangladesh', 'Afghanistan', 'Ireland', 'Zimbabwe', 'Netherlands']
const IPL = ['Mumbai Indians', 'Chennai Super Kings', 'Kolkata Knight Riders', 'Royal Challengers Bangalore', 'Rajasthan Royals', 'Sunrisers Hyderabad', 'Gujarat Titans', 'Delhi Capitals', 'Punjab Kings', 'Lucknow Super Giants']
const NKIT = { India: ['#1b5fd0', '#ff8a1f'], Australia: ['#ffcc1a', '#0b5d3b', '#0b3d2b'], England: ['#17a2e0', '#c8102e'], Pakistan: ['#0b6b3a', '#c7e84a'], 'South Africa': ['#0b7a4b', '#ffc22e'], 'New Zealand': ['#15161c', '#8fd3e8'], 'West Indies': ['#7b1230', '#ffc22e'], 'Sri Lanka': ['#123a9c', '#ffc22e'], Bangladesh: ['#0a6a4c', '#e8293f'], Afghanistan: ['#1450c8', '#d22630'], Ireland: ['#17a052', '#1d2f6f'], Zimbabwe: ['#d0202e', '#ffd21f'], Netherlands: ['#ff7a14', '#1d3f94'] }
const OPT = {
  role: [['opener', 'Opener', 'Faces the new ball'], ['middle-order', 'Finisher', 'Wins it at the end'], ['pace-bowler', 'Fast bowler', 'Pace and yorkers'], ['spin-bowler', 'Spinner', 'Turn and tricks'], ['all-rounder', 'All-rounder', 'Bat and ball'], ['wicket-keeper', 'Keeper-batter', 'Gloves and nerve']],
  age: [18, 19, 20, 21, 22, 24, 26, 28], hair: [['short', 'Short'], ['fade', 'Fade'], ['spiky', 'Spiky'], ['wavy', 'Wavy'], ['quiff', 'Quiff'], ['side', 'Side part'], ['curly', 'Curly'], ['afro', 'Afro'], ['long', 'Long'], ['bun', 'Man bun'], ['ponytail', 'Ponytail'], ['mohawk', 'Mohawk'], ['dreads', 'Dreads'], ['braids', 'Braids'], ['buzz', 'Buzz cut'], ['bald', 'Bald'], ['patka', 'Patka'], ['turban', 'Turban']],
  hc: [['black', '#15110f'], ['dark', '#241a14'], ['brown', '#4a3020'], ['blond', '#c9a05a'], ['red', '#9a4a22'], ['ginger', '#c25a1e'], ['silver', '#c9ccd2'], ['bleach', '#c08a3a'], ['blue', '#2456d6'], ['pink', '#d8407f'], ['green', '#2f8a4a']],
  beard: [['none', 'Clean'], ['stubble', 'Stubble'], ['short', 'Short beard'], ['full', 'Full beard'], ['long', 'Long beard'], ['goatee', 'Goatee'], ['tache', 'Moustache'], ['handlebar', 'Handlebar'], ['tachestubble', 'Rugged']],
  build: [['slim', 'Slim'], ['lean', 'Lean'], ['avg', 'Average'], ['strong', 'Strong'], ['burly', 'Burly'], ['heavy', 'Heavy']], face: [['oval', 'Oval'], ['round', 'Round'], ['square', 'Square'], ['long', 'Long'], ['tri', 'Pointed'], ['diamond', 'Diamond'], ['wide', 'Wide']],
  nose: [['small', 'Small'], ['avg', 'Average'], ['broad', 'Broad'], ['long', 'Long'], ['hook', 'Hooked']], extra: [['armsleeve', 'Long sleeves'], ['tattoos', 'Tattoos'], ['headband', 'Headband'], ['shades', 'Shades'], ['zinc', 'Face paint']], hand: [['R', 'Right-handed'], ['L', 'Left-handed']],
}
const DEF = { name: '', nation: 'India', team: IPL[0], role: 'all-rounder', age: 19, skin: 5, hair: 'fade', hc: 'black', beard: 'stubble', build: 'lean', face: 'oval', nose: 'avg', extra: [], hand: 'R', height: 182, no: 16 }
const row = p => [p.height, p.build, p.skin, p.face, p.nose, p.hair, p.hc, p.beard, p.hand, p.hand, p.role === 'spin-bowler' ? 'off' : p.role === 'pace-bowler' ? 'fast' : 'medium', p.no, p.extra.join(',')].join('|')
export const kitFor = t => NKIT[t] ? { c1: NKIT[t][0], c2: NKIT[t][1], c3: '#ffffff', ink: NKIT[t][2] || '#ffffff', pattern: 'fade', sponsor: t === 'West Indies' ? 'WINDIES' : t.split(' ').pop().slice(0, 9).toUpperCase() } : oppKit(t, { c1: '#808080' })
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }, store = c => { try { c ? localStorage.setItem(KEY, JSON.stringify(c)) : localStorage.removeItem(KEY) } catch { /* private window */ } return c }
const clamp = v => Math.max(0, Math.min(100, v)), first = n => n.trim().split(' ')[0]
const ok = (cond, c) => !cond || cond.split('&').every(k => k === 'won' ? c.last === 'won' : k === 'lost' ? c.last === 'lost' : k[0] === '!' ? !c.flags.includes(k.slice(1)) : c.flags.includes(k))
const pick = (list, own, i) => list.filter(x => x !== own)[i % (list.length - 1)]
/** T1..T6 and N1..N4 become real sides that are never your own. */
const foe = (m, c) => m.opp === 'MYTEAM' ? c.p.team : m.opp[0] === 'T' ? pick(IPL, c.p.team, +m.opp[1] * 2 + c.salt) : pick(['Australia', 'England', 'India', 'Pakistan', 'South Africa', 'New Zealand', 'West Indies'], c.p.nation, +m.opp[1] + c.salt)
const mine = (m, c) => m.nat ? c.p.nation : m.village ? 'Depot Lane CC' : c.season >= 8 ? (c.flags.includes('nightbus') ? 'The Night Bus XI' : 'The Exiles') : c.p.team
const say = (t, c, x = {}) => t.replace(/\{(\w+)\}/g, (_, k) => ({ me: first(c.p.name), sur: c.p.name.trim().split(' ').slice(1).join(' ') || first(c.p.name), nation: c.p.nation, team: c.p.team, age: c.p.age + c.season, ...x })[k] ?? '')
function squad(m, c) {
  const side = m.nat ? opponentXI(c.p.nation, 't20-wc').xi : opponentXI(c.season >= 8 ? pick(IPL, c.p.team, c.salt + 4) : c.p.team).xi, g = 78 + c.season * 2, r = c.p.role, bat = { opener: 8, 'middle-order': 8, 'wicket-keeper': 7, 'all-rounder': 4, 'spin-bowler': -9, 'pace-bowler': -11 }[r], bowl = { opener: -12, 'middle-order': -10, 'wicket-keeper': -12, 'all-rounder': 4, 'spin-bowler': 8, 'pace-bowler': 8 }[r]
  const hero = { id: 'hero', name: c.p.name, role: r, nationality: c.p.nation, batting: Math.min(99, g + bat), bowling: Math.min(99, g + bowl), overall: g }, xi = side.filter(p => p.name !== hero.name), same = xi.map((p, i) => [p, i]).filter(([p]) => p.role === r), out = (same.sort((a, b) => a[0].overall - b[0].overall)[0] || [0, 6])[1]
  xi[out] = hero; return xi
}
// ── Scenes ───────────────────────────────────────────────────────────────
const SHADOW = { // drawn figures, back-lit
  mum: 'M100 26c26 0 44 20 45 48 1 22 6 40 20 62 26 12 40 40 46 104H-11c6-64 20-92 46-104 14-22 19-40 20-62 1-28 19-48 45-48z', tara: 'M96 24c25 0 41 18 41 44 0 9-2 17-5 24 22-4 34 12 30 44-9-15-20-22-34-22l-2 10c36 9 58 28 64 116H4c6-88 26-107 62-116l-1-14C55 100 52 84 52 68c0-26 18-44 44-44z', doc: 'M100 22c25 0 40 18 40 43s-11 44-24 52v12c42 8 68 24 76 111H8c8-87 34-103 76-111v-12C71 109 60 90 60 65s15-43 40-43z', zara: 'M100 22c30 0 46 22 46 56 0 26 4 44-6 58 34 10 48 30 54 104H6c6-74 20-94 54-104-10-14-6-32-6-58 0-34 16-56 46-56z',
}
function Face({ who, c }) {
  const R = ['dev', 'kane', 'rex', 'ricky', 'tara', 'doc'].includes(who)
  if (who === 'n') return null
  if (SHADOW[who]) return <svg className={`st-face cr-sh ${who} ${R ? 'r' : ''}`} viewBox="0 0 200 240"><defs><radialGradient id={'rg' + who} gradientUnits="userSpaceOnUse" cx={R ? 40 : 160} cy="40" r="190"><stop offset="0" stopColor="var(--g)" /><stop offset=".45" stopColor="#1d1b33" /><stop offset="1" stopColor="#080a18" /></radialGradient></defs><path d={SHADOW[who]} fill={`url(#rg${who})`} />{who === 'zara' && <path className="mic" d="M146 128a13 13 0 0126 0v22a13 13 0 01-26 0zM159 168v72" />}</svg>
  return <img src={who === 'me' ? c.p.face_ || '/art/cast/you.webp' : `/art/cast/${who}.webp`} alt="" className={`st-face ${R ? 'r' : ''}`} />
}
export function Cine({ lines, c, bg = 'stadium', head, x, onDone }) {
  const L = useMemo(() => lines.filter(l => ok(l[2], c)), [lines]), [i, setI] = useState(0), [n, setN] = useState(0), l = L[i] // eslint-disable-line react-hooks/exhaustive-deps
  const text = l ? say(l[1], c, x) : '', fx = l?.[3] || ''
  useEffect(() => { if (!l) { onDone(); return } audio.play({ shake: 'stumps', flash: 'sting_wicket', heart: 'ball_bounce' }[fx] || 'ui_tap', { vol: fx ? .8 : .25 }); if (fx === 'shake') navigator.vibrate?.(60); setN(0); const t = setInterval(() => setN(v => { if (v >= text.length) clearInterval(t); return v + 2 }), 24); return () => clearInterval(t) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!l) return null
  const next = () => n < text.length ? setN(text.length) : i + 1 < L.length ? setI(i + 1) : onDone(), [nm, rl] = CAST[l[0]]
  return <div className={`st-scene cr-cine ${bg} ${fx}`} key={fx ? i : 'c'} role="button" tabIndex={0} onClick={next} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && next()}>
    <div className="cr-set" aria-hidden="true"><i /><i /><i /></div><Face key={l[0]} who={l[0]} c={c} />
    {head && i === 0 && <div className="st-chap"><b>{head[0]}</b><h2>{head[1]}</h2></div>}
    <div className={`st-say ${l[0] === 'n' ? 'nar' : l[0]}`}>{nm && <b>{say(nm, c)}<small>{rl}</small></b>}<p aria-live="polite">{text.slice(0, n)}<span className="cr-ghost">{text.slice(n)}</span></p><span>Tap to continue</span></div>
    <button className="ui-link st-skip" onClick={e => { e.stopPropagation(); onDone() }}>Skip</button></div>
}
function Choice({ d, c, onPick }) {
  const [did, setDid] = useState(null)
  if (did) return <Cine lines={[did.say || ['n', 'There is no taking it back.']]} c={c} bg="night" onDone={() => onPick(did)} />
  return <div className="st-scene cr-cine cr-choice night"><Face who={d.who} c={c} /><div className="cr-opts"><h2>{say(d.q, c)}</h2>{d.o.map((q, i) => <button key={q.l} className="st-opt" style={{ '--c': ['#ff8a1f', '#2ec5ff', '#b8f23c'][i] }} onClick={() => { audio.play('ui_confirm'); setDid(q) }}><b>{q.l}</b><span>{q.d}</span></button>)}<p>This will follow you.</p></div></div>
}
const Cup = () => <svg viewBox="0 0 200 240" className="cr-cup" aria-hidden="true"><defs><linearGradient id="cg" x1="0" x2="1"><stop offset="0" stopColor="#8f5a00" /><stop offset=".35" stopColor="#ffd23f" /><stop offset=".55" stopColor="#fff6c9" /><stop offset="1" stopColor="#b06f00" /></linearGradient></defs><path fill="none" stroke="url(#cg)" strokeWidth="11" d="M52 48C8 40 14 108 72 116M148 48c44-8 38 60-20 68" /><path fill="url(#cg)" d="M46 26h108c0 70-18 108-44 118v28h22l12 26H56l12-26h22v-28C64 134 46 96 46 26z" /><path fill="#1b1f3f" d="M44 198h112v26H44z" /></svg>
// ── Create a player ──────────────────────────────────────────────────────
function Create({ onDone, onHome }) {
  const [p, setP] = useState(DEF), [tab, setTab] = useState(0), snap = useRef(null), set = (k, v) => { audio.unlock(); audio.play('ui_tap'); setP(q => ({ ...q, [k]: v })) }
  const Chips = ({ k, list, val = p[k] }) => <div className="cr-chips">{list.map(o => { const [id, n, s] = Array.isArray(o) ? o : [o, o]; return <button key={id} className={val === id ? 'on' : ''} aria-pressed={val === id} onClick={() => set(k, id)}>{n}{s && <small>{s}</small>}</button> })}</div>
  const go = () => { const q = { ...p, name: p.name.trim().replace(/\s+/g, ' ') || 'Ray Marlow' }; q.face_ = snap.current?.(); setLook(q.name, row(q)); audio.play('slot_win'); onDone(q) }
  const T = ['You', 'Hair', 'Face', 'Body', 'Team']
  return <div className="st cr-make"><header><button className="ui-link" onClick={onHome}>Home</button><h1>Create your player</h1></header>
    <div className="cr-main"><div className="cr-stage"><Suspense fallback={null}><Preview row={row(p)} kit={kitFor(p.team)} name={p.name || 'You'} no={p.no} close={tab === 1 || tab === 2} snap={snap} /></Suspense></div>
      <div className="cr-side"><nav>{T.map((t, i) => <button key={t} className={tab === i ? 'on' : ''} onClick={() => { audio.play('ui_swipe'); setTab(i) }}>{t}</button>)}</nav><div className="cr-form">
        {tab === 0 && <><label>Name<input value={p.name} maxLength={22} placeholder="First and last name" onChange={e => setP({ ...p, name: e.target.value })} /></label><h3>Age</h3><Chips k="age" list={OPT.age} /><h3>What you do</h3><Chips k="role" list={OPT.role} /><h3>Plays</h3><Chips k="hand" list={OPT.hand} /><label>Shirt number<input type="number" inputMode="numeric" min="1" max="99" value={p.no} onChange={e => setP({ ...p, no: Math.max(1, Math.min(99, +e.target.value || 1)) })} /></label></>}
        {tab === 1 && <><h3>Hairstyle</h3><Chips k="hair" list={OPT.hair} /><h3>Hair colour</h3><div className="cr-dots">{OPT.hc.map(([id, col]) => <button key={id} aria-label={id} aria-pressed={p.hc === id} className={p.hc === id ? 'on' : ''} style={{ background: col }} onClick={() => set('hc', id)} />)}</div><h3>Facial hair</h3><Chips k="beard" list={OPT.beard} /></>}
        {tab === 2 && <><h3>Skin</h3><div className="cr-dots">{SKIN.map((col, i) => <button key={col} aria-label={`Skin tone ${i + 1}`} aria-pressed={p.skin === i + 1} className={p.skin === i + 1 ? 'on' : ''} style={{ background: col }} onClick={() => set('skin', i + 1)} />)}</div><h3>Face shape</h3><Chips k="face" list={OPT.face} /><h3>Nose</h3><Chips k="nose" list={OPT.nose} /></>}
        {tab === 3 && <><h3>Build</h3><Chips k="build" list={OPT.build} /><h3>Height: {p.height} cm</h3><input type="range" aria-label="Height" min="165" max="204" value={p.height} onChange={e => setP({ ...p, height: +e.target.value })} /><h3>Extras</h3><div className="cr-chips">{OPT.extra.map(([id, n]) => <button key={id} className={p.extra.includes(id) ? 'on' : ''} aria-pressed={p.extra.includes(id)} onClick={() => set('extra', p.extra.includes(id) ? p.extra.filter(x => x !== id) : [...p.extra, id])}>{n}</button>)}</div></>}
        {tab === 4 && <><h3>Nationality</h3><p>Decides who you play for at World Cups.</p><Chips k="nation" list={NATIONS} /><h3>First IPL team</h3><div className="cr-teams">{IPL.map(t => <button key={t} className={p.team === t ? 'on' : ''} aria-pressed={p.team === t} style={{ '--t': teamStyle(t).c1 }} onClick={() => set('team', t)}>{t}</button>)}</div></>}
      </div><button className="sx sx-btn" onClick={() => tab < 4 ? (audio.play('ui_confirm'), setTab(tab + 1)) : go()}>{tab < 4 ? `Next: ${T[tab + 1].toLowerCase()}` : 'Start season 1'}</button></div></div></div>
}
// ── The ten seasons ──────────────────────────────────────────────────────
export default function Career({ onHome }) {
  const [c, setC] = useState(() => { const v = load(); if (v) setLook(v.p.name, row(v.p)); return v }), [step, setStep] = useState('card'), [out, setOut] = useState(null), [key, setKey] = useState(0), [ask, setAsk] = useState(false), midC = useRef(null)
  const S = c && SEASONS[c.season], beat = S?.beats[c.beat], put = v => setC(q => store({ ...q, ...v }))
  const apply = (v, fx) => ({ heart: clamp(v.heart + (fx.heart || 0)), fame: clamp(v.fame + (fx.fame || 0)), honour: clamp(v.honour + (fx.honour || 0)), hard: fx.hard || 0, flags: [...new Set([...v.flags, ...(fx.set || [])])], perks: fx.perk ? [...new Set([...v.perks, fx.perk])] : v.perks })
  // Move on, stepping over beats whose condition is not met.
  const advance = (extra = {}) => { const v = { ...c, ...midC.current, ...extra }; midC.current = null; let s = v.season, b = v.beat + 1; while (SEASONS[s].beats[b]?.m?.when && !ok(SEASONS[s].beats[b].m.when, v)) b++; setOut(null); if (b >= SEASONS[s].beats.length) { setC(store({ ...v, beat: b - 1, done: true })); return setStep('review') } setC(store({ ...v, beat: b })); setStep('play') }
  const m = beat?.m, opp = m && foe(m, c)
  const game = useMemo(() => {
    if (!m || step !== 'match') return null
    const me = mine(m, c), no = Math.min(16, 1 + Math.round(c.season * 1.5)), hard = c.hard || 0, story = { ...m, need: m.kind === 'chase' ? m.need + hard : m.kind === 'defend' ? m.need - hard : m.need, no, first: c.season === 0 && !c.taught, firstBowl: false, perks: c.perks, hero: c.p.name, kit: m.village ? { c1: '#f2efe6', c2: '#8a6a3a', c3: '#fff', ink: '#2a2c34', pattern: 'plain', sponsor: 'DEPOT' } : m.nat ? kitFor(c.p.nation) : c.season >= 8 ? { c1: '#15161c', c2: '#ffd23f', c3: '#fff', ink: '#ffd23f', pattern: 'slash', sponsor: 'N1GHT' } : kitFor(c.p.team) }
    if (m.mid || m.midD) story.mid = go => <Mid m={m} c={c} onDone={fx => { if (fx) { midC.current = apply(c, fx); if (fx.hard) story.need += (m.kind === 'chase' ? 1 : m.kind === 'defend' ? -1 : 0) * fx.hard } go() }} />
    return { me, story, userXI: squad(m, c), oppXI: opponentXI(opp, m.nat ? 't20-wc' : 'ipl').xi }
  }, [step, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <Create onHome={onHome} onDone={p => { setC(store({ p, season: 0, beat: 0, heart: 50, fame: 20, honour: 50, flags: [], perks: [], cups: [], w: 0, l: 0, salt: Math.floor(Math.random() * 3), tries: 3 })); setStep('card') }} />
  const Bars = () => <div className="cr-bars">{[['heart', 'Family', '#ff5a7a'], ['fame', 'Fame', '#ffd23f'], ['honour', 'Honour', '#2ec5ff']].map(([k, n, col]) => <div key={k}><span>{n}</span><i><b style={{ width: `${c[k]}%`, background: col }} /></i></div>)}</div>
  if (step === 'end') { const e = ENDINGS[c.heart < 40 ? 'alone' : c.honour >= Math.max(c.heart, c.fame) ? 'honour' : c.heart >= c.fame ? 'family' : 'legend']; return <div className="st st-pick cr-end">{c.cups.length > 0 && <Cup />}<h2>{e[0]}</h2><p className="st-why">{e[1]}</p><p>{c.p.name}. Ten seasons, {c.w} won, {c.l} lost. {c.cups.length ? `Won: ${c.cups.join(', ')}.` : 'No trophies, and a story nobody will forget.'}</p><Bars /><p>There are four endings. Your choices picked this one.</p><button className="sx sx-btn" onClick={() => { store(null); setC(null) }}>Live another life</button><button className="ui-link" onClick={onHome}>Home</button></div> }
  if (step === 'review') { const list = PERKS.filter(p => !c.perks.includes(p.id)).sort((a, b) => (a.id.charCodeAt(1) * (c.season + 3)) % 17 - (b.id.charCodeAt(1) * (c.season + 3)) % 17).slice(0, 3), next = v => { if (c.season === 9) return setStep('end'); put({ season: c.season + 1, beat: 0, done: false, hard: 0, tries: Math.min(3, c.tries + 1), ...v }); setStep('card') }
    return <div className="st st-pick"><p className="cr-no">Season {c.season + 1} of 10 is over</p><h2>{S.t}</h2><Bars /><p>{c.w} won, {c.l} lost. {c.cups.length ? `Trophies: ${c.cups.join(', ')}.` : 'No trophies yet.'}</p>{c.season < 9 && list.length > 0 ? <><h3>What do you work on this winter?</h3>{list.map(p => <button key={p.id} className="st-opt" style={{ '--c': p.c }} onClick={() => { audio.play('slot_win'); next({ perks: [...c.perks, p.id] }) }}><b>{p.n}</b><span>{p.d}</span></button>)}</> : <button className="sx sx-btn" onClick={() => next({})}>{c.season === 9 ? 'See how it ends' : 'Next season'}</button>}</div> }
  if (step === 'card') return <div className="st cr-card"><header><button className="ui-link" onClick={onHome}>Home</button>{ask ? <span>Delete this career? <button className="ui-link hot" onClick={() => { store(null); setC(null); setAsk(false) }}>Yes</button><button className="ui-link" onClick={() => setAsk(false)}>No</button></span> : <button className="ui-link" onClick={() => setAsk(true)}>New player</button>}</header>
    <Face who="me" c={c} /><div className="cr-title"><p className="cr-no">Season {c.season + 1} of 10 · age {c.p.age + c.season}</p><h1>{S.t}</h1><Bars /><ol className="cr-years">{SEASONS.map((s, i) => <li key={i} className={i < c.season ? 'done' : i === c.season ? 'now' : ''}>{i + 1}</li>)}</ol><button className="sx sx-btn" onClick={() => { audio.unlock(); audio.load('match').catch(() => 0); audio.play('ui_confirm'); setStep(c.done ? 'review' : 'play') }}>{c.beat ? 'Continue' : `Begin season ${c.season + 1}`}</button></div></div>
  const k = `${c.season}-${c.beat}-${step}-${key}`
  if (beat.s) return <Cine key={k} lines={beat.s} c={c} bg={beat.bg} head={c.beat === 0 ? [`Season ${c.season + 1}`, S.t] : null} onDone={() => advance()} />
  if (beat.d) return <Choice key={k} d={beat.d} c={c} onPick={q => advance(apply(c, q.fx))} />
  if (beat.loss) return <Cine key={k} lines={beat.lines} c={c} bg="rain" onDone={() => advance({ last: 'lost', fame: clamp(c.fame - 20), l: c.l + 1 })} />
  if (step === 'match' && game) return <Suspense fallback={<div className="st" />}><Match3D key={key} userXI={game.userXI} oppXI={game.oppXI} userName={game.me} oppName={opp} stage={m.t} ratingType="season" story={game.story} onQuit={() => setStep('card')} onDone={o => { setOut(o); if (!o.won && c.tries > 0) { setStep('lost') } else setStep('after') ; put({ taught: true }) }} /></Suspense>
  if (step === 'lost') return <div className="st st-pick"><h2>{m.final ? `The ${m.final} is slipping away` : 'You lost'}</h2><p className="st-why">{out?.why}</p><p>Live with it, and the story moves on from here. Or go back and play it again.</p><button className="sx sx-btn" onClick={() => { put({ tries: c.tries - 1 }); midC.current = null; setKey(v => v + 1); setStep('match') }}>Play it again ({c.tries} left)</button><button className="st-opt" style={{ '--c': '#ff2e55' }} onClick={() => setStep('after')}><b>Live with it</b><span>Some of the best stories go through a defeat.</span></button></div>
  if (step === 'after') { const won = out?.won, cup = m.final && won, end = () => advance({ hard: 0, last: won ? 'won' : 'lost', w: c.w + (won ? 1 : 0), l: c.l + (won ? 0 : 1), fame: clamp((midC.current?.fame ?? c.fame) + (won ? m.final ? 15 : 5 : -3)), cups: cup ? [...c.cups, m.final] : c.cups }), v = { ...c, ...midC.current }
    const L = m.final ? (won ? TROPHY : HEARTBREAK) : (won ? m.win : m.lose); return <>{cup && <><Cup /><Burst color="#FFD23F" tier={3} y="34%" /></>}<Cine key={k} lines={L || []} c={v} bg={won ? cup ? 'gold' : 'stadium' : 'rain'} x={{ cup: m.final, opp }} onDone={end} /></> }
  return <Cine key={k} lines={[...(m.pre || []), ['n', `${m.t}. ${mine(m, c)} against ${opp}. ${mission(m)}.`]]} c={c} bg={m.village ? 'street' : 'dressing'} head={c.beat === 0 ? null : [m.final ? `${m.final} final` : m.nat ? c.p.nation : 'League', m.t]} onDone={() => setStep('match')} />
}
function Mid({ m, c, onDone }) { const [d, setD] = useState(!m.mid); return d ? m.midD ? <Choice d={m.midD} c={c} onPick={q => onDone(q.fx)} /> : null : <Cine lines={m.mid} c={c} bg="stadium" onDone={() => m.midD ? setD(true) : onDone()} /> }
