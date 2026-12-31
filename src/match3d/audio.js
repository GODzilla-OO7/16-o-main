/**
 * Match audio: synced adaptive music, crowd bed and one-shot effects.
 * Files and loop points come from public/audio (see tools/audio/build.py).
 *
 *   stems ─┐
 *   menu ──┼─ duck ─ music lowpass ─ music volume ─┐
 *   crowd ─── duck ─ crowd lowpass ─ sfx volume ───┼─ compressor ─ mute ─ out
 *   one-shots ────────────────────── sfx volume ───┘
 *
 * Leaving the page closes the context (see audioEngine.js). The loops that were running are parked
 * with their place and carry on in a new graph when the player returns.
 *
 * Nothing in here throws: without Web Audio, or before a user gesture, calls are no-ops
 * or take effect once the context is allowed to run.
 */
import { getAudioContext, decodeSound, stopMusic, isMusicOff, setMusicOff, onPageSound, leavePage, returnToPage } from '../utils/audioEngine.js'

const BASE = '/audio/'
const STORE = 'match-audio'
const MAX_VOICES = 24
const MAX_SAME = 4

const STEMS = ['match_base', 'match_drive', 'match_tension', 'match_last', 'fever']
const COMMON = ['ui_tap', 'ui_confirm', 'ui_swipe', 'slot_tick', 'slot_win', 'coin', 'coins_burst']
const GROUPS = {
  menu: ['menu', ...COMMON],
  match: [
    ...STEMS, 'crowd_loop', 'crowd_chant',
    'bat_sweet', 'bat_good', 'bat_edge', 'bat_thick', 'ball_bounce', 'stumps', 'keeper_glove', 'catch', 'rope',
    'throw_whoosh', 'swing_whoosh', 'footstep', 'whistle', 'firework',
    'crowd_roar', 'crowd_cheer', 'crowd_ooh', 'crowd_groan',
    'sting_four', 'sting_six', 'sting_wicket', 'sting_fifty', 'sting_win', 'sting_lose', 'sting_over', 'sting_open', 'sting_appeal', 'sting_review', 'sting_free',
    'combo_1', 'combo_2', 'combo_3', 'combo_4', 'combo_5', 'combo_6', ...COMMON,
  ],
}
// Mix balance per effect; anything not listed plays at 0.8.
const GAIN = {
  bat_sweet: 1, bat_good: 0.95, bat_edge: 0.85, stumps: 1, footstep: 0.45, ui_tap: 0.6, ui_swipe: 0.6, slot_tick: 0.6,
  whistle: 0.45, crowd_roar: 0.8, crowd_cheer: 0.75, crowd_ooh: 0.75, crowd_groan: 0.75, sting_six: 0.9, firework: 0.75,
}
// Never stolen while a less important voice is available.
const isBig = (n) => /^(sting_|crowd_|bat_|stumps)/.test(n)

const clamp = (v, lo = 0, hi = 1) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo }
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const quiet = (fn, fallback) => { try { return fn() } catch (_) { return fallback } }

let g = null            // node graph, built on first use
let manifest = null     // promise
const buffers = new Map()   // name -> { buffer, meta, onset }
const pending = new Map()   // name -> promise
const voices = new Set()

const state = {
  match: false, menu: false, intensity: 0, fever: false, last: false, crowd: 0.35, slow: false,
  music: 0.7, sfx: 0.9, muted: false,
}
let loops = {}          // name -> { src, gain, at } currently running
let parked = {}         // name -> seconds into the loop, waiting for the page to come back
let matchToken = 0
let menuToken = 0

quiet(() => {
  const s = JSON.parse(localStorage.getItem(STORE) || '{}') || {}
  if (typeof s.music === 'number') state.music = clamp(s.music)
  if (typeof s.sfx === 'number') state.sfx = clamp(s.sfx)
  state.muted = s.muted === true
})
/** The music switch in the lobby silences the music here as well. */
const musicLevel = () => (isMusicOff() ? 0 : state.music)
const save = () => quiet(() => localStorage.setItem(STORE, JSON.stringify({ music: state.music, sfx: state.sfx, muted: state.muted })))

