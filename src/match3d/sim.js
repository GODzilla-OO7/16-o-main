// Ball-by-ball physics for the playable match. Pure functions, no rendering, so it can be tuned headless.
// Metres and seconds. The pitch runs along Z: striker's stumps at +10.06, bowler's at -10.06. Release is t = 0.
export const STUMPS_Z = 10.06, CREASE_Z = 8.84, ROPE = 66, BALL_R = 0.036
const G = 9.81, DT = 1 / 60
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const R = () => Math.random()
export const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) * 1.414 }
const lerp = (a, b, t) => a + (b - a) * t
const rad = d => d * Math.PI / 180

// ─── Deliveries ───────────────────────────────────────────────────────────
// len = where it pitches (world z). dev = sideways movement off the pitch, swing = in the air (m, + = towards +X).
export const BALLS = {
  pace: {
    good:    { label: 'Good length', len: 2.6, spd: 1, hint: 'Safe and steady' },
    yorker:  { label: 'Yorker', len: 8.5, spd: 1.02, hint: 'Hard to hit, hard to land' },
    bouncer: { label: 'Bouncer', len: -1.6, spd: 1.03, hint: 'Rushes the batter' },
    outswing:{ label: 'Outswinger', len: 4.2, spd: .97, swing: .42, hint: 'Takes the outside edge' },
    inswing: { label: 'Inswinger', len: 4.6, spd: .97, swing: -.42, hint: 'Aims at the pads and stumps' },
    slower:  { label: 'Slower ball', len: 3.4, spd: .74, hint: 'Ruins their timing' },
  },
  spin: {
    good:    { label: 'Stock ball', len: 5.0, spd: 1, turn: .42, hint: 'Turns away' },
    arm:     { label: 'Arm ball', len: 5.4, spd: 1.12, turn: -.05, hint: 'Goes straight on' },
    wrongun: { label: 'Wrong one', len: 5.0, spd: .98, turn: -.40, hint: 'Turns the other way' },
    flight:  { label: 'Flighted', len: 6.2, spd: .84, turn: .52, hint: 'Tempts the big hit' },
    quick:   { label: 'Quicker one', len: 7.4, spd: 1.28, turn: .12, hint: 'Skids on fast' },
  },
}
const PITCH = { flat: { b: 1, seam: .5, turn: .7 }, green: { b: 1.06, seam: 1.6, turn: .6 }, dusty: { b: .93, seam: .6, turn: 1.6 }, cracked: { b: 1, seam: 1.1, turn: 1.2, rand: .07 } }

