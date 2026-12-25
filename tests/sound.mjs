// Checks how the game's sound behaves around the phone and the page, with a stand-in for Web Audio.
//   node tests/sound.mjs
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

// No media elements for sound anywhere: they ignore silent mode and stay on the lock screen.
const root = new URL('..', import.meta.url).pathname
const walk = (d) => readdirSync(d).flatMap((n) => { const f = join(d, n); return statSync(f).isDirectory() ? walk(f) : /\.jsx?$/.test(f) ? [f] : [] })
for (const f of walk(join(root, 'src'))) assert(!/new Audio\(|<audio[\s>]|createElement\(['"]audio/.test(readFileSync(f, 'utf8').replace(/^\s*(\*|\/\/|\/\*).*$/gm, '')), `${f} uses an audio element`)

// ── Stand-ins ──
let now = 0, gesture = false
const made = [], live = []          // contexts; sources that are sounding
const param = (v = 0) => ({ value: v, setValueAtTime(x) { this.value = x }, setTargetAtTime(x) { this.value = x }, cancelScheduledValues() {} })
const node = (o = {}) => ({ to: null, connect(t) { this.to = t; return t }, disconnect() {}, ...o })
class Ctx {
  constructor() { this.state = 'suspended'; this.sampleRate = 48000; this.destination = node({ end: true }); this.t0 = now; made.push(this); if (gesture) this.resume() }
  get currentTime() { return now - this.t0 }
  resume() { if (this.state === 'closed') return Promise.reject(new Error('closed')); if (gesture) { this.state = 'running'; this.onstatechange?.() } return Promise.resolve() }
  close() { this.state = 'closed'; return Promise.resolve() }
  createGain() { return node({ gain: param(1) }) }
  createBiquadFilter() { return node({ frequency: param(), Q: param() }) }
  createDynamicsCompressor() { return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }) }
  createStereoPanner() { return node({ pan: param() }) }
  createBuffer() { return { getChannelData: () => new Float32Array(400), duration: 0.01, sampleRate: 48000 } }
  createBufferSource() {
    const ac = this
    return node({ ac, playbackRate: param(1), start(when, off = 0) { assert(ac.state !== 'closed'); assert(off >= 0); this.when = when; this.off = off; live.push(this) }, stop(at) { this.end = at ?? ac.currentTime } })
  }
}
class Off { decodeAudioData(d) { return Promise.resolve({ name: d.name, duration: 123.7, sampleRate: 44100, getChannelData: () => new Float32Array(4000).fill(0.1) }) } }
const heard = () => live.filter((s) => s.loop && s.ac.state === 'running' && (s.end === undefined || s.end > s.ac.currentTime) && level(s) > 0.0005).map((s) => s.buffer.name)
const level = (s) => { let v = 1, n = s.to; while (n && !n.end) { if (n.gain) v *= n.gain.value; n = n.to } return v }

const on = {}, doc = { hidden: false }, add = (t, f) => (on[t] ||= []).push(f), store = new Map(), session = { type: 'auto' }
const fire = (t) => (on[t] || []).forEach((f) => f({}))
const manifest = JSON.parse(readFileSync(join(root, 'public/audio/manifest.json'), 'utf8'))
Object.assign(globalThis, {
  window: globalThis, AudioContext: Ctx, OfflineAudioContext: Off, addEventListener: add,
  document: Object.assign(doc, { addEventListener: add }),
  localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
  fetch: async (u) => { const f = join(root, 'public', u); statSync(f); return { ok: true, json: async () => manifest, arrayBuffer: async () => ({ name: u.split('/').pop().split('.')[0] }) } },
})
Object.defineProperty(globalThis, 'navigator', { value: { audioSession: session }, configurable: true })
const wait = (ms = 20) => new Promise((r) => setTimeout(r, ms))
const tap = async (f = () => {}) => { gesture = true; f(); fire('touchend'); fire('click'); gesture = false; await wait() }
const hide = () => { doc.hidden = true; fire('visibilitychange') }, show = () => { doc.hidden = false; fire('visibilitychange') }
const pass = (s) => { now += s }

const E = await import('../src/utils/audioEngine.js'), { audio } = await import('../src/match3d/audio.js')

assert.equal(session.type, 'ambient', 'asks for sound that obeys silent mode')

await tap(() => E.startMusic()); pass(1)
assert.deepEqual(heard(), ['lobby'])
assert.equal(level(live.find((s) => s.buffer.name === 'lobby')), 0.45, 'volume setting is applied')

// Leaving: everything closes, nothing can start, nothing restarts by itself.
pass(30); hide()
assert.deepEqual(heard(), []); assert(made.every((c) => c.state === 'closed')); assert.equal(E.getAudioContext(), null)
const n = made.length
await tap(() => { E.playBtnClick(); E.playTickClick(); audio.play('ui_tap'); audio.unlock() })
assert.equal(made.length, n, 'nothing opens a context while hidden')

// Coming back: sound returns at the first touch, from where it was.
show(); await tap(); pass(1)
assert.deepEqual(heard(), ['lobby'])
assert(Math.abs(live.at(-1).off - 31) < 0.01 || live.some((s) => s.buffer?.name === 'lobby' && Math.abs(s.off - 31) < 0.01), 'carries on from its place')
assert.equal(session.type, 'ambient')

// Closing the tab for good.
fire('pagehide'); assert.deepEqual(heard(), []); fire('pageshow'); await tap(); pass(1)

// Into a career scene, the same mood again, and a match: one piece of music at a time.
await tap(() => audio.scene('warm')); pass(9); assert.deepEqual(heard(), ['scene_warm'])
E.startMusic(); await wait(); audio.scene('warm'); await wait(); pass(9); assert.deepEqual(heard(), ['scene_warm'])
audio.scene(null); await tap(() => audio.startMatch()); await wait(60); pass(9)
assert(!heard().some((x) => /scene|lobby/.test(x))); assert(heard().includes('match_base') && heard().includes('crowd_loop'))

// Hidden in a match: the layers come back together, in step.
audio.setIntensity(0.8); pass(4); audio.suspend(); hide(); assert.deepEqual(heard(), [])
show(); audio.resume(); await wait(950); assert.equal(made.at(-1).state, 'suspended', 'no gesture yet on this stand-in')
await tap(); pass(3)
const stems = live.filter((s) => s.ac === made.at(-1) && /^match_/.test(s.buffer?.name))
assert.equal(stems.length, 3); assert.equal(new Set(stems.map((s) => s.when)).size, 1); assert.equal(new Set(stems.map((s) => s.off.toFixed(4))).size, 1)
assert(heard().includes('match_tension'))

// A match that finishes loading while the page is hidden starts on return, not before.
audio.stopMatch(); pass(9); await tap(() => { audio.startMatch(); hide() }); await wait(60); assert.deepEqual(heard(), [])
show(); await tap(); pass(3); assert(heard().includes('match_base'))
// One that ended while hidden stays ended.
hide(); audio.stopMatch(); show(); await tap(); pass(3); assert.deepEqual(heard(), [])

// The music switch holds everywhere, and the effects level covers the clicks.
E.setMusicOff(true); await tap(() => audio.startMatch()); await wait(60); pass(3)
assert.deepEqual(heard().filter((x) => /^(match|fever)/.test(x)), []); assert.equal(audio.getVolumes().music, 0)
audio.setVolumes({ music: 0.5 }); assert(!E.isMusicOff()); assert(heard().includes('match_base'))
audio.setVolumes({ sfx: 0 }); const c = live.length; await tap(() => { E.playBtnClick(); E.playTickClick() }); await wait(); assert.equal(live.length, c)
console.log('Sound checks passed')
process.exit(0)
