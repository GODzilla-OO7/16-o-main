// The battle between bowler and batter: what he is expecting, what he likes, what he gives away on the run-in,
// a bowler's special ball, and how a pitch wears. No rendering in here, so it can be checked on its own.
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random

// ── What he is expecting ──────────────────────────────────────────────────
/** How each ball feels to a batter. Bowl the same feel twice and he waits for it. */
export const FEEL = { good: 'full length', outswing: 'full length', inswing: 'full length', bouncer: 'short', yorker: 'yorker', slower: 'slow', flight: 'slow', arm: 'straight', quick: 'straight', wrongun: 'other way' }
const feelOf = (type, kind) => kind === 'spin' && type === 'good' ? 'turn' : FEEL[type] || 'full length'
/** The ball that hurts most when he is set for something else. */
const FOIL = { short: ['yorker'], yorker: ['bouncer', 'slower'], slow: ['yorker', 'bouncer', 'quick'], 'full length': ['bouncer', 'slower', 'yorker'], turn: ['arm', 'wrongun', 'quick'], straight: ['good', 'wrongun', 'flight'], 'other way': ['good', 'quick'] }
/** hist: the types bowled to this batter, oldest first. -> { feel, n } or null while he has no idea. n: how many of the last three. */
export function expects(hist, kind) {
  const L = hist.slice(-3).map(t => feelOf(t, kind)); if (L.length < 2) return null
  const last = L[L.length - 1], n = L.filter(f => f === last).length; return n >= 2 ? { feel: last, n } : null
}
/** How surprised he is by this ball, -.6 (he was waiting for it) to 1.1 (the trap worked). */
export function surprise(hist, type, kind) {
  const e = expects(hist, kind); if (!e) return hist.length && hist[hist.length - 1] === type ? 0 : .3
  if (feelOf(type, kind) === e.feel) return e.n > 2 ? -.6 : -.35
  return FOIL[e.feel]?.includes(type) ? (e.n > 2 ? 1.1 : .8) : .4
}
/** One word on each ball card. */
export function reads(hist, type, kind) { const s = surprise(hist, type, kind); return !expects(hist, kind) ? '' : s >= .8 ? "He won't see it coming" : s < 0 ? "He's waiting for it" : 'Some surprise' }
export const SAY = { short: 'Short', yorker: 'Yorker', slow: 'Slower', 'full length': 'Good length', turn: 'Turn', straight: 'Straight on', 'other way': 'The wrong one' }
export const WHY = { short: "He's stuck on the back foot.", yorker: "He's camped on the front foot.", slow: "He's holding his shot back.", 'full length': 'He has the pace of it now.', turn: "He's playing for the turn.", straight: "He's playing down the line.", 'other way': "He's looking for the wrong one." }

// ── Habits ────────────────────────────────────────────────────────────────
// good: balls he feasts on. bad: balls he struggles with. side: where he likes to hit. tells: what he does on the run-in.
export const HABITS = {
  puller: { n: 'Loves the pull', good: ['bouncer', 'good'], bad: ['yorker', 'outswing', 'wrongun'], side: -74, tells: { room: 1 } },
  driver: { n: 'Drives on the up', good: ['good', 'flight', 'inswing'], bad: ['bouncer', 'slower', 'arm'], side: 34, tells: { charge: 1 } },
  charger: { n: 'Runs down the pitch', good: ['flight', 'good', 'slower'], bad: ['quick', 'bouncer', 'wrongun'], side: 6, tells: { charge: 3 } },
  scooper: { n: 'Scoops when in trouble', good: ['yorker', 'good'], bad: ['slower', 'bouncer', 'flight'], side: -40, tells: { scoop: 3 } },
  backer: { n: 'Backs away to hit', good: ['good', 'slower', 'quick'], bad: ['yorker', 'inswing', 'arm'], side: 62, tells: { room: 3 } },
  sweeper: { n: 'Sweeps everything', good: ['good', 'wrongun', 'flight'], bad: ['quick', 'yorker', 'outswing'], side: -78, tells: { scoop: 1 } },
  spinshy: { n: 'Hates spin', good: ['bouncer', 'inswing'], bad: ['good', 'wrongun', 'outswing'], side: -20, spin: .28, tells: {} },
  paceshy: { n: 'Ducks real pace', good: ['slower', 'flight'], bad: ['bouncer', 'yorker', 'quick'], side: 40, pace: .25, tells: { room: 1 } },
  starter: { n: 'Shaky early on', good: ['bouncer', 'flight'], bad: ['outswing', 'inswing', 'arm'], side: 10, early: .5, tells: {} },
}
const KNOWN = { 'Ricky Ponting': 'puller', 'Rohit Sharma': 'puller', 'Virat Kohli': 'driver', 'Sachin Tendulkar': 'driver', 'Babar Azam': 'driver', 'Kane Williamson': 'driver', 'Suryakumar Yadav': 'scooper', 'AB de Villiers': 'scooper', 'Tillakaratne Dilshan': 'scooper', 'Rishabh Pant': 'charger', 'Shahid Afridi': 'charger', 'Virender Sehwag': 'backer', 'Glenn Maxwell': 'sweeper', 'Matthew Hayden': 'sweeper', 'Andre Russell': 'puller', 'Chris Gayle': 'spinshy', 'Sourav Ganguly': 'charger', 'MS Dhoni': 'starter', 'Hardik Pandya': 'backer', 'Jos Buttler': 'scooper', 'David Warner': 'puller', 'Yuvraj Singh': 'spinshy', 'Suresh Raina': 'paceshy' }
const KEYS = Object.keys(HABITS)
export function habitOf(name, tail) { const id = KNOWN[name] || (tail ? 'paceshy' : KEYS[hash(name + 'h') % KEYS.length]); return { id, ...HABITS[id] } }
/** The one ball he struggles with most among those this bowler has. */
export function hates(name, types, tail) { const h = habitOf(name, tail); return h.bad.find(t => types.includes(t)) || types.filter(t => t !== 'good')[hash(name) % Math.max(1, types.length - 1)] }
/** What his habit adds: worse timing for him (+) or better (-). */
export function habitEdge(h, type, kind, faced = 9) { return (h.bad.includes(type) ? .45 : h.good.includes(type) ? -.3 : 0) + (kind === 'spin' ? h.spin || 0 : h.pace || 0) + (h.early && faced < 5 ? h.early : 0) }

