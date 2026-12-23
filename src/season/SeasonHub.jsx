import { useEffect, useState, lazy, Suspense } from 'react'
import './season.css'
import { createSeason, currentFixture, xiPlayers, record, sortedTable, capLeaders, finishMatch, USER_TEAM } from './season.js'
import { loadSeason, saveSeason } from './store.js'
import SeasonMatch from './SeasonMatch.jsx'
import { opponentXI } from './engine.js'
import { FORMAT } from './season.js'

const Match3D = lazy(() => import('../match3d/Match3D.jsx'))
// Squad and opponent stay fixed for the whole match, so re-renders never reshuffle them.
function PlayMatch({ season, onDone, onQuit }) {
  const [m] = useState(() => { const fx = currentFixture(season), opp = opponentXI(fx.opp, season.mode); return { fx, opp, xi: xiPlayers(season) } })
  return <Suspense fallback={<div className="sn" />}><Match3D userXI={m.xi} oppXI={m.opp.xi} userName={USER_TEAM} oppName={m.fx.opp} stage={m.fx.stage === 'League' ? `Match ${season.round + 1}` : m.fx.stage} ratingType={season.ratingType} mods={season.playerState} overs={FORMAT[season.mode]?.overs ?? 20} onQuit={onQuit} onDone={onDone} /></Suspense>
}
import * as extras from './extras.js'
import Icon from '../ui/icons.jsx'
import { Burst, CountUp } from '../ui/Burst.jsx'
import { teamStyle } from '../ui/teams.js'

const ImpactSub = lazy(() => import('../components/ImpactSub.jsx'))
const ROLE_NAME = { opener: 'Opener', 'top-order': 'Top order', 'middle-order': 'Middle order', 'wicket-keeper': 'Keeper', 'all-rounder': 'All-rounder', 'pace-bowler': 'Pace', 'spin-bowler': 'Spin' }
const MODE_NAME = { ipl: 'IPL', 't20-wc': 'T20 World Cup', 'odi-wc': 'ODI World Cup' }
const modeOf = s => (MODE_NAME[s.mode] ? s.mode : 'ipl')
const leagueCount = s => s.fixtures.filter(f => f.stage === 'League').length
// League matches plus two knockout wins is a perfect season (16 in the IPL).
const perfectCount = s => leagueCount(s) + 2
const ordinal = n => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

