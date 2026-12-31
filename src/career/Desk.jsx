// The career desk: entry doors, the player's money and market, and the manager's club.
// Every panel reads and writes the career save through `put`, so nothing here is decorative.
import { useMemo, useState } from 'react'
import './desk.css'
import { IPL } from './core.js'
import { teamStyle } from '../ui/teams.js'
import { SPEND, cr, wallet, spendOn, objectives, squadOf, xiOf, board, xiStrength } from './economy.js'
import { purse, fixtures, leagueTable, position, windowState, openWindow as mgrOpenWindow, sellPlayer, refuseBid, scoutLot, signLot, loanLot, swapLot, marketFor, academyIntake, endSeason, quickResult, SCOUT_COST, ACADEMY_COST } from './manager.js'
import { STEPS, windowOf, openWindow, interest, ask, toClub, decide, release, buyoutCost, yearsLeft, uncontracted, auction, AGENT_CUT } from './transfers.js'

const Badge = ({ team, lg }) => { const s = teamStyle(team), k = s; return <i className={`hb-badge ${lg ? 'lg' : ''}`} style={{ '--a': k.c1, '--b': k.c2 }}><b style={{ color: k.ink }}>{k.code}</b></i> }
const Bar = ({ pct, c = 'var(--lime)' }) => <i className="dk-bar"><b style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: c }} /></i>
const Meter = ({ label, right, pct, c }) => <div className="dk-meter"><div><span>{label}</span><b>{right}</b></div><Bar pct={pct} c={c} /></div>

// ── entry: two doors ─────────────────────────────────────────────────────
export function Doors({ onHome, onPlayer, onManager, saves, onLoad }) {
  return <div className="st dk-doors"><header className="pg-top"><button className="ui-link" onClick={onHome}>Home</button><h1>Career</h1></header>
      <p className="pg-say">Ten seasons. It saves itself as you go.</p>
      <main className="pg-cards">
        <button className="pg-card" style={{ '--c': '#2e6bff' }} onClick={onPlayer}><img src="/art/swing/hero-ready.webp" alt="" /><b>Player</b><span>Contracts, money, transfers and a call from your country.</span><em>Start</em></button>
        <button className="pg-card" style={{ '--c': '#ff6a1f' }} onClick={onManager}><img src="/art/cast/ricky.webp" alt="" /><b>Manager</b><span>Selection, tactics, the purse and the board.</span><em>Start</em></button>
      </main>
      {saves?.length > 0 && <section className="dk-saves"><h2>Saved careers</h2>
        <ul className="hb-slots">{saves.map(v => <li key={v.id}><button onClick={() => onLoad(v)}><span><b>{v.label || 'My career'}</b><small>{v.role === 'manager' ? `${v.m?.name || 'Manager'}, ${v.m?.club || 'club'} · season ${v.season + 1}` : `${v.p?.name}, season ${v.season + 1}`}</small></span></button></li>)}</ul></section>}
  </div>
}

// ── manager creation ─────────────────────────────────────────────────────
export function MakeManager({ onHome, onDone }) {
  const [name, setName] = useState(''), [club, setClub] = useState(IPL[7]), [phil, setPhil] = useState(['attack', 'youth', 'data']), [err, setErr] = useState(false)
  const PH = [['attack', 'Attack at the top'], ['youth', 'Trust youth'], ['data', 'Data-led'], ['heads', 'Old heads'], ['defence', 'Defence first']]
  const go = () => { if (!name.trim()) return setErr(true); onDone({ name: name.trim(), club, age: 38, philosophy: phil }) }
  return <div className="st cr-make dk-make"><header><button className="ui-link" onClick={onHome}>Back</button><h1>Your dugout</h1></header>
    <div className="cr-form" style={{ maxWidth: 520, margin: '0 auto', width: '100%' }}>
      <label>Your name<input value={name} maxLength={26} autoFocus placeholder="Kabir Rao" onChange={e => { setName(e.target.value); setErr(false) }} onKeyDown={e => e.key === 'Enter' && go()} /></label>
      {err && <p className="hb-err" role="alert">Give the board a name to shout.</p>}
      <h3>The club that hired you</h3>
      <div className="cr-teams">{IPL.map(t => <button key={t} className={club === t ? 'on' : ''} style={{ '--t': teamStyle(t).c1 }} onClick={() => setClub(t)}>{t}</button>)}</div>
      <h3>Philosophy, pick three</h3>
      <div className="cr-chips">{PH.map(([id, n]) => <button key={id} className={phil.includes(id) ? 'on' : ''} onClick={() => setPhil(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id])}>{n}</button>)}</div>
      <button className="sx sx-btn" style={{ marginTop: 18 }} onClick={go}>Take the job</button>
    </div>
  </div>
}