/** The pitch as it is now: it breaks up and turns more as the match goes on, and dew at night takes the grip away. */
const worn = (pitch, wear = 0, dew = 0) => { const P = PITCH[pitch] || PITCH.flat; return { ...P, turn: P.turn * (1 + .75 * wear) * (1 - .38 * dew), seam: P.seam * (1 + .3 * wear) * (1 - .3 * dew), rand: (P.rand || 0) + .035 * wear } }
// The wide lines, with a little room for a ball that drifts.
const WIDE = { off: .84, leg: .40 }
/** How far the ball moves sideways off the pitch, for a spot picked by the player. twist: -1..1 towards +X, null for the ball's own turn. Kept inside the wide lines. */
const reach = z => z > 7.85 ? 0 : clamp((CREASE_Z - .4 - z) / 4, 0, 1.3)   // too full to turn
export function turnOf({ kind, type, land, z = land[1], lean = 0, twist = null, pitch = 'flat', offSide = 1, accuracy = 1, arm = 1, round = false, wear = 0, dew = 0, turn = 1 }) {
  const d = BALLS[kind][type], P = worn(pitch, wear, dew), k = reach(z); let dev = kind === 'pace' ? lean * .14 : twist != null ? twist * .82 * (.55 + .45 * P.turn) * (type === 'arm' || type === 'quick' ? .55 : 1) : (d.turn || 0) * offSide * P.turn * (.75 + .35 * accuracy) * turn
  if (round) dev += .2 * arm   // from the other side the ball slants across the batter
  if (k > 0 && !wideSpot(kind, offSide, land)) dev = clamp(dev, ...[(offSide > 0 ? -WIDE.leg : -WIDE.off) - land[0], (offSide > 0 ? WIDE.off : WIDE.leg) - land[0]].map(v => v / k)); return { dev, end: land[0] + dev * k }
}
/** The spot the player may pick: anywhere across the pitch, but not so short that it flies over the batter's head. */
export const pickSpot = (kind, x, z) => [clamp(x, -1.3, 1.3), clamp(z, kind === 'spin' ? -1.2 : -.9, 9.3)]
/** The only way to bowl a wide is to pick a wide spot. A spinner may land it outside leg and turn it back. */
export const wideSpot = (kind, offSide, [x, z]) => x * offSide > .9 || x * offSide < -.45 - (kind === 'spin' ? .45 * reach(z) : 0)
export function makeDelivery({ kind = 'pace', type = 'good', kmh = 138, line = 0, lenShift = 0, accuracy = 1, pitch = 'flat', offSide = 1, arm = 1, round = false, land = null, lean = 0, twist = null, wear = 0, dew = 0, bend = 1, turn = 1 }) {   // land: [x, z] picked by the player; lean: -1..1, extra swing or spin towards +X; bend, turn: a special ball swings or turns more
  const d = BALLS[kind][type], P = worn(pitch, wear, dew), miss = 1 - accuracy
  const v = kmh / 3.6 * d.spd
  // A spot the player picked is the landing point, exactly: no spread on it. Only a delivery the
  // game aims itself (no land) carries the bowler's error.
  const zp = land ? clamp(land[1], kind === 'spin' ? -1.5 : -1.3, 9.4) : clamp(d.len + lenShift + gauss() * (.18 + miss * 1.7), -4.5, 9.4)
  const swing = (d.swing || 0) * offSide * (.6 + .5 * accuracy) * bend + (kind === 'pace' ? lean * .5 : 0)
  const seam = gauss() * .05 * P.seam, dev = land ? turnOf({ kind, type, land, z: zp, lean, twist, pitch, offSide, accuracy, arm, round, wear, dew, turn }).dev + (kind === 'pace' ? seam : 0) : kind === 'spin' ? (d.turn || 0) * offSide * P.turn * (.75 + .35 * accuracy) : seam
  let xs = land ? land[0] + dev * reach(zp) : line + gauss() * (.03 + miss * .22)   // where it should be at the bat
  const fair = !land && !wideSpot(kind, offSide, [line, zp]); if (fair) xs = clamp(xs * offSide, kind === 'pace' ? -.40 : -.5, kind === 'pace' ? .84 : .93) * offSide   // a delivery the game aims never drifts wide by accident
  const zr = kind === 'spin' ? -8.9 : -8.55, x0 = (round ? -.74 : .45) * arm, y0 = kind === 'spin' ? 2.02 : 2.08
  const t1 = (zp - zr) / v, vy0 = (BALL_R - y0 + .5 * G * t1 * t1) / t1, vyb = vy0 - G * t1
  const low = P.rand ? 1 + gauss() * P.rand * 1.6 : 1
  const e = (kind === 'spin' ? .60 : .55) * P.b * low, v2 = v * (kind === 'spin' ? .80 : .86) * (1 + .05 * dew)
  const tb = t1 + Math.max(0, (CREASE_Z - .4 - zp) / v2)
  const xp = xs - dev * reach(zp), vx2 = tb > t1 + .02 ? (xs - xp) / (tb - t1) : 0
  let vy2 = -vyb * e; if (land) { const q = (CREASE_Z - .4 - zp) / v2; if (q > .05) vy2 = Math.min(vy2, (2.08 - BALL_R + .5 * G * q * q) / q) }
  return { kind, type, kmh: kmh * d.spd, v, v2, zr, x0, y0, xp, zp, t1, vy0, vy2, vx2, swing, tb, dev }
}
export function ballAt(d, t) {
  if (t <= d.t1) {
    const k = t / d.t1
    return { x: lerp(d.x0, d.xp, k) - d.swing * 6.75 * k * k * (1 - k) * .5, /* swing comes late: straight out of the hand, then it bends */ y: d.y0 + d.vy0 * t - .5 * G * t * t, z: d.zr + d.v * t }
  }
  const s = t - d.t1
  let y = BALL_R + d.vy2 * s - .5 * G * s * s
  if (y < BALL_R) y = BALL_R + Math.abs(Math.sin(s * 9)) * .05
  return { x: d.xp + d.vx2 * s, y, z: d.zp + d.v2 * s }
}
export function timeAtZ(d, z) { return z <= d.zp ? (z - d.zr) / d.v : d.t1 + (z - d.zp) / d.v2 }

