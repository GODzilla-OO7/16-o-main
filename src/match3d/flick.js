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
  constructor({ onFlick, armed, opt }) {
    Object.assign(this, { onFlick, armed, opt, motion: 'waiting', up: null, W: null, v: [0, 0], gy, tw: [] })
    this.M = new Stroke((a, r, t) => this.onFlick(a, r, t, 'motion'), { on: .35, need: .5, typ: 2.4, dist: .03, hold: 70 })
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
  /** Follows the speed of the phone's top edge, as if it were the end of a bat: how the hand moves plus how the wrist turns. */
  shake(e) {
    const G = e.accelerationIncludingGravity, A = e.acceleration; if (!G || G.x == null) return
    this.motion = 'ok'; if (!this.opt().motion) return
    const now = when(e), dt = Math.min(.05, (now - (this.last || now)) / 1000); this.last = now; if (dt <= 0) return
    // Screen axes for any way of holding the phone. iPhones report acceleration the other way round.
    const r = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, s = apple ? -1 : 1, turn = (v, k = s) => [k * (v[0] * Math.cos(r) - v[1] * Math.sin(r)), k * (v[0] * Math.sin(r) + v[1] * Math.cos(r)), k * v[2]], g = turn([G.x, G.y, G.z])
    let a = A && A.x != null ? turn([A.x, A.y, A.z]) : null; const rest = a ? g.map((v, i) => v - a[i]) : g, k = this.up ? (a ? .2 : .06) : 1; this.up = (this.up || rest).map((v, i) => v + (rest[i] - v) * k); a ||= g.map((v, i) => v - this.up[i])
    const wd = this.gy.read(e.rotationRate, a && A ? [s * (G.x - A.x), s * (G.y - A.y), s * (G.z - A.z)] : [s * G.x, s * G.y, s * G.z], dt), w = wd ? turn(wd, 1) : [0, 0, 0]; if (wd) { this.tw.push([now, wd[1] * dt]); while (now - this.tw[0][0] > 700) this.tw.shift() }
    const n = Math.hypot(...this.up) || 1, u = this.up.map(v => v / n), f = Math.hypot(u[1], u[2]) || 1, lift = a[0] * u[0] + a[1] * u[1] + a[2] * u[2], ax = a[0], ay = (a[1] * u[2] - a[2] * u[1]) / f + lift * .6
    const still = Math.hypot(ax, ay) < 1.2 && Math.hypot(...w) < .6, K = Math.exp(-dt / (still ? .05 : .4)); this.v = [this.v[0] * K + ax * dt, this.v[1] * K + ay * dt]
    if (!this.armed()) { this.M.reset(); this.v = [0, 0]; return }
    const q = this.opt().sense ?? 1; this.M.add(now, (this.v[0] - (w[2] + w[1]) * .17) * q, (this.v[1] - w[0] * .17) * q, dt); this.M.idle(now)
  }
  /** How far the wrist turned the phone, like a doorknob, since just before t0: -1 left, 1 right. */
  twist(t0) { return -this.tw.reduce((s, [t, a]) => s + (t > t0 - 90 ? a : 0), 0) / 1.2 }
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
