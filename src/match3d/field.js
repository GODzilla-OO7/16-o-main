// The field: where the nine fielders stand, and how the fielding side answers a batter
// who keeps finding the same gap. Pure geometry, no rendering, so it can be checked headless.
// A spot is metres on the ground: x across the pitch (+ = off side), z down the ground
// (+ = behind the striker's stumps). Angles follow sim.js: 0 straight, + off side, ±180 behind.
import { ROPE, CREASE_Z } from './sim.js'

export const EDGE = ROPE - 3.5            // the rope, with room for a foot (the presets use the same line)
export const RING = 27                    // the 30-yard circle
export const GAP = 6                      // two fielders cannot stand nearer than this
export const PITCH_KEEP = { x: 2.6, z: 13.5 }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const round = v => Math.round(v * 10) / 10
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Eight sectors of 45 degrees, in the order of their angle.
export const SECTORS = ['straight', 'cover', 'point', 'third', 'behind the wicket', 'fine leg', 'square leg', 'midwicket']
/** Which sector a shot aimed at `az` degrees went into. */
export const sectorOf = az => ((Math.round((((az % 360) + 360) % 360) / 45)) % 8)
/** The angle at the middle of a sector, in degrees, -180..180. */
export const sectorAngle = i => (i > 4 ? i - 8 : i) * 45
export const sectorName = i => SECTORS[((i % 8) + 8) % 8]
/** How far out a spot is: in the ring, in the outfield, or back on the rope. */
export const zoneOf = (p, r = Math.hypot(p.x, p.z)) => r < RING ? 'ring' : r < 46 ? 'outfield' : 'deep'

/** The spot a fielder may actually stand on: off the pitch, inside the rope, clear of the others. */
export function legal(p, others = [], fixed = []) {
  let x = p.x || 0, z = p.z || 0
  const tidy = () => {
    if (Math.abs(x) < PITCH_KEEP.x && Math.abs(z) < PITCH_KEEP.z) x = (x < 0 ? -1 : 1) * PITCH_KEEP.x
    const r = Math.hypot(x, z); if (r > EDGE) { x *= EDGE / r; z *= EDGE / r }
  }
  tidy()
  const all = [...others, ...fixed].filter(Boolean)
  for (let k = 0; k < 14; k++) {
    const near = all.map(o => ({ o, d: dist({ x, z }, o) })).filter(q => q.d < GAP).sort((a, b) => a.d - b.d)[0]
    if (!near) break
    const a = near.d < .01 ? k * 1.7 : Math.atan2(x - near.o.x, z - near.o.z)
    x = near.o.x + Math.sin(a) * GAP; z = near.o.z + Math.cos(a) * GAP; tidy()
  }
  return { x: round(x), z: round(z) }
}

/** The nine spots in the frame a plan is kept in: off side always positive, so a left-hander gets the mirror. */
export const canonical = (home, offSide = 1) => (home || []).map(h => ({ name: h.name, ax: round(h.x * offSide), z: round(h.z) }))
/** Back to metres on the ground for the batter in front of you. */
export const placed = (spots, offSide = 1) => (spots || []).map(s => ({ name: s.name, x: s.ax * offSide, z: s.z }))
/** A preset, in the kept frame. */
export const preset = (home) => canonical(home, 1)

/** The targets a shift aims at: one on the rope, one in the ring, both in the middle of the sector. */
function targetAt(angle, r) {
  const a = angle * Math.PI / 180, dz = -Math.cos(a)
  return { x: Math.sin(a) * r, z: CREASE_Z * (1 - r / 90) + dz * r }
}

/**
 * Move two fielders into the sector the batter keeps hitting: one back on the rope,
 * one into the ring. Returns the new plan and exactly who moved where.
 */
export function shift(spots, sector, fixed = []) {
  const angle = sectorAngle(sector), want = [{ role: 'deep', p: targetAt(angle, 56) }, { role: 'ring', p: targetAt(angle, 26) }]
  let out = (spots || []).map(s => ({ ...s })), taken = new Set(), moved = []
  for (const t of want) {
    const order = out.map((s, i) => ({ i, d: Math.hypot(s.ax - t.p.x, s.z - t.p.z) })).filter(o => !taken.has(o.i)).sort((a, b) => a.d - b.d)
    const pick = order.find(o => o.d > 3) || order[0]
    if (!pick) break
    const from = { x: out[pick.i].ax, z: out[pick.i].z }
    taken.add(pick.i)
    const to = legal(t.p, out.filter((_, j) => !taken.has(j)).map(s => ({ x: s.ax, z: s.z })), fixed)
    out[pick.i] = { ...out[pick.i], ax: to.x, z: to.z }
    if (dist(from, to) > .4) moved.push({ i: pick.i, name: out[pick.i].name, role: t.role, from, to })
  }
  return { spots: out, moved }
}

/** The keeper and the bowler, in the kept frame: they stay where they belong. */
export function fixedFor(kind, offSide = 1) {
  return [{ x: (kind === 'spin' ? .1 : .25) * offSide, z: kind === 'spin' ? 11.35 : 19.5 }, { x: .3, z: -5.6 }]
}

/** A sentence for the player: who went where. */
export function shiftWords(moved, sector) {
  const where = sectorName(sector), say = m => `${m.name} ${m.role === 'deep' ? 'goes back' : 'comes into the ring'}`
  if (!moved.length) return ''
  if (moved.length === 1) return `${say(moved[0])} at ${where}`
  return `${say(moved[0])} and ${say(moved[1])}, both at ${where}`
}

/** Everything the map needs to say about one spot. */
export function describe(p) {
  const r = Math.hypot(p.x, p.z), a = Math.atan2(p.x, -p.z) * 180 / Math.PI
  return { r, angle: a, zone: zoneOf(p, r), sector: sectorName(sectorOf(a)), inside: EDGE - r }
}
export { clamp }
