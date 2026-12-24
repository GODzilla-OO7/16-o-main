// Live 3D figure for the player creator. `snap` returns a cut-out portrait used in every scene.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { loadCast, Actor, clearCast } from '../match3d/cast.js'
import { lookFor, setLook } from '../match3d/looks.js'
export default function Preview({ row, kit, name, no, close, snap }) {
  const cv = useRef(null), S = useRef({}); S.current.close = close
  useEffect(() => {
    let live = true, raf, t0 = 0, r; try { r = new THREE.WebGLRenderer({ canvas: cv.current, antialias: true, alpha: true, preserveDrawingBuffer: true }) } catch { return }
    const s = S.current, sc = s.sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(27, 1, .1, 50); s.r = r; s.z = 4.5; s.y = .95; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1; r.setPixelRatio(Math.min(2, devicePixelRatio))
    sc.add(new THREE.HemisphereLight('#cfdcff', '#4a4f8a', 2)); const d = new THREE.DirectionalLight('#fff3e0', 3.2); d.position.set(2.5, 5, 4); sc.add(d); const b = new THREE.DirectionalLight('#4aa8ff', 2.6); b.position.set(-4, 3, -4); sc.add(b)
    const size = () => { const e = cv.current?.parentElement; if (!e) return; r.setSize(e.clientWidth, e.clientHeight, false); c.aspect = e.clientWidth / e.clientHeight; c.updateProjectionMatrix() }, ro = new ResizeObserver(size); size(); ro.observe(cv.current.parentElement)
    snap.current = () => { try { if (!s.a) return null; r.setPixelRatio(1); r.setSize(420, 540, false); const q = new THREE.PerspectiveCamera(10.5, 420 / 540, .1, 50); q.position.set(0, 1.55, 4.4); q.lookAt(0, 1.6 * s.a.s, 0); s.a.root.rotation.y = .3; s.a.sh.visible = false; r.render(sc, q); return cv.current.toDataURL('image/webp', .85) } catch { return null } }
    loadCast().then(() => { if (!live) return; s.ok = true; s.make?.(); const l = t => { if (!live) return; raf = requestAnimationFrame(l); const dt = Math.min(.05, (t - t0) / 1000); t0 = t; if (s.a) { s.t = (s.t || 0) + dt; s.a.pose(s.t, dt); s.yaw ??= .35; if (!s.drag) s.yaw += ((Math.sin(s.t * .6) * (s.close ? .5 : .95)) - s.yaw) * Math.min(1, dt * 1.6); s.a.root.rotation.y = s.yaw; const h = s.a.s; s.z += ((s.close === 2 ? 1.28 : s.close ? 1.75 : 4.2) - s.z) * Math.min(1, dt * 5); s.y += ((s.close === 2 ? 1.655 * h : s.close ? 1.64 * h : .93) - s.y) * Math.min(1, dt * 5) } c.position.set(0, s.y + (s.close ? .04 : .12), s.z); c.lookAt(0, s.y, 0); r.render(sc, c) }; raf = requestAnimationFrame(l) }).catch(() => {})
    return () => { live = false; cancelAnimationFrame(raf); ro.disconnect(); s.a?.dispose(); s.a = null; s.ok = false; clearCast(); r.dispose(); setTimeout(() => { if (!r.domElement.isConnected) r.forceContextLoss() }, 60) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const s = S.current; s.make = () => { s.a?.dispose(); clearCast(); setLook('__you', row); const a = s.a = new Actor({ look: lookFor('__you'), kit, role: 'bat', helmet: false, name, number: no }); a.track = [{ t0: -99, clip: 'idle', to: [0, 0], yaw: 0, noLook: true }]; s.sc.add(a.root) }; if (s.ok) { clearTimeout(s.q); s.q = setTimeout(() => s.ok && s.make(), 60) } }, [row, kit.c1, name, no]) // eslint-disable-line react-hooks/exhaustive-deps
  const s = S.current
  return <canvas ref={cv} onPointerDown={e => { s.drag = e.clientX }} onPointerMove={e => { if (s.drag) { s.yaw += (e.clientX - s.drag) * .012; s.drag = e.clientX } }} onPointerUp={() => { s.drag = 0 }} onPointerLeave={() => { s.drag = 0 }} />
}