// ─── Shots ────────────────────────────────────────────────────────────────
// aim: degrees, 0 = straight back past the bowler, + = off side, - = leg side.
// LEAD: how long before contact the perfect swipe lands.
export const LEAD = .13
export const SHOTS = { drive: 'Straight drive', cover: 'Cover drive', loft: 'Lofted drive', slog: 'Slog', pull: 'Pull', cut: 'Cut', flick: 'Flick', sweep: 'Sweep', block: 'Defence', dab: 'Late cut', b_leave: 'Left alone' }
export function pickShot({ aim, loft, block }, ball, kind) {
  if (block) return 'block'
  const a = aim, h = ball.y; if (loft && Math.abs(a) > 146) return 'dab'
  if (Math.abs(a) <= 24) return loft ? 'loft' : 'drive'
  if (a > 0) return a < 68 ? (loft && h < .9 ? 'loft' : 'cover') : a < 122 ? (h > .45 ? 'cut' : 'cover') : 'dab'
  const l = -a
  if (h > .82) return l < 40 ? (loft ? 'slog' : 'flick') : 'pull'
  if (loft) return 'slog'
  return l < 62 || kind === 'pace' ? 'flick' : 'sweep'
}
/** What the commentator would call it. */
export function shotName(shot, aim, loft, h) {
  const a = Math.abs(aim), off = aim > 0; if (shot === 'block') return 'Defence'
  if (a <= 12) return loft ? 'Over the bowler' : 'Straight drive'
  if (a <= 40) return loft ? (off ? 'Lofted off drive' : 'Lofted on drive') : off ? 'Off drive' : 'On drive'
  if (a <= 75) return off ? (loft ? 'Inside out' : 'Cover drive') : shot === 'pull' ? 'Pull' : loft ? 'Slog' : 'Flick'
  if (a <= 112) return off ? (loft ? 'Slash over point' : h > .45 ? 'Square cut' : 'Square drive') : shot === 'pull' ? 'Pull' : shot === 'sweep' ? 'Sweep' : loft ? 'Slog sweep' : 'Clipped square'
  if (a <= 146) return off ? (loft ? 'Upper cut' : 'Late cut') : loft ? 'Hook' : 'Leg glance'
  return loft ? 'Ramp' : off ? 'Dab' : 'Fine glance'
}
// How well the shot suits this ball: 1 perfect choice, lower is harder.
function suits(shot, h, off, aim) {
  let s = 1
  if (shot === 'pull') s -= clamp((.75 - h) * .9, 0, .5) + clamp((off - .35) * .7, 0, .4)
  if (shot === 'cut') s -= clamp((.15 - off) * 1.3, 0, .55)
  if (shot === 'cover') s -= clamp((-.02 - off) * 1.6, 0, .45) + clamp((h - .95) * .8, 0, .4)
  if (shot === 'drive' || shot === 'loft') s -= clamp((h - .85) * .9, 0, .45) + clamp((Math.abs(off) - .4) * .8, 0, .35)
  if (shot === 'flick' || shot === 'slog') s -= clamp((off - .18) * 1.2, 0, .5)
  if (shot === 'sweep') s -= clamp((h - .7) * 1.0, 0, .4) + clamp((off - .3) * .8, 0, .3)
  if (shot === 'dab') s -= clamp((-.05 - off) * 1.4, 0, .5)
  if (h < .16 && shot !== 'block') s -= .28            // yorkers are hard to get under
  return clamp(s, .25, 1)
}
export const timingWindow = (skill, ease = 1) => (.030 + .024 * skill / 100) * ease   // half-width of "perfect", seconds

// Contact. err < 0 early, > 0 late. Returns the launch or a miss.
export function strike(d, inp, { skill = 75, ease = 1, offSide = 1, power = 1, fever = false }) {
  const tc = timeAtZ(d, CREASE_Z - .42), b = ballAt(d, tc), off = b.x * offSide
  const shot = pickShot(inp, b, d.kind), fit = Math.min(1, Math.max(inp.user ? .52 : 0, suits(shot, b.y, off, inp.aim)) + (inp.heli && b.y < .3 ? .4 : 0) + .08), w = timingWindow(skill, ease) * (shot === 'block' ? 2.4 : 1) * (fever ? 1.35 : 1)
  const e = inp.err / w, ae = Math.abs(e), q = clamp(1.12 - Math.max(0, ae - .75) * .30, 0, 1) * (.45 + .55 * fit)
  const label = ae < 1 ? 'PERFECT' : ae < 2.1 ? (e < 0 ? 'EARLY' : 'LATE') : e < 0 ? 'TOO EARLY' : 'TOO LATE'
  const base = { shot, name: shotName(shot, inp.aim, inp.loft && !inp.block, b.y), fit, tc, contact: b, label, q, perfect: ae < 1 && fit > .72, err: inp.err }
  if (inp.err > LEAD - .012 || ae > 4.2 || (ae > 2.7 && R() < .55 + (1 - fit) * .4) || (fit < .5 && R() < .22)) return { ...base, miss: true }
  if (shot === 'block') return { ...base, ev: 4 + R() * 5, az: inp.aim * .3 + gauss() * 24, el: -6 + R() * 4, power: .1 }
  // Thin edges fly behind the wicket
  if (ae > (inp.user ? 2.4 : 1.9) && R() < .07 + ae * .04 + (1 - fit) * .15) return { ...base, edge: true, ev: 17 + R() * 13, az: 180 - (14 + Math.abs(gauss()) * 16) * (R() < .82 ? 1 : -1), el: 4 + R() * 24 }
  const early = e < 0 ? 1 : 0
  let az = clamp(inp.aim + (-early + (1 - early)) * Math.max(0, ae - .6) * (inp.user ? 6 : 9) * (inp.aim < 0 ? -1 : 1) * (R() < .7 ? 1 : -1) + gauss() * (inp.user ? 2 + 4 * (1 - q) : 3 + 7 * (1 - q)), -178, 178)
  const fine = inp.loft ? 170 : 156; if (inp.user && Math.abs(az) > fine) az = Math.sign(az || 1) * fine   // straight back means past the keeper, or over him, not into his gloves
  const pw = (.72 + .28 * skill / 100) * power * (fever ? 1.06 : 1)
  if (inp.loft) {
    const ramp = Math.abs(az) > 146, el = ramp ? 44 + gauss() * 4 : clamp(33 + gauss() * 4 + e * -3.2 + Math.max(0, ae - 1) * (R() < .5 ? 9 : -8), 10, 68), hard = inp.user && Math.abs(az) > 112 ? .80 : ['loft', 'slog', 'pull'].includes(shot) ? 1 : .9
    return { ...base, ev: (18.7 + 13.2 * q + (base.perfect ? 1.2 : 0) + gauss() * 1.9) * pw * hard, az, el }
  }
  const pop = ae > 1.5 && R() < .04 + .07 * ae ? 10 + R() * 26 : 0
  return { ...base, ev: (9 + 23 * q) * pw * (shot === 'dab' ? (inp.user ? .82 : .62) : 1), az, el: pop || (-7 + 5 * R() + (1 - q) * 3) }
}

