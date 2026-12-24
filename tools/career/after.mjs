// A player retires and becomes a manager in the same world: node tools/career/after.mjs [n]
import * as H from '../../src/pro/hero.js'
import * as M from '../../src/pro/manager.js'
import * as A from '../../src/pro/ahead.js'
import { simMatch } from '../../src/pro/match.js'
const N = +process.argv[2] || 2; let mate = 0
for (let n = 0; n < N; n++) {
  const look = { name: 'Kabir Rao', age: 18, sex: n % 2 ? 'w' : 'm', role: ['opener', 'pace-bowler', 'wicket-keeper'][n % 3], nation: 'India' }; const s = H.newHero(look, 'grind', 500 + n); let g = 0
  while (s.phase !== 'end' && g++ < 6000) {
    if (s.ev) { H.answer(s, 0); continue }
    if (s.phase === 'window') { if (s.offers.length && (H.me(s).c < 0)) { H.sign(s, s.offers[0].id); if (s.lastResort) { H.closeWindow(s); A.opened(s, s.week) } } A.day(s); continue }
    if (s.phase === 'review') { if (s.year >= 6) { H.retire(s); break } H.nextYear(s); continue }
    if (s.step === 'plan') { A.choose(s, s.opts[0]); continue }
    A.finish(s, simMatch(s, { nat: s.phase === 'nations' }))
  }
  const score = H.legacy(s).score; M.fromPlayer(s, score); const y0 = s.year; g = 0
  while (s.year < y0 + 6 && g++ < 6000) {
    if (s.ev) { if (s.ev.id === 'old_mate') mate++; M.answer(s, 0); continue }
    if (s.phase === 'jobs') { s.m.jobs.length ? M.take(s, 0) : M.wait(s); continue }
    if (s.phase === 'window') { M.nextDay(s); continue }
    if (s.phase === 'review') { M.nextYear(s); continue }
    if (s.step === 'plan') { M.choose(s, s.opts[0]); continue }
    M.auto(s); M.finish(s, M.sim(s))
  }
  const J = JSON.stringify(s); if (/NaN|undefined/.test(J)) throw Error('bad text'); console.log(n, 'player to manager ok, year', s.year, 'phase', s.phase, 'steps', g, 'score', Math.round(score), 'clubs', s.m.hist.length, 'KB', J.length >> 10)
}
console.log('old team-mate events', mate)