function graph() {
  if (g) return g
  return quiet(() => {
    const ac = getAudioContext()
    if (!ac) return null
    const gain = (v, to) => { const n = ac.createGain(); n.gain.value = v; if (to) n.connect(to); return n }
    const low = (to, slow) => {
      const n = ac.createBiquadFilter()
      n.type = 'lowpass'; n.frequency.value = state.slow ? slow : 20000; n.Q.value = 0.5; n.connect(to)
      return n
    }
    const mute = gain(state.muted ? 0 : 1, ac.destination)
    const comp = ac.createDynamicsCompressor()
    comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 5
    comp.attack.value = 0.004; comp.release.value = 0.18
    // The compressor adds make-up gain (~4 dB at these settings); take it back out.
    const trim = gain(0.62, mute)
    comp.connect(trim)
    const musicVol = gain(musicLevel(), comp)
    const sfxVol = gain(state.sfx, comp)
    const crowdVol = gain(state.sfx, comp)
    const musicLp = low(musicVol, 420)
    const crowdLp = low(crowdVol, 600)
    g = {
      ac, mute, comp, musicVol, sfxVol, crowdVol, musicLp, crowdLp,
      musicDuck: gain(1, musicLp), crowdDuck: gain(1, crowdLp),
    }
    return g
  }, null)
}

/** Glide a param to v from wherever it is now. */
function glide(param, v, tc, at) {
  quiet(() => {
    const t = at ?? g.ac.currentTime
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t)
    else { const now = param.value; param.cancelScheduledValues(t); param.setValueAtTime(now, t) }
    param.setTargetAtTime(v, t, Math.max(0.001, tc))
  })
}

// ── Loading ──────────────────────────────────────────────────────────────────

function getManifest() {
  if (!manifest) {
    manifest = fetch(BASE + 'manifest.json')
      .then((r) => { if (!r.ok) throw new Error('manifest ' + r.status); return r.json() })
      .catch(() => { manifest = null; return null })
  }
  return manifest
}

/** Encoder delay differs between browsers, so find where a one-shot really begins. */
function findOnset(buf) {
  const d = buf.getChannelData(0)
  const end = Math.min(d.length, Math.floor(buf.sampleRate * 0.08))
  for (let i = 0; i < end; i++) if (Math.abs(d[i]) > 0.004) return Math.max(0, i / buf.sampleRate - 0.001)
  return 0
}

function loadOne(name) {
  if (buffers.has(name)) return Promise.resolve(buffers.get(name))
  if (pending.has(name)) return pending.get(name)
  const p = (async () => {
    try {
      const man = await getManifest()
      const meta = man && man[name]
      if (!meta) return null
      const r = await fetch(BASE + meta.file)
      if (!r.ok) return null
      const buffer = await decodeSound(await r.arrayBuffer())
      const item = { buffer, meta, onset: meta.loop ? 0 : findOnset(buffer) }
      buffers.set(name, item)
      return item
    } catch (_) {
      return null
    } finally {
      pending.delete(name)
    }
  })()
  pending.set(name, p)
  return p
}

/** Resolves to true when everything in the group is ready. A few requests at a time. */
async function load(group) {
  const queue = [...(GROUPS[group] || [])]
  let ok = queue.length > 0
  const worker = async () => { while (queue.length) if (!(await loadOne(queue.shift()))) ok = false }
  await Promise.all([worker(), worker(), worker(), worker()])
  return ok
}

// ── Loops ────────────────────────────────────────────────────────────────────

const outOf = (name) => (name.startsWith('crowd_') ? g.crowdDuck : g.musicDuck)
const levelOf = (name) => (name === 'crowd_loop' ? crowdLevel() : name === 'crowd_chant' ? chantLevel() : stemLevels()[name] ?? 1)
const soon = (s) => (graph() ? g.ac.currentTime + s : 0)

