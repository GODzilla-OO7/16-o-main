// Which movement to play when. Every choice comes from a hash of the ball, so the same ball always looks the same,
// and nobody plays the same variant twice running. Any clip that is missing falls back to the one the game always had.
import { Actor as Base, clipInfo as stored } from './cast.js'
import { lookFor } from './looks.js'
import * as S from './sim.js'
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), yawTo = (x0, z0, x1, z1) => Math.atan2(x1 - x0, z1 - z0)
export const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ h >>> 15) >>> 0 }
const has = n => !!stored(n.replace('~', '')), pickFrom = (list, k) => list[k % list.length]

// ── Left and right ── "name~" is the clip seen in a mirror, made here instead of stored twice.
const mirrored = new Map(), flip = v => Array.isArray(v) ? [-v[0], v[1], v[2]] : v
/** Timing and hand positions of a clip, mirrored or not. */
export function clipInfo(n) {
  if (!n.endsWith('~')) return stored(n); if (mirrored.has(n)) return mirrored.get(n)
  const c = stored(n.slice(0, -1)), o = { ...c, marks: Object.fromEntries(Object.entries(c.marks).map(([k, m]) => [k, m?.t == null ? m : { ...m, sweet: flip(m.sweet), hand: flip(m.hand), left: flip(m.left), hands: flip(m.hands) }])) }; mirrored.set(n, o); return o
}
const soft = k => k * k * (3 - 2 * k), at = (q, T) => (q.ct || 0) + (T - q.t0) * (q.sp ?? 1)
export class Actor extends Base {
  pose(T, dt) {   // A move that starts while the one before is still fading in: fade from that mixture, or he would jump.
    const tr = this.track; let i = tr.length - 1; while (i > 0 && tr[i].t0 > T) i--; const s = tr[i], p = tr[i - 1], f = p?.fade ?? .16; this.under = i > 1 && T - s.t0 < (s.fade ?? .16) && T >= p.t0 && T - p.t0 < f ? { q: tr[i - 2], w: soft((T - p.t0) / f), T } : null; super.pose(T, dt)
  }
  sample(k, name, t) {
    if (k === 1 && this.under) {
      const u = this.under, P = this.P[1], R = this.rootP[1], B = this.batP[1]; this.under = null; this.sample(1, u.q.clip, at(u.q, u.T)); const o = (this.old ??= [new Float32Array(P.length), new Float32Array(3), new Float32Array(7)]); o[0].set(P); o[1].set(R); o[2].set(B); const r = this.sample(1, name, t), w = u.w
      const mix = (X, O, i) => { let d = 0, l = 0; for (let e = 0; e < 4; e++) d += X[i + e] * O[i + e]; const g = d < 0 ? w - 1 : 1 - w; for (let e = 0; e < 4; e++) { X[i + e] = X[i + e] * w + O[i + e] * g; l += X[i + e] ** 2 } l = 1 / Math.sqrt(l || 1); for (let e = 0; e < 4; e++) X[i + e] *= l }
      for (let i = 0; i < P.length; i += 4) mix(P, o[0], i); for (let e = 0; e < 3; e++) R[e] = o[1][e] + (R[e] - o[1][e]) * w; if (r && o[2][3] ** 2 + o[2][4] ** 2 + o[2][5] ** 2 + o[2][6] ** 2 > .5) { for (let e = 0; e < 3; e++) B[e] = o[2][e] + (B[e] - o[2][e]) * w; mix(B, o[2], 3) } return r
    }
    if (!name.endsWith('~')) return super.sample(k, name, t)
    const r = super.sample(k, name.slice(0, -1), t), P = this.P[k], ix = this.ix; this.pairs ??= Object.keys(ix).map(n => [ix[n], ix[n.endsWith('_l') ? n.slice(0, -1) + 'r' : n]]).filter(([a, b], i, L) => a === b ? !L.some(q => q[1] === a && q[0] !== a) : true)
    for (const [a, b] of this.pairs) { const i = a * 4, j = b * 4; if (a === b) { P[i + 1] *= -1; P[i + 2] *= -1; continue } for (let e = 0; e < 4; e++) { const g = e === 1 || e === 2 ? -1 : 1, q = P[i + e]; P[i + e] = P[j + e] * g; P[j + e] = q * g } }
    this.rootP[k][0] *= -1; return r
  }
}

// ── Choosing ─────────────────────────────────────────────────────────────
const seedOf = (D, salt) => { const d = D.d; return hash(salt + (d ? `${d.xp.toFixed(3)}${d.zp.toFixed(3)}${d.v.toFixed(2)}${d.vx2.toFixed(2)}` : '') + (D.balls || 0)) }
/** list: [name, weight]. Leaves out missing clips and, where there is another, whatever was used last time in this slot. */
function choose(D, slot, list, old, salt = slot) {
  const L = list.filter(([n, w]) => w > .02 && has(n)), last = (D.last ??= {})[slot], M = L.length > 1 ? L.filter(q => q[0] !== last || !L.some(p => p !== q && p[1] > q[1] * .06)) : L
  if (!M.length) return old; let r = seedOf(D, salt) / 4294967296 * M.reduce((s, q) => s + q[1], 0); const n = (M.find(q => (r -= q[1]) <= 0) || M[M.length - 1])[0]; return D.last[slot] = n
}

