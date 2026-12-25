// Reads a flick from the phone's motion sensors, a fingertip on the trackpad, or a two-finger scroll.
// Calls onFlick(angle, speed, startedAt, source): 0 = straight, 90 = right, -90 = left, 180 = behind; speed 1 = a normal flick; startedAt is performance.now() at the first movement.
import { Stroke } from './stroke.js'
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isPhone = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
export const hasMotion = isPhone && typeof DeviceMotionEvent !== 'undefined'
const deg = (x, up) => Math.atan2(x, up) * 180 / Math.PI
/** Phones disagree on the order and sign of the rotation axes. Gravity turns the opposite way to the phone, which gives the right one away. */
const ORDER = [r => [r.alpha, r.beta, r.gamma], r => [r.beta, r.gamma, r.alpha]]
/** When it really happened: events queue up while the game draws a frame. */
const when = e => { const n = performance.now(), t = e.timeStamp; return t > n - 400 && t <= n ? t : n }
/** Leaning the phone sets the spin. A few degrees either way are nothing; 34 is as much as it gets. home: how the player holds it when not leaning. */
export const tiltSpin = (lean, home = 0) => { const d = lean - Math.max(-25, Math.min(25, home)), a = Math.abs(d); return a < 6 ? 0 : Math.sign(d) * Math.min(1, .2 + .8 * (a - 6) / 28) }
/** The spin a bowled ball gets, -1 left to 1 right. set: what the screen shows. A clearly sideways flick wins over it. */
export function spinOf(ang, set, sure = 32) { const a = Math.abs(ang); if (a <= sure) return set || 0; const k = Math.sign(ang) * Math.min(1, .4 + .6 * (a - sure) / 48); return set && Math.sign(set) === Math.sign(k) ? Math.sign(k) * Math.max(Math.abs(k), Math.abs(set)) : k }
/** A phone is swung with the wrist: rolling it to a side, tipping its top away or back. In degrees a second, from real swings on a real phone.
 *  People roll about twice as fast as they tip, so a roll is scaled down to be judged alike. */
