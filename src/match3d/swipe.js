// A finger on the glass. Reads the middle of the swipe, not its first few millimetres, and never mistakes a slow swipe for a tap.
import { Stroke } from './stroke.js'
const deg = (x, up) => Math.atan2(x, up) * 180 / Math.PI
export const TOUCH = { on: 90, need: 150, typ: 1100, dist: 20, far: 70, hold: 55 }
export class Swipe {
  /** onSwipe(angle, speed, startedAt): speed 1 = a normal swipe. onTap(x, startedAt). hold: ms after which a still finger counts as a tap, 0 = only when it lifts. */
  constructor({ onSwipe, onTap, hold = () => 0 }) { Object.assign(this, { onSwipe, onTap, hold }); this.S = new Stroke((a, r, t) => { this.done = true; this.stop(); this.onSwipe(a, r, t) }, TOUCH) }
  down(t, x, y) { this.stop(); this.S.reset(); this.S.cool = 0; Object.assign(this, { on: true, done: false, t0: t, x0: x, y0: y, p: [t, x, y], far: 0, tm: t }); const h = this.hold(); if (h) this.tap = setTimeout(() => { if (this.on && !this.done && this.far < 10) { this.done = true; this.onTap(this.x0, this.t0) } }, h) }
  move(t, x, y) {
    if (!this.on || this.done) return; const p = this.p, ms = t - p[0]; this.far = Math.max(this.far, Math.hypot(x - this.x0, y - this.y0)); if (ms < 3) return
    if (this.far > 10) clearTimeout(this.tap); if (Math.hypot(x - p[1], y - p[2]) > .5) this.tm = t
    this.p = [t, x, y]; const dt = Math.min(ms, 60) / 1000; this.S.add(t, (x - p[1]) / dt / 1, (p[2] - y) / dt / 1, dt); if (this.done) return
    const s = this.S.s; if (s && s.d > TOUCH.far) return this.S.land(s)   // it has gone far enough: no need to wait for it to slow down
    clearTimeout(this.wait); if (s || this.S.back) this.wait = setTimeout(() => this.rest(), 45)
  }
  /** The finger stopped without lifting. */
  rest() { if (!this.on || this.done) return; const S = this.S, s = S.s, b = S.back; const best = b && (!s || b.pk > s.pk) ? b : s; if (best && best.d >= TOUCH.dist) S.land(best); else S.reset() }
  up(t, x, y) {
    if (!this.on) return; if (!this.done && x != null) this.move(t, x, y); this.on = false; this.stop(); if (this.done) return
    const S = this.S, s = S.s, b = S.back, best = b && (!s || b.pk > s.pk) ? b : s; if (best && best.d >= TOUCH.dist * .8) return S.land(best)
    const dx = this.p[1] - this.x0, dy = this.y0 - this.p[2], d = Math.hypot(dx, dy); this.done = true
    if (d >= 16) this.onSwipe(deg(dx, dy), .5, this.t0); else if (t - this.t0 < 420) this.onTap(this.x0, this.t0)
  }
  /** Is a finger busy swiping? Then the shake it gives the phone is not a swing. */
  busy(now) { return !!this.on && (now - this.t0 < 420 || now - this.tm < 160) }
  cancel() { this.on = false; this.stop() }
  stop() { clearTimeout(this.tap); clearTimeout(this.wait) }
}