// ── Batting ──────────────────────────────────────────────────────────────
const STANCES = ['b_idle', 'b_idle_up', 'b_idle_low', 'b_idle_open'], FIDGETS = [['b_guard', 1], ['b_glove', 1], ['b_look', 1], ['b_helmet', .7], ['b_tap', 1], ['b_stretch', .6], ['b_shadow', .9]]
export const stanceOf = name => { const n = STANCES[hash(name + 'st') % 4]; return has(n) ? n : 'b_idle' }
/** Between balls: his own stance, or taking guard, a tug at the gloves, a look round the field. */
export function idleBat(D, name) { nextBall(); D.balls = (D.balls || 0) + 1; const s = stanceOf(name); return choose(D, 'fidget', [[s, 1.6], ...FIDGETS], 'b_idle', 'fid' + name) }
/** When play starts, everyone carries on from the pose they were in instead of jumping, and the batter settles into his stance. */
export function settle(D) {
  D.all.forEach((a, i) => { const s = a.track[0]; if (s && s.sp !== 0) s.ct = (s.ct || 0) + (-90 + D.idleT + i * .37) - D.T })
  const st = D.st, s = st.track[0], n = stanceOf(st.name); if (s.clip !== n && has(n)) st.track.splice(1, 0, { ...s, t0: D.T + .15, clip: n, ct: 0, fade: .5 })
}
export const watching = () => has('n_idle') ? { clip: 'n_idle' } : { clip: 'b_walk', ct: .26, sp: 0 }
export const backingUp = () => has('n_ready') ? { clip: 'n_ready' } : { clip: 'b_walk', ct: .26, sp: 0 }

const AZ = { drive: 0, cover: 46, loft: 4, slog: -55, pull: -80, cut: 84, flick: -46, sweep: -80, dab: 140, block: 0 }
/** Candidates for a stroke, weighted by where the ball is going and by the kind of ball. */
function strokes(shot, az, h, { loft, spin, late, early, heli }) {
  const a = Math.abs(az), low = h < .36, mid = !low && h < 1
  const W = {
    drive: [['drive', a < 17 ? 1 : .4], ['drive_on', az < -4 ? 1.7 : 0], ['drive_check', .9], ['drive_back', spin ? .5 : 1], ['cover_tall', h > 1.1 && az > -10 ? 1 : 0], ['drive_dig', low ? 3 : 0], ['drive_knee', loft && h < .7 ? 1.4 : 0], ['drive_step', spin && mid ? 1.1 : 0], ['drive_early', early && mid ? 5 : 0], ['drive_late', late && mid ? 5 : 0]],
    cover: [['cover', az < 64 ? 1 : .2], ['cover_high', az < 62 ? 1 : .2], ['cover_hold', az < 66 ? .9 : .3], ['cover_knee', az > 52 && !low ? 1.2 : 0], ['cover_square', az > 58 ? 1.6 : 0], ['cover_back', spin ? .5 : 1], ['cover_tall', h > 1 ? 1 : 0], ['drive_dig', low ? 1.6 : 0], ['drive_early', early && mid && az < 50 ? 4 : 0], ['drive_late', late && mid ? 4 : 0]],
    loft: [['loft', a < 34 ? 1 : .3], ['drive_knee', a < 24 && h < .75 ? 1.1 : 0], ['loft_inside', az > 20 ? 2 : 0], ['loft_hold', .9], ['loft_step', spin && mid ? 1.4 : 0], ['loft_heli', heli ? 6 : low ? 2.5 : 0], ['cut_upper', h > 1.1 && az > 20 ? 1 : 0], ['pull_tall', h > 1.1 && az <= 20 ? 1 : 0], ['drive_early', early && mid ? 2.5 : 0], ['drive_late', late && mid ? 2.5 : 0]],
    slog: [['slog', 1], ['slog_flat', 1], ['slog_sweep', spin && az < -40 ? 2 : 0], ['slog_pick', a > 55 ? 1.3 : .5], ['loft_heli', heli ? 6 : low ? 2 : 0]],
    pull: [['pull', h < 1.36 ? 1 : .25], ['pull_tall', 1], ['pull_jab', h < 1.4 ? .9 : .1], ['pull_leg', loft ? 1.1 : .5], ['pull_roll', loft ? 0 : 1.2], ['pull_hook', az < -88 ? 2 : 0]],
    cut: [['cut', az < 100 ? 1.6 : .3], ['cut_low', az < 104 ? 1 : .2], ['cut_late', az > 98 ? 1.6 : 0], ['cut_toes', h > 1.1 ? 2.4 : 0], ['cut_slash', h > 1 ? 2 : 0], ['cut_upper', h > .95 && (loft || az > 96) ? .7 : 0]],
    flick: [['flick', a < 96 ? 1 : .2], ['flick_back', a < 110 ? 1 : .3], ['flick_walk', a > 52 && a < 112 && !low ? 1.3 : 0], ['flick_glance', a > 90 ? 2 : 0], ['flick_whip', a < 104 ? 1 : 0], ['flick_dig', low ? 2.5 : 0]],
    sweep: [['sweep', a < 124 ? 1 : .3], ['sweep_hard', a < 118 ? 1.1 : .1], ['sweep_paddle', a > 110 ? 2 : 0]],
    dab: loft && a > 120 ? [['dab_ramp', az > 0 ? 1.6 : .8], ['dab_scoop', az < 0 ? 1.6 : .6], ['cut_upper', h > 1.15 && az > 0 ? 1.5 : 0], ['pull_hook', h > 1.15 && az < 0 ? 1.5 : 0]] : [['dab', 1], ['dab_guide', 1], ['cut_slash', h > 1.25 ? 1 : 0], ['cut_late', .8], ['dab_rev', spin && !low && h < .8 && az > 104 ? .9 : 0], ['sweep_rev', spin && h < .8 && az > 70 ? .9 : 0]],
    block: [['block', 1], ['block_back', spin ? .5 : 1], ['block_soft', spin ? 1.4 : 0], ['block_dig', low ? 3 : 0], ['block_high', h > .95 ? 2 : 0]],
  }
  return W[shot] || []
}
/** Picks the stroke, looking for one that would really meet the ball there. -> { clip, aside }: aside moves him in off the line when he misses. */
export function stroke(D, hit) {
  const st = D.st, o = D.off, b = hit.contact, az = hit.miss || hit.edge ? AZ[hit.shot] ?? 0 : hit.az, L = hit.label || '', spin = D.kind === 'spin', aside = hit.miss ? -o * .12 : 0
  st.track = st.track.filter(s => s.t0 <= Math.max(D.T, -.3))   // whatever he was about to do instead is off
  const list = strokes(hit.shot, az, b.y, { loft: hit.el > 9, spin, late: L.startsWith('TOO LATE'), early: L.startsWith('TOO EARLY'), heli: /HELI/i.test(hit.name || '') }).map(([n, w]) => {
    const m = has(n) && clipInfo(n).marks.contact; if (!m?.sweet) return [n, 0]; const s = st.s, dx = b.x - o * m.sweet[2] * s - D.p0[0], dz = b.z + m.sweet[0] * s - D.p0[1], dy = Math.max(0, Math.abs(b.y - m.sweet[1] * s) - .13)   // the blade is a quarter of a metre long
    const far = Math.max(0, Math.abs(dx) - .42) + Math.max(0, -.35 - dz, dz - .45), move = Math.hypot(dx, dz); return [n, w * Math.exp(-(((dy + far) / .17) ** 2) - (move / .42) ** 2)]
  }), top = Math.max(...list.map(q => q[1]), 1e-9)
  const clip = choose(D, 'shot' + st.name, list.map(([n, w]) => [n, w / top]), hit.shot); return { clip, aside }
}
/** Where on the blade the ball lands: slides up or down it to the real height, within the middle of the bat. */
export function blade(st, b) { const p = st.batPoint(-.5).clone(), q = st.batPoint(-.6).clone().sub(p), l = q.lengthSq(); return -.5 - clamp(((b.x - p.x) * q.x + (b.y - p.y) * q.y + (b.z - p.z) * q.z) / l * .1, -.12, .15) }

