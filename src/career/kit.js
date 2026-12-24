// Building blocks for a season. Every new beat has an id of its own, so saves survive later changes.
export const S = (bg, id, ...s) => ({ id, bg, s })
export const o = (l, d, fx = {}, say) => ({ l, d, fx, say })
/** A smaller decision: press, team talks, family. */
export const D = (id, bg, who, q, ...opts) => ({ id, bg, small: true, d: { who, q, o: opts } })
/** Something to do in a free week: [id, title, what it gives, effects, place, scene]. */
export const A = (id, l, d, fx, bg, ...s) => ({ id, l, d, fx, bg, s })
export const W = (t, q, n, ...acts) => ({ id: `w-${t.toLowerCase().replace(/\W+/g, '-')}`, week: { t, q, n, acts } })
/** A league round you can play as one deciding moment, or sim. */
export const LG = (id, k, t, stake, x = {}) => ({ id, lg: k, m: { t, stake, k, league: true, ...x } })
/** Rounds the club plays without a stop. */
export const SIM = (id, a, b = a) => ({ id, sim: [a, b] })
/** The captain reads the team. `force`: 'in' | 'sub' | 'out' whatever the captain thinks. */
export const SHEET = (id, force, ...s) => ({ id, sheet: true, force, s })
