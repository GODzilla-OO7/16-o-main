// Reads a flick from the phone's motion sensors, a fingertip on the trackpad, or a two-finger scroll.
// Calls onFlick(angle, power, startedAt): 0 = straight, 90 = right, -90 = left, 180 = behind; startedAt is performance.now() at the first movement.
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isPhone = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
export const hasMotion = isPhone && typeof DeviceMotionEvent !== 'undefined'
const deg = (x, up) => Math.atan2(x, up) * 180 / Math.PI, ramp = (v, lo, mid, hi) => v < mid ? .80 + .20 * Math.max(0, (v - lo) / (mid - lo)) : 1 + .14 * Math.min(1, (v - mid) / (hi - mid))
export class Flick {
  /** opt: () => ({ motion, sense, flick, reverse }); armed: () => boolean, true only while a shot can be played. */
  constructor({ onFlick, armed, opt }) {
    Object.assign(this, { onFlick, armed, opt, motion: 'waiting', m: null, up: null, P: [], W: null })
    this.dm = e => this.shake(e); this.pm = e => this.glide(e); this.wh = e => this.wheel(e)
    addEventListener('pointermove', this.pm); addEventListener('wheel', this.wh, { passive: false })
    if (hasMotion && typeof DeviceMotionEvent.requestPermission !== 'function') addEventListener('devicemotion', this.dm)
  }
  /** iPhones only share motion after the player says yes. Must run inside a tap. */
  ask() {
    if (!hasMotion || this.asked || !this.opt().motion || typeof DeviceMotionEvent.requestPermission !== 'function') return
    this.asked = true; DeviceMotionEvent.requestPermission().then(r => { if (r === 'granted' && !this.dead) addEventListener('devicemotion', this.dm); else this.motion = 'denied' }).catch(() => { this.asked = false })
  }
  shake(e) {
    const G = e.accelerationIncludingGravity, A = e.acceleration; if (!G || G.x == null) return
    this.motion = 'ok'; if (!this.opt().motion) return
    const now = performance.now(), dt = Math.min(.05, (now - (this.last || now)) / 1000); this.last = now
    // Screen axes for any way of holding the phone. iPhones report every axis the other way round.
    const r = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, s = apple ? -1 : 1, turn = v => [s * (v.x * Math.cos(r) - v.y * Math.sin(r)), s * (v.x * Math.sin(r) + v.y * Math.cos(r)), s * v.z], g = turn(G)
    let a = A && A.x != null ? turn(A) : null; const rest = a ? g.map((v, i) => v - a[i]) : g, k = this.up ? (a ? .2 : .06) : 1; this.up = (this.up || rest).map((v, i) => v + (rest[i] - v) * k); a ||= g.map((v, i) => v - this.up[i])
    const n = Math.hypot(...this.up) || 1, u = this.up.map(v => v / n), f = Math.hypot(u[1], u[2]) || 1
    const x = a[0], away = (a[1] * u[2] - a[2] * u[1]) / f, lift = a[0] * u[0] + a[1] * u[1] + a[2] * u[2], y = away + lift * .6, size = Math.hypot(x, y)
    if (!this.armed()) { this.m = null; return }
    let m = this.m; if (!m) { if (size < 4.5) return; m = this.m = { t: now, x: 0, y: 0, pk: 0, still: now } }
    m.x += x * dt; m.y += y * dt; m.pk = Math.max(m.pk, size); if (size > 3) m.still = now; else if (now - m.still > 70) { this.m = null; return }
    const v = Math.hypot(m.x, m.y), need = 1 / Math.max(.4, this.opt().sense ?? 1)
    if (!m.go && v > .42 * need && m.pk > 9 * need) m.go = now
    if (m.go && (size < m.pk * .55 || now - m.go > 45)) { this.m = null; this.onFlick(deg(m.x, m.y), ramp(v / need, .42, 1, 2.2), m.t, 'motion') }
  }
  glide(e) {
    if (e.pointerType !== 'mouse' || e.buttons || !this.opt().flick) return
    const now = performance.now(), P = this.P; P.push([now, e.clientX, e.clientY]); while (P.length && now - P[0][0] > 90) P.shift()
    if (!this.armed()) { this.g = null; return } if (P.length < 2) return
    const a = P[0], dx = e.clientX - a[1], dy = e.clientY - a[2], d = Math.hypot(dx, dy), v = d / Math.max(8, now - a[0])
    if (!this.g) { if (d < 46 || v < .75) return; this.g = { t: a[0], x: a[1], y: a[2], v, at: now }; this.gt = setTimeout(() => this.land(), 40) } else this.g.v = Math.max(this.g.v, v)
    this.g.ex = e.clientX; this.g.ey = e.clientY
  }
  land() { const g = this.g; this.g = null; this.P.length = 0; if (g && this.armed()) this.onFlick(deg(g.ex - g.x, g.y - g.ey), ramp(g.v, .75, 2.2, 5), g.t, 'flick') }
  wheel(e) {
    if (e.target?.closest?.('.m3-sheet')) return
    e.preventDefault(); if (!this.opt().flick) return
    const now = performance.now(), k = e.deltaMode ? 16 : 1, live = this.armed(); let w = this.W; if (!w || now - w.last > 110) w = this.W = { t: now, x: 0, y: 0, ok: live }; w.last = now; if (!live || !w.ok || w.done) return
    const s = this.opt().reverse ? -1 : 1; w.x -= e.deltaX * k * s; w.y += e.deltaY * k * s; if (Math.hypot(w.x, w.y) < 60) return // fingers move with the page
    if (!w.go) { w.go = now; setTimeout(() => { w.done = true; if (this.armed()) this.onFlick(deg(w.x, w.y), ramp(Math.hypot(w.x, w.y) / Math.max(20, w.last - w.t), .8, 3, 8), w.t, 'flick') }, 40) }
  }
  dispose() { this.dead = true; clearTimeout(this.gt); removeEventListener('devicemotion', this.dm); removeEventListener('pointermove', this.pm); removeEventListener('wheel', this.wh) }
}
