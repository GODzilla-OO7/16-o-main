// Shirts and faces for everybody in the career.
import { STATES, IPL } from './places.js'
import { hash } from './people.js'
import { addTeams, teamStyle } from '../ui/teams.js'
import { patternFor, known } from '../match3d/looks.js'
import { tn } from './comps.js'
import { NAT } from './abroad.js'
import { real } from './folk.js'
const PAL = [['#7a1f3d', '#f6ae2d'], ['#12715b', '#ffe066'], ['#8a3b12', '#f3e9d2'], ['#273b7a', '#f3de2c'], ['#1e6b52', '#cfe795'], ['#a4243b', '#d8c99b'], ['#264653', '#e9c46a'], ['#5a2c91', '#f2c230'], ['#0b5563', '#f4c095'], ['#6b4f1d', '#fff1c9'], ['#b23a48', '#fcb9b2'], ['#1f4e79', '#ffcf56']]
const SEAT = { maidan: 1 }
export function kit(s, k) {
  const i = +k.slice(1), t = k[0]; if (t === 'n' || t === 'o') { const [a, b] = t === 'n' ? ['#1b5fc1', '#ff9933'] : NAT[i][1]; return { c1: a, c2: b, c3: '#ffffff', ink: '#ffffff', pattern: 'plain', sponsor: t === 'n' ? 'IND' : code(NAT[i][0] + ' ') } } if (t === 'f') { const q = teamStyle(IPL[i].n); return { c1: q.c1, c2: q.c2, c3: '#ffffff', ink: q.ink === '#fff' ? '#ffffff' : q.ink, pattern: patternFor(IPL[i].n), sponsor: q.code } }
  if (t === 's' || t === 'j' || t === 'k') { const q = STATES[i]; return { c1: q.c1, c2: q.c2, c3: '#ffffff', ink: q.ink, pattern: patternFor(q.n), sponsor: q.code } }
  const H = Math.abs(hash(`${s.st}${t}`)), [c1, c2] = PAL[(H + i * 5) % PAL.length]; return { c1, c2, c3: '#ffffff', ink: '#ffffff', pattern: t === 't' ? 'slash' : 'plain', sponsor: t === 'd' ? 'DCA' : code(tn(s, k)) }
}
export const code = n => n.split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase()
/** Let the match screen know a side's colours and short name. */
export function dress(s, k) { const n = tn(s, k), q = kit(s, k); if (k[0] !== 'f') addTeams({ [n]: [k[0] === 's' || k[0] === 'j' || k[0] === 'k' ? STATES[+k.slice(1)].code : code(n), q.c1, q.c2, q.ink] }); return q }
const SK = { Australia: [1, 4], England: [1, 5], 'New Zealand': [2, 6], 'South Africa': [1, 9], 'West Indies': [7, 10], 'Sri Lanka': [6, 8], Afghanistan: [3, 5], Bangladesh: [5, 7], Zimbabwe: [7, 10], Pakistan: [3, 5] }
const AKA = { 'Mohammed Siraj': 'Mohammad Siraj', 'Litton Das': 'Liton Das', 'Shaheen Shah Afridi': 'Shaheen Afridi' }
// Real left-handers the game had no sheet for: with the bat, then with the ball.
const LB = new Set('Usman Khawaja,Matt Renshaw,Cooper Connolly,Matt Kuhnemann,Ben Dwarshuis,Hugh Weibgen,Tim Ward,Harry Dixon,Oliver Peake,Matthew Gilkes,Campbell Kellaway,Daniel Hughes,Ben Duckett,Emilio Gay,James Rew,Tony de Zorzi,Ryan Rickelton,Senuran Muthusamy,Keshav Maharaj,Marques Ackerman,Kwena Maphaka,Tom Latham,Henry Nicholls,John Campbell,Tagenarine Chanderpaul,Alick Athanaze,Khary Pierre,Kamil Mishara,Ben Curran,Craig Ervine,Sean Williams,Richard Ngarava,Shan Masood,Imam-ul-Haq,Saud Shakeel,Azan Awais,Mominul Haque,Shadman Islam,Taijul Islam,Tanzid Hasan,Hashmatullah Shahidi,Sediqullah Atal,Najibullah Zadran,Sai Sudharsan,Nishant Sindhu,Harsh Dubey,Vaibhav Sooryavanshi,Salil Arora,Shubham Dubey,Smaran Ravichandran,Madhav Tiwari,Nic Maddinson'.split(','))
const LW = new Set('Matt Kuhnemann,Cooper Connolly,Ben Dwarshuis,Spencer Johnson,Joel Paris,Jason Behrendorff,Joel Davies,Hayden Kerr,Tom Andrews,Senuran Muthusamy,Keshav Maharaj,Kwena Maphaka,Nandre Burger,George Linde,Ajaz Patel,Jomel Warrican,Khary Pierre,Gudakesh Motie,Prabath Jayasuriya,Vishwa Fernando,Sonal Dinusha,Dilshan Madushanka,Fazalhaq Farooqi,Nangeyalia Kharote,Fareed Ahmad,Taijul Islam,Nasum Ahmed,Shoriful Islam,Hasan Murad,Richard Ngarava,Newman Nyamhuri,Wellington Masakadza,Sean Williams,Nauman Ali,Asif Afridi,Luke Wood,David Payne,David Willey,Paul Walter,Manav Suthar,Harsh Dubey,Nishant Sindhu,Gurjapneet Singh,Manimaran Siddharth,Anukul Roy,Ashwani Kumar,Mohd. Arshad Khan,Akash Singh,Sushant Mishra,Saurabh Dubey'.split(','))
/** The same person always has the same face. Somebody the game already draws keeps that face; the under-18s all share a plain one. */
export function face(p) { const own = known(AKA[p.n] || p.n); if (own) return own; if (p.a < 18 && LB.has(p.n)) return '172|slim|5|oval|avg|short|black|none|L|L|spin|0|'; const h = hash(p.n) >>> 0, g = (n, k) => (h >>> k) % n, [a, b] = SK[p.os || p.nat] || [4, 7], young = (p.a || 25) < 20; return [168 + g(20, 3) + (p.r === 'pace-bowler' ? 6 : 0), ['slim', 'lean', 'avg', 'strong', 'lean', 'burly'][young ? g(3, 5) : g(6, 5)], a + g(b - a + 1, 7), ['oval', 'round', 'square', 'long', 'tri', 'diamond'][g(6, 9)], ['small', 'avg', 'broad', 'long', 'hook'][g(5, 11)], ['short', 'fade', 'side', 'quiff', 'curly', 'buzz', 'wavy', 'spiky', 'short', 'long'][g(10, 13)], a <= 2 && g(3, 4) ? ['brown', 'blond', 'ginger', 'dark'][g(4, 6)] : 'black', young ? ['none', 'none', 'stubble'][g(3, 17)] : ['none', 'stubble', 'short', 'full', 'goatee', 'tache'][g(6, 17)], real(p.n) ? LB.has(p.n) ? 'L' : 'R' : g(5, 19) ? 'R' : 'L', real(p.n) ? LW.has(p.n) ? 'L' : 'R' : g(6, 21) ? 'R' : 'L', p.r === 'spin-bowler' ? ['off', 'leg'][g(2, 2)] : p.r === 'pace-bowler' ? 'fast' : 'medium', 1 + g(98, 1), g(5, 8) === 0 ? 'armsleeve' : ''].join('|') }
export { SEAT }