/** Balls he does not play at: shoulder arms, duck, sway. Starts once the moment for a shot has gone, sooner when the ball is out of reach. */
export function leaveLater(D) {
  const d = D.d, tc = D.tc, b = S.ballAt(d, tc), off = b.x * D.off, far = b.y > 1.85 || off > 1 || off < -.62, t = far ? tc - .26 : D.tIdeal + .06
  D.at(Math.max(.02, t), () => {
    if (D.mode !== 'run') return; const L = b.y > 1.3 ? [['duck', Math.abs(off) < .55 ? 1.6 : .3], ['sway', 1], ['leave_back', .8], ['leave_drop', b.y < 1.7 ? .8 : 0]] : b.y > .85 ? [['leave_back', 1.2], ['leave_drop', off < .3 ? 1 : .3], ['b_leave', .3]] : off > .16 || off < -.3 ? [['b_leave', 1], ['leave_inside', 1.2]] : []
    if (!L.length) return; const c = choose(D, 'leave', L, 'b_leave'), k = clipInfo(c), past = k.marks.past?.t ?? .32, left = Math.max(.05, tc + .03 - D.T), sp = clamp(past / left, 1, 2.3), s = { clip: c, to: D.p0, yaw: D.off * Math.PI / 2, noLook: true }
    D.st.track.push({ ...s, t0: D.T, ct: Math.max(0, past - left * sp), sp, fade: .12 }, { ...s, t0: D.T + left, ct: past, sp: 1, fade: 0 })
  })
}
/** What the batter does once the stroke is over. */
export function after(D, hit, res, tc) {
  const st = D.st, o = D.off, out = res.outcome, s = { to: D.pb, yaw: o * Math.PI / 2, noLook: true }; if (!hit || out.wicket) return
  if (hit.miss) { if (!out.extra && has('b_beaten')) st.track.push({ ...s, t0: tc + .62, clip: 'b_beaten', fade: .32 }); return }
  if (res.ran) return
  if (hit.edge && has('b_edge')) return void st.track.push({ ...s, t0: tc + .42, clip: 'b_edge', fade: .28 })
  const last = st.track[st.track.length - 1].clip, high = !/^(block|dab|leave|cut_late|cut_upper|sweep_rev|sweep_paddle|drive_(dig|check|late)|cover_square)/.test(last)
  if (has('b_settle')) st.track.push({ ...s, t0: tc + .72, clip: high && has('b_settle_high') ? 'b_settle_high' : 'b_settle', fade: .5 }, { ...s, t0: tc + 2.4, clip: stanceOf(st.name), fade: .4 })   // the bat comes down and he gets ready again
  if (out.boundary && (out.runs === 6 || hit.perfect)) { const c = choose(D, 'joy', [['', .001], ['b_fist', 1], ['b_punch', 1], ['b_raise_turn', .6]], null); if (c && has(c)) { st.track = st.track.filter(q => q.t0 < tc + 1.5); st.track.push({ ...s, t0: tc + 1.5, clip: c, noLook: false, yaw: o * Math.PI / 2 * .6, fade: .35 }) } }
}
export function batterOut(D, t0) {
  const c = choose(D, 'out', [['b_out', 1], ['b_out_sky', 1], ['b_out_swish', .8]], 'b_out'), yaw = D.off * Math.PI / 2, p = D.pb; D.st.track.push({ t0, clip: c, ct: c === 'b_out' ? .35 : .1, to: p, yaw, noLook: true, fade: .35 })
  if (has('b_walkoff')) D.st.track.push({ t0: t0 + 1.9, clip: 'b_walkoff', from: p, to: [p[0] + D.off * 2.3, p[1] - .2], t1: t0 + 3.9, yaw, noLook: true, fade: .4 })
}
export const raise = D => choose(D, 'raise', [['b_raise', 1], ['b_raise_wide', 1], ['b_raise_turn', 1], ['b_punch', .5]], 'b_raise')

