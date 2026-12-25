// The director. Turns a scene's lines into places, people, poses and cameras. Pure data in, pure data out,
// so tools/story/check.mjs can prove that whoever speaks is on stage in all ten seasons.
// A line may carry stage notes as its sixth item: "pose", "pose@place", "pose@place!camera", and "+dev:sad" for what someone else does.
import { about } from './stage.js'
/** Where someone is when a scene happens somewhere they are not. */
const FROM = { zara: () => 'box', dad: bg => FIELD.has(bg) ? 'bus' : null, mum: bg => FIELD.has(bg) || bg === 'dressing' ? 'stands' : null, dada: bg => FIELD.has(bg) || bg === 'dressing' ? 'stands' : null, tara: bg => FIELD.has(bg) ? 'stands' : null, kane: bg => FIELD.has(bg) || bg === 'dressing' ? 'party' : null }
const FIELD = new Set(['stadium', 'rain', 'gold']), PLACE = { stadium: 'ground', gold: 'ground' }, ALONE = new Set(['box', 'bus', 'stands']), HOME = { dad: 'home', mum: 'home', doc: 'hospital', kane: 'party', rex: 'dressing', dada: 'street', sami: 'street', dev: 'hotel', tara: 'night', ricky: 'party', me: 'home', zara: 'box', raghav: 'workshop', usha: 'school', kabir: 'school', bala: 'school' }
export const homeOf = who => HOME[who] || 'night'
/** Fixed spots: [x, z, turn, height, pose]. */
const SPOT = { bus: { dad: [0, 0, 0, 0, 'drive'] }, box: { zara: [0, -1.55, 0, 0, null] } }
const MARKS = { 1: [[0, 0, .22]], 2: [[-.56, 0, .72], [.56, 0, -.72]], 3: [[-.86, .1, .8], [0, -.62, 0], [.86, .1, -.8]], 4: [[-1.0, .15, .8], [-.3, -.75, .2], [.45, -.75, -.25], [1.05, .15, -.8]] }
const MOOD = { shake: 'angry', heart: 'sad' }, note = s => { const m = /^([a-z]*)(?:@([a-z]+))?(?:!([a-z]+))?((?:\+[a-z]+:[a-z]+)*)$/.exec(s || ''); if (!m) throw new Error(`Bad stage note: ${s}`); return { pose: m[1], set: m[2], cam: m[3], others: Object.fromEntries((m[4] || '').split('+').filter(Boolean).map(x => x.split(':'))) } }
/** @returns {{ set, cast: {id: {p, yaw, y, pose}}, who, cam, talk }[]} one entry a line */
export function direct(lines, bg = 'night', { solo = false } = {}) {
  const N = lines.map(l => note(l[5])), W = lines.map(l => about(l) || 'me'), set = lines.map((l, i) => N[i].set || FROM[W[i]]?.(bg) || PLACE[bg] || bg), rooms = {}
  // Narration stays in the room it interrupts, unless it says otherwise.
  lines.forEach((l, i) => { const R = rooms[set[i]] ||= []; if (!R.includes(W[i])) R.push(W[i]); for (const o in N[i].others) if (!R.includes(o)) R.push(o) })
  for (const s in rooms) { const R = rooms[s]; if (!solo && !ALONE.has(s) && !R.includes('me') && R.length < 3) R.unshift('me'); rooms[s] = R.slice(0, 4) }
  let prev = null
  return lines.map((l, i) => {
    const s = set[i], who = W[i], R = rooms[s].includes(who) ? rooms[s] : [...rooms[s].slice(0, 3), who], M = MARKS[R.length], talk = l[0] !== 'n', cast = {}, n = N[i]
    R.forEach((id, k) => { const f = SPOT[s]?.[id], m = f || M[k]; cast[id] = { p: [m[0], m[1]], yaw: m[2], y: f?.[3] || 0, pose: n.others[id] || (id === who ? n.pose || f?.[4] || (who === 'zara' ? 'idle' : MOOD[l[3]]) || 'idle' : f?.[4] || 'listen') } })
    const near = R.find(x => x !== who), cut = !prev || prev.s !== s, cam = n.cam || (cut ? (R.length > 1 ? 'open' : 'push') : prev.who === who ? (prev.cam === 'tight' ? 'close' : 'tight') : l[3] === 'heart' || l[3] === 'shake' ? 'tight' : R.length > 1 && i % 3 === 1 ? 'over' : 'close'); prev = { s, who, cam }
    return { set: s, cast, who, cam, talk, to: near, enter: cut && i === 0 && R.length > 1 ? R.find(x => x !== 'me') : null }
  })
}
/** Camera for a shot: where it stands, what it looks at, how wide. `H` gives a head position for each person. */
export function frame(S, H, t, port) {
  const h = H[S.who], c = S.cast[S.who], ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) }, low = port ? .27 : .05, drift = Math.sin(t * .35) * .03, seat = c.pose === 'drive' ? .12 : 0
  const close = (d, turn) => { const a = c.yaw * 1.12 + turn * (c.yaw > 0 ? 1 : -1); return { P: [h[0] + Math.sin(a) * d, h[1] - .02 + drift * .4 + seat, h[2] + Math.cos(a) * d], L: [h[0], h[1] - low * d / 1.6, h[2]], f: port ? 36 : 25 } }
  const all = Object.values(H), x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0])), mx = (x0 + x1) / 2, wide = d => ({ P: [mx + .9 + drift * 3, 1.52, d], L: [mx, port ? .92 : 1.15, -.25], f: port ? 46 : 32 }), D = 1.35 + (x1 - x0 + .5) * (port ? 1.75 : .9)
  if (S.cam === 'lie') return { P: [h[0] - 1.05 + drift, h[1] + .75, h[2] + 1.15], L: [h[0], h[1] - .12, h[2] + .1], f: port ? 44 : 32 }
  if (S.cam === 'two' || S.cam === 'wide') return wide(D * (S.cam === 'wide' ? 1.45 : 1) - .12 * ease(t / 6))
  if (S.cam === 'open') { if (t < 2.4) return wide(D * 1.12 - .3 * ease(t / 2.4)); return close(2.0 - .15 * ease((t - 2.4) / 5), .1) }
  if (S.cam === 'ask') { const q = close(port ? 2.7 : 2.1, .12); if (port) q.L[1] -= .1; else { const a = c.yaw * 1.12; q.L[0] += Math.cos(a) * .42; q.L[2] -= Math.sin(a) * .42 } return q }   // room for the answers
  if (S.cam === 'over') return close(2.3 - .1 * ease(t / 6), -.24)
  if (S.cam === 'push') return close(2.5 - .4 * ease(t / 5), -.16)
  return S.cam === 'tight' ? close(1.5 - .08 * ease(t / 5), -.08) : close(1.95 - .12 * ease(t / 6), .1)
}