// ─── Field ────────────────────────────────────────────────────────────────
// [name, aim angle (+ off), distance]. Keeper and bowler are added automatically.
export const FIELDS = {
  attack:  [['slip', 163, 15.5], ['point', 88, 25], ['cover', 52, 26], ['mid-off', 16, 28], ['mid-on', -16, 28], ['midwicket', -52, 26], ['square leg', -92, 25], ['deep third', 150, 60], ['deep midwicket', -58, 61]],
  balanced:[['point', 86, 26], ['cover', 48, 27], ['mid-off', 14, 29], ['deep square', -98, 60], ['fine leg', -138, 57], ['long-on', -22, 61], ['deep midwicket', -62, 61], ['deep cover', 70, 61], ['deep third', 148, 60]],
  defend:  [['point', 84, 28], ['cover', 40, 29], ['midwicket', -44, 28], ['fine leg', -142, 58], ['long-on', -17, 62], ['long-off', 17, 62], ['deep midwicket', -78, 62], ['deep cover', 68, 62], ['deep third', 142, 60]],
}
export function dirOf(aim, offSide) { const a = rad(aim); return [Math.sin(a) * offSide, -Math.cos(a)] }
export function fieldPositions(name, offSide, shuffle = 0) {
  const out = FIELDS[name].map(([n, a0, r]) => { const a = a0 + (n === 'slip' ? 0 : gauss() * shuffle); const [x, z] = dirOf(a, offSide); return { name: n, x: x * r, z: CREASE_Z * (1 - r / 90) + z * r } })
    .map(p => { const r = Math.hypot(p.x, p.z); return r > ROPE - 3.5 ? { ...p, x: p.x * (ROPE - 3.5) / r, z: p.z * (ROPE - 3.5) / r } : p })
  return out
}

// Fly the ball from the bat. Returns sampled path at 60 Hz.
export function flight(p0, ev, az, el, offSide, { outfield = 1 } = {}) {
  const [dx, dz] = dirOf(az, offSide), h = ev * Math.cos(rad(el)); let x = p0.x, y = Math.max(p0.y, .06), z = p0.z, vx = dx * h, vz = dz * h, vy = ev * Math.sin(rad(el))
  const P = [[x, y, z]]; let bounced = false, bT = null, rope = null, apex = y
  for (let i = 1; i < 60 * 11; i++) {
    const sp = Math.hypot(vx, vy, vz)
    if (y > BALL_R + .01 || vy > .3) { const k = .0052 * sp; vx -= k * vx * DT; vz -= k * vz * DT; vy -= (G + k * vy) * DT }
    else { const s = Math.hypot(vx, vz), n = Math.max(0, s - (1.5 + s * .13) * outfield * DT); if (s > 0) { vx *= n / s; vz *= n / s } vy = 0; if (!bounced) { bounced = true; bT = i * DT } }
    x += vx * DT; y += vy * DT; z += vz * DT; apex = Math.max(apex, y)
    if (y < BALL_R) { if (!bounced) { bounced = true; bT = i * DT } y = BALL_R; if (vy < -1.2) { vy = -vy * .42; vx *= .80; vz *= .80 } else vy = 0 }
    P.push([x, y, z])
    if (rope == null && Math.hypot(x, z) >= ROPE) { rope = { t: i * DT, six: !bounced }; }
    if (rope && i * DT > rope.t + (rope.six ? 2.2 : .5)) break
    if (Math.hypot(vx, vy, vz) < .25) break
  }
  return { P, bounced, bT, rope, apex }
}
const at = (P, t) => { const f = clamp(t * 60, 0, P.length - 1), i = Math.floor(f), j = Math.min(P.length - 1, i + 1), k = f - i; return [0, 1, 2].map(c => lerp(P[i][c], P[j][c], k)) }