// ── Bowling ──────────────────────────────────────────────────────────────
/** Each bowler keeps one action for life, from his style and his name. */
export function action(look, kind) {
  const h = hash(look.name + 'a'), c = kind === 'pace' ? pickFrom(look.bowl === 'fast' ? ['bowl_high', 'bowl_leap', 'bowl_pace', 'bowl_whip', 'bowl_front', 'bowl_sling', 'bowl_leap', 'bowl_stiff', 'bowl_whip'] : ['bowl_pace', 'bowl_high', 'bowl_front', 'bowl_leap', 'bowl_high', 'bowl_sling', 'bowl_front', 'bowl_stiff', 'bowl_pace'], h) : ['leg', 'chinaman'].includes(look.bowl) ? pickFrom(['bowl_leg', 'bowl_leg', 'bowl_spin'], h) : pickFrom(['bowl_off', 'bowl_spin', 'bowl_flat', 'bowl_drift'], h), old = kind === 'pace' ? 'bowl_pace' : 'bowl_spin', clip = has(c) ? c : old, m = clipInfo(clip).marks
  return kind === 'pace' ? { clip, foot: m.foot ?? 3.44, end: m.end ?? 5.4, run: 9.5, sp: 6 } : { clip, foot: m.foot ?? 1.84, end: m.end ?? 2.34, run: 3.6, sp: 3.4 }
}
/** A ball that did not take a wicket: head in hands, a stare, applause, a kick at the turf. */
export function bowlerFeels(D, res, hit, tR) {
  const b = D.b, out = res.outcome, end = b.track[b.track.length - 1]; if (out.wicket || res.live || end.clip !== 'f_ready' || res.field && res.men[res.field.i].bowler || res.throwTo < 0) return
  const L = res.near || hit?.edge || res.drop && !res.drop.ground ? [['w_head', 1.4], ['w_kick', .5]] : out.boundary ? [['w_hips', 1.2], ['w_kick', .7], ['w_head', .3]] : !out.runs && !out.extra ? [['w_clap', .8], ['w_hips', .4], ['w_brow', .8], ['f_ready', .6]] : []
  const c = L.length && choose(D, 'feel', L, null); if (c && c !== 'f_ready') b.track.push({ t0: Math.max(tR + (out.boundary ? .5 : .18), end.t0 + .3), clip: c, to: end.to, yaw: 0, fade: .28 })
}

