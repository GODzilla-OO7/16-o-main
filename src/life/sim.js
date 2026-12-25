// One match engine for every kind of cricket in the career: T20, 40 and 50 overs, and matches of several days.
// A match is a plain object, so it can stop at any ball, be handed to the player, and carry on from there.
export const FMT = {
  t20: { n: 'T20', ov: 20, cap: 4, w: .044, r: { four: .118, six: .05, two: .062, one: .39 } },
  od40: { n: '40 overs', ov: 40, cap: 8, w: .0285, r: { four: .082, six: .017, two: .055, one: .37 } },
  od: { n: '50 overs', ov: 50, cap: 10, w: .0265, r: { four: .082, six: .018, two: .055, one: .37 } },
  fc: { n: 'Long match', ov: 0, cap: 0, w: .0146, r: { four: .057, six: .004, two: .032, one: .2 } },
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DAY = 540
/** A and B are { k, n, xi: [{ id, n, r, b, w }] } in batting order. b and w are the ratings for this kind of cricket. */
export function start(f, A, B, { days = 4, toss, R, pitch = 0 }) {
  const m = { f, S: [A, B], inn: [], days, left: f === 'fc' ? days * DAY : 0, dl: DAY, pitch, done: false }
  m.first = toss ?? (R() < .5 ? 0 : 1); open(m, m.first); return m
}
const LIM = m => FMT[m.f].ov * 6
export const cur = m => m.inn[m.inn.length - 1]
export const tot = (m, t) => m.inn.reduce((a, i) => a + (i.t === t ? i.runs : 0), 0)
function open(m, t) {
  const n = m.S[t].xi.length, i = { t, runs: 0, wk: 0, balls: 0, bat: Array.from({ length: n }, () => [0, 0, 0]), bowl: m.S[1 - t].xi.map(() => [0, 0, 0]), s: 0, ns: 1, nx: 2, b: -1, last: -1 }
  i.bat[0][2] = i.bat[1][2] = 1; m.inn.push(i)
  if (m.f !== 'fc') { if (m.inn.length === 2) i.target = m.inn[0].runs + 1 } else if (m.inn.length === 4) i.target = tot(m, 1 - t) - tot(m, t) + 1
}
function bowler(m, i, R) {
  const X = m.S[1 - i.t].xi, F = FMT[m.f], c = []; let sum = 0
  for (let k = 0; k < X.length; k++) { if (k === i.last || X[k].w < 15) continue; const used = i.bowl[k][0] / 6; if (F.cap && used >= F.cap) continue; let v = Math.exp((X[k].w - 50) / (F.cap ? 11 : 13)); if (F.cap) v *= 1 + (F.cap - used) / F.cap; else v /= 1 + used * .035; c.push([k, v]); sum += v }
  if (!c.length) return X.findIndex((_, k) => k !== i.last)
  // in short cricket the best four or five must be able to finish their overs
  let r = R() * sum; for (const [k, v] of c) if ((r -= v) <= 0) return k; return c[0][0]
}
/** A side can be told to push or to hold back: S[t].go with the bat, S[t].at with the ball. */
function tempo(m, i, R) { return tempo0(m, i, R) * (m.S[i.t].go || 1) }
function tempo0(m, i, R) {
  const F = FMT[m.f], hand = 10 - i.wk; if (!F.ov) { if (!i.target) return m.inn.length === 3 && tot(m, i.t) - tot(m, 1 - i.t) > 220 ? 1.35 : 1; const need = i.target - i.runs, rr = need / Math.max(1, m.left); return m.left > 60 && rr < .75 ? clamp(.8 + rr * .6, .8, 1.25) : rr < 1.3 && hand > 3 ? clamp(rr * 1.9, .7, 1.9) : .55 }
  const n = LIM(m), left = n - i.balls, base = m.f === 't20' ? 1.32 : .87, late = left < n * .2 ? 1.28 : left < n * .4 ? 1.04 : i.balls < n * .3 ? 1 : .92, own = late * (hand > 5 ? 1.06 : hand > 3 ? .98 : .8)
  if (!i.target) return own; const need = (i.target - i.runs) / Math.max(1, left) / base; return clamp(need > 1 ? need * .75 + own * .25 : Math.max(need * .85 + .15, .7), .62, 1.9)
}
/** One ball. Returns { r, w }. */
export function ball(m, R) {
  const i = cur(m), F = FMT[m.f]; if (i.balls % 6 === 0) { i.last = i.b; i.b = bowler(m, i, R); i.x = tempo(m, i, R) }
  const st = m.S[i.t].xi[i.s], bw = m.S[1 - i.t].xi[i.b], B = i.bat[i.s], W = i.bowl[i.b], x = i.x, d = clamp(bw.w - st.b, -55, 65), set = B[1] < 8 ? 1.4 : B[1] < 25 ? 1.1 : B[1] > 110 && F.ov ? 1.15 : .92
  const late = !F.ov && m.inn.length > 2 ? 1.2 : 1, at = m.S[1 - i.t].at || 1, soft = Math.exp(-d * .009) * at ** 1.1, pw = clamp(F.w * at * Math.exp(d * .021) * set * late * (1 + m.pitch * .12) * x ** 1.35, .002, .4), u = R(); let r = 0, w = false
  if (u < pw) w = true; else { let v = (u - pw) / (1 - pw); const p4 = F.r.four * soft * x ** 1.25 * (1 - m.pitch * .06), p6 = F.r.six * Math.exp(-d * .016) * x ** 1.9, p2 = F.r.two * soft, p1 = Math.min(.5, F.r.one * Math.exp(-d * .004) * x ** .5); if (v < p6) r = 6; else if ((v -= p6) < p4) r = 4; else if ((v -= p4) < p2) r = 2; else if ((v -= p2) < p1) r = 1; else if (v - p1 < .006) r = 3 }
  put(m, r, w, R); return { r, w }
}
/** Bowled, leg before, caught or stumped, and by whom. Good hands get to more of them. */
function how(m, i, B, R) {
  const X = m.S[1 - i.t].xi, k = X.findIndex(p => p.r === 'wicket-keeper'), z = R(), spin = X[B[3]]?.r === 'spin-bowler'; if (z < .19) { B[4] = 0; return } if (z < .33) { B[4] = 1; return }
  if (k >= 0 && k !== B[3] && z < (spin ? .4 : .5)) { B[4] = spin ? 3 : 2; B[5] = k; return } let s = 0; const W = X.map(p => (s += p.fd ? .5 + p.fd / 55 : 1)); const v = R() * s; B[4] = 2; B[5] = W.findIndex(w => v <= w)
}
/** Write one ball into the book. */
function put(m, r, w, R) {
  const i = cur(m), B = i.bat[i.s], W = i.bowl[i.b]; i.balls++; B[1]++; W[0]++; i.runs += r; B[0] += r; W[1] += r; if (r === 4) i.f4 = (i.f4 || 0) + 1; if (r === 6) i.f6 = (i.f6 || 0) + 1
  if (m.f === 'fc') { m.left--; m.dl--; if (m.dl <= 0) m.dl = DAY }
  if (w) { B[2] = 2; B[3] = i.b; how(m, i, B, R); W[2]++; i.wk++; if (i.wk < 10) { i.s = i.nx++; i.bat[i.s][2] = 1 } }
  else if (r % 2) [i.s, i.ns] = [i.ns, i.s]
  if (i.balls % 6 === 0 && i.wk < 10) [i.s, i.ns] = [i.ns, i.s]
  over(m)
}
export const dayOf = m => m.days - Math.floor((m.left - 1) / DAY)
function over(m) {
  const i = cur(m); if (i.target && i.runs >= i.target) { i.end = 1; return finish(m) }
  if (m.f !== 'fc') { if (i.wk >= 10 || i.balls >= LIM(m)) { i.end = 1; return m.inn.length === 2 ? finish(m) : open(m, 1 - i.t) } return }
  if (m.left <= 0) { i.end = 1; return finish(m) }
  const all = i.wk >= 10, n = m.inn.length, lead = tot(m, i.t) - tot(m, 1 - i.t), dec = !all && i.balls % 6 === 0 && (n === 1 ? (i.balls > 1000 && i.runs > 520) || i.runs > 620 : n === 2 ? lead > 260 : n === 3 ? lead > 180 && lead > (m.left - 60) * .78 && m.left > 150 : false)
  if (!all && !dec) return; i.end = 1; i.dec = dec; m.left = Math.max(0, m.left - 12); if (m.left <= 0 || n === 4) return finish(m)
  if (n === 3 && lead < 0) return finish(m)
  // following on: 150 behind in a four day match
  if (n === 2 && lead <= -150 && m.left > 500 && i.balls < 900) { m.fo = true; return open(m, i.t) }
  open(m, n === 2 ? 1 - i.t : 1 - i.t)
}
function finish(m) {
  m.done = true; const i = cur(m), a = tot(m, 0), b = tot(m, 1), n = m.inn.length
  if (m.f === 'fc') { const f = m.inn[1] ? (m.inn[0].runs > m.inn[1].runs ? m.inn[0].t : m.inn[1].runs > m.inn[0].runs ? m.inn[1].t : -1) : -1; m.lead = m.inn[1]?.end && !(n === 2 && i.wk < 10 && !i.dec && m.left <= 0 && i.runs <= m.inn[0].runs) ? f : -1
    if (i.target && i.runs >= i.target) Object.assign(m, { win: i.t, by: `${10 - i.wk} wicket${i.wk === 9 ? '' : 's'}` })
    else if (n === 4 && i.wk >= 10) a === b ? m.win = -1 : Object.assign(m, { win: 1 - i.t, by: `${Math.abs(a - b)} run${Math.abs(a - b) > 1 ? 's' : ''}` })
    else if (n === 3 && i.wk >= 10 && tot(m, i.t) < tot(m, 1 - i.t)) Object.assign(m, { win: 1 - i.t, by: `an innings and ${tot(m, 1 - i.t) - tot(m, i.t)} runs`, inns: true })
    else m.win = -1; return }
  if (a === b) { m.win = m.tie = m.first; m.by = 'a super over' } else m.win = a > b ? 0 : 1
  if (a !== b) m.by = m.win === i.t ? `${10 - i.wk} wicket${i.wk === 9 ? '' : 's'}` : `${Math.abs(a - b)} run${Math.abs(a - b) > 1 ? 's' : ''}`
}
export function run(m, R, stop) { let g = 0; while (!m.done && g++ < 9000) { if (stop?.(m)) return m; ball(m, R) } return m }
/** Is this the ball where the match should be handed over to `id`? What it asks for, or null. */
export function moment(m, id, want) {
  const i = cur(m); if (m.done || !i) return null; const bt = m.S[i.t].xi, T = m.S.findIndex(s => s.xi.some(p => p.id === id)); if (T < 0) return null; const bat = i.t === T, me = m.S[T].xi.findIndex(p => p.id === id), in_ = bat && (i.s === me || i.ns === me)
  const ok = k => !want || want.includes(k)
  if (!bat && !i.balls && want?.includes('new') && m.S[T].xi[me].w >= 25) return { kind: 'hunt', need: 1, balls: 12, down: 0, new: 1 }
  if (in_ && !i.balls && want?.includes('new')) return { kind: 'survive', need: 0, balls: m.f === 'fc' ? 12 : 6, down: 0, new: 1 }
  if (m.f !== 'fc') { if (!i.target) return null; const left = LIM(m) - i.balls, need = i.target - i.runs, rate = need / left
    if (in_ && left <= 12 && left >= 6 && rate >= .95 && rate <= 2.3 && i.wk < 9 && ok('chase')) return { kind: 'chase', need, balls: left, down: i.wk }
    if (!bat && i.balls % 6 === 0 && left <= 12 && left >= 6 && rate >= .9 && rate <= 2 && need >= 6 && i.wk < 9 && ok('defend')) { const w = i.bowl[me], c = FMT[m.f].cap * 6; if (m.S[T].xi[me].w >= 25 && w[0] < c && i.b !== me) return { kind: 'defend', need, balls: left, down: i.wk } }
    return null }
  if (in_ && i.wk >= 4 && m.dl <= 9 && m.dl >= 6 && ok('survive')) return { kind: 'survive', need: 0, balls: m.dl, down: i.wk, close: 1, last: m.left <= 9 }
  if (!bat && i.balls % 6 === 0 && m.S[T].xi[me].w >= 40 && m.dl === 12 && i.wk >= 3 && i.wk <= 8 && ok('hunt')) return { kind: 'hunt', need: Math.min(2, 10 - i.wk), balls: 12, down: i.wk, close: 1, last: m.left <= 12 }
  return null
}
/** Write what the player did in a moment into the match. o = { runs, wkts, balls, hero }. */
export function apply(m, id, M, o, R) {
  const i = cur(m), T = i.t, X = m.S[T].xi, me = X.findIndex(p => p.id === id), runs = Math.max(0, o.runs | 0), wk = Math.min(o.wkts | 0, 10 - i.wk), balls = clamp(o.balls | 0, 1, M.balls)
  if (i.b < 0) { const Y = m.S[1 - T].xi; i.b = Y.reduce((a, p, k) => p.w > Y[a].w ? k : a, 0); i.x = 1 }
  if (me >= 0) { // batting: your own runs and balls are exactly what you played, the rest goes to your partners
    const B = i.bat[me], hr = Math.min(runs, o.hero?.runs || 0), hb = Math.min(balls, o.hero?.balls || 0); B[0] += hr; B[1] += hb; let rest = runs - hr, rb = balls - hb, k = i.s === me ? i.ns : i.s; if (o.hero?.out && wk) { B[2] = 2; B[3] = i.b < 0 ? 0 : i.b; how(m, i, B, R) }
    let others = wk - (o.hero?.out && wk ? 1 : 0); while (others-- > 0) { i.bat[k][0] += Math.min(rest, 1); rest -= Math.min(rest, 1); if (rb > 0) { i.bat[k][1]++; rb-- } i.bat[k][2] = 2; i.bat[k][3] = i.b < 0 ? 0 : i.b; how(m, i, i.bat[k], R); if (i.nx < X.length) { k = i.nx++; i.bat[k][2] = 1 } }
    i.bat[k][0] += rest; i.bat[k][1] += rb; if (o.hero?.out && wk && i.nx < X.length) i.bat[i.nx++][2] = 1
    const on = i.bat.map((b, n) => b[2] === 1 ? n : -1).filter(n => n >= 0); i.s = on[0] ?? 0; i.ns = on[1] ?? on[0] ?? 0; const w = i.bowl[i.b < 0 ? 0 : i.b]; w[0] += balls; w[1] += runs; w[2] += wk
  } else { // bowling: your over is yours, the other over goes to a team-mate
    const Y = m.S[1 - T].xi, u = Y.findIndex(p => p.id === id), hb = Math.min(balls, o.hero?.bowled || 0), hr = Math.min(runs, o.hero?.conceded || 0), hw = Math.min(wk, o.hero?.wkts || 0); add(i.bowl[u], hb, hr, hw); let q = Y.findIndex((p, k) => k !== u && k !== i.b && p.w > 30 && (!FMT[m.f].cap || i.bowl[k][0] < FMT[m.f].cap * 6)); if (q < 0) q = u; add(i.bowl[q], balls - hb, runs - hr, wk - hw)
    let r = runs, b = balls; for (let n = 0; n < wk; n++) { const k = i.s; i.bat[k][1]++; b--; i.bat[k][2] = 2; i.bat[k][3] = n < hw ? u : q; how(m, i, i.bat[k], R); if (i.nx < X.length) { i.s = i.nx++; i.bat[i.s][2] = 1 } } i.bat[i.s][0] += r; i.bat[i.s][1] += Math.max(0, b); i.b = q
  }
  i.runs += runs; i.wk += wk; i.balls += balls; if (i.balls % 6) i.balls += m.f === 'fc' ? 0 : 0; if (m.f === 'fc') { m.left -= balls; m.dl -= balls; if (M.close) { m.left -= m.dl % DAY; m.dl = DAY; i.balls += (6 - i.balls % 6) % 6 } if (m.dl <= 0) m.dl = DAY }
  else if (!M.new && i.balls % 6 && i.runs < i.target && i.wk < 10) i.balls = LIM(m); if (R() < .5 && i.wk < 10) [i.s, i.ns] = [i.ns, i.s]
  over(m); return m
}
const add = (w, b, r, k) => { w[0] += b; w[1] += r; w[2] += k }
/** Everybody's figures: { id: { I: innings batted, r, b, o: times out, no, w, c: runs given, d: balls bowled, hs } } */
export function lines(m) {
  const L = {}, g = id => L[id] ||= { r: 0, b: 0, o: 0, I: 0, w: 0, c: 0, d: 0, ct: 0, inn: [] }
  for (const i of m.inn) { m.S[i.t].xi.forEach((p, k) => { const b = i.bat[k]; if (b[2]) { const q = g(p.id); q.r += b[0]; q.b += b[1]; q.I++; if (b[2] === 2) q.o++; q.inn.push([b[0], b[2] === 2 ? 0 : 1, b[1]]); if (b[2] === 2 && b[4] > 1 && m.S[1 - i.t].xi[b[5]]) g(m.S[1 - i.t].xi[b[5]].id).ct++ } }); m.S[1 - i.t].xi.forEach((p, k) => { const w = i.bowl[k]; if (w[0]) { const q = g(p.id); q.w += w[2]; q.c += w[1]; q.d += w[0]; (q.bw ||= []).push([w[2], w[1], w[0]]) } }) }
  return L
}
export const ovs = b => `${Math.floor(b / 6)}${b % 6 ? '.' + b % 6 : ''}`
export const score = i => `${i.runs}${i.wk >= 10 ? '' : `/${i.wk}`}${i.dec ? ' dec' : ''}`
