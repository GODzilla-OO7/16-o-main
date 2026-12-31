// Plays one story from tales/. The story is a graph: where you are now is one node, and what you
// decide (or how a match goes) picks the next. Every decision keeps a bookmark, so you can go back
// to it later and see where the other road went.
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
import { audio } from '../match3d/audio.js'
const Match3D = lazy(() => import('../match3d/Match3D.jsx'))
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, put = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch { /* private window */ } return v }
const key = id => `tale_${id}`
export const taleSaved = id => { const r = get(key(id)); return r?.node ? r : null }
export const taleFound = id => get('tale_found', {})[id] || []
export const taleStart = (T, p) => put(key(T.id), { id: key(T.id), p, node: T.first, part: 's', season: 0, beat: T.first, heart: 50, fame: 30, honour: 50, hard: 0, flags: p.sex === 'w' ? ['w'] : [], perks: [], cups: [], log: [], picks: [], path: [T.first], w: 0, l: 0, salt: Math.floor(Math.random() * 3) })
const next = (to, v) => typeof to === 'string' ? to : to?.find(([c]) => ok(c, v))?.[1]
export default function Tale({ tale: T, onHome, onBack }) {
  const N = T.nodes, [r, setR] = useState(() => taleSaved(T.id)), [step, setStep] = useState('hub'), [out, setOut] = useState(null), [k, setK] = useState(0), [sure, setSure] = useState(false), midC = useRef(null)
  Object.assign(CAST, T.cast)   // the people in this story, for the words and the faces
  const n = N[r.node], c = { ...r, tale: T.id, talk: T.talk, stats: T.stats, season: n.lv ?? r.season, beat: r.node }
  const cur = useRef(r), save = v => { cur.current = put(key(T.id), { ...cur.current, ...v }); setR(cur.current); return cur.current }   // always on top of the newest state: a picture can finish loading late
  useEffect(() => { warmFaces(Object.keys(T.cast)); return () => audio.scene(null) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step === 'hub') audio.scene('warm') }, [step])
  useEffect(() => { scrollTo(0, 0) }, [step, k])
  useEffect(() => { if (n.end && r.part === 'x') { const F = get('tale_found', {}); put('tale_found', { ...F, [T.id]: [...new Set([...(F[T.id] || []), r.node])] }) } }, [r.node, r.part]) // eslint-disable-line react-hooks/exhaustive-deps
  /** Go to another node, carrying what changed. */
  const go = (id, v = {}) => { const q = { ...cur.current, ...midC.current, ...v }; midC.current = null; setOut(null); setK(x => x + 1); save({ ...q, node: id, part: N[id].s ? 's' : 'x', season: N[id].lv ?? q.season, beat: id, path: [...q.path, id] }); setStep(N[id].ch && !N[id].film ? 'hub' : 'play') }
  const m = n.m, opp = m && foe(m, c)
  const game = useMemo(() => m && step === 'match' ? { me: mine(m, c), story: storyFor(m, c, { home: onHome, midC }), userXI: squad(m, c), oppXI: rivals(m, c, opp) } : null, [step, k]) // eslint-disable-line react-hooks/exhaustive-deps
  const back = b => { live.set(c, null); setStep('play'); setK(x => x + 1); save({ ...b.was, p: cur.current.p, picks: r.picks.slice(0, r.picks.indexOf(b)), part: 'x' }) }
  const Roads = () => r.picks.length > 0 && <><h3>Your choices</h3><ol className="tl-picks">{[...r.picks].reverse().map((b, i) => <li key={i}><span>{b.q}</span><b>{b.l}</b>{b.was && <button className="ui-link" onClick={() => back(b)}>Change it</button>}</li>)}</ol></>
  const Ends = () => { const F = [...new Set([...taleFound(T.id), ...(n.end ? [r.node] : [])])], all = Object.entries(N).filter(([, x]) => x.end); return <><h3>Endings found: {F.length} of {all.length}</h3><ul className="tl-ends">{all.map(([id, x]) => <li key={id} className={F.includes(id) ? 'on' : ''}>{F.includes(id) ? say(x.end[0], c) : 'Not found yet'}</li>)}</ul></> }
  const fix = <FixFace c={r} onFace={f => save({ p: { ...cur.current.p, face_: f } })} />, wrap = v => <Tools.Provider value={() => setStep('hub')}>{v}{fix}</Tools.Provider>, id = `${r.node}-${r.part}-${step}-${k}`
  if (step === 'match' && game) return <Suspense fallback={<div className="st" />}><Match3D key={k} userXI={game.userXI} oppXI={game.oppXI} userName={game.me} oppName={opp} stage={m.t} ratingType="season" story={game.story} onQuit={() => setStep('hub')} onDone={o => { live.set(c, null); setOut(o); setStep('after'); save({ taught: true }) }} /></Suspense>
  if (step === 'after') {
    const won = !!out?.won, v = { ...r, ...midC.current, last: won ? 'won' : 'lost' }, L = won ? m.win : m.lose
    const end = () => go(next(won ? n.win : n.lose, v), { hard: 0, last: v.last, fame: clamp(v.fame + (won ? 6 : -3)), w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1), cups: m.final && won ? [...r.cups, m.final] : r.cups })
    return L ? wrap(<Cine key={id} lines={L} c={{ ...c, ...v }} bg={won ? 'stadium' : 'rain'} onDone={end} />) : <Skip key={id} go={end} />
  }
  if (step === 'play' && r.part === 's' && n.s) return wrap(<Cine key={id} lines={n.s} c={c} bg={n.bg || 'night'} film={n.film && { name: n.film, kit: kitFor(n.lv >= 2 && T.id !== 'ball' ? r.p.nation : r.p.team), hero: r.p.name, number: T.id === 'twin' ? 18 : 0 }} head={n.ch ? ['', n.ch] : null} onDone={() => { if (!n.d && !n.m && !n.end) return go(next(n.to, c)); save({ part: 'x' }); setK(x => x + 1) }} />)
  if (step === 'play' && n.d) return wrap(<Choice key={id} d={{ ...n.d, o: n.d.o.map(([l, d, to, fx, s]) => ({ l, d, to, fx, say: s })) }} c={c} onPick={q => go(q.to, { ...apply(r, q.fx), picks: [...r.picks, { q: say(n.d.q, c), l: say(q.l, c), was: { ...r, picks: undefined, p: undefined } }] })} />)
  if (step === 'play' && m) return wrap(<Cine key={id} lines={[['n', `${m.t}. ${mine(m, c)} against ${opp}. ${mission(m)}.`, 0, '', 'me']]} c={c} bg="dressing" onDone={() => { audio.scene(null); setStep('match') }} />)
  if (n.end && r.part === 'x') return <div className="st tl-end">{fix}<header className="pg-top"><button className="ui-link" onClick={onHome}>Home</button><h1>The end</h1></header><main>
    <h2>{say(n.end[0], c)}</h2><p className="tl-last">{say(n.end[1], c)}</p><Bars c={c} />
    <Ends />{r.picks.length > 0 && <p>Change any choice below and the story carries on from there.</p>}<Roads />
    <button className="sx sx-btn" onClick={() => { put(key(T.id), null); onBack() }}>All stories</button></main></div>
  const going = m && live.get(c), chap = N[[...r.path].reverse().find(x => N[x]?.ch)]?.ch
  return <div className="st tl-hub">{fix}<header className="pg-top"><button className="ui-link" onClick={onBack}>Stories</button><h1>{T.n}</h1></header><main>
    <h2>{chap}</h2><button className="sx sx-btn" onClick={() => { audio.unlock(); audio.load('match').catch(() => 0); audio.play('ui_confirm'); if (going) audio.scene(null); setK(x => x + 1); setStep(going ? 'match' : 'play') }}>{going ? 'Back to the match' : r.path.length > 1 || r.part === 'x' ? 'Continue' : 'Begin'}</button>
    <Bars c={c} /><Roads />{r.perks.length > 0 && <p>Learned: {r.perks.map(x => PERKS.find(p => p.id === x)?.n).join(', ')}.</p>}
    {r.path.length > 1 && <Ends />}
    {sure ? <p>This deletes where you are in the story. <button className="ui-link hot" onClick={() => { live.set(c, null); put(key(T.id), null); onBack() }}>Delete it</button><button className="ui-link" onClick={() => setSure(false)}>Keep it</button></p> : <button className="ui-link" onClick={() => setSure(true)}>Start over</button>}
  </main></div>
}
function Skip({ go }) { useEffect(() => { go() }, []); return <div className="st" /> } // eslint-disable-line react-hooks/exhaustive-deps