// Who gets there first, and is it a catch?
/**
 * When the fielder's catch has to be set up. His hands must meet the ball at tg (the arrival),
 * and he must never start moving before the ball is hit at tc. If the clip's mark would put the
 * start before contact, the mark is shortened instead, so the pose begins at contact rather than
 * the run beginning before the shot. Returns the clip start (ta) and the run start (tr).
 */
export function catchWindow(tc, tg, mark) {
  const m = Math.max(0, Math.min(mark, tg - tc)), ta = tg - m, tr = Math.max(tc, Math.min(tc + .28, ta - .05))
  return { mark: m, ta, tr }
}

export function chase(fl, men, { from = 0, catching = 78, skip = -1, fix = null } = {}) {
  let best = null
  const end = fl.rope ? fl.rope.t : (fl.P.length - 1) * DT
  men.forEach((m, i) => {
    if (i === skip) return
    const sp = m.keeper ? 5.6 : 6.9, react = m.bowler ? .40 : m.keeper ? .26 : .30
    for (let t = Math.max(from, .06); t <= end; t += DT) {
      const [x, y, z] = at(fl.P, t); if (y > 2.45) continue
      const air = !fl.bounced || t < fl.bT; if (m.keeper && air && t < .8 && !fl.edge) continue; const D = Math.hypot(x - m.x, z - m.z), reach = air ? (y > .3 && y < 2.3 ? 1.65 : 1.2) : 1.05, tau = Math.max(0, t - react), run = sp * (tau - .42 * (1 - Math.exp(-tau / .42)))
      if (D - reach <= run) {
        if (!best || t < best.t) { const strain = clamp((D - run + .15) / reach, 0, 1); let b = { t, i, x, y, z, air, dist: D, strain, side: 0 }
          for (let u = t + DT; u <= Math.min(end - .05, t + (air ? .5 : 1.1)); u += DT) { // time to get in line?
            const [X, Yy, Z] = at(fl.P, u); if (Yy > (air ? 2.2 : .8)) continue; const a2 = !fl.bounced || u < fl.bT; if (air && !a2) break; const D2 = Math.hypot(X - m.x, Z - m.z), t2 = Math.max(0, u - react), r2 = sp * (t2 - .42 * (1 - Math.exp(-t2 / .42)))
            if (D2 <= r2 + .18) { b = { t: u, i, x: X, y: Yy, z: Z, air: a2, dist: D2, strain: 0, side: 0 }; break }
          }
          best = b }
        break
      }
    }
  })
  if (!best) return null
  if (best.air) {
    const spd = Math.hypot(...[0, 1, 2].map(c => (at(fl.P, best.t + .02)[c] - at(fl.P, best.t)[c]) / .02)), short = clamp((.75 - best.t) * 1.0, 0, .55)
    best.pCatch = clamp(.985 - best.strain * .42 - short - clamp((spd - 26) * .012, 0, .2) + (catching - 78) * .004, .06, .99); best.caught = fix ?? R() < best.pCatch
  }
  return best
}

