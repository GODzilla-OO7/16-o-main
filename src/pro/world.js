// The living world: players who age and move, clubs with aims, three leagues that play every week. Pure data in, pure data out.
import { CLUBS, LEAGUES, ORDER, AIMS, NATS, NAT_W, NAMES, SLOTS, DEPTH, ROLES, PLURAL } from './data.js'
export const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v))
/** Every career has its own dice, saved with it, so the same save always plays on the same way. */
export function R(s) { let t = s.rng = (s.rng + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const rr = (s, a, b) => a + R(s) * (b - a), ri = (s, a, b) => Math.floor(rr(s, a, b + 1)), any = (s, l) => l[Math.floor(R(s) * l.length)], gz = s => (R(s) + R(s) + R(s) - 1.5) * 1.15, chance = (s, p) => R(s) < p
export const shuffle = (s, l) => { const b = [...l]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R(s) * (i + 1));[b[i], b[j]] = [b[j], b[i]] } return b }
const weigh = (s, l, w) => { let t = R(s) * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((t -= w[i]) <= 0) return l[i]; return l[0] }

// ── Players ──────────────────────────────────────────────────────────────
export const isBowl = r => r === 'pace-bowler' || r === 'spin-bowler', isBat = r => !isBowl(r)
export const ovr = p => Math.round(p.r === 'all-rounder' ? (p.b + p.w) / 2 + 4 : isBowl(p.r) ? p.w : p.b)
/** What a player is worth on the day: rating, then form. */
export const eff = p => ovr(p) + (p.f || 0) * 1.4 - (p.e < 50 ? (50 - p.e) * .16 : 0)
export const potOf = p => Math.max(ovr(p), p.p)
export const club = (s, id) => s.clubs[id], squad = (s, id) => s.players.filter(p => p.c === id), byId = (s, id) => s.players.find(p => p.id === id)
/** Money is in lakh. */
export const money = v => { v = Math.round(v); if (Math.abs(v) >= 100) { const c = v / 100; return `₹${c >= 10 ? Math.round(c) : +c.toFixed(1)} crore` } return `₹${v} lakh` }
export function value(p) { const o = ovr(p), a = p.a, up = a < 25 ? 1 + clamp((potOf(p) - o) / 14, 0, 1.4) : 1; return Math.round(6 * Math.exp((o - 50) * .142) * up * (a > 35 ? .2 : a > 33 ? .4 : a > 30 ? .7 : 1) * (1 + (p.f || 0) * .06)) }
export const wageFor = (p, lg) => Math.max(5, Math.round(5 * Math.exp((ovr(p) - 50) * .118) * LEAGUES[lg].pay))
export function newName(s, nat) { const N = NAMES[nat]; for (let i = 0; i < 40; i++) { const n = `${any(s, N[s.sex === 'w' ? 'w' : 'm'])} ${any(s, N.l)}`; if (!s.used[n]) { s.used[n] = 1; return n } } const n = `${any(s, N[s.sex === 'w' ? 'w' : 'm'])} ${any(s, N.l)}-${any(s, N.l)}`; s.used[n] = 1; return n }
export function make(s, { r, o, a, pot, c = -1, nat }) {
  nat ||= weigh(s, NATS, NAT_W); const d = ri(s, -5, 5), b = r === 'all-rounder' ? o - 4 + d : isBowl(r) ? ri(s, 12, 34) : o, w = r === 'all-rounder' ? o - 4 - d : isBowl(r) ? o : ri(s, 6, 24)
  const p = { id: 'p' + s.nid++, n: newName(s, nat), nat, r, a, b: clamp(Math.round(b), 8, 97), w: clamp(Math.round(w), 5, 97), p: Math.round(clamp(pot ?? o + (a < 25 ? rr(s, 0, 12) : 0), o, 97)), f: 0, inj: 0, c, wg: 0, y: ri(s, 1, 3), st: blank(), k: { m: 0, r: 0, w: 0 } }
  p.wg = c >= 0 ? wageFor(p, s.clubs[c].lg) : 0; return p
}
export const blank = () => ({ m: 0, r: 0, w: 0, s: 0 })
export const avg = p => p.st.m ? p.st.s / p.st.m : 0
/** A teenager from a club's own nets. */
export function youth(s, c, r) { const q = s.clubs[c].q, a = ri(s, 17, 19), o = clamp(q - rr(s, 11, 19), 40, 68); return make(s, { r, o: Math.round(o), a, pot: clamp((q < 62 ? q - 7 : q) + gz(s) * 8 + (chance(s, .08) ? 9 : 0), o + 4, 96), c }) }

