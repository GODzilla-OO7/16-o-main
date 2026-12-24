// Career data and rules shared by the story, the hub and the player creator.
import { opponentXI, newInnings, simInnings } from '../season/engine.js'
import { oppKit } from '../match3d/locker.js'
import { beatsOf, seasonOf } from './seasons.js'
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
export const kitFor = t => NKIT[t] ? { c1: NKIT[t][0], c2: NKIT[t][1], c3: '#ffffff', ink: NKIT[t][2] || '#ffffff', pattern: 'fade', sponsor: t === 'West Indies' ? 'WINDIES' : t.split(' ').pop().slice(0, 9).toUpperCase() } : oppKit(t, { c1: '#808080' })
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }
export const load = () => get(KEY, null)
/** Every change saves itself: to the current career and to its named slot. */
export const store = c => { set(KEY, c); if (c?.id) set('career_saves', { ...get('career_saves', {}), [c.id]: { ...c, at: Date.now() } }); return c }
export const saves = () => Object.values(get('career_saves', {})).sort((x, y) => y.at - x.at)
export const dropSave = id => { const s = get('career_saves', {}); delete s[id]; set('career_saves', s) }
/** A match in progress, kept ball by ball. */
export const live = { get: c => { const v = get('career_live', null); return v && v.id === c.id && v.season === c.season && (v.at ? v.at === c.at : `o${v.beat}` === c.at) ? v : null }, set: (c, data, mid) => set('career_live', data ? { id: c.id, season: c.season, beat: c.beat, at: c.at, data, mid } : null) }
export const M_ = { he: 'he', He: 'He', him: 'him', his: 'his', self: 'himself', son: 'son', boy: 'boy', bro: 'brother', man: 'man', neph: 'nephew' }, W_ = { he: 'she', He: 'She', him: 'her', his: 'her', self: 'herself', son: 'daughter', boy: 'girl', bro: 'sister', man: 'woman', neph: 'niece' }
export const clamp = v => Math.max(0, Math.min(100, v)), first = n => n.trim().split(' ')[0], family = n => n.trim().split(' ').slice(1).join(' ')
/** Conditions: flags, "!flag", "won"/"lost" (last story match), "lgwon"/"lglost" (last league match), "in"/"sub"/"out" (selection), and numbers such as "pos<5" or "form>60". */
export const ok = (cond, c) => !cond || cond.split('&').every(k => /[<>]/.test(k) ? cmp(k, c) : k === 'lgwon' ? c.lg === 'won' : k === 'lglost' ? c.lg === 'lost' : k === 'in' || k === 'sub' || k === 'out' ? (c.sel || 'in') === k : k === 'won' ? c.last === 'won' : k === 'lost' ? c.last === 'lost' : k[0] === '!' ? !c.flags.includes(k.slice(1)) : c.flags.includes(k))
export const pick = (list, own, i) => list.filter(x => x !== own)[i % (list.length - 1)]
const cmp = (k, c) => { const [, n, op, v] = /^(\w+)([<>])(-?\d+)$/.exec(k), x = n === 'pos' ? posOf(c) : n === 'runs' ? myRuns(c) : c[n] ?? 50; return op === '<' ? x < +v : x > +v }
/** T1..T6 and N1..N4 become real sides that are never your own. */
export const foe = (m, c) => m.league ? schedule(c)[m.k] : m.drill ? `${mine(m, c)} nets` : m.village ? VIL[m.need ? 2 : 1][0] : m.opp === 'MYTEAM' ? c.p.team : m.opp[0] === 'T' ? pick(IPL, c.p.team, +m.opp[1] * 2 + c.salt) : pick(['Australia', 'England', 'India', 'Pakistan', 'South Africa', 'New Zealand', 'West Indies'], c.p.nation, +m.opp[1] + c.salt)
export const mine = (m, c) => m.nat ? c.p.nation : m.village ? 'Depot Lane CC' : m.league ? you(c) : c.season >= 8 ? (c.flags.includes('nightbus') ? 'The Night Bus XI' : 'The Exiles') : c.p.team
export const say = (t, c, x = {}) => t.replace(/\{me\} \{sur\}/g, c.p.name).replace(/Sami \{sur\}/g, `Sami ${family(c.p.name)}`.trim()).replace(/\{(\w+)\}/g, (_, k) => ({ me: first(c.p.name), sur: family(c.p.name) || first(c.p.name), nation: c.p.nation, team: c.p.team, age: c.p.age + c.season, ...(c.p.sex === 'w' ? W_ : M_), ...x })[k] ?? live_(k, c) ?? '')
const th = n => `${n}${n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`
const live_ = (k, c) => k === 'pos' ? posOf(c) : k === 'posth' ? th(posOf(c)) : k === 'myruns' ? myRuns(c) : k === 'devruns' ? devRuns(c) : k === 'comp' ? seasonOf(c).comp?.name : null
export const VIL = [['Depot Lane CC', 'Bus Driver Bala|Tailor Yusuf|Postman Pat Nair|Uncle Kishore|Tony Two-Shoes|Schoolmaster Reddy|Goat Sharma|Plumber Dias|Young Farhan|Constable Bose|Baker Sunil'], ['Old Mill XI', 'Miller Raghu|Vet Kapoor|Joseph Tractor|Hari Hardware|Big Salim|Little Salim|Priest Mohan|Farmer Gill|Doc Fernandes|Tea Stall Vinod|Lefty Paul'], ['Umbrella Street', 'Umbrella Iqbal|Banker Rao|Chemist Das|Lucky Lobo|Ravi Radio|Slow Subbu|Captain Prem|Electric Eddy|Mango Manoj|Singer Shaan|Silent Biju']]
export const village = i => VIL[i][1].split('|').map((name, k) => ({ id: `v${i}${k}`, name, role: ['opener', 'opener', 'top-order', 'middle-order', 'wicket-keeper', 'all-rounder', 'all-rounder', 'spin-bowler', 'pace-bowler', 'pace-bowler', 'spin-bowler'][k], nationality: 'Village', batting: 78 - k * 4, bowling: k > 4 ? 78 : 30, overall: 74 }))
export const DEV = { id: 'dev', name: 'Dev Arora', role: 'middle-order', nationality: '', batting: 92, bowling: 30, overall: 91 }, REX = { id: 'rex', name: 'Rex Malik', role: 'all-rounder', nationality: '', batting: 88, bowling: 86, overall: 90 }
/** Swap someone into a side for the closest player of the same kind. */
export function join(xi, who) { if (xi.some(p => p.name === who.name)) return xi; const same = xi.map((p, i) => [p, i]).filter(([p]) => p.role === who.role && !['hero', 'dev', 'rex'].includes(p.id)).sort((a, b) => a[0].overall - b[0].overall), o = same[0]?.[1] ?? 10 - [...xi].reverse().findIndex(p => !['hero', 'dev', 'rex'].includes(p.id) && p.role !== 'wicket-keeper'); return xi.map((p, i) => i === o ? who : p) }
export const beside = (m, c) => [c.season >= 3 && m.nat || c.season === 4 || c.season >= 8 && !m.nat ? DEV : null, c.season < 5 && !m.village && !(m.nat && c.season > 3) ? REX : null].filter(Boolean)
export const BATS = { opener: 8, 'middle-order': 8, 'wicket-keeper': 7, 'all-rounder': 4, 'spin-bowler': -9, 'pace-bowler': -11 }, BOWLS = { opener: -12, 'middle-order': -10, 'wicket-keeper': -12, 'all-rounder': 4, 'spin-bowler': 8, 'pace-bowler': 8 }
export function squad(m, c) {
  const side = m.village ? village(0) : m.nat ? opponentXI(c.p.nation, 't20-wc').xi : opponentXI(c.season >= 8 ? pick(IPL, c.p.team, c.salt + 4) : c.p.team).xi, g = 78 + c.season * 2, r = c.p.role, bat = { opener: 8, 'middle-order': 8, 'wicket-keeper': 7, 'all-rounder': 4, 'spin-bowler': -9, 'pace-bowler': -11 }[r], bowl = { opener: -12, 'middle-order': -10, 'wicket-keeper': -12, 'all-rounder': 4, 'spin-bowler': 8, 'pace-bowler': 8 }[r]
  const hero = { id: 'hero', name: c.p.name, role: r, nationality: c.p.nation, batting: Math.min(99, g + bat), bowling: Math.min(99, g + bowl), overall: g }
  return beside(m, c).reduce(join, join(side.filter(p => p.name !== hero.name), hero))
}
export const rivals = (m, c, opp) => m.village ? village(m.need ? 2 : 1) : (xi => m.t === 'Dev across the net' ? join(xi, { ...DEV, batting: 86, overall: 86 }) : xi)(opponentXI(opp, m.nat ? 't20-wc' : 'ipl').xi)