// ── the player's desk ────────────────────────────────────────────────────
const SECTIONS = [['money', 'Money'], ['spend', 'Spend'], ['agent', 'Agent'], ['train', 'Train'], ['market', 'Moves'], ['goals', 'Goals'], ['record', 'Record']]

export function Desk({ c, put, onHome, onBack, onSave, saved }) {
  const [s, setS] = useState('money'), [openBid, setOpenBid] = useState(null)
  const w = wallet(c), goals = objectives(c), sk = { all: 78 + c.season * 2 + (c.trainBonus || 0) }
  const tr = c.tr && c.tr.season === c.season && c.tr.step >= 2 && c.tr.step <= 7 ? c.tr : null, win = windowOf(c), step = tr?.step || 0
  const bids = tr?.bids || [], chosen = bids.find(b => b.id === tr?.chosen)
  const nextStep = (v, extra = {}) => put({ ...c, tr: { ...tr, ...v, ...extra } })
  return <div className="hb dk">
    <header className="hb-top"><button className="ui-link" onClick={onBack}>‹ Career</button><span>{c.label || 'My career'}</span><button className="ui-link" onClick={onSave}>{saved ? 'Saved' : 'Save'}</button></header>
    <main className="hb-page dk-page">
      <div className="dk-seg">{SECTIONS.map(([k, n]) => <button key={k} className={s === k ? 'on' : ''} onClick={() => setS(k)}>{n}</button>)}</div>

      {s === 'money' && <>
        <div className="dk-wallet"><span>Wallet</span><b>{cr(w.balance)}</b><small>of {cr(w.earned)} earned</small><Bar pct={w.earned ? w.balance / w.earned * 100 : 0} /></div>
        <h2>Contract</h2>
        <div className="dk-doc">
          <div className="row"><Badge team={c.p.team} /><div><b>{c.p.team}</b><small>{c.contract?.years || 3} seasons · signed season {(c.contract?.signed || 0) + 1}</small></div></div>
          <dl><div><dt>Season fee</dt><dd>{cr(c.contract?.fee || 0.4)}</dd></div><div><dt>Match fee</dt><dd>₹6 L a game</dd></div><div><dt>Win bonus</dt><dd>₹4 L a win</dd></div><div><dt>Retention</dt><dd>Club holds a right to match</dd></div></dl>
        </div>
        <h2>Where it came from</h2>
        <ul className="dk-list">
          <li><span>Season fee</span><b>{cr(w.seasonFee)}</b></li>
          <li><span>Match fees · {w.games} games</span><b>{cr(w.matchFees)}</b></li>
          <li><span>Win bonuses · {w.wins} wins</span><b>{cr(w.bonuses)}</b></li>
          <li><span>Endorsements</span><b>{cr(w.endorsement)}</b></li>
          <li><span>Goal bonuses · {w.goalsMet} met</span><b className={w.goalsMet ? 'lime' : ''}>{cr(w.goalBonus)}</b></li>
          {w.income > 0 && <li><span>Signing bonuses</span><b className="lime">{cr(w.income)}</b></li>}
          <li className="tot"><span>Spent, agent and buy-outs</span><b className="crim">−{cr(w.spent)}</b></li>
        </ul>
        <p className="dk-note">Match fees and bonuses are paid off the season log, so every game you have played already earned something.</p>
        <button className="sx sx-btn" onClick={() => setS('spend')}>Spend it</button>
      </>}

      {s === 'spend' && <>
        <div className="dk-wallet small"><span>Available</span><b>{cr(w.balance)}</b></div>
        <div className="dk-picks">{SPEND.map(it => {
          const done = it.once && (c.spends || []).includes(it.id), poor = it.cost > w.balance, off = it.locked || done || poor
          return <button key={it.id} className={`dk-pick ${off ? 'off' : ''}`} disabled={off} onClick={() => { const r = spendOn(c, it.id); if (r.career) put(r.career) }}>
            <div><b>{it.n}</b><span>{it.d}</span><div className="dk-chips">{Object.entries(it.fx).map(([k, v]) => <i key={k} className={`dk-chip ${k}`}>{k === 'bat' ? 'Batting' : k === 'fit' ? 'Fitness' : k[0].toUpperCase() + k.slice(1)} +{v}</i>)}{it.locked && <i className="dk-chip">Locked · season {it.locked}</i>}{done && <i className="dk-chip">Done</i>}</div></div>
            <em>{it.locked ? '—' : cr(it.cost)}</em>
          </button>
        })}</div>
        <p className="dk-note">Money buys three things here: a better cricketer, a steadier life, and a name that lasts.</p>
      </>}

      {s === 'agent' && <>
        <h2>Ricky Vance</h2>
        <p className="dk-note">Five per cent of every deal. He has three clubs on the phone and one of them is not shy.</p>
        <ul className="dk-list">{offers.map(o => <li key={o.id}><span>{o.club}</span><b>{cr(o.fee)} · {o.interest}</b></li>)}</ul>
        <h2>What he is working on</h2>
        <ul className="dk-list"><li><span>Bat sponsor</span><b>In talks</b></li><li><span>County summer</span><b>Waiting</b></li><li><span>Your contract</span><b className="lime">Ready</b></li></ul>
        <button className="sx sx-btn" onClick={() => setS('market')}>See the offers</button>
      </>}

      {s === 'train' && <>
        <h2>This week</h2>
        <p className="dk-note">Three sessions a week is the pace. Each week banked is a point on your overall next season, up to three a season.</p>
        <ul className="dk-list"><li><span>Weeks banked this season</span><b>{c.trainWeeks || 0} of 3</b></li><li><span>Overall now</span><b>{sk.all}</b></li></ul>
        <button className="sx sx-btn" disabled={(c.trainWeeks || 0) >= 3} onClick={() => put({ ...c, trainWeeks: (c.trainWeeks || 0) + 1, trainBonus: (c.trainBonus || 0) + 1 })}>{(c.trainWeeks || 0) >= 3 ? 'Season full' : 'Train this week'}</button>
        <h2>The plan</h2>
        <ul className="dk-list"><li><span>Power hitting</span><b>Batting +2 · Fitness −1</b></li><li><span>Strike rotation</span><b>Technique +1</b></li><li><span>Close catching</span><b>Fielding +1</b></li></ul>
      </>}

      {s === 'market' && <>
        <h2>The chain</h2>
        <ol className="dk-chain">{STEPS.map(([n, d], i) => <li key={n} className={step === i + 2 ? 'now' : step > i + 2 ? 'done' : ''}><b>{i + 1}. {n}</b><span>{d}</span></li>)}</ol>
        {!tr && <>
          <h2>Windows</h2>
          <ul className="dk-list"><li><span>Mid-season</span><b className={win.mid ? 'lime' : ''}>{win.mid ? 'Open' : win.played >= 2 ? 'Used' : 'After two matches'}</b></li>
            <li><span>Season end</span><b className={win.end ? 'lime' : ''}>{win.end ? 'Open' : 'After the last match'}</b></li>
            <li><span>Contract</span><b>{c.p.team} · {yearsLeft(c)} season{yearsLeft(c) === 1 ? '' : 's'} left</b></li></ul>
          <div className="dk-picks">
            {win.mid && <button className="dk-pick" onClick={() => { const r = openWindow(c, 'mid'); if (r.career) put(r.career) }}><div><b>Open the mid-season window</b><span>Clubs can talk to you until it shuts</span></div><em>Open</em></button>}
            {win.end && <button className="dk-pick" onClick={() => { const r = openWindow(c, 'end'); if (r.career) put(r.career) }}><div><b>Open the season-end window</b><span>The long one. Every club in the league is listening</span></div><em>Open</em></button>}
            {!win.mid && !win.end && !uncontracted(c) && <p className="dk-note">Both windows are shut this season. Play, and they open again.</p>}
          </div>
          {uncontracted(c) && <><h2>You are uncontracted</h2><p className="dk-note">Nobody holds your deal. The auction starts at base price and your old club can match the winning bid.</p>
            <div className="dk-picks">{auction(c).map(b => <div key={b.id} className="dk-offer"><div className="hd"><Badge team={b.club} /><div><b>{b.club}</b><span>{b.role} · {b.years} seasons</span></div><i className="dk-chip gold">{cr(b.fee)}</i></div>
              <div className="acts"><button className="sx sx-btn lime" onClick={() => { const r = decide({ ...c, tr: { season: c.season, window: 'auction', step: 6, bids: auction(c), chosen: b.id, windows: ['auction'], rounds: 0 } }, 'move'); if (r.career) put(r.career) }}>Sign at {cr(b.wage)}</button></div></div>)}</div></>}
          <h2>Buy your way out</h2>
          <p className="dk-note">Release: pay your own way out of the deal. The fee is what is left on your contract, and it comes out of your wallet, not the club's.</p>
          <button className="sx sx-btn quiet" disabled={yearsLeft(c) <= 0 || buyoutCost(c) > w.balance} onClick={() => { const r = release(c, w.balance); if (r.career) put(r.career) }}>{yearsLeft(c) <= 0 ? 'Nothing left to buy out' : `Buy out for ${cr(buyoutCost(c))}`}</button>
        </>}
        {tr && step === 2 && <>
          <h2>Clubs taking an interest</h2>
          <ul className="dk-list">{interest({ ...c, tr }).map(x => <li key={x.club}><span>{x.club}<small className="dk-sub">{x.why}</small></span><b>{x.heat}</b></li>)}</ul>
          <button className="sx sx-btn" onClick={() => nextStep({ step: 3 })}>Let the bids land</button>
        </>}
        {tr && step === 3 && <>
          <h2>The bids</h2>
          <div className="dk-picks">{bids.map(b => <div key={b.id} className={`dk-offer ${b.state === 'walked' ? 'off' : ''}`}>
            <div className="hd"><Badge team={b.club} /><div><b>{b.club}</b><span>{b.role} · {b.why}</span></div><i className={`dk-chip ${b.heat === 'Hot' ? 'gold' : ''}`}>{b.state === 'walked' ? 'Walked' : b.heat}</i></div>
            <dl><div><dt>Fee</dt><dd>{cr(b.fee)}</dd></div><div><dt>Wage</dt><dd>{cr(b.wage)}</dd></div><div><dt>Years</dt><dd>{b.years}</dd></div><div><dt>Patience</dt><dd>{b.patience}</dd></div></dl>
            {b.state === 'live' && <div className="acts"><button className="sx sx-btn quiet" onClick={() => { setOpenBid(b.id); nextStep({ step: 4, chosen: b.id }) }}>Negotiate</button>
              <button className="sx sx-btn lime" onClick={() => { const r = toClub(c, b.id); if (r.career) put(r.career) }}>Take it to my club</button></div>}
          </div>)}</div>
        </>}
        {tr && step === 4 && chosen && <>
          <h2>{chosen.club}</h2>
          <ul className="dk-list"><li><span>Fee</span><b>{cr(chosen.fee)}</b></li><li><span>Wage</span><b>{cr(chosen.wage)}</b></li><li><span>Years</span><b>{chosen.years}</b></li><li><span>Role</span><b>{chosen.role}</b></li><li><span>Patience</span><b>{chosen.patience}</b></li></ul>
          <div className="dk-picks">{[['money', 'Ask for more money'], ['years', 'Ask for another year'], ['role', 'Ask for a bigger role']].map(([k, n]) => <button key={k} className="dk-pick" disabled={chosen.patience <= 0} onClick={() => { const r = ask(c, chosen.id, k); if (r.career) put(r.career) }}><div><b>{n}</b><span>One round. A club can sour, and one can walk</span></div><em>Ask</em></button>)}</div>
          <button className="sx sx-btn lime" onClick={() => { const r = toClub(c, chosen.id); if (r.career) put(r.career) }}>Take it to my club</button>
          <p className="dk-note">{tr.log?.slice(-1)[0] || 'Say what you want. They have two rounds of patience.'}</p>
        </>}
        {tr && step === 6 && <>
          <h2>{c.p.team}</h2>
          <p className="dk-note">{tr.log?.slice(-1)[0] || 'Your club have answered.'}</p>
          <ul className="dk-list"><li><span>The bid</span><b>{cr(chosen?.fee)} from {chosen?.club}</b></li><li><span>The answer</span><b className={tr.answer?.kind === 'retained' ? 'lime' : ''}>{tr.answer?.kind === 'retained' ? `Retention: they match at ${cr(tr.answer.wage)}` : 'The fee is accepted'}</b></li><li><span>Agent</span><b>{Math.round(AGENT_CUT * 100)}% of the deal</b></li></ul>
          <div className="dk-picks">
            <button className="dk-pick" onClick={() => { const r = decide(c, 'stay'); if (r.career) put(r.career) }}><div><b>Stay and extend</b><span>{tr.answer?.kind === 'retained' ? `Sign the matched terms: ${cr(tr.answer.wage)} a season` : `Extend at ${cr((c.contract?.fee || 0.4) * 1.1)}`}</span></div><em>Stay</em></button>
            <button className="dk-pick" onClick={() => { const r = decide(c, 'move'); if (r.career) put(r.career) }}><div><b>Move to {chosen?.club}</b><span>{cr(chosen?.wage)} a season, {chosen?.years} years. Signing bonus {cr((chosen?.fee || 0) * 0.1)}</span></div><em>Go</em></button>
          </div>
        </>}
        {tr && step === 7 && <>
          <h2>It follows you</h2>
          <p className="dk-note">{tr.result}</p>
          <ul className="dk-list"><li><span>Club</span><b>{c.p.team}</b></li><li><span>Contract</span><b>{cr(c.contract?.fee)} · {c.contract?.years} seasons</b></li><li><span>Target</span><b>{c.target ? `Top four, ${c.target.club}` : 'Top four'}</b></li></ul>
          <button className="sx sx-btn quiet" onClick={() => put({ ...c, tr: { ...tr, step: 0, bids: [], chosen: null, answer: null } })}>Close the window</button>
        </>}
      </>}

      {s === 'goals' && <>
        <h2>Three masters</h2>
        <div className="dk-goals">{goals.map(g => <div key={g.id}><div className="hd"><b>{g.n}</b><i>{g.now}</i></div><Bar pct={g.pct} c={g.id === 'top4' ? 'var(--saffron)' : g.id === 'runs' ? 'var(--sky)' : 'var(--lime)'} /><small>{g.who}</small></div>)}</div>
        <h2>What it pays</h2>
        <ul className="dk-list"><li><span>Each objective met</span><b className="lime">₹25 L, paid</b></li><li><span>Paid so far this career</span><b>{cr(goals.filter(g => g.pct >= 100).length * 0.25)}</b></li><li><span>Retention</span><b>They match any bid</b></li><li><span>India</span><b>The selectors are watching</b></li></ul>
        <p className="dk-note">A met objective pays into the wallet the moment it is met. It shows on the Money page as Goal bonuses.</p>
      </>}

      {s === 'record' && <>
        <h2>Season by season</h2>
        <ul className="dk-list">{[...Array(c.season + 1)].map((_, i) => { const L2 = (c.log || []).filter(l => l.s === i), runs = L2.reduce((a, l) => a + (l.h?.runs || 0), 0), wk = L2.reduce((a, l) => a + (l.h?.wkts || 0), 0); return <li key={i}><span>Season {i + 1}</span><b>{L2.length} matches · {runs} runs{wk ? ` · ${wk} wkts` : ''}</b></li> })}</ul>
        <h2>Trophies</h2>
        <p className="dk-note">{c.cups?.length ? c.cups.join(', ') : 'None yet.'}</p>
      </>}
    </main>
  </div>
}

