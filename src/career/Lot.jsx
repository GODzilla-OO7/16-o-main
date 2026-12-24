// The dirt lot behind the bus depot: one street light, one parked bus, your father bowling.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { loadCast, clearCast, Actor } from '../match3d/cast.js'
import { lookFor } from '../match3d/looks.js'
const plain = (c1, c2, trousers) => ({ c1, c2, c3: c1, ink: c1, pattern: 'plain', sponsor: ' ', trousers })
export default function Lot({ shot, hero, onReady, onFail }) {
  const cv = useRef(null), S = useRef({}); S.current.shot = shot
  useEffect(() => {
    let live = true, raf, r; const s = S.current, made = [], junk = []
    try { r = new THREE.WebGLRenderer({ canvas: cv.current, antialias: true }) } catch { onFail?.(); return }
    r.setPixelRatio(Math.min(1.75, devicePixelRatio)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap
    const sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(40, 1, .1, 90); sc.background = new THREE.Color('#0a1030'); sc.fog = new THREE.Fog('#0a1030', 14, 46)
    const M = (color, x = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .95, ...x }); junk.push(m); return m }, box = (w, h, d, m, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d), q = new THREE.Mesh(g, m); junk.push(g); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; sc.add(q); return q }
    // Ground: worn dirt with scuffs and tyre marks
    const t = document.createElement('canvas'); t.width = t.height = 1024; const g = t.getContext('2d'); g.fillStyle = '#7a5637'; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = `rgba(${v < .5 ? '40,24,12' : '190,150,104'},${.05 + Math.random() * .16})`; g.beginPath(); g.ellipse(Math.random() * 1024, Math.random() * 1024, 1 + Math.random() * 7, 1 + Math.random() * 3, Math.random() * 3, 0, 7); g.fill() } g.strokeStyle = 'rgba(40,24,14,.4)'; g.lineWidth = 9; for (const x of [150, 200, 760, 812]) { g.setLineDash([12, 7]); g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 70, 500, x - 40, 1024); g.stroke() }
    const tx = new THREE.CanvasTexture(t); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(3, 3); junk.push(tx); const gg = new THREE.PlaneGeometry(60, 60), gr = new THREE.Mesh(gg, M('#ffffff', { map: tx })); junk.push(gg); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; sc.add(gr)
    // Depot wall with chalk stumps, windows, and the bus with its lights on
    const wall = M('#57474a'); box(40, 5, .4, wall, 0, 2.5, -9); for (let i = 0; i < 9; i++) box(1.3, 1.1, .1, M(i % 3 === 1 ? '#ffc76a' : '#1a1f38', i % 3 === 1 ? { emissive: '#ffb347', emissiveIntensity: 1.5 } : {}), -16 + i * 4, 3.4, -8.78)
    const crate = M('#8a5a2c'); box(.55, .75, .3, crate, 0, .375, 4.4); const bus = M('#b3332b', { roughness: .45 }), glass = M('#ffdf9a', { emissive: '#ffc75a', emissiveIntensity: .9 }); box(8.4, 2.5, 2.4, bus, -7.2, 1.75, -5.6); box(7.7, .85, 2.44, glass, -7.2, 2.25, -5.58); box(8.42, .22, 2.46, M('#f1e6cf'), -7.2, 1.5, -5.58)
    for (const x of [-10, -4.5]) { const wg = new THREE.CylinderGeometry(.48, .48, .3, 24), w = new THREE.Mesh(wg, M('#111')); junk.push(wg); w.rotation.x = Math.PI / 2; w.position.set(x, .48, -4.35); sc.add(w) }
    box(.14, 6, .14, M('#333846'), 3.4, 3, -2.2); box(1.3, .1, .22, M('#333846'), 2.8, 6, -2.2); box(.6, .1, .26, M('#fff', { emissive: '#ffdca0', emissiveIntensity: 5 }), 2.3, 5.92, -2.2)
    const lamp = new THREE.SpotLight('#ffcf8a', 260, 22, .72, .55, 1.7); lamp.position.set(2.3, 5.9, -2.2); lamp.target.position.set(.3, 0, .4); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0006; sc.add(lamp, lamp.target); const cg = new THREE.ConeGeometry(4.3, 5.9, 40, 1, true), cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: '#ffcf8a', transparent: true, opacity: .055, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); junk.push(cg, cone.material); cone.position.set(2.0, 2.95, -1.7); sc.add(cone)
    sc.add(new THREE.HemisphereLight('#5a74c8', '#4a2e1c', 1.1)); const rim = new THREE.DirectionalLight('#7f9bff', 1.5); rim.position.set(-6, 5, -6); sc.add(rim); const front = new THREE.DirectionalLight('#ffd9a8', .75); front.position.set(3, 3, 8); sc.add(front); const bl = new THREE.PointLight('#ffbf5a', 18, 9); bl.position.set(-6, 2, -3.6); const df = new THREE.PointLight('#ffcf90', 9, 6); df.position.set(-.9, 2.3, -2.9); sc.add(bl, df)
    const bg = new THREE.SphereGeometry(.036, 16, 12), ball = new THREE.Mesh(bg, M('#c9e04a', { emissive: '#5a6a10', emissiveIntensity: .7 })); junk.push(bg); ball.castShadow = true; sc.add(ball)
    const size = () => { r.setSize(innerWidth, innerHeight, false); c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix() }; size(); addEventListener('resize', size)
    loadCast().then(() => {
      if (!live) return; const mk = (n, k, role = 'field', x = {}) => { const a = new Actor({ look: lookFor(n), kit: k, role, name: ' ', number: '', helmet: false, ...x }); sc.add(a.root); made.push(a); return a }
      const you = mk(hero, plain('#d8d3c4', '#a89f88', '#3b4a63'), 'bat', { mirror: lookFor(hero).bat === 'L' }), dad = mk('Career Dad', plain('#6d6a55', '#4b4838', '#2f3340')), dev = mk('Dev Arora', plain('#8e2f2a', '#5a1d1a', '#2b2f3d')), o = lookFor(hero).bat === 'L' ? -1 : 1; let t0 = performance.now(), T = 0, n = 0, slow = 0
      const L = 3.4, loop = now => { // one ball every 3.4 seconds: Dad lobs it, you hit it away
        if (!live) return; raf = requestAnimationFrame(loop); const raw = (now - t0) / 1000, dt = Math.min(.05, raw); t0 = now; if (++n > 12 && raw < .5) { slow += (raw - slow) * .08; if (n % 30 === 0 && slow > .032) { const pr = r.getPixelRatio(); if (pr > .8) { r.setPixelRatio(Math.max(.8, pr * .75)); size() } else if (r.shadowMap.enabled) { lamp.castShadow = false } slow = .02 } } T += dt; const k = T % L, port = c.aspect < .85, hit = 1.62
        dad.track = [{ t0: 0, clip: 'idle', to: [.35, -4.6], yaw: 0, noLook: true }, { t0: .15, clip: 'throw', to: [.35, -4.6], yaw: 0, noLook: true, fade: .2 }, { t0: 1.5, clip: 'idle', to: [.35, -4.6], yaw: 0, noLook: true, fade: .4 }]; you.track = [{ t0: 0, clip: 'b_idle', to: [-.44 * o, 3.55], yaw: o * Math.PI / 2, noLook: true }, { t0: hit - .30, clip: 'loft', to: [-.44 * o, 3.55], yaw: o * Math.PI / 2, noLook: true, fade: .12 }, { t0: hit + .95, clip: 'b_idle', to: [-.44 * o, 3.55], yaw: o * Math.PI / 2, noLook: true, fade: .4 }]; dev.track = [{ t0: 0, clip: 'idle', to: [2.7, 1.0], yaw: -.9, noLook: true }, { t0: hit + .1, clip: 'clap', to: [2.7, 1.0], yaw: -.9, noLook: true, fade: .3 }, { t0: hit + 1.5, clip: 'idle', to: [2.7, 1.0], yaw: -.9, noLook: true, fade: .3 }]
        if (s.shot === 'dad') dad.track = [dad.track[0]]
        made.forEach(a => a.pose(k, dt)); const u = (k - .75) / (hit - .75), v = k - hit; if (k < .75 && s.shot !== 'dad') { const h = dad.joint('hand_r'); ball.position.copy(h) } else if (v < 0) ball.position.set(.35 * (1 - u), 1.9 * (1 - u) + .85 * u + 1.1 * Math.sin(u * Math.PI), -4.4 + 7.5 * u); else ball.position.set(-v * 4.5 * o, .85 + 9 * v - 4 * v * v, 3.1 - v * 13); ball.visible = ball.position.y > 0
        const q = s.shot, a = Math.sin(T * .22); let P, Q, f
        if (q === 'dad') { P = [-.55, 1.45, -2.2 + a * .2]; Q = [.3, 1.42, -4.6]; f = port ? 40 : 28 } else if (q === 'you') { P = [-.44 * o + o * 1.75, 1.4, 1.75 + a * .15]; Q = [-.40 * o, 1.36, 3.55]; f = port ? 42 : 30 } else if (q === 'dev') { P = [1.25, 1.5, 2.75]; Q = [2.7, 1.42, 1.0]; f = port ? 40 : 28 } else { P = [2.5 + a * .35, 1.55, 10.4 - Math.min(1.4, T * .1)]; Q = [-.35, 1.75, 0]; f = port ? 60 : 40 }
        c.position.set(...P); c.fov = f; c.updateProjectionMatrix(); c.lookAt(...Q); r.render(sc, c); if (!s.up) { s.up = true; onReady?.() } }
      raf = requestAnimationFrame(loop)
    }).catch(() => live && onFail?.())
    return () => { live = false; cancelAnimationFrame(raf); removeEventListener('resize', size); made.forEach(a => a.dispose()); junk.forEach(x => x.dispose()); clearCast(); r.dispose(); setTimeout(() => { if (!r.domElement.isConnected) r.forceContextLoss() }, 60) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={cv} className="cr-film" aria-hidden="true" />
}
