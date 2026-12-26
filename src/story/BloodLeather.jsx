// "Blood and Leather": ten seasons, one player, played as a story.
// It used to sit inside career mode, with its scenes between career matches. A career now runs
// on fixtures, money and transfers; this is its own mode, with its own choices and its own ending.
import { useEffect, useMemo, useState, lazy, Suspense } from 'react'
import './story.css'
import '../career/career.css'
import { SEASONS, TROPHY, HEARTBREAK, ENDINGS, EPILOGUE } from '../career/script.js'
import { Cine, Choice, Tools } from '../career/scene.jsx'
import { squad, rivals, mine, foe, kitFor, clamp, ok, beside } from '../career/core.js'
import { Bars } from '../career/Hub.jsx'
import { mission } from './data.js'
import { audio } from '../match3d/audio.js'
const Match3D = lazy(() => import('../match3d/Match3D.jsx'))
const KEY = 'bl_v1'
const read = () => { try { const r = JSON.parse(localStorage.getItem(KEY)); return r?.p && r?.season != null ? r : null } catch { return null } }
const write = r => { try { r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY) } catch { /* private window */ } return r }
export const blSaved = () => read()
export const blForget = () => write(null)
export function blStart(p) {
  return write({ p, season: 0, beat: 0, heart: 50, fame: 20, honour: 50, flags: [], perks: [], cups: [], w: 0, l: 0, log: [], salt: Math.floor(Math.random() * 3), done: false })
}
export default function BloodLeather({ player, onHome, onPick }) {
  const [r, setR] = useState(() => read() || blStart(player)), [step, setStep] = useState('card'), [out, setOut] = useState(null), [key, setKey] = useState(0)
  useEffect(() => { audio.scene('warm'); return () => audio.scene(null) }, [])
  const S = SEASONS[r.season], beat = S?.beats[r.beat], c = r
  const save = v => { const n = { ...r, ...v }; setR(write(n)); return n }
  const fx = (v, f = {}) => ({ heart: clamp(v.heart + (f.heart || 0)), fame: clamp(v.fame + (f.fame || 0)), honour: clamp(v.honour + (f.honour || 0)), flags: [...new Set([...v.flags, ...(f.set || [])])], perks: f.perk ? [...new Set([...v.perks, f.perk])] : v.perks })
  const advance = (extra = {}) => {
    const v = { ...r, ...extra }, s = v.season, b = v.beat + 1
    setOut(null)
    if (b >= SEASONS[s].beats.length) { if (s >= SEASONS.length - 1) { save({ ...v, done: true }); return setStep('end') } save({ ...v, season: s + 1, beat: 0 }); return setStep('card') }
    save({ ...v, beat: b }); setStep('play')
  }
  const m = beat?.m, opp = m && foe(m, c)
  const game = useMemo(() => {
    if (!m || step !== 'match') return null
    const me = mine(m, c), no = Math.min(16, 1 + Math.round(r.season * 1.5))
    const story = { ...m, no, lives: 3, home: onHome, first: false, firstBowl: false, perks: r.perks, hero: r.p.name, kit: m.nat ? kitFor(r.p.nation) : kitFor(r.p.team) }
    return { me, story, userXI: squad(m, c), oppXI: rivals(m, c, opp) }
  }, [step, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (step === 'end' || r.done) {
    const e = ENDINGS[r.heart < 40 ? 'alone' : r.honour >= Math.max(r.heart, r.fame) ? 'honour' : r.heart >= r.fame ? 'family' : 'legend']
    return <div className="st st-pick cr-end"><p className="cr-no">Blood and Leather · ten seasons</p><h2>{e[0]}</h2><p className="st-why">{e[1]}</p>
      <p>{r.p.name}. Ten seasons, {r.w} won, {r.l} lost. {r.cups.length ? `Won: ${r.cups.join(', ')}.` : 'No trophies, and a story nobody will forget.'}</p><Bars c={r} />
      <h3>What became of them</h3><dl className="cr-epi">{EPILOGUE.filter(x => ok(x[2], r)).map(x => <div key={x[1]}><dt>{x[0]}</dt><dd>{x[1]}</dd></div>)}</dl>
      <button className="sx sx-btn" onClick={() => { write(null); onPick?.() }}>Another story</button><button className="ui-link" onClick={onHome}>Home</button></div>
  }
  if (step === 'match' && game) return <Suspense fallback={<div className="st" />}><Match3D key={key} userXI={game.userXI} oppXI={game.oppXI} userName={game.me} oppName={opp} stage={m.t} ratingType="season" story={game.story} onQuit={() => setStep('card')} onDone={o => { setOut(o); setStep('after') }} /></Suspense>
  if (step === 'after') {
    const won = !!out?.won, cup = m.final && won, entry = { s: r.season, b: r.beat, team: mine(m, c), opp, won, t: m.t, nat: m.nat, cup: m.final, h: out?.hero }
    const end = () => advance({ last: won ? 'won' : 'lost', log: [...r.log, entry], w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1), fame: clamp(r.fame + (won ? m.final ? 15 : 5 : -3)), cups: cup ? [...r.cups, m.final] : r.cups })
    const L = m.final ? (won ? TROPHY : HEARTBREAK) : (won ? m.win : m.lose)
    return <><Cine key={`a${key}`} lines={L || []} c={r} bg={won ? (cup ? 'gold' : 'stadium') : 'rain'} x={{ cup: m.final, opp }} onDone={end} /></>
  }
  if (step === 'play' && beat?.s) return <Cine key={`s${r.season}-${r.beat}`} lines={beat.s} c={r} bg={beat.bg} head={r.beat === 0 ? [`Season ${r.season + 1}`, S.t] : null} onDone={() => advance()} />
  if (step === 'play' && beat?.d) return <Choice key={`d${r.season}-${r.beat}`} d={beat.d} c={r} onPick={q => advance(fx(r, q.fx))} />
  if (step === 'play' && m) return <Cine key={`p${r.season}-${r.beat}`} lines={[...(m.pre || []), ['n', `${m.t}. ${mine(m, c)} against ${opp}. ${mission(m)}.`, 0, '', 'me']]} c={r} bg="dressing" onDone={() => { audio.scene(null); setKey(k => k + 1); setStep('match') }} />
  return <Tools.Provider value={() => {}}><div className="hb bl">
    <header className="hb-top"><button className="ui-link" onClick={onHome}>Main menu</button><span>Blood and Leather</span></header>
    <main className="hb-page">
      <p className="cr-no">Season {r.season + 1} of {SEASONS.length} · match {r.beat + 1} of {S.beats.length}</p>
      <h1>{S.t}</h1>
      <Bars c={r} />
      <div className="dk-hero"><span className="tag">NEXT</span><p>{beat?.m ? `${mine(beat.m, c)} against ${opp}. ${mission(beat.m)}.` : beat?.d ? 'A decision, and it will follow you.' : 'The story carries on.'}</p>
        <div className="acts"><button className="sx sx-btn" onClick={() => { audio.unlock(); audio.play('ui_confirm'); setStep('play') }}>{beat?.m ? 'Play the match' : beat?.d ? 'Make the call' : 'Carry on'}</button></div></div>
      <h2>Your career</h2>
      <ul className="dk-list"><li><span>Matches</span><b>{r.log.length} played · {r.w} won</b></li><li><span>Trophies</span><b>{r.cups.length ? r.cups.join(', ') : 'None yet'}</b></li><li><span>Playing for</span><b>{r.p.team}</b></li></ul>
      <button className="ui-link" onClick={() => { write(null); onPick?.() }}>Leave this story</button>
    </main></div></Tools.Provider>
}
