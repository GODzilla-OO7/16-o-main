// Player career: skills, selection, contracts, offers, the auction, and the shape of a year.
import { LEAGUES, ORDER, AIMS, SLOTS, SKILLS, TRAITS, ROLES, PLURAL, CLUBS } from './data.js'
import * as W from './world.js'
import { EVENTS } from './events.js'
const { R, rr, ri, any, gz, chance, clamp, ovr, eff, squad, club, byId, cn, money, isBowl, tell } = W
export const me = s => s.players.find(p => p.id === 'hero')
export const bats = r => !isBowl(r), bowls = r => isBowl(r) || r === 'all-rounder'
export const DEAL = { star: 'Star player', regular: 'Regular', rotation: 'In and out', prospect: 'One for the future' }
const RK = ['prospect', 'rotation', 'regular', 'star'], PROMISE = { star: 5, regular: 3, rotation: 0, prospect: -2 }
/** The closer to the top, the harder the next step. */
export const damp = (v, n) => n > 0 ? n * clamp((104 - v) / 50, .1, 1) : n
export const first = n => n.split(' ')[0], last = n => n.split(' ').pop()

// ── Skills ───────────────────────────────────────────────────────────────
export function rate(s) { const h = s.h, k = h.k, p = me(s); p.b = Math.round(clamp(k.timing * .5 + k.power * .35 + k.nerve * .15, 8, 99)); p.w = Math.round(clamp(k.accuracy * .5 + k.movement * .35 + k.nerve * .15, 5, 99)); if (isBowl(p.r)) p.b = Math.min(p.b, Math.round(p.w * .7)); if (bats(p.r) && p.r !== 'all-rounder') p.w = Math.min(p.w, 40); return p }
/** Skills that matter for what you do. */
export const mine = r => [...(bats(r) ? ['timing', 'power'] : []), ...(bowls(r) ? ['accuracy', 'movement'] : []), 'nerve', 'fitness', 'fielding']
const AGE = a => a <= 20 ? 1.35 : a <= 23 ? 1.12 : a <= 26 ? .8 : a <= 29 ? .5 : a <= 32 ? .28 : .14
/** Growth slows as you near what you could become, and with age. */
export function grow(s, k, n) { const h = s.h, p = me(s), cap = ['fitness', 'fielding', 'nerve'].includes(k) ? 97 : h.pot + 2, room = clamp((cap - h.k[k]) / 22, n > 0 ? .06 : 1, 1.15), g = n > 0 ? n * AGE(p.a) * room : n; h.k[k] = +clamp(h.k[k] + g, 10, 99).toFixed(2); rate(s); return g }
/** Why your rating on the day is what it is. */
export function today(s) { const h = s.h, p = me(s), f = Math.round((p.f || 0) * 1.4), t = h.energy < 30 ? -5 : h.energy < 50 ? -2 : 0, m = h.team > 75 ? 1 : h.team < 25 ? -1 : 0; const why = []; if (f) why.push([f, f > 0 ? 'in form' : 'out of form']); if (t) why.push([t, 'tired']); if (m) why.push([m, m > 0 ? 'team-mates behind you' : 'dressing room is cold']); return { base: ovr(p), now: clamp(ovr(p) + f + t + m, 5, 99), why } }

// ── Starting out ─────────────────────────────────────────────────────────
export const PATHS = [
  { id: 'gift', n: 'The natural', d: 'More talent than anyone, and less patience. Highest ceiling, weaker nerve.', k: { timing: 3, movement: 3, power: 1, accuracy: -1, nerve: -9, fitness: -5 }, pot: 5 },
  { id: 'grind', n: 'The grinder', d: 'Nobody works harder. You start ready, stay fit and never panic.', k: { nerve: 9, fitness: 12, accuracy: 3, timing: 1, power: -1 }, pot: -2 },
  { id: 'power', n: 'The street hitter', d: 'You learned with a taped-up ball. Raw power and crowds who love you.', k: { power: 9, movement: 5, timing: -4, accuracy: -4, nerve: 3 }, pot: 1, fans: 14 },
]
export function newHero(look, path, seed = Date.now() % 2147483647) {
  const s = W.newWorld(seed, look.sex || 'm'), P = PATHS.find(p => p.id === path) || PATHS[0], r = look.role === 'top-order' ? 'opener' : look.role
  const base = { timing: bats(r) ? 54 : 24, power: bats(r) ? 52 : 28, accuracy: bowls(r) ? 54 : 16, movement: bowls(r) ? 53 : 14, nerve: 50, fitness: 58, fielding: 50 }; if (r === 'all-rounder') for (const k of ['timing', 'power', 'accuracy', 'movement']) base[k] -= 3
  for (const k in base) base[k] = clamp(base[k] + (P.k[k] || 0) + ri(s, -1, 2), 8, 80); s.used[look.name] = 1
  s.players.push({ id: 'hero', n: look.name, nat: look.nation, r, a: Math.max(17, Math.min(21, +look.age || 18)), b: 50, w: 50, p: 99, f: 0, inj: 0, c: -1, wg: 0, y: 0, st: W.blank(), k: { m: 0, r: 0, w: 0 } })
  s.mode = 'player'; s.look = look; s.label = look.name; s.id = 'p' + seed
  s.h = { path, k: base, pot: clamp(86 + P.pot + ri(s, -3, 4), 80, 96), energy: 100, trust: 45, team: 50, fans: 12 + (P.fans || 0), cash: 0, traits: [], learn: {}, flags: {}, role: 'prospect', clause: 0, cap: false, caps: 0, natM: 0, natR: 0, natW: 0, hist: [], cups: [], awards: [], miles: [], recent: [], out: 0, moves: 0, want: null, asked: false, seen: {}, due: [], w: 0, l: 0 }
  rate(s); const v = make1(s, r); s.h.rival = v.id; s.phase = 'window'; s.day = 0; s.offers = []; s.inbox = []; trials(s)
  tell(s, `${look.name}, ${me(s).a}, is looking for a first club`); return s
}
/** A player your own age, at your own level, who wants the same things you do. */
function make1(s, r) { const c = any(s, s.clubs.filter(c => c.lg === 'fro')), p = W.make(s, { r, o: ovr(me(s)) + 1, a: me(s).a, pot: s.h.pot - ri(s, 0, 3), c: c.id }); p.y = 2; s.players.push(p); return p }
/** Three first clubs, each a different start in life. */
function trials(s) {
  const L = W.shuffle(s, s.clubs.filter(c => c.lg === 'fro')).slice(0, 2), big = any(s, s.clubs.filter(c => c.lg === 'sea')), h = me(s)
  const mk = (c, role, why, y) => ({ id: s.nid++, club: c.id, kind: 'free', fee: 0, wage: Math.round(W.wageFor(h, c.lg) * (role === 'prospect' ? 1.5 : 1)), y, role, clause: 0, bonus: 0, why, pat: 2, days: 9, ok: true })
  L[0].aim = 'youth'; s.offers = [mk(L[0], 'regular', 'You would play every week from day one.', 2), mk(L[1], 'rotation', 'More money, but you have to win your place.', 2), mk(big, 'prospect', 'A much bigger club. You may spend a year watching.', 3)]; s.offers[1].wage = Math.round(s.offers[1].wage * 1.6); s.offers.forEach(o => letter(s, o))
}

