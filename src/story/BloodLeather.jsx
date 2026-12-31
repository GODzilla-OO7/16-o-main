// "Blood and Leather": ten seasons, one player, played as a story.
// It used to sit inside career mode, with its scenes between career matches. A career now runs
// on fixtures, money and transfers; this is its own mode, with its own choices and its own ending.
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import './story.css'
import '../career/career.css'
import '../career/hub.css'
import '../career/desk.css'
import { SEASONS, TROPHY, HEARTBREAK, ENDINGS, EPILOGUE } from '../career/script.js'
import { Cine, Choice, Tools } from '../career/scene.jsx'
import { squad, rivals, mine, foe, kitFor, clamp, ok, pick, say, live, IPL } from '../career/core.js'
import { Bars } from '../career/Hub.jsx'
import { FixFace, warmFaces } from '../career/Face.jsx'
import { apply, storyFor } from './moment.jsx'
import { mission, PERKS } from './data.js'
import { audio } from '../match3d/audio.js'
const Match3D = lazy(() => import('../match3d/Match3D.jsx'))
const KEY = 'bl_v1'
const read = () => { try { const r = JSON.parse(localStorage.getItem(KEY)); return r?.p && r?.season != null ? r : null } catch { return null } }
const write = r => { try { r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY) } catch { /* private window */ } return r }
export const blSaved = () => read()
export const blForget = () => { live.set({ id: 'bl' }, null); write(null) }
export function blStart(p) {
  return write({ id: 'bl', p, season: 0, beat: 0, heart: 50, fame: 20, honour: 50, hard: 0, flags: [], perks: [], cups: [], picks: [], w: 0, l: 0, log: [], salt: Math.floor(Math.random() * 3), done: false })
}
/** Some moments only happen if an earlier one went a certain way: you do not play a final you never reached. */
const happens = (b, v) => !b.m?.when || ok(b.m.when, v)
const Picks = ({ r }) => r.picks.length > 0 && <><h3>What you chose</h3><ol className="bl-picks">{[...r.picks].reverse().map((x, i) => <li key={i}><span>Season {x.s + 1}</span><b>{x.l}</b></li>)}</ol></>
export default function BloodLeather({ player, onHome, onPick }) {
  const [r, setR] = useState(() => ({ picks: [], hard: 0, ...(read() || blStart(player)), id: 'bl' })), [step, setStep] = useState('card'), [out, setOut] = useState(null), [key, setKey] = useState(0), [sure, setSure] = useState(false), midC = useRef(null)
  useEffect(() => { if (step === 'card') audio.scene('warm'); if (step === 'winter' || step === 'end') audio.scene('glory') }, [step])
  useEffect(() => { warmFaces(); return () => audio.scene(null) }, [])
  const S = SEASONS[r.season], beat = S.beats[r.beat], save = v => { const n = { ...r, ...v }; setR(write(n)); return n }
  /** Moves on, over anything that does not happen in this telling. `to` is where the player lands. */
  const advance = (extra = {}, to = 'play') => {
    const v = { ...r, ...midC.current, ...extra }, B = SEASONS[v.season].beats; midC.current = null; let b = v.beat + 1
    while (B[b] && !happens(B[b], v)) b++
    setOut(null); setKey(k => k + 1)
    if (b >= B.length) { save({ ...v, over: true }); return setStep('winter') }
    save({ ...v, beat: b }); setStep(to)
  }
  const nextSeason = (extra = {}) => { if (r.season >= SEASONS.length - 1) { save({ done: true }); return setStep('end') } save({ ...extra, season: r.season + 1, beat: 0, hard: 0, over: false }); setStep('card') }
  const m = beat?.m, opp = m && foe(m, r)
  const game = useMemo(() => m && step === 'match' ? { me: mine(m, r), story: storyFor(m, r, { home: onHome, midC }), userXI: squad(m, r), oppXI: rivals(m, r, opp) } : null, [step, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (step === 'end' || r.done) {
    const e = ENDINGS[r.heart < 40 ? 'alone' : r.honour >= Math.max(r.heart, r.fame) ? 'honour' : r.heart >= r.fame ? 'family' : 'legend']
    return <div className="st st-pick cr-end"><p className="cr-no">Blood and Leather · ten seasons</p><h2>{say(e[0], r)}</h2><p className="st-why">{say(e[1], r)}</p>
      <p>{r.p.name}. Ten seasons, {r.w} won, {r.l} lost. {r.cups.length ? `Won: ${r.cups.join(', ')}.` : 'No trophies, and a story nobody will forget.'}</p><Bars c={r} />
      <p>There are four endings. Your choices picked this one.</p><Picks r={r} />
      <h3>What became of them</h3><dl className="cr-epi">{EPILOGUE.filter(x => ok(x[2], r)).map(x => <div key={x[1]}><dt>{x[0]}</dt><dd>{say(x[1], r)}</dd></div>)}</dl>
      <button className="sx sx-btn" onClick={() => { blForget(); onPick?.() }}>Another story</button><button className="ui-link" onClick={onHome}>Home</button></div>
  }
  if (step === 'winter' || r.over) {
    const list = PERKS.filter(p => !r.perks.includes(p.id)).sort((a, b) => (a.id.charCodeAt(1) * (r.season + 3)) % 17 - (b.id.charCodeAt(1) * (r.season + 3)) % 17).slice(0, 3), last = r.season === SEASONS.length - 1
    return <div className="st st-pick cr-review"><p className="cr-no">Season {r.season + 1} of {SEASONS.length} is over</p><h2>{S.t}</h2><Bars c={r} /><Picks r={{ picks: r.picks.filter(x => x.s === r.season) }} />
      {last || !list.length ? <button className="sx sx-btn" onClick={() => nextSeason()}>{last ? 'See how it ends' : 'Next season'}</button> : <><h3>What do you work on this winter?</h3>{list.map(p => <button key={p.id} className="st-opt" style={{ '--c': p.c }} onClick={() => { audio.play('slot_win'); nextSeason({ perks: [...r.perks, p.id] }) }}><b>{p.n}</b><span>{p.d}</span></button>)}</>}</div>
  }
  const k = `${r.season}-${r.beat}-${step}-${key}`, kit = kitFor(r.p.team), rival = pick(IPL, r.p.team, 10 + r.salt), chose = q => advance({ ...apply(r, q.fx), picks: [...r.picks, { s: r.season, l: q.l }] })
  const fix = <FixFace c={r} onFace={f => save({ p: { ...r.p, face_: f } })} />, menu = v => <Tools.Provider value={() => setStep('card')}>{v}{fix}</Tools.Provider>
  if (step === 'match' && game) return <Suspense fallback={<div className="st" />}><Match3D key={key} userXI={game.userXI} oppXI={game.oppXI} userName={game.me} oppName={opp} stage={m.t} ratingType="season" story={game.story} onQuit={() => setStep('card')} onDone={o => { live.set(r, null); setOut(o); setStep('after'); save({ taught: true }) }} /></Suspense>
  if (step === 'after') {
    const won = !!out?.won, cup = m.final && won, v = { ...r, ...midC.current }, entry = { s: r.season, b: r.beat, team: mine(m, r), opp, won, t: m.t, nat: m.nat, cup: m.final, h: out?.hero }
    // The first half of a final is not a result yet: the script decides that night.
    const end = () => advance({ hard: 0, last: won ? 'won' : 'lost', ...(m.half ? { half: out?.hero } : { log: [...r.log, entry], w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1) }), fame: clamp(v.fame + (won ? m.final ? 15 : 5 : -3)), cups: cup ? [...r.cups, m.final] : r.cups }, m.half ? 'play' : 'card')
    return menu(<Cine key={k} lines={(m.final ? (won ? TROPHY : HEARTBREAK) : (won ? m.win : m.lose)) || []} c={v} bg={won ? (cup ? 'gold' : 'stadium') : 'rain'} x={{ cup: m.final, opp }} onDone={end} />)
  }
  if (step === 'play' && beat.s) return menu(<Cine key={k} lines={beat.s} c={r} bg={beat.bg} film={beat.film && { lot: beat.film === 2, kit, foe: kitFor(rival), hero: r.p.name }} head={r.beat === 0 ? [`Season ${r.season + 1}`, S.t] : null} onDone={() => advance()} />)
  if (step === 'play' && beat.d) return menu(<Choice key={k} d={beat.d} c={r} onPick={chose} />)
  if (step === 'play' && beat.loss) return menu(<Cine key={k} lines={beat.lines} c={r} bg="rain" onDone={() => advance({ last: 'lost', fame: clamp(r.fame - 20), l: r.l + 1, log: [...r.log, { s: r.season, b: r.beat, team: r.p.team, opp: rival, won: false, t: 'IPL final', cup: 'IPL', h: r.half }] })} />)
  if (step === 'play' && m) return menu(<Cine key={k} lines={[...(m.pre || []), ['n', `${m.t}. ${mine(m, r)} against ${opp}. ${mission(m)}.`, 0, '', 'me']]} c={r} bg={m.village ? 'street' : 'dressing'} head={r.beat === 0 ? null : [m.final ? `${m.final} final` : m.nat ? r.p.nation : 'League', m.t]} onDone={() => { audio.scene(null); setStep('match') }} />)
  const going = m && live.get(r), left = S.beats.filter(b => b.m).length, at = S.beats.slice(0, r.beat).filter(b => b.m).length
  return <div className="hb bl">{fix}
    <header className="hb-top"><button className="ui-link" onClick={onHome}>Main menu</button><span>Blood and Leather</span></header>
    <main className="hb-page">
      <p className="cr-no">Season {r.season + 1} of {SEASONS.length}</p>
      <h1>{S.t}</h1>
      <div className="bl-road" role="img" aria-label={`${at} of ${left} matches played this season`}>{S.beats.map((b, i) => <i key={i} className={`${b.m ? 'm' : b.d ? 'd' : ''} ${i < r.beat ? 'done' : i === r.beat ? 'now' : ''}`} />)}</div>
      <div className="dk-hero"><span className="tag">{going ? 'MATCH IN PROGRESS' : m ? 'NEXT MATCH' : beat.d ? 'A DECISION' : 'NEXT'}</span><p>{m ? `${m.t}. ${mine(m, r)} against ${opp}. ${mission(m)}.` : beat.d ? 'You will have to choose, and it will follow you.' : 'The story carries on.'}</p>
        <div className="acts"><button className="sx sx-btn" onClick={() => { audio.unlock(); audio.load('match').catch(() => 0); audio.play('ui_confirm'); if (going) audio.scene(null); setKey(v => v + 1); setStep(going ? 'match' : 'play') }}>{going ? 'Back to the match' : m ? 'Play the match' : beat.d ? 'Make the call' : 'Carry on'}</button></div></div>
      <Bars c={r} />
      <Picks r={r} />
      <h3>So far</h3>
      <ul className="dk-list"><li><span>Matches</span><b>{r.log.length} played, {r.w} won</b></li><li><span>Trophies</span><b>{r.cups.length ? r.cups.join(', ') : 'None yet'}</b></li><li><span>Learned</span><b>{r.perks.length ? r.perks.map(id => PERKS.find(p => p.id === id)?.n).join(', ') : 'Nothing yet'}</b></li></ul>
      {sure ? <p>Your story will be deleted. <button className="ui-link hot" onClick={() => { blForget(); onPick?.() }}>Delete it</button> <button className="ui-link" onClick={() => setSure(false)}>Keep it</button></p> : <button className="ui-link" onClick={() => setSure(true)}>Start over</button>}
    </main></div>
}