/** Starts at the level the game calls for now. With the page hidden it is parked instead. */
function startLoop(name, when, pos = 0) {
  const item = buffers.get(name)
  if (!item || loops[name]) return
  if (!graph()) { parked[name] = pos; return }
  quiet(() => {
    const { ac } = g
    const { meta, buffer } = item
    const src = ac.createBufferSource()
    const gain = ac.createGain()
    src.buffer = buffer
    src.loop = true
    src.loopStart = meta.loopStart
    src.loopEnd = meta.loopEnd
    gain.gain.value = 0
    src.connect(gain); gain.connect(outOf(name))
    src.start(when, meta.start + pos)
    gain.gain.setValueAtTime(0, when)
    gain.gain.setTargetAtTime(levelOf(name), when, 0.25)
    loops[name] = { src, gain, at: when - pos, len: meta.loopEnd - meta.loopStart }
  })
}

function stopLoop(name, fade = 0.25) {
  delete parked[name]
  const l = loops[name]
  if (!l) return
  delete loops[name]
  glide(l.gain.gain, 0, fade)
  l.src.onended = () => quiet(() => { l.src.disconnect(); l.gain.disconnect() })
  quiet(() => l.src.stop(g.ac.currentTime + fade * 6))
}

onPageSound(() => {
  if (!g) return
  const t = g.ac.currentTime
  for (const [n, l] of Object.entries(loops)) { parked[n] = Math.max(0, t - l.at) % l.len; quiet(() => l.src.stop()) }
  loops = {}
  voices.clear()
  g = null
}, () => {
  const names = Object.entries(parked), when = names.length ? soon(0.08) : 0     // one clock time keeps the stems locked
  parked = {}
  for (const [n, pos] of names) startLoop(n, when, pos)
})

/** Stem levels for the current intensity. Equal-ish loudness, rising a few dB overall. */
function stemLevels() {
  const x = state.intensity
  const f = state.fever ? 1 : 0
  const drive = ramp(0.15, 0.6, x)
  const tension = ramp(0.55, 1, x)
  // The last over has music of its own: everything else steps back and a heartbeat takes over.
  const l = state.last && !f ? 1 : 0
  return {
    match_base: (1 - 0.25 * tension - 0.1 * f) * (1 - 0.45 * l),
    match_drive: Math.max(drive * (1 - 0.2 * tension), 0.75 * f) * (1 - 0.7 * l),
    match_tension: tension * (f ? 0.4 : 0.85) * (1 - 0.35 * l),
    match_last: 0.95 * l,
    fever: f * 0.75,
  }
}

function applyStems(tc = 0.6) {
  const lv = stemLevels()
  for (const n of STEMS) if (loops[n]) glide(loops[n].gain.gain, lv[n], n === 'fever' ? 0.15 : tc)
}

const crowdLevel = () => 0.12 + 0.6 * state.crowd ** 1.3
const chantLevel = () => 0.3 * ramp(0.72, 1, state.crowd)
function applyCrowd(tc = 0.5) {
  if (loops.crowd_loop) {
    glide(loops.crowd_loop.gain.gain, crowdLevel(), tc)
    quiet(() => loops.crowd_loop.src.playbackRate.setTargetAtTime(1 + 0.05 * state.crowd, g.ac.currentTime, 1))
  }
  if (loops.crowd_chant) glide(loops.crowd_chant.gain.gain, chantLevel(), tc * 2)
}

async function startMatch() {
  if (state.match) return
  state.match = true
  const token = ++matchToken
  quiet(stopMusic)
  stopMenu()
  graph(); followSwitch()
  // Only the loops are needed to begin; effects keep loading behind them.
  await Promise.all([...STEMS, 'crowd_loop', 'crowd_chant'].map(loadOne))
  load('match')
  if (!state.match || token !== matchToken) return
  const when = soon(0.08)     // one clock time for all stems keeps them locked
  for (const n of [...STEMS, 'crowd_loop', 'crowd_chant']) startLoop(n, when)
}