// ── A new world ──────────────────────────────────────────────────────────
export function newWorld(seed, sex = 'm') {
  const s = { v: 1, rng: seed | 0, sex, nid: 1, used: {}, year: 1, week: 0, players: [], clubs: [], news: [], done: {}, champs: [] }
  s.clubs = CLUBS.map(c => ({ id: c.id, lg: c.lg, q: c.q, rep: c.q, aim: any(s, Object.keys(AIMS)), bank: 0, boss: newName({ ...s, sex: 'm', used: s.used }, any(s, NATS)) }))
  for (const c of s.clubs) { for (const r in DEPTH) for (let i = 0; i < DEPTH[r]; i++) { const a = ri(s, 19, 34), o = c.q + 3 - i * 3 + gz(s) * 4 - (a < 21 ? 4 : 0); s.players.push(make(s, { r, o: clamp(Math.round(o), 42, 94), a, c: c.id })) } c.bank = income(c) }
  for (let i = 0; i < 24; i++) s.players.push(make(s, { r: any(s, Object.keys(SLOTS)), o: ri(s, 50, 70), a: ri(s, 23, 34) }))
  fixtures(s); return s
}
export const income = c => Math.round(16 * Math.exp((c.q - 50) * .13))
/** Eight clubs, everyone twice, over 14 rounds. */
export function fixtures(s) {
  s.fix = {}; s.tab = {}; s.res = {}
  for (const lg of ORDER) {
    const t = shuffle(s, s.clubs.filter(c => c.lg === lg).map(c => c.id)), half = []
    for (let k = 0; k < 7; k++) { const o = [t[0], ...Array.from({ length: 7 }, (_, i) => t[1 + (i + k) % 7])], g = []; for (let i = 0; i < 4; i++) g.push(k % 2 ? [o[i], o[7 - i]] : [o[7 - i], o[i]]); half.push(g) }
    s.fix[lg] = [...half, ...half.map(g => g.map(([a, b]) => [b, a]))]; for (const id of t) s.tab[id] = { p: 0, w: 0, l: 0, n: 0 }
  }
}
export const table = (s, lg) => s.clubs.filter(c => c.lg === lg).map(c => ({ id: c.id, ...s.tab[c.id] })).sort((a, b) => b.w - a.w || b.n - a.n)
export const pos = (s, id) => table(s, s.clubs[id].lg).findIndex(t => t.id === id) + 1