const ROLL = .55, PUSH = 115, SWING = { on: 90, need: 255, typ: 370, dist: 9, hold: 90, longest: 340, ripe: .5 }
class Gyro {
  constructor() { this.fit = [0, 0, 0, 0]; this.k = 0 }
  read(r, g, dt) {
    if (r?.alpha == null) return null; const p = this.g; this.g = g
    if (p && dt > .004) { const d = g.map((v, i) => (v - p[i]) / dt); ORDER.forEach((f, i) => { const w = f(r).map(v => v * Math.PI / 180), c = [-(w[1] * p[2] - w[2] * p[1]), -(w[2] * p[0] - w[0] * p[2]), -(w[0] * p[1] - w[1] * p[0])], n = Math.hypot(...c) * Math.hypot(...d); if (n > 40) { const q = (c[0] * d[0] + c[1] * d[1] + c[2] * d[2]) / n; this.fit[i * 2] = this.fit[i * 2] * .985 + q; this.fit[i * 2 + 1] = this.fit[i * 2 + 1] * .985 - q } }); const b = this.fit.indexOf(Math.max(...this.fit)); if (this.fit[b] > this.fit[this.k] + 4) this.k = b }
    const s = this.k % 2 ? -1 : 1; return ORDER[this.k >> 1](r).map(v => s * v * Math.PI / 180)
  }
}
const gy = new Gyro()   // what it learns about this phone holds for every match
export class Flick {
  /** opt: () => ({ motion, flick, reverse }); armed: () => boolean, true only while a flick means something. */
  constructor({ onFlick, armed, opt, busy = () => false }) {
    this.busy = busy
    Object.assign(this, { onFlick, armed, opt, motion: 'waiting', up: null, W: null, gy, tilts: [] })
    this.M = new Stroke((a, r, t, end) => this.onFlick(this.aim(t, end), r, t, 'motion'), SWING); this.hist = []
    this.G = new Stroke((a, r, t) => this.onFlick(a, r, t, 'flick'), { on: 250, need: 600, typ: 2200, dist: 36, far: 130, hold: 60 })
    this.dm = e => this.shake(e); this.pm = e => this.glide(e); this.wh = e => this.wheel(e)
    addEventListener('pointermove', this.pm); addEventListener('wheel', this.wh, { passive: false })
    if (hasMotion && typeof DeviceMotionEvent.requestPermission !== 'function') addEventListener('devicemotion', this.dm)
  }
  /** iPhones only share motion after the player says yes. Must run inside a tap. */
  ask() {
    if (!hasMotion || this.asked || !this.opt().motion || typeof DeviceMotionEvent.requestPermission !== 'function') return
    this.asked = true; DeviceMotionEvent.requestPermission().then(r => { if (r === 'granted' && !this.dead) addEventListener('devicemotion', this.dm); else this.motion = 'denied' }).catch(() => { this.asked = false })
  }
  /** Follows how the wrist turns the phone, whichever way it is held. */
  shake(e) {
    const G = e.accelerationIncludingGravity, A = e.acceleration; if (!G || G.x == null) return
    this.motion = 'ok'; if (!this.opt().motion) return
    const now = when(e), dt = Math.min(.05, (now - (this.last || now)) / 1000); this.last = now; if (dt <= 0) return
    // Screen axes for any way of holding the phone. iPhones report acceleration the other way round.
    const r = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, s = apple ? -1 : 1, turn = (v, k = s) => [k * (v[0] * Math.cos(r) - v[1] * Math.sin(r)), k * (v[0] * Math.sin(r) + v[1] * Math.cos(r)), k * v[2]], g = turn([G.x, G.y, G.z])
    let a = A && A.x != null ? turn([A.x, A.y, A.z]) : null; const rest = a ? g.map((v, i) => v - a[i]) : g, k = this.up ? (a ? .2 : .06) : 1; this.up = (this.up || rest).map((v, i) => v + (rest[i] - v) * k); a ||= g.map((v, i) => v - this.up[i])
    const wd = this.gy.read(e.rotationRate, a && A ? [s * (G.x - A.x), s * (G.y - A.y), s * (G.z - A.z)] : [s * G.x, s * G.y, s * G.z], dt), w = wd ? turn(wd, 1) : [0, 0, 0]; this.log?.(now, [G.x, G.y, G.z, A?.x, A?.y, A?.z, e.rotationRate?.alpha, e.rotationRate?.beta, e.rotationRate?.gamma, screen.orientation?.angle ?? window.orientation ?? 0])
    const n = Math.hypot(...this.up) || 1, u = this.up.map(v => v / n), f = Math.hypot(u[1], u[2]) || 1; this.tilts.push([now, Math.atan2(-u[0], f) * 180 / Math.PI]); while (now - this.tilts[0][0] > 700) this.tilts.shift()
    if (!this.armed() || this.busy(now)) { this.M.reset(); this.hist.length = 0; return }
    // Right: the wrist rolls the right edge down, or the whole phone sweeps round to the right; a sweep shows on two axes, so it is taken apart from the roll. Forward: the top tips away. The hand's push to and from the player says the same as the tip.
    const D = 180 / Math.PI, q = this.opt().sense ?? 1, side = (w[1] - w[2] * (1 + Math.abs(u[1])) / Math.max(.4, Math.abs(u[2]))) * D, fwd = -w[0] * D; this.hist.push([now, side * dt, fwd * dt, a[2] * dt]); while (now - this.hist[0][0] > 900) this.hist.shift()
    this.M.add(now, side * ROLL * q, fwd * q, dt); this.M.idle(now)
  }
  /** Which way the whole swing went, from how far the phone turned between its first and last movement. */
  aim(t0, t1) { let x = 0, y = 0, z = 0; for (const [t, a, b, c] of this.hist) if (t > t0 && t <= t1) { x += a; y += b; z += c } return deg(x, y - z * PUSH) }
  /** How far the phone leans to one side, in degrees: + when its right edge is the lower one. Works flat, upright and anything between, and on every phone, because it only asks which way is down. at: just before that moment. */
  lean(at) { const L = this.tilts; if (!L.length) return 0; if (at == null) return L[L.length - 1][1]; let v = L[0][1]; for (const [t, d] of L) if (t <= at) v = d; return v }
  glide(e) {
    if (e.pointerType !== 'mouse' || e.buttons || !this.opt().flick) return; const all = e.getCoalescedEvents?.(); if (all?.length > 1) return all.forEach(q => this.track(q)); this.track(e)
  }
  track(e) {
    const now = when(e), p = this.p; this.p = [now, e.clientX, e.clientY]; if (!this.armed()) return this.G.reset(); if (!p) return
    const ms = now - p[0]; if (ms > 60) { this.G.s = null; return } const q = (this.acc ||= [0, 0, 0]); q[0] += e.clientX - p[1]; q[1] += p[2] - e.clientY; q[2] += ms; if (q[2] < 5) return   // events can arrive in bursts
    this.G.add(now, q[0] / q[2] * 1000, q[1] / q[2] * 1000, q[2] / 1000); this.acc = null; clearTimeout(this.gt); this.gt = setTimeout(() => this.rest(), 40)
  }
  /** The pointer stopped: a clear flick counts at once, a weak one waits in case it was only the pull-back. */
  rest() {
    if (this.dead || !this.armed()) return; const G = this.G, s = G.s, now = performance.now(); if (s && !G.back && s.pk > G.typ * .75 && s.d >= G.dist) return G.land(s)
    if (s) { G.keep(s, now); G.s = null } if (G.back) { G.idle(now); if (G.back) this.gt = setTimeout(() => this.rest(), 24) }
  }
  wheel(e) {
    if (e.target?.closest?.('.m3-sheet:not(.teach)')) return
    e.preventDefault(); if (!this.opt().flick) return
    const now = when(e), k = e.deltaMode ? 16 : 1, live = this.armed(); let w = this.W; if (!w || now - w.last > 110) w = this.W = { t: now, x: 0, y: 0, X: 0, Y: 0, ok: live }; w.last = now; if (!live || !w.ok || w.done) return
    const s = this.opt().reverse ? -1 : 1, x = -e.deltaX * k * s, y = e.deltaY * k * s, v = Math.hypot(x, y); w.x += x; w.y += y; w.X += x * v; w.Y += y * v; if (Math.hypot(w.x, w.y) < 60) return // fingers move with the page
    if (!w.go) { w.go = now; setTimeout(() => { w.done = true; if (this.armed()) this.onFlick(deg(w.X, w.Y), Math.hypot(w.x, w.y) / Math.max(20, w.last - w.t) / 3, w.t, 'flick') }, 45) }
  }
  dispose() { this.dead = true; clearTimeout(this.gt); removeEventListener('devicemotion', this.dm); removeEventListener('pointermove', this.pm); removeEventListener('wheel', this.wh) }
}
