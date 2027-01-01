// The cricket between the scenes. Every story runs for ten seasons and every season is a real one:
// five league matches, a table, and a semi-final and a final if you finish in the top four.
// Also where the story goes next, so that every road through it is exactly ten seasons long.
import { IPL, NATIONS, squad } from '../career/core.js'
import { opponentXI } from '../season/engine.js'
import { LOCAL, localXI } from './local.js'
export const SEASONS = 10, ROUNDS = 5
const rng = seed => { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296 } }
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

// ── The matches ───────────────────────────────────────────────────────────
const per = (b, x) => Math.round(b * x)
const MAKE = {
  chase: s => ({ kind: 'chase', balls: 6, need: per(6, 1.75 + .075 * s), down: 5, turn: { k: 'bat', over: 11, par: s > 5 ? 9 : 7 } }),
  defend: s => ({ kind: 'defend', balls: 6, need: per(6, 2.25 - .045 * s), down: 6, turn: { k: 'bowl', over: 14, par: 9 } }),
  hunt: s => ({ kind: 'hunt', balls: s > 6 ? 14 : 10, need: s > 6 ? 3 : 2, down: 5, turn: { k: 'bowl', over: 12, par: 9 } }),
  swing: s => ({ kind: 'chase', balls: 9, need: per(9, 1.7 + .075 * s), down: 5, turn: { k: 'bowl', over: 16, par: 9 } }),
  hold: s => ({ kind: 'survive', balls: 6 + Math.floor(s / 3), need: 0, down: 7, turn: { k: 'bowl', over: 15, par: 9 } }),
  long: s => ({ kind: 'chase', balls: 12, need: per(12, 1.55 + .065 * s), down: 4, turn: { k: 'bat', over: 13, par: 8 } }),
  wall: s => ({ kind: 'defend', balls: 12, need: per(12, 2 - .03 * s), down: 5, turn: { k: 'bat', over: 16, par: 9 } }),
}
const QUEST = { chase: ['own', 10, 'Score 10 yourself'], defend: ['wkts', 1, 'Take a wicket yourself'], hunt: ['wkts', 1, 'Take a wicket yourself'], survive: ['own', 4, 'Score 4 yourself'] }
/** Who you turn out for this season, and in what. */
const sideOf = (T, c) => { const q = T.side?.(c); return q === 'nat' ? { t: c.p.nation, comp: 'World Series', pool: NATIONS.slice(0, 9), nat: 1 } : q ? { t: q, comp: T.comp?.[q] || 'Sunday League', pool: Object.keys(LOCAL) } : { t: c.p.team, comp: 'League', pool: IPL } }
export function openSeason(T, c) {
  const S = sideOf(T, c), r = rng(`${c.id}${c.salt}${c.season}`), opps = shuffle(S.pool.filter(t => t !== S.t), r).slice(0, 7)
  return { t: S.t, comp: S.comp, nat: S.nat, opps, kinds: shuffle(Object.keys(MAKE), r).slice(0, ROUNDS), i: 0, stage: 'league', rows: [S.t, ...opps].map(t => ({ t, p: 0, w: 0, n: 0 })), log: [] }
}
const sorted = rows => [...rows].sort((a, b) => b.w - a.w || b.n - a.n)
export const tableOf = k => sorted(k.rows), placeOf = k => tableOf(k).findIndex(x => x.t === k.t) + 1
/** The match in front of you, or null when the season is over. */
export function fixture(k, c) {
  if (!k || k.stage === 'done') return null
  const s = c.season + 1, big = k.stage !== 'league', kind = big ? ((s + (k.stage === 'final' ? 1 : 0)) % 2 ? 'long' : 'wall') : k.kinds[k.i], m = MAKE[kind](s)
  return { ...m, side: k.t, nat: k.nat, vs: big ? k.vs : k.opps[k.i], boss: big ? 1 : 0, ...(k.stage === 'final' && { final: k.comp }), t: k.stage === 'final' ? `${k.comp} final` : k.stage === 'semi' ? 'Semi-final' : `${k.comp}, match ${k.i + 1} of ${ROUNDS}`, quest: QUEST[m.kind] }
}
/** Your result goes in, the other six sides play theirs, and the season moves on. */
export function played(k, c, out) {
  const r = rng(`${c.id}${c.season}${k.stage}${k.i}${k.log.length}`), won = !!out.won, h = out.hero || {}, log = [...k.log, { opp: k.stage === 'league' ? k.opps[k.i] : k.vs, won, runs: h.own || 0, wkts: h.wkts || 0, stage: k.stage }]
  if (k.stage === 'semi') { if (!won) return { ...k, log, stage: 'done', how: 'semi' }; const O = tableOf(k).slice(0, 4).filter(x => x.t !== k.t && x.t !== k.vs); return { ...k, log, stage: 'final', vs: O[r() < .6 ? 0 : 1].t } }
  if (k.stage === 'final') return { ...k, log, stage: 'done', how: won ? 'champ' : 'final' }
  const me = k.opps[k.i], rest = shuffle(k.opps.filter(t => t !== me), r), res = [[k.t, me, won]]; for (let i = 0; i < 6; i += 2) res.push([rest[i], rest[i + 1], r() < .5])
  const rows = k.rows.map(x => { const g = res.find(q => q[0] === x.t || q[1] === x.t), w = (g[0] === x.t) === g[2]; return { ...x, p: x.p + 1, w: x.w + (w ? 1 : 0), n: +(x.n + (w ? 1 : -1) * (.1 + r() * .5)).toFixed(2) } })
  const q = { ...k, rows, log, i: k.i + 1 }
  if (q.i < ROUNDS) return q
  const at = placeOf(q); return at > 4 ? { ...q, stage: 'done', how: 'out' } : { ...q, stage: 'semi', vs: tableOf(q)[4 - at].t }
}
/** Training points from a match: one for each star, and two more for the goal you were set. */
export const earned = (m, out) => (out.won ? out.stars || 1 : 0) + (m.quest && (out.hero?.[m.quest[0]] || 0) >= m.quest[1] ? 2 : 0)
export const cost = n => 3 + Math.floor((n || 0) / 3), PERK_COST = 10, TOP = 15

