// Career data and rules shared by the story, the hub and the player creator.
import { opponentXI } from '../season/engine.js'
import { oppKit } from '../match3d/locker.js'
import { SEASONS } from './script.js'
import { LOCAL, localXI } from '../story/local.js'
export const KEY = 'career_v1'
export const NATIONS = ['India', 'Australia', 'England', 'Pakistan', 'South Africa', 'New Zealand', 'West Indies', 'Sri Lanka', 'Bangladesh', 'Afghanistan', 'Ireland', 'Zimbabwe', 'Netherlands']
export const IPL = ['Mumbai Indians', 'Chennai Super Kings', 'Kolkata Knight Riders', 'Royal Challengers Bangalore', 'Rajasthan Royals', 'Sunrisers Hyderabad', 'Gujarat Titans', 'Delhi Capitals', 'Punjab Kings', 'Lucknow Super Giants']
export const NKIT = { India: ['#1b5fd0', '#ff8a1f'], Australia: ['#ffcc1a', '#0b5d3b', '#0b3d2b'], England: ['#17a2e0', '#c8102e'], Pakistan: ['#0b6b3a', '#c7e84a'], 'South Africa': ['#0b7a4b', '#ffc22e'], 'New Zealand': ['#15161c', '#8fd3e8'], 'West Indies': ['#7b1230', '#ffc22e'], 'Sri Lanka': ['#123a9c', '#ffc22e'], Bangladesh: ['#0a6a4c', '#e8293f'], Afghanistan: ['#1450c8', '#d22630'], Ireland: ['#17a052', '#1d2f6f'], Zimbabwe: ['#d0202e', '#ffd21f'], Netherlands: ['#ff7a14', '#1d3f94'] }
export const OPT = {
  role: [['opener', 'Opener', 'Faces the new ball'], ['middle-order', 'Finisher', 'Wins it at the end'], ['pace-bowler', 'Fast bowler', 'Pace and yorkers'], ['spin-bowler', 'Spinner', 'Turn and tricks'], ['all-rounder', 'All-rounder', 'Bat and ball'], ['wicket-keeper', 'Keeper-batter', 'Gloves and nerve']],
  age: [18, 19, 20, 21, 22, 24, 26, 28], hair: [['short', 'Short'], ['fade', 'Fade'], ['spiky', 'Spiky'], ['wavy', 'Wavy'], ['quiff', 'Quiff'], ['side', 'Side part'], ['curly', 'Curly'], ['afro', 'Afro'], ['long', 'Long'], ['bun', 'Man bun'], ['ponytail', 'Ponytail'], ['mohawk', 'Mohawk'], ['dreads', 'Dreads'], ['braids', 'Braids'], ['buzz', 'Buzz cut'], ['bald', 'Bald'], ['patka', 'Patka'], ['turban', 'Turban']],
  hc: [['black', '#15110f'], ['dark', '#241a14'], ['brown', '#4a3020'], ['blond', '#c9a05a'], ['red', '#9a4a22'], ['ginger', '#c25a1e'], ['silver', '#c9ccd2'], ['bleach', '#c08a3a'], ['blue', '#2456d6'], ['pink', '#d8407f'], ['green', '#2f8a4a']],
  beard: [['none', 'Clean'], ['stubble', 'Stubble'], ['short', 'Short beard'], ['full', 'Full beard'], ['long', 'Long beard'], ['goatee', 'Goatee'], ['tache', 'Moustache'], ['handlebar', 'Handlebar'], ['tachestubble', 'Rugged']],
  build: [['slim', 'Slim'], ['lean', 'Lean'], ['avg', 'Average'], ['strong', 'Strong'], ['burly', 'Burly'], ['heavy', 'Heavy']], face: [['oval', 'Oval'], ['round', 'Round'], ['square', 'Square'], ['long', 'Long'], ['tri', 'Pointed'], ['diamond', 'Diamond'], ['wide', 'Wide']],
  nose: [['small', 'Small'], ['avg', 'Average'], ['broad', 'Broad'], ['long', 'Long'], ['hook', 'Hooked']], extra: [['armsleeve', 'Long sleeves'], ['tattoos', 'Tattoos'], ['headband', 'Headband'], ['shades', 'Shades'], ['zinc', 'Face paint']], hand: [['R', 'Right-handed'], ['L', 'Left-handed']],
}
export const HAIR_W = [['flow', 'Long and loose'], ['bob', 'Bob'], ['curls', 'Curls'], ['highpony', 'High ponytail'], ['plait', 'Side plait'], ['lowbun', 'Low bun'], ['scarf', 'Headscarf'], ['fade', 'Fade'], ['curly', 'Short curls'], ['afro', 'Afro'], ['braids', 'Braids'], ['dreads', 'Dreads'], ['mohawk', 'Mohawk'], ['buzz', 'Buzz cut']]
export const DEF = { sex: 'm', name: '', nation: 'India', team: IPL[0], role: 'all-rounder', age: 19, skin: 5, hair: 'fade', hc: 'black', beard: 'stubble', build: 'lean', face: 'oval', nose: 'avg', extra: [], hand: 'R', height: 182, no: 16 }
export const row = p => [p.height, p.build, p.skin, p.face, p.nose, p.hair, p.hc, p.beard, p.hand, p.hand, p.role === 'spin-bowler' ? 'off' : p.role === 'pace-bowler' ? 'fast' : 'medium', p.no, [...p.extra, ...(p.sex === 'w' ? ['w'] : [])].join(',')].join('|')
export const kitFor = t => LOCAL[t] ? { c1: LOCAL[t][0], c2: LOCAL[t][1], c3: '#ffffff', ink: LOCAL[t][2] || '#ffffff', pattern: 'plain', sponsor: t.split(' ')[0].toUpperCase().slice(0, 9) } : NKIT[t] ? { c1: NKIT[t][0], c2: NKIT[t][1], c3: '#ffffff', ink: NKIT[t][2] || '#ffffff', pattern: 'fade', sponsor: t === 'West Indies' ? 'WINDIES' : t.split(' ').pop().slice(0, 9).toUpperCase() } : oppKit(t, { c1: '#808080' })
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
export const load = () => get(KEY, null)
/** Every change saves itself: to the current career and to its named slot. */
export const store = c => { set(KEY, c); if (c?.id) set('career_saves', { ...get('career_saves', {}), [c.id]: { ...c, at: Date.now() } }); return c }
export const saves = () => Object.values(get('career_saves', {})).sort((x, y) => y.at - x.at)
export const dropSave = id => { const s = get('career_saves', {}); delete s[id]; set('career_saves', s) }
/** A match in progress, kept ball by ball. */
const slot = c => c.tale ? `${c.id}_live` : 'career_live'
export const live = { get: c => { const v = get(slot(c), null); return v && v.id === c.id && v.season === c.season && v.beat === c.beat ? v : null }, set: (c, data, mid) => set(slot(c), data ? { id: c.id, season: c.season, beat: c.beat, data, mid } : null) }
export const M_ = { he: 'he', He: 'He', him: 'him', his: 'his', self: 'himself', son: 'son', boy: 'boy', bro: 'brother', man: 'man', neph: 'nephew' }, W_ = { he: 'she', He: 'She', him: 'her', his: 'her', self: 'herself', son: 'daughter', boy: 'girl', bro: 'sister', man: 'woman', neph: 'niece' }
export const clamp = v => Math.max(0, Math.min(100, v)), first = n => n.trim().split(' ')[0], family = n => n.trim().split(' ').slice(1).join(' ')
export const ok = (cond, c) => !cond || cond.split('&').every(k => k === 'won' ? c.last === 'won' : k === 'lost' ? c.last === 'lost' : k[0] === '!' ? !c.flags.includes(k.slice(1)) : c.flags.includes(k))
export const pick = (list, own, i) => list.filter(x => x !== own)[i % (list.length - 1)]
/** T1..T6 and N1..N4 become real sides that are never your own. */
export const foe = (m, c) => m.vs ? m.vs : m.village ? VIL[m.need ? 2 : 1][0] : m.opp === 'MYTEAM' ? c.p.team : m.opp[0] === 'T' ? pick(IPL, c.p.team, +m.opp[1] * 2 + c.salt) : pick(['Australia', 'England', 'India', 'Pakistan', 'South Africa', 'New Zealand', 'West Indies'], c.p.nation, +m.opp[1] + c.salt)
export const mine = (m, c) => m.side ? m.side : m.nat ? c.p.nation : m.village ? 'Depot Lane CC' : c.season >= 8 && !c.tale ? (c.flags.includes('nightbus') ? 'The Night Bus XI' : 'The Exiles') : c.p.team
export const say = (t, c, x = {}) => t.replace(/\{me\} \{sur\}/g, c.p.name).replace(/Sami \{sur\}/g, `Sami ${family(c.p.name)}`.trim()).replace(/\{(\w+)\}/g, (_, k) => ({ twin: c.p.sex === 'w' ? 'Veera' : 'Veer', me: first(c.p.name), sur: family(c.p.name) || first(c.p.name), nation: c.p.nation, team: c.p.team, age: c.p.age + c.season, ...(c.p.sex === 'w' ? W_ : M_), ...x })[k] ?? '')
export const VIL = [['Depot Lane CC', 'Bus Driver Bala|Tailor Yusuf|Postman Pat Nair|Uncle Kishore|Tony Two-Shoes|Schoolmaster Reddy|Goat Sharma|Plumber Dias|Young Farhan|Constable Bose|Baker Sunil'], ['Old Mill XI', 'Miller Raghu|Vet Kapoor|Joseph Tractor|Hari Hardware|Big Salim|Little Salim|Priest Mohan|Farmer Gill|Doc Fernandes|Tea Stall Vinod|Lefty Paul'], ['Umbrella Street', 'Umbrella Iqbal|Banker Rao|Chemist Das|Lucky Lobo|Ravi Radio|Slow Subbu|Captain Prem|Electric Eddy|Mango Manoj|Singer Shaan|Silent Biju']]
export const village = i => VIL[i][1].split('|').map((name, k) => ({ id: `v${i}${k}`, name, role: ['opener', 'opener', 'top-order', 'middle-order', 'wicket-keeper', 'all-rounder', 'all-rounder', 'spin-bowler', 'pace-bowler', 'pace-bowler', 'spin-bowler'][k], nationality: 'Village', batting: 78 - k * 4, bowling: k > 4 ? 78 : 30, overall: 74 }))
export const DEV = { id: 'dev', name: 'Dev Arora', role: 'middle-order', nationality: '', batting: 92, bowling: 30, overall: 91 }, REX = { id: 'rex', name: 'Rex Malik', role: 'all-rounder', nationality: '', batting: 88, bowling: 86, overall: 90 }
/** Swap someone into a side for the closest player of the same kind. */
export function join(xi, who) { if (xi.some(p => p.name === who.name)) return xi; const same = xi.map((p, i) => [p, i]).filter(([p]) => p.role === who.role && !['hero', 'dev', 'rex'].includes(p.id)).sort((a, b) => a[0].overall - b[0].overall), o = same[0]?.[1] ?? 10 - [...xi].reverse().findIndex(p => !['hero', 'dev', 'rex'].includes(p.id) && p.role !== 'wicket-keeper'); return xi.map((p, i) => i === o ? who : p) }
export const beside = (m, c) => c.tale ? (m.dev ? [DEV] : []) : [c.season >= 3 && m.nat || c.season === 4 || c.season >= 8 && !m.nat ? DEV : null, c.season < 5 && !m.village && !(m.nat && c.season > 3) ? REX : null].filter(Boolean)
export const BATS = { opener: 8, 'middle-order': 8, 'wicket-keeper': 7, 'all-rounder': 4, 'spin-bowler': -9, 'pace-bowler': -11 }, BOWLS = { opener: -12, 'middle-order': -10, 'wicket-keeper': -12, 'all-rounder': 4, 'spin-bowler': 8, 'pace-bowler': 8 }
export function squad(m, c) {
  const own = mine(m, c), side = c.xi?.t === own ? c.xi.p : LOCAL[own] ? localXI(own) : m.village ? village(0) : m.nat ? opponentXI(c.p.nation, 't20-wc').xi : opponentXI(c.season >= 8 && !c.tale ? pick(IPL, c.p.team, c.salt + 4) : c.p.team).xi, g = 78 + c.season * 2, r = c.p.role, bat = { opener: 8, 'middle-order': 8, 'wicket-keeper': 7, 'all-rounder': 4, 'spin-bowler': -9, 'pace-bowler': -11 }[r], bowl = { opener: -12, 'middle-order': -10, 'wicket-keeper': -12, 'all-rounder': 4, 'spin-bowler': 8, 'pace-bowler': 8 }[r]
  const hero = { id: 'hero', name: c.p.name, role: r, nationality: c.p.nation, batting: Math.min(99, g + bat + (c.sk?.bat || 0)), bowling: Math.min(99, g + bowl + (c.sk?.bowl || 0)), overall: g }
  return beside(m, c).reduce(join, join(side.filter(p => p.name !== hero.name), hero))
}
export const rivals = (m, c, opp) => LOCAL[opp] ? localXI(opp) : m.village ? village(m.need ? 2 : 1) : (xi => m.t === 'Dev across the net' ? join(xi, { ...DEV, batting: 86, overall: 86 }) : xi)(opponentXI(opp, m.nat ? 't20-wc' : 'ipl').xi)

