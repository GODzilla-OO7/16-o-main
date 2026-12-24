// Plays real recordings back through the flick reader: node tests/replay.mjs <folder of 16-0-*-flicks.txt> [more|quiet]
// A recording comes from Practice > Save my recording. It holds movement numbers only.
import fs from 'node:fs'
import path from 'node:path'
const dir = process.argv[2], files = fs.readdirSync(dir).filter(f => /flicks.*\.txt$/.test(f)), wrap = a => ((a + 540) % 360 + 360) % 360 - 180
let NOW = 0; performance.now = () => NOW; const one = JSON.parse(fs.readFileSync(path.join(dir, files[0])))
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: one.device, platform: 'x', maxTouchPoints: 5 } }); Object.assign(globalThis, { matchMedia: () => ({ matches: true }), DeviceMotionEvent: class {}, addEventListener() {}, removeEventListener() {}, screen: { orientation: { angle: 0 } } })
const { Flick } = await import('../src/match3d/flick.js'), { Air } = await import('../src/match3d/air.js'); let bad = 0
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(path.join(dir, f))), out = [], R = j.rec.filter(r => r.ev), fire = (a, r, t) => out.push({ a, r, t, at: NOW })
  if (j.control === 'motion') { const F = new Flick({ onFlick: fire, armed: () => true, opt: () => ({ motion: true }) }); for (const r of j.rec) if (r[0] === 'm') { const [, t, x, y, z, a, b, c, al, be, ga] = r; NOW = t; F.shake({ timeStamp: t, accelerationIncludingGravity: { x, y, z }, acceleration: { x: a, y: b, z: c }, rotationRate: { alpha: al, beta: be, gamma: ga } }) } }
  else if (j.control === 'air') { const A = new Air({ onFlick: fire, watch: () => true }); A.state = 'on'; A.video = { videoWidth: 360, videoHeight: 480 }; for (const r of j.rec) if (r[0] === 'a') { NOW = A.at = r[1]; if (r[2] === null) { A.read({}); continue } const L = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })); [8, 12, 0, 5, 9, 17].forEach((i, k) => { L[i] = { x: r[2 + k * 2], y: r[3 + k * 2], z: 0 } }); A.read({ multiHandLandmarks: [L] }) } }
  else continue
  // The player was asked for flick n from the moment flick n-1 was read.
  console.log(`\n${f} (${j.control})`); let ok = 0
  R.forEach((q, i) => { const from = i ? R[i - 1].t - (R[i - 1].took || 0) + 60 : 0, to = i < 11 ? q.t + 60 : 1e9, H = out.filter(o => o.t >= from && o.t < to), h = H[0], good = h && Math.abs(wrap(h.a - q.want)) <= 45; if (good) ok++; console.log(`${good ? 'ok  ' : 'MISS'} asked ${String(q.want).padStart(4)}  now ${H.map(o => `${o.a.toFixed(0)} (speed ${o.r.toFixed(2)}, ${Math.round(o.at - o.t)} ms, at ${Math.round(o.t - q.t)})`).join('; ') || 'nothing'}   before ${q.raw}`) }); console.log(`${ok} of ${R.length}`); bad += R.length - ok
}
process.exitCode = bad ? 1 : 0
