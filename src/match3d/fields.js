// Field settings: the ready-made fields, moving fielders by hand, and the rival captain who reacts to where you score.
// A field is nine [name, angle, metres]: 0 = straight back past the bowler, + = off side, - = leg side. Keeper and bowler stand where they always do.
import { FIELDS } from './sim.js'
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => ((a + 540) % 360 + 360) % 360 - 180, gapTo = (a, b) => Math.abs(wrap(a - b))
export const RING = 30, MAX_OUT = 5, MAX_FINE = 2, ROPE_IN = 61
export const isOut = r => r > RING + 2
/** What a fielder standing there is called. */
export function nameOf(a, r) {
  const b = Math.abs(a), off = a >= 0, deep = isOut(r)
  if (off) {
    if (b > 154 && r < 22) return 'slip'; if (b > 128 && r < 22) return 'gully'; if (r < 14) return b > 60 ? 'silly point' : 'silly mid-off'
    if (b < 30) return deep ? 'long-off' : 'mid-off'; if (b < 72) return deep ? (b < 50 ? 'long extra cover' : 'deep cover') : b < 45 ? 'extra cover' : 'cover'
    return b < 118 ? (deep ? 'deep point' : 'point') : deep ? 'deep third' : 'short third'
  }
  if (r < 14) return b > 128 ? 'leg slip' : b > 50 ? 'short leg' : 'silly mid-on'
  if (b < 32) return deep ? 'long-on' : 'mid-on'; if (b < 76) return deep ? (b < 48 ? 'cow corner' : 'deep midwicket') : 'midwicket'
  return b < 118 ? (deep ? 'deep square leg' : 'square leg') : deep ? 'fine leg' : 'short fine leg'
}
const F = L => L.map(([a, r]) => [nameOf(a, r), a, r])
/** Every ready-made field keeps to the real rules: five on the boundary at most, and two behind square on the leg side. */
export const PRESETS = [
  { id: 'attack', name: 'Attacking', note: 'Slip in, gaps outside', f: FIELDS.attack },
  { id: 'balanced', name: 'Balanced', note: 'A bit of everything', f: F([[86, 26], [48, 27], [14, 29], [-52, 27], [-98, 60], [-138, 57], [-22, 61], [70, 61], [148, 60]]) },
  { id: 'defend', name: 'Defensive', note: 'Five on the rope', f: F([[84, 28], [40, 29], [-44, 28], [-140, 26], [-17, 62], [17, 62], [-78, 62], [68, 62], [142, 60]]) },
  { id: 'cordon', name: 'Slip cordon', note: 'For edges off the quicks', f: F([[163, 15.5], [168, 17], [138, 16], [88, 26], [48, 27], [14, 29], [-18, 29], [-60, 27], [-135, 56]]) },
  { id: 'yorker', name: 'Yorker field', note: 'Blocks straight hits', f: F([[14, 62], [-14, 62], [-52, 61], [50, 61], [-100, 60], [90, 27], [28, 29], [-30, 29], [150, 26]]) },
  { id: 'leg', name: 'Leg-side trap', note: 'Bowl at the body', f: F([[-24, 61], [-58, 61], [-92, 60], [-132, 57], [-44, 27], [-80, 25], [-12, 29], [50, 28], [92, 27]]) },
  { id: 'off', name: 'Off-side wall', note: 'Bowl outside off', f: F([[24, 62], [58, 62], [92, 61], [146, 60], [38, 27], [72, 26], [108, 25], [-20, 29], [-62, 60]]) },
  { id: 'spin', name: 'Spin web', note: 'Catchers near the bat', f: F([[163, 13.5], [-82, 11], [42, 27], [80, 26], [-20, 29], [18, 60], [-50, 61], [-88, 60], [62, 61]]) },
]
export const presetOf = id => (PRESETS.find(p => p.id === id) || PRESETS[1]).f
/** The field the player bowls to: their own, or a ready-made one. */
export const userField = set => set.field === 'own' && legal(set.own || []).ok ? set.own : presetOf(set.field)
export const fine = ([, a]) => a < -92
export function legal(f) {
  const out = f.filter(m => isOut(m[2])).length, back = f.filter(fine).length
  return { ok: f.length === 9 && out <= MAX_OUT && back <= MAX_FINE, out, back, why: out > MAX_OUT ? `${out} on the boundary. Five is the most allowed.` : back > MAX_FINE ? `${back} behind square on the leg side. Two is the most allowed.` : '' }
}
// Between the angle a fielder has and where he stands on the ground, seen from above. Same sums as fieldPositions in sim.js.
const CREASE = 8.84, rad = d => d * Math.PI / 180
export const toGround = (a, r, off = 1) => [Math.sin(rad(a)) * off * r, CREASE * (1 - r / 90) - Math.cos(rad(a)) * r]
export function toField(x, z, off = 1) {
  let r = Math.hypot(x, z - CREASE), a = 0
  for (let i = 0; i < 12; i++) { const c = CREASE * (1 - r / 90); r = Math.hypot(x, z - c); a = Math.atan2(x * off, c - z) / Math.PI * 180 }
  return [a, r]
}
/** Put one fielder on a spot, kept inside the rope, off the pitch and out of the keeper's way. */
export function moveMan(f, i, x, z, off = 1) {
  const R = Math.hypot(x, z), k = R > 62 ? 62 / R : 1; let [a, r] = toField(x * k, z * k, off)
  if (Math.abs(a) > 172) a = 172 * Math.sign(a || 1); if (Math.abs(a) < 9 && r < 24) a = 9 * Math.sign(a || 1); r = clamp(r, 8, 74)
  return f.map((m, j) => j === i ? [nameOf(a, r), Math.round(a * 10) / 10, Math.round(r * 10) / 10] : m)
}
/** Turns the batter's aim towards the widest hole near it. */
export const gapFinder = f => aim => { let best = aim, w = -1; for (const d of [-26, -13, 0, 13, 26]) { const a = aim + d, m = Math.min(...f.filter(q => Math.abs(q[1]) < 160).map(q => gapTo(q[1], a) * (isOut(q[2]) ? 1 : .8))); if (m > w + 1) { w = m; best = a } } return best }

