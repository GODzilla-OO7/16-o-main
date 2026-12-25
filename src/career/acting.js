// Acting for story scenes: poses, gestures and moods laid over the cricketer's clips. Hands and feet are placed by reach,
// so any model with the same joint names can play every part. If the cast has its own clip for a pose, that clip is used instead.
import * as THREE from 'three'
import { clipInfo } from '../match3d/cast.js'
const V = (x, y, z) => new THREE.Vector3(x, y, z), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), a = V(), b = V(), c = V(), d = V(), e = V(), f = V(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1)
const sm = k => k * k * (3 - 2 * k), S = Math.sin
/** Poses. r / l: where that hand goes, in metres from the feet, facing +z (the actor's right is -x). er / el: which way the elbow points.
 *  p, y, t: head down, turned, tilted. s: spine bent forward. sy: chest turned. sit: seat height. clip: body underneath. */
export const POSES = {
  idle: {}, listen: { p: .03 }, hips: { r: [-.21, 1.00, .10], l: [.21, 1.00, .10], er: [-1, 0, -.35], el: [1, 0, -.35], p: -.04 }, folded: { r: [.055, 1.215, .215], l: [-.055, 1.165, .245], er: [-.8, -.5, .2], el: [.8, -.5, .2], p: .02, s: -.03 },
  sad: { p: .42, s: .12, r: [-.2, .84, .12], l: [.2, .84, .12] }, worry: { p: .16, r: [-.02, 1.47, .16], er: [-.7, -.8, .3], l: [-.08, 1.14, .23], el: [.8, -.5, .1], s: .05 }, think: { p: .1, t: .08, r: [-.03, 1.45, .15], er: [-.6, -.9, .3] },
  angry: { p: .08, s: .13, r: [-.29, 1.22, .46], er: [-.8, -.6, 0], l: [.24, .92, .1] }, shock: { p: -.12, s: -.12, r: [-.13, 1.66, .06], l: [.13, 1.66, .06], er: [-1, .1, .1], el: [1, .1, .1] }, cry: { p: .5, s: .2, r: [-.045, 1.57, .15], l: [.045, 1.57, .15], er: [-.7, -.6, .4], el: [.7, -.6, .4] },
  heart: { p: .06, r: [.05, 1.30, .17], er: [-.8, -.5, .2] }, phone: { r: [-.125, 1.53, .15], er: [-.45, -1, .25], p: .05, t: -.07 }, text: { r: [-.05, 1.22, .33], l: [.06, 1.20, .33], er: [-.7, -.8, 0], el: [.7, -.8, 0], p: .42 }, mic: { r: [-.02, 1.37, .23], er: [-.7, -.8, .1], p: -.02 },
  point: { r: [-.27, 1.27, .50], er: [-.6, -.8, 0] }, open: { r: [-.36, 1.12, .36], l: [.36, 1.12, .36], er: [-.6, -.8, -.2], el: [.6, -.8, -.2] }, joy: { r: [-.33, 1.86, .12], l: [.33, 1.86, .12], er: [-1, 0, 0], el: [1, 0, 0], p: -.2 }, wave: { r: [-.42, 1.92, .10], er: [-1, -.2, 0], p: -.1 },
  hold: { r: [-.14, 1.12, .31], l: [.14, 1.12, .31], er: [-.8, -.7, 0], el: [.8, -.7, 0], p: .26 }, shake: { r: [-.06, 1.08, .46], er: [-.6, -.9, 0] }, hug: { r: [.10, 1.38, .36], l: [-.12, 1.18, .34], er: [-1, -.1, .2], el: [1, -.1, .2], p: .12, t: .2, s: .08 }, drive: { r: [-.21, 1.08, .40], l: [.21, 1.08, .40], er: [-.8, -.7, 0], el: [.8, -.7, 0], sit: .56 },
  sit: { sit: .5, r: [-.15, .66, .36], l: [.15, .66, .36], er: [-1, -.2, -.2], el: [1, -.2, -.2], s: .10 }, slump: { sit: .5, r: [-.07, .60, .46], l: [.07, .60, .46], er: [-1, .1, 0], el: [1, .1, 0], s: .42, p: .3 }, lie: { lie: 1, p: -.1 }, salute: { r: [-.1, 1.68, .15], er: [-1, .2, 0] }, cup: { r: [-.17, 1.93, .12], l: [.17, 1.93, .12], er: [-1, .1, .1], el: [1, .1, .1], p: -.3 },
  floor: { sit: .13, r: [-.12, .50, .40], l: [.12, .50, .40], er: [-1, .1, 0], el: [1, .1, 0], s: .3, p: .3 }, stitch: { sit: .5, r: [-.045, 1.02, .34], l: [.06, 1.0, .33], er: [-.9, -.6, 0], el: [.9, -.6, 0], p: .42, s: .12 }, ball: { r: [-.1, 1.26, .34], er: [-.7, -.8, 0], p: .2 }, sweep: { r: [-.1, 1.1, .34], l: [.06, .92, .36], er: [-.8, -.6, 0], el: [.8, -.6, 0], p: .22, s: .1 }, tie: { p: .3, s: .25, r: [-.05, 1.00, .42], l: [.05, 1.00, .42] }, pray: { r: [-.015, 1.33, .22], l: [.015, 1.33, .22], er: [-.9, -.4, 0], el: [.9, -.4, 0], p: .3 },
}
const KEYS = ['p', 'y', 't', 's', 'sy', 'sit', 'lie']
/** Moves one actor through the poses. `set(pose, { talk })` starts a change; `update` runs after actor.pose(). */
export class Acting {
  constructor(actor, seed = 1) { this.a = actor; this.seed = seed; this.v = { p: 0, y: 0, t: 0, s: 0, sy: 0, sit: 0, lie: 0, wr: 0, wl: 0, r: V(-.2, .9, .1), l: V(.2, .9, .1), er: V(-1, -.4, 0), el: V(1, -.4, 0) }; this.pose = 'idle'; this.talk = 0; this.t = 0; this.look = null; this.gaze = 0; this.pitch = 0 }
  set(pose, { talk = false, snap = false } = {}) { this.pose = POSES[pose] ? pose : 'idle'; this.talk = talk ? 1 : 0; this.line = (this.line || 0) + 1; if (snap) this.snap = true }
  /** Rotate a bone by a rotation given in body space. */
  rot(B, r) { this.a.body.getWorldQuaternion(q2); r.premultiply(q2); q3.copy(q2).invert(); r.multiply(q3); B.parent.getWorldQuaternion(q2); q3.copy(q2).invert(); B.quaternion.premultiply(q2).premultiply(r).premultiply(q3); B.updateMatrixWorld(true) }
  /** Reach: bend two bones so the end lands on `to` (in body space), elbow or knee towards `pole`. w blends from the clip. */
  reach(up, lo, end, to, pole, w) {
    const { a: A } = this, B = n => A.bones[A.ix[n]], U = B(up), L = B(lo), E = B(end), at = (n, o) => A.body.worldToLocal(n.getWorldPosition(o)); A.body.updateMatrixWorld(true)
    at(U, a); at(L, b); at(E, c); const l1 = a.distanceTo(b), l2 = b.distanceTo(c), goal = V().copy(c).lerp(to, w); d.copy(goal).sub(a); const D = Math.max(Math.abs(l1 - l2) * 1.05, Math.min(d.length(), (l1 + l2) * .998)); d.normalize(); goal.copy(a).addScaledVector(d, D)
    e.copy(b).sub(a).normalize().lerp(pole, w); e.addScaledVector(d, -e.dot(d)).normalize(); const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), elbow = V().copy(a).addScaledVector(d, x).addScaledVector(e, h)
    this.rot(U, q1.setFromUnitVectors(d.copy(b).sub(a).normalize(), e.copy(elbow).sub(a).normalize())); at(L, b); at(E, c); this.rot(L, q1.setFromUnitVectors(d.copy(c).sub(b).normalize(), e.copy(goal).sub(b).normalize()))
  }
  /** Turn a bone about an axis of the body. */
  turn(n, axis, r) { if (Math.abs(r) > 1e-4) this.rot(this.a.bones[this.a.ix[n]], q1.setFromAxisAngle(axis, r)) }
  update(dt) {
    this._g ||= V(); this.t += dt; const t = this.t + this.seed * 7.3, P = POSES[this.pose], v = this.v, k = this.snap ? 1 : 1 - Math.exp(-dt * 6.5), mv = (o, to) => o + (to - o) * k; this.snap = false
    for (const n of KEYS) v[n] = mv(v[n], P[n] || 0)
    const g = this.talk, G = S(t * 1.9 + this.line) * .5 + S(t * 3.1) * .5, beat = Math.max(0, S(t * 1.15 + this.line * 2)) // talking hands: come up, open, settle
    let R = P.r, L = P.l, ER = P.er, EL = P.el, wr = R ? 1 : 0, wl = L ? 1 : 0; const free = g && !P.r && !P.sit && !this.own
    if (free) { const up = sm(beat); R = [-.22 - .05 * G, 1.0 + .16 * up + .03 * G, .24 + .13 * up]; wr = .25 + .75 * up; if (this.line % 3 === 0) { L = [.22 - .05 * G, 1.0 + .15 * up - .03 * G, .24 + .12 * up]; wl = wr } }
    if (R) { v.r.lerp(a.fromArray(R), k); v.er.lerp(a.fromArray(ER || [-.7, -.8, -.2]), k) } if (L) { v.l.lerp(a.fromArray(L), k); v.el.lerp(a.fromArray(EL || [.7, -.8, -.2]), k) } v.wr = mv(v.wr, wr); v.wl = mv(v.wl, wl)
    const A = this.a, bones = A.bones, root = bones[0]; if (v.lie > .5) { A.body.rotation.set(-Math.PI / 2, 0, 0) }
    // Seat: hips drop, feet stay on the floor in front
    if (v.sit > .02) { const y0 = root.position.y, seat = (v.sit + .11) / A.s; root.position.y = y0 + (seat - y0) * Math.min(1, v.sit / (P.sit || .5)); root.position.z -= .02; root.updateMatrixWorld(true); const w = Math.min(1, v.sit / Math.min(.45, P.sit || .45)); for (const [s, x] of [['l', .11], ['r', -.11]]) { this._g.set(x + root.position.x, .10, root.position.z + .43); this.reach(`thigh_${s}`, `calf_${s}`, `foot_${s}`, this._g.clone(), V(x * .6, .5, 1), w) } }
    this.turn('spine_02', X, v.s + S(t * 1.35) * .012 + (g ? .03 * S(t * 1.7) : 0)); this.turn('spine_03', Y, v.sy + (g ? .05 * S(t * .9 + this.line) : 0))
    // Eyes and head: towards whoever they are listening to
    let yaw = 0, pit = 0; if (this.look && v.lie < .5) { a.copy(this.look); A.root.worldToLocal(a); yaw = Math.max(-.38, Math.min(.38, Math.atan2(a.x, a.z))); pit = Math.max(-.25, Math.min(.3, -(a.y - 1.62) / Math.hypot(a.x, a.z))) } this.gaze += (yaw * (1 - Math.min(1, v.p * 1.6)) - this.gaze) * (1 - Math.exp(-dt * 5)); this.pitch += (pit - this.pitch) * k
    const nod = g ? .055 * S(t * 4.3) * (S(t * .8) > -.2 ? 1 : 0) + .03 * S(t * 2.1) : .03 * Math.max(0, S(t * 1.1)) * Math.max(0, S(t * 5)), sway = g ? .05 * S(t * 1.3 + 1) : .02 * S(t * .7)
    for (const n of ['neck_01', 'head']) { this.turn(n, Y, (this.gaze + v.y + sway) * .5); this.turn(n, X, (v.p + this.pitch + nod) * .5); this.turn(n, Z, (v.t + (g ? .03 * S(t * 1.6) : 0)) * .5) }
    const jit = g || this.pose === 'angry' ? .02 : .004, hand = (o, s) => this._g.copy(o).add(a.set(jit * S(t * 3.7 + s), jit * S(t * 4.4 + s * 2), jit * S(t * 3.1 + s))) ; const drop = v.sit > .02 && !['sit', 'slump', 'drive', 'floor', 'stitch'].includes(this.pose) ? v.sit : 0
    if (this.pose === 'wave') v.r.x = -.42 + .13 * S(this.t * 9); if (this.pose === 'angry' && g) v.r.z = .46 + .07 * S(this.t * 7); if (this.pose === 'joy') v.r.y = v.l.y = 1.84 + .05 * S(this.t * 8)
    if (v.wr > .02) { hand(v.r, 1); this._g.y -= drop; this.reach('upperarm_r', 'lowerarm_r', 'hand_r', this._g.clone(), v.er, v.wr) } if (v.wl > .02) { hand(v.l, 2); this._g.y -= drop; this.reach('upperarm_l', 'lowerarm_l', 'hand_l', this._g.clone(), v.el, v.wl) }
  }
}
/** When the cast has its own acting clips (s_talk, s_call ...), a pose uses them and the reaching above rests. Sitting, props and the rest stay as they are. */
const CLIP = { listen: 's_listen', phone: 's_call', text: 's_phone', worry: 's_worry', joy: 's_joy', angry: 's_anger', shake: 's_handshake', hug: 's_hug' }, has = n => { try { return !!clipInfo(n) } catch { return false } }
export const acts = () => has('s_stand')
export const clipFor = (pose, talk, n) => { const c = talk && pose === 'idle' ? ['s_talk', 's_talk2', 's_talk3'][n % 3] : pose === 'idle' ? 's_stand' : CLIP[pose]; return c && has(c) ? c : null }
export const walkClip = () => has('s_walk') ? 's_walk' : 'walk'
/** What the face does: mouth corners and brows, by pose. */
export const FACE = { sad: [-.6, .5], cry: [-1, .8], worry: [-.35, .6], think: [0, -.2], angry: [-.6, -.9], shock: [-.2, 1], joy: [1, .5], wave: [.8, .3], heart: [.3, .4], cup: [1, .6], hug: [.5, .3], slump: [-.6, .4], floor: [-.6, .5], folded: [-.1, -.25], point: [-.1, -.35], open: [.35, .3], shake: [.3, .1], pray: [-.2, .4] }
