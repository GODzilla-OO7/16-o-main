// Plays one story from tales/. The story is a graph of scenes, decisions and matches, and where
// you are is one node in it. Between the chapters comes the cricket: a whole season each time
// (season.js). What you decide and what you win stands. There is no going back, only on.
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react'
import './story.css'
import '../career/career.css'
import '../career/hub.css'
import { CAST } from '../career/script.js'
import { Cine, Choice, Tools } from '../career/scene.jsx'
import { squad, rivals, mine, foe, kitFor, clamp, ok, say, live } from '../career/core.js'
import { Bars } from '../career/Hub.jsx'
import { FixFace, warmFaces } from '../career/Face.jsx'
import { apply, storyFor } from './moment.jsx'
import { mission, PERKS } from './data.js'
import { SEASONS, route, closeSeason, fixture, played, earned, teamFor, MOMENTS } from './season.js'
import { loadSave, writeSave, when, where } from './saves.js'
import Season, { Review } from './Season.jsx'
import { audio } from '../match3d/audio.js'
const Match3D = lazy(() => import('../match3d/Match3D.jsx'))
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window */ } return v }
export const taleFound = id => get('tale_found', {})[id] || []
export const taleStart = (T, p) => writeSave({ id: `tale_${T.id}_${Date.now().toString(36)}`, tale: T.id, p, node: T.first, top: T.first, lv: T.nodes[T.first].lv, part: 's', season: 0, played: false, beat: T.first, heart: 50, fame: 30, honour: 50, hard: 0, flags: p.sex === 'w' ? ['w'] : [], perks: [], sk: {}, pts: 0, cups: [], log: [], past: [], seen: [], picks: [], path: [T.first], w: 0, l: 0, salt: Math.floor(Math.random() * 3) }).v
/** A game saved before there were seasons: work out which one it had reached. */
const settle = (T, r) => { if (!r?.moved) return r; const L = r.path.filter(x => T.nodes[x]?.lv != null), { moved, ...q } = r; const node = T.nodes[r.node] ? r.node : L[L.length - 1] || T.first; return { ...q, node, lv: T.nodes[L[L.length - 1] || T.first].lv, top: L[L.length - 1] || T.first, season: Math.min(SEASONS - 2, new Set(L.map(x => T.nodes[x].lv)).size - 1) } } // eslint-disable-line no-unused-vars
const next = (to, v) => typeof to === 'string' ? to : to?.find(([c]) => ok(c, v))?.[1]
export default function Tale({ tale: T, run, onHome, onBack }) {
  const N = T.nodes, [r, setR] = useState(() => settle(T, loadSave(run))), [step, setStep] = useState('hub'), [out, setOut] = useState(null), [k, setK] = useState(0), [full, setFull] = useState(false), midC = useRef(null)
  Object.assign(CAST, T.cast)   // the people in this story, for the words and the faces
  const n = N[r.node], K = r.part === 'c' ? r.camp : null, c = { ...r, talk: T.talk, stats: T.stats, beat: K ? `${r.node}:${K.stage}${K.i}` : r.node }
  const cur = useRef(r), save = v => { const w = writeSave({ ...cur.current, ...v }); cur.current = w.v; setFull(!w.ok); setR(w.v); return w.v }   // always on top of the newest state: a picture can finish loading late
  useEffect(() => { warmFaces(Object.keys(T.cast)); return () => audio.scene(null) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step === 'hub') audio.scene('warm') }, [step])
  useEffect(() => { scrollTo(0, 0) }, [step, k])
  useEffect(() => { if (n.end && r.part === 'x' && !r.over) { const F = get('tale_found', {}); put('tale_found', { ...F, [T.id]: [...new Set([...(F[T.id] || []), r.node])] }); save({ over: say(n.end[0], c) }) } }, [r.node, r.part]) // eslint-disable-line react-hooks/exhaustive-deps
  /** What just changed, and then wherever the story goes from here. */
  const now = v => { const q = { ...cur.current, ...midC.current, ...v }; midC.current = null; setOut(null); setK(x => x + 1); return q }
  const settleIn = q => { const z = q.part === 'c' && !q.xi ? { ...q, xi: teamFor(q) } : q; save(z); setStep(z.part === 'c' || (N[z.node].ch && !N[z.node].film) ? 'hub' : 'play') }
  const go = (id, v = {}) => settleIn(route(T, now(v), id))
  const m = K ? fixture(K, r) : n.m, opp = m && foe(m, c)
  const game = useMemo(() => m && step === 'match' ? { me: mine(m, c), story: storyFor(m, c, { home: onHome, midC }), userXI: squad(m, c), oppXI: rivals(m, c, opp) } : null, [step, k]) // eslint-disable-line react-hooks/exhaustive-deps
  const tally = o => { const h = o.hero || {}, t = r.tot || { p: 0, runs: 0, wkts: 0, hs: 0 }; return { w: r.w + (o.won ? 1 : 0), l: r.l + (o.won ? 0 : 1), hard: 0, tot: { p: t.p + 1, runs: t.runs + (h.own || 0), wkts: t.wkts + (h.wkts || 0), hs: Math.max(t.hs, h.own || 0) }, cups: m.final && o.won ? [...r.cups, `${m.final}, season ${r.season + 1}`] : r.cups } }
  const fix = <FixFace c={r} onFace={f => save({ p: { ...cur.current.p, face_: f } })} />, home = () => { save({}); setStep('hub') }, wrap = v => <Tools.Provider value={home}>{v}{fix}</Tools.Provider>, id = `${r.node}-${r.part}-${step}-${k}`
  const Roads = () => r.picks.length > 0 && <><h3>What you chose</h3><ol className="tl-picks">{[...r.picks].reverse().map((b, i) => <li key={i}><span>{b.q}</span><b>{b.l}</b></li>)}</ol></>
  const Ends = () => { const F = [...new Set([...taleFound(T.id), ...(n.end ? [r.node] : [])])], all = Object.entries(N).filter(([, x]) => x.end); return <><h3>Endings found: {F.length} of {all.length}</h3><ul className="tl-ends">{all.map(([id, x]) => <li key={id} className={F.includes(id) ? 'on' : ''}>{F.includes(id) ? say(x.end[0], c) : 'Not found yet'}</li>)}</ul></> }
  const Saved = () => full ? <p className="tl-saved bad" role="alert">This phone is out of space, so the game could not be saved. Delete an old save to make room.</p> : <p className="tl-saved">{where(r)}. Saved {when(r.at)}.</p>

  if (step === 'match' && game) return <Suspense fallback={<div className="st" />}><Match3D key={k} userXI={game.userXI} oppXI={game.oppXI} userName={game.me} oppName={opp} stage={m.t} ratingType="season" story={game.story} onQuit={home} onDone={o => {
    live.set(c, null); setK(x => x + 1)
    if (!K) { setOut(o); setStep('after'); return save({ taught: true, tot: tally(o).tot }) }
    const q = played(K, r, o), pts = earned(m, o), show = q.stage === 'league' && q.i === 2 && N[r.top]?.b ? 'beat' : q.stage === 'league' && q.i === 4 && r.seen.length < MOMENTS.length ? 'moment' : null
    save({ ...tally(o), taught: true, pts: r.pts + pts, fame: clamp(r.fame + (o.won ? 2 : -1) + (m.final && o.won ? 8 : 0)), camp: { ...q, show, got: pts, last: o.won } }); setStep('hub')
  }} /></Suspense>
  if (step === 'after') {
    const won = !!out?.won, v = { ...r, ...midC.current, last: won ? 'won' : 'lost' }, L = won ? m.win : m.lose
    const end = () => go(next(won ? n.win : n.lose, v), { ...tally(out), tot: r.tot, last: v.last, fame: clamp(v.fame + (won ? 6 : -3)), pts: (v.pts || 0) + (won ? 4 : 1) })
    return L ? wrap(<Cine key={id} lines={L} c={{ ...c, ...v }} bg={won ? 'stadium' : 'rain'} onDone={end} />) : <Skip key={id} go={end} />
  }
  // ── The season ──
  if (K) {
    const seen = v => { save({ ...v, camp: { ...cur.current.camp, show: null } }); setK(x => x + 1); setStep('hub') }
    if (step === 'play' && K.show === 'beat') return wrap(<Cine key={id} lines={N[r.top].b} c={c} bg="dressing" onDone={() => seen({})} />)
    if (step === 'play' && K.show === 'moment') { const L = MOMENTS.map((x, i) => i).filter(i => !r.seen.includes(i)), i = L[(r.season * 5 + r.salt + r.picks.length) % L.length], d = MOMENTS[i]; return wrap(<Choice key={id} d={{ who: 'me', q: d.q, o: d.o.map(([l, t, fx, s]) => ({ l, d: t, fx, say: ['n', s, 0, 'heart', 'me'] })) }} c={c} onPick={q => seen({ ...apply(r, q.fx), seen: [...r.seen, i], picks: [...r.picks, { q: d.q, l: q.l }] })} />) }
    if (!m) return <div className="st tl-hub">{fix}<header className="pg-top"><button className="ui-link" onClick={onBack}>Stories</button><h1>{T.n}</h1></header><Review c={c} onGo={() => { audio.unlock(); audio.play('ui_confirm'); setK(x => x + 1); settleIn(closeSeason(T, now({}))) }} /></div>
    return <div className="st tl-hub">{fix}<header className="pg-top"><button className="ui-link" onClick={onBack}>Stories</button><h1>{T.n}</h1></header>
      <Season c={c} m={m} opp={opp} going={!!live.get(c)} ch={N[r.top]?.ch} onSpend={save} onPlay={() => { audio.unlock(); audio.load('match').catch(() => 0); audio.play('ui_confirm'); setK(x => x + 1); if (K.show) return setStep('play'); audio.scene(null); setStep('match') }}>
        <Saved /><button className="sx sx-btn quiet" onClick={onHome}>Save and leave</button><h3>You</h3><Bars c={c} /><Roads /><Ends /></Season></div>
  }
  // ── The story ──
  if (step === 'play' && r.part === 's' && n.s) return wrap(<Cine key={id} lines={n.s} c={c} bg={n.bg || 'night'} film={n.film && { name: n.film, kit: kitFor(r.season >= 2 && T.id !== 'ball' ? r.p.nation : r.p.team), hero: r.p.name, number: T.id === 'twin' ? 18 : 0 }} head={n.ch ? [`Season ${r.season + 1}`, n.ch] : null} onDone={() => { if (!n.d && !n.m && !n.end) return go(next(n.to, c)); save({ part: 'x' }); setK(x => x + 1) }} />)
  if (step === 'play' && n.d) return wrap(<Choice key={id} d={{ ...n.d, o: n.d.o.map(([l, d, to, fx, s]) => ({ l, d, to, fx, say: s })) }} c={c} onPick={q => go(q.to, { ...apply(r, q.fx), picks: [...r.picks, { q: say(n.d.q, c), l: say(q.l, c) }] })} />)
  if (step === 'play' && m) return wrap(<Cine key={id} lines={[['n', `${m.t}. ${mine(m, c)} against ${opp}. ${mission(m)}.`, 0, '', 'me']]} c={c} bg="dressing" onDone={() => { audio.scene(null); setStep('match') }} />)
  const X = r.tot || { p: 0, runs: 0, wkts: 0, hs: 0 }
  if (n.end && r.part === 'x') return <div className="st tl-end">{fix}<header className="pg-top"><button className="ui-link" onClick={onHome}>Home</button><h1>The end</h1></header><main>
    <h2>{say(n.end[0], c)}</h2><p className="tl-last">{say(n.end[1], c)}</p>
    <h3>Ten seasons</h3><dl className="ss-tot">{[['Matches', X.p], ['Won', r.w], ['Runs', X.runs], ['Wickets', X.wkts], ['Best', X.hs], ['Cups', r.cups.length]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><Bars c={c} />
    <Ends /><Roads /><button className="sx sx-btn" onClick={onBack}>All stories</button></main></div>
  const going = m && live.get(c), chap = N[[...r.path].reverse().find(x => N[x]?.ch)]?.ch
  return <div className="st tl-hub">{fix}<header className="pg-top"><button className="ui-link" onClick={onBack}>Stories</button><h1>{T.n}</h1></header><main>
    <h2>{chap}</h2><button className="sx sx-btn" onClick={() => { audio.unlock(); audio.load('match').catch(() => 0); audio.play('ui_confirm'); if (going) audio.scene(null); setK(x => x + 1); setStep(going ? 'match' : 'play') }}>{going ? 'Back to the match' : r.path.length > 1 || r.part === 'x' ? 'Continue' : 'Begin'}</button>
    <Saved /><button className="sx sx-btn quiet" onClick={onHome}>Save and leave</button>
    <h3>You</h3><Bars c={c} /><Roads />{r.perks.length > 0 && <p>Learned: {r.perks.map(x => PERKS.find(p => p.id === x)?.n).join(', ')}.</p>}
    {r.path.length > 1 && <Ends />}</main></div>
}
function Skip({ go }) { useEffect(() => { go() }, []); return <div className="st" /> } // eslint-disable-line react-hooks/exhaustive-deps
