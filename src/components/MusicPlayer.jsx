import { useState, useEffect } from 'react'
import { startMusic, stopMusic, setMusicVolume, isMusicPlaying } from '../utils/audioEngine.js'
const VOLUME_KEY = 'cricket-music-volume', MUTED_KEY = 'cricket-music-muted'
const get = k => { try { return localStorage.getItem(k) } catch { return null } }, set = (k, v) => { try { localStorage.setItem(k, v) } catch { /* private window */ } }
const level = () => { const v = parseFloat(get(VOLUME_KEY)); return get(MUTED_KEY) === 'true' ? 0 : isNaN(v) ? .45 : v }

/** Starts the music on the first tap, because browsers do not let a page make sound before one. It draws nothing. */
export default function MusicPlayer() {
  useEffect(() => {
    const go = () => { off(); if (level() > 0 && !isMusicPlaying()) startMusic(level()) }, off = () => { removeEventListener('click', go); removeEventListener('keydown', go) }
    addEventListener('click', go); addEventListener('keydown', go); return off
  }, [])
  return null
}
/** The one music control outside a match. All the way down is off. */
export function MusicLevel() {
  const [v, setV] = useState(level)
  const change = e => { const n = +e.target.value; setV(n); set(MUTED_KEY, String(n === 0)); if (n) set(VOLUME_KEY, String(n)); if (!n) return stopMusic(); isMusicPlaying() ? setMusicVolume(n) : startMusic(n) }
  return <label className="hm-music"><span>Music</span><input type="range" min="0" max="1" step=".05" value={v} onChange={change} /><b>{v ? `${Math.round(v * 100)}%` : 'Off'}</b></label>
}