// ── Hub: fixtures, table, records ────────────────────────────────────────
const rnd = seed => { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
const STR = { 'Mumbai Indians': 5, 'Chennai Super Kings': 5, 'Kolkata Knight Riders': 4, 'Royal Challengers Bangalore': 4, 'Rajasthan Royals': 3, 'Sunrisers Hyderabad': 3, 'Gujarat Titans': 4, 'Delhi Capitals': 2, 'Punjab Kings': 2, 'Lucknow Super Giants': 3 }
const bare = c => !!seasonOf(c).bare
/** Beats of a long season share out the same ten weeks the short ones took. */
export const dateOf = (c, beat) => new Date(2027 + c.season, 2, 22 + (bare(c) ? beat * 9 : Math.round(beat * 74 / beatsOf(c).length) + 1))
export const fixtures = (c, s = c.season) => beatsOf(c, s).map((b, i) => b.m && !b.m.drill && { i, m: b.m, team: mine(b.m, { ...c, season: s }), opp: foe(b.m, c), log: (c.log || []).find(l => l.s === s && l.b === b.id), hidden: !!b.m.when && !(c.log || []).some(l => l.s === s && l.b === b.id) && !(s === c.season && c.beat === i) }).filter(Boolean)

// ── The competition of a long season: one table that your own results move ──
/** Your side in this season's competition. */
export const you = c => { const k = seasonOf(c).comp?.kind; return k === 'wc' ? c.p.nation : k === 'village' ? 'Depot Lane CC' : c.season >= 8 ? mine({}, c) : c.p.team }
const VTEAMS = ['Depot Lane CC', 'Old Mill XI', 'Umbrella Street', 'Station Road', 'Brick Kiln CC', 'Tank Colony'], NSTR = { Australia: 5, India: 5, England: 4, Pakistan: 4, 'South Africa': 4, 'New Zealand': 4, 'West Indies': 3, 'Sri Lanka': 3, Bangladesh: 2, Afghanistan: 3, Ireland: 1, Zimbabwe: 1, Netherlands: 1 }
export function sides(c) { const C = seasonOf(c).comp, me = you(c); return C.kind === 'village' ? VTEAMS : C.kind === 'wc' ? [me, ...['Australia', 'England', 'India', 'Pakistan', 'South Africa', 'New Zealand', 'West Indies'].filter(t => t !== me).slice(0, (C.size || 6) - 1)] : IPL.map(t => t === c.p.team && c.season >= 8 ? me : t) }
/** Which round each beat settles: { round: beat index }. */
export function roundsAt(c) { const R = {}; beatsOf(c).forEach((b, i) => { if (b.lg != null) R[b.lg] = i; if (b.sim) for (let k = b.sim[0]; k <= b.sim[1]; k++) R[k] = i; if (b.rd != null) R[b.rd] = i }); return R }
/** Who you play in each round. Story matches keep the rival the story gave them. */
export function schedule(c) {
  const C = seasonOf(c).comp, me = you(c), L = beatsOf(c), out = Array(C.rounds).fill(null), own = sides(c).filter(t => t !== me), r = rnd(`${c.id}s${c.season}`); for (const b of L) if (b.rd != null) out[b.rd] = foe(b.m, c)
  const left = []; while (left.length < C.rounds * 2) left.push(...[...own].map(t => [r(), t]).sort((x, y) => x[0] - y[0]).map(x => x[1])); const count = {}; out.forEach(t => { if (t) count[t] = (count[t] || 0) + 1 })
  for (let k = 0; k < C.rounds; k++) if (!out[k]) { const best = [...new Set(left)].filter(t => t !== out[k - 1] && t !== out[k + 1]).sort((x, y) => (count[x] || 0) - (count[y] || 0) || left.indexOf(x) - left.indexOf(y))[0]; out[k] = best; count[best] = (count[best] || 0) + 1 }
  return out
}
const power = t => STR[t] ?? NSTR[t] ?? 3.4
function standings(c) {
  const C = seasonOf(c).comp, me = you(c), all = sides(c), T = Object.fromEntries(all.map(t => [t, { t, p: 0, w: 0, l: 0, nrr: 0 }])), S = schedule(c), at = roundsAt(c), games = []; for (const t of S) T[t] ||= { t, p: 0, w: 0, l: 0, nrr: 0 }
  let done = 0; for (let k = 0; k < C.rounds; k++) {
    const r = rnd(`${c.id}${c.season}r${k}`), past = c.done || at[k] < c.beat, log = (c.log || []).find(l => l.s === c.season && l.k === k), won = log ? log.won : r() < .5; if (past) done = k + 1; games.push({ k, opp: S[k], won: past ? won : null, log })
    if (!past) continue; const play = (x, y, w, m) => { const q = w === x ? y : x; T[w].p++; T[w].w++; T[w].nrr += m; T[q].p++; T[q].l++; T[q].nrr -= m }
    play(me, S[k], won ? me : S[k], (.1 + r() * 1.7) / C.rounds); const rest = all.filter(t => t !== me && t !== S[k]).map(t => [r(), t]).sort((x, y) => x[0] - y[0]).map(x => x[1])
    for (let i = 0; i + 1 < rest.length; i += 2) play(rest[i], rest[i + 1], r() < .5 + (power(rest[i]) - power(rest[i + 1])) * .06 ? rest[i] : rest[i + 1], (.1 + r() * 1.7) / C.rounds)
  }
  return { you: me, rounds: done, games, rows: Object.values(T).sort((a, b) => b.w - a.w || b.nrr - a.nrr) }
}
const posOf = c => { try { return table(c).rows.findIndex(r => r.t === table(c).you) + 1 || 5 } catch { return 5 } }
export { posOf }
export const myRuns = c => (c.log || []).filter(l => l.s === c.season).reduce((s, l) => s + (l.h?.runs || 0), 0)
/** Your friend's season runs alongside yours. */
const devRuns = c => { const n = Object.values(roundsAt(c)).filter(i => i < c.beat).length, r = rnd(`${c.id}dev${c.season}`); let t = 0; for (let k = 0; k < n; k++) t += Math.floor(8 + r() * 62); return t }
export const table = c => seasonOf(c).comp ? standings(c) : tableOf(c)
export const calendar = c => seasonOf(c).comp ? year(c) : calendarOf(c)
/** A long season in date order. */
function year(c) {
  const T = table(c), at = roundsAt(c), F = fixtures(c), C = seasonOf(c).comp, nx = beatsOf(c).findIndex((b, i) => i >= c.beat && (b.m && !b.m.drill || b.sim)), L = []
  F.filter(f => beatsOf(c)[f.i].rd == null && !f.m.league).forEach(f => L.push({ d: dateOf(c, f.i), you: true, team: f.team, opp: f.opp, what: f.hidden ? 'Only if you get that far' : f.m.final ? `${f.m.final} final` : f.m.t, hidden: f.hidden, won: f.log ? f.log.won : null, now: f.i === nx && !c.done, h: f.log?.h }))
  for (const g of T.games) { const i = at[g.k], b = beatsOf(c)[i], d = dateOf(c, i); if (b.sim) d.setDate(d.getDate() + g.k - b.sim[0]); L.push({ d, you: !b.sim, team: T.you, opp: g.opp, what: b.m && !b.m.league ? b.m.t : `${C.name}, round ${g.k + 1}`, won: g.won, now: !c.done && i === nx && (!b.sim || g.k === b.sim[0]), h: g.log?.h, sc: g.log?.sc }) }
  return L.sort((a, b) => a.d - b.d)
}

// ── Simulated matches ──
/** The deciding moment of a league match, by what you do and how the game stands. */
export function moment(c, m) {
  const r = rnd(`${c.id}${c.season}m${m.k}`), bowl = c.p.role.includes('bowler'), x = r(), sub = c.sel === 'sub', up = Math.min(8, c.season), kind = x < (bowl ? .28 : .56) ? 'chase' : x < .84 ? 'defend' : x < .93 ? 'hunt' : 'survive', balls = kind === 'hunt' ? 9 : sub ? 5 : 6
  const need = kind === 'chase' ? Math.round((sub ? 8 : 10) + up * .8 + r() * 3) : kind === 'defend' ? Math.round((sub ? 13 : 14) - up * .5 + r() * 2) : kind === 'hunt' ? 2 : 0
  return { nat: seasonOf(c).comp.kind === 'wc' ? 1 : undefined, village: seasonOf(c).comp.kind === 'village' ? 1 : undefined, ...m, kind, need, balls, down: kind === 'survive' ? 7 : 4 + Math.floor(r() * 2) }
}
/** Form as the match engine understands it. */
const mods = c => ({ hero: { form: ((c.form ?? 50) - 50) / 14, fatigue: Math.max(0, 90 - (c.energy ?? 80)) } })
/** Play a whole match in the background, with the same engine the rest of the game uses. Returns a log entry. */
export function simulate(c, k, { opp = schedule(c)[k], id, t } = {}) {
  const C = seasonOf(c).comp, m = { league: true, k, nat: C?.kind === 'wc' ? 1 : 0, village: C?.kind === 'village' ? 1 : 0 }, out = c.sel === 'out', A = out ? (m.village ? village(0) : m.nat ? opponentXI(c.p.nation, 't20-wc').xi : opponentXI(c.season >= 8 ? pick(IPL, c.p.team, c.salt + 4) : c.p.team).xi) : squad(m, c), B = rivals(m, c, opp), me = you(c), first = Math.random() < .5
  const inn = (bat, bowl, bt, bo, target) => simInnings(newInnings({ batTeam: bt, bowlTeam: bo, batXI: bat, bowlXI: bowl, target, mods: mods(c) })), one = first ? inn(A, B, me, opp) : inn(B, A, opp, me), two = first ? inn(B, A, opp, me, one.runs + 1) : inn(A, B, me, opp, one.runs + 1), mineI = first ? one : two, theirs = first ? two : one
  const won = mineI.runs === theirs.runs ? Math.random() < .5 : mineI.runs > theirs.runs, h = { runs: 0, balls: 0, out: false, bat: false, wkts: 0, conceded: 0, bowled: 0 }, b = mineI.bat.find(x => x.id === 'hero'), w = theirs.bowl.find(x => x.id === 'hero'); if (!out && b && (b.balls || b.out)) Object.assign(h, { runs: b.runs, balls: b.balls, out: !!b.out, bat: true }); if (!out && w) Object.assign(h, { wkts: w.wkts, conceded: w.runs, bowled: w.balls })
  const sc = i => `${i.runs}/${i.wkts}`; return { s: c.season, b: id, k, team: me, opp, won, t: t || `${C.name}, round ${k + 1}`, nat: m.nat || undefined, village: m.village || undefined, h, sim: true, benched: out || undefined, sc: [sc(mineI), sc(theirs)] }
}
/** What a match does to you: form, the captain's trust, tired legs. */
export function after(c, l) { const h = l.h || {}, good = h.runs >= 30 || h.wkts >= 2, ok_ = h.runs >= 14 || h.wkts, trust = c.trust ?? 50, form = c.form ?? 50; return l.benched ? { trust: clamp(trust + 5), energy: clamp((c.energy ?? 80) + 6) } : { form: clamp(form + (good ? 10 : ok_ ? 2 : -7) - (form - 50) * .08), trust: clamp(trust + (good ? 7 : ok_ ? 1 : -4) + (l.won ? 3 : -2)), energy: clamp((c.energy ?? 80) - 9) } }
/** The captain's mind before a team sheet. */
export const chosen = (c, force) => force || ((c.trust ?? 50) >= 38 ? 'in' : (c.trust ?? 50) >= 20 ? 'sub' : 'out')
/** Good form takes a run off what you need, bad form adds one. */
export const edge = c => (c.form ?? 50) >= 70 ? -1 : (c.form ?? 50) <= 28 ? 1 : 0

// ── The short seasons, as they were ──
/** Fixed dates for the club's league games, never on the day of a story match. */
const leagueDay = (c, k) => { const d = 2 + Math.round(k * 9 * beatsOf(c).length / 14); return new Date(2027 + c.season, 2, 22 + d + (d % 9 ? 0 : 1)) }
/** A full league table: every side plays every round, and your own results count. */
function tableOf(c) {
  const you = c.season >= 8 ? mine({}, c) : c.p.team, teams = IPL.map(t => t === c.p.team ? you : t), T = Object.fromEntries(teams.map(t => [t, { t, p: 0, w: 0, l: 0, nrr: 0 }])), S = beatsOf(c).length, rounds = c.done ? 14 : Array.from({ length: 14 }, (_, k) => k).filter(k => leagueDay(c, k) < dateOf(c, c.beat)).length, r = rnd(c.id + c.season), res = {}, games = []
  for (const l of (c.log || [])) if (l.s === c.season && !l.nat && !l.village) res[l.opp] = l.won
  for (let k = 0; k < 14; k++) { const n = teams.length, o = [0, ...Array.from({ length: n - 1 }, (_, i) => 1 + (i + k) % (n - 1))]; for (let i = 0; i < n / 2; i++) { const x = teams[o[i]], y = teams[o[n - 1 - i]], roll = r(), size = (.1 + r() * 1.9) / 14; const past = k < rounds; let w = roll < .5 + ((STR[x] || 3.6) - (STR[y] || 3.6)) * .06 ? x : y; const other = x === you ? y : y === you ? x : null; if (other) { const own = past && res[other] != null; if (own) { w = res[other] ? you : other; delete res[other] } games.push({ k, opp: other, won: past ? w === you : null, own }) } if (!past) continue; const q = w === x ? y : x; T[w].p++; T[w].w++; T[w].nrr += size; T[q].p++; T[q].l++; T[q].nrr -= size } }
  return { you, rounds, games, rows: Object.values(T).sort((a, b) => b.w - a.w || b.nrr - a.nrr) }
}
/** The whole season in date order: story matches you play, and league games around them. */
function calendarOf(c) {
  const T = tableOf(c), F = fixtures(c), nx = F.find(f => !f.log && f.i >= c.beat)?.i, soon = new Set(F.filter(f => !f.log && !f.m.nat && !f.hidden).map(f => f.opp)), L = F.map(f => ({ d: dateOf(c, f.i), you: true, team: f.team, opp: f.opp, what: f.hidden ? 'Only if you get that far' : f.m.final ? `${f.m.final} final` : f.m.t, hidden: f.hidden, won: f.log ? f.log.won : null, now: f.i === nx && !c.done, h: f.log?.h }))
  for (const g of T.games) { if (g.own) continue; if (g.won == null && soon.delete(g.opp)) continue; L.push({ d: leagueDay(c, g.k), team: T.you, opp: g.opp, what: `League, round ${g.k + 1}`, won: g.won }) }
  return L.sort((a, b) => a.d - b.d)
}
/** Your record for each side, one season or all of them. */
export function record(c, s = null) { const M = {}; for (const l of c.log || []) { if (s != null && l.s !== s) continue; const t = M[l.team] ||= { team: l.team, p: 0, w: 0, l: 0, runs: 0, wkts: 0, hs: 0, cups: [], games: [] }; t.p++; l.won ? t.w++ : t.l++; t.runs += l.h?.runs || 0; t.wkts += l.h?.wkts || 0; if (l.h?.bat && l.h.runs >= t.hs) { t.hs = l.h.runs; t.no = !l.h.out } if (l.cup && l.won) t.cups.push(l.cup); t.games.push(l) } return Object.values(M) }
export const skills = c => { const g = 78 + c.season * 2, r = c.p.role; return { all: g, bat: Math.min(99, g + BATS[r]), bowl: Math.max(20, Math.min(99, g + BOWLS[r])) } }