// ── Selection ────────────────────────────────────────────────────────────
/** What the coach sees: ability today, plus trust and what you were promised. */
export const coachScore = s => p => p.id === 'hero' ? today(s).now + (s.h.trust - 50) * .1 + PROMISE[s.h.role] * .8 + (s.h.cap ? 3 : 0) + (s.h.out >= 2 ? s.h.out * { star: 5, regular: 3.5, rotation: 2.4, prospect: 1.8 }[s.h.role] : 0) : eff(p)
export function selection(s) {
  const h = me(s); if (h.inj) return { in: false, why: `You are injured. Back in ${h.inj} ${h.inj === 1 ? 'week' : 'weeks'}.`, inj: true }
  if (s.h.ban) return { in: false, why: 'The coach has left you out for this one, after what happened.' }
  const L = squad(s, h.c), sc = coachScore(s), xi = W.bestXI(L, sc); if (xi.includes(h)) { const mates = L.filter(p => p.r === h.r && p !== h && !xi.includes(p)).sort((a, b) => eff(b) - eff(a))[0]; return { in: true, xi, over: mates?.id } }
  const by = xi.filter(p => p.r === h.r).sort((a, b) => eff(a) - eff(b))[0] || xi[10], t = today(s), d = Math.round(eff(by) - t.now)
  return { in: false, xi, by: by.id, why: t.now + 1 < ovr(h) ? `${by.n} plays instead. You are ${t.why.filter(w => w[0] < 0).map(w => w[1]).join(' and ') || 'short of form'}.` : d > 0 ? `${by.n} plays instead, and is rated ${d} higher right now.` : `${by.n} plays instead. The coach does not trust you enough yet.` }
}

// ── The week ─────────────────────────────────────────────────────────────
const T = (k, s) => { const n = SKILLS[k], g = { timing: 'Face 200 balls from the machine', power: 'Range hitting until the lights go off', accuracy: 'Bowl at one stump, over and over', movement: 'Work on your wrist and seam', nerve: 'Practise the last over with the whole squad shouting', fitness: 'Sprints, hills and the gym', fielding: 'High catches and direct hits' }[k]; return { id: 't_' + k, k, l: `Train ${n.toLowerCase()}`, d: g, fx: [`${n} up`, 'Energy down'], cost: k === 'fitness' ? 16 : 12 } }
/** Three things you could do this week. They depend on how you are and who is around. */
export function choices(s) {
  const h = s.h, p = me(s), M = mine(p.r), core = M.filter(k => !['nerve', 'fitness', 'fielding'].includes(k)), out = [], r = s.week + s.year * 17
  out.push(T(core[r % core.length], s))
  const learn = TRAITS.filter(t => !h.traits.includes(t.id) && (t.for === 'any' || (t.for === 'bat' ? bats(p.r) : bowls(p.r))) && h.k[t.need[0]] >= t.need[1]), going = learn.find(t => h.learn[t.id]) || learn[r % Math.max(1, learn.length)]
  const P = []; if (going) P.push([3, { id: 'learn', k: going.id, l: `Learn: ${going.n}`, d: `${going.d}. Session ${(h.learn[going.id] || 0) + 1} of 4.`, fx: ['New skill', 'Energy down'], cost: 14 }])
  P.push([h.energy < 45 ? 9 : 1.4, { id: 'rest', l: 'Take the week off', d: 'Sleep, a film, and no cricket at all', fx: ['Energy up a lot'], cost: -28 }])
  for (const k of ['nerve', 'fitness', 'fielding']) P.push([.8, T(k, s)]); P.push([.9, T(core[(r + 1) % core.length], s)])
  P.push([1.1, { id: 'study', l: `Study ${opp(s) >= 0 ? cn(opp(s)) : 'your next opponent'}`, d: 'Watch every ball they played this month', fx: ['Easier match this week'], cost: 4 }])
  if (h.team < 70) P.push([1.1, { id: 'mates', l: 'Dinner with the team', d: 'You pay. You listen. You learn who to trust.', fx: ['Team-mates up'], cost: 2 }])
  if (h.trust < 65) P.push([1.2, { id: 'coach', l: 'Ask the coach what is missing', d: 'An honest talk. You may not like it.', fx: ['Coach’s trust up'], cost: 3 }])
  if (h.fans > 25) P.push([.8, { id: 'sponsor', l: 'Film an advert', d: `${any(s, ['Shampoo', 'A bank', 'Cricket boots', 'A soft drink', 'Headphones', 'A cement company'])} wants your face`, fx: [`${money(adv(s))}`, 'Fans up', 'Energy down'], cost: 9 }])
  if (p.a >= 27) P.push([.8, { id: 'mentor', l: 'Coach the youngsters', d: 'Stay behind with the teenagers', fx: ['Team-mates up', 'Nerve up'], cost: 6 }])
  while (out.length < 3 && P.length) { let t = R(s) * P.reduce((a, x) => a + x[0], 0), i = 0; while ((t -= P[i][0]) > 0 && i < P.length - 1) i++; const [, x] = P.splice(i, 1)[0]; if (!out.some(o => o.id === x.id)) out.push(x) }
  return out
}
const adv = s => Math.round(2 + s.h.fans * s.h.fans * .012 * LEAGUES[W.club(s, Math.max(0, me(s).c)).lg].pay)
export function doChoice(s, c) {
  const h = s.h, was = { ...h.k }, o0 = ovr(me(s)); h.energy = clamp(h.energy - c.cost * (c.cost > 0 ? 1.25 - h.k.fitness / 200 : 1)); let say = ''
  if (c.id.startsWith('t_')) { const k = c.k, tired = h.energy < 25, g = grow(s, k, (['nerve', 'fitness', 'fielding'].includes(k) ? 1.1 : .78) * rr(s, .75, 1.3) * (tired ? .4 : 1)); say = tired ? 'You were too tired to learn much.' : g > .75 ? 'Something clicked this week.' : g > .28 ? 'Good, honest work.' : 'You are close to your best already. Small gains now.' }
  if (c.id === 'learn') { h.learn[c.k] = (h.learn[c.k] || 0) + 1; const t = TRAITS.find(t => t.id === c.k); if (h.learn[c.k] >= 4) { h.traits.push(c.k); delete h.learn[c.k]; say = `You have it. ${t.n} is yours: ${t.d.toLowerCase()}.`; h.miles.push({ y: s.year, t: `Learned ${t.n.toLowerCase()}` }) } else say = `${4 - h.learn[c.k]} more ${h.learn[c.k] === 3 ? 'session' : 'sessions'} until you can use it in a match.` }
  if (c.id === 'rest') { say = h.energy > 80 ? 'You feel brand new.' : 'Better. Your legs belong to you again.' }
  if (c.id === 'study') { h.study = true; say = 'You know what is coming now.' }
  if (c.id === 'mates') { h.team = clamp(h.team + ri(s, 6, 11)); h.cash -= 1; say = 'Somebody told the story about the bus again. You laughed properly.' }
  if (c.id === 'coach') { h.trust = clamp(h.trust + ri(s, 3, 7)); const k = mine(me(s).r).sort((a, b) => h.k[a] - h.k[b])[0]; say = `“Your ${SKILLS[k].toLowerCase()} is behind the rest. Fix that and I will pick you.”` }
  if (c.id === 'sponsor') { const m = adv(s); h.cash += m; h.fans = clamp(h.fans + 3); h.ads = (h.ads || 0) + 1; say = `${money(m)}, and your face on a bus.`; if (h.ads % 4 === 0) { h.trust = clamp(h.trust - 4); say += ' The coach noticed how often you are away.' } }
  if (c.id === 'mentor') { h.team = clamp(h.team + 6); grow(s, 'nerve', .8); h.flags.mentor = (h.flags.mentor || 0) + 1; const y = squad(s, me(s).c).filter(p => p.a <= 21 && p.id !== 'hero')[0]; if (y) { h.flags.kid = y.id; if (bats(y.r)) y.b = Math.min(97, y.b + 1); else y.w = Math.min(97, y.w + 1); y.p = Math.min(97, y.p + 1); say = `${y.n} stayed the longest. That one listens.` } else say = 'They asked you a hundred questions.' }
  const up = Object.keys(h.k).filter(k => Math.floor(h.k[k]) > Math.floor(was[k])).map(k => `${SKILLS[k]} ${Math.floor(h.k[k])}`), o1 = ovr(me(s)); return { t: c.l, say, up, ovr: o1 > o0 ? o1 : 0 }
}
/** Who you play this round: -1 when there is no match. */
export function opp(s) { const c = me(s).c; if (c < 0 || s.week >= 14) return s.ko?.opp ?? -1; const g = s.fix[club(s, c).lg][s.week].find(f => f.includes(c)); return g[0] === c ? g[1] : g[0] }
export function goalFor(s) { const p = me(s), t = ORDER.indexOf(club(s, Math.max(0, p.c)).lg); if (isBowl(p.r)) return any(s, [{ k: 'w', n: 1, t: 'Take a wicket' }, { k: 'w', n: 2, t: 'Take 2 wickets' }, { k: 'won', n: 1, t: 'Win the match' }]); return any(s, [{ k: 'r', n: 18 + t * 4, t: `Make ${18 + t * 4}` }, { k: 'r', n: 26 + t * 5, t: `Make ${26 + t * 5}` }, { k: 'won', n: 1, t: 'Win the match' }]) }

