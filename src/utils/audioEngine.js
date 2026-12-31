/**
 * The one place that owns the game's sound output: the Web Audio context, when it may run,
 * and the lobby music, button click and spin tick.
 *
 * Phone rules this keeps:
 *  - Never use an <audio> element. iPhones treat one as a music app: it ignores silent mode, and it
 *    stays on the lock screen after the page is gone. One element is enough to do that to every sound.
 *  - Leaving the page closes the context for good. Coming back opens a new one, because an iPhone
 *    can leave an old one running with nothing coming out of it.
 */

let ctx = null
let away = typeof document !== 'undefined' && document.hidden
let backTimer = 0
const onLeave = new Set(), onBack = new Set()

const quiet = (fn, fallback) => { try { return fn() } catch (_) { return fallback } }
const stored = (k) => quiet(() => localStorage.getItem(k), null)
// 'ambient' obeys the silent switch, mixes with the player's own music and keeps off the lock screen.
const session = (type) => quiet(() => { if (navigator.audioSession) navigator.audioSession.type = type })
session('ambient')

/** Null while the page is hidden: nothing may start a sound then. */
export function getAudioContext() {
  if (away) return null
  if (!ctx) {
    session('ambient')
    const c = ctx = new (window.AudioContext || window.webkitAudioContext)()
    // A call or an alarm can stop it while the game is open.
    c.onstatechange = () => { if (c === ctx && c.state !== 'running') setTimeout(nudge, 400) }
    nudge()      // most first calls come from a touch, which is the only time a phone allows it
  }
  return ctx
}

function nudge() {
  if (ctx && !away && ctx.state !== 'running') quiet(() => ctx.resume()?.catch?.(() => {}))
}

export function leavePage() {
  clearTimeout(backTimer); backTimer = 0
  if (away) return
  away = true
  onLeave.forEach((f) => quiet(f))
  const old = ctx
  ctx = null
  if (old) { old.onstatechange = null; quiet(() => old.close()?.catch?.(() => {})) }
  session('auto')      // lets go of the phone's sound; asked for again on return
}

function backNow() {
  clearTimeout(backTimer); backTimer = 0
  if (!away || document.hidden) return
  away = false
  onBack.forEach((f) => quiet(f))
  nudge()
}

/** A moment after returning, or at the first touch if that is sooner: iPhones are not ready at once. */
export function returnToPage() {
  if (away && !document.hidden && !backTimer) backTimer = setTimeout(backNow, 900)
}

/** `leave` runs just before the context closes, `back` once a new one may be made. */
export function onPageSound(leave, back) { onLeave.add(leave); onBack.add(back) }

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => (document.hidden ? leavePage() : returnToPage()))
  addEventListener('pagehide', leavePage)
  addEventListener('pageshow', returnToPage)
  // Phones only let sound start or restart from a touch, so every touch checks.
  const touch = () => { if (away) backNow(); else nudge() }
  for (const t of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(t, touch, { capture: true, passive: true })
}

let offline = null
/** Decodes without the live context, so loading carries on whatever the page is doing. */
export function decodeSound(data) {
  offline ||= new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100)
  return new Promise((res, rej) => {      // older Safari only has the callback form
    const p = offline.decodeAudioData(data, res, rej)
    if (p && p.then) p.then(res, rej)
  })
}
const fetchSound = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer() }).then(decodeSound)

// ── The player's choices ─────────────────────────────────────────────────────

const VOLUME_KEY = 'cricket-music-volume', MUTED_KEY = 'cricket-music-muted'
/** One music switch for the whole game: lobby, career scenes and matches. */
export const isMusicOff = () => stored(MUTED_KEY) === 'true'
export const setMusicOff = (off) => quiet(() => localStorage.setItem(MUTED_KEY, String(!!off)))
const savedVolume = () => { const v = parseFloat(stored(VOLUME_KEY)); return v >= 0 && v <= 1 ? v : 0.45 }
/** "Crowd and effects" from the pause menu, which the clicks here follow too. 1 is the normal level. */
const fxLevel = () => quiet(() => {
  const s = JSON.parse(stored('match-audio') || '{}') || {}
  return s.muted === true ? 0 : typeof s.sfx === 'number' ? Math.min(1.1, Math.max(0, s.sfx / 0.9)) : 1
}, 1)