// ── Fielding ─────────────────────────────────────────────────────────────
/** Standing about between balls, and getting low as the bowler runs in. Each man has his own habit. */
/** Umpires never signal the same way twice running. n: a number that changes from ball to ball. */
const UMPS = { u_idle: ['u_front', 'u_back', 'u_idle', 'u_hat'], u_out: ['u_out_slow', 'u_out_sharp', 'u_out'], u_four: ['u_four_wave', 'u_four'], u_six: ['u_six_tall', 'u_six'], u_wide: ['u_wide_full', 'u_wide'] }
export function umpire(clip, n = 0) { const c = UMPS[clip] ? pickFrom(UMPS[clip], Math.abs(Math.floor(n))) : clip; return has(c) ? c : clip }
let ball = 0; export const nextBall = () => { ball++ }   // so a man does not stand the same way all over
/** Where in a running loop the legs are closest to how the next movement begins, so the last stride runs into it. */
const strides = new Map()
export function stride(a, loop, next) {
  const k = loop + next; if (strides.has(k)) return strides.get(k); const c = stored(loop), A = ['thigh_l', 'thigh_r', 'calf_l', 'calf_r', 'upperarm_l', 'upperarm_r'].map(n => a.ix[n] * 4); a.sample(0, next, 0); const P = a.P[0].slice(); let best = 9, t = 0
  for (let i = 0; i < 24; i++) { a.sample(0, loop, c.dur * i / 24); let e = 0; for (const j of A) { let d = 0; for (let q = 0; q < 4; q++) d += P[j + q] * a.P[0][j + q]; e += 1 - Math.abs(d) } if (e < best) { best = e; t = c.dur * i / 24 } } strides.set(k, t); return t
}
export const waiting = name => { const c = pickFrom(['idle', 'm_wait', 'm_stand', 'w_hips', 'i_stretch', 'i_fold', 'i_bounce', 'i_loose', 'm_loose', 'm_wait', 'i_shout', 'm_stand'], hash(name + 'w' + (hash(name + ball) % 3))); return has(c) ? c : 'idle' }
export const keeperWaits = () => ball % 3 === 1 && has('k_clap') ? 'k_clap' : 'k_squat'
export const bowlerWaits = () => { const c = pickFrom(['w_ball', 'w_shine'], ball); return has(c) ? c : has('w_ball') ? 'w_ball' : 'idle' }
export function crouch(name, p) { const r = Math.hypot(p.x, p.z - S.CREASE_Z), c = /slip|gully/.test(p.name || '') ? 'f_slip' : r > 45 ? pickFrom(['f_ready', 'f_knees'], hash(name)) : pickFrom(['f_ready', 'f_low', 'f_ready', 'f_knees'], hash(name)); return has(c) ? c : 'f_ready' }
const lefty = a => !a.mirror && lookFor(a.name).arm === 'L', SHAPES = { throw: ['throw', 'throw_side', 'throw_under', 'throw_jump'], scoop: ['scoop', 'scoop_under'], barrier: ['barrier', 'barrier_side'], slide: ['slide', 'slide_hook'] }
/** The throw that suits the distance. All of them let go at the same moment. */
export function throwing(D, a, res, fam = 'throw') {
  const g = res.field, d = g ? Math.hypot(g.x, g.z - (res.throwTo ?? 0)) : 40, side = hash(a.name + 'arm') % 3 === 0, w = { throw_under: d < 15 ? 3 : 0, scoop_under: d < 17 ? 3 : 0, throw_jump: d > 24 ? 1.1 : .15, throw_side: d < 34 ? 1.2 : side ? .6 : 0, barrier_side: d < 36 ? 1.2 : .3, slide_hook: 1 }
  return choose(D, 'thr' + fam, SHAPES[fam].map(n => [n, w[n] ?? (n === 'throw' || n === 'scoop' ? (d < 13 ? .1 : 1) : 1)]), fam) + (lefty(a) ? '~' : '')
}
export const family = c => { c = (c || '').replace('~', ''); for (const f in SHAPES) if (SHAPES[f].includes(c)) return f; return c.startsWith('dive') ? 'dive' : c }
/** Turns the old choice of clip into a variant, and says where his hands will be. old: { clip, hx, hz, mark }. */
export function fielding(D, { g, kind, a, home, lf, fw, res, old }) {
  const mir = a.mirror ? -1 : 1, f = family(old.clip), use = (clip, key = 'catch', t) => { const c = clipInfo(clip), m = c.marks[key]; if (m?.t == null) return old; const h = f === 'dive' || key === 'catch' ? m.hands : m.hand; return { clip, hx: h[0] * mir, hz: h[2], mark: t ?? m.t, end: c.marks.end || 0, side: (c.marks.side || 0) * (clip.endsWith('~') ? -1 : 1) * mir } }
  if (kind === 'drop' && SHAPES[f] && f !== 'slide') { const q = fumble(g); if (q) return { ...q, hx: q.hx * mir } }
  if (SHAPES[f]) return use(throwing(D, a, res, f), 'pick')
  const s = a.s, dx = g.x - home[0], dz = g.z - home[1], run = Math.hypot(dx, dz) || 1, front = (dx * fw[0] + dz * fw[1]) / run, right = (dx * lf[0] + dz * lf[1]) * mir < 0 ? '~' : '', y = g.y / s
  if (f === 'dive') {
    if (y < .35 && (kind === 'field' || g.ground || front < .75)) return { ...use('dive_l' + right), hx: (right ? -2.62 : 2.62) * mir, hz: .24, mark: .62, side: (right ? -1.9 : 1.9) * mir }
    return use(choose(D, 'dive', [['dive_l' + right, y < .3 ? .02 : 1], ['dive_one' + right, y > .45 && g.strain > .86 ? 1.3 : y > .3 ? .3 : 0], ['dive_fwd', front > .75 && y < .7 ? 2.5 : 0]], old.clip))
  }
  const near = (c, sd = .2) => Math.exp(-(((y - clipInfo(c).marks.catch.hands[1]) / sd) ** 2)), L = [['catch_low', near('catch_low', .28)]]
  for (const [c, w] of [['catch_waist', 1], ['catch_chest', 1], ['catch_head', 1], ['catch_high', 1], ['catch_knee', kind !== 'field' && y < .95 ? 1.5 : 0], ['catch_over', front < -.6 && run > 3 && kind !== 'field' ? 3 : 0], ['catch_leap', y > 2.05 ? 1.6 : 0], ['catch_run', front > .8 && run > 3 && kind !== 'field' ? 1.5 : 0], ['catch_side', kind !== 'field' && Math.abs(front) < .7 && run > .5 ? 1.4 : 0]]) if (w && has(c)) L.push([c, w * near(c)])
  const c = choose(D, 'catch', L, old.clip); return use(c === 'catch_side' ? c + right : c)
}
/** 0: ball in the right hand, 1: left, .5: both. Slides across when he moves on to the next clip. */
export function grip(a, T) {
  const one = s => { const c = s?.clip || '', m = c.endsWith('~'), f = family(c); return SHAPES[f] ? m ? 1 : 0 : c.startsWith('dive_one') ? m ? 0 : 1 : .5 }, tr = a.track; let i = tr.length - 1; while (i > 0 && tr[i].t0 > T) i--
  const k = clamp((T - tr[i].t0) / Math.max(.01, tr[i].fade ?? .16), 0, 1); return i ? one(tr[i - 1]) * (1 - k) + one(tr[i]) * k : one(tr[i])
}
/** The ball has burst through and he has to go after it himself. */
export function chaseAgain(D, a, res, t) {
  const g = res.drop, f = res.field, p = D.fp, w = yawTo(p[0], p[1], f.x, f.z), y = yawTo(f.x, f.z, 0, res.throwTo), q = [f.x - Math.sin(y) * .5 * a.s, f.z - Math.cos(y) * .5 * a.s], t0 = D.tc + g.t + (g.ground ? .62 : .5), v = Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.max(.2, t - t0); if (v < .3 || t - t0 < .2) return q
  const c = v > 4.4 ? 'run' : v > 1.9 ? 'jog' : 'walk'; a.track.push({ t0, clip: c, sp: clamp(v / clipInfo(c).marks.speed, .6, 1.6), from: p, to: q, t1: t, yaw: w, fade: .22 }); return q
}
export const fumble = g => g.ground && has('fumble') ? { clip: 'fumble', hx: clipInfo('fumble').marks.pick.hand[0], hz: clipInfo('fumble').marks.pick.hand[2], mark: clipInfo('fumble').marks.pick.t } : null