// ── What he gives away ────────────────────────────────────────────────────
/** best: the answer that beats him. Each answer is a direction to slide: his off side, his leg side, or down. */
export const TELLS = {
  charge: { t: "He's charging!", best: 'wide' }, room: { t: "He's backing away!", best: 'follow' }, scoop: { t: "He's shaping to scoop!", best: 'short' },
}
export const ANSWERS = { wide: ['Fire it wide', 'Out of his reach'], follow: ['Follow him', 'At his toes'], short: ['Bang it in', 'Short and at him'] }
export function tellFor(h, { aggression = 1, desperate = false, balls = 0 } = {}) {
  const p = clamp(.13 + aggression * .13 + (desperate ? .3 : 0) + (h.tells.charge > 2 || h.tells.scoop > 2 || h.tells.room > 2 ? .12 : 0), 0, .7); if (balls < 1 || R() > p) return null
  const w = { charge: 1 + (h.tells.charge || 0), room: 1 + (h.tells.room || 0), scoop: .7 + (h.tells.scoop || 0) }; let r = R() * (w.charge + w.room + w.scoop); for (const k in w) if ((r -= w[k]) <= 0) return k; return 'charge'
}
/** Which answer a slide means: the off side is on the left of your screen for a right-hander. */
export const answerFor = (dir, off) => dir === 'down' ? 'short' : dir === 'left' ? (off > 0 ? 'wide' : 'follow') : dir === 'right' ? (off > 0 ? 'follow' : 'wide') : null
/** The ball an answer turns into. Spots are across (x, off side +) and down (z). */
export const answerBall = (a, kind, off) => a === 'wide' ? { type: kind === 'pace' ? 'yorker' : 'quick', land: [.78 * off, kind === 'pace' ? 6.6 : 5.4] } : a === 'follow' ? { type: kind === 'pace' ? 'yorker' : 'arm', land: [-.12 * off, kind === 'pace' ? 8.2 : 6.6] } : { type: kind === 'pace' ? 'bouncer' : 'quick', land: [.05 * off, kind === 'pace' ? -.6 : 2.2] }
/** How that goes for him. */
export const answerEdge = (tell, a) => !a ? { surprise: -.55, power: 1.08 } : TELLS[tell].best === a ? { surprise: 1.25, power: .9 } : { surprise: .15, power: 1 }

// ── Special balls ─────────────────────────────────────────────────────────
// Earned with three dots in a row, used once.
const SPECIAL = {
  toe: { n: 'Toe-crusher', d: 'Dips late, right at the toes', type: 'yorker', land: [.02, 8.5], kmh: 1.03, surprise: 1.1 },
  bolt: { n: 'Thunderbolt', d: 'Twelve km/h faster than anything yet', type: 'good', land: [.12, 4.4], kmh: 1.09, surprise: .9 },
  banana: { n: 'Banana ball', d: 'Bends like nothing he has seen', type: 'outswing', land: [.1, 5.2], swing: 2.2, surprise: 1 },
  knuckle: { n: 'Knuckle ball', d: 'Same arm, half the pace', type: 'slower', land: [.08, 5.4], kmh: .86, surprise: 1.15 },
  ripper: { n: 'The ripper', d: 'Pitches outside leg, hits off', type: 'good', land: [-.42, 4.3], turn: 1.75, surprise: 1 },
  doosra: { n: 'The doosra', d: 'Looks the same, goes the other way', type: 'wrongun', land: [.2, 4.6], turn: 1.5, surprise: 1.15 },
  carrom: { n: 'Carrom ball', d: 'Flicked off a finger, skids on', type: 'arm', land: [.05, 5], turn: 1.6, kmh: 1.05, surprise: 1.1 },
}
const OWN = { 'Lasith Malinga': 'toe', 'Jasprit Bumrah': 'toe', 'Mitchell Starc': 'toe', 'Waqar Younis': 'toe', 'T Natarajan': 'toe', 'Shoaib Akhtar': 'bolt', 'Brett Lee': 'bolt', 'Mark Wood': 'bolt', 'Umran Malik': 'bolt', 'Dale Steyn': 'banana', 'James Anderson': 'banana', 'Bhuvneshwar Kumar': 'banana', 'Wasim Akram': 'banana', 'Trent Boult': 'banana', 'Zaheer Khan': 'knuckle', 'Dwayne Bravo': 'knuckle', 'Andrew Tye': 'knuckle', 'Shane Warne': 'ripper', 'Rashid Khan': 'doosra', 'Anil Kumble': 'carrom', 'Muttiah Muralitharan': 'doosra', 'Saeed Ajmal': 'doosra', 'Harbhajan Singh': 'doosra', 'Ravichandran Ashwin': 'carrom', 'Ajantha Mendis': 'carrom', 'Kuldeep Yadav': 'ripper', 'Yuzvendra Chahal': 'ripper' }
export function specialOf(name, kind, fast) { let id = OWN[name]; if (id && (kind === 'spin') !== ['ripper', 'doosra', 'carrom'].includes(id)) id = null; id ||= kind === 'spin' ? ['ripper', 'doosra', 'carrom'][hash(name) % 3] : (fast ? ['toe', 'bolt', 'banana'] : ['banana', 'knuckle', 'toe'])[hash(name) % 3]; return { id, ...SPECIAL[id] } }

