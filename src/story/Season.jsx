// The season between two chapters: the next match, the table, and training.
import { kitFor } from '../career/core.js'
import { teamStyle } from '../ui/teams.js'
import { mission, PERKS } from './data.js'
import { SEASONS, tableOf, placeOf, cost, PERK_COST, TOP, rating } from './season.js'
import { audio } from '../match3d/audio.js'
const Badge = ({ t }) => { const k = kitFor(t); return <i className="ss-badge" style={{ '--a': k.c1, '--b': k.c2, color: k.ink && k.ink !== k.c1 ? k.ink : '#fff' }}>{teamStyle(t).code}</i> }
const nth = n => `${n}${['st', 'nd', 'rd'][n - 1] || 'th'}`
function Table({ k }) { return <table className="ss-table"><thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>Pts</th></tr></thead><tbody>{tableOf(k).map((x, i) => <tr key={x.t} className={`${x.t === k.t ? 'you' : ''} ${i === 3 ? 'cut' : ''}`}><td>{i + 1}</td><td>{x.t}</td><td>{x.p}</td><td>{x.w}</td><td>{x.w * 2}</td></tr>)}</tbody></table> }
function Form({ k }) { return k.log.length > 0 && <ol className="ss-form">{k.log.map((l, i) => <li key={i} className={l.won ? 'w' : 'l'}><b>{l.won ? 'Won' : 'Lost'}</b><span>{l.opp}</span><small>{[l.runs ? `${l.runs} runs` : '', l.wkts ? `${l.wkts} wicket${l.wkts > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ')}</small></li>)}</ol> }
function Train({ c, onSpend }) {
  const R = rating(c), sk = c.sk || {}, buy = (n, v) => { audio.play('slot_win', { vol: .6 }); onSpend({ pts: c.pts - n, ...v }) }, left = PERKS.filter(p => !['start', ...c.perks].includes(p.id))
  return <section className="ss-train"><h3>Training <em>{c.pts} point{c.pts === 1 ? '' : 's'}</em></h3><p>Stars and match goals earn points.</p>
    {[['bat', 'Batting'], ['bowl', 'Bowling']].map(([k, n]) => { const at = sk[k] || 0, p = cost(at), max = at >= TOP || R[k] >= 99; return <div key={k} className="ss-skill"><b>{n}</b><i><u style={{ width: `${R[k]}%` }} /></i><span>{R[k]}</span><button className="ss-buy" disabled={max || c.pts < p} onClick={() => buy(p, { sk: { ...sk, [k]: at + 1 } })}>{max ? 'Best' : <>+1<small>{p} points</small></>}</button></div> })}
    {c.perks.length > 0 && <p className="ss-have">You know: {c.perks.map(x => PERKS.find(p => p.id === x)?.n).filter(Boolean).join(', ')}.</p>}
    {left.length > 0 && <details><summary>Learn a skill, {PERK_COST} points each</summary><ul>{left.map(p => <li key={p.id}><div><b>{p.n}</b><span>{p.d}</span></div><button className="ss-buy" disabled={c.pts < PERK_COST} onClick={() => buy(PERK_COST, { perks: [...c.perks, p.id] })}>Learn</button></li>)}</ul></details>}</section>
}
export default function Season({ c, m, opp, going, ch, onPlay, onSpend, children }) {
  const k = c.camp, talk = !!k.show && !going
  return <main><p className="ss-when">Season {c.season + 1} of {SEASONS}. {ch}</p>
    <h2>{k.t} v {opp}</h2>
    <button className="ss-next" onClick={onPlay}><Badge t={k.t} /><span><b>{m.t}</b><small>{talk ? 'Something happens before the match' : `${m.turn ? `${m.turn.k === 'bat' ? 'Bat' : 'Bowl'} one over in the middle. Then: ` : ''}${mission(m).toLowerCase()}.`}</small>{!talk && <small className="q">Match goal: {m.quest[2].toLowerCase()}, for 2 points</small>}</span><Badge t={opp} /><strong>{going ? 'Back to the match' : talk ? 'Continue' : 'Play'}</strong></button>
    {k.log.length > 0 && <p className="ss-got">{k.last ? 'You won the last one' : 'You lost the last one'}{k.got ? ` and earned ${k.got} training point${k.got > 1 ? 's' : ''}` : ''}.{k.stage === 'league' ? ` You are ${nth(placeOf(k))} in the table.` : ''}</p>}
    <Train c={c} onSpend={onSpend} />
    <h3>{k.comp}</h3><p>{k.stage === 'league' ? 'The top four go through to the semi-finals.' : k.stage === 'semi' ? 'You finished in the top four. Lose now and the season is over.' : 'One more win and the cup is yours.'}</p><Table k={k} /><Form k={k} />
    {children}</main>
}
/** How it went, before the story carries on. */
export function Review({ c, onGo }) {
  const k = c.camp, w = k.log.filter(l => l.won).length, runs = k.log.reduce((s, l) => s + l.runs, 0), wk = k.log.reduce((s, l) => s + l.wkts, 0)
  return <main><p className="ss-when">Season {c.season + 1} of {SEASONS} is over</p><h2>{{ champ: `${k.comp} champions`, final: 'Beaten in the final', semi: 'Out in the semi-final', out: `${nth(placeOf(k))} in the table` }[k.how]}</h2>
    <p className="tl-last">{k.how === 'champ' ? `${k.t} won ${w} of ${k.log.length}, and the last one counts the most.` : k.how === 'out' ? `Only the top four go through. ${k.t} won ${w} of ${k.log.length}.` : `${k.t} won ${w} of ${k.log.length}.`} You made {runs} runs and took {wk} wicket{wk === 1 ? '' : 's'}.</p>
    <button className="sx sx-btn" onClick={onGo}>{c.pend ? `On to season ${c.season + 2}` : 'On to the last match'}</button><Form k={k} /><Table k={k} /></main>
}
