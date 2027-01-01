// The shelf of stories. Carry on with a saved game, or pick a story, make your player and begin.
import { useState } from 'react'
import './story.css'
import '../career/career.css'
import Tale, { taleFound, taleStart } from './Tale.jsx'
import Saves from './Saves.jsx'
import { saves, takeNext, loadSave } from './saves.js'
import { TALES } from './tales/index.js'
import { Create } from '../career/MakePlayer.jsx'
import { audio } from '../match3d/audio.js'
export default function StoryMode({ onHome }) {
  const [run, setRun] = useState(() => { const r = loadSave(takeNext()); return r && { t: r.tale, id: r.id } }), [fresh, setFresh] = useState(null), T = TALES.find(t => t.id === (run?.t || fresh)), leave = () => { setRun(null); setFresh(null) }
  if (T && run) return <Tale key={run.id} tale={T} run={run.id} onHome={onHome} onBack={leave} />
  if (T) return <Create title="Create your player" cta="Begin the story" onHome={leave} onDone={p => setRun({ t: T.id, id: taleStart(T, p).id })} />
  const on = saves().length > 0, tap = () => { audio.unlock(); audio.play('ui_confirm') }
  return <div className="st"><header className="pg-top"><button className="ui-link" onClick={onHome}>Home</button><h1>Stories</h1></header>
    <p className="pg-say">Ten seasons each. What you decide and what you win stays that way.</p>
    {on && <section className="sv"><h2>Saved games</h2><Saves onOpen={r => { tap(); setRun({ t: r.tale, id: r.id }) }} /></section>}
    {on && <h2 className="sv-new">Start a new one</h2>}
    <main className="pg-cards">{TALES.map(t => { const all = Object.values(t.nodes).filter(n => n.end).length, f = taleFound(t.id).length; return <button key={t.id} className="pg-card" onClick={() => { tap(); setFresh(t.id) }}>
      <img src={t.img} alt="" /><b>{t.n}</b><span>{t.d}</span><i>{f ? `${f} of ${all} endings found` : `${all} endings`}</i></button> })}</main></div>
}