// ── The hold ──────────────────────────────────────────────────────────────
/** Press and hold: the run-up fills the bar and letting go bowls it. c: 0 at the start of the run, 1 as the arm comes over.
 *  force: 0..1 when the phone can feel how hard you press, else null. A hard press fills it sooner and buys more pace, with less room for error. */
export const HOLD = { green: [.83, .955], over: 1 }
export const fill = (c, force) => c * (force == null ? 1 : .92 + .2 * force)
export const greenOf = (force, dew = 0, wide = 0) => { const s = (force == null ? 0 : (force - .35) * .05) + dew * .025; return [HOLD.green[0] + s - wide, HOLD.green[1] - s * .6] }
export function letGo(c, force = null, dew = 0, wide = 0) {
  const f = fill(c, force), [a, b] = greenOf(force, dew, wide), f2 = force == null ? .4 : force
  if (f >= HOLD.over) return { acc: .15, pace: 1.03, noball: true, zone: 'over' }
  if (f > b) return { acc: .42 - (f - b) * 2, pace: 1.02 + f2 * .03, zone: 'strain' }
  if (f >= a) return { acc: 1 - Math.abs(f - (a + b) / 2) / (b - a) * .25, pace: .995 + f2 * .05, zone: 'green' }
  const k = clamp(f / a, 0, 1); return { acc: .62 + k * .25, pace: .84 + .15 * k, zone: 'early' }
}
/** What the speed bar reads while you hold. */
export const speedAt = (c, force, top) => Math.round(top * (.84 + .16 * clamp(fill(c, force) / HOLD.green[0], 0, 1) + (force == null ? 0 : force * .04)))

/** Learns whether this screen really senses force. Most give one fixed number, so it must be seen to change before it counts. */
export class Force {
  constructor() { this.lo = 1; this.hi = 0; this.n = 0; this.a0 = 0; this.v = null }
  /** e: a pointer event. t: its Touch, where the browser has one. */
  read(e, touch) {
    if (e.pointerType === 'mouse') return this.v = null
    const p = touch?.force || (e.pressure !== .5 && e.pressure !== 1 ? e.pressure : 0), area = Math.max(e.width || 0, e.height || 0)
    if (p > 0) { this.lo = Math.min(this.lo, p); this.hi = Math.max(this.hi, p); this.n++ }
    if (this.n > 6 && this.hi - this.lo > .08) return this.v = clamp((p - this.lo) / Math.max(.25, this.hi - this.lo), 0, 1)
    // No force sensor: a finger pressed harder flattens, so the patch it covers grows. Only used when the phone reports it.
    if (area > 4) { this.alo = Math.min(this.alo ?? area, area); this.ahi = Math.max(this.ahi ?? area, area); if (this.ahi / this.alo > 1.25) return this.v = clamp((area / this.alo - 1) / Math.max(.45, this.ahi / this.alo - 1), 0, 1) }
    return this.v = null
  }
}

// ── Pressure ──────────────────────────────────────────────────────────────
export const press = (p, o) => clamp(o.wicket ? p + 30 : o.boundary ? p - 45 : o.extra ? p - 12 : !o.runs ? p + 26 : o.runs === 1 ? p - 4 : p - 14, 0, 100)

// ── Pitch and dew ─────────────────────────────────────────────────────────
/** 0 fresh, 1 worn out. over: overs bowled in this innings, of: overs in it. */
export const wearOf = (over, of, second) => clamp((second ? .45 : 0) + .5 * over / Math.max(1, of), 0, 1)
export const dewOf = (night, second, over, of) => night && second ? clamp(.35 + .65 * over / Math.max(1, of), 0, 1) : 0
