// Flick in the air: follows a fingertip through the webcam. Everything runs in the browser; no frame is stored or sent.
import { Stroke } from './stroke.js'
export const canAir = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
const TIPS = [8, 12]
let model = null
function loadModel() {
  return model ||= (async () => {
    if (!window.Hands) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/hands/hands.js'; s.onload = ok; s.onerror = no; document.head.append(s) })
    const h = new window.Hands({ locateFile: f => `/hands/${f}` }); h.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: .5, minTrackingConfidence: .35 }); await h.initialize(); return h
  })().catch(e => { model = null; throw e })
}
/** Turns frames of finger movement into a flick. Kept apart from the camera so it can be tested on its own. Units: hand lengths. */
export class FlickReader {
  constructor(fire) { this.S = new Stroke(fire, { on: 2.4, need: 4, typ: 9, dist: .4, hold: 75, longest: 320, few: true }) }
  /** How each fingertip moved since the last frame: [[right, up], ...]. The finger that flicks counts most. */
  add(t, moves) {
    const dt = (t - (this.t || 0)) / 1000; this.t = t; if (dt <= .004 || dt > .18) return this.S.reset()
    let x = 0, y = 0, n = 0; for (const [a, b] of moves) { const w = a * a + b * b + .0004; x += a * w; y += b * w; n += w } this.S.add(t, x / n / dt, y / n / dt, dt); this.S.idle(t)
  }
  lost(t) { if (t - (this.t || 0) < 180) this.S.lost(t); else this.S.reset() }
  clear() { this.S.reset(); this.t = 0 }
}
export class Air {
  /** watch(): true while a hand is worth looking for. */
  constructor({ onFlick, onState, watch }) { Object.assign(this, { onFlick, onState, watch, state: 'off', seen: 0, lag: 45 }); this.R = new FlickReader((a, r, t) => this.onFlick(a, r, t)) }
  set(s) { if (this.state !== s) { this.state = s; this.onState?.(s) } }
  async start() {
    this.set('loading')
    try {
      const [st, h] = await Promise.all([navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 60 } } }), loadModel()])
      if (this.dead) return st.getTracks().forEach(t => t.stop())
      this.stream = st; const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = st; await v.play(); h.onResults(r => this.read(r)); this.h = h; await h.send({ image: v }); if (this.dead) return this.stop(); this.set('on'); this.loop()
    } catch (e) { this.stop(); this.set(e?.name === 'NotAllowedError' ? 'denied' : e?.name === 'NotFoundError' ? 'none' : 'failed') }
  }
  loop() {
    const v = this.video; if (!v || this.dead) return
    const go = async (now, m) => { if (this.dead || !this.video) return; const t = m?.captureTime || (m?.expectedDisplayTime || performance.now()) - this.lag; if (this.watch() && v.readyState > 1) { this.at = t; try { await this.h.send({ image: v }) } catch { this.stop(); return this.set('failed') } } else { this.R.clear(); this.pts = null } if (!this.dead) next() }
    const next = () => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(go) : setTimeout(go, 16); next()
  }
  read(r) {
    if (this.state !== 'on') return; const L = r.multiHandLandmarks?.[0], t = this.at; if (!L || r.multiHandedness?.[0]?.score < .6) { this.R.lost(t); this.tip = null; return }   // a short blur is bridged: the next sight of the hand carries the whole jump
    const w = this.video.videoWidth, h = this.video.videoHeight, D = (a, b) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h), size = Math.max(D(L[0], L[9]), D(L[5], L[17]) * 1.25, D(L[0], L[5]) * .95); if (size < 14) return
    // Only movement is measured, in hand lengths. The hand looks shorter while it turns, so its size is held steady during a flick.
    const pts = TIPS.map(i => [L[i].x * w, L[i].y * h]), p = this.pts, fast = p && Math.max(...pts.map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]))) > size * .12; this.pts = pts
    this.size = !this.size ? size : this.size + (size - this.size) * (fast ? .02 : .25); this.tip = [1 - (pts[0][0] + pts[1][0]) / 2 / w, (pts[0][1] + pts[1][1]) / 2 / h]; this.point = [1 - L[8].x, L[8].y]; this.seen = performance.now()
    const th = Math.atan2(-(L[17].z - L[5].z) * w, -(L[17].x - L[5].x) * w), q = this.roll ||= []; q.push([t, th]); while (t - q[0][0] > 800) q.shift()
    if (p && t - this.R.t < 180) this.R.add(t, pts.map((q, i) => [-(q[0] - p[i][0]) / this.size, -(q[1] - p[i][1]) / this.size])); else this.R.t = t // the camera sees a mirror image of you
  }
  /** How far the wrist turned since just before t0, seen in the line of the knuckles: -1 left, 1 right. */
  twist(t0) { const q = (this.roll || []).filter(r => r[0] > t0 - 130); let s = 0; for (let i = 1; i < q.length; i++) { const d = ((q[i][1] - q[i - 1][1]) * 57.2958 + 540) % 360 - 180; if (Math.abs(d) < 75) s += d } return -s / 70 }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.video = null }
  dispose() { this.dead = true; this.stop() }
}