// ── Hub: fixtures, table, records ────────────────────────────────────────
const rnd = seed => { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
const STR = { 'Mumbai Indians': 5, 'Chennai Super Kings': 5, 'Kolkata Knight Riders': 4, 'Royal Challengers Bangalore': 4, 'Rajasthan Royals': 3, 'Sunrisers Hyderabad': 3, 'Gujarat Titans': 4, 'Delhi Capitals': 2, 'Punjab Kings': 2, 'Lucknow Super Giants': 3 }
export const dateOf = (c, beat) => new Date(2027 + c.season, 2, 22 + beat * 9)
export const fixtures = (c, s = c.season) => SEASONS[s].beats.map((b, i) => b.m && { i, m: b.m, team: mine(b.m, { ...c, season: s }), opp: foe(b.m, c), log: (c.log || []).find(l => l.s === s && l.b === i), hidden: !!b.m.when && !(c.log || []).some(l => l.s === s && l.b === i) && !(s === c.season && c.beat === i) }).filter(Boolean)
/** Fixed dates for the club's league games, never on the day of a story match. */
const leagueDay = (c, k) => { const d = 2 + Math.round(k * 9 * SEASONS[c.season].beats.length / 14); return new Date(2027 + c.season, 2, 22 + d + (d % 9 ? 0 : 1)) }
/** A full league table: every side plays every round, and your own results count. */
export function table(c) {
  const you = c.season >= 8 ? mine({}, c) : c.p.team, teams = IPL.map(t => t === c.p.team ? you : t), T = Object.fromEntries(teams.map(t => [t, { t, p: 0, w: 0, l: 0, nrr: 0 }])), S = SEASONS[c.season].beats.length, rounds = c.done ? 14 : Array.from({ length: 14 }, (_, k) => k).filter(k => leagueDay(c, k) < dateOf(c, c.beat)).length, r = rnd(c.id + c.season), res = {}, games = []
  for (const l of (c.log || [])) if (l.s === c.season && !l.nat && !l.village) res[l.opp] = l.won
  for (let k = 0; k < 14; k++) { const n = teams.length, o = [0, ...Array.from({ length: n - 1 }, (_, i) => 1 + (i + k) % (n - 1))]; for (let i = 0; i < n / 2; i++) { const x = teams[o[i]], y = teams[o[n - 1 - i]], roll = r(), size = (.1 + r() * 1.9) / 14; const past = k < rounds; let w = roll < .5 + ((STR[x] || 3.6) - (STR[y] || 3.6)) * .06 ? x : y; const other = x === you ? y : y === you ? x : null; if (other) { const own = past && res[other] != null; if (own) { w = res[other] ? you : other; delete res[other] } games.push({ k, opp: other, won: past ? w === you : null, own }) } if (!past) continue; const q = w === x ? y : x; T[w].p++; T[w].w++; T[w].nrr += size; T[q].p++; T[q].l++; T[q].nrr -= size } }
  return { you, rounds, games, rows: Object.values(T).sort((a, b) => b.w - a.w || b.nrr - a.nrr) }
}
/** The whole season in date order: story matches you play, and league games around them. */
export function calendar(c) {
  const T = table(c), F = fixtures(c), nx = F.find(f => !f.log && f.i >= c.beat)?.i, soon = new Set(F.filter(f => !f.log && !f.m.nat && !f.hidden).map(f => f.opp)), L = F.map(f => ({ d: dateOf(c, f.i), you: true, team: f.team, opp: f.opp, what: f.hidden ? 'Only if you get that far' : f.m.final ? `${f.m.final} final` : f.m.t, hidden: f.hidden, won: f.log ? f.log.won : null, now: f.i === nx && !c.done, h: f.log?.h }))
  for (const g of T.games) { if (g.own) continue; if (g.won == null && soon.delete(g.opp)) continue; L.push({ d: leagueDay(c, g.k), team: T.you, opp: g.opp, what: `League, round ${g.k + 1}`, won: g.won }) }
  return L.sort((a, b) => a.d - b.d)
}
/** Your record for each side, one season or all of them. */
export function record(c, s = null) { const M = {}; for (const l of c.log || []) { if (s != null && l.s !== s) continue; const t = M[l.team] ||= { team: l.team, p: 0, w: 0, l: 0, runs: 0, wkts: 0, hs: 0, cups: [], games: [] }; t.p++; l.won ? t.w++ : t.l++; t.runs += l.h?.runs || 0; t.wkts += l.h?.wkts || 0; if (l.h?.bat && l.h.runs >= t.hs) { t.hs = l.h.runs; t.no = !l.h.out } if (l.cup && l.won) t.cups.push(l.cup); t.games.push(l) } return Object.values(M) }
/** The overall: the season lifts it two a year, and training has to be earned on top of that. */
export const overallOf = c => Math.min(99, 78 + c.season * 2 + (c.trainBonus || 0))
/** What one point on the overall costs in training weeks: dearer the higher he climbs. */
export const trainPrice = all => all < 85 ? 2 : all < 92 ? 3 : 4
export const skills = c => { const g = overallOf(c), r = c.p.role; return { all: g, bat: Math.min(99, g + BATS[r]), bowl: Math.max(20, Math.min(99, g + BOWLS[r])) } }
/** This season's training: weeks used, and how far the next point on the overall is. */
export const train = c => {
  const all = overallOf(c), weeks = c.trainSeason === c.season ? (c.trainWeeks || 0) : 0, price = trainPrice(all), carry = c.trainCarry || 0
  return { weeks, of: 3, price, carry, left: Math.max(0, price - carry), all }
}
/** Bank a week of training. The career fields to save come back from here. */
export const trainWeek = c => {
  const t = train(c), n = t.carry + 1, gain = n >= t.price ? 1 : 0
  return { trainSeason: c.season, trainWeeks: t.weeks + 1, trainCarry: gain ? n - t.price : n, trainBonus: (c.trainBonus || 0) + gain }
}