function stopMatch() {
  state.match = false
  state.fever = state.last = false
  matchToken++
  for (const n of [...STEMS, 'crowd_loop', 'crowd_chant']) stopLoop(n, 0.3)
  slowmo(false)
}

async function startMenu() {
  if (state.menu) return
  state.menu = true
  const token = ++menuToken
  quiet(stopMusic)
  if (state.match) stopMatch()
  graph(); followSwitch()
  await loadOne('menu')
  if (!state.menu || token !== menuToken) return
  startLoop('menu', soon(0.05))
}

function stopMenu() {
  state.menu = false
  menuToken++
  stopLoop('menu', 0.25)
}

// ── Cut-scene score: one mood at a time, cross-faded ──────────────────────────
let mood = null, moodToken = 0
async function scene(name) {
  if (name) quiet(stopMusic)      // also when the mood stays the same: the lobby track may have started since
  if (name === mood) return
  const old = mood, token = ++moodToken
  mood = name
  if (old) stopLoop('scene_' + old, name ? 0.9 : 0.5)
  if (!name) return
  if (state.menu) stopMenu()
  graph(); followSwitch()
  await loadOne('scene_' + name)
  if (mood !== name || token !== moodToken) return
  startLoop('scene_' + name, soon(0.05))
}

// ── One-shots ────────────────────────────────────────────────────────────────

function kill(v, fade = 0.02) {
  voices.delete(v)
  glide(v.gain.gain, 0, fade / 3)
  quiet(() => v.src.stop(g.ac.currentTime + fade * 2))
}

function makeRoom(name) {
  const same = [...voices].filter((v) => v.name === name)
  if (same.length >= MAX_SAME) kill(same[0])
  if (voices.size >= MAX_VOICES) kill([...voices].find((v) => !v.big) || [...voices][0])
}

// The same sound twice in a row is what makes a game sound like a machine. Things that happen in
// the world are never quite the same: each one is a touch higher or lower than the last, and never
// close to the one before. Tunes, clicks and coins keep their exact pitch.
const NATURAL = /^(bat_|crowd_|ball_|footstep|keeper_|stumps|rope|swing_|firework)/
const lastPitch = new Map()
function vary(name) {
  if (!NATURAL.test(name)) return 1
  const width = name.startsWith('crowd_') ? 0.05 : 0.08, was = lastPitch.get(name)
  let p = 0
  do p = (Math.random() * 2 - 1) * width; while (was != null && Math.abs(p - was) < width * 0.3)
  lastPitch.set(name, p)
  return 1 + p
}

function play(name, { vol = 1, rate = 1, pan = 0, delay = 0 } = {}) {
  if (!graph()) return
  const nat = vary(name); rate *= nat; if (nat !== 1) vol *= 0.92 + Math.random() * 0.16
  const item = buffers.get(name)
  if (!item) { loadOne(name); return }      // too late to be useful this time, ready for the next
  // While the context is blocked its clock stands still: queued sounds would all fire at once later.
  if (g.ac.state !== 'running' || state.muted) return
  quiet(() => {
    makeRoom(name)
    const { ac } = g
    const src = ac.createBufferSource()
    const gain = ac.createGain()
    src.buffer = item.buffer
    src.playbackRate.value = clamp(rate, 0.25, 4)
    gain.gain.value = clamp(vol, 0, 2) * (GAIN[name] ?? 0.8)
    src.connect(gain)
    let tail = gain
    if (pan && ac.createStereoPanner) {
      tail = ac.createStereoPanner()
      tail.pan.value = clamp(pan, -1, 1)
      gain.connect(tail)
    }
    tail.connect(g.sfxVol)
    const v = { name, src, gain, big: isBig(name) }
    voices.add(v)
    src.onended = () => { voices.delete(v); quiet(() => { src.disconnect(); gain.disconnect(); tail.disconnect() }) }
    const at = ac.currentTime + clamp(delay, 0, 30)
    if (item.meta.loop) src.start(at, item.meta.start, item.meta.loopEnd - item.meta.loopStart)
    else src.start(at, item.onset)
  })
}