// ── Keeper ───────────────────────────────────────────────────────────────
/** at: where the ball is when it reaches him. Returns the track pieces. */
export function keeping(D, t, at, stumping) {
  const kp = D.kp, s = kp.s, p0 = kp.track[0].to, x = -(at.x - p0[0]) / s, y = (at.y ?? .7) / s, ax = Math.abs(x), sd = x < 0 ? '~' : ''
  const L = stumping ? [['k_stump', 1]] : ax > 1.45 ? [['k_dive', 1]] : ax > .5 && y < 1.3 ? [['k_side', 1]] : [[y < .48 ? 'k_low' : y < .9 ? 'k_take' : y < 1.28 && has('k_mid') ? 'k_mid' : y < 1.68 ? 'k_high' : y < 2.05 && has('k_over') ? 'k_over' : 'k_leap', 1]]
  let clip = L[0][0]; if (!has(clip)) clip = 'k_take'; else if (clip === 'k_side' || clip === 'k_dive') clip += sd
  const c = clipInfo(clip), m = c.marks.catch, t0 = t - m.t, z = at.z == null ? D.kz : clamp(at.z + m.hands[2] * s, D.kz - .6, D.kz + .6), to = [at.x + m.hands[0] * s, z], moved = Math.hypot(to[0] - p0[0], to[1] - p0[1]), pre = Math.min(.5, moved * .4)
  const T = kp.track.slice(0, 1), base = kp.track.find(q => q.t0 > -50 && q.clip === 'k_squat'); if (base && base.t0 < t0 - .1) T.push(base)
  kp.track = T; if (moved > .16) kp.track.push({ t0: t0 - pre, clip: 'shuffle', from: p0, to, t1: t0 + .06, yaw: Math.PI, fade: .14 }); kp.track.push({ t0, clip, to, yaw: Math.PI, noLook: clip.startsWith('k_dive'), fade: .12 }); D.kpAt = [to[0] - (c.marks.side || 0) * (clip.endsWith('~') ? -1 : 1) * s, to[1]]; D.kpClip = clip
}