/** After your match: o = { won, h: { r, balls, out, bat, w, runs, bowled }, us, them, played }. */
export function afterMatch(s, o, x = {}) {
  const h = s.h, p = me(s), H = o.h || {}, was = { trust: h.trust, team: h.team, fans: h.fans, f: p.f, o: ovr(p) }, line = { r: H.r || 0, w: H.w || 0, bat: !!H.bat, bowl: (H.bowled || 0) > 0, econ: H.bowled >= 6 ? H.runs / H.bowled * 6 : null }; let m = null; const notes = []
  o.won ? h.w++ : h.l++; h.energy = clamp(h.energy + 14)
  if (o.in) {
    m = x.nat ? W.mark(p, line, o.won) : W.log(p, line, o.won); if (x.nat) p.f = +clamp(p.f * .7 + (m - 6) * .5, -3, 3).toFixed(2); h.out = 0; h.energy = clamp(h.energy - 17 * (1.3 - h.k.fitness / 160)); const gd = h.goal, hit = gd && (gd.k === 'won' ? o.won : line[gd.k] >= gd.n)
    h.trust = clamp(h.trust + damp(h.trust, (m - 6) * 1.9 + (hit ? 3 : 0)) - .35); h.fans = clamp(h.fans + damp(h.fans, (m > 7.5 ? 2.6 : m > 6.6 ? .9 : -.5) + (x.big && o.won ? 4 : 0)) - h.fans * .008); h.team = clamp(h.team + damp(h.team, (o.won ? 1.2 : -.8) + (m > 7.5 ? .6 : 0)) - (h.team - 50) * .015)
    for (const k of mine(p.r)) grow(s, k, .034 * Math.max(.3, m - 4)); if (gd) notes.push(hit ? `Target met: ${gd.t.toLowerCase()}` : `Target missed: ${gd.t.toLowerCase()}`)
    for (const [k, n, t] of [['r', 50, 'First fifty'], ['r', 100, 'First hundred'], ['w', 3, 'First three-wicket haul'], ['w', 5, 'First five-wicket haul']]) if (line[k] >= n && !h.seen[t]) { h.seen[t] = 1; h.miles.push({ y: s.year, t: `${t}, against ${x.oppN}` }); notes.push(t); tell(s, `${t} for ${p.n}`, 'you') }
    const risk = (h.energy < 25 ? .09 : h.energy < 45 ? .035 : .014) * (1.35 - h.k.fitness / 150); if (chance(s, risk)) { p.inj = ri(s, 1, h.energy < 25 ? 5 : 3); notes.push(`Injured: out for ${p.inj} ${p.inj === 1 ? 'week' : 'weeks'}`); h.flags.hurt = s.week }
  } else { h.out++; if (p.st.m + h.out > 0) p.f = +(p.f * .85).toFixed(2); h.team = clamp(h.team - .3) }
  h.recent.unshift({ y: s.year, w: s.week, opp: x.oppN, won: o.won, in: !!o.in, r: line.r, wk: line.w, no: H.bat && !H.out, bat: line.bat, m, us: o.us, them: o.them, nat: x.nat }); h.recent.length = Math.min(12, h.recent.length); h.study = false; h.ban = false; h.goal = null
  const d = k => Math.round(h[k]) - Math.round(was[k]); return { m, notes, ch: [['Coach', d('trust')], ['Team-mates', d('team')], ['Fans', d('fans')]].filter(c => c[1]), up: ovr(p) > was.o ? ovr(p) : 0 }
}

