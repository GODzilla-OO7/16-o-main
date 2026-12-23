// Choreographs one delivery at a time. All movement is a function of T (seconds from release), so replays just rewind T.
import * as THREE from 'three'
import { Actor, clipInfo } from './cast.js'
import { lookFor } from './looks.js'
import * as S from './sim.js'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), yawTo = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0), ease = k => k * k * (3 - 2 * k)
const UMP = { c1: '#fff', c2: '#c33' }
export class Director {
  constructor(world, { audio, on = {}, flightScale = .62, helmet = true } = {}) { Object.assign(this, { w: world, a: audio, on, flightScale, helmet }); this.pool = new Map(); this.T = -9; this.mode = 'idle'; this.cp = V(0, 5, 24); this.cl = V(0, 1, 0); this.cut = true; this.ev = []; this.trail = []; this.idleT = 0; this.fov = 42; this.tmp = V() }
  actor(name, role, kit, opt = {}) { const k = role + (opt.lo ? 'L' : '') + name + kit.c1 + (opt.mirror ? 'm' : ''); let a = this.pool.get(k); if (!a) { const low = this.w.q === 'low'; a = new Actor({ look: lookFor(name), kit, role, name, helmet: this.helmet, tex: low ? (opt.lo ? 512 : 1024) : (opt.lo || role === 'ump' ? 1024 : 2048), shadow: !(low && opt.lo), ...opt }); a.name = name; this.pool.set(k, a); this.w.scene.add(a.root) } a.used = true; a.root.visible = true; return a }
  teams({ bat, bowl, field = 'balanced', userBats }) { Object.assign(this, { bat, bowl, fieldName: field, userBats }) }
  /** Put everybody in place for the next ball. */
  setup({ striker, nonStriker, bowler, cut = true }) {
    this.pool.forEach(a => { a.used = false }); const ls = lookFor(striker), lb = lookFor(bowler); this.off = ls.bat === 'L' ? -1 : 1; this.arm = lb.arm === 'L' ? -1 : 1; const bowlRole = this.bowl.players.find(p => p.name === bowler)?.role
    this.kind = bowlRole === 'spin-bowler' || (bowlRole !== 'pace-bowler' && ['off', 'leg', 'slow', 'chinaman'].includes(lb.bowl)) ? 'spin' : 'pace'; this.fast = lb.bowl === 'fast'
    const o = this.off, byaw = o * Math.PI / 2
    this.st = this.actor(striker, 'bat', this.bat.kit, { mirror: o < 0 }); this.p0 = [-o * .44, 8.98]; this.st.track = [{ t0: -99, clip: 'b_idle', to: this.p0, yaw: byaw, noLook: true }]
    this.nsX = -1.45 * this.arm; this.ns = this.actor(nonStriker, 'bat', this.bat.kit, { mirror: lookFor(nonStriker).bat === 'L' }); this.ns.track = [{ t0: -99, clip: 'b_walk', ct: .26, sp: 0, to: [this.nsX, -8.7], yaw: .15 * this.arm }]
    const K = this.kind === 'pace' ? { clip: 'bowl_pace', foot: 3.44, run: 9.5, sp: 6 } : { clip: 'bowl_spin', foot: 1.84, run: 3.6, sp: 3.4 }; const b = this.b = this.actor(bowler, 'field', this.bowl.kit, { mirror: this.arm < 0 }); K.rel = clipInfo(K.clip).marks.release.t; K.oz = -S.CREASE_Z - .06 - K.foot * b.s; K.x = .62 * this.arm; K.t = K.run / K.sp; this.K = K
    b.track = [{ t0: -99, clip: 'idle', to: [K.x + this.arm * .8, K.oz - K.run], yaw: 0 }]
    const kp = this.bowl.players.find(p => p.role === 'wicket-keeper' && p.name !== bowler) || this.bowl.players.find(p => p.name !== bowler); this.kz = this.kind === 'spin' ? 11.35 : 19.5; this.kp = this.actor(kp.name, 'keep', this.bowl.kit); this.kp.track = [{ t0: -99, clip: 'k_squat', to: [this.off * (this.kind === 'spin' ? .1 : .25), this.kz], yaw: Math.PI }]
    const rest = this.bowl.players.filter(p => p.name !== bowler && p !== kp).slice(0, 9); this.home = S.fieldPositions(this.fieldName, o, this.userBats ? 9 : 2); this.f = this.home.map((h, i) => { const a = this.actor(rest[i % rest.length].name, 'field', this.bowl.kit, { lo: true }); a.track = [{ t0: -99, clip: 'idle', ct: i * .7, to: [h.x, h.z], yaw: yawTo(h.x, h.z, 0, 8) }]; return a })
    this.u1 = this.actor('Umpire One', 'ump', UMP); this.u1.track = [{ t0: -99, clip: 'u_idle', to: [-.35 * this.arm, -13.6], yaw: 0 }]; this.u2 = this.actor('Umpire Two', 'ump', UMP); this.u2.track = [{ t0: -99, clip: 'u_idle', ct: 1, to: [-o * 21, 9.4], yaw: o * Math.PI / 2 }]
    this.all = [this.st, this.ns, this.b, this.kp, this.u1, this.u2, ...this.f]; this.pool.forEach(a => { if (!a.used) a.root.visible = false })
    this.T = -9; this.mode = 'idle'; this.d = this.res = this.hit = null; this.trail.length = 0; this.ev = []; this.thrP = this.thr = this.sweet = this.slow = this.live = this.up = null; this.broke = [null, null]; this.cam = this.userBats ? 'bat' : 'bowl'; if (cut) this.cut = true; this.replay = null; this.w.dot.visible = this.w.mark.visible = this.w.hit.visible = this.w.zone.visible = false; this.hold = null
  }
  bowlBall(d) {
    this.d = d; const K = this.K, b = this.b, t1 = -K.rel, t0 = t1 - K.t; b.track.push({ t0, clip: this.kind === 'pace' ? 'runup' : 'jog', from: [K.x + this.arm * .8, K.oz - K.run], to: [K.x, K.oz], t1, yaw: 0, fade: .25 }, { t0: t1, clip: K.clip, to: [K.x, K.oz], yaw: 0, noLook: true }); const c = clipInfo(K.clip), ez = K.oz + (this.kind === 'pace' ? 5.4 : 2.34) * b.s; b.track.push({ t0: t1 + c.dur, clip: 'f_ready', to: [K.x, ez], yaw: 0, fade: .3 }); this.bEnd = [K.x, ez]
    this.f.forEach((a, i) => { const h = this.home[i], y = a.track[0].yaw, k = Math.hypot(h.x, h.z) > 50 ? 1.4 : .9, p = [h.x + Math.sin(y) * k, h.z + Math.cos(y) * k]; a.track.push({ t0: t0 + .3 + (i % 3) * .1, clip: 'walk', from: [h.x, h.z], to: p, t1: t0 + .3 + (i % 3) * .1 + k / 1.2, yaw: y, fade: .3 }, { t0: -.45, clip: 'f_ready', to: p, yaw: y, fade: .35 }); this.home[i] = { ...h, x: p[0], z: p[1] } })
    this.st.track.push({ t0: -.32, clip: 'b_ready', to: this.p0, yaw: this.off * Math.PI / 2, noLook: true, fade: .12 }); this.ns.track.push({ t0: -.6, clip: 'b_walk', from: [this.nsX, -8.7], to: [this.nsX, -7.9], t1: .1, yaw: 0, sp: .8 }, { t0: .1, clip: 'b_walk', ct: .26, sp: 0, to: [this.nsX, -7.9], yaw: 0, fade: .3 })
    this.kp.track.push({ t0: this.kind === 'pace' ? d.t1 - .1 : d.t1, clip: 'k_squat', to: this.kp.track[0].to, yaw: Math.PI })
    this.u1.track.push({ t0: t0 + .4, clip: 'u_watch', to: this.u1.track[0].to, yaw: 0, fade: .4 }); this.u2.track.push({ t0: t0 + .7, clip: 'u_watch', to: this.u2.track[0].to, yaw: this.u2.track[0].yaw, fade: .4 }); this.T = t0; this.mode = 'run'; this.at(0, () => { this.b.joint('hand_r', this.tmp, 1.4); const p = S.ballAt(d, 0); this.rel = V(this.tmp.x - p.x, this.tmp.y - p.y, this.tmp.z - p.z); this.on.release?.(); this.a?.play('throw_whoosh', { vol: .4 }) })
    this.at(d.t1, () => { if (this.hit && !this.hit.miss && this.hit.tc < d.t1) return; this.a?.play('ball_bounce', { vol: .55, pan: 0 }); this.w.emit(2, 10, [d.xp, .05, d.zp], { spread: .15, up: 1, vel: .9, size: .4, life: .5, cols: ['#d8bb8a', '#b99868'] }) }); for (const k of [.06, .32]) if (this.kind === 'pace') this.at(-K.rel - k * 3, () => this.a?.play('footstep', { vol: .4 }))
    this.tIdeal = S.timeAtZ(d, S.CREASE_Z - .42) - S.LEAD; this.tc = this.tIdeal + S.LEAD; this.autoAt = this.tc + .02
  }
  at(t, fn) { this.ev.push({ t, fn }); this.ev.sort((a, b) => a.t - b.t) }
  /** Commit a shot (or null to leave it). `hit` comes from sim.strike. */
  play(hit, res) {
    this.hit = hit; this.res = res; this.mode = 'play'; const d = this.d, o = this.off, st = this.st, yaw = o * Math.PI / 2, now = Math.max(this.T, -.3), men = res.men
    // Batter: line the sweet spot up with the ball
    if (hit) {
      const c = clipInfo(hit.shot), m = c.marks.contact, tc = hit.miss && hit.err < -.05 ? now + S.LEAD : hit.tc, left = Math.max(.02, tc - now), ct = Math.max(.02, m.t - Math.max(left, Math.min(m.t, left * 2.4))), sp = (m.t - ct) / left, b = hit.contact, tx = b.x - o * m.sweet[2] * st.s, tz = b.z + m.sweet[0] * st.s
      const P = [this.p0[0] + clamp(tx - this.p0[0], -.42, .42), this.p0[1] + clamp(tz - this.p0[1], -.35, .45)]; st.track.push({ t0: now, clip: hit.shot, ct, sp, from: this.p0, to: P, t1: tc, yaw, noLook: true, fade: .07 }, { t0: tc, clip: hit.shot, ct: m.t, sp: 1, to: P, yaw, noLook: true, fade: 0 }); this.pb = P
      this.sweet = null; if (!hit.miss) { st.pose(tc, 0); this.sweet = st.batPoint(hit.edge ? -.62 : -.50 + clamp(b.y - .5, -.1, .1) * .3).clone(); this.tc = hit.tc }
      this.at(Math.max(now, tc - .10), () => this.a?.play('swing_whoosh', { vol: .5 }))
      if (!hit.miss) this.at(hit.tc, () => { const q = hit.q, big = hit.perfect && hit.ev > 26; this.a?.play(hit.edge ? 'bat_edge' : hit.shot === 'block' ? 'bat_thick' : big ? 'bat_sweet' : q > .6 ? 'bat_good' : 'bat_thick', { vol: 1 }); const p = this.sweet; this.w.emit(1, big ? 46 : 12, [p.x, p.y, p.z], { spread: .05, up: 1, vel: big ? 8 : 3.5, size: big ? .16 : .09, life: .5, cols: big ? ['#ffd23f', '#fff6d0', '#ff8a1f'] : ['#fff2d0'] }); this.w.shake = big ? .16 : .04; this.on.contact?.(hit); if (big) this.slow = { until: hit.tc + .10, k: .10 } })
    } else this.pb = this.p0
    const out = res.outcome, E = res.end, tD = clipInfo(hit?.shot || 'b_ready').dur, tc = hit ? this.tc : d.tb
    // Keeper take or stumps
    const kTake = (t, x) => { this.kp.track = this.kp.track.slice(0, 1); this.kp.track.push({ t0: t - clipInfo('k_take').marks.catch.t, clip: 'k_take', from: this.kp.track[0].to, to: [x, this.kz], t1: t - .02, yaw: Math.PI, fade: .1 }) }
    if (E.kind === 'keeper' || res.keeperCatch) { const k = E.at || { x: res.field.x }; kTake(E.t, k.x); this.at(E.t, () => { this.hold = this.kp; this.a?.play('keeper_glove') }) }
    if (E.kind === 'stumps') { this.broke[0] = { t: E.t, dx: S.ballAt(d, E.t).x, z: 1 }; this.at(E.t, () => { this.a?.play('stumps'); this.w.shake = .22; this.w.emit(1, 34, [0, .6, 10], { spread: .2, up: 2, vel: 6, size: .12, life: .6, cols: ['#ff3b1f', '#ffd23f', '#fff'] }); this.slow = { until: E.t + .18, k: .12 } }) }
    if (out.wicket === 'stumped') { this.broke[0] = { t: E.t + .28, dx: 0, z: -1 }; this.at(E.t + .28, () => this.a?.play('stumps')) }
    if (E.kind === 'pad') this.at(E.t, () => this.a?.play('bat_thick', { vol: .8 }))
    // Fielder work
    const G = res.field || res.drop; const assign = (g, kind) => {
      const a = men[g.i].keeper ? this.kp : men[g.i].bowler ? this.b : this.f[g.i], tg = tc + g.t, home = men[g.i].bowler ? this.bEnd : men[g.i].keeper ? this.kp.track[0].to : [this.home[g.i].x, this.home[g.i].z]; if (res.keeperCatch) return a
      const toBat = yawTo(g.x, g.z, this.pb[0], S.CREASE_Z), inY = g.style === 'scoop' || g.style === 'slide' ? yawTo(home[0], home[1], g.x, g.z) : toBat, fw = [Math.sin(inY), Math.cos(inY)], lf = [Math.cos(inY), -Math.sin(inY)]; let clip, mark, hx = 0, hz = 0
      if (kind === 'catch' || kind === 'drop') { if (g.strain > .80 && g.y < 1.5) { const sd = (home[0] - g.x) * lf[0] + (home[1] - g.z) * lf[1] > 0 ? -1 : 1; clip = sd > 0 ? 'dive_l' : 'dive_r'; hx = 2.0 * sd; hz = .2 } else if (g.y > 1.05) { clip = 'catch_high'; hz = .3 } else { clip = 'catch_low'; hz = .62 } } else if (g.style === 'dive') { const sd = (home[0] - g.x) * lf[0] + (home[1] - g.z) * lf[1] > 0 ? -1 : 1; clip = sd > 0 ? 'dive_l' : 'dive_r'; hx = 2.0 * sd; hz = .2 } else if (g.style === 'scoop') { clip = 'scoop'; hz = .72; hx = -.16 } else if (g.style === 'barrier') { clip = 'barrier'; hz = .50 } else if (g.style === 'slide') { clip = 'slide'; hz = 1.9; hx = -.25 } else if (g.style === 'catch') { clip = 'catch_low'; hz = .55 } else { clip = 'throw'; hz = .45 }
      mark = { throw: .18, scoop: .22, barrier: .30, slide: .42 }[clip] ?? clipInfo(clip).marks.catch.t; const P = [g.x - (lf[0] * hx + fw[0] * hz) * a.s, g.z - (lf[1] * hx + fw[1] * hz) * a.s], ta = tg - mark, tr = Math.min(tc + .28, ta - .05), D = Math.hypot(P[0] - home[0], P[1] - home[1]); a.track = a.track.filter(s => s.t0 < tr); if (a === this.b) a.track = a.track.map(s => s)
      if (D > .5) { const v = D / Math.max(.15, ta - tr), cl = v > 4.4 ? 'run' : v > 1.9 ? 'jog' : 'walk'; a.track.push({ t0: tr, clip: cl, sp: clamp(v / clipInfo(cl).marks.speed, .6, 1.5), from: home, to: P, t1: ta, yaw: yawTo(home[0], home[1], P[0], P[1]), fade: .18 }) }
      const tyaw = kind === 'field' && clip === 'throw' ? inY : inY; a.track.push({ t0: ta, clip, to: P, yaw: tyaw, fade: .14, noLook: clip.startsWith('dive') }); this.fp = P; this.fclip = clip; this.fy = tyaw
      if (kind === 'field') { if (['scoop', 'barrier', 'slide'].includes(clip)) { const ty = yawTo(P[0], P[1], 0, res.throwTo); a.track.push({ t0: tg + .08, clip, ct: mark + .08, to: P, yaw: ty, fade: 0 }) } else if (clip !== 'throw') a.track.push({ t0: res.tThrow - .34, clip: 'throw', ct: .3, to: [P[0] + lf[0] * hx * .9, P[1] + lf[1] * hx * .9], yaw: yawTo(P[0], P[1], 0, res.throwTo), fade: .3 }); else a.track.push({ t0: tg + .06, clip: 'throw', ct: .24, to: P, yaw: yawTo(P[0], P[1], 0, res.throwTo), fade: .12 }) }
      return a
    }
    if (res.drop) { const g = res.drop, a = assign(g, 'drop'); this.at(tc + g.t, () => { this.a?.play('crowd_ooh'); this.on.drop?.(men[g.i].name) }); a.track.push({ t0: tc + g.t + .9, clip: 'despair', to: this.fp, yaw: this.fy, fade: .3 }) }
    if (E.kind === 'catch') { const a = assign(res.field, 'catch'); this.at(E.t, () => { this.hold = a; this.a?.play('catch') }); a.track.push({ t0: E.t + (this.fclip?.startsWith('dive') ? 1.2 : .7), clip: 'celebrate', to: this.fclip?.startsWith('dive') ? [res.field.x, res.field.z] : this.fp, yaw: this.fy, fade: .3 }) }
    if (E.kind === 'field') {
      let a; if (res.drop && res.drop.i === res.field.i) { a = this.f[res.field.i] || this.b; a.track = a.track.filter(s => s.clip !== 'despair'); a.track.push({ t0: E.t - .1, clip: 'throw', ct: .1, to: [res.field.x, res.field.z], yaw: yawTo(res.field.x, res.field.z, 0, res.throwTo), fade: .25 }) } else a = assign(res.field, 'field')
      this.at(E.t, () => { this.hold = a; this.a?.play('catch', { vol: .4 }) }); this.thr = { t0: res.tThrow, t1: res.tArrive, to: V(res.throwTo > 0 ? .15 : .15, 1.05, res.throwTo + (res.throwTo > 0 ? .75 : -.75)) }; this.at(res.tThrow, () => this.a?.play('throw_whoosh', { vol: .7 }))
      const end = res.throwTo > 0 ? this.kp : this.b, from = res.throwTo > 0 ? this.kp.track[0].to : this.bEnd, isF = a === end, P = [.15, res.throwTo + (res.throwTo > 0 ? 1.1 : -1.1)]; if (!isF) { end.track = end.track.filter(s => s.t0 < tc + .3); end.track.push({ t0: tc + .3, clip: 'jog', from, to: P, t1: Math.max(tc + .9, res.tArrive - .6), yaw: yawTo(from[0], from[1], P[0], P[1]), fade: .2 }, { t0: Math.max(tc + .9, res.tArrive - .6), clip: 'f_ready', to: P, yaw: yawTo(P[0], P[1], res.field.x, res.field.z), fade: .2 }, { t0: res.tArrive - .3, clip: 'catch_low', to: P, yaw: yawTo(P[0], P[1], res.field.x, res.field.z), fade: .15 }); this.at(res.tArrive, () => { this.hold = end; this.a?.play('keeper_glove', { vol: .6 }) }) } else this.thr = null
      if (out.wicket === 'runout') { this.broke[res.throwTo > 0 ? 0 : 1] = { t: res.tArrive + .08, dx: .05, z: res.throwTo > 0 ? -1 : 1 }; this.at(res.tArrive + .08, () => { this.a?.play('stumps'); this.w.shake = .15 }) }
    }
    if (E.kind === 'rope' && res.far) { const h = this.home[res.far.i]; if (h) { const a = this.f[res.far.i], k = 62.5 / Math.hypot(res.far.x, res.far.z), P = [res.far.x * k, res.far.z * k], tr = tc + .3, D = Math.hypot(P[0] - h.x, P[1] - h.z), t1 = tr + D / 7; a.track = a.track.filter(s => s.t0 < tr); a.track.push({ t0: tr, clip: 'run', from: [h.x, h.z], to: P, t1, yaw: yawTo(h.x, h.z, P[0], P[1]), fade: .18 }, { t0: t1, clip: out.runs === 6 ? 'despair' : 'idle', to: P, yaw: yawTo(0, 0, P[0], P[1]), fade: .3 }) } }
    // Everyone else: back up, watch, applaud. Umpires step aside and follow the play.
    if (hit && !hit.miss && res.fl) { const L = res.fl.P[Math.min(res.fl.P.length - 1, Math.floor((res.field?.t || 1.2) * 60))], main = res.field?.i ?? res.far?.i, order = this.f.map((a, i) => ({ a, i, d: Math.hypot(this.home[i].x - L[0], this.home[i].z - L[2]) })).filter(q => q.i !== main && q.i !== res.drop?.i).sort((x, y) => x.d - y.d)
      order.forEach((q, k) => { const h = this.home[q.i], T0 = tc + .35 + k * .05, y = yawTo(h.x, h.z, L[0], L[2]); q.a.track = q.a.track.filter(s => s.t0 < T0); if (k < 2) { const f = k ? .35 : .55, P = [h.x + (L[0] - h.x) * f, h.z + (L[2] - h.z) * f], t1 = T0 + Math.hypot(P[0] - h.x, P[1] - h.z) / 5; q.a.track.push({ t0: T0, clip: k ? 'jog' : 'run', from: [h.x, h.z], to: P, t1, yaw: y, sp: .85, fade: .2 }, { t0: t1, clip: 'f_ready', to: P, yaw: y, fade: .3 }) } else if (k < 5) q.a.track.push({ t0: T0, clip: 'shuffle', from: [h.x, h.z], to: [h.x + Math.cos(y) * .8, h.z - Math.sin(y) * .8], t1: T0 + 1.1, yaw: y, fade: .2 }, { t0: T0 + 1.1, clip: 'f_ready', to: [h.x + Math.cos(y) * .8, h.z - Math.sin(y) * .8], yaw: y, fade: .25 }); else q.a.track.push({ t0: T0 + .5, clip: k % 2 ? 'f_point' : 'idle', to: [h.x, h.z], yaw: y, fade: .35 }) })
      const u = this.u1.track[0].to, sx = u[0] - Math.sign(L[0] || 1) * 1.5; this.u1.track.push({ t0: tc + .3, clip: 'walk', from: u, to: [sx, u[1]], t1: tc + 1.35, yaw: -Math.sign(L[0] || 1) * 1.1, fade: .25 }, { t0: tc + 1.35, clip: 'u_idle', to: [sx, u[1]], yaw: yawTo(sx, u[1], L[0], L[2]) * .7, fade: .3 }); this.up = [sx, u[1]]
    } else { this.up = null; if (!hit || (hit.miss && !out.wicket && !out.extra)) this.f.forEach((a, i) => i % 3 === 0 && a.track.push({ t0: tc + .8 + i * .04, clip: 'clap', to: [this.home[i].x, this.home[i].z], yaw: a.track[0].yaw, fade: .3 })) }
    // Running between the wickets
    if (res.ran) { const r1 = 2.36, rn = 3.0, laneS = -o * 1.35, laneN = o * 1.35, go = (a, x, z0, first) => { let z = z0, t = tc + (first ? .42 : .15); a.track = a.track.filter(s => s.t0 < t); for (let i = 0; i < res.ran; i++) { const te = tc + r1 + i * rn - (i < res.ran - 1 ? .12 : 0), zt = -Math.sign(z) * 9.0; a.track.push({ t0: t, clip: 'b_run', from: i ? [x, z] : a === this.st ? this.pb : [this.nsX, -7.9], to: [x, zt], t1: te, yaw: zt < z ? Math.PI : 0, fade: .16, sp: clamp((Math.abs(zt - z) / (te - t)) / 6.4, .7, 1.4) }); z = zt; t = te } a.track.push({ t0: t, clip: 'b_walk', from: [x, z], to: [x, z + Math.sign(z) * 1.6], t1: t + 1.2, yaw: z < 0 ? Math.PI : 0, fade: .25 }) }; go(this.st, laneS, 9, true); go(this.ns, laneN, -8, false) }
    // Reactions and signals
    const tR = E.kind === 'rope' ? E.t : out.wicket === 'runout' ? res.tArrive + .1 : E.t, sig = (clip, dt) => this.u1.track.push({ t0: tR + dt, clip, to: this.up || this.u1.track[0].to, yaw: 0, fade: .25 }); let extra = .25
    if (out.wicket) {
      sig('u_out', out.wicket === 'bowled' || out.wicket === 'caught' ? .7 : 1.1); const b = this.b, P = this.bEnd; if (E.kind !== 'field' && b.track[b.track.length - 1].clip !== 'celebrate') { b.track = b.track.filter(s => s.t0 < tR + .2); if (out.wicket === 'lbw' || out.wicket === 'stumped') b.track.push({ t0: tR + .1, clip: 'appeal', to: P, yaw: Math.PI, fade: .2 }, { t0: tR + 1.7, clip: 'celebrate', to: P, yaw: Math.PI * .8, fade: .25 }); else b.track.push({ t0: tR + .25, clip: 'celebrate', to: P, yaw: 0, fade: .25 }, { t0: tR + 1.85, clip: 'wings', from: P, to: [P[0] + 7 * this.arm, P[1] + 5], t1: tR + 3.4, yaw: yawTo(0, 0, 7 * this.arm, 5), fade: .25 }) }
      this.f.forEach((a, i) => { const s = a.track[a.track.length - 1]; if (a !== this.hold && s.clip === 'f_ready') a.track.push({ t0: tR + .3 + i * .05, clip: 'celebrate', to: s.to, yaw: s.yaw, fade: .25 }) }); if (E.kind !== 'keeper' && !res.keeperCatch && this.kp.track.length === 1) this.kp.track.push({ t0: tR + .2, clip: 'celebrate', to: this.kp.track[0].to, yaw: Math.PI, fade: .25 })
      if (out.wicket !== 'runout') this.st.track.push({ t0: Math.max(tR + .5, tc + .75), clip: 'b_out', ct: .35, to: this.pb, yaw: o * Math.PI / 2, noLook: true, fade: .35 }); extra = 1.7
    } else if (out.boundary) { sig(out.runs === 6 ? 'u_six' : 'u_four', .7); extra = out.runs === 6 ? .8 : 1.1 } else if (out.extra) { sig('u_wide', .25); extra = 1.0 }
    if (!out.wicket && !out.boundary && !out.extra) sig(res.near ? 'u_notout' : 'u_count', res.near ? .4 : 1.2)
    if (res.live) { this.live = { runs: 0, on: false, side: 0, dead: false }; this.w.dot.visible = false; this.tEnd = 1e9; this.tR0 = 1e9; this.at(res.tArrive, () => this.throwIn()); this.wantReplay = false; this.on.run?.(this.live); return }
    this.at(tR, () => { this.tR = tR; this.on.result?.(res, hit) }); this.tEnd = (res.done || tR) + extra; this.tR0 = tR
    this.wantReplay = out.wicket && out.wicket !== 'runout' || (out.runs === 6 && hit?.perfect)
  }
  // ── Player-controlled running ──
  crease(i, side) { return [[-this.off * 1.35, 8.95], [-this.off * 1.35, -8.95], [this.off * 1.35, -8.95], [this.off * 1.35, 8.95]][i ? 2 + side : side] }
  pushRun(from, to, t1) { [this.st, this.ns].forEach((a, i) => { const f = from[i], g = to[i], d = Math.hypot(g[0] - f[0], g[1] - f[1]); a.track = a.track.filter(s => s.t0 <= this.T); a.track.push({ t0: this.T, clip: 'b_run', from: f, to: g, t1, yaw: g[1] < f[1] ? Math.PI : 0, sp: clamp(d / Math.max(.2, t1 - this.T) / 6.4, .6, 1.5), fade: .14 }, { t0: t1, clip: 'b_walk', ct: .26, sp: 0, to: g, yaw: g[1] < 0 ? 0 : Math.PI, fade: .25 }) }) }
  run() { const L = this.live; if (!L || L.dead || this.mode !== 'play') return false; if (L.on && !L.back) { L.next = true; return true } if (L.back) return false; if (L.runs >= 3) return false
    const now = a => { const p = a.root.position; return [p.x, p.z] }; L.from = [now(this.st), now(this.ns)]; L.to = [this.crease(0, 1 - L.side), this.crease(1, 1 - L.side)]; L.on = true; L.t0 = this.T; L.t1 = this.T + (L.runs ? 2.25 : 2.05); this.pushRun(L.from, L.to, L.t1); this.a?.play('footstep'); return true }
  back() { const L = this.live; if (!L || L.dead) return false; L.next = false; if (!L.on || L.back) return false; const e = this.T - L.t0; L.back = true; const now = a => { const p = a.root.position; return [p.x, p.z] }; const h = [L.runs || L.side ? this.crease(0, L.side) : [this.pb[0], 8.95], this.crease(1, L.side)]; L.t1 = this.T + e * .95 + .18; this.pushRun([now(this.st), now(this.ns)], h, L.t1); return true }
  tickRun() { const L = this.live; if (!L || L.dead || !L.on || this.T < L.t1) return; if (L.back) { L.on = L.back = false } else { L.runs++; L.side = 1 - L.side; L.on = false; this.a?.play('combo_' + clamp(L.runs, 1, 6)); this.on.ranOne?.(L.runs); if (L.next) { L.next = false; this.run() } } }
  /** The throw reaches the stumps: are the batters home? */
  throwIn() { const L = this.live, r = this.res; if (!L || L.dead) return; this.tickRun(); const left = L.on ? L.t1 - this.T : 0, i = r.throwTo > 0 ? 0 : 1, close = L.on && left < .45; L.dead = true; let out = false
    if (L.on && left > .07) { if (Math.random() < .14 + (left < .25 ? .16 : 0)) { if (!L.back) L.runs++; this.on.escape?.() } else out = true } else if (L.on && !L.back) L.runs++
    if (out) { this.broke[i] = { t: this.T + .05, dx: .05, z: i ? 1 : -1 }; this.a?.play('stumps'); this.w.shake = .2; this.slow = { until: this.T + .12, k: .15 }; r.outcome = { wicket: 'runout', runs: L.runs }; const u = i ? this.u1 : this.u2; u.track.push({ t0: this.T + .7, clip: 'u_out', to: u === this.u1 ? this.up || u.track[0].to : u.track[0].to, yaw: u.track[0].yaw, fade: .25 }) }
    else { r.outcome = { runs: L.runs, boundary: false }; if (close) this.u1.track.push({ t0: this.T + .5, clip: 'u_safe', to: this.up || this.u1.track[0].to, yaw: 0, fade: .25 }) }
    this.tR0 = this.T; this.tEnd = this.T + (out ? 2.1 : close ? 1.3 : .8); this.on.result?.(r, this.hit) }
  /** Seconds to spare if they run now: negative means trouble. */
  runOdds() { const L = this.live; if (!L || L.dead || !this.res) return null; const t = this.res.tArrive - this.T; return L.on ? (L.back ? 1 : t - (L.t1 - this.T) - (L.next ? 2.25 : 0)) : t - (L.runs ? 2.25 : 2.05) }
  /** Quick hero shot of a batter with bat raised (50s and 100s). */
  hail() { this.st.track.push({ t0: this.T, clip: 'b_raise', to: this.st.track[this.st.track.length - 1].to, yaw: this.off * Math.PI / 2 * .4, fade: .3 }); this.cam = 'hail'; this.cut = true; this.tEnd = this.T + 2.6; this.wantReplay = false }
  ballPos(T, out) {
    const d = this.d; if (!d) return this.b.joint('hand_r', out, 1.2)
    if (T < 0) return this.b.joint('hand_r', out, 1.2)
    const res = this.res, hit = this.hit, E = res?.end, holdAt = a => { const m = a.joint('hand_l', V(), 1); return a.joint('hand_r', out, 1).lerp(m, a.role === 'field' && ['throw', 'scoop', 'slide', 'barrier'].includes(a.track[a.track.length - 1].clip) ? 0 : .5) }
    if (hit && !hit.miss && T >= hit.tc) {
      const t = T - hit.tc
      if (E.kind === 'field' && T >= E.t && this.hold) { if (this.thr && T >= this.thr.t0) { const k = clamp((T - this.thr.t0) / (this.thr.t1 - this.thr.t0), 0, 1); if (k >= 1) return holdAt(res.throwTo > 0 ? this.kp : this.b); if (!this.thrP) { this.thrP = V(); const a = this.fielder(); a.joint('hand_r', this.thrP, 1) } out.lerpVectors(this.thrP, this.thr.to, k); out.y += Math.sin(k * Math.PI) * this.thrP.distanceTo(this.thr.to) * .055; return out } return holdAt(this.fielder()) }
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
    const w = this.w; let ts = 1
    if (this.mode === 'idle') { this.idleT += dt; this.T = -9 + this.idleT % 1000 * 0; this.all.forEach((a, i) => { a.look3 = null; a.pose(-90 + this.idleT + i * .37, dt) }) }
    else {
      const flying = this.T > 0 && this.T < (this.tc || 9); if (flying) ts = this.flightScale; if (this.T > -.35 && this.T <= 0) ts = .85
      if (this.slow && this.mode === 'play') { if (this.T < this.slow.until) ts = this.slow.k; else this.slow = null } if (this.replay) ts = this.replay.sp; this.ts = ts
      this.tickRun(); const T1 = this.T + dt * ts; while (!this.replay && this.ev.length && this.ev[0].t <= T1) { const e = this.ev.shift(); this.T = e.t; this.all.forEach(a => a.pose(this.T, 0)); e.fn() } this.T = T1
      if (this.mode === 'run' && this.T > this.autoAt) this.on.noShot?.()
      this.ballPos(this.T, this.bp ??= V()); for (const a of this.all) { a.look3 = this.bp; a.pose(this.T, dt) }
      if (this.mode === 'play' && this.T > this.tEnd) { if (this.wantReplay && !this.replay && !this.noReplay) { this.wantReplay = false; const c = this.hit && !this.hit.miss ? this.hit.tc : this.res.end.t; this.save = this.T; this.T = c - .42; this.replay = { sp: .30, end: c + (this.res.outcome.runs === 6 ? .75 : .55) }; this.tEnd = 1e9; this.cam = 'replay'; this.cut = true; this.on.replay?.(true) } else this.finish() }
      if (this.replay && this.T > this.replay.end) this.finish()
    }
    if (this.mode === 'idle') this.ballPos(-1, this.bp ??= V())
    w.ball.position.copy(this.bp); w.ball.rotation.x -= dt * 22 * ts; const inAir = this.mode !== 'idle' && this.T > 0 && !(this.hold && !this.replay); if (inAir) { this.trail.unshift(this.bp.clone()); if (this.trail.length > w.trailN) this.trail.length = w.trailN } else this.trail.length = Math.max(0, this.trail.length - 2)
    w.setTrail(this.trail, this.fever ? 1 : this.hit && !this.hit.miss ? .7 : .4, this.fever ? '#ff7a1f' : this.trailCol || '#ffe2b0'); if (this.fever && inAir) w.emit(1, 2, [this.bp.x, this.bp.y, this.bp.z], { spread: .1, up: .6, vel: .8, size: .22, life: .45, cols: ['#ff8a1f', '#ffd23f', '#ff4a1f'] })
    this.broke?.forEach((b, i) => w.setStumps(i, b ? this.T - b.t : 0, b?.dx, b?.z)); this.guides(); this.camera(dt); const fx = this.cam === 'follow' ? this.bp : this.userBats ? V(0, 0, 4) : V(0, 0, this.T < 0 ? this.b.root.position.z + 6 : 3); w.focus(clamp(fx.x, -60, 60), clamp(fx.z, -60, 60))
  }
  guides() {
    const w = this.w, d = this.d, on = this.mode === 'run' && d; w.mark.visible = false; w.hit.visible = w.zone.visible = false
    if (on && this.userBats && this.T > -.15 && this.T < this.tc) { if (this.T < d.t1) { w.mark.visible = true; w.mark.position.set(d.xp, .02, d.zp); w.mark.material.opacity = clamp((this.T + .15) * 6, 0, .9); w.mark.scale.setScalar(1 + .15 * Math.sin(this.T * 30)) }
      const c = S.ballAt(d, this.tc), lead = this.tIdeal - this.T, k = Math.max(0, lead); for (const m of [w.hit, w.zone]) { m.visible = true; m.position.set(c.x, c.y, c.z); m.quaternion.copy(w.cam.quaternion) } w.hit.scale.setScalar(1 + k * 5.2); const good = Math.abs(lead) < this.win; w.hit.material.color.set(good ? '#b8f23c' : lead < 0 ? '#ff2e55' : '#ffffff'); w.hit.material.opacity = lead < -.09 ? .2 : .95; w.zone.material.opacity = good ? .95 : .4; w.zone.scale.setScalar(good ? 1.18 : 1) }
    if (!this.userBats && this.aimAt && this.mode !== 'play') { w.mark.visible = w.dot.visible = true; w.mark.position.set(this.aimAt[0], .02, this.aimAt[1]); w.dot.position.copy(w.mark.position); w.mark.scale.setScalar(1.6 + .2 * Math.sin(w.u.t.value * 5)); w.mark.material.opacity = 1 } else w.dot.visible = false
  }
  camera(dt) {
    if (this.u1) this.u1.root.visible = this.cam !== 'bowl' // he would stand between you and the pitch
    const c = this.w.cam, port = c.aspect < .85, o = this.off, P = V(), Q = V(); let fov = port ? 46 : 36, k = 6, kl = 9
    if (this.mode === 'play' && !this.replay && this.cam !== 'hail') { const h = this.hit; if (h && !h.miss && this.T > h.tc + (this.userBats ? .06 : .03) && this.cam !== 'ump') { this.cam = 'follow' } const ou = this.res.outcome; if (((ou.boundary && ou.runs === 4) || ou.extra) && this.T > this.tR0 + .75 && this.cam !== 'ump') { this.cam = 'ump'; this.cut = true } }
    if (this.cam === 'bat') { const sp = this.kind === 'spin'; P.set(o * .16, sp ? 3.15 : 2.45, sp ? 15.8 : 15.0); Q.set(-o * .06, sp ? .55 : .95, -2.5); if (port) { P.z += .3 } else { P.set(o * .3, 2.1, 14.2); Q.y = 1.05 } if (this.T > 0 && this.mode === 'run') fov -= 1.6 * Math.min(1, this.T / .5) }
    else if (this.cam === 'bowl') { const bz = this.b.root.position.z, z = Math.max(-31, Math.min(-15.8, bz - 5.4)); P.set(this.arm * .15, 3.35, z); Q.set(0, .7, 7.5); fov = port ? 40 : 30; if (this.T > 0) { fov -= 9 * Math.min(1, this.T / .5); Q.y = .85 } }
    else if (this.cam === 'follow') {
      const b = this.bp, r = Math.hypot(b.x, b.z), v = this.dir ??= V(); if (this.hit) { const [dx, dz] = S.dirOf(this.hit.az, o); v.set(dx, 0, dz) } const six = this.res.outcome.runs === 6, back = port ? 17 : 14, kk = clamp((this.T - this.hit.tc) / .9, 0, 1); if (this.live && this.hit && this.T > this.hit.tc + .35) { P.set(v.x > 0 ? -7.5 : 7.5, port ? 17 : 11, port ? 25 : 21); Q.set(b.x * .30, 0, b.z * .22 - 1); k = 2.6; kl = 5; fov = port ? 56 : 46 }
      else if (this.hold && this.res.end.kind === 'field' && this.T > this.res.tThrow) { Q.set(0, .8, this.res.throwTo * .7); P.set(b.x * .25 + v.x * -8, 7.5, this.res.throwTo * .2 - v.z * 12); k = 3; fov = port ? 46 : 36 }
      else { const cr = Math.min(r, 56), bx = v.x * (cr - back) * kk + b.x * .15, bz = v.z * (cr - back) * kk; P.set(bx + v.z * 3.5, 3.4 + kk * 3.2 + b.y * (six ? .38 : .45), bz * 1 + (1 - kk) * (this.userBats ? 14.6 : -15) - v.x * 3.5); Q.set(b.x + v.x * 2, Math.max(.8, b.y * .96), b.z + v.z * 2); k = 4.2; kl = 12; fov = port ? 50 : 40; if (this.hold) { fov = port ? 30 : 24; Q.set(b.x, Math.max(1, b.y), b.z) } }
    } else if (this.cam === 'ump') { const u = this.u1.root.position; P.set(u.x + 1.1, 1.75, u.z + 3.6); Q.set(u.x, 1.45, u.z); fov = port ? 38 : 30 }
    else if (this.cam === 'hail') { const s = this.st.root.position; P.set(s.x + o * 2.1 + Math.sin(this.T * .5) * .4, 1.25, s.z - 2.7); Q.set(s.x, 1.55, s.z); fov = port ? 40 : 30 }
    else if (this.cam === 'replay') { const b = this.bp, s = Math.min(1, (this.T - this.replay.end + 1.2)); if (this.broke[0] && this.res.end.kind === 'stumps') { P.set(o * 1.9, .75, 12.9); Q.set(-o * .1, .75, 9.4) } else { P.set(o * 4.4, 1.35 + s * .3, 6.4); Q.set(-o * .3, 1.05, 8.6) } if (this.hit && !this.hit.miss && this.T > this.hit.tc + .1) Q.lerp(b, .35); fov = port ? 38 : 30; k = 3 }
    else if (this.cam === 'orbit') { const a = this.w.u.t.value * .07; P.set(Math.sin(a) * 34, 13, Math.cos(a) * 34); Q.set(0, 3, 0); fov = port ? 56 : 44 }
    if (this.cut) { this.cp.copy(P); this.cl.copy(Q); this.fov = fov; this.cut = false } else { const e = 1 - Math.exp(-k * dt), f = 1 - Math.exp(-kl * dt); this.cp.lerp(P, e); this.cl.lerp(Q, f); this.fov += (fov - this.fov) * (1 - Math.exp(-5 * dt)) }
    c.position.copy(this.cp); if (Math.abs(c.fov - this.fov) > .02) { c.fov = this.fov; c.updateProjectionMatrix() } c.lookAt(this.cl)
  }
  skip() { if (this.mode !== 'play' || this.T < (this.tR0 ?? 1e9) + .25) return false; this.wantReplay = false; this.finish(); return true }
  finish() { if (this.mode === 'done') return; this.mode = 'done'; if (this.replay) { this.on.replay?.(false); this.replay = null } this.thrP = null; this.on.done?.(this.res, this.hit) }
  dispose() { this.pool.forEach(a => a.dispose()); this.pool.clear() }
}
export { ease }
