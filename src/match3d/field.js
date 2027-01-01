// The field: where the nine fielders stand, and how the fielding side answers a batter
// who keeps finding the same gap. Pure geometry, no rendering, so it can be checked headless.
// A spot is metres on the ground: x across the pitch (+ = off side), z down the ground
// (+ = behind the striker's stumps). Angles follow sim.js: 0 straight, + off side, ±180 behind.
import * as Sim from './sim.js'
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

/** What a spot on the ground is called, so the map names the position rather than the man. */
const RING_NAME = ['mid-off', 'cover', 'point', 'third', 'behind the wicket', 'fine leg', 'square leg', 'midwicket']
const DEEP_NAME = ['long-off', 'deep cover', 'deep point', 'deep third', 'behind the wicket', 'deep fine leg', 'deep square', 'deep midwicket']
export function nameAt(p) {
  const r = Math.hypot(p.x, p.z), a = Math.atan2(p.x, -p.z) * 180 / Math.PI
  const i = sectorOf(a)
  if (i === 0 && r <= 46) return a >= 0 ? 'mid-off' : 'mid-on'
  if (i === 0) return a >= 0 ? 'long-off' : 'long-on'
  return (r > 46 ? DEEP_NAME : RING_NAME)[i]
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
    const who = out[pick.i].name
    out[pick.i] = { ...out[pick.i], name: nameAt({ x: to.x, z: to.z }), ax: to.x, z: to.z }
    if (dist(from, to) > .4) moved.push({ i: pick.i, name: who, role: t.role, from, to })
  }
  return { spots: out, moved }
}

/** The keeper and the bowler, in the kept frame: they stay where they belong. */
export function fixedFor(kind, offSide = 1) {
  return [{ x: (kind === 'spin' ? .1 : .25) * offSide, z: kind === 'spin' ? 11.35 : 19.5 }, { x: .3, z: -5.6 }]
}

/** A sentence for the player: who went where, and where the gap opened. */
export function shiftWords(moved, sector) {
  if (!moved.length) return ''
  const where = sectorName(sector)
  const closed = moved.filter(m => !m.open), open = moved.filter(m => m.open)
  const say = m => `${m.name} ${m.role === 'deep' ? 'goes back' : 'comes into the ring'}`
  const a = closed.length === 1 ? `${say(closed[0])} at ${where}` : closed.length ? `${say(closed[0])} and ${say(closed[1])}, both at ${where}` : ''
  const b = open.length ? `${open.map(m => m.name).join(' and ')} ${open.length > 1 ? 'come' : 'comes'} up, so ${open[0].where} is open` : ''
  return [a, b].filter(Boolean).join(', and ')
}

// ── A field a captain would set ───────────────────────────────────────────
/** The sector on the other side of the ground. */
export const opposite = i => ((i + 4) % 8 + 8) % 8

/** A seeded generator: the same match always gets the same field, and a different match a different one. */
export function seedOf(...parts) {
  let h = 2166136261
  for (const p of parts) for (const ch of String(p)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 }
}

/** A fielder taken out of a sector, so the side he has stopped hitting becomes the gap on offer. */
export function openSector(spots, sector, fixed = []) {
  const list = spots || []
  const inSector = list.map((s, i) => ({ i, r: Math.hypot(s.ax, s.z) })).filter(q => sectorOf(Math.atan2(list[q.i].ax, -list[q.i].z) * 180 / Math.PI) === sector)
  if (!inSector.length) return { spots, moved: [] }
  const deep = inSector.filter(q => q.r > 46).sort((a, b) => b.r - a.r)[0]
  const pick = deep || inSector.sort((a, b) => a.r - b.r)[0]
  const from = { x: list[pick.i].ax, z: list[pick.i].z }
  const aim = deep ? targetAt(sectorAngle(sector), 30) : targetAt(sectorAngle(sector + 1), 30)
  const to = legal(aim, list.filter((_, j) => j !== pick.i).map(s => ({ x: s.ax, z: s.z })), fixed)
  if (dist(from, to) < 4) return { spots, moved: [] }
  const out = list.map((s, i) => i === pick.i ? { ...s, name: nameAt({ x: to.x, z: to.z }), ax: to.x, z: to.z } : s)
  return { spots: out, moved: [{ i: pick.i, name: list[pick.i].name, role: 'ring', open: true, where: sectorName(sector), from, to }] }
}