// Season mode home: next fixture, XI picker, table, caps, results.
// `draft` = { team, manager, settings } when a new season was just drafted.
export default function SeasonHub({ user, draft, onHome, onNewSeason, onSeasonEnd }) {
  const [season, setSeason] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('next')
  const [playing, setPlaying] = useState(false)
  const [impact, setImpact] = useState(false)
  const [celebration, setCelebration] = useState(null)

  useEffect(() => {
    let live = true
    ;(async () => {
      let s
      if (draft) { s = createSeason(draft); await saveSeason(s, user) }
      else s = await loadSeason(user)
      if (live) { setSeason(s); setLoading(false) }
    })()
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { window.scrollTo(0, 0) }, [playing, impact])

  function commit(s) { setSeason(s); saveSeason(s, user) }

  function celebrate(e) {
    const c = extras.celebrationFor?.(e)
    if (!c) return
    setCelebration(c)
    setTimeout(() => setCelebration(null), 1800)
  }

  if (loading) return <div className="sn"><p className="sn-muted sn-empty">Loading your season…</p></div>
  if (!season) return (
    <div className="sn sn-empty">
      <Icon name="trophy" size={56} />
      <h1 className="ui-display">No season yet</h1>
      <p className="sn-muted">Draft an XI and play your first match.</p>
      <button className="sx sx-btn" onClick={onNewSeason}>Start a season</button>
      <button className="ui-link" onClick={onHome}>Home</button>
    </div>
  )

  const celebrationEl = celebration && (
    <div className="sn-celebrate"><div><div style={{ fontSize: '2.4rem' }}>{celebration.icon}</div>
      <div className="sn-big" style={{ color: 'var(--gold)', fontSize: '2.4rem' }}>{celebration.title}</div>
      <div className="sn-muted">{celebration.sub}</div></div></div>
  )

  function matchDone(match) {
    let s = finishMatch(season, match)
    if (extras.afterMatch) s = extras.afterMatch(season, s, match)
    if (s.phase === 'done') onSeasonEnd?.(s)
    commit(s); setPlaying(false); setTab('next')
  }

  if (playing) return (
    <>
      {playing === '3d' ? <PlayMatch season={season} onQuit={() => setPlaying(false)} onDone={matchDone} /> : <SeasonMatch
        season={season}
        Moment={extras.Moment}
        onCelebrate={celebrate}
        onQuit={() => setPlaying(false)}
        onDone={matchDone}
      />}
      {celebrationEl}
    </>
  )

  if (impact) return (
    <Suspense fallback={<div className="sn sn-muted">Loading…</div>}>
      <ImpactSub
        team={xiPlayers(season)} mode={modeOf(season)} ratingType={season.ratingType}
        onSkip={() => setImpact(false)}
        onComplete={(newTeam, outgoing) => {
          const s = structuredClone(season)
          const oldIds = new Set(s.xi)
          const incoming = newTeam.find(p => !oldIds.has(p.id))
          if (incoming && outgoing) {
            const inc = { ...incoming, id: s.squad.some(p => p.id === incoming.id) ? `imp-${incoming.id}-${Date.now()}` : incoming.id }
            s.squad = s.squad.map(p => (p.id === outgoing.id ? inc : p))
            s.xi = s.xi.map(id => (id === outgoing.id ? inc.id : id))
            s.playerState[inc.id] = { form: 0, fatigue: 0, injured: 0 }
            s.impactLeft = Math.max(0, s.impactLeft - 1)
            s.updatedAt = Date.now()
            commit(s)
          }
          setImpact(false)
        }}
      />
    </Suspense>
  )

  const rec = record(season)
  const fx = currentFixture(season)
  const xi = xiPlayers(season)
  const injuredInXI = xi.some(p => season.playerState[p.id]?.injured > 0)
  const bowlOptions = xi.filter(p => (p.bowling ?? 0) >= 50).length
  const canPlay = fx && season.phase !== 'done' && xi.length === 11 && !injuredInXI

  const perfect = perfectCount(season)
  const done = season.phase === 'done'
  const TABS = [['next', done ? 'Season' : 'Next match'], ['table', 'Table'], ['caps', 'Caps'], ['results', 'Results'], ...(extras.RecordBook ? [['records', 'Records']] : [])]

  return (
    <div className="sn sn-hub">
      <header className="sn-head">
        <button className="ui-link" onClick={onHome} aria-label="Home"><Icon name="back" /></button>
        <div className="sn-head-t">
          <h1 className="ui-title">{MODE_NAME[modeOf(season)]} season</h1>
          {season.manager && <p className="sn-muted">Coach: {season.manager.name}</p>}
        </div>
        <div className="ui-num sn-rec" aria-label={`${rec.w} won, ${rec.l} lost`}>{rec.w}<i>-</i>{rec.l}</div>
      </header>

      <Tracker season={season} rec={rec} total={perfect} />

      <div className="sn-tabs" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`sx sn-tab ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>

      {tab === 'next' && (done ? <SeasonOver season={season} rec={rec} onNewSeason={() => { saveSeason(null, user); onNewSeason() }} /> : (
        <div className="sn-next">
          <section>
            <VersusPlate season={season} fx={fx} />
            <button className="sx sx-btn sn-play" disabled={!canPlay} onClick={() => setPlaying('3d')}><Icon name="play" />Play match</button>
            <button className="ui-link" disabled={!canPlay} onClick={() => setPlaying('sim')}>Quick sim this one</button>
            {xi.length !== 11 && <p className="sn-warn bad"><Icon name="alert" />Pick exactly 11 players. You have {xi.length}.</p>}
            {injuredInXI && <p className="sn-warn bad"><Icon name="alert" />An injured player is in your XI. Swap them out to play.</p>}
            {bowlOptions < 5 && xi.length === 11 && <p className="sn-warn"><Icon name="alert" />Only {bowlOptions} proper bowlers, so someone will bowl part-time.</p>}
            {season.results.length > 0 && <LastResult r={season.results.at(-1)} />}
          </section>
          <XIPicker season={season} onChange={commit} onImpact={() => setImpact(true)} />
        </div>
      ))}
      {tab === 'table' && <TableView season={season} />}
      {tab === 'caps' && <CapsView season={season} />}
      {tab === 'results' && <ResultsView season={season} />}
      {tab === 'records' && extras.RecordBook && <extras.RecordBook season={season} />}
    </div>
  )
}

const marginText = r => (r.margin === 'Super Over' ? 'in a Super Over' : `by ${String(r.margin).replace(/\bwkts?\b/, 'wickets').replace(/^1 (run|wicket)s$/, '1 $1')}`)

// One pip per match needed for a perfect season; the last two are the knockouts.
function Tracker({ season, rec, total }) {
  const n = Math.max(total, season.results.length)
  const lostAt = season.results.findIndex(r => !r.won)
  return (
    <div className="sn-track" role="img" aria-label={rec.unbeaten ? `Unbeaten, ${rec.w} of ${total} wins` : `First defeat in match ${lostAt + 1}`}>
      <div className="sn-pips">
        {Array.from({ length: n }, (_, i) => {
          const r = season.results[i]
          const cls = r ? (r.won ? 'w' : 'l') : i === season.results.length && season.phase !== 'done' ? 'now' : ''
          return <i key={i} className={`${cls} ${i >= total - 2 ? 'ko' : ''}`} style={{ '--i': i }} />
        })}
      </div>
      <p>{rec.unbeaten && rec.w >= total ? <b>{total}-0. Every match won.</b> : rec.unbeaten
        ? <><b>{rec.w ? 'Still unbeaten.' : `The road to ${total}-0.`}</b> {total - rec.w} {total - rec.w === 1 ? 'win' : 'wins'} to go</>
        : <><b className="lost">Unbeaten run ended</b> in match {lostAt + 1}</>}</p>
    </div>
  )
}

function FormDots({ results }) {
  if (!results.length) return <span className="sn-form none">First match</span>
  return (
    <span className="sn-form" aria-label={`Last results: ${results.map(r => (r.won ? 'won' : 'lost')).join(', ')}`}>
      {results.map(r => <i key={r.n} className={r.won ? 'w' : 'l'}>{r.won ? 'W' : 'L'}</i>)}
    </span>
  )
}

function VersusPlate({ season, fx }) {
  const you = teamStyle(USER_TEAM), opp = teamStyle(fx.opp)
  const rows = sortedTable(season)
  const at = name => { const i = rows.findIndex(r => r.team === name); return i < 0 ? null : { pos: i + 1, ...rows[i] } }
  const o = at(fx.opp), u = at(USER_TEAM)
  const met = season.results.filter(r => r.opp === fx.opp)
  const started = season.results.length > 0
  return (
    <div className="vs" key={season.round}>
      <h2 className="vs-stage">{fx.stage === 'League' ? `Match ${season.round + 1} of ${leagueCount(season)}` : fx.stage}</h2>
      <div className="vs-plate">
        <div className="vs-side you" style={{ '--c1': you.c1, '--c2': you.c2, color: you.ink }}>
          <span className="vs-code">{you.code}</span>
          <span className="vs-name">{USER_TEAM}</span>
        </div>
        <div className="vs-side opp" style={{ '--c1': opp.c1, '--c2': opp.c2, color: opp.ink }}>
          <span className="vs-code">{opp.code}</span>
          <span className="vs-name">{fx.opp}</span>
        </div>
        <b className="sx vs-v ui-num">V</b>
      </div>
      <div className="vs-foot">
        <div><FormDots results={season.results.slice(-5)} />{started && u && <span>{ordinal(u.pos)}, {u.pts} pts</span>}</div>
        <div className="r">
          {started && o ? <span>{ordinal(o.pos)}, {o.pts} pts</span> : <span>Yet to play</span>}
          {met.length > 0 && <span>You {met.at(-1).won ? 'won' : 'lost'} last time</span>}
        </div>
      </div>
    </div>
  )
}

function LastResult({ r }) {
  return (
    <p className="sn-last"><b className={r.won ? 'w' : 'l'}>{r.won ? 'Won' : 'Lost'}</b> last match against {r.opp} {marginText(r)}.</p>
  )
}

function XIPicker({ season, onChange, onImpact }) {
  const inXI = new Set(season.xi)
  const bench = season.squad.filter(p => !inXI.has(p.id))
  function edit(fn) { const s = structuredClone(season); fn(s); s.updatedAt = Date.now(); onChange(s) }
  const move = (i, d) => edit(s => { const j = i + d; [s.xi[i], s.xi[j]] = [s.xi[j], s.xi[i]] })
  const drop = id => edit(s => { s.xi = s.xi.filter(x => x !== id) })
  const add = id => edit(s => { if (s.xi.length < 11) s.xi.push(id) })
  const status = p => extras.statusIcons ? extras.statusIcons(season.playerState[p.id]) : (season.playerState[p.id]?.injured ? <em>injured</em> : null)

  return (
    <section className="ui-panel sn-xi">
      <header>
        <h2 className="ui-title">Batting order</h2>
        <button className="sx sx-btn quiet sm" disabled={season.impactLeft <= 0} onClick={onImpact}><Icon name="bolt" />Impact sub ({season.impactLeft})</button>
      </header>
      {season.xi.map((id, i) => {
        const p = season.squad.find(x => x.id === id)
        return (
          <div key={id} className={`sn-p ${season.playerState[id]?.injured > 0 ? 'inj' : ''}`}>
            <span className="ui-num n">{i + 1}</span>
            <PlayerCell p={p} status={status(p)} />
            <button className="sn-ic" aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" /></button>
            <button className="sn-ic" aria-label={`Move ${p.name} down`} disabled={i === season.xi.length - 1} onClick={() => move(i, 1)}><Icon name="down" /></button>
            <button className="sn-ic x" aria-label={`Drop ${p.name}`} onClick={() => drop(id)}><Icon name="close" /></button>
          </div>
        )
      })}
      <h2 className="ui-title sn-bench">Bench</h2>
      {bench.length === 0 && <p className="sn-muted">Nobody on the bench.</p>}
      {bench.map(p => (
        <div key={p.id} className="sn-p">
          <PlayerCell p={p} status={status(p)} />
          <button className="sx sx-btn quiet sm" disabled={season.xi.length >= 11} onClick={() => add(p.id)} aria-label={`Add ${p.name}`}><Icon name="plus" />Add</button>
        </div>
      ))}
      {bench.length > 0 && season.xi.length >= 11 && <p className="sn-muted" style={{ marginTop: '.6rem' }}>Drop a player to make room for someone on the bench.</p>}
    </section>
  )
}

const ROLE_CLR = { opener: 'var(--saffron)', 'top-order': 'var(--saffron)', 'middle-order': 'var(--saffron)', 'wicket-keeper': 'var(--gold)', 'all-rounder': 'var(--lime)', 'pace-bowler': '#FF7A93', 'spin-bowler': 'var(--sky)' }
function PlayerCell({ p, status }) {
  return (
    <span className="who">
      <b>{p.name} {status}</b>
      <span><i style={{ color: ROLE_CLR[p.role] }}>{ROLE_NAME[p.role] ?? p.role}</i> Bat {p.batting} / Bowl {p.bowling}</span>
    </span>
  )
}

function TableView({ season }) {
  const rows = sortedTable(season)
  const n = leagueCount(season)
  return (
    <section className="ui-panel sn-pad">
      <table className="sn-tbl"><thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>L</th><th>NRR</th><th>Pts</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={r.team} className={`${r.team === USER_TEAM ? 'me' : ''} ${i === 3 ? 'cut' : ''}`}>
            <td>{i + 1}</td>
            <td><span className="tm"><i style={{ background: teamStyle(r.team).c1 }} /><span className="full">{r.team}</span><span className="code">{r.team === USER_TEAM ? r.team : teamStyle(r.team).code}</span></span></td>
            <td>{r.p}</td><td>{r.w}</td><td>{r.l}</td><td>{r.nrr >= 0 ? '+' : ''}{r.nrr.toFixed(2)}</td><td><b>{r.pts}</b></td>
          </tr>))}</tbody></table>
      <p className="sn-muted" style={{ marginTop: '.9rem' }}>The top four go through. Win all {n} league matches and both knockouts to finish {n + 2}-0.</p>
    </section>
  )
}

function CapsView({ season }) {
  const { orange, purple } = capLeaders(season)
  const board = (title, unit, color, list, val) => (
    <section className="ui-panel sn-pad sn-cap" style={{ '--cc': color }}>
      <h2 className="ui-title"><svg viewBox="0 0 40 26" width="40" height="26" aria-hidden="true"><path d="M5 19C5 8 11 2 19 2s14 6 14 15v2z" fill={color} /><path d="M3 18h26c5 0 9 2 9 4 0 1-1 2-3 2-9 0-15-2-32-2z" fill={color} /><path d="M19 2v16" stroke="#0A0F2C" strokeOpacity=".35" strokeWidth="1.500" /></svg>{title}</h2>
      {list.length ? list.map((x, i) => (
        <div key={x.name + x.team} className={`sn-cr ${i === 0 ? 'top' : ''} ${x.team === USER_TEAM ? 'me' : ''}`}>
          <span className="ui-num n">{i + 1}</span>
          <span className="who"><b>{x.name}</b><span>{x.team}</span></span>
          <span className="ui-num v">{val(x)}</span>
        </div>
      )) : <p className="sn-muted" style={{ marginTop: '.7rem' }}>Play a match and the top {unit} show up here.</p>}
    </section>
  )
  return (
    <div className="sn-caps">
      {board('Orange Cap', 'run scorers', '#FF8A1F', orange, x => x.runs)}
      {board('Purple Cap', 'wicket takers', '#A978FF', purple, x => x.wkts)}
    </div>
  )
}

function ResultsView({ season }) {
  if (!season.results.length) return <section className="ui-panel sn-pad"><p className="sn-muted">No matches yet. Your results will build up here.</p></section>
  return (
    <section className="ui-panel sn-pad">
      {[...season.results].reverse().map(r => {
        const t = teamStyle(r.opp)
        return (
          <div key={r.n} className="sn-res">
            <span className={`sx ui-num wl ${r.won ? 'w' : 'l'}`}>{r.won ? 'W' : 'L'}</span>
            <div>
              <b>{r.stage === 'League' ? `Match ${r.n}` : r.stage}: {r.opp}<i style={{ background: t.c1 }} /></b>
              <p className="sc">{r.score} <span>to</span> {r.oppScore}</p>
              <p className="sn-muted">{r.won ? 'Won' : 'Lost'} {marginText(r)}</p>
              <p className="sn-muted">{[r.top?.bat, r.top?.bowl].filter(Boolean).join(', ')}</p>
            </div>
          </div>
        )
      })}
    </section>
  )
}

function SeasonOver({ season, rec, onNewSeason }) {
  const perfect = season.champion && rec.l === 0
  const mode = MODE_NAME[modeOf(season)]
  const mine = Object.values(season.stats ?? {}).filter(x => x.team === USER_TEAM)
  const bat = [...mine].sort((a, b) => b.runs - a.runs)[0]
  const bowl = [...mine].sort((a, b) => b.wkts - a.wkts || a.rc - b.rc)[0]
  const wonAll = season.champion
  return (
    <section className={`over ${perfect ? 'perfect' : wonAll ? 'champ' : ''}`}>
      {wonAll && <Burst color={perfect ? '#FFD23F' : '#FF8A1F'} tier={3} />}
      {wonAll && <div className="over-rays" aria-hidden="true" />}
      {wonAll && <div className="over-conf" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ '--l': `${(i * 37) % 100}%`, '--c': ['#FFD23F', '#FF8A1F', '#B8F23C', '#2EC5FF', '#F6F7FF'][i % 5], '--d': `${-((i * 53) % 60) / 10}s`, '--t': `${4 + (i % 5) * .7}s` }} />)}</div>}
      <Icon name={perfect ? 'crown' : 'trophy'} className="over-ic" />
      <h2 className="ui-display">{perfect ? 'Perfect season' : wonAll ? `${mode} champions` : 'Season over'}</h2>
      <div className="ui-num over-rec"><CountUp to={rec.w} ms={1100} delay={250} />-{rec.l}</div>
      <p>{perfect ? `Every match won. Nobody could touch your XI.`
        : wonAll ? `${rec.w} wins, ${rec.l} ${rec.l === 1 ? 'defeat' : 'defeats'} and the trophy.`
        : `${rec.w} won, ${rec.l} lost${season.leaguePos ? `. You finished ${ordinal(season.leaguePos)} in the league` : ''}.`}</p>
      {(bat || bowl) && (
        <dl>
          {bat && <div><dt>Most runs</dt><dd><b>{bat.name}</b><span className="ui-num">{bat.runs}</span></dd></div>}
          {bowl && <div><dt>Most wickets</dt><dd><b>{bowl.name}</b><span className="ui-num">{bowl.wkts}</span></dd></div>}
        </dl>
      )}
      <button className="sx sx-btn" onClick={onNewSeason}>{wonAll ? 'Draft a new XI' : 'Try again with a new XI'}</button>
    </section>
  )
}