// ── Dynamics ─────────────────────────────────────────────────────────────────

/** Dip the music by `amount` (0..1) for `seconds`, then let it swell back. */
function duck(amount = 0.6, seconds = 0.8) {
  if (!graph()) return
  const t = g.ac.currentTime
  const hold = clamp(seconds, 0.05, 20)
  const dip = (node, a) => {
    glide(node.gain, 1 - a, 0.025, t)
    quiet(() => node.gain.setTargetAtTime(1, t + hold, 0.22))
  }
  dip(g.musicDuck, clamp(amount))
  dip(g.crowdDuck, clamp(amount) * 0.25)
}

function slowmo(on) {
  state.slow = !!on
  if (!g) return
  glide(g.musicLp.frequency, on ? 420 : 20000, on ? 0.1 : 0.16)
  glide(g.crowdLp.frequency, on ? 600 : 20000, on ? 0.1 : 0.16)
}

/** The whole ground holds its breath: crowd and music drop away until it is let go. */
function hush(on) {
  if (!g) return
  glide(g.crowdVol.gain, state.sfx * (on ? 0.07 : 1), on ? 0.12 : 0.05)
  glide(g.musicVol.gain, musicLevel() * (on ? 0.12 : 1), on ? 0.12 : 0.3)
}

function followSwitch() { if (g) glide(g.musicVol.gain, musicLevel(), 0.03) }

function setVolumes({ music, sfx } = {}) {
  if (music !== undefined) { const v = clamp(music); setMusicOff(!v); if (v) state.music = v }     // the last level is kept for when it is switched on again
  if (sfx !== undefined) state.sfx = clamp(sfx)
  save()
  if (!g) return
  followSwitch()
  glide(g.sfxVol.gain, state.sfx, 0.03)
  glide(g.crowdVol.gain, state.sfx, 0.03)
}

function setMuted(m) {
  state.muted = !!m
  save()
  if (g) glide(g.mute.gain, state.muted ? 0 : 1, 0.02)
}

const wake = () => { if (g && g.ac.state !== 'running') quiet(() => g.ac.resume()?.catch?.(() => {})) }

/** Call inside a user gesture. */
function unlock() {
  if (!graph()) return
  wake()
  quiet(() => {      // iOS wants a source started inside the gesture
    const s = g.ac.createBufferSource()
    s.buffer = g.ac.createBuffer(1, 1, 22050)
    s.connect(g.ac.destination)
    s.start(0)
  })
}

export const audio = {
  unlock,
  load: (group) => load(group).catch(() => false),
  play: (name, opts) => quiet(() => play(name, opts || {})),
  startMatch: () => startMatch().catch(() => {}),
  stopMatch: () => quiet(stopMatch),
  setIntensity(x) { state.intensity = clamp(x); applyStems() },
  /** The over that decides a chase. */
  setLast(on) { if (state.last !== !!on) { state.last = !!on; applyStems(1.2) } },
  setFever(on) {
    if (state.fever === !!on) return
    state.fever = !!on
    applyStems(0.3)
  },
  setCrowd(x) { state.crowd = clamp(x); applyCrowd() },
  startMenu: () => startMenu().catch(() => {}),
  stopMenu: () => quiet(stopMenu),
  scene: (name) => scene(name).catch(() => {}),
  duck: (amount, seconds) => quiet(() => duck(amount, seconds)),
  hush: (on) => quiet(() => hush(on)),
  slowmo: (on) => quiet(() => slowmo(on)),
  setVolumes: (v) => quiet(() => setVolumes(v || {})),
  getVolumes: () => ({ music: musicLevel(), sfx: state.sfx }),
  setMuted: (m) => quiet(() => setMuted(m)),
  isMuted: () => state.muted,
  suspend: leavePage,
  resume: returnToPage,
}

export default audio
