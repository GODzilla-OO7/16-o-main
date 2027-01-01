// The list of saved games. The main menu and the story shelf both show it.
import { useState } from 'react'
import './story.css'
import { saves, dropSave, where, when, NAMES } from './saves.js'
export default function Saves({ onOpen, empty }) {
  const [L, setL] = useState(saves), [ask, setAsk] = useState(null)
  if (!L.length) return empty || null
  return <ul className="sv-list">{L.map(r => <li key={r.id}><button className="sv-go" onClick={() => onOpen(r)}>{r.p.face_ ? <img src={r.p.face_} alt="" /> : <i />}<span><b>{NAMES[r.tale]}</b><small>{r.p.name}. {where(r)}</small><small>Saved {when(r.at)}</small></span><em>{r.over ? 'Look back' : 'Continue'}</em></button>
    {ask === r.id ? <p>Delete this game for good? <button className="ui-link hot" onClick={() => { dropSave(r.id); setL(saves()); setAsk(null) }}>Delete it</button><button className="ui-link" onClick={() => setAsk(null)}>Keep it</button></p> : <button className="ui-link" onClick={() => setAsk(r.id)}>Delete</button>}</li>)}</ul>
}