// ── The road ──────────────────────────────────────────────────────────────
/** What is saved when the story moves to another scene. A scene with a new `lv` starts a new season, once the
 *  old one has been played out. A scene with `at` is the last season: shorter roads get more seasons on the way. */
export function route(T, q, to) {
  const id = to === '@then' ? q.then : to, N = T.nodes, up = N[id].lv != null && N[id].lv !== q.lv
  if (up && !q.played) return { ...q, part: 'c', camp: openSeason(T, q), pend: id }
  if (!up) return land(T, q, id)
  const season = q.season + 1, n = { ...q, season, played: false, camp: null, pend: null, xi: null }
  if (N[id].at && season < SEASONS - 1) return land(T, { ...n, then: id }, `b${season + 1}`)
  if (N[id].at) { const z = land(T, n, id); return { ...z, part: 'c', camp: openSeason(T, z) } }
  return land(T, n, id)
}
const land = (T, q, id) => ({ ...q, node: id, part: T.nodes[id].s ? 's' : 'x', lv: T.nodes[id].lv ?? q.lv, top: T.nodes[id].lv != null && T.nodes[id].lv !== q.lv ? id : q.top, beat: id, path: [...q.path, id] })
/** The season is over: on to the scene that was waiting, or into the last one. */
export function closeSeason(T, q) {
  const how = q.camp.how, flags = [...q.flags.filter(f => !['champ', 'missed'].includes(f)), ...(how === 'champ' ? ['champ'] : how === 'out' ? ['missed'] : [])], n = { ...q, flags, played: true, camp: null, past: [...(q.past || []), { s: q.season, t: q.camp.t, comp: q.camp.comp, how, w: q.camp.log.filter(l => l.won).length, p: q.camp.log.length }] }
  return q.pend ? route(T, { ...n, pend: null }, q.pend) : { ...n, part: T.nodes[q.node].s ? 's' : 'x' }
}
/** The eleven stay together for a whole season. */
export const teamFor = c => { const k = c.camp, p = LOCAL[k.t] ? localXI(k.t) : k.nat ? opponentXI(k.t, 't20-wc').xi : opponentXI(k.t).xi; return { t: k.t, p } }
export const rating = c => { const h = squad({ side: c.camp?.t || c.p.team }, { ...c, xi: null }).find(x => x.id === 'hero'); return { bat: h.batting, bowl: h.bowling } }

