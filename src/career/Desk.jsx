// The career desk: entry doors, the player's money and market, and the manager's club.
// Every panel reads and writes the career save through `put`, so nothing here is decorative.
import { useMemo, useState } from 'react'
import './desk.css'
import { IPL } from './core.js'
import { teamStyle } from '../ui/teams.js'
import { SPEND, cr, wallet, spendOn, objectives, squadOf, xiOf, setXI, purseOf, market, bid, board, simRound, xiStrength, winChance } from './economy.js'
import { STEPS, windowOf, openWindow, interest, ask, toClub, decide, release, buyoutCost, yearsLeft, uncontracted, auction, AGENT_CUT } from './transfers.js'

const Badge = ({ team, lg }) => { const s = teamStyle(team), k = s; return <i className={`hb-badge ${lg ? 'lg' : ''}`} style={{ '--a': k.c1, '--b': k.c2 }}><b style={{ color: k.ink }}>{k.code}</b></i> }
const Bar = ({ pct, c = 'var(--lime)' }) => <i className="dk-bar"><b style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: c }} /></i>
const Meter = ({ label, right, pct, c }) => <div className="dk-meter"><div><span>{label}</span><b>{right}</b></div><Bar pct={pct} c={c} /></div>

// ── entry: two doors ─────────────────────────────────────────────────────
export function Doors({ onHome, onPlayer, onManager, saves, onLoad }) {
  return <div className="st hb-start dk-doors"><header><button className="ui-link" onClick={onHome}>Main menu</button></header>
    <div>
      <h1>Career</h1>
      <p>Two roads. Ten seasons. It saves itself as you go.</p>
      <button className="dk-door player" onClick={onPlayer}>
        <span className="tag">PLAYER</span><b>Player career</b>
        <span className="sub">Contract, money, transfers, the India call</span><em>›</em>
      </button>
      <button className="dk-door manager" onClick={onManager}>
        <span className="tag">MANAGER</span><b>Manager career</b>
        <span className="sub">Selection, tactics, the auction, the board</span><em>›</em>
      </button>
      {saves?.length > 0 && <><h2>Saved careers</h2>
        <ul className="hb-slots">{saves.map(v => <li key={v.id}><button onClick={() => onLoad(v)}><span><b>{v.label || 'My career'}</b><small>{v.role === 'manager' ? `${v.m?.name || 'Manager'}, ${v.m?.club || 'club'} · season ${v.season + 1}` : `${v.p?.name}, season ${v.season + 1}`}</small></span></button></li>)}</ul></>}
    </div>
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
  const tr = c.tr && c.tr.season === c.season ? c.tr : null, win = windowOf(c), step = tr?.step || 0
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
export function ManagerDesk({ c, put, onHome, onSave, saved, onPlay, onQuit }) {
  const [tab, setTab] = useState('home'), m = c.m || {}, sq = squadOf(c), xi = xiOf(c), p = purseOf(c), b = board(c), lots = market(c)
  const opp = useMemo(() => { const others = IPL.filter(t => t !== m.club); return others[(m.round || 0) % others.length] }, [m.club, m.round])
  const rating = xiStrength(xi), T = { approach: 60, newBall: 45, field: 55, ...(m.tactics || {}) }
  const set = v => put({ ...c, m: { ...m, ...v } })
  const toggle = id => { const has = xi.some(x => x.id === id); if (has) set({ xi: xi.filter(x => x.id !== id).map(x => x.id) }); else if (xi.length < 11) set({ xi: [...xi, sq.find(x => x.id === id)].map(x => x.id) }) }
  const results = (c.log || []).slice(-5).reverse()
  return <div className="hb dk">
    <header className="hb-top"><button className="ui-link" onClick={onHome}>Main menu</button><span>{m.club}</span><button className="ui-link" onClick={onSave}>{saved ? 'Saved' : 'Save'}</button></header>
    <nav className="hb-nav">{[['home', 'Home'], ['squad', 'Squad'], ['tactics', 'Tactics'], ['market', 'Market'], ['club', 'Club']].map(([k, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{n}</button>)}</nav>
    <main className="hb-page dk-page">
      {tab === 'home' && <>
        <h1>{m.name}</h1>
        <p className="dk-note">Season {c.season + 1} · {m.club} · round {(m.round || 0) + 1}</p>
        <div className="dk-hero">
          <span className="tag">NEXT · LEAGUE</span>
          <div className="fx"><Badge team={m.club} lg /><b>v</b><Badge team={opp} lg /></div>
          <p>{m.club} against {opp}. Your XI is rated {rating}. They are rated {Math.round(72 + (m.round || 0) * 2)}.</p>
          <div className="acts"><button className="sx sx-btn" onClick={() => onPlay(opp)}>Play the match</button><button className="sx sx-btn quiet" onClick={() => put(simRound(c, opp, Math.random() < winChance(xi, 72 + (m.round || 0) * 2)))}>Quick result</button></div>
        </div>
        <h2>Board</h2>
        <Meter label={`Confidence · ${b.verdict}`} right={`${b.conf}%`} pct={b.conf} c={b.conf > 55 ? 'var(--lime)' : b.conf > 35 ? 'var(--gold)' : 'var(--crimson)'} />
        <ul className="dk-list"><li><span>Objective</span><b>Finish in the top four</b></li><li><span>Second objective</span><b>Reach the playoffs</b></li></ul>
        <h2>Purse</h2>
        <Meter label={`${cr(p.room)} of ₹92 cr left`} right={`${p.slots} slots`} pct={p.room / 92 * 100} c="var(--saffron)" />
        <h2>Recent</h2>
        <ul className="dk-list">{results.length ? results.map((l, i) => <li key={i}><span>{l.won ? 'Beat' : 'Lost to'} {l.opp}</span><b className={l.won ? 'lime' : 'crim'}>{l.won ? 'W' : 'L'}</b></li>) : <li><span>No matches yet</span><b>—</b></li>}</ul>
      </>}

      {tab === 'squad' && <>
        <h2>First XI <small>{xi.length} of 11 · rated {rating}</small></h2>
        <ul className="dk-squad">{sq.map(x => { const on = xi.some(y => y.id === x.id); return <li key={x.id}><button className={on ? 'on' : ''} onClick={() => toggle(x.id)}>
          <b className="ovr">{x.ovr}</b><span className="nm">{x.name}<small>{x.role}{x.overseas ? ' · overseas' : ''} · {cr(x.fee)}</small></span><i className="form">{x.form}</i>
        </button></li> })}</ul>
        <p className="dk-note">Tap a name to put him in or take him out. Eleven on the sheet, four overseas at most on match day.</p>
      </>}

      {tab === 'tactics' && <>
        <h2>Approach</h2>
        {[['approach', 'Anchor', 'Attack'], ['newBall', 'Spin first', 'Pace first'], ['field', 'Hold the field', 'Attack the field']].map(([k, a, z]) => <label key={k} className="dk-slide"><span>{a}</span><input type="range" min="0" max="100" value={T[k]} onChange={e => set({ tactics: { ...T, [k]: +e.target.value } })} /><span>{z}</span></label>)}
        <h2>Presets</h2>
        <div className="dk-seg">{['Attack', 'Control', 'Spin choke', 'Chase'].map(n => <button key={n} onClick={() => set({ tactics: { approach: n === 'Attack' ? 80 : n === 'Chase' ? 65 : 45, newBall: n === 'Spin choke' ? 20 : 60, field: n === 'Attack' ? 80 : 45 } })}>{n}</button>)}</div>
        <p className="dk-note">Your read: they score most of their runs in the first six. Take pace off early and the innings stalls.</p>
      </>}

      {tab === 'market' && <>
        <Meter label={`Purse · ${cr(p.room)} left`} right={`${p.slots} slots`} pct={p.room / 92 * 100} c="var(--saffron)" />
        <div className="dk-picks">{lots.map(l => <div key={l.id} className="dk-offer">
          <div className="hd"><b className="ovr">{l.ovr}</b><div><b>{l.name}</b><span>{l.role} · {l.age} · {l.club}</span></div><i className="dk-chip">{cr(l.fee)}</i></div>
          <div className="acts"><button className="sx sx-btn quiet" disabled={l.fee > p.room} onClick={() => { const r = bid(c, l); if (r.career) put(r.career) }}>{l.fee > p.room ? 'Out of range' : `Sign for ${cr(l.fee)}`}</button></div>
        </div>)}</div>
        <h2>Signed this season</h2>
        <ul className="dk-list">{(m.signings || []).length ? m.signings.map(s => <li key={s.id}><span>{s.name}</span><b>{cr(s.fee)}</b></li>) : <li><span>Nobody yet</span><b>—</b></li>}</ul>
      </>}

      {tab === 'club' && <>
        <h2>Finances</h2>
        <Meter label="The purse" right={`${cr(p.room)} left`} pct={p.room / 92 * 100} c="var(--saffron)" />
        <ul className="dk-list"><li><span>Total</span><b>₹92 cr</b></li><li><span>Committed to the squad</span><b>{cr(p.committed)}</b></li><li><span>Spent this season</span><b>{cr(p.spent)}</b></li><li><span>Slots open</span><b>{p.slots}</b></li></ul>
        <h2>Board</h2>
        <Meter label={`Confidence · ${b.verdict}`} right={`${b.conf}%`} pct={b.conf} c={b.conf > 55 ? 'var(--lime)' : b.conf > 35 ? 'var(--gold)' : 'var(--crimson)'} />
        <ul className="dk-list"><li><span>Record</span><b>{b.wins} won, {b.losses} lost</b></li><li><span>Objective</span><b>Top four</b></li></ul>
        <h2>You</h2>
        <ul className="dk-list"><li><span>Name</span><b>{m.name}</b></li><li><span>Age</span><b>{m.age}</b></li><li><span>Club</span><b>{m.club}</b></li><li><span>Philosophy</span><b>{(m.philosophy || []).join(', ') || '—'}</b></li></ul>
        <h2>Scouting and academy</h2>
        <ul className="dk-list"><li><span>Scouts out</span><b>3 of 4</b></li><li><span>Academy</span><b>Level 3 of 5</b></li><li><span>Next intake</span><b>Eight months</b></li></ul>
        <p className="dk-note">The board forgives a bad season before it forgives a bad wage bill.</p>
      </>}
    </main>
  </div>
}