// ── Wickets ──────────────────────────────────────────────────────────────
const JOY = [['celebrate', 1], ['cel_roar', 1.2], ['cel_pump', 1.2], ['cel_sky', 1], ['cel_spin', 1]], RUN = [['wings', 1], ['cel_jog', 1], ['cel_arms', 1]]
const joy = (D, slot) => slot === 'b' && STARS[D.b?.name]?.joy && has(STARS[D.b.name].joy) && !/wings|jog|arms|run/.test(STARS[D.b.name].joy) ? STARS[D.b.name].joy : choose(D, 'joy' + slot, JOY, 'celebrate', 'joy' + slot), cut = (a, t) => { a.track = a.track.filter(s => s.t0 < t) }
/** The taker celebrates, the nearest team-mates run in for high fives, the rest celebrate where they are. */
export function wicket(D, { res, out, E, tR }) {
  const b = D.b, arm = D.arm, catcher = E.kind === 'catch' ? D.fielder() : null, keeper = catcher === D.kp || res.keeperCatch, h = seedOf(D, 'wkt'), diver = catcher && family(D.fclip) === 'dive'
  let star = b, spot = D.bEnd, free = tR + .25   // who the others run to, where, and from when he can take a high five
  if (catcher && catcher !== b && !keeper) { star = catcher; spot = D.fp; const t0 = tR + (diver ? 1.2 : .7); cut(catcher, t0); catcher.track.push({ t0, clip: joy(D, 'c'), to: spot, yaw: D.fy, fade: .3 }); free = t0 + 1.2; if (E.kind !== 'field') { cut(b, tR + .3); b.track.push({ t0: tR + .3, clip: joy(D, 'b'), to: D.bEnd, yaw: yawTo(...D.bEnd, ...spot), fade: .25 }) } }
  else if (E.kind !== 'field') {
    const ask = out.wicket === 'lbw' || out.wicket === 'stumped'; let t = tR + (catcher === b ? .8 : .25), P = catcher === b ? D.fp : D.bEnd, yaw = 0; cut(b, t)
    if (ask) { b.track.push({ t0: tR + .1, clip: 'appeal', to: P, yaw: Math.PI, fade: .2 }); t = tR + 1.5; yaw = Math.PI * .8 }
    if ((STARS[b.name] ? /wings|jog|arms|run/.test(STARS[b.name].joy) : h % 5 < 2) && !ask && catcher !== b) {   // off he goes
      const c = STARS[b.name]?.joy && has(STARS[b.name].joy) && /wings|jog|arms|run/.test(STARS[b.name].joy) ? STARS[b.name].joy : choose(D, 'joyrun', RUN, 'wings'), q = [P[0] + 6 * arm, P[1] + 4.4], d = Math.hypot(6, 4.4), v = clipInfo(c).marks.speed * 1.12, t1 = t + .15 + d / v, y = yawTo(...P, ...q); b.track.push({ t0: t + .15, clip: c, sp: 1.12, from: P, to: q, t1, yaw: y, fade: .25 })
      const slide = h % 3 && has('cel_slide'); b.track.push({ t0: t1, clip: slide ? 'cel_slide' : joy(D, 'b'), to: q, yaw: y, fade: .22 }); spot = slide ? [q[0] + Math.sin(y) * 2.6, q[1] + Math.cos(y) * 2.6] : q; free = slide ? 99 : t1 + 1.1
    } else { b.track.push({ t0: t, clip: joy(D, 'b'), to: P, yaw, fade: .25 }); spot = P; free = t + 1.25 }
  }
  const kp = D.kp, kt = keeper ? tR + (/dive/.test(D.kpClip) ? 1.3 : .55) : tR + .2, kAt = D.kpAt && kp.track.some(s => s.clip === D.kpClip) ? D.kpAt : kp.track[0].to
  if (out.wicket !== 'stumped' && (keeper || kp.track.length <= 2)) { if (!keeper) cut(kp, kt); kp.track.push({ t0: kt, clip: keeper ? joy(D, 'k') : has('k_appeal') && (out.wicket === 'lbw' || h % 2) ? 'k_appeal' : joy(D, 'k'), to: kAt, yaw: Math.PI, fade: .28 }) }
  // team-mates
  const men = D.f.filter(a => a !== star && a !== D.hold).map((a, i) => { const s = a.track[a.track.length - 1], p = s.to; return { a, i, s, p, d: Math.hypot(p[0] - spot[0], p[1] - spot[1]) } }).sort((q, r) => q.d - r.d); let met = 1e9, n = 0
  men.forEach((m, k) => {
    const busy = Math.max(tR + .3 + m.i * .05, (m.s.t1 || 0) + .1, m.s.t0 + .3); if (E.kind === 'field' && D.thr && k > 6) return
    if (n < 4 && m.d > 1.6 && m.d < 34 && E.kind !== 'field') {
      const ang = Math.atan2(m.p[0] - spot[0], m.p[1] - spot[1]) + (n % 2 ? .35 : -.35), q = [spot[0] + Math.sin(ang) * (1.02 + n * .06), spot[1] + Math.cos(ang) * (1.02 + n * .06)], v = 5.6, t0 = busy + .12 * n, d = Math.hypot(q[0] - m.p[0], q[1] - m.p[1]), t1 = t0 + d / v, c = 'run'
      m.a.track.push({ t0, clip: c, sp: v / 6.6, from: m.p, to: q, t1, yaw: yawTo(...m.p, ...q), fade: .2 }, { t0: t1, clip: choose(D, 'mate' + n, [['high5', n ? .6 : 1.4], ['high10', n ? .5 : .8], ['pat', 1], ['clap', .5], ['jump', .4]], 'clap'), to: q, yaw: yawTo(...q, ...spot), fade: .22 }); if (n++ === 0) met = t1
    } else if (m.s.clip.startsWith('f_') || m.s.clip === 'idle') m.a.track.push({ t0: busy, clip: joy(D, 'f' + k % 3), to: m.p, yaw: m.s.yaw, fade: .25 })
  })
  if (n && free < 90 && star !== kp) { const t0 = Math.max(free, met - .15), s = star.track[star.track.length - 1], f = men.find(m => m.d > 1.6 && m.d < 34); star.track.push({ t0, clip: has('high5') ? 'high5' : 'celebrate', to: spot, yaw: f ? yawTo(...spot, ...f.p) : s.yaw, fade: .3 }) }
}