// ── Scroller tick: one sharp click per team shown during spin ────────────────

export function playTickClick() {
  quiet(() => {
    const ac = getAudioContext(), level = 0.7 * fxLevel()
    if (!ac || !level) return
    nudge()
    const now = ac.currentTime

    // Hard transient: very short noise burst + high-pitched tone = satisfying clicker
    const bufLen = Math.ceil(ac.sampleRate * 0.006)
    const buf    = ac.createBuffer(1, bufLen, ac.sampleRate)
    const data   = buf.getChannelData(0)
    for (let j = 0; j < bufLen; j++) {
      data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufLen * 0.12))
    }
    const src = ac.createBufferSource()
    src.buffer = buf

    const hpf = ac.createBiquadFilter()
    hpf.type = 'highpass'
    hpf.frequency.value = 2200

    const g = ac.createGain()
    g.gain.value = level

    src.connect(hpf); hpf.connect(g); g.connect(ac.destination)
    src.start(now)
  })
}

// ── Lobby music, looping ─────────────────────────────────────────────────────

const SONG = '/audio/lobby.m4a'
const SONG_FROM = 0.15, SONG_LEN = 32 * 4 * 60 / 104      // 32 bars, with a little of the loop kept at each end so the join is never heard
let isPlaying = false, volume = 0.6
let song = null             // decoded, only while it is wanted: it is about 28 MB
let songLoading = null
let playing = null          // { src, gain, ac, at }
let songPos = SONG_FROM             // where to carry on from

function songStart() {
  if (!isPlaying || playing || away) return
  if (!song) {
    quiet(getAudioContext)      // opened now, inside the touch, not when the download ends
    songLoading ||= fetchSound(SONG)
      .then((b) => { if (isPlaying) song = b }, () => {})
      .then(() => { songLoading = null; if (song) songStart() })
    return
  }
  quiet(() => {
    const ac = getAudioContext()
    const src = ac.createBufferSource(), gain = ac.createGain(), t = ac.currentTime
    src.buffer = song; src.loop = true; src.loopStart = SONG_FROM; src.loopEnd = SONG_FROM + SONG_LEN
    gain.gain.setValueAtTime(0, t)
    gain.gain.setTargetAtTime(volume, t, 0.12)
    src.connect(gain); gain.connect(ac.destination)
    src.start(t, songPos)
    playing = { src, gain, ac, at: t - (songPos - SONG_FROM) }
    nudge()
  })
}

function songHalt(fade) {
  const p = playing
  playing = null
  if (!p) return
  songPos = SONG_FROM + Math.max(0, p.ac.currentTime - p.at) % SONG_LEN
  quiet(() => {
    const t = p.ac.currentTime
    p.gain.gain.cancelScheduledValues(t)
    p.gain.gain.setTargetAtTime(0, t, fade)
    p.src.onended = () => quiet(() => { p.src.disconnect(); p.gain.disconnect() })
    p.src.stop(t + fade * 6)
  })
}

onPageSound(() => songHalt(0.01), songStart)

export function startMusic(v = savedVolume()) {
  volume = v
  if (isPlaying) return
  isPlaying = true
  songStart()
}

export function stopMusic() {
  if (!isPlaying) return
  isPlaying = false
  songHalt(0.06)
  songPos = SONG_FROM
  song = null
}

export function setMusicVolume(v) {
  volume = v
  if (playing) quiet(() => playing.gain.gain.setTargetAtTime(v, playing.ac.currentTime, 0.03))
}

export function isMusicPlaying() { return isPlaying }

// ── Button click: bat-on-ball sound ──────────────────────────────────────────
let click = null
export function playBtnClick() {
  const ac = quiet(getAudioContext, null), level = 0.55 * fxLevel()
  if (!ac || !level) return
  nudge()
  if (!click) { click = fetchSound('/btn-click.mp3').catch(() => { click = null; return null }) }
  const asked = performance.now()
  click.then((buf) => quiet(() => {
    if (!buf || ac !== ctx || performance.now() - asked > 250) return      // too late to belong to the press
    const src = ac.createBufferSource(), g = ac.createGain()
    src.buffer = buf; g.gain.value = level
    src.connect(g); g.connect(ac.destination)
    src.start()
  }))
}
