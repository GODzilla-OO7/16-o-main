// The shelf of stories. Pick one, make your player, and it plays until it ends.
import { useState } from 'react'
import './story.css'
import '../career/career.css'
import Tale, { taleSaved, taleFound, taleStart } from './Tale.jsx'
import { TALES } from './tales/index.js'
import { Create } from '../career/MakePlayer.jsx'
import { audio } from '../match3d/audio.js'
export default function StoryMode({ onHome }) {
  const [id, setId] = useState(null), [on, setOn] = useState(false), T = TALES.find(t => t.id === id), leave = () => { setId(null); setOn(false) }
  if (T && on) return <Tale tale={T} onHome={onHome} onBack={leave} />
  if (T) return <Create title="Create your player" cta="Begin the story" onHome={leave} onDone={p => { taleStart(T, p); setOn(true) }} />
  return <div className="st"><header className="pg-top"><button className="ui-link" onClick={onHome}>Home</button><h1>Stories</h1></header>
    <p className="pg-say">What you decide changes what happens next. No two endings are the same.</p>
    <main className="pg-cards">{TALES.map(t => { const all = Object.values(t.nodes).filter(n => n.end).length, f = taleFound(t.id).length, s = taleSaved(t.id); return <button key={t.id} className="pg-card" onClick={() => { audio.unlock(); audio.play('ui_confirm'); try { localStorage.setItem('last_tale', t.id) } catch { /* private window */ } setId(t.id); setOn(!!s) }}>
      <img src={t.img} alt="" /><b>{t.n}</b><span>{t.d}</span>{s ? <em>Continue</em> : <i>{f ? `${f} of ${all} endings found` : `${all} endings`}</i>}</button> })}</main></div>
}
