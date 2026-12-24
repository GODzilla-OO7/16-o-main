// Life between the big matches: free weeks, team sheets, match days and the rounds that fly by.
import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Cine, Tools } from './Career.jsx'
import { audio } from '../match3d/audio.js'
import { mission } from '../story/data.js'
import { squad, simulate, after, table, kitFor, mine, you, say, clamp, edge, first, posOf } from './core.js'
import { seasonOf } from './seasons.js'
import { teamStyle } from '../ui/teams.js'
const Top = ({ children }) => { const menu = useContext(Tools); return <header className="wk-top"><span>{children}</span><button className="ui-link" onClick={menu}>Menu</button></header> }
/** How you stand with the captain, your form and your legs. */
export const Vitals = ({ c }) => <div className="cr-bars wk-vitals">{[['trust', 'Captain', '#b8f23c'], ['form', 'Form', '#ff8a1f'], ['energy', 'Energy', '#2ec5ff']].map(([k, n, col]) => <div key={k}><span>{n}</span><i role="meter" aria-label={n} aria-valuenow={Math.round(c[k] ?? 50)} aria-valuemin="0" aria-valuemax="100"><b style={{ width: `${c[k] ?? 50}%`, background: col }} /></i></div>)}</div>
const Badge = ({ team }) => { const k = kitFor(team); return <i className="wk-badge" style={{ '--a': k.c1, '--b': k.c2 }}><b>{teamStyle(team).code}</b></i> }
const SIGN = [['form', 'Form'], ['energy', 'Energy'], ['trust', 'Captain'], ['heart', 'Family'], ['fame', 'Fame'], ['honour', 'Honour']]
const Gains = ({ fx }) => <span className="wk-gain">{SIGN.filter(([k]) => fx[k]).map(([k, n]) => <em key={k} className={fx[k] > 0 ? 'up' : 'down'}>{n} {fx[k] > 0 ? (fx[k] >= 12 ? '++' : '+') : '−'}</em>)}{fx.hard < 0 && <em className="up">Next big match easier</em>}</span>
/** A free week: pick a few things to do, and live each one. What you picked is saved, so leaving never costs you. */
export function Week({ w, id, c, onDo, onDrill, onDone }) {
  const got = c.wk?.id === id ? c.wk.got : [], [now, setNow] = useState(null), left = w.n - got.length, sc = useRef(null)
  useEffect(() => { audio.scene('warm') }, [])
  if (now) return <Cine lines={now.s} c={c} bg={now.bg} onDone={() => setNow(null)} />
  const pickIt = a => { audio.play('ui_confirm'); onDo(a, { id, got: [...got, a.id] }); setNow(a) }
  return <div className="st wk" ref={sc}><Top>Season {c.season + 1}</Top><main><h1>{w.t}</h1><p className="wk-q">{w.q}</p><Vitals c={c} />
    <p className="wk-left" aria-live="polite">{left > 0 ? `${left} left to pick` : 'The week is full'}</p>
    <div className="wk-acts">{w.acts.map(a => { const d = got.includes(a.id); return <button key={a.id} disabled={d || left <= 0} className={d ? 'did' : ''} onClick={() => pickIt(a)}><b>{a.l}</b><Gains fx={a.fx} />{d && <strong>Done</strong>}</button> })}
      <button disabled={got.includes('drill') || left <= 0} className={`play ${got.includes('drill') ? 'did' : ''}`} onClick={onDrill}><b>Practice match: six balls, you play</b><span className="wk-gain"><em className="up">Form, if you do well ++</em><em className="down">Energy −</em></span>{got.includes('drill') && <strong>Done</strong>}</button></div></main>
    <footer>{left > 0 && got.length > 0 && <button className="ui-link" onClick={onDone}>Leave it there</button>}{left <= 0 && <button className="sx sx-btn" onClick={() => { audio.play('ui_confirm'); onDone() }}>Carry on</button>}</footer></div>
}
/** The captain reads the team. */
export function Sheet({ beat, c, sel, onDone }) {
  const [read, setRead] = useState(false), m = { league: true, nat: seasonOf(c).comp?.kind === 'wc', village: seasonOf(c).comp?.kind === 'village' }, v = { ...c, sel }, XI = useMemo(() => { const L = squad(m, c).map(p => p.id === 'hero' ? { ...p, you: true } : p); return sel === 'in' ? L : [...L.filter(p => !p.you), { id: 'x', name: 'Impact player', slot: true }].slice(0, 11) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!read) return <Cine lines={beat.s} c={v} bg="dressing" onDone={() => { audio.play(sel === 'in' ? 'slot_win' : 'ui_tap'); setRead(true) }} />
  return <div className="st wk wk-sheet"><Top>{you(c)}</Top><main><h1>{sel === 'in' ? 'You are in' : sel === 'sub' ? 'Impact player' : 'Twelfth man'}</h1><p className="wk-q">{sel === 'in' ? 'Your name is on the sheet.' : sel === 'sub' ? 'You start on the bench and come on when it matters.' : 'You carry the drinks. The captain is watching how.'}</p>
    <ol>{XI.map((p, i) => <li key={p.id} className={p.you ? 'you' : p.slot && sel === 'sub' ? 'you' : ''} style={{ '--i': i }}><span>{i + 1}</span><b>{p.slot ? (sel === 'sub' ? c.p.name : 'To be named') : p.name}</b></li>)}{sel === 'out' && <li className="you" style={{ '--i': 11 }}><span>12</span><b>{c.p.name}</b></li>}</ol><Vitals c={c} /></main><footer><button className="sx sx-btn" onClick={() => onDone(sel)}>{sel === 'out' ? 'Pick up the bottles' : 'Get your pads on'}</button></footer></div>
}
/** Match day for a league round: play its deciding moment, or let it go by. */
export function MatchDay({ beat, c, m, opp, onPlay, onSim }) {
  const T = table(c), pos = posOf(c), them = T.rows.findIndex(r => r.t === opp) + 1, e = edge(c), out = c.sel === 'out', need = m.kind === 'chase' ? m.need + e : m.kind === 'defend' ? m.need - e : m.need
  useEffect(() => { audio.scene('glory') }, [])
  return <div className="st wk wk-day" style={{ '--a': kitFor(mine(m, c)).c1, '--b': kitFor(opp).c1 }}><Top>{seasonOf(c).comp.name}, round {beat.lg + 1}</Top><main><h1>{beat.m.t}</h1><div className="wk-vs"><div><Badge team={mine(m, c)} /><b>{mine(m, c)}</b><small>{T.rounds ? `${pos} in the table` : 'First match'}</small></div><i>v</i><div><Badge team={opp} /><b>{opp}</b><small>{T.rounds ? `${them} in the table` : 'First match'}</small></div></div>
    <p className="wk-stake">{say(beat.m.stake, c)}</p>{!out && <p className="wk-mis">{mission({ ...m, need })}</p>}<Vitals c={c} />{e !== 0 && !out && <p className="wk-q">{e < 0 ? 'You are in form, so you need one run less.' : 'You are out of form, so it is one run harder.'}</p>}</main>
    <footer>{out ? <><p className="wk-q">You are not in the side today.</p><button className="sx sx-btn" onClick={onSim}>Carry the drinks</button></> : <><button className="sx sx-btn" onClick={() => { audio.unlock(); audio.play('ui_confirm'); onPlay() }}>Play the deciding moment</button><button className="sx sx-btn quiet" onClick={() => { audio.play('ui_swipe'); onSim() }}>Sim the match</button></>}</footer></div>
}
/** Results coming in, one card at a time, then what they did to the table and to you. */
export function SimDays({ beat, c, logs, played, onDone }) {
  const run = useMemo(() => { let v = { ...c }; const L = logs ? [...logs] : []; if (!logs) for (let k = beat.sim[0]; k <= beat.sim[1]; k++) { const l = simulate(v, k, { id: beat.id }); L.push(l); v = { ...v, ...after(v, l), log: [...(v.log || []), l], lg: l.won ? 'won' : 'lost' } } else { const l = L[0]; v = { ...v, ...after(v, l), log: [...(v.log || []), l], lg: l.won ? 'won' : 'lost' } } const w = L.filter(l => l.won).length; return { L, v: { trust: v.trust, form: v.form, energy: v.energy, lg: v.lg, log: v.log, w: c.w + w, l: c.l + L.length - w, fame: clamp(c.fame + w * 2 - (L.length - w) + L.reduce((s, l) => s + (l.h?.runs >= 50 || l.h?.wkts >= 3 ? 5 : 0), 0)) }, was: posOf(c), now: posOf({ ...v, beat: c.beat + 1 }), end: { ...v, beat: c.beat + 1 } } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [n, setN] = useState(0), all = n >= run.L.length
  useEffect(() => { if (all) return; const t = setTimeout(() => { audio.play(run.L[n].won ? 'crowd_cheer' : 'crowd_groan', { vol: .5 }); setN(n + 1) }, n ? 900 : 450); return () => clearTimeout(t) }, [n]) // eslint-disable-line react-hooks/exhaustive-deps
  const th = p => `${p}${['', 'st', 'nd', 'rd'][p] || 'th'}`, line = h => [h.bat && `${h.runs}${h.out ? '' : '*'} off ${h.balls}`, h.wkts > 0 && `${h.wkts} for ${h.conceded}`].filter(Boolean).join(', ')
  return <div className="st wk wk-sim" onClick={() => !all && setN(run.L.length)}><Top>{seasonOf(c).comp.name}</Top><main><h1>{run.L.length > 1 ? `Rounds ${beat.sim[0] + 1} to ${beat.sim[1] + 1}` : run.L[0].t}</h1><ul>{run.L.slice(0, n).map(l => <li key={l.k} className={l.won ? 'won' : 'lost'}><Badge team={l.opp} /><div><b>{l.won ? 'Beat' : 'Lost to'} {l.opp}</b>{l.sc && <small>{l.sc[0]} to {l.sc[1]}</small>}<span>{l.benched ? 'You carried the drinks' : line(l.h || {}) ? `You: ${line(l.h)}` : 'You were not needed'}</span></div></li>)}</ul>
    {all && <><p className="wk-move">{run.now < run.was ? `Up to ${th(run.now)}` : run.now > run.was ? `Down to ${th(run.now)}` : `Still ${th(run.now)}`}</p><Vitals c={run.end} />{played && <p className="wk-q">{run.L[0].won ? `${first(c.p.name)} played the moment that won it.` : 'You were out there when it slipped.'}</p>}</>}</main>
    <footer>{all && <button className="sx sx-btn" onClick={() => { audio.play('ui_confirm'); onDone(run.v) }}>Carry on</button>}</footer></div>
}