// ── Offers ───────────────────────────────────────────────────────────────
/** How badly a club wants you, and why. Clubs only ask when you would help them. */
export function interest(s, c) {
  const h = s.h, p = me(s), N = W.needs(s, c.id).find(n => n.r === p.r), o = today(s).now, up = p.a < 24 ? clamp((h.pot - o) / 5, 0, 4) : 0, top = squad(s, c.id).filter(q => q.r === p.r).sort((a, b) => eff(b) - eff(a)), cut = top[SLOTS[p.r] - 1], m = o - (cut ? eff(cut) : c.q - 6), lvl = c.q - 3 - o
  let v = m * 1.1 + up * (c.aim === 'youth' ? 1.7 : .7) + W.likes(c.aim, p) + (h.fans - 40) * .04 - Math.max(0, -lvl - 9) * .5 - (h.flags.walked ? 3 : 0) + (h.want === c.id ? 3.5 : 0)
  const last_ = p.last?.a || W.avg(p); if (last_ > 7) v += 2; const role = m >= 4 ? 'star' : m >= -1 ? 'regular' : m >= -5 ? 'rotation' : 'prospect'
  const star = squad(s, c.id).find(q => q.id === h.rival); const why = N.short > 0 ? `They are short of ${PLURAL[p.r]}.` : cut && cut.inj > 3 ? `${cut.n} is out for ${cut.inj} weeks.` : c.aim === 'youth' && p.a <= 23 ? 'They build around young players, and they think you are one of the best.' : c.aim === 'stars' && h.fans > 55 ? 'You sell tickets, and they know it.' : star ? `They have ${star.n}, and want you to push each other.` : m >= 3 ? `You are better than anyone they have in your position.` : c.aim === 'value' && p.y <= 1 ? 'Your contract is nearly up, so they think you are a bargain.' : `They want more ${PLURAL[p.r]}.`
  return { v, role, m, why }
}
export function mkOffer(s, c, kind, I = interest(s, c)) {
  const h = s.h, p = me(s), base = W.wageFor(p, c.lg), wage = Math.round(base * ({ star: 1.35, regular: 1.08, rotation: .9, prospect: .8 }[I.role]) * (c.aim === 'stars' ? 1.25 : c.aim === 'value' ? .88 : 1) * rr(s, .9, 1.15)), fee = kind === 'transfer' ? Math.round(W.value(p) * rr(s, .75, 1.25) * (h.asked ? .85 : 1)) : 0
  const o = { id: s.nid++, club: c.id, kind, fee, wage, y: p.a > 32 ? 1 : ri(s, 1, p.a < 25 ? 4 : 3), role: I.role, clause: 0, bonus: c.aim === 'stars' ? Math.round(wage * .3) : 0, why: I.why, pat: 2, days: ri(s, 1, 3), ok: kind !== 'transfer' }; return o
}
/** An offer reaches you as a letter you can open and answer. */
export function letter(s, o) { const n = first(me(s).n), c = club(s, o.club), T = { transfer: [`${cn(c.id)} want to buy you`, `Dear ${n}. We have offered ${cn(me(s).c)} ${money(o.fee)} for you. ${o.why} I would like to tell you the rest myself.`], free: [`A contract from ${cn(c.id)}`, `Dear ${n}. You are free to choose, and we hope you choose us. ${o.why}`], loan: [`A season on loan at ${cn(c.id)}`, `Dear ${n}. ${o.why} Your own club has agreed.`], renew: ['Your new contract', `${n}, ${o.why.toLowerCase().replace('they want', 'we want')} Have a look, then come and see me.`] }[o.kind]; W.mail(s, `${c.boss}, ${cn(c.id)}`, T[0], T[1], { k: 'offer', offer: o.id }) }
/** New bids for this day of the window. */
export function bids(s, n = 2) {
  const p = me(s), h = s.h, free = p.c < 0, under = !free && p.y > 0; if (h.loan) return
  const L = s.clubs.filter(c => c.id !== p.c && !s.offers.some(o => o.club === c.id) && !(s.no || []).includes(c.id)).map(c => ({ c, I: interest(s, c) })).filter(x => x.I.v > (free ? -3 : h.asked ? 0 : 2.5)).sort((a, b) => b.I.v + ORDER.indexOf(b.c.lg) * 1.5 - a.I.v - ORDER.indexOf(a.c.lg) * 1.5).slice(0, 7)
  for (const x of W.shuffle(s, L)) { if (n <= 0) break; if (!chance(s, clamp(.3 + x.I.v * .05, .15, .8))) continue; const o = mkOffer(s, x.c, under ? 'transfer' : 'free', x.I); if (o.fee > x.c.bank * 1.2) o.fee = Math.round(x.c.bank); if (o.fee <= 0 && under) continue; s.offers.push(o); letter(s, o); n-- }
  if (under && h.role === 'prospect' && h.out + (p.st.m < 3 ? 2 : 0) > 2 && !s.offers.some(o => o.kind === 'loan') && ORDER.indexOf(club(s, p.c).lg) > 0) { const c = any(s, s.clubs.filter(c => ORDER.indexOf(c.lg) < ORDER.indexOf(club(s, p.c).lg))); s.offers.push({ ...mkOffer(s, c, 'loan'), fee: 0, wage: p.wg, y: 0, role: 'regular', why: 'A season of playing every week, then back to your own club.', ok: true }); letter(s, s.offers.at(-1)) }
}
/** Your own club decides whether it will sell. */
export function clubSays(s, o) { const p = me(s), h = s.h; if (o.kind !== 'transfer') return { ok: true }; if (h.clause && o.fee >= h.clause) return { ok: true, t: 'Your release clause is met. They cannot stop you.' }; const c = club(s, p.c), key = squad(s, p.c).filter(q => q.r === p.r && ovr(q) > ovr(p)).length < SLOTS[p.r], ask = Math.round(W.value(p) * (key ? 1.25 : .85) * (p.y <= 1 ? .7 : 1) * (h.asked ? .75 : 1) * (h.trust < 25 ? .7 : 1)); return o.fee >= ask ? { ok: true, t: `${cn(p.c)} accept ${money(o.fee)}.` } : { ok: false, ask, t: `${cn(p.c)} want ${money(ask)}. The bid is ${money(o.fee)}.` } }
export const ASKS = { wage: 'More money', role: 'A bigger role', clause: 'A release clause', short: 'A shorter deal', fee: 'Ask them to raise the bid' }
/** Chance that they say yes. Rival bids and how much they need you give you strength. */
export function odds(s, o, k) { const c = club(s, o.club), I = interest(s, c), riv = s.offers.filter(x => x.id !== o.id).length; let v = .42 + I.v * .035 + riv * .09 - (2 - o.pat) * .12; if (k === 'role') v -= .16 + (I.m < -2 ? .22 : 0); if (k === 'clause') v += c.aim === 'win' ? -.12 : .06; if (k === 'short') v += .2; if (k === 'wage') v += c.aim === 'stars' ? .15 : c.aim === 'value' ? -.15 : 0; if (k === 'fee') v += Math.min(.1, (c.bank - o.fee) / Math.max(1, o.fee) * .2); return clamp(v, .06, .92) }
export const canAsk = (o, k) => !(o.asked || []).includes(k) && (k !== 'role' || o.role !== 'star') && (k !== 'clause' || !o.clause) && (k !== 'short' || o.y > 1) && (k !== 'fee' || (o.kind === 'transfer' && !o.ok)) && (o.kind !== 'loan')
export function ask(s, id, k) {
  const o = s.offers.find(x => x.id === id), c = club(s, o.club), yes = chance(s, odds(s, o, k)); (o.asked ||= []).push(k)
  if (yes) { if (k === 'wage') o.wage = Math.round(o.wage * rr(s, 1.12, 1.28)); if (k === 'role') o.role = RK[RK.indexOf(o.role) + 1]; if (k === 'clause') o.clause = Math.round(W.value(me(s)) * 1.3); if (k === 'short') o.y--; if (k === 'fee') { const a = clubSays(s, o).ask; o.fee = Math.min(a, Math.round(c.bank)); if (o.fee < a) return { yes: false, t: `They went to ${money(o.fee)}. That is all they have.` } } return { yes: true, t: { wage: `Agreed. ${money(o.wage)} a season.`, role: `Agreed. ${DEAL[o.role]}.`, clause: `Agreed. ${money(o.clause)} and you can leave.`, short: `Agreed. ${o.y} ${o.y === 1 ? 'year' : 'years'}.`, fee: `They raised the bid to ${money(o.fee)}.` }[k] } }
  o.pat--; if (o.pat <= 0 && chance(s, .55)) { s.offers = s.offers.filter(x => x.id !== id); (s.no ||= []).push(o.club); return { yes: false, gone: true, t: `“We have been patient.” ${cn(o.club)} have pulled out.` } } return { yes: false, t: o.pat <= 0 ? 'No. That is their last word, take it or leave it.' : 'No, but they are still talking.' }
}
export function sign(s, id) {
  const o = s.offers.find(x => x.id === id), h = s.h, p = me(s), from = p.c, c = club(s, o.club)
  if (o.kind === 'renew') { p.y = o.y; p.wg = o.wage; h.role = o.role; h.clause = o.clause; h.trust = clamp(h.trust + 6); h.fans = clamp(h.fans + 3); h.cash += o.bonus; h.asked = false; s.offers = s.offers.filter(x => x.id !== id); tell(s, `${p.n} signs a new contract at ${cn(p.c)}`, 'you'); return }
  if (from < 0 && o.club === h.ex) { W.move(s, p, c.id, 0, o.y, o.wage); h.role = o.role; h.clause = o.clause; h.trust = clamp(h.trust + 5); h.ex = null; s.offers = []; s.no = []; h.asked = false; tell(s, `${p.n} stays at ${cn(c.id)}`, 'you'); return }
  if (o.kind === 'loan') { h.loan = { c: from, y: p.y, wg: p.wg, role: h.role, trust: h.trust }; W.move(s, p, c.id, 0, p.y, p.wg) } else { W.move(s, p, c.id, o.fee, o.y, o.wage); h.clause = o.clause; h.cash += o.bonus; if (from >= 0) { h.moves++; h.left = [...(h.left || []), { c: from, y: s.year, fans: h.fans }]; if (h.flags.captain) h.flags.captain = 0 } h.cap = false }
  h.role = o.role; h.trust = o.role === 'star' ? 66 : o.role === 'regular' ? 56 : 45; h.team = 45; h.out = 0; h.asked = false; h.want = null; s.offers = []; s.no = []; s.moved = { from, to: c.id, fee: o.fee, kind: o.kind, y: s.year }; if (!h.hist.length && from < 0) h.miles.push({ y: s.year, t: `First contract, ${cn(c.id)}` }); else if (o.kind === 'transfer') h.miles.push({ y: s.year, t: `${money(o.fee)} move to ${cn(c.id)}` })
  tell(s, o.kind === 'loan' ? `${p.n} joins ${cn(c.id)} on loan` : from >= 0 && o.fee ? `${p.n} joins ${cn(c.id)} for ${money(o.fee)}` : `${p.n} signs for ${cn(c.id)}`, 'you')
}
/** Things you can start yourself. */
export function askLeave(s) { const h = s.h; h.asked = true; h.trust = clamp(h.trust - 14); h.team = clamp(h.team - 5); h.fans = clamp(h.fans - 4); tell(s, `${me(s).n} asks to leave ${cn(me(s).c)}`, 'you'); if (s.phase === 'window') bids(s, 1) }
export function askNew(s) { const h = s.h, p = me(s), c = club(s, p.c), I = interest(s, c), want = I.m + (h.trust - 50) * .08 + (p.y <= 1 ? 2 : -1.5); h.askedNew = s.year * 100 + s.week; if (s.offers.some(o => o.kind === 'renew')) return { yes: true, t: 'Their offer is already on the table.' }; if (want < 0) { h.trust = clamp(h.trust - 2); return { yes: false, t: h.trust < 45 ? 'The coach wants to see more from you first.' : 'Not now. You have time left on this deal.' } } const o = mkOffer(s, c, 'renew', I); o.wage = Math.max(o.wage, Math.round(p.wg * 1.05)); o.why = 'They want to keep you.'; o.days = 4; s.offers.unshift(o); letter(s, o); return { yes: true, t: `${cn(c.id)} have put a new contract on the table.` } }
/** Tell your agent where you want to go. The answer is honest. */
export function target(s, id) { const h = s.h; h.want = id; const c = club(s, id), I = interest(s, c), need = Math.ceil(ovr(me(s)) - I.m - 1); return I.v > 2.5 ? `${cn(id)} already like you. I will get them to the table.` : I.m < -1 ? `They want ${PLURAL[me(s).r]} rated about ${need}. You are ${ovr(me(s))}. Keep going and I will keep calling.` : `They have enough ${PLURAL[me(s).r]} for now. I will keep calling.` }