const RUN1 = 2.2, RUNN = 3.0
/** Everything after the bat (or a miss): ball path, fielder, runs, dismissal. Times are from release. */
export function resolve(d, hit, { offSide = 1, field, catching = 78, outfield = 1, cautious = .5, nonStriker = true, manual = false, duel = false, fix = null }) {
  const men = [...field, { name: 'bowler', x: .3, z: -5.6, bowler: true }, { name: 'keeper', x: d.kind === 'spin' ? .1 * offSide : .25 * offSide, z: d.kind === 'spin' ? 11.2 : 19.5, keeper: true }], K = men.length - 1
  if (!hit || hit.miss) {
    const tS = timeAtZ(d, STUMPS_Z), s = ballAt(d, tS), tK = timeAtZ(d, men[K].z - .45), k = ballAt(d, tK), c = ballAt(d, timeAtZ(d, CREASE_Z - .4)), offx = c.x * offSide
    if (Math.abs(s.x) < .145 && s.y < .76) {
      const pad = hit && !hit.miss ? false : R() < (duel ? .42 : .30) && Math.abs(d.xp) < .2 && s.y < .62
      if (pad && duel && d.xp * offSide < -.24) return { men, outcome: { runs: 0 }, end: { t: timeAtZ(d, CREASE_Z - .3), kind: 'pad' }, done: timeAtZ(d, CREASE_Z) + 1.6 }   // pitched outside leg: never out
      if (pad && duel) return { men, outcome: { runs: 0 }, lbw: { hit: true, x: s.x, y: s.y }, end: { t: timeAtZ(d, CREASE_Z - .3), kind: 'pad' }, done: timeAtZ(d, CREASE_Z) + 1.6 }
      if (pad) return { men, outcome: { wicket: 'lbw', runs: 0 }, end: { t: timeAtZ(d, CREASE_Z - .3), kind: 'pad' }, done: timeAtZ(d, CREASE_Z) + 1.6 }
      return { men, outcome: { wicket: 'bowled', runs: 0 }, end: { t: tS, kind: 'stumps' }, done: tS + 1.7 }
    }
    if (duel && Math.abs(s.x) < .36 && s.y < .84 && d.xp * offSide < .42 && d.xp * offSide > -.24 && R() < .55) return { men, outcome: { runs: 0 }, lbw: { hit: false, x: s.x, y: s.y }, end: { t: timeAtZ(d, CREASE_Z - .3), kind: 'pad' }, done: timeAtZ(d, CREASE_Z) + 1.6 }
    if (offx > .98 || offx < -.55 || c.y > 2.15) return { men, outcome: { extra: 'wd', runs: 0 }, end: { t: tK, kind: 'keeper', at: k }, done: tK + 1.0 }
    if (hit?.miss && d.kind === 'spin' && R() < .07) return { men, outcome: { wicket: 'stumped', runs: 0 }, end: { t: tK, kind: 'keeper', at: k }, done: tK + 1.3, near: true }
    return { men, outcome: { runs: 0 }, end: { t: tK, kind: 'keeper', at: k }, done: tK + 1.0, near: Math.abs(s.x) < .30 && s.y < .95 }
  }
  let fl = Object.assign(flight(hit.contact, hit.ev, hit.az, hit.el, offSide, { outfield }), { edge: hit.edge }), g = chase(fl, men, { catching, fix }), drop = null
  const T0 = hit.tc
  if (g && g.air) {
    if (g.caught) return { men, fl, outcome: { wicket: 'caught', runs: 0, by: g.i }, field: g, end: { t: T0 + g.t, kind: 'catch' }, done: T0 + g.t + 1.5, keeperCatch: g.i === K }
    drop = g; const P = fl.P.slice(0, Math.floor(g.t * 60) + 1); let [x, , z] = P[P.length - 1]; const a = R() * 6.283, v = 1.5 + R() * 3; const rest = flight({ x, y: .9, z }, v, 0, 5, 1, { outfield })
    const c = Math.cos(a), s = Math.sin(a); rest.P.slice(1).forEach(q => { const ux = q[0] - x, uz = q[2] - z; P.push([x + ux * c - uz * s, q[1], z + ux * s + uz * c]) })
    fl = { ...fl, P, bounced: true, bT: g.t, rope: null }; g = chase(fl, men, { from: g.t + .8, catching }) || { t: g.t + 1.3, i: g.i, x, y: .04, z, air: false }
  }
  if (fl.rope && (!g || g.t >= fl.rope.t - .01)) return { men, fl, drop, outcome: { runs: fl.rope.six ? 6 : 4, boundary: true }, end: { t: T0 + fl.rope.t, kind: 'rope' }, done: T0 + fl.rope.t + (fl.rope.six ? 1.9 : 1.2), far: chaserFor(fl, men), dist: Math.round(fl.rope.six ? carry(hit) : ROPE) }
  if (!g) { const L = fl.P[fl.P.length - 1]; g = { t: fl.P.length / 60 + .6, i: nearest(men, L), x: L[0], y: L[1], z: L[2], air: false } }
  // Misfields: the ball bursts through his hands and rolls on.
  if (!drop && !g.keeper && g.t < fl.P.length / 60 && R() < (g.strain > .7 ? .16 : .065)) {
    const n = Math.max(2, Math.floor(g.t * 60)), a = fl.P[n - 2], b = fl.P[Math.min(n, fl.P.length - 1)], dx = b[0] - a[0], dz = b[2] - a[2], sp = Math.hypot(dx, dz) * 30, az2 = Math.atan2(dx * offSide, -dz) * 180 / Math.PI + gauss() * 22, P = fl.P.slice(0, n + 1), rest = flight({ x: b[0], y: .08, z: b[2] }, clamp(sp * .62, 4, 11), az2, 5, offSide, { outfield })
    drop = { ...g, ground: true }; fl = { ...fl, P: [...P, ...rest.P.slice(1)], bounced: true, bT: Math.min(fl.bT ?? g.t, g.t), rope: rest.rope ? { ...rest.rope, t: rest.rope.t + g.t, six: false } : null }
    g = chase(fl, men, { from: g.t + .75, catching }) || { t: fl.P.length / 60 + .4, i: g.i, x: rest.P[rest.P.length - 1][0], y: .04, z: rest.P[rest.P.length - 1][2], air: false }
    if (fl.rope && g.t >= fl.rope.t - .01) return { men, fl, drop, outcome: { runs: 4, boundary: true }, end: { t: T0 + fl.rope.t, kind: 'rope' }, done: T0 + fl.rope.t + 1.2, far: chaserFor(fl, men), dist: Math.round(ROPE) }
  }
  // Ground fielding: gather, throw to the nearer end, batters run what is safe.
  const toZ = g.z < 0 ? -STUMPS_Z : STUMPS_Z, dist = Math.hypot(g.x, g.z - toZ), tT = g.t + ({ slide: 1.05, dive: 1.35, barrier: .82, scoop: .52, catch: .62, throw: .58 }[styleOf(g)]) + dist / 27
  const style = styleOf(g); const rel = { slide: .94, dive: 1.25, barrier: .70, scoop: .38, catch: .5, throw: .44 }[style]
  let runs = 0; while (runs < 3 && RUN1 + runs * RUNN + .10 + cautious * .2 < tT) runs++
  if (manual) return { men, fl, drop, live: true, outcome: { runs: 0, boundary: false }, field: g, throwTo: toZ, tThrow: T0 + g.t + rel, tArrive: T0 + tT, end: { t: T0 + g.t, kind: 'field' }, ran: 0, tRun: 0, done: T0 + tT + .3 }
  // They chance one more: the fielding side picks an end to throw at.
  if (duel && runs < 3 && !g.keeper && !men[g.i].bowler && nonStriker) {
    const need = RUN1 + runs * RUNN, ends = [STUMPS_Z, -STUMPS_Z].map(z => { const tA = g.t + (tT - g.t - dist / 27) + Math.hypot(g.x, g.z - z) / 27, sure = z > 0 ? .95 : .78; return { z, tA, p: clamp(.5 + (need - tA) / .7, .04, .94) * sure } })
    if (Math.max(ends[0].p, ends[1].p) > .16 && need - tT < .5 && need - tT > -.35 && R() < .2 + .15 * (1 - cautious)) return { men, fl, drop, outcome: { runs: runs + 1, boundary: false }, chance: { ends, runs }, field: g, throwTo: toZ, tThrow: T0 + g.t + rel, tArrive: T0 + tT, end: { t: T0 + g.t, kind: 'field' }, ran: runs + 1, tRun: need, done: T0 + Math.max(need, tT) + .45 }
  }
  let out = null; const spare = tT - (RUN1 + runs * RUNN)
  if (nonStriker && runs < 3 && spare > -.28 && spare < .3 && R() < .34 * (1 - cautious)) { runs++; if (R() < .42) { out = 'runout'; runs-- } }
  const tRun = runs + (out ? 1 : 0) ? RUN1 + (runs + (out ? 1 : 0) - 1) * RUNN : 0
  return { men, fl, drop, outcome: out ? { wicket: 'runout', runs } : { runs, boundary: false }, field: g, throwTo: toZ, tThrow: T0 + g.t + rel, tArrive: T0 + tT, end: { t: T0 + g.t, kind: 'field' }, ran: runs + (out ? 1 : 0), tRun, done: T0 + Math.max(tRun, tT) + .45 }
}
export const styleOf = g => g.style ||= g.strain > .7 ? (Math.hypot(g.x, g.z) > 57 ? 'slide' : 'dive') : g.y > .7 ? 'catch' : g.dist > 3.5 ? 'scoop' : g.t > .75 && R() < .55 ? 'barrier' : 'throw'
const nearest = (men, p) => men.reduce((b, m, i) => (m.keeper ? b : Math.hypot(m.x - p[0], m.z - p[2]) < Math.hypot(men[b].x - p[0], men[b].z - p[2]) ? i : b), 0)
function chaserFor(fl, men) { const q = fl.P[Math.min(fl.P.length - 1, Math.floor(fl.rope.t * 60))]; return { i: nearest(men, q), x: q[0], z: q[2] } }
function carry(h) { const f = flight({ x: 0, y: .6, z: CREASE_Z }, h.ev, 0, h.el, 1); const i = Math.floor((f.bT ?? f.P.length / 60) * 60); const p = f.P[Math.min(i, f.P.length - 1)]; const d = Math.abs(p[2] - CREASE_Z); return f.bT == null ? Math.max(d, 72) + 18 : Math.max(68, d) }

