// You, in the shirt you wear now. Drawn once in 3D and kept as a picture, so the home page stays light.
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { loadCast, Actor, clearCast } from '../match3d/cast.js'
import { lookFor, setLook } from '../match3d/looks.js'
const kept = new Map()
export default function Figure({ row, kit, name, no, alt }) {
  const key = [row, kit.c1, kit.c2, name].join(), [src, set] = useState(kept.get(key))
  useEffect(() => {
    if (kept.has(key)) return set(kept.get(key)); let on = true, r, a; set(null)
    loadCast().then(() => {
      if (!on) return; r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.setSize(600, 780, false)
      const sc = new THREE.Scene(), c = new THREE.PerspectiveCamera(20, 600 / 780, .1, 50), d = new THREE.DirectionalLight('#fff0d8', 3.4), b = new THREE.DirectionalLight('#9fc4ff', 2.4); sc.add(new THREE.HemisphereLight('#dfe6ff', '#5b5648', 2)); d.position.set(2.5, 5, 4); b.position.set(-4, 3, -4); sc.add(d, b)
      setLook('__me', row); a = new Actor({ look: lookFor('__me'), kit, role: 'bat', helmet: false, name, number: no }); a.track = [{ t0: -99, clip: 'idle', to: [0, 0], yaw: 0, noLook: true }]; sc.add(a.root); for (let i = 1; i < 8; i++) a.pose(i * .1, .1); a.root.rotation.y = .42; a.sh.visible = false
      c.position.set(0, 1.4 * a.s, 3.3); c.lookAt(0, 1.3 * a.s, 0)
      setTimeout(() => { if (!on) return; try { for (let i = 8; i < 11; i++) a.pose(i * .1, .1); r.render(sc, c); const u = r.domElement.toDataURL('image/webp', .9); kept.set(key, u); set(u) } catch { /* no picture on this phone */ } a.dispose(); clearCast(); r.dispose(); r.forceContextLoss(); r = null }, 250)
    }).catch(() => {})
    return () => { on = false; if (r) { a?.dispose(); clearCast(); r.dispose(); r.forceContextLoss() } }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return src ? <img className="lf-fig" src={src} alt={alt || name} /> : <img className="lf-fig" src="/art/swing/hero-ready.webp" alt="" />
}