// ── The auction ──────────────────────────────────────────────────────────
/** An open auction among the Zenith clubs. Each bids up to what you are worth to them, and no further. */
export function sale(s, p, base, lgs = ['zen']) {
  const H = p.id === 'hero', L = s.clubs.filter(c => lgs.includes(c.lg)).map(c => { const N = W.needs(s, c.id).find(n => n.r === p.r), o = H ? today(s).now : eff(p), use = o - N.at, lim = W.wageFor(p, c.lg) * clamp(1 + use * .09 + Math.max(0, N.short) * .25 + W.likes(c.aim, p) * .05 + (H ? (s.h.fans - 40) * .004 : 0) + gz(s) * .35, 0, 3.4); return { c: c.id, lim: o < N.at - 5 && N.short < 1 ? 0 : Math.min(lim, c.bank * .8) } }).filter(b => b.lim >= base)
  const steps = []; let price = base, top = null, live = L; if (!L.length) return { steps, sold: null }
  let t = any(s, L); steps.push({ c: t.c, v: price }); top = t.c
  while (steps.length < 60) { const inc = price < 100 ? 10 : price < 500 ? 25 : price < 1000 ? 50 : 100; live = L.filter(b => b.c !== top && b.lim >= price + inc); if (!live.length) break; t = live.length > 1 && chance(s, .7) ? live.sort((a, b) => b.lim - a.lim)[Math.floor(R(s) * Math.min(3, live.length))] : any(s, live); price += inc; top = t.c; steps.push({ c: top, v: price }) }
  return { steps, sold: top, price }
}
export function bases(s) { const w = W.wageFor(me(s), 'zen'), r5 = v => Math.max(5, Math.round(v / 5) * 5); return [{ v: r5(w * .3), n: 'Low', d: 'Somebody will bid. You might go cheap.' }, { v: r5(w * .65), n: 'Fair', d: 'What your agent advises.' }, { v: r5(w * 1.05), n: 'High', d: 'Make them pay. You could go unsold.' }] }
export function auction(s, base) { const a = sale(s, me(s), base); s.auc = { ...a, base, over: false }; return a }
export function auctionDone(s) { const a = s.auc; s.auc = null; s.h.sold = s.year; if (a.sold == null) { tell(s, `${me(s).n} goes unsold at the auction`, 'you'); s.h.fans = clamp(s.h.fans - 2); s.h.miles.push({ y: s.year, t: 'Unsold at the auction' }); return } const c = club(s, a.sold), I = interest(s, c); s.offers = [{ id: 1e6, club: c.id, kind: 'free', fee: 0, wage: a.price, y: 2, role: I.role, clause: 0, bonus: 0, pat: 0 }]; s.h.miles.push({ y: s.year, t: `Sold to ${cn(c.id)} for ${money(a.price)} at the auction` }); sign(s, 1e6) }

