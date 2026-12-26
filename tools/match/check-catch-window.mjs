// Every catch: the fielder must not start moving before the ball is hit, and the catch pose must
// never be asked to start before contact. Hands still meet the ball at arrival.
import { catchWindow } from '../../src/match3d/sim.js'
let n = 0, bad = []
for (const mark of [.55, .6, .62, .7]) {
  for (let tc = 0; tc <= 2; tc += .25) {
    for (let arrive = .2; arrive <= 3.001; arrive += .1) {
      const tg = tc + arrive, w = catchWindow(tc, tg, mark)
      n++
      if (w.tr < tc - 1e-9) bad.push({ mark, tc, arrive, why: 'run starts before contact', tr: w.tr })
      if (w.ta < tc - 1e-9) bad.push({ mark, tc, arrive, why: 'catch starts before contact', ta: w.ta })
      if (w.mark < 0) bad.push({ mark, tc, arrive, why: 'negative mark', m: w.mark })
      if (Math.abs(w.ta + w.mark - tg) > 1e-9) bad.push({ mark, tc, arrive, why: 'hands miss the ball', ta: w.ta, m: w.mark, tg })
    }
  }
}
console.log(`${n} catch windows checked, ${bad.length} wrong`)
if (bad.length) { console.log(JSON.stringify(bad.slice(0, 5), null, 1)); process.exit(1) }
// The old arithmetic, for the record: a catch 0.5s after contact started the run 0.15s before the hit.
const old = (tc, tg, mark) => Math.min(tc + .28, tg - mark - .05)
console.log('old run start for a 0.5s catch:', old(1, 1.5, .6) - 1, 's after contact (negative = before the ball was hit)')
console.log('new run start for a 0.5s catch:', catchWindow(1, 1.5, .6).tr - 1, 's after contact')
