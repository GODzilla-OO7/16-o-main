// The career home: what is next, fixtures, table, your player, news, and saving.
import { useEffect, useState, lazy, Suspense } from 'react'
import { SEASONS, NEWS } from './script.js'
import { seasonOf } from './seasons.js'
import { Vitals } from './Weeks.jsx'
import { PERKS } from '../story/data.js'
import { fixtures, calendar, table, record, skills, dateOf, moment, kitFor, mine, foe, say, ok, row, live, saves, dropSave, first, OPT } from './core.js'
import { teamStyle } from '../ui/teams.js'
import { audio } from '../match3d/audio.js'
const Preview = lazy(() => import('./Preview.jsx'))
const day = d => d.toLocaleDateString('en-GB', { day: 'numeric' }), mon = d => d.toLocaleDateString('en-GB', { month: 'short' }), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const Badge = ({ team }) => { const k = kitFor(team), s = teamStyle(team); return <i className="hb-badge" style={{ '--a': k.c1, '--b': k.c2 }}><b style={{ color: k.ink && k.ink !== k.c1 ? k.ink : '#fff' }}>{s.code}</b></i> }
export const Bars = ({ c }) => <div className="cr-bars">{[['heart', 'Family', '#ff5a7a'], ['fame', 'Fame', '#ffd23f'], ['honour', 'Honour', '#2ec5ff']].map(([k, n, col]) => <div key={k}><span>{n}</span><i><b style={{ width: `${c[k]}%`, background: col }} /></i></div>)}</div>
/** Headlines written from what you actually did, newest first. */
export function headlines(c) {
  const out = []; for (const n of (NEWS[c.season] || [])) if (ok(n[1], c)) out.push({ t: say(n[0], c), s: c.season })
  for (const h of [...(c.heads || [])].reverse()) out.push({ t: h.t, s: h.s })
  for (const l of [...(c.log || [])].reverse().slice(0, 40)) { const h = l.h || {}, n = c.p.name, big = h.runs >= 30 && h.bat, w = h.wkts >= 2; out.push({ s: l.s, team: l.team, t: l.cup ? (l.won ? `${l.team} win the ${l.cup}` : `${l.cup} heartbreak for ${l.team}`) : big ? `${n} makes ${h.runs}${h.out ? '' : ' not out'} ${l.won ? `to beat ${l.opp}` : `but ${l.opp} win`}` : w ? `${plural(h.wkts, 'wicket')} for ${n} against ${l.opp}` : l.won ? `${l.team} beat ${l.opp}` : `${l.opp} too good for ${l.team}`, d: l.t }) }
  return out
}
/** Matches, runs and wickets for each side you played for. */
export function Teams({ c, season = null }) {
  const R = record(c, season); if (!R.length) return null
  return <div className="hb-teams">{R.map(r => <div key={r.team}><Badge team={r.team} /><div><b>{r.team}</b><span>{plural(r.p, 'match')?.replace('matchs', 'matches')}: {r.w} won, {r.l} lost</span>{r.cups.length > 0 && <em>{r.cups.join(', ')}</em>}{season != null && r.games.map((g, i) => <small key={i} className={g.won ? 'w' : 'l'}>{g.won ? 'Beat' : 'Lost to'} {g.opp}{g.h?.bat ? `, you made ${g.h.runs}${g.h.out ? '' : '*'}` : ''}{g.h?.wkts ? `, took ${g.h.wkts}` : ''}</small>)}</div><dl><dt>Runs</dt><dd>{r.runs}</dd><dt>Wickets</dt><dd>{r.wkts}</dd><dt>Best</dt><dd>{r.hs}{r.no ? '*' : ''}</dd></dl></div>)}</div>
}
function Fixtures({ c, limit }) {
  let F = calendar(c); if (limit) { const n = F.findIndex(f => f.now); F = n < 0 ? F.slice(-limit) : F.slice(Math.max(0, n - 1), Math.max(0, n - 1) + limit) } let M = ''
  return <ol className="hb-fix">{F.map((f, k) => { const m = f.d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), head = !limit && m !== M; M = m; return [head && <li key={m} className="mon">{m}</li>, <li key={k} className={`${f.won ? 'won' : f.won === false ? 'lost' : f.now ? 'now' : ''} ${f.you ? 'mine' : ''}`}><time><b>{day(f.d)}</b>{mon(f.d)}</time><div><b>{f.hidden ? 'To be decided' : f.you ? `${f.team} v ${f.opp}` : f.opp}</b><span>{f.what}{f.h?.bat ? `. You made ${f.h.runs}${f.h.out ? '' : '*'}` : ''}{f.sc ? `. ${f.sc.join(' v ')}` : ''}</span></div><em>{f.won ? 'Won' : f.won === false ? 'Lost' : f.now ? 'Next' : ''}</em></li>] })}</ol>
}
function Table({ c, mini }) {
  const T = table(c), at = T.rows.findIndex(r => r.t === T.you), rows = mini ? T.rows.slice(Math.max(0, Math.min(at - 1, 7)), Math.max(0, Math.min(at - 1, 7)) + 3) : T.rows
  return <table className="hb-table"><thead><tr><th>#</th><th>Team</th><th>P</th>{!mini && <><th>W</th><th>L</th><th>NRR</th></>}<th>Pts</th></tr></thead><tbody>{rows.map(r => <tr key={r.t} className={`${r.t === T.you ? 'you' : ''} ${!mini && T.rows.indexOf(r) === (seasonOf(c).comp?.cut || 4) - 1 ? 'cut' : ''}`}><td>{T.rows.indexOf(r) + 1}</td><td>{mini ? teamStyle(r.t).code : r.t}</td><td>{r.p}</td>{!mini && <><td>{r.w}</td><td>{r.l}</td><td>{(r.nrr >= 0 ? '+' : '') + r.nrr.toFixed(2)}</td></>}<td><b>{r.w * 2}</b></td></tr>)}</tbody></table>
}
/** Name a new career, or open one you saved. */
export function Start({ onNew, onLoad, onHome }) {
  const [name, setName] = useState(''), [L, setL] = useState(saves), [err, setErr] = useState(false), go = () => { if (!name.trim()) return setErr(true); audio.unlock(); audio.play('ui_confirm'); onNew(name.trim()) }
  return <div className="st hb-start"><header><button className="ui-link" onClick={onHome}>Main menu</button></header><div><h1>Name your career</h1><p>It saves itself as you play. Use the name to find it again.</p><label><span className="sr">Career name</span><input value={name} maxLength={24} autoFocus placeholder="The road to row Z" onChange={e => { setName(e.target.value); setErr(false) }} onKeyDown={e => e.key === 'Enter' && go()} /></label>{err && <p className="hb-err" role="alert">Give it a name first.</p>}<button className="sx sx-btn" onClick={go}>Create your player</button>{L.length > 0 && <><h2>Saved careers</h2><Slots L={L} onLoad={onLoad} onDrop={id => { dropSave(id); setL(saves()) }} /></>}</div></div>
}
function Slots({ L, onLoad, onDrop, cur }) {
  const [ask, setAsk] = useState(null)
  return <ul className="hb-slots">{L.map(v => <li key={v.id}><button onClick={() => { audio.unlock(); audio.play('ui_confirm'); onLoad(v) }}>{v.p.face_ && <img src={v.p.face_} alt="" />}<span><b>{v.label || 'My career'}</b><small>{v.p.name}, season {v.season + 1}{v.id === cur ? ' · playing now' : ''}</small></span></button>{v.id !== cur && (ask === v.id ? <button className="ui-link hot" onClick={() => { onDrop(v.id); setAsk(null) }}>Really delete</button> : <button className="ui-link" onClick={() => setAsk(v.id)}>Delete</button>)}</li>)}</ul>
}
/** The menu you can open anywhere in the story. */
export function Menu({ c, inScene, onClose, onHub, onHome, onSave, onLoad, onNew }) {
  const [v, setV] = useState(audio.getVolumes()), [L, setL] = useState(null), ch = p => { audio.setVolumes(p); setV({ ...v, ...p }) }
  useEffect(() => { const f = e => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }) 
  return <div className="hb-menu" role="dialog" aria-label="Menu"><div><h2>{L ? 'Saved careers' : c.label || 'My career'}</h2>{L ? <><Slots L={L} cur={c.id} onLoad={onLoad} onDrop={id => { dropSave(id); setL(saves()) }} /><button className="sx sx-btn quiet" onClick={() => setL(null)}>Back</button></> : <>
    <button className="sx sx-btn" onClick={onClose}>Carry on</button>{inScene && <button className="sx sx-btn quiet" onClick={onHub}>Career home</button>}<button className="sx sx-btn quiet" onClick={onSave}>Save now</button><button className="sx sx-btn quiet" onClick={() => setL(saves())}>Load a career</button><button className="sx sx-btn quiet" onClick={onNew}>Start a new career</button><button className="sx sx-btn quiet" onClick={onHome}>Main menu</button>
    {[['music', 'Music'], ['sfx', 'Crowd and effects']].map(([k, l]) => <label key={k} className="m3-vol"><span>{l}</span><input type="range" min="0" max="1" step=".05" value={v[k]} onChange={e => ch({ [k]: +e.target.value })} /></label>)}<p>Your progress saves itself.</p></>}</div></div>
}
export default function Hub({ c, onPlay, onEdit, onSave, onMenu, onHome, saved }) {
  const [tab, setTab] = useState('home'), S = seasonOf(c), beat = S.beats[c.beat], sk = skills(c), team = c.season >= 8 ? mine({}, c) : c.p.team, L = live.get(c), T = table(c), pos = T.rows.findIndex(r => r.t === T.you) + 1, N = headlines(c), K = kitFor(c.season >= 8 ? c.p.nation : c.p.team), all = record(c), sum = k => all.reduce((s, r) => s + r[k], 0)
  const go = t => { audio.unlock(); audio.play('ui_swipe'); setTab(t) }, at = c.done ? -1 : S.beats.findIndex((b, i) => i >= c.beat && b.m && !b.sim && ok(b.m.when, c)), next = at >= 0, nm = next && S.beats[at].m, opp = next && foe(nm, c), first_ = beat?.week ? 'First, a week to fill' : beat?.sheet ? 'First, the team is read out' : beat?.sim ? 'First, the club plays on' : beat?.d ? 'First, a decision to make' : 'First, a story scene'
  const C = S.comp, soon = C && !c.done && !L && next ? calendar(c).find(f => f.now) : null, club = soon && !soon.you ? soon : null   // the next round, even when the club plays it without a stop
  const title = c.done ? 'Season review' : L ? 'Match in progress' : club ? `${club.team || team} v ${club.opp}` : next ? `${mine(nm, c)} v ${opp}` : beat?.d ? 'A decision to make' : 'The story goes on', sub = c.done ? 'See how it went, then train for next year' : L ? `${beat.m.t}. Carry on from the last ball` : club ? `${club.what}. ${first_}` : next ? `${nm.final ? `${nm.final} final` : nm.t}${at > c.beat ? `. ${first_}` : ''}` : beat?.d ? 'It will follow you' : `Season ${c.season + 1}`
  const when = club?.d || (next && dateOf(c, at))
  return <div className="hb" style={{ '--a': K.c1, '--b': K.c2 }}>
    <header className="hb-top"><button className="ui-link" onClick={onHome}>Main menu</button><span>{c.label || 'My career'}</span><button className="ui-link" onClick={onSave}>{saved ? 'Saved' : 'Save'}</button><button className="ui-link" onClick={onMenu}>Menu</button></header>
    <nav className="hb-nav">{[['home', 'Home'], ['cal', 'Calendar'], ['table', 'Table'], ['you', 'Player'], ['news', 'News']].map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} aria-current={tab === k} onClick={() => go(k)}>{n}</button>)}</nav>
    {tab === 'home' && <main className="hb-grid">
      <button className="hb-next" onClick={onPlay}><small>{next ? `Next match, ${day(when)} ${mon(when)} ${when.getFullYear()}` : `Season ${c.season + 1} of 10`}</small><h1>{title}</h1><p>{sub}</p><strong>{c.done ? 'Review' : L ? 'Carry on' : next ? 'Play' : 'Continue'}</strong>{next && <Badge team={club?.opp || opp} />}</button>
      <button className="hb-you" onClick={() => go('you')}>{c.p.face_ && <img src={c.p.face_} alt="" />}<div><b>{sk.all}</b><span>{c.p.name}</span><small>{team}</small></div></button>
      <button className="hb-tile" onClick={() => go('cal')}><h2>Calendar</h2><Fixtures c={c} limit={3} /></button>
      <button className="hb-tile" onClick={() => go('table')}><h2>Table</h2>{T.rounds ? <Table c={c} mini /> : <p>The league starts with your first match.</p>}</button>
      <button className="hb-tile paper" onClick={() => go('news')}><h2>{N[0]?.t || `${c.p.name} arrives`}</h2><p>{N[1]?.t || 'Nobody has written about you yet. Give it time.'}</p></button>
      {!S.bare && <div className="hb-tile life"><h2>This season</h2><p>{S.aim[0]}</p><Vitals c={c} /></div>}
      <div className="hb-tile life"><h2>Your life</h2><Bars c={c} /><ol className="cr-years">{SEASONS.map((s, i) => <li key={i} className={i < c.season ? 'done' : i === c.season ? 'now' : ''}>{i + 1}</li>)}</ol></div>
    </main>}
    {tab === 'cal' && <main className="hb-page"><h1>Season {c.season + 1} calendar</h1><p>{C ? 'Highlighted matches are yours: play the deciding moment, or sim it.' : 'Highlighted matches are yours to play. The club plays the rest without you.'}</p><Fixtures c={c} /></main>}
    {tab === 'table' && <main className="hb-page"><h1>{C?.name || 'IPL'} table</h1>{T.rounds ? <><p>After round {T.rounds} of {C?.rounds || 14}. You are {pos}{['st', 'nd', 'rd'][pos - 1] || 'th'}. {C && C.cut !== 4 ? `The top ${['', 'one', 'two', 'three'][C.cut]} go through.` : 'The top four reach the playoffs.'}</p><Table c={c} /></> : <p>The league starts with your first match.</p>}<h2>{c.p.nation} this season</h2>{fixtures(c).some(f => f.m.nat && f.log) ? <ul className="hb-res">{fixtures(c).filter(f => f.m.nat && f.log).map(f => <li key={f.i} className={f.log.won ? 'w' : 'l'}><b>{f.log.won ? 'Won' : 'Lost'}</b> against {f.opp}<small>{f.m.t}</small></li>)}</ul> : <p>No internationals yet.</p>}</main>}
    {tab === 'you' && <main className="hb-page hb-player"><div className="hb-fig"><Suspense fallback={null}><Preview row={row(c.p)} kit={K} name={c.p.name} no={c.p.no} snap={{}} /></Suspense></div><div><h1>{c.p.name}</h1><p>{OPT.role.find(r => r[0] === c.p.role)?.[1]}, age {c.p.age + c.season}. {team} and {c.p.nation}.</p><button className="sx sx-btn" onClick={onEdit}>Edit appearance</button>
      <dl className="hb-stats"><div><dt>Overall</dt><dd>{sk.all}</dd></div><div><dt>Batting</dt><dd>{sk.bat}</dd></div><div><dt>Bowling</dt><dd>{sk.bowl}</dd></div><div><dt>Matches</dt><dd>{sum('p')}</dd></div><div><dt>Runs</dt><dd>{sum('runs')}</dd></div><div><dt>Wickets</dt><dd>{sum('wkts')}</dd></div></dl>
      {c.cups.length > 0 && <><h2>Trophies</h2><p>{c.cups.join(', ')}</p></>}{c.perks.length > 0 && <><h2>Skills</h2><ul className="hb-perks">{PERKS.filter(p => c.perks.includes(p.id)).map(p => <li key={p.id} style={{ '--c': p.c }}><b>{p.n}</b>{p.d}</li>)}</ul></>}<h2>Teams</h2>{all.length ? <Teams c={c} /> : <p>{first(c.p.name)} has not played a match yet.</p>}</div></main>}
    {tab === 'news' && <main className="hb-page hb-paper"><h1>The Daily Post</h1>{N.length ? N.map((n, i) => <article key={i}><h2>{n.t}</h2><small>Season {n.s + 1}{n.d ? `, ${n.d}` : ''}</small></article>) : <p>Nobody has written about you yet. Give it time.</p>}</main>}
  </div>
}