// ── Teams and results ────────────────────────────────────────────────────
/** Best eleven for a club. `score` lets the coach's trust in you count. */
export function bestXI(list, score = eff) { const xi = [], fit = list.filter(p => !p.inj).sort((a, b) => score(b) - score(a)); for (const r in SLOTS) xi.push(...fit.filter(p => p.r === r).slice(0, SLOTS[r])); for (const p of fit) { if (xi.length >= 11) break; if (!xi.includes(p)) xi.push(p) } const can = p => p.w >= 40; while (xi.filter(can).length < 5) { const add = fit.find(p => can(p) && !xi.includes(p)), out = [...xi].reverse().find(p => !can(p) && p.r !== 'wicket-keeper'); if (!add || !out) break; xi[xi.indexOf(out)] = add } return xi }
export function strength(xi) { const b = xi.map(p => p.b + (p.f || 0)).sort((x, y) => y - x).slice(0, 7), w = xi.map(p => p.w + (p.f || 0)).sort((x, y) => y - x).slice(0, 5), m = l => l.reduce((a, v) => a + v, 0) / Math.max(1, l.length); return { b: m(b), w: m(w), t: (m(b) + m(w)) / 2 } }
/** Share an innings out among real people, so the averages and the caps mean something. */
function share(s, bat, bowl, runs, wkts) {
  const o = [...bat].sort((x, y) => ord(x) - ord(y) || y.b - x.b), L = o.map((p, i) => i < wkts + 2 ? Math.pow(p.b / 60, 2) * [1.35, 1.3, 1.25, 1.1, 1, .8, .6, .4, .3, .2, .15][i] * Math.pow(R(s) + .08, 1.5) : 0), t = L.reduce((a, v) => a + v, 0) || 1, out = {}
  o.forEach((p, i) => { if (i < wkts + 2) out[p.id] = { r: Math.round(runs * .95 * L[i] / t), w: 0, bat: true } })
  const B = [...bowl].sort((x, y) => y.w - x.w).slice(0, 6), W = B.map(p => Math.pow(p.w / 60, 2.4)); for (const p of B) (out[p.id] ||= { r: 0, w: 0 }).bowl = true
  for (let i = 0; i < Math.round(wkts * .93); i++) out[weigh(s, B, W).id].w++
  return out
}
const ord = p => ({ opener: 0, 'middle-order': 1, 'wicket-keeper': 2, 'all-rounder': 3 })[p.r] ?? 4
export function mark(p, h, won) { const bat = 4.9 + Math.min(4.2, h.r / 12), bw = 5 + (h.w || 0) * 1.25 + (h.econ != null ? clamp((8.6 - h.econ) * .25, -1.2, 1.2) : 0); let v = isBowl(p.r) ? (h.bowl ? bw : 5.8) + (h.r > 14 ? .5 : 0) : p.r === 'all-rounder' ? (h.bat && h.bowl ? Math.max(bat, bw) + .3 * (Math.min(bat, bw) - 5) : h.bat ? bat : h.bowl ? bw : 5.8) : h.bat ? bat + (h.w || 0) * .6 : 5.8; return +clamp(v + (won ? .4 : -.2), 3, 10).toFixed(1) }
/** Put a match on a player's record and move their form. */
export function log(p, h, won) { const m = mark(p, h, won); p.st.m++; p.st.r += h.r || 0; p.st.w += h.w || 0; p.st.s += m; p.f = +clamp((p.f || 0) * .72 + (m - 6.1) * .55, -3, 3).toFixed(2); return m }
export function quick(s, A, B, edge = 0) {
  const x = strength(A), y = strength(B); let a = 160 + (x.b - y.w) * 1.25 + gz(s) * 24 + edge, b = 160 + (y.b - x.w) * 1.25 + gz(s) * 24; a = Math.round(clamp(a, 84, 252)); b = Math.round(clamp(b, 84, 252)); if (a === b) chance(s, .5) ? a++ : b++
  const wa = clamp(Math.round(6.5 - (a - 160) / 22 + gz(s) * 2.4), 1, 10), wb = clamp(Math.round(6.5 - (b - 160) / 22 + gz(s) * 2.4), 1, 10); return { a, b, wa, wb, won: a > b }
}
export function post(s, x, y, won, size) { const a = s.tab[x], b = s.tab[y]; a.p++; b.p++; won ? (a.w++, b.l++) : (b.w++, a.l++); a.n += (won ? 1 : -1) * size / 20; b.n -= (won ? 1 : -1) * size / 20 }
export function playOut(s, x, y, table_ = true) { const A = bestXI(squad(s, x)), B = bestXI(squad(s, y)), q = quick(s, A, B), h1 = share(s, A, B, q.a, q.wa), h2 = share(s, B, A, q.b, q.wb); const H = {}; for (const h of [h1, h2]) for (const id in h) { const o = H[id] ||= { r: 0, w: 0 }; o.r += h[id].r; o.w += h[id].w; o.bat ||= h[id].bat; o.bowl ||= h[id].bowl } for (const p of A) H[p.id] && log(p, H[p.id], q.won); for (const p of B) H[p.id] && log(p, H[p.id], !q.won); if (table_) post(s, x, y, q.won, Math.abs(q.a - q.b)); return q }
/** Everyone else's matches this week. `skip` is the club whose match you handle. */
export function round(s, k, skip = -1) { const L = (s.res ||= {})[k] ||= []; for (const lg of ORDER) for (const [a, b] of s.fix[lg][k]) if (a !== skip && b !== skip) { const q = playOut(s, a, b); L.push([a, b, q.a, q.wa, q.b, q.wb]) } for (const p of s.players) { if (p.id === 'hero') continue; if (p.inj) p.inj--; else if (p.c >= 0 && chance(s, .012)) p.inj = ri(s, 1, 5) } }

