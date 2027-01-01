// Scenes: the film-strip narrator and the decision card. Shared by career and by the
// stories, so a story plays in exactly the same language as a career match does.
import { createContext, useContext, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import '../story/story.css'
import './career.css'
import { CAST } from './script.js'
import { say, ok } from './core.js'
import { PERKS } from '../story/data.js'
import { audio } from '../match3d/audio.js'
import Face from './Face.jsx'
import { REELS } from '../story/reels.js'
const Reel = lazy(() => import('../story/Reel.jsx'))
/** Where the person a line is about can be seen: 'film' (acting in the 3D shot), 'inset' (beside their name) or 'full' (the big portrait). `up` = the 3D shot is on screen. */
function figure(l, film, up) {
  const cast = film && l[4] !== '+' && Object.keys(REELS[film.name].shots[l[4]].go(1)), who = l[0] !== 'n' ? l[0] : cast ? cast[0] : l[4]
  return { who, at: !cast || !up ? 'full' : l[0] === 'n' || cast.includes(who) ? 'film' : 'inset' }
}
/** The menu button inside a scene is supplied by whoever owns the screen. */
export const Tools = createContext(() => {})
const MOOD = { street: 'warm', home: 'warm', hotel: 'warm', hospital: 'warm', dressing: 'warm', auction: 'dark', party: 'dark', press: 'dark', night: 'dark', boardroom: 'dark', court: 'dark', rain: 'dark', stadium: 'glory', gold: 'glory' }
export function Cine({ lines, c, bg = 'stadium', head, x, live, film, onDone, from = 0, all, note }) {
  const L = useMemo(() => all ? lines : lines.filter(l => ok(l[2], c)), [lines]), [i, setI] = useState(from), [n, setN] = useState(0), [noFilm, setNoFilm] = useState(false), [up, setUp] = useState(false), l = L[i] // eslint-disable-line react-hooks/exhaustive-deps
  const text = l ? say(l[1], c, x) : '', fx = l?.[3] || ''
  useEffect(() => { if (!l) { onDone(); return } audio.play({ shake: 'stumps', flash: 'sting_wicket', heart: 'ball_bounce' }[fx] || 'ui_tap', { vol: fx ? .8 : .25 }); if (fx === 'shake') navigator.vibrate?.(60); setN(0); const t = setInterval(() => setN(v => { if (v >= text.length) clearInterval(t); return v + 2 }), 24); return () => clearInterval(t) }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (live) audio.duck(.55, 3); else audio.scene(MOOD[bg]) }, [bg]) // eslint-disable-line react-hooks/exhaustive-deps
  const menu = useContext(Tools), lastShot = useRef(film && lines[0][4])
  // A film plays by itself, at reading speed. A tap still moves it on.
  useEffect(() => { if (!film || !l || !(up || noFilm)) return; const t = setTimeout(() => i + 1 < L.length ? setI(i + 1) : onDone(), Math.max(3400, 1500 + text.length * 62)); return () => clearTimeout(t) }, [i, up, noFilm]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!l) return null
  const next = () => n < text.length ? setN(text.length) : i + 1 < L.length ? setI(i + 1) : onDone(), [nm, rl] = CAST[l[0]], F = figure(l, film, up && !noFilm), shot = film && l[4]
  return <div className={`st-scene cr-cine ${bg} ${fx} ${film ? 'film' : ''} ${live ? 'inmatch' : ''}`} key={fx && !film ? i : 'c'} role="button" tabIndex={0} onClick={next} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && next()}>
    {film && !noFilm ? <><Suspense fallback={null}><Reel {...film} shot={shot === '+' ? lastShot.current : (lastShot.current = shot)} onReady={() => setUp(true)} onFail={() => setNoFilm(true)} /></Suspense>{F.at === 'full' && <Face key={F.who} who={F.who} c={c} />}</> : <><div className="cr-set" aria-hidden="true"><i /><i /><i /></div><Face key={F.who} who={F.who} c={c} /></>}
    {head && i === 0 && <div className="st-chap">{head[0] && <b>{head[0]}</b>}<h2>{head[1]}</h2></div>}
    <div className={`st-say ${l[0] === 'n' ? 'nar' : l[0]} ${F.at === 'inset' ? 'ins' : ''}`}>{F.at === 'inset' && <Face key={F.who} who={F.who} c={c} inset />}{nm && <b>{say(nm, c)}<small>{say(rl, c)}</small></b>}<p aria-live="polite">{text.slice(0, n)}<span className="cr-ghost">{text.slice(n)}</span></p>{note}{!film && <span>Tap to continue</span>}</div>
    <div className="cr-tools" onClick={e => e.stopPropagation()}><button className="ui-link" onClick={menu}>Menu</button><button className="ui-link st-skip-b" onClick={onDone}>Skip</button></div></div>
}
/** What a decision changed, said out loud, so a choice never feels like it went nowhere. */
const Changed = ({ fx = {}, c }) => { const p = PERKS.find(x => x.id === fx.perk), L = [['heart', 'Family'], ['fame', 'Fame'], ['honour', 'Honour']].filter(([k]) => fx[k]).map(([k, n]) => [k, say(c.stats?.[k] || n, c)]); return <ul className="cr-fx">{L.map(([k, n]) => <li key={k} className={fx[k] > 0 ? 'up' : 'dn'}>{n} {fx[k] > 0 ? `+${fx[k]}` : `−${-fx[k]}`}</li>)}{p && <li className="up">Learned: {p.n}</li>}{fx.pts > 0 && <li className="up">Training points +{fx.pts}</li>}{fx.bat > 0 && <li className="up">Batting +{fx.bat}</li>}{fx.bowl > 0 && <li className="up">Bowling +{fx.bowl}</li>}{fx.hard > 0 && <li className="dn">Next finish is harder</li>}{fx.set && <li>{c.tale ? 'The story turns here' : 'People will remember this'}</li>}</ul> }
export function Choice({ d, c, onPick }) {
  const [did, setDid] = useState(null), menu = useContext(Tools)
  if (did) return <Cine lines={[did.say || ['n', 'There is no taking it back.', 0, '', 'me']]} c={c} bg="night" note={<Changed fx={did.fx} c={c} />} onDone={() => onPick(did)} />
  return <div className="st-scene cr-cine cr-choice night"><div className="cr-tools"><button className="ui-link" onClick={menu}>Menu</button></div><Face who={d.who} c={c} /><div className="cr-opts"><Face who={d.who} c={c} inset /><h2>{say(d.q, c)}</h2>{d.o.map((q, i) => <button key={q.l} className="st-opt" style={{ '--c': ['#ff3b79', '#2ec5ff', '#6ede9d'][i] }} onClick={() => { audio.play('ui_confirm'); setDid(q) }}><b>{say(q.l, c)}</b><span>{say(q.d, c)}</span></button>)}<p>This will follow you.</p></div></div>
}