// ── the manager's desk ───────────────────────────────────────────────────
export function ManagerDesk({ c, put, onHome, onSave, saved, onPlay }) {
  const [tab, setTab] = useState('home'), [swapFor, setSwapFor] = useState(null)
  const m = c.m || {}, sq = squadOf(c), xi = xiOf(c), p = purse(c), b = board(c), lots = marketFor(c), F = fixtures(c), T = leagueTable(c), pos = position(c), win = windowState(c)
  const rating = xiStrength(xi), tac = { approach: 60, newBall: 45, field: 55, ...(m.tactics || {}) }
  const set = v => put({ ...c, m: { ...m, ...v } })
  const toggle = id => { const has = xi.some(x => x.id === id); if (has) set({ xi: xi.filter(x => x.id !== id).map(x => x.id) }); else if (xi.length < 11) set({ xi: [...xi, sq.find(x => x.id === id)].map(x => x.id) }) }
  const next = F.find(f => !f.result), played = F.filter(f => f.result).length, done = !next
  const results = (c.m.results || []).filter(x => x.s === c.season).slice(-5).reverse()
  const play = i => { const r = quickResult(c, i); if (r.career) put(r.career) }
  return <div className="hb dk">
    <header className="hb-top"><button className="ui-link" onClick={onHome}>Main menu</button><span>{m.club}</span><button className="ui-link" onClick={onSave}>{saved ? 'Saved' : 'Save'}</button></header>
    <nav className="hb-nav">{[['home', 'Home'], ['cal', 'Season'], ['squad', 'Squad'], ['tactics', 'Tactics'], ['market', 'Market'], ['window', 'Transfers'], ['club', 'Club']].map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}</nav>
    <main className="hb-page dk-page">
      {tab === 'home' && <>
        <h1>{m.name}</h1>
        <p className="dk-note">Season {c.season + 1} · {m.club} · {played} of {F.length} matches played · {pos}{['st', 'nd', 'rd'][pos - 1] || 'th'} in the league</p>
        {next ? <div className="dk-hero">
          <span className="tag">{next.cup ? 'CUP' : `LEAGUE · ROUND ${next.round}`}</span>
          <div className="fx"><Badge team={m.club} lg /><b>v</b><Badge team={next.opp} lg /></div>
          <p>{m.club} against {next.opp}. Your XI is rated {rating}. They are rated {Math.round(72 + next.round * 1.5)}.</p>
          <div className="acts"><button className="sx sx-btn" onClick={() => onPlay(next.i)}>Play the match</button><button className="sx sx-btn quiet" onClick={() => play(next.i)}>Quick result</button></div>
        </div> : <div className="dk-hero"><span className="tag">SEASON OVER</span><p>Every fixture is played. The board wants the numbers.</p><div className="acts"><button className="sx sx-btn" onClick={() => { const r = endSeason(c); if (r.career) put(r.career) }}>End the season</button></div></div>}
        <h2>Board</h2>
        <Meter label={`Confidence · ${b.verdict}`} right={`${b.conf}%`} pct={b.conf} c={b.conf > 55 ? 'var(--lime)' : b.conf > 35 ? 'var(--gold)' : 'var(--crimson)'} />
        <ul className="dk-list"><li><span>Objective</span><b>Finish in the top four</b></li><li><span>You are</span><b>{pos} of 10</b></li>{m.lastFinish && <li><span>Last season</span><b>{m.lastFinish.pos}th · {m.lastFinish.band}</b></li>}</ul>
        <h2>Purse</h2>
        <Meter label={`${cr(p.room)} left of ${cr(p.total)}`} right={`${p.slots || purseSlots(c)} slots`} pct={p.total ? p.room / p.total * 100 : 0} c="var(--saffron)" />
        <h2>Recent</h2>
        <ul className="dk-list">{results.length ? results.map((l, i) => <li key={i}><span>{l.won ? 'Beat' : l.how === 'forfeit' ? 'Forfeited to' : 'Lost to'} {l.opp}{l.cup ? ' · cup' : ''}</span><b className={l.won ? 'lime' : 'crim'}>{l.won ? `W · ${cr(l.prize || 0)}` : 'L'}</b></li>) : <li><span>No matches yet</span><b>—</b></li>}</ul>
      </>}

      {tab === 'cal' && <>
        <h1>Season {c.season + 1}</h1>
        <p className="dk-note">Fourteen league rounds and a cup. Every fixture is yours: play it in 3D with your XI and your tactics, or take the quick result and let the XI decide it. The other clubs play their own rounds either way.</p>
        <ol className="dk-cal">{F.map(f => <li key={f.i} className={`${f.result ? f.result.won ? 'won' : 'lost' : f.i === next?.i ? 'now' : ''} ${f.cup ? 'cup' : ''}`}>
          <b>{f.cup ? 'Cup' : `R${f.round}`}</b>
          <span>{f.opp}<small>{f.result ? (f.result.won ? `Won${f.result.prize ? ` · ${cr(f.result.prize)}` : ''}` : f.result.how === 'forfeit' ? 'Forfeited' : 'Lost') : f.i === next?.i ? 'Next' : 'To play'}</small></span>
          {!f.result && <i className="acts"><button className="ui-link" onClick={() => onPlay(f.i)}>Play</button><button className="ui-link" onClick={() => play(f.i)}>Quick</button></i>}
          {f.result && <em className={f.result.won ? 'lime' : 'crim'}>{f.result.won ? 'W' : 'L'}</em>}
        </li>)}</ol>
        <h2>Table</h2>
        <ul className="dk-list">{T.map((r, i) => <li key={r.t} className={r.t === m.club ? 'tot' : ''}><span>{i + 1}. {r.t}</span><b>{r.pts} pts · {r.w}-{r.l}</b></li>)}</ul>
      </>}

      {tab === 'squad' && <>
        <h2>First XI <small>{xi.length} of 11 · rated {rating}</small></h2>
        <ul className="dk-squad">{sq.map(x => { const on = xi.some(y => y.id === x.id); return <li key={x.id}><button className={on ? 'on' : ''} onClick={() => toggle(x.id)}>
          <b className="ovr">{x.ovr}</b><span className="nm">{x.name}<small>{x.role}{x.overseas ? ' · overseas' : ''} · {cr(x.fee)}</small></span><i className="form">{x.form}</i>
        </button></li> })}</ul>
        <p className="dk-note">Tap a name to put him in or take him out. Eleven on the sheet, four overseas at most on match day.</p>
        {(c.m.wants || []).length > 0 && <><h2>Wants to leave</h2><ul className="dk-list">{(c.m.wants || []).map(id => { const q = [...sq, ...(m.signings || [])].find(x => x.id === id); return <li key={id}><span>{q?.name || 'A signing'} has not played</span><b className="crim">Unhappy</b></li> })}</ul><p className="dk-note">A signing who sits for three rounds stops scoring and starts asking. Play him, sell him, or lose him for nothing.</p></>}
      </>}

      {tab === 'tactics' && <>
        <h2>Approach</h2>
        {[['approach', 'Anchor', 'Attack'], ['newBall', 'Spin first', 'Pace first'], ['field', 'Hold the field', 'Attack the field']].map(([k, a, z]) => <label key={k} className="dk-slide"><span>{a}</span><input type="range" min="0" max="100" value={tac[k]} onChange={e => set({ tactics: { ...tac, [k]: +e.target.value } })} /><span>{z}</span></label>)}
        <h2>Presets</h2>
        <div className="dk-seg">{['Attack', 'Control', 'Spin choke', 'Chase'].map(n => <button key={n} onClick={() => set({ tactics: { approach: n === 'Attack' ? 80 : n === 'Chase' ? 65 : 45, newBall: n === 'Spin choke' ? 20 : 60, field: n === 'Attack' ? 80 : 45 } })}>{n}</button>)}</div>
        <p className="dk-note">Your XI carries these into every match you play, and into every quick result.</p>
      </>}

      {tab === 'market' && <>
        <Meter label={`Purse · ${cr(p.room)} left`} right={`${p.scoutsOut} scouts`} pct={p.total ? p.room / p.total * 100 : 0} c="var(--saffron)" />
        <p className="dk-note">Eight lots a season. A lot is a name only once a scout has watched him: scouting costs {cr(SCOUT_COST)} a scout and you have {p.scoutsOut}. A loan costs no fee, only the wage.</p>
        <div className="dk-picks">{lots.map(l => <div key={l.id} className="dk-offer">
          <div className="hd"><b className="ovr">{l.known ? l.ovr : '?'}</b><div><b>{l.name}</b><span>{l.known ? `${l.role} · ${l.age} · ${l.club}` : `A report is ${cr(SCOUT_COST)} of the purse`}</span></div><i className="dk-chip">{l.known ? cr(l.fee) : 'Scout'}</i></div>
          <div className="acts">
            {!l.known && <button className="sx sx-btn quiet" disabled={p.scoutsOut <= 0} onClick={() => { const r = scoutLot(c, l.id); if (r.career) put(r.career) }}>Scout him</button>}
            {l.known && <button className="sx sx-btn lime" disabled={l.fee > p.room} onClick={() => { const r = signLot(c, l); if (r.career) put(r.career) }}>{l.fee > p.room ? 'Out of range' : `Sign for ${cr(l.fee)}`}</button>}
            {l.known && <button className="sx sx-btn quiet" onClick={() => { const r = loanLot(c, l); if (r.career) put(r.career) }}>Loan</button>}
            {l.known && <button className="sx sx-btn quiet" onClick={() => setSwapFor(swapFor === l.id ? null : l.id)}>Swap</button>}
          </div>
          {swapFor === l.id && <div className="dk-picks" style={{ marginTop: 8 }}>{sq.slice(-4).map(x => <button key={x.id} className="dk-pick" onClick={() => { const r = swapLot(c, x.id, l); if (r.career) { put(r.career); setSwapFor(null) } }}><div><b>{x.name}</b><span>{x.ovr} · {cr(x.fee)}</span></div><em>Swap</em></button>)}</div>}
        </div>)}</div>
        <h2>Signed this season</h2>
        <ul className="dk-list">{(m.signings || []).length ? m.signings.map(s => <li key={s.id}><span>{s.name}{s.swapFor ? ` · for ${s.swapFor}` : ''}</span><b>{s.youth ? 'Academy' : cr(s.fee)}</b></li>) : <li><span>Nobody yet</span><b>—</b></li>}</ul>
      </>}

      {tab === 'window' && <>
        <h2>Two windows</h2>
        <p className="dk-note">Mid-season, and the long one at the season end. Each one stays open for two rounds: miss the deadline and it shuts.</p>
        <ul className="dk-list"><li><span>Mid-season</span><b className={win.mid ? 'lime' : ''}>{win.mid ? 'Open now' : win.used.includes('mid') ? 'Used' : 'After seven rounds'}</b></li>
          <li><span>Season end</span><b className={win.end ? 'lime' : ''}>{win.end ? 'Open now' : win.used.includes('end') ? 'Used' : 'After fourteen rounds'}</b></li>
          <li><span>Clubs bidding for yours</span><b>{win.window ? win.window.bids.length : 0}</b></li></ul>
        {!win.window && (win.mid || win.end) && <button className="sx sx-btn" onClick={() => { const r = mgrOpenWindow(c, win.mid ? 'mid' : 'end'); if (r.career) put(r.career) }}>Open the window</button>}
        {win.window && <><h2>Bids for your players</h2>
          <div className="dk-picks">{win.window.bids.map(bd => <div key={bd.id} className={`dk-offer ${win.window.sold.includes(bd.id) || win.window.refused.includes(bd.id) ? 'off' : ''}`}>
            <div className="hd"><Badge team={bd.from} /><div><b>{bd.name}</b><span>{bd.from} · rated {bd.ovr}</span></div><i className="dk-chip gold">{cr(bd.fee)}</i></div>
            {!(win.window.sold.includes(bd.id) || win.window.refused.includes(bd.id)) && <div className="acts">
              <button className="sx sx-btn lime" onClick={() => { const r = sellPlayer(c, bd.id); if (r.career) put(r.career) }}>Sell for {cr(bd.fee)}</button>
              <button className="sx sx-btn quiet" onClick={() => { const r = refuseBid(c, bd.id); if (r.career) put(r.career) }}>Say no</button>
            </div>}
          </div>)}</div>
          <p className="dk-note">A sale puts the whole fee in the purse. A refusal keeps the player and nothing else changes.</p></>}
        <h2>Loans and swaps</h2>
        <p className="dk-note">A loan covers an injury or a thin bench without spending room. A swap sends one of yours the other way and costs nothing.</p>
        <button className="sx sx-btn quiet" onClick={() => setTab('market')}>Go to the market</button>
      </>}

      {tab === 'club' && <>
        <h2>Into the purse</h2>
        <ul className="dk-list"><li><span>Board budget</span><b className="lime">{cr(p.budget)}</b></li><li><span>Prize money, per win</span><b className="lime">{cr(p.prize)}</b></li><li><span>Player sales</span><b className="lime">{cr(p.sales)}</b></li><li className="tot"><span>Total</span><b>{cr(p.total)}</b></li></ul>
        <h2>Out of the purse</h2>
        <ul className="dk-list"><li><span>Squad wages</span><b className="crim">−{cr(p.wages)}</b></li><li><span>Signing fees</span><b className="crim">−{cr(p.signings)}</b></li><li><span>Academy, level {p.academyLevel}</span><b className="crim">−{cr(p.academy)}</b></li><li><span>Scouts, {p.scoutsOut} out</span><b className="crim">−{cr(p.scouts)}</b></li><li><span>Renewals and loans</span><b className="crim">−{cr(p.renewals)}</b></li><li><span>Terminations</span><b className="crim">−{cr(p.termination)}</b></li><li className="tot"><span>Left</span><b>{cr(p.room)}</b></li></ul>
        <h2>Academy and scouts</h2>
        <ul className="dk-list"><li><span>Academy level</span><b>{p.academyLevel} of 5 · {cr(ACADEMY_COST)} a level</b></li><li><span>Scouts</span><b>{p.scoutsOut} of 4 · {cr(SCOUT_COST)} each</b></li></ul>
        <div className="dk-picks">
          <button className="dk-pick" disabled={p.academyLevel >= 5 || ACADEMY_COST > p.room} onClick={() => set({ academy: p.academyLevel + 1 })}><div><b>Raise the academy a level</b><span>A better player comes through each season</span></div><em>{cr(ACADEMY_COST)}</em></button>
          <button className="dk-pick" disabled={p.scoutsOut >= 4 || SCOUT_COST > p.room} onClick={() => set({ scouts: p.scoutsOut + 1 })}><div><b>Send out another scout</b><span>One more name in the market</span></div><em>{cr(SCOUT_COST)}</em></button>
          <button className="dk-pick" disabled={p.room < 0.5} onClick={() => { const r = academyIntake(c); if (r.career) put(r.career) }}><div><b>Take this season's academy intake</b><span>One of your own joins the squad</span></div><em>Free</em></button>
        </div>
        <h2>Board</h2>
        <Meter label={`Confidence · ${b.verdict}`} right={`${b.conf}%`} pct={b.conf} c={b.conf > 55 ? 'var(--lime)' : b.conf > 35 ? 'var(--gold)' : 'var(--crimson)'} />
        <ul className="dk-list"><li><span>Record</span><b>{b.wins} won, {b.losses} lost</b></li><li><span>Next season's budget</span><b>{m.lastFinish ? `${cr(m.budget)} after ${m.lastFinish.pos}th` : 'Set by where you finish'}</b></li></ul>
        {done && <button className="sx sx-btn" onClick={() => { const r = endSeason(c); if (r.career) put(r.career) }}>End the season</button>}
        <h2>You</h2>
        <ul className="dk-list"><li><span>Name</span><b>{m.name}</b></li><li><span>Age</span><b>{m.age}</b></li><li><span>Club</span><b>{m.club}</b></li><li><span>Philosophy</span><b>{(m.philosophy || []).join(', ') || '—'}</b></li></ul>
        <p className="dk-note">The board forgives a bad season before it forgives a bad wage bill.</p>
      </>}
    </main>
  </div>
}
const purseSlots = c => 25 - squadOf(c).length - (c.m?.signings || []).length