// ── The year ─────────────────────────────────────────────────────────────
export const DAYS = s => s.week === 0 ? 4 : 3
/** Next day of the transfer window. */
export function nextDay(s) {
  s.day++; for (const o of [...s.offers]) { if (--o.days < 0) { s.offers = s.offers.filter(x => x !== o); if (o.kind !== 'renew') tell(s, `${cn(o.club)} look elsewhere after waiting for ${me(s).n}`, 'you') } }
  s.today = W.trade(s, s.week ? 2 : 5); if (s.day >= DAYS(s)) return closeWindow(s); bids(s, me(s).c < 0 ? 2 : 1)
}
/** When the window shuts with no club, the smallest side in the world still needs eleven players. */
export function closeWindow(s) {
  const p = me(s); if (p.c < 0) { const c = s.clubs.filter(c => c.lg === 'fro').map(c => ({ c, I: interest(s, c) })).sort((a, b) => b.I.m - a.I.m)[0].c, o = mkOffer(s, c, 'free'); o.wage = Math.round(o.wage * .7); o.y = 1; o.why = 'The window has shut. They are the only ones left.'; o.role = RK[Math.max(1, RK.indexOf(o.role))]; s.offers = [o]; s.lastResort = true; return }
  if (s.h.bossClub !== p.c) { s.h.bossClub = p.c; s.h.bossSeen = club(s, p.c).boss }
  s.offers = []; s.no = []; s.lastResort = false; W.fill(s); s.phase = 'week'; s.step = 'plan'; s.opts = choices(s); s.h.goal = goalFor(s); if (!s.week) s.h.aimPos = target_(s)
}
const target_ = s => { const c = club(s, me(s).c), r = s.clubs.filter(x => x.lg === c.lg && W.strength(W.bestXI(squad(s, x.id))).t > W.strength(W.bestXI(squad(s, c.id))).t).length + 1; return r <= 2 ? 1 : r <= 4 ? 4 : r <= 6 ? 6 : 7 }
/** Pick an event that fits what has been going on. Never the same one twice in a season. */
export function event(s, when) {
  const h = s.h, due = h.due.find(d => d.y < s.year || (d.y === s.year && d.w <= s.week)); if (due) { h.due = h.due.filter(d => d !== due); const e = EVENTS.find(e => e.id === due.id); if (e) { const x = e.x ? e.x(s, due.x) : due.x || {}; if (x) return { id: e.id, x } } }
  const L = EVENTS.filter(e => !e.only && (e.at || 'week') === when && (!e.once || !h.seen['e_' + e.id]) && (h.seen['e_' + e.id] || 0) < s.year * 100 + s.week - (e.cool || 100)).map(e => { try { const x = e.x ? e.x(s) : {}; return x && [e.w ? e.w(s, x) : 1, e, x] } catch { return null } }).filter(l => l && l[0] > 0); if (!L.length) return null
  let t = R(s) * L.reduce((a, l) => a + l[0], 0); for (const [w, e, x] of L) if ((t -= w) <= 0) { h.seen['e_' + e.id] = s.year * 100 + s.week; return { id: e.id, x } } return null
}
/** Maybe something happens this week. It lands in your inbox and waits for an answer. */
export function stir(s, p = .4) { const due = s.h.due.some(d => d.y < s.year || (d.y === s.year && d.w <= s.week)); s.ev = due || chance(s, p) ? event(s, 'week') : null; if (s.ev) { const e = E(s.ev.id), who = e.who(s, s.ev.x); s.ev.mail = W.mail(s, who, SUBJ[s.ev.id] || 'A word', e.t(s, s.ev.x), { k: 'ev', ev: s.ev.id }).id } return s.ev }
const SUBJ = { dropped: 'Your place in the side', promise: 'What we agreed', move_down: 'Batting order', captain: 'Close the door', cap_row: 'Your call, captain', rival_up: 'Have you seen this?', rival_here: 'New signing', rival_match: 'Saturday', kid: 'One of the young ones', kid_back: 'Remember me?', chilli: 'Your bat', coach_new: 'New coach', niggle: 'Scan results', age: 'An honest talk', agent: 'You deserve better', fixer: 'No subject', fixer_end: 'The investigation', charity: 'The old ground', ground_kid: 'Come and see', viral: 'You are everywhere', old_club: 'Welcome back', broke: 'Wages this month', refuse: 'What now?', abroad: 'How is the flat?', title: 'Three weeks left', bottom: 'Where we are', nat_talk: 'You are close', club_country: 'Club or country', record: 'The numbers', hot: 'Tonight on television', cold: 'Your form', debutant: 'Eleven minutes' }
export const E = id => EVENTS.find(e => e.id === id)
export function answer(s, i) { const { id, x } = s.ev, e = E(id), o = e.o(s, x)[i], m = s.inbox.find(m => m.id === s.ev.mail), t = o.go(s, x) || ''; if (m) { m.did = o.l; m.re = t } s.ev = null; rate(s); if (s.h.quit) { s.h.quit = false; retire(s) } return t }
/** What happens after the weekly choice. */
export function toMatch(s) { s.step = 'match'; s.sel = selection(s); if (s.sel.xi) s.sel = { ...s.sel, xi: undefined }; const h = s.h, b = club(s, me(s).c).boss; if (!s.sel.in && h.wasIn !== false && !s.sel.inj) W.mail(s, b, 'You are not in the side', s.sel.why, { k: 'sel' }); if (s.sel.in && h.wasIn === false) W.mail(s, b, 'You are back in', `Do not make me regret it. ${h.goal ? `I want this from you: ${h.goal.t.toLowerCase()}.` : ''}`, { k: 'sel' }); h.wasIn = s.sel.in }
/** Finish the round everyone else played, then move the calendar on. */
export function endRound(s, res) {
  const p = me(s), c = p.c, o = opp(s); if (s.week < 14 && !s.ko) { W.post(s, c, o, res.won, Math.abs((res.us || 160) - (res.them || 150))); ((s.res ||= {})[s.week] ||= []).push([c, o, res.us, res.usW ?? 6, res.them, res.themW ?? 7]); teamLog(s, c, o, res); W.round(s, s.week, c); if (p.inj) p.inj--; s.week++; if (s.week === 7) { s.phase = 'window'; s.day = 0; s.offers = []; s.no = []; W.trade(s, 3); bids(s, 1); return } if (s.week === 14) return playoffs(s) }
  s.step = 'plan'; s.opts = choices(s); s.h.goal = goalFor(s)
}
/** Your team-mates and opponents get believable numbers from your match too. */
function teamLog(s, c, o, res) { const a = W.bestXI(squad(s, c)), b = W.bestXI(squad(s, o)), S = res.lines || {}; for (const p of [...a, ...b]) { if (p.id === 'hero') continue; const l = S[p.id], w = a.includes(p) ? res.won : !res.won; W.log(p, l ? { r: l.r, w: l.w, bat: l.bat, bowl: l.bowl } : { r: W.isBowl(p.r) ? ri(s, 0, 8) : ri(s, 2, 44), w: p.w > 50 ? ri(s, 0, 2) : 0, bat: !W.isBowl(p.r), bowl: p.w > 50 }, w) } }
export function playoffs(s) {
  s.done = {}; for (const lg of ORDER) { const t = W.table(s, lg).slice(0, 4).map(x => x.id); s.done[lg] = { top: t, semis: [[t[0], t[3]], [t[1], t[2]]], won: [] } }
  const p = me(s), lg = club(s, p.c).lg, D = s.done[lg], g = D.semis.find(g => g.includes(p.c)); s.h.pos = W.pos(s, p.c)
  for (const l of ORDER) for (const x of s.done[l].semis) if (x !== g) s.done[l].won.push(ko(s, x[0], x[1]))
  s.phase = 'playoff'; if (g) { s.ko = { st: 'Semi-final', opp: g[0] === p.c ? g[1] : g[0], lg }; s.step = 'plan'; s.opts = choices(s); s.h.goal = { k: 'won', n: 1, t: 'Win and reach the final' } } else { s.ko = null; crown(s) }
}
const ko = (s, a, b) => W.playOut(s, a, b, false).won ? a : b
export function endKO(s, res) { const p = me(s), D = s.done[s.ko.lg]; teamLog(s, p.c, s.ko.opp, res); if (p.inj) p.inj--; if (s.ko.st === 'Semi-final') { D.won.push(res.won ? p.c : s.ko.opp); if (res.won) { s.ko = { st: 'Final', opp: D.won.find(x => x !== p.c), lg: s.ko.lg }; s.step = 'plan'; s.opts = choices(s); s.h.goal = { k: 'won', n: 1, t: `Win the ${LEAGUES[s.ko.lg].n}` }; return } } else { D.champ = res.won ? p.c : s.ko.opp; s.h.final = res.won } s.ko = null; crown(s) }
function crown(s) { for (const l of ORDER) { const D = s.done[l]; if (D.champ == null) D.champ = ko(s, D.won[0], D.won[1]); tell(s, `${cn(D.champ)} win the ${LEAGUES[l].n}`, 'cup'); s.clubs[D.champ].bank += W.income(s.clubs[D.champ]) * .3 } const p = me(s), lg = club(s, p.c).lg; if (s.done[lg].champ === p.c) { s.h.cups.push({ y: s.year, t: LEAGUES[lg].n, c: p.c }); s.h.fans = clamp(s.h.fans + 6) } nations(s) }
/** Eight countries, knock-out. Your country picks its best eleven on rating and form. */
export function nations(s) {
  const p = me(s), str = n => s.players.filter(q => q.nat === n).map(eff).sort((a, b) => b - a).slice(0, 11).reduce((a, b) => a + b, 0), N = [...new Set(s.players.map(q => q.nat))].sort((a, b) => str(b) - str(a)).slice(0, 8); if (!N.includes(p.nat)) N[7] = p.nat
  const score = q => q.id === 'hero' ? today(s).now + (s.h.natM > 5 ? 1.5 : 0) + (s.h.fans - 50) * .03 : eff(q), xi = W.nationXI(s, p.nat, score), pick = xi.includes(p) && !p.inj; const d = W.shuffle(s, N); s.nat = { left: d, pick, r: 0, opp: null }
  if (pick) { if (!s.h.caps) { W.mail(s, `${p.nat} selectors`, 'You are in the squad', `Pack for the Nations Cup. You are playing for ${p.nat}. Tell your family before the newspapers do.`, { k: 'nat' }); s.h.miles.push({ y: s.year, t: `Picked for ${p.nat}` }); tell(s, `${p.n} is called up by ${p.nat}`, 'you'); s.h.fans = clamp(s.h.fans + 10) } s.phase = 'nations'; natDraw(s) } else { const mate = xi.filter(q => q.r === p.r).sort((a, b) => eff(a) - eff(b))[0]; s.nat.why = p.inj ? 'You are injured.' : mate ? `${mate.n} got the last place in your position, rated ${Math.round(eff(mate))}. You are at ${today(s).now}.` : 'Your country looked elsewhere.'; while (s.nat.left.length > 1) natRound(s, -1); s.nat.champ = s.nat.left[0]; tell(s, `${s.nat.champ} win the Nations Cup`, 'cup'); review(s) }
}
const natDraw = s => { const i = s.nat.left.indexOf(me(s).nat); s.nat.opp = s.nat.left[i % 2 ? i - 1 : i + 1]; s.nat.st = ['Quarter-final', 'Semi-final', 'Final'][s.nat.r]; s.step = 'match'; s.sel = { in: true }; s.h.energy = clamp(s.h.energy + 12); s.h.goal = null }
function natRound(s, won) { const L = s.nat.left, my = me(s).nat, out = []; for (let i = 0; i < L.length; i += 2) { const [a, b] = [L[i], L[i + 1]]; if (won !== -1 && (a === my || b === my)) out.push(won ? my : a === my ? b : a); else out.push(W.quick(s, W.nationXI(s, a), W.nationXI(s, b)).won ? a : b) } s.nat.left = out; s.nat.r++ }
export function endNat(s, res) { const h = s.h, my = me(s).nat; h.caps++; h.natM++; h.natR += res.h?.r || 0; h.natW += res.h?.w || 0; natRound(s, !!res.won); if (!res.won || s.nat.left.length === 1) { while (s.nat.left.length > 1) natRound(s, -1); s.nat.champ = s.nat.left[0]; if (s.nat.champ === my) { h.cups.push({ y: s.year, t: 'Nations Cup', nat: my }); h.fans = clamp(h.fans + 12) } tell(s, `${s.nat.champ} win the Nations Cup`, 'cup'); return review(s) } natDraw(s) }