/** Every season week is a Saturday. Windows sit just before the first and the eighth. */
export const dateOf = (y, w) => new Date(2026 + y, 0, 9 + w * 7 + (w > 6 ? 7 : 0))
export const day = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
/** A message in your inbox. ref: { ev } or { offer } when it wants an answer. */
/** Women's careers read as women's careers. */
const HER = { he: 'she', him: 'her', his: 'her', He: 'She', His: 'Her', himself: 'herself', man: 'woman' }
export const tx = (s, t) => s.sex === 'w' && s.mode === 'manager' ? String(t).replace(/\b(he|him|his|He|His|himself|man)\b/g, k => HER[k]) : t
export function mail(s, from, subj, body, x = {}) { body = tx(s, body); const m = { id: s.nid++, y: s.year, w: s.week, d: s.phase === 'window' ? s.day + 1 : 0, from, subj, body, ...x }; (s.inbox ||= []).unshift(m); s.inbox.length = Math.min(s.inbox.length, 60); return m }

/** Each ground plays its own way. The home side's pitch decides who is worth more that day. */
export const PITCH = { flat: { n: 'Flat', d: 'Good for batting', b: 2, pace: 0, spin: 0 }, green: { n: 'Green', d: 'Helps fast bowlers', b: -1, pace: 4, spin: -2 }, dusty: { n: 'Dusty', d: 'Helps spinners', b: -1, pace: -1, spin: 5 } }
export const pitchOf = id => ['flat', 'green', 'dusty'][{ 0: 1, 1: 0, 2: 2, 3: 2, 4: 0, 5: 2, 6: 0, 7: 1, 8: 0, 9: 1, 10: 1, 11: 1, 12: 1, 13: 0, 14: 1, 15: 0, 16: 2, 17: 2, 18: 2, 19: 0, 20: 0, 21: 1, 22: 1, 23: 0 }[id] ?? 0]
export const onPitch = (p, k) => { const P = PITCH[k]; return !P ? 0 : p.r === 'pace-bowler' ? P.pace : p.r === 'spin-bowler' ? P.spin : p.r === 'all-rounder' ? 0 : P.b }

