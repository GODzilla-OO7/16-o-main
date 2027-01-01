// Choreographs one delivery at a time. All movement is a function of T (seconds from release), so replays just rewind T.
import * as THREE from 'three'
import * as M from './moves.js' // picks the variant of every movement
import { Actor, clipInfo } from './moves.js'
import { lookFor } from './looks.js'
import * as S from './sim.js'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), yawTo = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0), ease = k => k * k * (3 - 2 * k)
const UMP = { c1: '#fff', c2: '#c33' }
const UP = new THREE.Vector3(0, 1, 0), XX = new THREE.Vector3(1, 0, 0), Q1 = new THREE.Quaternion()
export class Director {
  constructor(world, { audio, on = {}, flightScale = .62, helmet = true } = {}) { Object.assign(this, { w: world, a: audio, on, flightScale, helmet }); this.pool = new Map(); this.T = -9; this.mode = 'idle'; this.cp = V(0, 5, 24); this.cl = V(0, 1, 0); this.cut = true; this.ev = []; this.trail = []; this.idleT = 0; this.fov = 42; this.tmp = V() }
  /** Is this player already built? New ones cost a moment on phones. */
  has(name, role) { for (const a of this.pool.values()) if (a.name === name && a.role === role) return true; return false }
  actor(name, role, kit, opt = {}) { const k = role + (opt.lo ? 'L' : '') + name + kit.c1 + (opt.mirror ? 'm' : ''); let a = this.pool.get(k); if (!a) { const low = this.w.q === 'low'; a = new Actor({ look: lookFor(name), kit, role, name, helmet: this.helmet, tex: opt.lo ? 512 : low ? 1024 : (role === 'ump' ? 1024 : 2048), shadow: !(low && opt.lo), ...opt }); a.name = name; this.pool.set(k, a); this.w.scene.add(a.root) } a.used = true; a.root.visible = true; return a }
  teams({ bat, bowl, field = 'balanced', userBats, plan = null }) { Object.assign(this, { bat, bowl, fieldName: field, userBats, plan: plan && plan.length === 9 ? plan : null }) }
  /** Put everybody in place for the next ball. */
  setup({ striker, nonStriker, bowler, cut = true }) {
    this.pool.forEach(a => { a.used = false }); const ls = lookFor(striker), lb = lookFor(bowler); this.off = ls.bat === 'L' ? -1 : 1; this.arm = lb.arm === 'L' ? -1 : 1; this.round = !!this.roundFor?.(bowler); const side = this.side = this.round ? -this.arm : this.arm; const bowlRole = this.bowl.players.find(p => p.name === bowler)?.role
    this.kind = bowlRole === 'spin-bowler' || (bowlRole !== 'pace-bowler' && ['off', 'leg', 'slow', 'chinaman'].includes(lb.bowl)) ? 'spin' : 'pace'; this.fast = lb.bowl === 'fast'
    const o = this.off, byaw = o * Math.PI / 2
    this.st = this.actor(striker, 'bat', this.bat.kit, { mirror: o < 0 }); this.p0 = [-o * .44, 8.98]; this.st.track = [{ t0: -99, clip: this.sore?.[striker] && Math.random() < .3 ? 'b_stretch' : this.nerves > .55 && this.T !== undefined && Math.random() < .6 ? M.nervous(this) : M.idleBat(this, striker), sp: this.nerves > .55 ? 1.25 : 1, to: this.p0, yaw: byaw, noLook: true }]
    this.nsX = -1.45 * side; this.ns = this.actor(nonStriker, 'bat', this.bat.kit, { mirror: lookFor(nonStriker).bat === 'L' }); this.ns.track = [{ t0: -99, ...M.watching(), to: [this.nsX, -8.7], yaw: .15 * side }]
    const K = M.runUp(M.action(lb, this.kind), bowler, this.kind); { const m = clipInfo(K.clip).marks; K.foot = m.foot ?? K.foot; K.end = m.end ?? K.end } const b = this.b = this.actor(bowler, 'field', this.bowl.kit, { mirror: this.arm < 0 }); K.rel = clipInfo(K.clip).marks.release.t; K.oz = -S.CREASE_Z - .06 - K.foot * b.s; K.x = .62 * side; K.t = K.run / K.sp; this.K = K; this.tellK = null; this.drs = null; this.st.root.visible = true
    b.track = [{ t0: -99, clip: M.bowlerWaits(), to: [K.x + side * .8, K.oz - K.run], yaw: 0 }]
    const kp = this.bowl.players.find(p => p.role === 'wicket-keeper' && p.name !== bowler) || this.bowl.players.find(p => p.name !== bowler); this.kz = this.kind === 'spin' ? 11.35 : 19.5; this.kp = this.actor(kp.name, 'keep', this.bowl.kit); this.kp.track = [{ t0: -99, clip: M.keeperWaits(), to: [this.off * (this.kind === 'spin' ? .42 : .25), this.kz], yaw: Math.PI }]
    const rest = this.bowl.players.filter(p => p.name !== bowler && p !== kp).slice(0, 9)
    // A field the captain has placed is used as it is, in metres, for whichever hand is batting.
    this.home = this.plan ? this.plan.map(s => ({ name: s.name, x: (s.ax != null ? s.ax : s.x) * o, z: s.z })) : S.fieldPositions(this.fieldName, o, this.userBats ? 9 : 2)
    this.f = this.home.map((h, i) => { const a = this.actor(rest[i % rest.length].name, 'field', this.bowl.kit, { lo: 'far' }), yaw = yawTo(h.x, h.z, 0, 8)
      // Everyone stands in the field you set before the bowler moves.
      a.track = [{ t0: -99, clip: M.waiting(a.name), ct: i * .7, to: [h.x, h.z], yaw }]
      return a })
    this.u1 = this.actor('Umpire One', 'ump', UMP); this.u1.track = [{ t0: -99, clip: M.umpire('u_idle', Math.random() * 3), to: [-.35 * side, -13.6], yaw: 0 }]; this.u2 = this.actor('Umpire Two', 'ump', UMP); this.u2.track = [{ t0: -99, clip: M.umpire('u_idle', Math.random() * 4), ct: 1, to: [-o * 21, 9.4], yaw: o * Math.PI / 2 }]
    this.all = [this.st, this.ns, this.b, this.kp, this.u1, this.u2, ...this.f]; this.pool.forEach(a => { if (!a.used) a.root.visible = false })
    this.T = -9; this.mode = 'idle'; this.d = this.res = this.hit = null; this.trail.length = 0; this.ev = []; this.thrP = this.thr = this.sweet = this.slow = this.live = this.up = null; this.broke = [null, null]; this.cam = this.userBats ? 'bat' : 'bowl'; if (cut) this.cut = true; this.replay = null; this.picking = false; this.w.dot.visible = this.w.mark.visible = this.w.hit.visible = this.w.zone.visible = false; this.hold = null
  }
  bowlBall(d) {
    this.dv = null; for (const [a, k] of [[this.b, .05], [this.st, .03], [this.ns, .012], [this.kp, .012]]) { const u = a.mat?.userData?.U?.uWet; if (u) u.value = Math.min(.9, u.value + k) }   // it is hot work
    this.d = d; const K = this.K, side = this.side, b = this.b, t1 = -K.rel, t0 = t1 - K.t; const rc = this.kind === 'pace' ? 'runup' : 'jog', rs = clamp(K.sp / clipInfo(rc).marks.speed, .6, 1.5); b.track.push({ t0, clip: rc, sp: rs, ct: M.stride(b, rc, K.clip) - K.t * rs, from: [K.x + side * .8, K.oz - K.run], to: [K.x, K.oz], t1, yaw: 0, fade: .25 }, { t0: t1, clip: K.clip, to: [K.x, K.oz], yaw: 0, noLook: true }); const c = clipInfo(K.clip), ez = K.oz + K.end * b.s; b.track.push({ t0: t1 + c.dur, clip: 'f_ready', to: [K.x, ez], yaw: 0, fade: .3 }); this.bEnd = [K.x, ez]
    this.f.forEach((a, i) => { const h = this.home[i], y = a.track[0].yaw, k = this.plan ? 0 : Math.hypot(h.x, h.z) > 50 ? 1.4 : .9, p = [h.x + Math.sin(y) * k, h.z + Math.cos(y) * k]; if (k > 0) { a.track.push({ t0: t0 + .3 + (i % 3) * .1, clip: 'walk', from: [h.x, h.z], to: p, t1: t0 + .3 + (i % 3) * .1 + k / 1.2, yaw: y, fade: .3, sp: 1.2 / clipInfo('walk').marks.speed }); this.home[i] = { ...h, x: p[0], z: p[1] } } a.track.push({ t0: -.45, clip: M.crouch(a.name, this.home[i]), to: [this.home[i].x, this.home[i].z], yaw: y, fade: .35 }) })
    this.st.track.push({ t0: -.32, clip: 'b_ready', to: this.p0, yaw: this.off * Math.PI / 2, noLook: true, fade: .12 }); this.ns.track.push({ t0: -.6, clip: 'b_walk', from: [this.nsX, -8.7], to: [this.nsX, -7.9], t1: .1, yaw: 0, sp: .8 }, { t0: .1, ...M.backingUp(), to: [this.nsX, -7.9], yaw: 0, fade: .3 })
    this.kp.track.push({ t0: this.kind === 'pace' ? d.t1 - .1 : d.t1, clip: 'k_squat', to: this.kp.track[0].to, yaw: Math.PI })
    this.u1.track.push({ t0: t0 + .4, clip: 'u_watch', to: this.u1.track[0].to, yaw: 0, fade: .4 }); this.u2.track.push({ t0: t0 + .7, clip: 'u_watch', to: this.u2.track[0].to, yaw: this.u2.track[0].yaw, fade: .4 }); this.T = t0; this.run0 = t0; this.mode = 'run'; this.flight_(d); M.settle(this)
  }
  /** The ball itself, once it leaves the hand. It can still be changed on the run-in, until the arm comes over. */
  flight_(d) {
    const K = this.K; this.d = d; this.at(0, () => { this.b.joint('hand_r', this.tmp, 1.4); const p = S.ballAt(d, 0); this.rel = V(this.tmp.x - p.x, this.tmp.y - p.y, this.tmp.z - p.z); this.on.release?.(); this.a?.play('throw_whoosh', { vol: .4 }) })
    this.at(d.t1, () => { if (this.hit && !this.hit.miss && this.hit.tc < d.t1) return; this.a?.play('ball_bounce', { vol: .55, pan: 0 }); this.w.emit(2, 10, [d.xp, .05, d.zp], { spread: .15, up: 1, vel: .9, size: .4, life: .5, cols: ['#d8bb8a', '#b99868'] }) }); for (const k of [.06, .32]) if (this.kind === 'pace' && -K.rel - k * 3 > this.T) this.at(-K.rel - k * 3, () => this.a?.play('footstep', { vol: .4 }))
    this.tIdeal = S.timeAtZ(d, S.CREASE_Z - .42) - S.LEAD; this.tc = this.tIdeal + S.LEAD; this.autoAt = this.tc + .02 + (this.grace || 0)
    M.leaveLater(this)
  }
  swapBall(d) { this.ev = this.ev.filter(e => e.keep); this.flight_(d) }
  at(t, fn, keep = false) { this.ev.push({ t, fn, keep }); this.ev.sort((a, b) => a.t - b.t) }
  /** The batter gives something away while the bowler runs in, and plays from where that leaves him. */
  tell(k) {
    const o = this.off, st = this.st, p = this.p0, yaw = o * Math.PI / 2, q = k === 'charge' ? [p[0] * .8, p[1] - .95] : k === 'room' ? [p[0] - o * .48, p[1] - .05] : [p[0] + o * .34, p[1] - .1], t = this.T; this.tellK = k
    st.track = st.track.filter(s => s.t0 <= t); st.track.push({ t0: t, clip: k === 'charge' ? 'b_run' : 'b_walk', from: p, to: q, t1: Math.max(t + .3, -.12), yaw: k === 'charge' ? Math.PI : yaw, noLook: true, fade: .14, sp: k === 'charge' ? .62 : 1.2 }, { t0: Math.max(t + .3, -.12), clip: 'b_ready', to: q, yaw, noLook: true, fade: .14 }); this.p0 = q
  }
  /** Turf kicked up where somebody hits the ground, and some of it stays on his kit. */
  /** A dive or a slide: dust or grass flies and the kit stays dirty for the rest of the match. */
  soil(a, at, k = .4) { this.dust(at, 1.4); const u = a.mat?.userData?.U?.uDirt; if (u) u.value = Math.min(1, u.value + k) }
  dust(at, n = 1) { const [x, z] = Array.isArray(at) ? at : [at.x, at.z], sq = Math.abs(x) < 1.8 && Math.abs(z) < 11.3; this.w.emit(2, 12 * n, [x, .08, z], { spread: .7, up: 1.1, vel: 1.5, size: .34, life: .7, cols: sq ? ['#d8bb8a', '#b99868'] : ['#5f8a3c', '#3f6a2a', '#8a6f45'] }) }
  /** The verdict on an appeal. The field reacts now, not when the ball hit him. */
  settle(out) {
    const T = this.T, E = this.res.end; this.res.outcome = out ? { wicket: 'lbw', runs: 0 } : { runs: 0 }; this.u1.track = this.u1.track.filter(s => s.t0 <= T); this.u1.track.push({ t0: T, clip: M.umpire(out ? 'u_out' : 'u_notout', T * 7 | 0), to: this.up || this.u1.track[0].to, yaw: 0, fade: .25 })
    if (out) { for (const a of [this.b, this.kp, ...this.f]) a.track = a.track.filter(s => s.t0 <= T); M.wicket(this, { res: this.res, out: this.res.outcome, E, tR: T + .1 }); M.batterOut(this, T + .5) } else { this.sore = { ...this.sore, [this.st.name]: 1 }; this.st.track.push({ t0: T + .1, clip: 'b_walk', from: this.pb, to: [this.pb[0] - this.off * .9, this.pb[1] + .3], t1: T + 1.5, sp: .6, yaw: -this.off * 1.9, fade: .3 }, { t0: T + 1.5, clip: 'b_stretch', to: [this.pb[0] - this.off * .9, this.pb[1] + .3], yaw: this.off * 1.2, fade: .3 }); this.b.track.push({ t0: T + .1, clip: M.head(), to: this.bEnd, yaw: Math.PI * .1, fade: .3 }) } this.tEnd = T + (out ? 2.6 : 1.7); this.tR0 = T
  }
  /** Ball tracking: the path drawn over an empty pitch, from the hand to the stumps. */
  track3(on, hit = true) {
    if (this.tube) { this.w.scene.remove(this.tube); this.tube.geometry.dispose(); this.tube.material.dispose(); this.tube = null }
    const show = [this.st, this.kp, this.u1, this.ns, this.b]; show.forEach(a => { a.root.visible = !on }); if (!on) { this.drs = null; this.cam = 'bowl'; this.cut = true; this.broke[0] = null; return }
    const d = this.d, tS = S.timeAtZ(d, S.STUMPS_Z), P = Array.from({ length: 70 }, (_, i) => { const q = S.ballAt(d, tS * i / 69); return V(q.x, Math.max(.04, q.y), q.z) })
    this.tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 140, .036, 8), new THREE.MeshBasicMaterial({ color: hit ? '#ff4a4a' : '#4aa8ff', transparent: true, opacity: .92, toneMapped: false })); this.w.scene.add(this.tube); this.drs = { t: 0, tS, hit, imp: this.res.end.t }; this.cam = 'drs'; this.cut = true
  }
  /** Commit a shot (or null to leave it). `hit` comes from sim.strike. */
  play(hit, res) {
    this.hit = hit; this.res = res; this.mode = 'play'; const d = this.d, o = this.off, st = this.st, yaw = o * Math.PI / 2, now = Math.max(this.T, -.3), men = res.men
    // Batter: line the sweet spot up with the ball
    if (hit) {
      const mv = M.stroke(this, hit), c = clipInfo(mv.clip), m = c.marks.contact, tc = hit.miss && hit.err < -.05 ? now + S.LEAD : hit.tc, left = Math.max(.02, tc - now), ct = Math.max(.02, m.t - Math.max(left, Math.min(m.t, left * 2.4))), sp = (m.t - ct) / left, b = hit.contact, tx = b.x - o * m.sweet[2] * st.s + mv.aside, tz = b.z + m.sweet[0] * st.s
      const P = [this.p0[0] + clamp(tx - this.p0[0], -.42, .42), this.p0[1] + clamp(tz - this.p0[1], -.35, .45)]; st.track.push({ t0: now, clip: mv.clip, ct, sp, from: this.p0, to: P, t1: tc, yaw, noLook: true, fade: .07 }, { t0: tc, clip: mv.clip, ct: m.t, sp: 1, to: P, yaw, noLook: true, fade: 0 }); this.pb = P
      this.sweet = null; if (!hit.miss) { st.pose(tc, 0); this.sweet = st.batPoint(hit.edge ? -.62 : this.blade = M.blade(st, b)).clone(); this.tc = hit.tc }
      this.at(Math.max(now, tc - .10), () => this.a?.play('swing_whoosh', { vol: .5 }))
      if (!hit.miss) this.at(hit.tc, () => { st.struck?.(hit.tc, (Math.random() - .5) * (hit.perfect ? .02 : .08), hit.edge ? -.62 : this.blade); const q = hit.q, big = hit.perfect && hit.ev > 26; this.a?.play(hit.edge ? 'bat_edge' : hit.shot === 'block' ? 'bat_thick' : big ? 'bat_sweet' : q > .6 ? 'bat_good' : 'bat_thick', { vol: 1 }); const p = this.sweet, hd = this.st.root.position; if (this.nerves > .25 || big) this.w.emit(1, 7, [hd.x, 1.66, hd.z], { spread: .16, up: .5, vel: 1.5, size: .035, life: .45, cols: ['#eaf6ff', '#cfe6f5'] }); this.w.emit(1, big ? 46 : 12, [p.x, p.y, p.z], { spread: .05, up: 1, vel: big ? 8 : 3.5, size: big ? .16 : .09, life: .5, cols: big ? ['#ffd23f', '#fff6d0', '#ff3b79'] : ['#fff2d0'] }); this.w.shake = big ? .16 : .04; this.on.contact?.(hit); if (big) this.slow = { until: hit.tc + .10, k: .10 } })
    } else this.pb = this.p0
    this.snap = { tr: new Map(this.all.map(a => [a, a.track.slice()])), ev: this.ev.slice(), st: st.track.slice() }
    this.field_(hit, res)
  }
  /** The same ball, but the fielding goes another way: a catch that is dropped after all, or a throw to the other end. Tracks are functions of time, so the field is simply laid out again. */
  refield(res) { const s = this.snap; if (!s || this.mode !== 'play') return; this.all.forEach(a => { a.track = s.tr.get(a)?.slice() || a.track }); this.ev = s.ev.filter(e => e.t > this.T); this.broke = [null, null]; this.thr = this.thrP = this.hold = null; this.wantReplay = false; this.res = res; this.field_(this.hit, res) }
  field_(hit, res) {
    const d = this.d, o = this.off, st = this.st, men = res.men, out = res.outcome, E = res.end, tc = hit ? this.tc : d.tb
    if (E.kind === 'keeper' || res.keeperCatch) { M.keeping(this, E.t, E.at || res.field, out.wicket === 'stumped'); this.at(E.t, () => { this.hold = this.kp; this.a?.play('keeper_glove') }) }
    if (E.kind === 'stumps') { this.broke[0] = { t: E.t, dx: S.ballAt(d, E.t).x, z: 1 }; this.at(E.t, () => { this.a?.play('stumps'); this.w.shake = .22; this.w.emit(1, 34, [0, .6, 10], { spread: .2, up: 2, vel: 6, size: .12, life: .6, cols: ['#ff3b1f', '#ffd23f', '#fff'] }); this.slow = { until: E.t + .18, k: .12 } }) }
    if (out.wicket === 'stumped') { this.broke[0] = { t: E.t + .28, dx: 0, z: -1 }; this.at(E.t + .28, () => this.a?.play('stumps')) }
    if (E.kind === 'pad') this.at(E.t, () => this.a?.play('bat_thick', { vol: .8 }))
    // Fielder work
    const G = res.field || res.drop; const assign = (g, kind) => {
      const a = men[g.i].keeper ? this.kp : men[g.i].bowler ? this.b : this.f[g.i], tg = tc + g.t, home = men[g.i].bowler ? this.bEnd : men[g.i].keeper ? this.kp.track[0].to : [this.home[g.i].x, this.home[g.i].z]; if (res.keeperCatch) return a
      const toBat = yawTo(g.x, g.z, this.pb[0], S.CREASE_Z), inY = g.style === 'scoop' || g.style === 'slide' ? yawTo(home[0], home[1], g.x, g.z) : toBat, fw = [Math.sin(inY), Math.cos(inY)], lf = [Math.cos(inY), -Math.sin(inY)]; let clip, mark, hx = 0, hz = 0
      if (kind === 'catch' || (kind === 'drop' && !g.ground)) { if (g.strain > .80 && g.y < 1.5) { const sd = (home[0] - g.x) * lf[0] + (home[1] - g.z) * lf[1] > 0 ? -1 : 1; clip = sd > 0 ? 'dive_l' : 'dive_r'; hx = 2.0 * sd; hz = .2 } else if (g.y > 1.05) { clip = 'catch_high'; hz = .3 } else { clip = 'catch_low'; hz = .62 } } else if (g.style === 'dive') { const sd = (home[0] - g.x) * lf[0] + (home[1] - g.z) * lf[1] > 0 ? -1 : 1; clip = sd > 0 ? 'dive_l' : 'dive_r'; hx = 2.0 * sd; hz = .2 } else if (g.style === 'scoop') { clip = 'scoop'; hz = .72; hx = -.16 } else if (g.style === 'barrier') { clip = 'barrier'; hz = .50 } else if (g.style === 'slide') { clip = 'slide'; hz = 1.9; hx = -.25 } else if (g.style === 'catch') { clip = 'catch_low'; hz = .55 } else { clip = 'throw'; hz = .45 }
      mark = { throw: .18, scoop: .22, barrier: .30, slide: .42 }[clip] ?? clipInfo(clip).marks.catch.t; const v = M.fielding(this, { g, kind, a, home, lf, fw, res, old: { clip, hx, hz, mark } }), end = v.end || 0, side = v.side || 0; ({ clip, hx, hz, mark } = v); const P = [g.x - (lf[0] * hx + fw[0] * hz) * a.s, g.z - (lf[1] * hx + fw[1] * hz) * a.s], W = S.catchWindow(tc, tg, mark), ta = W.ta, tr = W.tr, D = Math.hypot(P[0] - home[0], P[1] - home[1]); mark = W.mark; a.track = a.track.filter(s => s.t0 < tr); if (a === this.b) a.track = a.track.map(s => s)
      if (D > .5) { const v = D / Math.max(.15, ta - tr), cl = v > 4.4 ? 'run' : v > 1.9 ? 'jog' : 'walk'; a.track.push({ t0: tr, clip: cl, sp: clamp(v / clipInfo(cl).marks.speed, .6, 1.5), from: home, to: P, t1: ta, yaw: yawTo(home[0], home[1], P[0], P[1]), fade: .18 }) }
      const tyaw = kind === 'field' && clip === 'throw' ? inY : inY; a.track.push({ t0: ta, clip, to: P, yaw: tyaw, fade: .14, noLook: clip.startsWith('dive') }); this.fp = [P[0] + (fw[0] * end + lf[0] * side) * a.s, P[1] + (fw[1] * end + lf[1] * side) * a.s]; this.fclip = clip; this.fy = tyaw
      { const fm = M.family(clip); if (fm === 'dive' || fm === 'slide') { const at = [...this.fp]; this.at(tg + .1, () => this.soil(a, at, fm === 'dive' ? .4 : .28)) } }
      if (kind === 'field') { if (['scoop', 'barrier', 'slide'].includes(M.family(clip))) { const ty = yawTo(P[0], P[1], 0, res.throwTo); a.track.push({ t0: tg + .08, clip, ct: mark + .08, to: P, yaw: ty, fade: 0 }) } else if (M.family(clip) !== 'throw') a.track.push({ t0: res.tThrow - .34, clip: M.throwing(this, a, res), ct: .3, to: this.fp, yaw: yawTo(P[0], P[1], 0, res.throwTo), fade: .3 }); else a.track.push({ t0: tg + .06, clip, ct: .24, to: P, yaw: yawTo(P[0], P[1], 0, res.throwTo), fade: .12 }) }
      return a
    }
    if (res.drop) { const g = res.drop; if (g.ground) S.styleOf(g); const a = assign(g, 'drop'); this.at(tc + g.t, () => { this.a?.play('crowd_ooh'); this.on.drop?.(men[g.i].name, g.ground, !!mate); if (mate) { this.w.shake = .1; this.dust(this.fp, 2) } }); const mate = !g.ground && M.collide(this, g, tc + g.t, a); a.track.push({ t0: tc + g.t + .9, clip: 'despair', to: this.fp, yaw: this.fy, fade: .3 }) }
    if (E.kind === 'catch') { const a = assign(res.field, 'catch'); this.at(E.t, () => { this.hold = a; this.a?.play('catch') }); a.track.push({ t0: E.t + (this.fclip?.startsWith('dive') ? 1.2 : .7), clip: 'celebrate', to: this.fclip?.startsWith('dive') ? [res.field.x, res.field.z] : this.fp, yaw: this.fy, fade: .3 }) }
    if (E.kind === 'field') {
      let a; if (res.drop && res.drop.i === res.field.i) { a = this.f[res.field.i] || this.b; a.track = a.track.filter(s => s.clip !== 'despair'); const q = M.chaseAgain(this, a, res, E.t - .18); a.track.push({ t0: E.t - .18, clip: 'throw', to: q, yaw: yawTo(res.field.x, res.field.z, 0, res.throwTo), fade: .16 }) } else a = assign(res.field, 'field')
      this.at(E.t, () => { this.hold = a; this.a?.play('catch', { vol: .4 }) }); this.thr = { t0: res.tThrow, t1: res.tArrive, relay: M.relay(this, res, a), to: V(res.throwTo > 0 ? .15 : .15, 1.05, res.throwTo + (res.throwTo > 0 ? .75 : -.75)) }; this.at(res.tThrow, () => this.a?.play('throw_whoosh', { vol: .7 }))
      const end = res.throwTo > 0 ? this.kp : this.b, from = res.throwTo > 0 ? this.kp.track[0].to : this.bEnd, isF = a === end, P = [.15, res.throwTo + (res.throwTo > 0 ? 1.1 : -1.1)]; if (!isF) { end.track = end.track.filter(s => s.t0 < tc + .3); end.track.push({ t0: tc + .3, clip: 'jog', from, to: P, t1: Math.max(tc + .9, res.tArrive - .6), yaw: yawTo(from[0], from[1], P[0], P[1]), fade: .2 }, { t0: Math.max(tc + .9, res.tArrive - .6), clip: 'f_ready', to: P, yaw: yawTo(P[0], P[1], res.field.x, res.field.z), fade: .2 }, { t0: res.tArrive - .3, clip: 'catch_low', to: P, yaw: yawTo(P[0], P[1], res.field.x, res.field.z), fade: .15 }); this.at(res.tArrive, () => { this.hold = end; this.a?.play('keeper_glove', { vol: .6 }) }) } else this.thr = null
      if (out.wicket === 'runout') { this.broke[res.throwTo > 0 ? 0 : 1] = { t: res.tArrive + .08, dx: .05, z: res.throwTo > 0 ? -1 : 1 }; this.at(res.tArrive + .08, () => { this.a?.play('stumps'); this.w.shake = .15 }) }
    }
    if (E.kind === 'rope' && res.far) { const h = this.home[res.far.i]; if (h) { const a = this.f[res.far.i], k = 62.5 / Math.hypot(res.far.x, res.far.z), P = [res.far.x * k, res.far.z * k], tr = tc + .3, D = Math.hypot(P[0] - h.x, P[1] - h.z), t1 = tr + D / 7; a.track = a.track.filter(s => s.t0 < tr); a.track.push({ t0: tr, clip: 'run', from: [h.x, h.z], to: P, t1, yaw: yawTo(h.x, h.z, P[0], P[1]), fade: .18 }, { t0: t1, clip: out.runs === 6 ? 'despair' : 'idle', to: P, yaw: yawTo(0, 0, P[0], P[1]), fade: .3 }) } }
    // Everyone else: back up, watch, applaud. Umpires step aside and follow the play.
    if (hit && !hit.miss && res.fl) { const L = res.fl.P[Math.min(res.fl.P.length - 1, Math.floor((res.field?.t || 1.2) * 60))], main = res.field?.i ?? res.far?.i, order = this.f.map((a, i) => ({ a, i, d: Math.hypot(this.home[i].x - L[0], this.home[i].z - L[2]) })).filter(q => q.i !== main && q.i !== res.drop?.i).sort((x, y) => x.d - y.d)
      order.forEach((q, k) => { const h = this.home[q.i], T0 = tc + .35 + k * .05, y = yawTo(h.x, h.z, L[0], L[2]); q.a.track = q.a.track.filter(s => s.t0 < T0); if (k < 2) { const f = k ? .35 : .55, P = [h.x + (L[0] - h.x) * f, h.z + (L[2] - h.z) * f], t1 = T0 + Math.hypot(P[0] - h.x, P[1] - h.z) / 5; q.a.track.push({ t0: T0, clip: k ? 'jog' : 'run', from: [h.x, h.z], to: P, t1, yaw: y, sp: .85, fade: .2 }, { t0: t1, clip: 'f_ready', to: P, yaw: y, fade: .3 }) } else if (k < 5) q.a.track.push({ t0: T0, clip: 'shuffle', from: [h.x, h.z], to: [h.x + Math.cos(y) * .8, h.z - Math.sin(y) * .8], t1: T0 + 1.1, yaw: y, fade: .2 }, { t0: T0 + 1.1, clip: 'f_ready', to: [h.x + Math.cos(y) * .8, h.z - Math.sin(y) * .8], yaw: y, fade: .25 }); else q.a.track.push({ t0: T0 + .5, clip: k % 2 ? 'f_point' : 'idle', to: [h.x, h.z], yaw: y, fade: .35 }) })
      const u = this.u1.track[0].to, sx = u[0] - Math.sign(L[0] || 1) * 1.5; this.u1.track.push({ t0: tc + .3, clip: 'walk', from: u, to: [sx, u[1]], t1: tc + 1.35, yaw: -Math.sign(L[0] || 1) * 1.1, fade: .25 }, { t0: tc + 1.35, clip: 'u_idle', to: [sx, u[1]], yaw: yawTo(sx, u[1], L[0], L[2]) * .7, fade: .3 }); this.up = [sx, u[1]]
    } else { this.up = null; if (!hit || (hit.miss && !out.wicket && !out.extra)) this.f.forEach((a, i) => i % 3 === 0 && a.track.push({ t0: tc + .8 + i * .04, clip: 'clap', to: [this.home[i].x, this.home[i].z], yaw: a.track[0].yaw, fade: .3 })) }
    M.after(this, hit, res, tc)
    // Running between the wickets
    if (res.ran) { const r1 = 2.36, rn = 3.0, laneS = -o * 1.35, laneN = o * 1.35, go = (a, x, z0, first) => { let z = z0, t = tc + (first ? .42 : .15); a.track = a.track.filter(s => s.t0 < t); for (let i = 0; i < res.ran; i++) { const te = tc + r1 + i * rn - (i < res.ran - 1 ? .12 : 0), zt = -Math.sign(z) * 9.0; const f0 = i ? [x, z] : a === this.st ? this.pb : [this.nsX, -7.9], dv = i === res.ran - 1 && Math.sign(zt) === Math.sign(res.throwTo) && te > res.tArrive - .30, td = te - .42, k = dv ? (td - t) / (te - t) : 1, m = [f0[0] + (x - f0[0]) * k, f0[1] + (zt - f0[1]) * k]; a.track.push({ t0: t, clip: 'b_run', from: f0, to: m, t1: dv ? td : te, yaw: zt < z ? Math.PI : 0, fade: .16, sp: clamp((Math.abs(zt - z) / (te - t)) / 6.4, .7, 1.4) }); if (dv) { a.track.push({ t0: td, clip: 'b_dive', from: m, to: [x, zt - Math.sign(zt) * .9], t1: te, yaw: zt < z ? Math.PI : 0, noLook: true, fade: .12 }); this.at(te - .1, () => this.soil(a, [x, zt], .45)); return } z = zt; t = te } a.track.push({ t0: t, clip: 'b_walk', from: [x, z], to: [x, z + Math.sign(z) * 1.6], t1: t + 1.2, yaw: z < 0 ? Math.PI : 0, fade: .25 }) }; go(this.st, laneS, 9, true); go(this.ns, laneN, -8, false) }
    // Reactions and signals
    const tR = res.chance ? 1e9 : E.kind === 'rope' ? E.t : out.wicket === 'runout' ? res.tArrive + .1 : res.chance === null ? Math.max(res.tArrive, res.tRun) : E.t, sig = (clip, dt) => this.u1.track.push({ t0: tR + dt, clip: M.umpire(clip, this.un = (this.un ?? Math.random() * 9 | 0) + 1), to: this.up || this.u1.track[0].to, yaw: 0, fade: .25 }); let extra = .25
    if (out.wicket) {
      sig('u_out', out.wicket === 'bowled' || out.wicket === 'caught' ? .7 : 1.1); M.wicket(this, { res, out, E, tR })
      if (out.wicket !== 'runout') M.batterOut(this, Math.max(tR + .5, tc + .75)); extra = 1.7
    } else if (out.boundary) { sig(out.runs === 6 ? 'u_six' : 'u_four', .7); extra = out.runs === 6 ? .8 : 1.1 } else if (out.extra) { sig('u_wide', .25); extra = 1.0 }
    M.bowlerFeels(this, res, hit, tR); if (!out.wicket && !out.boundary && !out.extra) sig(res.near ? 'u_notout' : 'u_count', res.near ? .4 : 1.2)
    if (res.live) { this.live = { runs: 0, on: false, side: 0, dead: false }; this.w.dot.visible = false; this.tEnd = 1e9; this.tR0 = 1e9; this.at(res.tArrive, () => this.throwIn()); this.wantReplay = false; this.on.run?.(this.live); return }
    // You can call a run on anything you hit: it may be dropped, misfielded or cut off.
    if (this.userBats && !this.sim && hit && !hit.miss && res.fl) { this.live = { runs: 0, on: false, side: 0, dead: false, free: true }; this.at(tR, () => { const L = this.live; if (!L) return; L.dead = true; if (out.wicket && (L.on || L.runs)) { const p = this.st.root.position; this.st.track = this.st.track.filter(s => s.t0 <= this.T); this.st.track.push({ t0: this.T + .3, clip: 'b_out', ct: .35, to: [p.x, p.z], yaw: o * Math.PI / 2, noLook: true, fade: .35 }) } }) }
    if (tR < 1e8) this.at(tR, () => { this.tR = tR; this.on.result?.(res, hit) }); this.tEnd = res.chance || res.lbw ? 1e9 : (res.done || tR) + extra; this.tR0 = tR
    if (this.on.decisive?.(res, hit) && tR < 1e8) { this.at(Math.max(this.T + .01, E.t - .6), () => { this.slow = { until: E.t + .22, k: .28 }; this.on.hush?.() }); this.at(E.t + .24, () => this.on.roar?.()) }   // the ball that settles it
    this.wantReplay = !res.chance && out.wicket && out.wicket !== 'runout' || (out.runs === 6 && hit?.perfect)
  }
  // ── Player-controlled running ──
  crease(i, side) { return [[-this.off * 1.35, 8.95], [-this.off * 1.35, -8.95], [this.off * 1.35, -8.95], [this.off * 1.35, 8.95]][i ? 2 + side : side] }
  pushRun(from, to, t1) { [this.st, this.ns].forEach((a, i) => { const f = from[i], g = to[i], d = Math.hypot(g[0] - f[0], g[1] - f[1]); a.track = a.track.filter(s => s.t0 <= this.T); a.track.push({ t0: this.T, clip: 'b_run', from: f, to: g, t1, yaw: g[1] < f[1] ? Math.PI : 0, sp: clamp(d / Math.max(.2, t1 - this.T) / 6.4, .6, 1.5), fade: .14 }, { t0: t1, clip: 'b_walk', ct: .26, sp: 0, to: g, yaw: g[1] < 0 ? 0 : Math.PI, fade: .25 }) }) }
  run() { const L = this.live; if (!L || L.dead || this.mode !== 'play' || this.T < (L.up || 0)) return false; if (L.on && !L.back) { L.next = true; return true } if (L.back) return false; if (L.runs >= 3) return false
    const now = a => { const p = a.root.position; return [p.x, p.z] }; L.from = [now(this.st), now(this.ns)]; L.to = [this.crease(0, 1 - L.side), this.crease(1, 1 - L.side)]; L.on = true; L.t0 = this.T; L.t1 = this.T + (L.runs ? 2.25 : 2.05); this.pushRun(L.from, L.to, L.t1); this.a?.play('footstep'); return true }
  /** Dive for the line. Close in it saves time; too early and he lands short, gets up and loses more. */
  canDive() { const L = this.live; return !!(L && !L.dead && L.on && this.mode === 'play' && this.T >= (L.up || 0)) }
  dive() {
    if (!this.canDive()) return false; const L = this.live, left = L.t1 - this.T, good = left < .85, e = Math.sign(this.res.throwTo || 1); L.next = false
    const a = [this.st, this.ns].find(q => Math.sign(this.goal(q)[1]) === e) || this.st, g = this.goal(a), p = a.root.position, yaw = g[1] < p.z ? Math.PI : 0, dir = Math.sign(g[1] - p.z) || 1; a.track = a.track.filter(s => s.t0 <= this.T)
    if (good) { L.t1 = this.T + left * .5; const to = [g[0], g[1] - dir * .9]; if ((to[1] - p.z) * dir < 0) to[1] = p.z; a.track.push({ t0: this.T, clip: 'b_dive', from: [p.x, p.z], to, t1: Math.max(this.T + .3, L.t1), yaw, noLook: true, fade: .12, sp: clamp(.46 / Math.max(.2, L.t1 - this.T), 1, 1.8) }) }
    else { const to = [p.x, p.z + dir * 2.4]; L.t1 += 1; a.track.push({ t0: this.T, clip: 'b_dive', from: [p.x, p.z], to, t1: this.T + .45, yaw, noLook: true, fade: .12, sp: 1.35 }, { t0: this.T + 1.25, clip: 'b_run', from: [to[0], to[1] + dir * .5], to: g, t1: L.t1, yaw, fade: .2 }) }
    L.up = this.T + (good ? 1.5 : 1.25); this.at(this.T + .3, () => { const q = a.root.position; this.w.emit(2, 22, [q.x, .06, q.z + dir], { spread: .4, up: .7, vel: 1.2, size: .26, life: .5, cols: ['#d8bb8a', '#b99868'] }); this.a?.play('footstep') }); return true
  }
  goal(a) { const s = a.track[a.track.length - 1]; return s.to }
  back() { const L = this.live; if (!L || L.dead || this.T < (L.up || 0)) return false; L.next = false; if (!L.on || L.back) return false; const e = this.T - L.t0; L.back = true; const now = a => { const p = a.root.position; return [p.x, p.z] }; const h = [L.runs || L.side ? this.crease(0, L.side) : [this.pb[0], 8.95], this.crease(1, L.side)]; L.t1 = this.T + e * .95 + .18; this.pushRun([now(this.st), now(this.ns)], h, L.t1); return true }
  tickRun() { const L = this.live; if (!L || L.dead || !L.on || this.T < L.t1) return; if (L.back) { L.on = L.back = false } else { L.runs++; L.side = 1 - L.side; L.on = false; this.a?.play('combo_' + clamp(L.runs, 1, 6)); if (!L.free) this.on.ranOne?.(L.runs); if (L.next) { L.next = false; this.run() } } }
  /** The throw reaches the stumps: are the batters home? */
  throwIn() { const L = this.live, r = this.res; if (!L || L.dead) return; this.tickRun(); const left = L.on ? L.t1 - this.T : 0, i = r.throwTo > 0 ? 0 : 1, close = L.on && left < .45; L.dead = true; let out = false
    if (L.on && left > .07) { if (Math.random() < .14 + (left < .25 ? .16 : 0)) { if (!L.back) L.runs++; this.on.escape?.() } else out = true } else if (L.on && !L.back) L.runs++
    if (out) { this.broke[i] = { t: this.T + .05, dx: .05, z: i ? 1 : -1 }; this.a?.play('stumps'); this.w.shake = .2; this.slow = { until: this.T + .30, k: .16 }; this.ro = i ? -1 : 1; this.cam = 'ro'; this.cut = true; r.outcome = { wicket: 'runout', runs: L.runs }; const u = i ? this.u1 : this.u2; u.track.push({ t0: this.T + .7, clip: 'u_out', to: u === this.u1 ? this.up || u.track[0].to : u.track[0].to, yaw: u.track[0].yaw, fade: .25 }) }
    else { r.outcome = { runs: L.runs, boundary: false }; if (close) this.u1.track.push({ t0: this.T + .5, clip: 'u_safe', to: this.up || this.u1.track[0].to, yaw: 0, fade: .25 }) }
    this.tR0 = this.T; this.tEnd = this.T + (out ? 2.1 : close ? 1.3 : .8); this.on.result?.(r, this.hit) }
  // ── Ceremonies: the cup, or the walk nobody wants ──
  cupMesh() { if (this.cup) return this.cup; const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#ffcf4a', metalness: .72, roughness: .24, envMapIntensity: 2.4, emissive: '#6b4300', emissiveIntensity: .8 }), L = [[0, 0], [.085, 0], [.085, .035], [.045, .05], [.022, .085], [.020, .13], [.05, .155], [.105, .20], [.135, .27], [.142, .36], [.150, .40], [.138, .40], [.128, .30], [.09, .21], [0, .18]].map(p => new THREE.Vector2(...p)); g.add(new THREE.Mesh(new THREE.LatheGeometry(L, 40), m)); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.078, .012, 10, 28, Math.PI * 1.25), m); h.position.set(s * .142, .285, 0); h.rotation.z = s > 0 ? -Math.PI * .62 : Math.PI * .37; g.add(h) } const b = new THREE.Mesh(new THREE.CylinderGeometry(.09, .098, .05, 32), new THREE.MeshStandardMaterial({ color: '#131716', roughness: .4 })); b.position.y = -.025; g.add(b); g.traverse(o => { o.castShadow = true }); this.w.scene.add(g); return this.cup = g }
  ceremony(won, hero, mine, theirs) {
    this.pool.forEach(a => { a.root.visible = false }); this.w.dot.visible = this.w.mark.visible = this.w.hit.visible = this.w.zone.visible = false; this.trail.length = 0; this.w.setTrail(this.trail, 0, '#fff'); this.T = 0; this.mode = 'cere'; this.replay = this.slow = null; this.cere = { won, t: 0 }
    const h = this.hero = this.actor(hero, 'field', mine.kit, { ceremony: 1 }); h.track = [{ t0: -9, clip: won ? 'cup' : 'knees', to: [0, 0], yaw: 0, noLook: true }]; this.all = [h]
    const put = (p, kit, x, z, clip, k) => { const a = this.actor(p.name, 'field', kit, { lo: true }); a.track = [{ t0: -9, clip, ct: k * .37, to: [x, z], yaw: Math.atan2(-x * .5, 6 - z) * .6, noLook: true }]; this.all.push(a) }, mates = mine.players.filter(p => p.name !== hero)
    if (won) mates.sort((a, b) => (b.id === 'dev' || b.id === 'rex') - (a.id === 'dev' || a.id === 'rex')).slice(0, 8).forEach((p, k) => { const s = k % 2 ? 1 : -1, r = Math.floor(k / 2); put(p, mine.kit, s * (.95 + r * .72), -.35 - r * .45 + (r % 2) * .3, ['jump', 'clap', 'celebrate', 'jump'][r], k) })
    else { mates.slice(0, 3).forEach((p, k) => put(p, mine.kit, [-1.5, 2.1, -3.4][k], [-1.2, -2.6, -4][k], ['despair', 'idle', 'despair'][k], k)); theirs.players.slice(0, 6).forEach((p, k) => put(p, theirs.kit, -4 + k * 1.5, -15 - (k % 2) * 1.2, k % 3 ? 'jump' : 'celebrate', k)) }
    if (won) this.cupMesh().visible = true; else if (this.cup) this.cup.visible = false; this.cam = 'cere'; this.cut = true
  }
  /** The little box with the batters in it: from the hit until just after the ball is dead. */
  get pip() { return !this.sim && this.mode === 'play' && !this.replay && this.cam === 'follow' && !!this.hit && !this.hit.miss && this.T > this.hit.tc + .2 && (this.live ? !this.live.dead || this.T < this.tR0 + .7 : this.res.ran > 0) }
  /** Quick hero shot of a batter with bat raised (50s and 100s). */
  hail() { this.st.track.push({ t0: this.T, clip: M.raise(this), to: this.st.track[this.st.track.length - 1].to, yaw: this.off * Math.PI / 2 * .4, fade: .3 }); this.cam = 'hail'; this.cut = true; this.tEnd = this.T + 2.6; this.wantReplay = false }
  ballPos(T, out) {
    if (this.drs) { const q = S.ballAt(this.d, clamp(this.drs.t / 1.9, 0, 1) * this.drs.tS); return out.set(q.x, Math.max(.05, q.y), q.z) }
    const d = this.d; if (!d) return this.b.joint('hand_r', out, 1.2)
    if (T < 0) return this.b.joint('hand_r', out, 1.2)
    const res = this.res, hit = this.hit, E = res?.end, holdAt = a => { const m = a.joint('hand_l', V(), 1); return a.joint('hand_r', out, 1).lerp(m, M.grip(a, T)) }
    if (hit && !hit.miss && T >= hit.tc) {
      const t = T - hit.tc
      if (E.kind === 'field' && T >= E.t && this.hold) { if (this.thr && T >= this.thr.t0) { const k = clamp((T - this.thr.t0) / (this.thr.t1 - this.thr.t0), 0, 1); if (k >= 1) return holdAt(res.throwTo > 0 ? this.kp : this.b); if (!this.thrP) { this.thrP = V(); this.thrP.copy(holdAt(this.fielder())) } if (this.thr.relay) return M.relayBall(this.thr, this.thrP, T, out); out.lerpVectors(this.thrP, this.thr.to, k); out.y += Math.sin(k * Math.PI) * this.thrP.distanceTo(this.thr.to) * .055; return out } return holdAt(this.fielder()) }
      if (E.kind === 'catch' && T >= E.t && this.hold) return holdAt(this.hold)
      const P = res.fl.P, f = clamp(t * 60, 0, P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), u = f - i, a = P[Math.max(0, i)], b = P[i + 1] || a; out.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u); const k = Math.exp(-t * 7); out.x += (this.sweet.x - hit.contact.x) * k; out.y += (this.sweet.y - Math.max(.06, hit.contact.y)) * k; out.z += (this.sweet.z - hit.contact.z) * k; out.y = Math.max(.04, out.y); return out
    }
    if (E?.kind === 'keeper' && T >= E.t) return holdAt(this.kp)
    if (E?.kind === 'pad' && T >= E.t) { const q = S.ballAt(d, E.t), t = T - E.t; return out.set(q.x + t * .8, Math.max(.05, q.y - 3 * t * t), q.z - t * 1.6) }
    const p = S.ballAt(d, T), k = Math.max(0, 1 - T / .14); out.set(p.x, p.y, p.z); if (this.rel) out.addScaledVector(this.rel, k)
    if (E?.kind === 'stumps' && T > E.t) { const t = T - E.t; out.z = S.STUMPS_Z + t * 9 * Math.exp(-t); out.y = Math.max(.05, S.ballAt(d, E.t).y + 1.5 * t - 5 * t * t) }
    if (hit && !hit.miss && this.sweet) { const w = clamp((T - (hit.tc - .16)) / .16, 0, 1), c = hit.contact; const e = w * w; out.x += (this.sweet.x - c.x) * e; out.y += (this.sweet.y - c.y) * e; out.z += (this.sweet.z - c.z) * e }
    return out
  }
  fielder() { const g = this.res.field, m = this.res.men[g.i]; return m.keeper ? this.kp : m.bowler ? this.b : this.f[g.i] }
  update(dt) {
    const w = this.w; let ts = 1; w.men = this.all
    if (this.mode === 'cere') { this.T += dt; this.all.forEach(a => a.pose(this.T, dt)); if (this.cere.won) { const a = this.hero.joint('hand_l', V()), b = this.hero.joint('hand_r', V()); this.cup.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 - .20, (a.z + b.z) / 2); this.cup.rotation.set(-.12, Math.sin(this.T) * .15, 0) } w.ball.position.set(0, -5, 0); this.broke?.forEach((b, i) => w.setStumps(i, b ? 9 : 0, b?.dx, b?.z)); this.camera(dt); return w.focus(0, 0) }
    if (this.mode === 'idle') { this.idleT += dt; this.T = -9 + this.idleT % 1000 * 0; this.all.forEach((a, i) => { a.look3 = null; a.pose(-90 + this.idleT + i * .37, dt) }) }
    else {
      if (this.drs) { const D = this.drs, was = D.t; D.t += dt; const k = clamp(D.t / 1.9, 0, 1), g = this.tube.geometry; g.setDrawRange(0, Math.floor(k * 140) * 48); if (D.hit && k >= 1 && was / 1.9 < 1) { this.a?.play('stumps'); this.broke[0] = { t: this.T, dx: S.ballAt(this.d, D.tS).x, z: 1 } } if (D.t > 3.4 && was <= 3.4) this.on.tracked?.() }
      const flying = this.T > 0 && this.T < (this.tc || 9); if (flying) ts = this.flightScale; if (this.T > -.35 && this.T <= 0) ts = .85
      if (this.slow && this.mode === 'play') { if (this.T < this.slow.until) ts = this.slow.k; else this.slow = null } if (this.replay) ts = this.replay.sp; if (this.sim) ts = 1; this.ts = ts
      this.tickRun(); const T1 = this.T + dt * ts; while (!this.replay && this.ev.length && this.ev[0].t <= T1) { const e = this.ev.shift(); this.T = e.t; this.all.forEach(a => a.pose(this.T, 0)); e.fn() } this.T = T1
      if (this.mode === 'run' && this.T > this.autoAt) this.on.noShot?.()
      this.ballPos(this.T, this.bp ??= V()); for (const a of this.all) { a.look3 = this.bp; a.pose(this.T, dt) }
      if (this.mode === 'play' && this.T > this.tEnd) { if (this.wantReplay && !this.replay && !this.noReplay) { this.wantReplay = false; const c = this.hit && !this.hit.miss ? this.hit.tc : this.res.end.t; this.save = this.T; this.T = c - .42; this.replay = { sp: .30, end: c + (this.res.outcome.runs === 6 ? .75 : .55) }; this.tEnd = 1e9; this.cam = 'replay'; this.cut = true; this.on.replay?.(true) } else this.finish() }
      if (this.replay && this.T > this.replay.end) this.finish()
    }
    if (this.mode === 'idle') this.ballPos(-1, this.bp ??= V())
    w.ball.position.copy(this.bp); this.spinBall(dt * ts); const inAir = this.mode !== 'idle' && this.T > 0 && !(this.hold && !this.replay); if (inAir) { this.trail.unshift(this.bp.clone()); if (this.trail.length > w.trailN) this.trail.length = w.trailN } else this.trail.length = Math.max(0, this.trail.length - 2)
    w.setTrail(this.trail, this.fever ? 1 : this.hit && !this.hit.miss ? .7 : .4, this.fever ? '#ff3b79' : this.trailCol || '#ffe2b0'); if (this.fever && inAir) w.emit(1, 2, [this.bp.x, this.bp.y, this.bp.z], { spread: .1, up: .6, vel: .8, size: .22, life: .45, cols: ['#ff3b79', '#ffd23f', '#ff4a1f'] })
    this.broke?.forEach((b, i) => w.setStumps(i, b ? this.T - b.t : 0, b?.dx, b?.z)); this.guides(); this.camera(dt); const fx = this.cam === 'follow' ? this.bp : this.userBats ? V(0, 0, 4) : V(0, 0, this.T < 0 ? this.b.root.position.z + 6 : 3); w.focus(clamp(fx.x, -60, 60), clamp(fx.z, -60, 60))
  }
  /** The ball turns as it was bowled: seam upright for pace, tipped over and wobbling for spin; off the bat it tumbles. */
  spinBall(dt) {
    const q = this.w.ball.quaternion, d = this.d, hit = this.hit && !this.hit.miss && this.T > this.hit.tc, sp = this.kind === 'spin', turn = Math.sign(d?.vx2 || 1); this.roll = (this.roll || 0) - dt * (hit ? 30 : sp ? 44 : 34); const A = (this.axis ??= V()); if (hit) A.set(.7, .35, .6); else if (sp) A.set(.55, .55, .62 * turn); else A.set(1, .05, .16 * turn); A.normalize()
    q.setFromUnitVectors(UP, A).multiply(Q1.setFromAxisAngle(UP, this.roll)); if (sp || hit) q.multiply(Q1.setFromAxisAngle(XX, .5))
  }
  guides() {
    const w = this.w, d = this.d, on = this.mode === 'run' && d; w.mark.visible = false; w.hit.visible = w.zone.visible = false
    if (on && !this.noRing && !this.sim && this.userBats && this.T > -.15 && this.T < this.tc) { if (this.T < d.t1) { w.mark.visible = true; w.mark.position.set(d.xp, .02, d.zp); w.mark.material.opacity = clamp((this.T + .15) * 6, 0, .9); w.mark.scale.setScalar(1 + .15 * Math.sin(this.T * 30)) }
      const c = S.ballAt(d, this.tc), lead = this.tIdeal - this.T, k = Math.max(0, lead); for (const m of [w.hit, w.zone]) { m.visible = true; m.position.set(c.x, c.y, c.z); m.quaternion.copy(w.cam.quaternion) } w.hit.scale.setScalar(1 + k * 5.2); const good = Math.abs(lead) < this.win; w.hit.material.color.set(good ? '#6ede9d' : lead < 0 ? '#ff542e' : '#ffffff'); w.hit.material.opacity = lead < -.09 ? .2 : .95; w.zone.material.opacity = good ? .95 : .4; w.zone.scale.setScalar(good ? 1.18 : 1) }
    if (!this.userBats && this.aimAt && this.mode !== 'play') { w.mark.visible = w.dot.visible = true; w.mark.position.set(this.aimAt[0], .02, this.aimAt[1]); w.dot.position.copy(w.mark.position); w.mark.scale.setScalar(1.7 + .2 * Math.sin(w.u.t.value * 5)); w.mark.material.color.set(this.wide ? '#ff542e' : '#ffd23f'); w.path.material.color.set(this.wide ? '#ff542e' : '#6ede9d'); w.mark.material.opacity = 1; const e = this.aimEnd, [x, z] = this.aimAt; if (e != null && z < 8.2) { w.path.visible = true; const dx = e - x, dz = 8.6 - z; w.path.position.set(x + dx / 2, .02, z + dz / 2); w.path.scale.z = Math.hypot(dx, dz); w.path.rotation.y = Math.atan2(dx, dz) } else w.path.visible = false } else { w.dot.visible = false; w.path.visible = false }
  }
  /** Start the next cut high over the ground and fly down into place. */
  flyIn() { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.swoop = 1.35 }
  camera(dt) {
    if (this.u1) this.u1.root.visible = this.cam !== 'bowl' // he would stand between you and the pitch
    const c = this.w.cam, port = c.aspect < .85, o = this.off, P = V(), Q = V(); let fov = port ? 46 : 36, k = 6, kl = 9
    if (this.mode === 'play' && !this.replay && this.cam !== 'hail' && this.cam !== 'ro') { const h = this.hit; if (h && !h.miss && this.T > h.tc + (this.userBats ? .06 : .03) && this.cam !== 'ump') { this.cam = 'follow' } const ou = this.res.outcome; if (((ou.boundary && ou.runs === 4) || ou.extra) && this.T > this.tR0 + .75 && this.cam !== 'ump') { this.cam = 'ump'; this.cut = true } }
    if (this.dv && this.mode === 'play' && !this.replay && this.T > this.dv.a && this.T < this.dv.b) { const tx = this.dv.x, tz = this.dv.z, r = Math.hypot(tx, tz) || 1, k = port ? 24 : 19; P.set(tx - tx / r * k, 3.8, tz - tz / r * k); Q.set(tx, 1.4, tz); fov = port ? 24.5 : 19; if (!this.dv.cut) this.dv.cut = this.cut = true }
    else if (this.cam === 'ro') { const z = this.ro * 10.06, near = [this.st, this.ns].sort((q, r) => Math.abs(q.root.position.z - z) - Math.abs(r.root.position.z - z))[0].root.position; P.set(3.3 * Math.sign(near.x || 1), .95, z + this.ro * 2.5); Q.set(near.x * .5, 1.18, z - this.ro * .75); if (this.live?.up) { P.y = 1.5; Q.set(near.x * .7, .35, near.z + (z - near.z) * .5) } fov = port ? 54 : 40; k = 2; kl = 3 }
    else if (this.cam === 'drs') { const t = this.drs.t, k = ease(clamp(t / 2.4, 0, 1)); P.set(.9 - k * .5, 2.5 - k * 1.5, -5 + k * 9.5); Q.set(0, .45, 9.6); fov = port ? 50 : 34 }
    else if (this.cam === 'cere') { const t = this.T; if (this.cere.won) { P.set(Math.sin(t * .28 - .6) * 2.6, .75 + t * .05, 6.6 - Math.min(2.2, t * .32)); Q.set(0, 1.55, 0); fov = port ? 50 : 38 } else { P.set(1.5 - t * .12, 1.0, 5.4 - Math.min(1.4, t * .16)); Q.set(0, .85, -.6); fov = port ? 44 : 32 } k = 9 }
    else if (this.cam === 'bat') { const sp = this.kind === 'spin'; P.set(o * .5, sp ? 5.3 : 4.5, 24); Q.set(-o * .12, (sp ? -.35 : 0) - (c.aspect < .5 ? .5 : 0), -2.5); fov = 20.4; if (!port) { P.set(o * .8, sp ? 4.6 : 3.7, 24); Q.y = sp ? -.45 : -.15; fov = 13.2 } if (sp) { P.x = -o * 1.1; Q.x = o * .7 } /* up to the stumps the keeper squats to one side of the lens */ if (this.T > 0 && this.mode === 'run') fov *= 1 - .035 * Math.min(1, this.T / .5) }
    else if (this.cam === 'bowl') { const bz = this.b.root.position.z, z = Math.max(-45, Math.min(-28, bz - 17)); P.set(this.side * .4, 6.5, z); Q.set(0, port && c.aspect > .5 ? .8 : 0, 7.5); fov = port ? 17 : 12.6; if (this.picking) { P.set(0, port ? 9 : 7.5, -9.5); Q.set(0, 0, port ? 3.4 : 3); fov = port ? 49 : 42 } else if (this.T > 0) { fov *= 1 - .22 * Math.min(1, this.T / .5); Q.y = .1 } }
    else if (this.cam === 'follow') {
      const b = this.bp, r = Math.hypot(b.x, b.z), v = this.dir ??= V(); if (this.hit) { const [dx, dz] = S.dirOf(this.hit.az, o); v.set(dx, 0, dz) } const six = this.res.outcome.runs === 6, back = port ? 30 : 26, kk = clamp((this.T - this.hit.tc) / .9, 0, 1); if (this.hold && this.res.end.kind === 'field' && this.T > this.res.tThrow) { Q.set(0, .8, this.res.throwTo * .7); P.set(b.x * .25 + v.x * -17, 11.5, this.res.throwTo * .2 - v.z * 26); k = 3; fov = port ? 24 : 18.5 }
      else { const cr = Math.min(r, 56), bx = v.x * (cr - back) * kk + b.x * .15, bz = v.z * (cr - back) * kk; P.set(bx + v.z * 4.5, 4.6 + kk * 4.6 + b.y * (six ? .38 : .45), bz * 1 + (1 - kk) * (this.userBats ? 24 : -30) - v.x * 4.5); Q.set(b.x + v.x * 2, Math.max(.8, b.y * .96), b.z + v.z * 2); k = 4.2; kl = 12; fov = port ? 30 : 23; if (this.hold) { fov = port ? 18 : 14; Q.set(b.x, Math.max(1, b.y), b.z) } }
    } else if (this.cam === 'ump') { const u = this.u1.root.position; P.set(u.x + 2.6 * this.side, 1.9, u.z + 10.5); Q.set(u.x, 1.4, u.z); fov = port ? 14 : 10.6 }
    else if (this.cam === 'hail') { const s = this.st.root.position; P.set(s.x + o * 6.4 + Math.sin(this.T * .5) * .9, 1.3, s.z - 8.2); Q.set(s.x, 1.5, s.z); fov = port ? 14 : 10.4 }
    else if (this.cam === 'replay') { const b = this.bp, s = Math.min(1, (this.T - (this.replay?.end ?? this.T) + 1.2)); if (this.broke[0] && this.res.end.kind === 'stumps') { P.set(o * 5.6, 1.1, 19.4); Q.set(-o * .1, .72, 9.5) } else { const two = this.hit && !this.hit.miss && this.T > this.hit.tc + .15; if (two !== this.two) { this.two = two; if (two) this.cut = true } if (two) { P.set(-o * 6.6, 1.7, -3.2); Q.set(-o * .2, 1.0, 8.9); Q.add(V().copy(b).sub(Q).clampLength(0, .45)) } else { P.set(o * 12.4, 2.1 + s * .4, 2.7); Q.set(-o * .3, .98, 8.6) } } fov = port ? 15.5 : 11.8; k = 3 }
    else if (this.cam === 'orbit') { const a = this.w.u.t.value * .07; P.set(Math.sin(a) * 34, 13, Math.cos(a) * 34); Q.set(0, 3, 0); fov = port ? 56 : 44 }
    if (this.cam === 'bowl' && this.wasPick && !this.picking) this.cut = true; this.wasPick = this.cam === 'bowl' && this.picking // back to the long lens, as a director would cut
    if (this.cam !== 'replay') this.two = false
    if (this.swoop > 0 && !this.cut) { this.swoop -= dt; k = 3.4; kl = 5 }
    if (this.cut) { this.cp.copy(P); this.cl.copy(Q); this.fov = fov; this.cut = false; if (this.swoop > 0) { this.cp.add(V(o * 7, 8.5, Math.sign(P.z) * 10)); this.fov += 9 } } else { const e = 1 - Math.exp(-k * dt), f = 1 - Math.exp(-kl * dt); this.cp.lerp(P, e); this.cl.lerp(Q, f); this.fov += (fov - this.fov) * (1 - Math.exp(-5 * dt)) }
    c.position.copy(this.cp); if (Math.abs(c.fov - this.fov) > .02) { c.fov = this.fov; c.updateProjectionMatrix() } c.lookAt(this.cl)
    // A man is holding the lens: it breathes, more so the longer it is. The stands go soft the same way.
    { const t = this.w.u.t.value, a = this.w.still ? 0 : .00075 * Math.sqrt(c.fov / 20); c.rotateX((Math.sin(t * .83) + .5 * Math.sin(t * 1.97 + 1)) * a); c.rotateY((Math.sin(t * .61 + 2) + .5 * Math.sin(t * 1.43)) * a); this.w.blur = Math.min(.011, Math.max(.0016, .0032 + (20 - c.fov) * .0006)) }
  }
  skip() { if (this.replay) { this.finish(); return true } if (this.mode !== 'play' || this.T < (this.tR0 ?? 1e9) + .25) return false; this.wantReplay = false; this.finish(); return true }
  finish() { if (this.mode === 'done') return; this.mode = 'done'; if (this.replay) { this.on.replay?.(false); this.replay = null } this.thrP = null; this.on.done?.(this.res, this.hit) }
  dispose() { this.cup?.removeFromParent(); this.pool.forEach(a => a.dispose()); this.pool.clear() }
}
export { ease }