// ─── The rival captain ────────────────────────────────────────────────────
const SIDE = a => a > 0 ? 'off side' : 'leg side'
export class Captain {
  /** skill 0..1: how quickly he notices, and how many fielders he will move. */
  constructor(skill = .6) { this.skill = clamp(skill, 0, 1); this.log = []; this.last = null; this.note = '' }
  /** One ball he has watched. angle as in FIELDS. */
  saw({ angle, runs, boundary, loft, type, batter, wicket }) { this.log.push({ angle, runs: runs || 0, boundary: !!boundary, loft: !!loft, type, batter, wicket: !!wicket }); if (this.log.length > 60) this.log.shift() }
  /** How much each direction has cost him: recent balls count most, and so do balls hit by the batter on strike. */
  heat(batter) {
    const H = new Array(36).fill(0), n = this.log.length, fade = .93 + .04 * this.skill
    this.log.forEach((b, i) => { if (b.angle == null || Math.abs(b.angle) > 172 || b.runs < 1) return; const w = (b.boundary ? b.runs : b.runs * .35) * fade ** (n - 1 - i) * (b.batter === batter ? 1 : .55); for (let k = 0; k < 36; k++) { const d = gapTo(b.angle, k * 10 - 180); H[k] += w * Math.exp(-d * d / 420) } })
    return H
  }
  at(H, a) { return H[Math.round((wrap(a) + 180) / 10) % 36] }
  /** Boundaries it takes before he acts: one fours-worth for a sharp captain, three for a slow one. */
  get patience() { return 11.5 - 7.7 * this.skill }
  /** The field for the next ball. Starts from the usual one, then covers what hurts, one fielder at a time. */
  field(base, batter) {
    const H = this.heat(batter), f = presetOf(base).map(m => [...m]), moved = [], max = 1 + Math.round(this.skill * 2)
    for (let n = 0; n < max; n++) {
      let hot = null; for (let k = 0; k < 36; k++) { const a = k * 10 - 180; if (Math.abs(a) > 160) continue; const near = Math.min(...f.filter(m => isOut(m[2])).map(m => gapTo(m[1], a))), v = H[k] * clamp((near - 7) / 12, 0, 1); if (v > (hot?.v ?? 0)) hot = { a, v } }
      if (!hot || hot.v < this.patience * (1 + n * .35)) break
      // Settle on the exact middle of the trouble, not on a round number.
      let s = 0, w = 0; this.log.forEach(b => { if (b.boundary && b.angle != null && gapTo(b.angle, hot.a) < 22) { s += wrap(b.angle - hot.a) * b.runs; w += b.runs } }); const a = clamp(wrap(hot.a + (w ? s / w : 0)), -160, 160), spot = [nameOf(a, ROPE_IN), Math.round(a), ROPE_IN]
      const full = f.filter(m => isOut(m[2])).length >= MAX_OUT, back = f.filter(fine).length
      const cand = f.map((m, i) => ({ i, m, c: this.at(H, m[1]) + gapTo(m[1], a) * .004 + (isOut(m[2]) ? .5 : 0) })).filter(({ i, m }) => !moved.includes(i) && (!full || isOut(m[2])) && !(fine(spot) && !fine(m) && back >= MAX_FINE)).sort((p, q) => p.c - q.c)[0]
      if (!cand || (isOut(cand.m[2]) && this.at(H, cand.m[1]) > hot.v * .8)) break
      const from = cand.m; f[cand.i] = spot; moved.push(cand.i); if (n === 0) this.top = { from: from[0], to: spot[0], a: spot[1] }
    }
    const key = moved.map(i => f[i][0] + Math.round(f[i][1] / 12)).join(); this.note = ''
    if (moved.length && key !== this.last) this.note = `${this.top.to[0].toUpperCase()}${this.top.to.slice(1)} goes out. They saw your shots to the ${Math.abs(this.top.a) < 25 ? 'straight boundary' : SIDE(this.top.a)}`; this.last = key
    return f
  }
  /** What he tells the bowler: which balls to bowl more or less, and which side of the bat to bowl. */
  plan(batter) {
    const k = this.skill, w = {}, L = this.log.slice(-24); L.forEach((b, i) => { if (!b.type) return; const r = (i + 1) / L.length, v = b.wicket ? .5 : b.boundary ? -.34 : b.runs ? 0 : .10; w[b.type] = clamp((w[b.type] ?? 1) + v * r * (.3 + k), .3, 2.2) })
    const H = this.heat(batter); let off = 0, leg = 0, str = 0; H.forEach((v, i) => { const a = i * 10 - 180; if (Math.abs(a) < 28) str += v; else if (a > 0) off += v; else leg += v }); const all = off + leg + str
    if (all < this.patience * 2) return { w, line: 0 }
    if (str > all * .5) { w.yorker = (w.yorker ?? 1) * (1 + k); w.slower = (w.slower ?? 1) * (1 + k * .8); w.quick = (w.quick ?? 1) * (1 + k * .6) }
    return { w, line: clamp((leg - off) / all, -1, 1) * .20 * k }   // hit to leg? wider of off. Hit through the off side? into the body
  }
}
/** How sharp the other captain is, from the difficulty and how good their side is. */
export const captainSkill = (ai, rating, extra = 0) => clamp(.55 + ai * .035 + (rating - 78) * .012 + extra, .1, 1)