// ── Small decisions between matches. Each comes up once in a story. ─────────
export const MOMENTS = [
  { q: 'Your shoulder is burning. The physio says rest it. The captain has not asked yet.', o: [['Tell the truth and rest', 'You miss training. You keep the arm.', { honour: 8 }, 'You sit in an ice bath and read the same page four times.'], ['Say nothing and play', 'You train twice as hard. The next match will hurt.', { pts: 5, hard: 2 }, 'You learn to put your shirt on with one hand.']] },
  { q: 'A nervous teenager is making his debut tomorrow. He has been sick twice.', o: [['Sit up with him all night', 'You will be tired. He will not be alone.', { heart: 8, honour: 5, hard: 1 }, 'You talk about fish until three in the morning. He loves fish.'], ['Tell him to go to sleep', 'You had nobody either, and you turned out fine.', { fame: 3, pts: 2 }, 'He nods. He does not sleep. You can hear him not sleeping.']] },
  { q: 'A shoe company offers you a fortune. The shoes give you blisters.', o: [['Take it and bleed', 'Your face, twelve metres high.', { fame: 12, hard: 1 }, 'The billboard goes up on Friday. Your toenail comes off on Saturday.'], ['Say no', 'Your old boots have never let you down.', { honour: 8, pts: 2 }, 'You glue the sole back on yourself. It holds.']] },
  { q: 'You edged it. You know you did. The umpire has not moved.', o: [['Walk off', 'Nobody asked you to.', { honour: 15, fame: -3 }, 'The bowler shakes your hand on the way past. He has never done that to anyone.'], ['Stand still', 'It is his job to decide. Not yours.', { fame: 5, honour: -10, pts: 2 }, 'You make forty more. You remember none of them.']] },
  { q: 'The nets are free at five in the morning. Nobody else knows.', o: [['Go every day', 'Alone, in the dark, with one bucket of balls.', { pts: 6, heart: -5 }, 'By the second week the groundsman has started leaving a lamp on for you.'], ['Stay in bed', 'The people at home have not seen you properly for a month.', { heart: 10 }, 'Somebody brings you tea. You had forgotten that people do that.']] },
  { q: 'A reporter offers to print something nasty about tomorrow\'s captain. It is true.', o: [['Let him print it', 'He will walk out to bat shaking.', { honour: -12, pts: 4 }, 'You read it over breakfast. It is worse in print.'], ['Warn the captain', 'Win it with a bat.', { honour: 12, hard: 1 }, 'He says nothing for a long time. Then he says: "I owe you one. Not tomorrow, though."']] },
  { q: 'The bus breaks down two hours from the ground. There is a field next to the road.', o: [['Get the bats out', 'Everyone is in a terrible mood.', { heart: 6, pts: 3 }, 'You play until it gets dark. The driver gets you out twice.'], ['Push the bus', 'Somebody has to.', { honour: 6, fame: 2 }, 'A photo of it goes everywhere. You are at the back, covered in mud, laughing.']] },
  { q: 'Your bat has a crack in it. It is the bat you have never got out with.', o: [['Use it once more', 'You are not superstitious. You just do not want to find out.', { fame: 4, hard: 1, pts: 3 }, 'It makes a strange sound on the first ball, and a wonderful one on the second.'], ['Hang it on the wall', 'Some things should stop while they are winning.', { heart: 5 }, 'You pick a new one. You apologise to it in advance.']] },
  { q: 'A boy outside the gate has walked nine miles. He has no ticket.', o: [['Give him yours', 'It was for somebody who never comes anyway.', { heart: 8, honour: 5 }, 'You can see him from the middle. He does not sit down once.'], ['Bring him into the dressing room', 'It is completely against the rules.', { fame: 6, honour: 4, hard: 1 }, 'He tells the opening batter his stance is wrong. The opening batter changes it.']] },
  { q: 'The team has lost its nerve. The captain asks if anyone wants to say something.', o: [['Stand up', 'You have no idea what is going to come out.', { fame: 8, pts: 2 }, 'You talk for eleven seconds. Somebody writes it on the wall.'], ['Make a joke', 'It is a very bad joke.', { heart: 8 }, 'There is a terrible silence. Then the wicketkeeper falls off the bench.']] },
  { q: 'You can have one old master for one afternoon. Batting or bowling?', o: [['The batter', 'He talks only about his feet.', { bat: 2 }, 'For three hours you do not hit a single ball. Then you hit one, and you understand.'], ['The bowler', 'She talks only about her wrist.', { bowl: 2 }, 'She bowls six balls at you with an orange. You do not touch any of them.']] },
  { q: 'The pitch for the next match is a disgrace. Your captain can complain and have it moved.', o: [['Let him complain', 'It is fair. It is also what frightened teams do.', { honour: -4, pts: 2 }, 'They roll it for two days. The other side will not look at you.'], ['Tell him to play on it', 'They have to bat on it as well.', { honour: 6, fame: 4, hard: 1 }, '"You are insane," he says. He is smiling, though.']] },
]