// ── The field works together ──────────────────────────────────────────────
/** A long throw goes through a man who runs in to meet it; a slide on the rope is flicked back to the man behind. */
export function relay(D, res, a) {
  const g = res.field, far = Math.hypot(g.x, g.z - res.throwTo), dur = res.tArrive - res.tThrow; if (far < 44 || dur < 1.35 || seedOf(D, 'relay') % 5 > 2) return null
  const flick = g.style === 'slide', k = flick ? .10 : .56, X = g.x + (0 - g.x) * k + (flick ? 1.2 : 0), Z = g.z + (res.throwTo - g.z) * k, m = D.f.filter(q => q !== a).map(q => { const i = D.f.indexOf(q), h = D.home[i]; return { q, h, d: Math.hypot(h.x - X, h.z - Z) } }).sort((p, q) => p.d - q.d)[0]
  const t1 = res.tThrow + (dur - .42) * k, t2 = t1 + .42, t0 = D.tc + .35; if (!m || m.d / Math.max(.2, t1 - t0) > 7.4) return null
  const y0 = yawTo(m.h.x, m.h.z, X, Z), y1 = yawTo(X, Z, g.x, g.z), y2 = yawTo(X, Z, 0, res.throwTo); m.q.track = m.q.track.filter(s => s.t0 < t0); m.q.relays = true
  D.at(D.T + .001, () => { m.q.track = m.q.track.filter(s => s.t0 < t0); m.q.track.push({ t0, clip: 'run', from: [m.h.x, m.h.z], to: [X, Z], t1: t1 - .22, yaw: y0, sp: clamp(m.d / Math.max(.3, t1 - .22 - t0) / 6.6, .6, 1.2), fade: .2 }, { t0: t1 - .22, clip: 'catch_high', ct: Math.max(0, clipInfo('catch_high').marks.catch.t - .22), to: [X, Z], yaw: y1, fade: .14 }, { t0: t1 + .1, clip: 'throw', ct: .22, to: [X, Z], yaw: y2, fade: .14 }) })
  D.at(t1, () => D.a?.play('catch', { vol: .35 })); D.at(t2, () => D.a?.play('throw_whoosh', { vol: .6 }))
  return { t1, t2, at: D.thrP?.clone?.() || null, X, Z }
}
export function relayBall(thr, from, T, out) {
  const r = thr.relay; r.at ||= from.clone().set(r.X, 1.7, r.Z); const leg = (p, q, k, h) => { out.lerpVectors(p, q, k); out.y += Math.sin(k * Math.PI) * p.distanceTo(q) * h; return out }
  if (T < r.t1) return leg(from, r.at, clamp((T - thr.t0) / (r.t1 - thr.t0), 0, 1), .06); if (T < r.t2) return out.copy(r.at); return leg(r.at, thr.to, clamp((T - r.t2) / (thr.t1 - r.t2), 0, 1), .05)
}
/** Two men go for the same catch and neither calls. -> the other one, or null. */
export function collide(D, g, t, a) {
  if (seedOf(D, 'both') % 3) return null; const m = D.f.filter(q => q !== a).map(q => { const h = D.home[D.f.indexOf(q)]; return { q, h, d: Math.hypot(h.x - g.x, h.z - g.z) } }).sort((p, q) => p.d - q.d)[0]; if (!m || m.d > 27 || m.d < 4) return null
  const y = yawTo(m.h.x, m.h.z, g.x, g.z), P = [g.x - Math.sin(y) * .75, g.z - Math.cos(y) * .75], t0 = Math.max(D.tc + .3, t - m.d / 5.6); if (m.d / Math.max(.2, t - t0) > 7.6) return null
  D.at(D.T + .001, () => { m.q.track = m.q.track.filter(s => s.t0 < t0); m.q.track.push({ t0, clip: 'run', from: [m.h.x, m.h.z], to: P, t1: t, yaw: y, sp: .95, fade: .2 }, { t0: t, clip: 'dive_r', ct: .25, to: P, yaw: y + .5, fade: .1 }, { t0: t + 1.5, clip: 'despair', to: [P[0], P[1]], yaw: y + .5, fade: .4 }) }); return m.q
}
/** Batters who feel it: they cannot leave the bat, the gloves or the helmet alone. */
export const nervous = D => choose(D, 'nerves', [['b_tap', 1.4], ['b_glove', 1.2], ['b_helmet', 1], ['b_look', 1]], 'b_tap')
export const head = () => has('w_head') ? 'w_head' : 'despair'

// ── Players you would know from the back row ─────────────────────────────
// run: metres of run-up. sp: how fast he comes in. clip: his action. joy: what he does when he gets one.
const STARS = {
  'Shoaib Akhtar': { run: 13, sp: 7.6, clip: 'bowl_leap', joy: 'wings' }, 'Brett Lee': { run: 12, sp: 7.3, clip: 'bowl_high', joy: 'cel_pump' }, 'Dale Steyn': { run: 11, sp: 7, clip: 'bowl_whip', joy: 'cel_pump' }, 'Jasprit Bumrah': { run: 7, sp: 4.9, clip: 'bowl_stiff', joy: 'cel_arms' }, 'Lasith Malinga': { run: 10, sp: 6.3, clip: 'bowl_sling', joy: 'cel_roar' },
  'Mitchell Starc': { run: 12, sp: 7, clip: 'bowl_high', joy: 'cel_roar' }, 'Imran Tahir': { run: 4, sp: 3.9, joy: 'cel_run' }, 'Mohammed Siraj': { run: 10.5, sp: 6.7, clip: 'bowl_leap', joy: 'cel_jog' }, 'Shahid Afridi': { run: 5, sp: 5, joy: 'cel_arms' }, 'Shaheen Afridi': { run: 11.5, sp: 6.9, clip: 'bowl_high', joy: 'cel_arms' }, 'Kagiso Rabada': { run: 11, sp: 6.8, clip: 'bowl_leap', joy: 'cel_roar' },
  'Glenn McGrath': { run: 9.5, sp: 5.6, clip: 'bowl_high', joy: 'cel_pump' }, 'Shane Warne': { run: 2.6, sp: 2.3, clip: 'bowl_leg', joy: 'cel_roar' }, 'Muttiah Muralitharan': { run: 4.2, sp: 3.6, joy: 'cel_spin' }, 'Rashid Khan': { run: 5, sp: 4.8, clip: 'bowl_leg', joy: 'cel_spin' }, 'Dwayne Bravo': { run: 9, sp: 5.6, joy: 'cel_spin' }, 'Andre Russell': { run: 9.5, sp: 6, clip: 'bowl_stiff', joy: 'cel_roar' }, 'Wasim Akram': { run: 7.5, sp: 5.6, clip: 'bowl_whip', joy: 'cel_arms' }, 'Zaheer Khan': { run: 9, sp: 5.8, clip: 'bowl_leap', joy: 'cel_pump' }, 'Harbhajan Singh': { run: 4, sp: 3.6, joy: 'cel_roar' }, 'Trent Boult': { run: 10, sp: 6.4, clip: 'bowl_high', joy: 'cel_arms' }, 'Jofra Archer': { run: 8, sp: 5.1, clip: 'bowl_whip', joy: 'cel_arms' },
}
export const starOf = name => STARS[name]
/** How far and how fast a bowler comes in. No two are quite alike. */
export function runUp(K, name, kind) { const s = STARS[name], h = hash(name + 'run') % 100 / 100; if (s) return { ...K, run: s.run, sp: s.sp, clip: s.clip && has(s.clip) ? s.clip : K.clip }; return kind === 'pace' ? { ...K, run: 8.2 + h * 3, sp: 5.6 + h * .9 } : { ...K, run: 2.8 + h * 1.8, sp: 3 + h * .9 } }
