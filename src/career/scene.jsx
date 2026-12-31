// Scenes: the film-strip narrator and the decision card. Shared by career and by the
// stories, so a story plays in exactly the same language as a career match does.
import { createContext, useContext, useEffect, useMemo, useState, lazy, Suspense } from 'react'
import '../story/story.css'
import './career.css'
import { CAST } from './script.js'
import { say, ok } from './core.js'
import { PERKS } from '../story/data.js'
import { audio } from '../match3d/audio.js'
import Face from './Face.jsx'
import { figure, shotOf } from './stage.js'
const Film = lazy(() => import('./Film.jsx')), Lot = lazy(() => import('./Lot.jsx'))
/** The menu button inside a scene is supplied by whoever owns the screen. */
export const Tools = createContext(() => {})
const MOOD = { street: 'warm', home: 'warm', hotel: 'warm', hospital: 'warm', dressing: 'warm', auction: 'dark', party: 'dark', press: 'dark', night: 'dark', boardroom: 'dark', court: 'dark', rain: 'dark', stadium: 'glory', gold: 'glory' }
export function Cine({ lines, c, bg = 'stadium', head, x, live, film, onDone, from = 0, all, note }) {
  const L = useMemo(() => all ? lines : lines.filter(l => ok(l[2], c)), [lines]), [i, setI] = useState(from), [n, setN] = useState(0), [noFilm, setNoFilm] = useState(false), [up, setUp] = useState(false), l = L[i] // eslint-disable-line react-hooks/exhaustive-deps
  const text = l ? say(l[1], c, x) : '', fx = l?.[3] || ''
  useEffect(() => { if (!l) { onDone(); return } audio.play({ shake: 'stumps', flash: 'sting_wicket', heart: 'ball_bounce' }[fx] || 'ui_tap', { vol: fx ? .8 : .25 }); if (fx === 'shake') navigator.vibrate?.(60); setN(0); const t = setInterval(() => setN(v => { if (v >= text.length) clearInterval(t); return v + 2 }), 24); return () => clearInterval(t) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (live) audio.duck(.55, 3); else audio.scene(MOOD[bg]) }, [bg]) // eslint-disable-line react-hooks/exhaustive-deps
  const menu = useContext(Tools)
  if (!l) return null
  const next = () => n < text.length ? setN(text.length) : i + 1 < L.length ? setI(i + 1) : onDone(), [nm, rl] = CAST[l[0]], kind = film && (film.lot ? 2 : 1), F = figure(l, kind, up && !noFilm), shot = film && shotOf(l, kind)
  return <div className={`st-scene cr-cine ${bg} ${fx} ${film ? 'film' : ''} ${live ? 'inmatch' : ''}`} key={fx && !film ? i : 'c'} role="button" tabIndex={0} onClick={next} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && next()}>
    {film && !noFilm ? <><Suspense fallback={null}>{film.lot ? <Lot hero={film.hero} shot={shot} onReady={() => setUp(true)} onFail={() => setNoFilm(true)} /> : <Film {...film} shot={shot} onReady={() => setUp(true)} onFail={() => setNoFilm(true)} />}</Suspense>{F.at === 'full' && <Face key={F.who} who={F.who} c={c} />}</> : <><div className="cr-set" aria-hidden="true"><i /><i /><i /></div><Face key={F.who} who={F.who} c={c} /></>}
    {head && i === 0 && <div className="st-chap"><b>{head[0]}</b><h2>{head[1]}</h2></div>}
    <div className={`st-say ${l[0] === 'n' ? 'nar' : l[0]} ${F.at === 'inset' ? 'ins' : ''}`}>{F.at === 'inset' && <Face key={F.who} who={F.who} c={c} inset />}{nm && <b>{say(nm, c)}<small>{rl}</small></b>}<p aria-live="polite">{text.slice(0, n)}<span className="cr-ghost">{text.slice(n)}</span></p>{note}<span>Tap to continue</span></div>
    <div className="cr-tools" onClick={e => e.stopPropagation()}><button className="ui-link" onClick={menu}>Menu</button><button className="ui-link st-skip-b" onClick={onDone}>Skip</button></div></div>
}
/** What a decision changed, said out loud, so a choice never feels like it went nowhere. */
const Changed = ({ fx = {} }) => { const p = PERKS.find(x => x.id === fx.perk), L = [['heart', 'Family'], ['fame', 'Fame'], ['honour', 'Honour']].filter(([k]) => fx[k]); return <ul className="cr-fx">{L.map(([k, n]) => <li key={k} className={fx[k] > 0 ? 'up' : 'dn'}>{n} {fx[k] > 0 ? `+${fx[k]}` : `−${-fx[k]}`}</li>)}{p && <li className="up">Learned: {p.n}</li>}{fx.hard > 0 && <li className="dn">Next finish is harder</li>}{fx.set && <li>People will remember this</li>}</ul> }
export function Choice({ d, c, onPick }) {
  const [did, setDid] = useState(null), menu = useContext(Tools)
  if (did) return <Cine lines={[did.say || ['n', 'There is no taking it back.', 0, '', 'me']]} c={c} bg="night" note={<Changed fx={did.fx} />} onDone={() => onPick(did)} />
  return <div className="st-scene cr-cine cr-choice night"><div className="cr-tools"><button className="ui-link" onClick={menu}>Menu</button></div><Face who={d.who} c={c} /><div className="cr-opts"><Face who={d.who} c={c} inset /><h2>{say(d.q, c)}</h2>{d.o.map((q, i) => <button key={q.l} className="st-opt" style={{ '--c': ['#ff8a1f', '#2ec5ff', '#b8f23c'][i] }} onClick={() => { audio.play('ui_confirm'); setDid(q) }}><b>{q.l}</b><span>{q.d}</span></button>)}<p>This will follow you.</p></div></div>
}
