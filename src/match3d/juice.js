// Full-screen celebration layer: confetti, light rays, shockwaves, coins that fly to the score. One 2D canvas.
const COL = ['#ffd23f', '#ff8a1f', '#ff2e55', '#2ec5ff', '#b8f23c', '#ffffff'], R = Math.random
export class Juice {
  constructor(c) { this.c = c; this.g = c.getContext('2d'); this.p = []; this.fx = []; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; this.size() }
  size() { this.d = Math.min(1.5, devicePixelRatio || 1); this.W = innerWidth; this.H = innerHeight; this.c.width = this.W * this.d; this.c.height = this.H * this.d }
  confetti(n = 90, x = this.W / 2, y = this.H * .42, pow = 1) { if (this.calm) n = Math.min(n, 14); for (let i = 0; i < n; i++) { const a = R() * 6.283, v = (240 + R() * 760) * pow; this.p.push({ k: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 260, r: R() * 6, vr: (R() - .5) * 18, s: 6 + R() * 11, c: COL[Math.floor(R() * 6)], l: 1.4 + R() * 1.3 }) } }
  rain(n = 120) { if (this.calm) return; for (let i = 0; i < n; i++) this.p.push({ k: 0, x: R() * this.W, y: -20 - R() * this.H * .7, vx: (R() - .5) * 90, vy: 130 + R() * 210, r: R() * 6, vr: (R() - .5) * 14, s: 6 + R() * 9, c: COL[Math.floor(R() * 6)], l: 3.6 }) }
  coins(n, to, onHit, x = this.W / 2, y = this.H * .5) { n = Math.min(n, this.calm ? 6 : 26); for (let i = 0; i < n; i++) { const a = R() * 6.283, v = 120 + R() * 330; this.p.push({ k: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, r: R() * 6, s: 11 + R() * 5, l: 9, t: 0, dl: .34 + i * .026, to, onHit }) } }
  rays(c = '#ffd23f', l = 1.1) { if (!this.calm) this.fx.push({ k: 'r', c, l, m: l, a: R() * 6 }) }
  ring(c = '#ffffff', x = this.W / 2, y = this.H * .42) { this.fx.push({ k: 'o', c, l: .55, m: .55, x, y }) }
  flash(c = '#ffffff', a = .7) { this.fx.push({ k: 'f', c, l: .32, m: .32, a: this.calm ? a * .3 : a }) }
  streaks(c = '#ffffff') { if (this.calm) return; for (let i = 0; i < 34; i++) { const a = R() * 6.283; this.p.push({ k: 2, a, d: 120 + R() * 160, v: 900 + R() * 1200, s: 2 + R() * 4, c, l: .5, x: 0, y: 0 }) } }
  frame(dt) {
    const g = this.g, { W, H } = this; if (!this.p.length && !this.fx.length) { if (this.dirty) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); this.dirty = false } return }
    this.dirty = true; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, W, H)
    this.fx = this.fx.filter(f => (f.l -= dt) > 0); for (const f of this.fx) {
      const k = f.l / f.m; if (f.k === 'f') { g.globalAlpha = k * f.a; g.fillStyle = f.c; g.fillRect(0, 0, W, H) }
      if (f.k === 'o') { const r = (1 - k * k) * Math.max(W, H) * .62; g.globalAlpha = k; g.lineWidth = 34 * k + 1; g.strokeStyle = f.c; g.beginPath(); g.arc(f.x, f.y, r, 0, 7); g.stroke() }
      if (f.k === 'r') { g.save(); g.translate(W / 2, H * .42); g.rotate(f.a + (1 - k) * .7); const L = Math.hypot(W, H), q = g.createRadialGradient(0, 0, 20, 0, 0, L * .62); q.addColorStop(0, f.c); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.globalAlpha = Math.min(1, k * 2.2) * .5; for (let i = 0; i < 14; i++) { g.rotate(6.283 / 14); g.beginPath(); g.moveTo(0, 0); g.lineTo(L, -L * .10); g.lineTo(L, L * .10); g.fill() } g.restore() }
    }
    this.p = this.p.filter(p => (p.l -= dt) > 0); for (const p of this.p) {
      if (p.k === 2) { p.d += p.v * dt; const c = Math.cos(p.a), s = Math.sin(p.a); g.globalAlpha = p.l * 1.6; g.strokeStyle = p.c; g.lineWidth = p.s; g.beginPath(); g.moveTo(W / 2 + c * p.d, H * .42 + s * p.d); g.lineTo(W / 2 + c * (p.d + 90), H * .42 + s * (p.d + 90)); g.stroke(); continue }
      if (p.k === 0) { p.vx *= 1 - 1.7 * dt; p.vy = p.vy * (1 - 1.7 * dt) + 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; g.globalAlpha = Math.min(1, p.l * 2.4); g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 1.7)); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s * .32, p.s, p.s * .64); g.restore(); continue }
      p.t += dt; if (p.t < p.dl) { p.vx *= 1 - 3 * dt; p.vy = p.vy * (1 - 3 * dt) + 300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.ox = p.x; p.oy = p.y } else { const k = Math.min(1, (p.t - p.dl) / .42), e = k * k * k; p.x = p.ox + (p.to[0] - p.ox) * e; p.y = p.oy + (p.to[1] - p.oy) * e - Math.sin(k * 3.14) * 40; if (k >= 1) { p.l = 0; p.onHit?.() } }
      p.r += dt * 11; g.globalAlpha = 1; g.save(); g.translate(p.x, p.y); g.scale(Math.max(.18, Math.abs(Math.cos(p.r))), 1); g.fillStyle = '#c97a00'; g.beginPath(); g.arc(0, 1.6, p.s, 0, 7); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, 0, p.s, 0, 7); g.fill(); g.fillStyle = '#fff3b8'; g.beginPath(); g.arc(-p.s * .22, -p.s * .25, p.s * .36, 0, 7); g.fill(); g.restore()
    } g.globalAlpha = 1
  }
}
export const buzz = p => { try { navigator.vibrate?.(p) } catch { /* unsupported */ } }