/**
 * The field the fielding side starts an innings with. A base the situation asks for, the tweaks
 * that situation asks for, a third that is this match's own, then a few degrees of drift, so no
 * two matches look the same. stage 0..1 through the innings, pressure 0 (go for wickets) .. 1
 * (protect the rope), kind 'spin' | 'pace', newBatter, hot = the sector this innings has scored in.
 */
export function startPlan({ seed = 0, kind = 'pace', stage = 0, pressure = .5, newBatter = false, hot = null, fixed = [] } = {}) {
  const r = typeof seed === 'function' ? seed : seedOf(seed)
  const rank = clamp(pressure + (stage > .78 ? .24 : stage < .18 ? -.1 : 0) + (newBatter && stage < .6 ? -.12 : 0), 0, 1)
  const centre = rank < .36 ? 0 : rank < .68 ? 1 : 2, roll = r()
  const base = ['attack', 'balanced', 'defend'][clamp(centre + (roll < .3 ? -1 : roll > .7 ? 1 : 0), 0, 2)]
  let spots = preset(Sim.fieldPositions(base, 1, 0)), moved = []
  const want = []
  if (newBatter && stage < .6) want.push({ s: 3, role: 'ring', why: 'a catcher in for the new batter' })
  if (kind === 'spin') want.push({ s: 1, role: 'ring', why: 'a ring field for the spinner' })
  else if (stage < .5) want.push({ s: 7, role: 'deep', why: 'protection on the leg side' })
  if (hot != null && stage > .2) want.push({ s: hot, role: 'deep', why: `a man back at ${sectorName(hot)}` })
  const extras = kind === 'spin'
    ? [{ s: 7, role: 'ring', why: 'a sweeper on the leg side' }, { s: 0, role: 'deep', why: 'a man straight' }, { s: 6, role: 'ring', why: 'square leg in' }]
    : [{ s: 2, role: 'deep', why: 'a man back at point' }, { s: 0, role: 'deep', why: 'a man straight' }, { s: 4, role: 'ring', why: 'a man behind the wicket' }]
  if (r() < .8) want.push(extras[Math.min(extras.length - 1, Math.floor(r() * extras.length))])
  const put2 = t => {
    const aim = targetAt(sectorAngle(t.s), t.role === 'deep' ? 56 : 26)
    const near = spots.map((s, i) => ({ i, d: Math.hypot(s.ax - aim.x, s.z - aim.z) })).sort((a, b) => a.d - b.d)[0]
    if (!near || near.d < 6) return
    const to = legal(aim, spots.filter((_, j) => j !== near.i).map(s => ({ x: s.ax, z: s.z })), fixed)
    if (dist({ x: spots[near.i].ax, z: spots[near.i].z }, to) < 4) return
    const who = spots[near.i].name
    spots = spots.map((s, i) => i === near.i ? { ...s, name: nameAt({ x: to.x, z: to.z }), ax: to.x, z: to.z } : s)
    moved.push({ i: near.i, name: who, role: t.role })
    if (!want.some(w => w.why === t.why)) want.push(t)
  }
  want.forEach(put2)
  // A little drift, so the same plan never lands on the same nine spots twice.
  spots = spots.map(s => {
    const a = Math.atan2(s.ax, -s.z) * 180 / Math.PI + (r() - .5) * 22, rr = Math.hypot(s.ax, s.z)
    const x = Math.sin(a * Math.PI / 180) * rr, z = CREASE_Z * (1 - rr / 90) - Math.cos(a * Math.PI / 180) * rr
    return { ...s, ax: round(x), z: round(z) }
  })
  for (let i = 0; i < spots.length; i++) {
    const p = legal({ x: spots[i].ax, z: spots[i].z }, spots.filter((_, j) => j !== i).map(s => ({ x: s.ax, z: s.z })), fixed)
    spots[i] = { ...spots[i], ax: p.x, z: p.z }
  }
  const name = { attack: 'Attacking', balanced: 'Balanced', defend: 'Defensive' }[base]
  const why = want.filter(w => w.why).map(w => w.why).slice(0, 2)
  return { spots, base, name, why, words: `${name}${why.length ? ` \u00b7 ${why.join(', ')}` : ''}` }
}

/** Everything the map needs to say about one spot. */
export function describe(p) {
  const r = Math.hypot(p.x, p.z), a = Math.atan2(p.x, -p.z) * 180 / Math.PI
  return { r, angle: a, zone: zoneOf(p, r), sector: sectorName(sectorOf(a)), inside: EDGE - r }
}
export { clamp }
