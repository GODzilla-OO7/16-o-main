// Flick in the air: follows a fingertip through the webcam. Everything runs in the browser; no frame is stored or sent.
export const canAir = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof matchMedia !== 'undefined' && !matchMedia('(pointer: coarse)').matches
const TIPS = [8, 12], ramp = v => v < 9 ? .80 + .20 * Math.max(0, (v - 4) / 5) : 1 + .14 * Math.min(1, (v - 9) / 10)
let model = null
function loadModel() {
  return model ||= (async () => {
    if (!window.Hands) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = '/hands/hands.js'; s.onload = ok; s.onerror = no; document.head.append(s) })
    const h = new window.Hands({ locateFile: f => `/hands/${f}` }); h.setOptions({ maxNumHands: 1, modelComplexity: 0, minDetectionConfidence: .5, minTrackingConfidence: .35 }); await h.initialize(); return h
  })().catch(e => { model = null; throw e })
}
/** Turns timed fingertip positions into a flick. Kept apart from the camera so it can be tested on its own. Units: hand lengths. */
export class FlickReader {
  constructor(fire) { this.fire = fire; this.S = []; this.cool = 0 }
  land() { const g = this.go; this.go = null; this.S.length = 0; this.cool = g.last + 380; this.fire(Math.atan2(g.x, g.y) * 180 / Math.PI, ramp(g.v), g.t) }
  /** x to the player's right, y up, t in ms. */
  add(t, x, y) {
    const S = this.S; this.miss = 0; if (t < this.cool) return; if (S.length && t - S[S.length - 1].t > 180) S.length = 0
    const p = S[S.length - 1]; S.push({ t, x, y, v: p ? Math.hypot(x - p.x, y - p.y) / Math.max(8, t - p.t) * 1000 : 0 }); while (t - S[0].t > 190) S.shift()
    let i = S.length - 1; while (i > 0 && S[i].v > 2.2) i--   // where this movement began
    const a = S[i], dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy), v = d / Math.max(16, t - a.t) * 1000
    if (this.go) { const g = this.go; if (d > Math.hypot(g.x, g.y)) Object.assign(g, { x: dx, y: dy, v: Math.max(g.v, v), last: t }); return this.land() }
    if (d > .42 && v > 4) { this.go = { t: a.t, x: dx, y: dy, v, last: t }; if (d > .9) this.land() }
  }
  /** The hand blurred out of view: trust the way it was already moving. */
  lost(t) { if (this.go) return this.land(); const S = this.S, b = S[S.length - 1]; if (!b || t - b.t > 130) return; let i = S.length - 1; while (i > 0 && S[i].v > 2.2) i--; const a = S[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d > .3 && b.v > 4) { this.go = { t: a.t, x: dx, y: dy, v: b.v, last: t }; this.land() } }
}
export class Air {
  /** watch(): true while a hand is worth looking for. */
  constructor({ onFlick, onState, watch }) { Object.assign(this, { onFlick, onState, watch, state: 'off', seen: 0, lag: 45 }); this.R = new FlickReader((a, p, t) => this.onFlick(a, p, t)) }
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
    const go = async (now, m) => { if (this.dead || !this.video) return; const t = m?.captureTime || (m?.expectedDisplayTime || performance.now()) - this.lag; if (this.watch() && v.readyState > 1) { this.at = t; try { await this.h.send({ image: v }) } catch { this.stop(); return this.set('failed') } } else if (this.R.S.length) this.R.S.length = 0; if (!this.dead) next() }
    const next = () => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(go) : setTimeout(go, 16); next()
  }
  read(r) {
    if (this.state !== 'on') return; const L = r.multiHandLandmarks?.[0], t = this.at; if (!L) { this.R.lost(t); this.tip = null; return }
    const w = this.video.videoWidth, h = this.video.videoHeight, D = (a, b) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h), size = Math.max(D(L[0], L[9]), D(L[5], L[17]) * 1.25, D(L[0], L[5]) * .95); if (size < 14) return
    this.size = this.size ? this.size + (size - this.size) * .3 : size; const x = TIPS.reduce((s, i) => s + L[i].x, 0) / 2, y = TIPS.reduce((s, i) => s + L[i].y, 0) / 2; this.tip = [1 - x, y]; this.seen = performance.now()
    this.R.add(t, -x * w / this.size, -y * h / this.size) // the camera sees a mirror image of you
  }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.video = null }
  dispose() { this.dead = true; this.stop() }
}