/** The end of the season: awards, growth or decline, and what is written down. */
export function review(s) {
  const p = me(s), h = s.h, c = club(s, p.c), lg = c.lg, st = { ...p.st }, a = +W.avg(p).toFixed(1), was = { ...h.k }, o0 = ovr(p), got = []
  const topR = W.leaders(s, lg, 'r')[0], topW = W.leaders(s, lg, 'w')[0]; if (topR?.id === 'hero') got.push(`Most runs in the ${LEAGUES[lg].n}`); if (topW?.id === 'hero') got.push(`Most wickets in the ${LEAGUES[lg].n}`)
  const all = s.players.filter(q => q.c >= 0 && s.clubs[q.c].lg === lg && q.st.m >= 9).sort((x, y) => W.avg(y) - W.avg(x)); if (all[0]?.id === 'hero') got.push('Player of the season'); if (p.a <= 22 && all.filter(q => q.a <= 22)[0]?.id === 'hero') got.push('Young player of the season'); got.forEach(t => { h.awards.push({ y: s.year, t }); h.fans = clamp(h.fans + 4) })
  if (st.m >= 7) h.pot = clamp(h.pot + (a > 7.6 ? 1 : a > 7.2 && chance(s, .5) ? 1 : a < 5.6 ? -1 : 0), 60, 98); const age = p.a + 1, down = isBowl(p.r) && p.r !== 'spin-bowler' ? 31 : 33
  if (age >= down) for (const k of mine(p.r)) if (k !== 'nerve') h.k[k] = clamp(h.k[k] - rr(s, .6, 1.8) * (1 + (age - down) * .35) * (1.35 - h.k.fitness / 160), 20, 99); else h.k[k] = clamp(h.k[k] + .5)
  if (age < 24) for (const k of mine(p.r)) grow(s, k, .7); rate(s); h.cash += Math.round(p.wg * .6)
  const champ = s.done[lg]?.champ === p.c, rv = byId(s, h.rival), pr = h.pos || W.pos(s, p.c); h.hist.push({ y: s.year, a: p.a, c: p.c, m: st.m, r: st.r, w: st.w, avg: a, o: ovr(p), pos: pr, champ, loan: !!h.loan, wg: p.wg, nat: s.nat?.pick }); s.rev = { st, a, got, pos: pr, champ, from: o0, to: ovr(p), up: Object.keys(h.k).filter(k => Math.floor(h.k[k]) !== Math.floor(was[k])).map(k => [SKILLS[k], Math.floor(h.k[k]) - Math.floor(was[k])]), rival: rv && { n: rv.n, o: ovr(rv), r: rv.st.r, w: rv.st.w, c: rv.c }, nat: s.nat && { pick: s.nat.pick, why: s.nat.why, champ: s.nat.champ }, goal: h.aimPos, met: pr <= (h.aimPos || 8), unbeaten: s.tab[p.c].l === 0 && champ }
  if (s.rev.unbeaten) { h.awards.push({ y: s.year, t: '16-0. An unbeaten season' }); tell(s, `${cn(p.c)} go 16-0`, 'cup') }
  s.champs.push({ y: s.year, zen: s.done.zen?.champ, sea: s.done.sea?.champ, fro: s.done.fro?.champ, nat: s.nat?.champ }); s.phase = 'review'; s.ko = null; s.step = null
}
/** Into the next year: contracts end, loans end, and the window opens. */
export function nextYear(s) {
  const h = s.h, p = me(s); p.k.m += p.st.m; p.k.r += p.st.r; p.k.w += p.st.w; p.last = { m: p.st.m, r: p.st.r, w: p.st.w, a: +W.avg(p).toFixed(1) }; p.st = W.blank(); p.a++; p.y--; p.f = +(p.f * .4).toFixed(2); p.inj = 0
  if (h.loan) { p.c = h.loan.c; p.wg = h.loan.wg; h.role = h.loan.role; h.trust = clamp(h.loan.trust + 8); h.loan = null } h.energy = 100; h.goal = null; h.pos = null; h.out = 0
  W.newYear(s); if (!byId(s, h.rival)) { const L = s.players.filter(q => q.r === p.r && Math.abs(q.a - p.a) < 4 && q.c >= 0).sort((a, b) => Math.abs(ovr(a) - ovr(p)) - Math.abs(ovr(b) - ovr(p))); h.rival = L[0]?.id || h.rival }
  s.year++; s.week = 0; W.fill(s); W.fixtures(s); s.phase = 'window'; s.day = 0; s.offers = []; s.no = []; s.nat = null; s.rev = null; s.moved = null; s.lastResort = false
  if (p.y <= 0) { const c = club(s, p.c), I = interest(s, c); if (I.m + (h.trust - 50) * .1 > -5) { const o = mkOffer(s, c, 'renew', I); o.why = 'Your contract is up. They want you to stay.'; o.days = 4; s.offers.push(o); letter(s, o) } h.ex = p.c; tell(s, `${p.n} is out of contract at ${cn(p.c)}`, 'you'); s.freeNow = true; W.move(s, p, -1, 0); p.wg = 0; h.cap = false; for (const o of s.offers) if (o.kind === 'renew') o.kind = 'free' } else s.freeNow = false
  bids(s, p.c < 0 ? 2 : 1)
}
export function retire(s) { const p = me(s); s.phase = 'end'; s.h.retired = { y: s.year, a: p.a }; tell(s, `${p.n} retires at ${p.a}`, 'you') }
export const total = s => { const h = s.h, p = me(s), t = h.hist.reduce((a, y) => ({ m: a.m + y.m, r: a.r + y.r, w: a.w + y.w }), { m: 0, r: 0, w: 0 }); if (s.phase !== 'review' && s.phase !== 'end') { t.m += p.st.m; t.r += p.st.r; t.w += p.st.w } return t }
/** How the game remembers you. */
export function legacy(s) { const h = s.h, t = total(s), best = Math.max(0, ...h.hist.map(y => y.o)), sc = best * .6 + h.cups.length * 6 + h.awards.length * 4 + h.caps * .8 + h.fans * .15; return { score: Math.round(sc), n: sc > 165 ? 'All-time great' : sc > 125 ? 'A legend of the game' : sc > 92 ? 'A star of your time' : sc > 68 ? 'A respected professional' : 'A life in cricket', best, clubs: new Set(h.hist.map(y => y.c)).size, ...t } }
