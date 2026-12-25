// Flick in the air: follows a fingertip through the webcam. Everything runs in the browser; no frame is stored or sent.
import { Stroke } from './stroke.js'
export const canAir = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
const TIPS = [8, 12], GAP = .26   // a fast finger blurs out of sight for a frame or three; the next sight of it carries the whole jump
const mid = (a, b, c) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c))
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
    const dt = (t - (this.t || 0)) / 1000; this.t = t; if (dt <= .004 || dt > GAP) return this.S.reset()
    let x = 0, y = 0, n = 0; for (const [a, b] of moves) { const w = a * a + b * b + .0004; x += a * w; y += b * w; n += w } this.S.add(t, x / n / dt, y / n / dt, dt); this.S.idle(t)
  }
  lost(t) { if (t - (this.t || 0) < GAP * 1000) this.S.lost(t); else this.S.reset() }
  clear() { this.S.reset(); this.t = 0 }
}
export class Air {
  /** watch(): true while a hand is worth looking for. */
  constructor({ onFlick, onState, watch }) { Object.assign(this, { onFlick, onState, watch, state: 'off', seen: 0, lag: 45, fps: 0, light: 255, since: 0 }); this.R = new FlickReader((a, r, t) => this.onFlick(a, r, t)) }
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
    const go = async (now, m) => { if (this.dead || !this.video) return; const t = m?.captureTime || (m?.expectedDisplayTime || performance.now()) - this.lag; if (this.watch() && v.readyState > 1) { this.at = t; const n0 = performance.now(); if (this.f0 && n0 - this.f0 < 500) this.fps += (1000 / Math.max(1, n0 - this.f0) - this.fps) * .1; this.f0 = n0; this.meter(v, n0); try { await this.h.send({ image: v }) } catch { this.stop(); return this.set('failed') } } else { this.R.clear(); this.pts = null; this.f0 = 0 } if (!this.dead) next() }
    const next = () => v.requestVideoFrameCallback ? v.requestVideoFrameCallback(go) : setTimeout(go, 16); next()
  }
  read(r) {
    if (this.state !== 'on') return; const L = r.multiHandLandmarks?.[0], t = this.at; this.log?.(t, L ? TIPS.concat(0, 5, 9, 17).flatMap(i => [+L[i].x.toFixed(4), +L[i].y.toFixed(4)]) : null, [Math.round(this.fps), Math.round(this.light)]); if (!L) { this.R.lost(t); this.tip = null; return }
    if (t - (this.t1 || 0) > 400) { this.since = t; this.pts = this.raw = null } this.t1 = t
    const w = this.video.videoWidth, h = this.video.videoHeight, D = (a, b) => Math.hypot((a.x - b.x) * w, (a.y - b.y) * h), size = Math.max(D(L[0], L[9]), D(L[5], L[17]) * 1.25, D(L[0], L[5]) * .95); if (size < 14) return
    // Only movement is measured, in hand lengths. The hand looks shorter while it turns, so its size is held steady during a flick.
    const now3 = this.raw ||= []; now3.push([t, ...TIPS.flatMap(i => [L[i].x * w, L[i].y * h])]); if (now3.length > 3) now3.shift()
    // One picture where a hidden fingertip jumps away and back is a mistake of the tracker, not a flick: take the middle of three.
    const [m, ta] = now3.length === 3 && t - now3[0][0] < 90 ? [[1, 2, 3, 4].map(k => mid(now3[0][k], now3[1][k], now3[2][k])), now3[1][0]] : [now3[now3.length - 1].slice(1), t], pts = [[m[0], m[1]], [m[2], m[3]]], p = this.pts, fast = p && Math.max(...pts.map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1]))) > size * .12; this.pts = pts
    this.size = !this.size ? size : this.size + (size - this.size) * (fast ? .02 : .25); this.tip = [1 - (pts[0][0] + pts[1][0]) / 2 / w, (pts[0][1] + pts[1][1]) / 2 / h]; this.point = [1 - L[8].x, L[8].y]; this.seen = performance.now()
    if (ta <= this.R.t) return
    if (p && t - this.since > 130 && ta - this.R.t < GAP * 1000) {
      const [a, b] = pts.map((q, i) => [-(q[0] - p[i][0]) / this.size, -(q[1] - p[i][1]) / this.size]), va = Math.hypot(...a), vb = Math.hypot(...b)   // the camera sees a mirror image of you
      this.R.add(ta, va > vb * .35 && a[0] * b[0] + a[1] * b[1] > 0 ? [a, b] : [a])   // the pointing finger leads; the next one only counts when it goes along
    } else this.R.t = ta
  }
  /** How bright the picture is, twice a second: 0 black, 255 white. */
  meter(v, n) {
    if (n - (this.m0 || 0) < 500) return; this.m0 = n
    try { const c = this.mc ||= Object.assign(document.createElement('canvas'), { width: 16, height: 12 }).getContext('2d', { willReadFrequently: true }); c.drawImage(v, 0, 0, 16, 12); const D = c.getImageData(0, 0, 16, 12).data; let s = 0; for (let i = 0; i < D.length; i += 4) s += D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11; this.light = s / 192 } catch { /* some browsers will not say */ }
  }
  /** Is the hand in sight right now? */
  sees(n = performance.now(), ms = 300) { return this.state === 'on' && !!this.seen && n - this.seen < ms }
  /** What is wrong, in the player's words, or '' when all is well. */
  trouble() {
    const n = performance.now(), on = this.sees(n), T = this.tip, near = T && (T[0] < .07 || T[0] > .93 || T[1] < .07 || T[1] > .93)
    if (!on) return this.light < 42 ? 'Too dark to see your hand' : this.edge ? 'Your hand left the picture' : 'Hand lost. Show your palm'
    this.edge = !!near; if (near) return 'Move your hand to the middle'; if (this.size && this.video && this.size < this.video.videoWidth * .085) return 'Come a little closer'; if (this.fps && this.fps < 12) return 'The camera is slow here. Swiping is safer'; return this.light < 42 ? 'More light would help' : ''
  }
  stop() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.video = null }
  dispose() { this.dead = true; this.stop() }
}
