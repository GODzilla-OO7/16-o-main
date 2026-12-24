// The heart of every flick control. Fed with a velocity over time, it finds the one movement the player meant:
// a small pull-back before the flick is skipped, and the fast middle of the movement decides the direction.
const deg = (x, up) => Math.atan2(x, up) * 180 / Math.PI, wrap = a => ((a + 540) % 360 + 360) % 360 - 180
export class Stroke {
  /** on: speed where a movement begins; need: slowest flick; typ: a normal flick; dist: shortest flick; hold: ms to wait for a faster answer to a weak movement; few: works with few samples (cameras); ripe: how far the speed must fall from its peak before the direction is settled. */
  constructor(fire, o) { Object.assign(this, { hold: 80, longest: 260, far: 1e9, few: false, ripe: .9 }, o); this.fire = fire; this.cool = 0; this.s = this.back = null }
  reset() { this.s = this.back = null }
  /** t in ms, vx to the right, vy forward, dt in seconds. */
  add(t, vx, vy, dt) {
    if (t < this.cool) return; const v = Math.hypot(vx, vy), b = this.back; let s = this.s
    if (b && t > b.due && !s && v < this.on) return this.land(b)
    if (s && v > this.on * .7 && vx * s.dx + vy * s.dy < -.2 * v * Math.hypot(s.dx, s.dy)) { this.keep(s, t); s = this.s = null; if (this.back) this.back.due = t + this.hold }   // turned round: that was the pull-back
    if (!s) { if (v < this.on) return; s = this.s = { t: t - dt * 1000, X: 0, Y: 0, dx: 0, dy: 0, pk: 0, n: 0, d: 0 } }
    const w = v * v; s.X += vx * w * dt; s.Y += vy * w * dt; s.dx += vx * dt; s.dy += vy * dt; s.d = Math.hypot(s.dx, s.dy); s.n++; s.pk = Math.max(s.pk, v); s.end = t
    const past = s.d > this.far || (this.few ? s.d > this.dist * 2 || v < s.pk * .8 : s.n > 3 && v < s.pk * this.ripe), sure = this.back ? s.pk > this.back.pk * 1.2 : s.pk > this.typ * .75   // after a pull-back only something clearly faster counts, so the hand coming home does not
    if (s.pk >= this.need && s.d >= this.dist && past && sure) return this.land(s)
    if (v < s.pk * .45 || t - s.t > this.longest) { this.keep(s, t); this.s = null }
  }
  keep(s, t) { if (s.pk >= this.need && s.d >= this.dist && !(this.back && this.back.pk > s.pk)) { s.due = t + this.hold; this.back = s } }
  /** Nothing new came in: settle a weak flick that was waiting. */
  idle(t) { const b = this.back; if (b && t > b.due && !this.s) this.land(b) }
  /** The hand blurred out of sight in mid-flick: trust what was seen. */
  lost(t) { const s = this.s; if (s && s.d >= this.dist && s.pk > this.typ * .75 && !this.back) return this.land(s); this.idle(t) }
  land(s) { this.reset(); this.cool = s.end + 360; this.fire(deg(s.X, s.Y), s.pk / this.typ, s.t, s.end) }
}
/** How hard: .80 soft, 1 normal, 1.14 as hard as it gets. r = speed next to the player's normal flick. */
export const power = r => r < 1 ? .8 + .2 * Math.max(0, (r - .45) / .55) : 1 + .14 * Math.min(1, (r - 1) / .8)
/** Turns the four measured directions (up, right, down, left) into a correction. null when they cannot be told apart. */
export function learn(marks) {
  const m = marks.map(L => deg(L.reduce((s, a) => s + Math.sin(a * Math.PI / 180), 0), L.reduce((s, a) => s + Math.cos(a * Math.PI / 180), 0)))
  for (const s of [1, -1]) if (m.every((a, i) => { const g = wrap((m[(i + 1) % 4] - a) * s); return g > 35 && g < 165 })) return { m: m.map(a => Math.round(a)), s }
  return null
}
export function correct(ang, cal) {
  if (!cal?.m) return ang; const { m, s } = cal
  for (let i = 0; i < 4; i++) { const gap = ((m[(i + 1) % 4] - m[i]) * s % 360 + 360) % 360, k = ((ang - m[i]) * s % 360 + 360) % 360; if (k <= gap) return wrap(i * 90 + 90 * k / gap) }
  return ang
}
