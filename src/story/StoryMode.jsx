// Story mode: pick a story, make your player, then the story plays out. It is its own mode
// with its own save, and it never touches a career.
import { useState } from 'react'
import './story.css'
import '../career/career.css'
import Story from './Story.jsx'
import BloodLeather, { blSaved, blForget, blStart } from './BloodLeather.jsx'
import { Create } from '../career/MakePlayer.jsx'
import { loadRun } from './run.js'
import { audio } from '../match3d/audio.js'

const STORIES = [
  { id: 'unbeaten', n: 'The last unbeaten', d: 'Sixteen matches, one season, no losses allowed. Chance deals your team; you bat the overs that matter.', tag: '16 matches', c: '#2EC5FF' },
  { id: 'blood', n: 'Blood and Leather', d: 'Ten seasons, one player, from a dirt lot behind the bus depot to the last over of a final.', tag: '10 seasons', c: '#FF8A1F' },
  { id: 'list', n: 'The List', d: 'Every player who ever left and what they said on the way out. Not written yet.', tag: 'Being written', c: '#B8F23C', off: true },
]

export default function StoryMode({ xi, onHome, onDraft }) {
  const [pick, setPick] = useState(xi ? 'unbeaten' : null), [player, setPlayer] = useState(null), [resume, setResume] = useState(false)
  if (!pick) return <div className="st st-pick sm-pick"><header><button className="ui-link" onClick={onHome}>Home</button><h1 className="ui-display">Stories</h1></header>
    <p className="st-why">Pick a story. You make one player, and the story uses that name everywhere. No money, no transfers, no seasons in a story: it ends when it ends.</p>
    {STORIES.map(s => {
      const run = s.id === 'unbeaten' ? loadRun() : s.id === 'blood' ? blSaved() : null
      return <button key={s.id} className={`sm-card ${s.off ? 'off' : ''}`} style={{ '--c': s.c }} disabled={s.off} onClick={() => { audio.unlock(); audio.play('ui_confirm'); setPick(s.id); if (run) setResume(true) }}>
        <i>{s.tag}</i><b>{s.n}</b><span>{s.d}</span>{run ? <em>Continue</em> : s.off ? <em>Soon</em> : <em>Start</em>}
      </button>
    })}
  </div>
  if (!player && !resume) return <Create title="Create your player" cta={pick === 'blood' ? 'Begin the story' : 'Begin the story'} onHome={() => { setPick(null); setResume(false) }} onDone={p => { if (pick === 'blood') blStart(p); setPlayer(p) }} />
  if (pick === 'blood') return <BloodLeather player={player} onHome={onHome} onPick={() => { blForget(); setPlayer(null); setResume(false); setPick(null) }} />
  return <Story xi={xi} player={player} onHome={onHome} onDraft={onDraft} />
}
