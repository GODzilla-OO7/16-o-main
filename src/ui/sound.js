// Menu music on or off, in the same place the floating music button keeps it.
import { startMusic, stopMusic } from '../utils/audioEngine.js'
const M = 'cricket-music-muted', V = 'cricket-music-volume'
export const musicOn = () => localStorage.getItem(M) !== 'true'
export function setMusic(on) {
  localStorage.setItem(M, String(!on))
  if (on) { const v = parseFloat(localStorage.getItem(V)); startMusic(v > 0 ? v : .45) } else stopMusic()
}