// ── The market ───────────────────────────────────────────────────────────
export const tell = (s, t, k = '') => { s.news.unshift({ t, y: s.year, w: s.week, k }); s.news.length = Math.min(s.news.length, 60) }
/** Where a club is thinnest: its weakest starter against the standard it expects. */
export function needs(s, id) { const c = s.clubs[id], L = squad(s, id); return Object.keys(SLOTS).map(r => { const g = L.filter(p => p.r === r && p.inj < 6).sort((a, b) => ovr(b) - ovr(a)), last = g[SLOTS[r] - 1]; return { r, at: last ? ovr(last) : 35, short: DEPTH[r] - g.length, gap: c.q + 2 - (last ? ovr(last) : 35) } }).sort((a, b) => b.gap + b.short * 2 - a.gap - a.short * 2) }
export const likes = (aim, p) => aim === 'youth' ? (p.a <= 23 ? 5 : p.a <= 26 ? 1 : -5) : aim === 'win' ? (p.a >= 25 && p.a <= 32 ? 3 : -1) : aim === 'stars' ? (ovr(p) >= 80 ? 5 : 0) : aim === 'value' ? (p.y <= 1 ? 4 : 0) : p.a <= 28 ? 2 : -2
export function move(s, p, to, fee, y, wg) { const from = p.c; if (from >= 0) s.clubs[from].bank += fee; if (to >= 0) { s.clubs[to].bank -= fee; p.y = y ?? ri(s, 1, 4); p.wg = wg ?? wageFor(p, s.clubs[to].lg) } p.c = to; p.sat = 0; return from }
/** One day of deals between the other clubs. Each buys what it needs, never a player it has no use for. */
export function trade(s, deals = 5, off = []) {
  const done = []
  for (const c of shuffle(s, s.clubs)) {
    if (done.length >= deals || off.includes(c.id)) continue; const N = needs(s, c.id)[0]; if (N.gap < 2 && N.short < 1) continue
    let best = null, bs = -99; for (const p of s.players) { if (p.r !== N.r || p.c === c.id || p.id === 'hero' || p.new === s.year || off.includes(p.c)) continue; const o = ovr(p); if (o < N.at + 2 || o > c.q + 9) continue; const from = p.c >= 0 ? s.clubs[p.c] : null; if (from && from.q > c.q + 1 && !(o < from.q - 5)) continue; const fee = from ? value(p) : 0; if (fee > c.bank) continue; if (from && squad(s, from.id).filter(q => q.r === p.r).length <= SLOTS[p.r]) continue; const v = o + likes(c.aim, p) - fee / Math.max(30, c.bank) * 4 + gz(s) * 3; if (v > bs) { bs = v; best = p } }
    if (!best) continue; const fee = best.c >= 0 ? Math.round(value(best) * rr(s, .95, 1.35)) : 0; if (fee > c.bank) continue; const from = move(s, best, c.id, fee); best.new = s.year; done.push({ p: best.id, from, to: c.id, fee })
    if (ovr(best) >= 74 || fee > 250) tell(s, `${best.n} joins ${cn(c.id)}${from >= 0 ? ` from ${cn(from)} for ${money(fee)}` : ''}`, 'deal')
  }
  return done
}
export const cn = id => CLUBS[id]?.n || 'Free agent', cs = id => CLUBS[id]
/** Squads never fall below a playable size, and never pile up. */
export function fill(s, skip = -1) {
  for (const c of s.clubs) {
    if (c.id === skip) continue; const L = squad(s, c.id)
    for (const r in DEPTH) { let n = L.filter(p => p.r === r).length; while (n < DEPTH[r]) { const f = s.players.filter(p => p.c < 0 && p.r === r && p.id !== 'hero' && ovr(p) >= c.q - 9 && ovr(p) <= c.q + 6).sort((a, b) => ovr(b) - ovr(a))[0]; if (f && chance(s, .8)) move(s, f, c.id, 0, ri(s, 1, 2)); else s.players.push(chance(s, .55) ? youth(s, c.id, r) : make(s, { r, o: Math.round(c.q + gz(s) * 4), a: ri(s, 21, 29), c: c.id })); n++ }
      if (n > DEPTH[r] + 2) L.filter(p => p.r === r && p.id !== 'hero').sort((a, b) => ovr(a) + potOf(a) * .4 - ovr(b) - potOf(b) * .4).slice(0, n - DEPTH[r] - 2).forEach(p => { p.c = -1; p.wg = 0 }) }
  }
}
/** A year passes: people grow, fade, retire, run out of contract, and new teenagers arrive. */
export function newYear(s, { keep = -1 } = {}) {
  const gone = []
  for (const p of [...s.players]) {
    if (p.id === 'hero') continue; const o = ovr(p), form = p.st.m >= 5 ? clamp((avg(p) - 6) * .9, -1.2, 1.6) : -.3, late = isBowl(p.r) && p.r !== 'spin-bowler' ? 1 : 0; let g
    if (p.st.m >= 8 && avg(p) > 6.8 && p.a < 27) p.p = clamp(p.p + 1, 0, 97)
    if (p.a <= 21) g = rr(s, 1.5, 4.5) + form; else if (p.a <= 25) g = rr(s, .5, 3) + form; else if (p.a <= 29) g = rr(s, -.5, 1.4) + form * .5; else if (p.a <= 32 - late) g = rr(s, -1.8, .6) + form * .3; else g = -rr(s, 1, 3.6) - (p.a > 35 ? 1.5 : 0)
    if (g > 0) g = Math.min(g, Math.max(0, potOf(p) - o)); g = Math.round(g); if (isBowl(p.r)) p.w = clamp(p.w + g, 20, 97); else if (p.r === 'all-rounder') { p.b = clamp(p.b + g, 15, 97); p.w = clamp(p.w + g, 15, 97) } else p.b = clamp(p.b + g, 20, 97)
    p.k.m += p.st.m; p.k.r += p.st.r; p.k.w += p.st.w; p.a++; p.f = +(p.f * .4).toFixed(2); p.inj = 0; p.last = { m: p.st.m, r: p.st.r, w: p.st.w, a: +avg(p).toFixed(1) }; p.st = blank(); p.y--
    if (p.a >= 34 && chance(s, (p.a - 33) * .2 + (ovr(p) < 58 ? .25 : 0)) || (p.c < 0 && p.a > 28 && chance(s, .5)) || (p.c < 0 && ovr(p) < 58 && chance(s, .7))) { gone.push(p); continue }
    if (p.c >= 0 && p.y <= 0 && p.c !== keep) { const c = s.clubs[p.c]; if (ovr(p) >= c.q - 7 && chance(s, ovr(p) > c.q + 7 ? .25 : .74)) { p.y = ri(s, 1, 3); p.wg = wageFor(p, c.lg) } else { p.c = -1; p.wg = 0 } }
  }
  const G = new Set(gone.map(p => p.id)); s.players = s.players.filter(p => !G.has(p.id)); for (const p of gone) { delete s.used[p.n]; if (p.k.m > 90 && ovr(p) > 70) tell(s, `${p.n} retires at ${p.a} after ${p.k.m} matches`) }
  for (const c of s.clubs) { const n = ri(s, 1, 2); for (let i = 0; i < n; i++) if (c.id !== keep) s.players.push(youth(s, c.id, any(s, Object.keys(DEPTH)))); if (c.id !== keep) { c.bank = Math.round(clamp(c.bank * .35, 0, income(c)) + income(c) * rr(s, .8, 1.25)); c.q = clamp(c.q + Math.round((CLUBS[c.id].q - c.q) * .25 + gz(s) * 2.6), CLUBS[c.id].q - 5, CLUBS[c.id].q + 5); if (chance(s, .3)) c.aim = any(s, Object.keys(AIMS)); if (chance(s, .22)) c.boss = newName({ ...s, sex: 'm', used: s.used }, any(s, NATS)) } }
  return gone
}
/** Best of a country, for the Nations Cup. Small countries call up club players. */
export function nationXI(s, nat, score = eff) { const L = s.players.filter(p => p.nat === nat && !p.inj); for (const r in SLOTS) { let n = L.filter(p => p.r === r).length; while (n < SLOTS[r]) { L.push(make(s, { r, o: ri(s, 50, 62), a: 26, nat })); n++ } } return bestXI(L, score) }
export const leaders = (s, lg, k) => s.players.filter(p => p.c >= 0 && s.clubs[p.c].lg === lg && p.st[k]).sort((a, b) => b.st[k] - a.st[k] || b.st.s - a.st.s).slice(0, 5)
export { ROLES, PLURAL }