// ─── AI ───────────────────────────────────────────────────────────────────
const wpick = o => { let r = R() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((r -= o[k]) <= 0) return k; return Object.keys(o)[0] }
export function aiBall({ kind, skill, death, offSide = 1, pitch, fast = true, arm = 1, wear = 0, dew = 0 }) {
  const type = kind === 'pace' ? wpick(death ? { yorker: 3.2, slower: 2, good: 1.6, bouncer: 1.2, inswing: .8, outswing: .8 } : { good: 3.4, outswing: 1.6, inswing: 1.4, bouncer: 1, slower: .8, yorker: .7 }) : wpick({ good: 3.2, arm: 1.2, wrongun: 1, flight: 1.4, quick: .9 })
  return makeDelivery({ kind, type, kmh: kmhOf(kind, skill, fast), line: offSide * (R() < .72 ? .05 + R() * .28 : R() < .6 ? -.12 + R() * .1 : .4 + R() * .2), accuracy: clamp(.50 + skill * .0048 + gauss() * .05, .3, .985) * (1 - .06 * dew), pitch, offSide, arm, wear, dew })
}
/** A ball that ends the way the scorecard says: '6', '4', '1', '0', 'W', 'Wd'. null if none turns up quickly. */
export function stagedBall(label, { kind, fast, arm, offSide, field, pitch = 'flat' }) {
  const W = label.includes('W') && label !== 'Wd', n = parseInt(label) || 0, end = performance.now() + 14
  for (let i = 0; i < 500 && performance.now() < end; i++) {
    const wide = label === 'Wd', d = wide ? makeDelivery({ kind, type: 'good', kmh: kmhOf(kind, 80, fast), land: [offSide * 1.2, 4], pitch, offSide, arm }) : aiBall({ kind, skill: W ? 92 : 70, offSide, pitch, fast, arm }), miss = wide || (W && i % 3 === 0) || (!n && !W && i % 2)
    const hit = miss ? null : strike(d, { aim: (R() * 2 - 1) * 150, loft: n === 6 || W || (n === 4 && R() < .3), block: !n && !W, user: true, err: (R() - .5) * .04 }, { skill: 88, power: n === 6 ? 1.1 : 1, offSide }), res = resolve(d, hit, { offSide, field }), o = res.outcome
    if (wide ? o.extra : W ? o.wicket && o.wicket !== 'runout' : !o.wicket && !o.extra && (o.runs || 0) === n && !!o.boundary === (n === 6 || n === 4)) return { d, hit, res }
  }
  return null
}
export const kmhOf = (kind, skill, fast) => kind === 'spin' ? 80 + R() * 10 : (fast ? 134 : 122) + (skill - 70) * .28 + gauss() * 3
/** AI batter. aggression 0..1.6 from the match situation; pressure: how well the user bowled (0..1). */
export function aiShot(d, { skill, aggression = 1, offSide = 1, good = .6, tail = false, surprise = 0, side = null }) {
  const tc = timeAtZ(d, CREASE_Z - .42), b = ballAt(d, tc), off = b.x * offSide, len = d.zp
  if (off > 1.0 || off < -.6) return null
  if (off > .62 && R() < .75) return null
  const big = clamp(.085 * aggression * (.45 + skill / 150) + (len > 5 && len < 8 ? .05 : 0) + (len < 0 ? .03 : 0) - (len >= 8 ? .10 : 0), .01, .8), loft = R() < big, block = !loft && R() < clamp(.22 - .17 * aggression + good * .08, .02, .5)
  let aim
  if (b.y > .85) aim = off > .25 ? 80 + gauss() * 14 : -72 + gauss() * 22
  else if (off > .22) aim = 48 + gauss() * 24; else if (off < -.02) aim = -52 + gauss() * 22; else aim = gauss() * 30
  if (side != null && R() < .3) aim = side + gauss() * 14   // his favourite shot
  if (loft && aim > 40 && R() < .6) aim = -40 + gauss() * 25
  if (d.kind === 'spin') surprise += clamp((Math.abs(d.dev) - .32) * 1.1, 0, .6)   // big turn beats the bat
  const sg = (.042 + (100 - skill) * .00085) * (1 + good * .55 + surprise * .5) * (len >= 8.0 ? 1.35 : 1) * (tail ? 1.15 : 1)
  return { aim, loft, block, err: gauss() * sg + (d.type === 'slower' ? -.018 : 0) }
}

/** The same ball in the field, with the throw sent to the end you picked. */
export function throwAt(res, z, out) { const e = res.chance.ends.find(q => q.z === z), T0 = res.end.t - res.field.t; return { ...res, chance: null, throwTo: z, tArrive: T0 + e.tA, outcome: out ? { wicket: 'runout', runs: res.chance.runs } : { runs: res.chance.runs + 1, boundary: false }, done: T0 + Math.max(res.tRun, e.tA) + .45 } }
