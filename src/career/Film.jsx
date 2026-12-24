// A scripted 3D shot sequence behind a cut scene. `shot` names the moment; each one is framed from the actors' positions.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { World } from '../match3d/world.js'
import { loadCast, clearCast, Actor } from '../match3d/cast.js'
import { lookFor } from '../match3d/looks.js'
import { locker } from '../match3d/locker.js'
const D = [24, -34], V = (x, y, z) => new THREE.Vector3(x, y, z), ease = k => k * k * (3 - 2 * k), cl = v => Math.max(0, Math.min(1, v))
export default function Film({ shot, kit, foe, hero, onReady, onFail }) {
  const cv = useRef(null), S = useRef({ t: 0 })
  useEffect(() => { S.current.t = 0; S.current.shot = shot; S.current.cue?.(shot) }, [shot])
  useEffect(() => {
    let live = true, raf, w; const s = S.current, made = []
    ;(async () => {
      try {
        w = new World(cv.current, { quality: locker().set.quality === 'low' ? 'low' : 'auto' }); w.size(innerWidth, innerHeight); await loadCast(); if (!live) return
        await w.load({ stadium: 'royal', time: 'night', pitch: 'flat', mow: 'stripes', crowd: 1, colours: [kit.c1, kit.c2, foe.c1] }); if (!live) return
        const mk = (n, k, role = 'field', o = {}) => { const a = new Actor({ look: lookFor(n), kit: k, role, name: n, ...o }); w.scene.add(a.root); made.push(a); return a }
        const dev = mk('Dev Arora', kit), rex = mk('Rex Malik', kit), you = mk(hero, kit), bat = mk('Career Foe', foe, 'bat'), mates = [[-9, -14], [12, 6], [-20, 8], [5, -24]].map((p, i) => { const a = mk(`Mate ${i}`, kit, 'field', { lo: true }); a.home = p; return a })
        const yaw = Math.atan2(-D[0], -D[1]), tr = (a, clip, to, y, x = {}) => { a.track = [{ t0: -9, clip, to, yaw: y, noLook: true, ...x }] }
        for (const k of ['dot', 'mark', 'hit', 'zone']) if (w[k]) w[k].visible = false
        s.cue = q => {
          tr(rex, q === 'after' ? 'despair' : 'f_ready', [3, -6], Math.atan2(D[0] - 3, D[1] + 6), { t0: 0 }); tr(you, q === 'after' ? 'knees' : 'idle', [.6, -7.4], q === 'after' ? .3 : Math.atan2(D[0], D[1] + 7), { t0: 0 }); tr(bat, q === 'up' ? 'loft' : 'b_idle', [-.44, 8.98], Math.PI / 2, { t0: 0, sp: q === 'up' ? .7 : 1 })
          mates.forEach((a, i) => tr(a, q === 'after' ? (i % 2 ? 'knees' : 'despair') : 'f_ready', a.home, Math.atan2(D[0] - a.home[0], D[1] - a.home[1]), { t0: 0 }))
          tr(dev, q === 'under' ? 'shuffle' : q === 'after' || q === 'look' ? 'idle' : 'f_ready', D, yaw, { t0: 0 }); if (q === 'under') dev.track[0].sp = .55; if (q === 'drop') dev.track = [{ t0: 0, clip: 'f_ready', to: D, yaw, noLook: true }, { t0: .9, clip: 'catch_high', sp: .8, to: D, yaw, noLook: true, fade: .2 }, { t0: 1.62, clip: 'despair', to: D, yaw, noLook: true, fade: .35 }]
        }
        s.cue(s.shot || shot); s.t = 0; let last = performance.now(), n = 0, slow = 0; const P = V(), L = V(), b = V()
        const loop = now => {
          if (!live) return; raf = requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (++n > 12 && raw < .5) { slow += (raw - slow) * .08; if (n % 30 === 0 && slow > .032) { if (w.comp && !w.plain) w.plain = true; else if (w.dpr > .8) { w.dpr = Math.max(.8, w.dpr * .8); w.r.setPixelRatio(w.dpr); w.size(innerWidth, innerHeight) } slow = .02 } } s.t += dt; const t = s.t, q = s.shot, port = w.cam.aspect < .85; let fov = port ? 52 : 38
          if (q === 'up') { const k = cl((t - .45) / 3.2); b.set(D[0] * k * .55, k ? 1 + 34 * Math.sin(k * 1.7) : 1, 8.4 + (D[1] - 8.4) * k * .55); const h = Math.min(b.y, 16); P.set(-1.9, .7, 13.6); L.set(b.x * .5, 1.2 + h * .42, Math.min(8, b.z * .4 + 2)); fov = port ? 66 : 50 }
          else if (q === 'under') { const k = cl(t / 7); b.set(D[0] + 1.2 * (1 - k), 27 - 13 * k, D[1] + 3 * (1 - k)); P.set(D[0] - 1.9, .75, D[1] + 3.6 - k * .5); L.set(D[0] + .15, 2.5, D[1]) ; fov = port ? 62 : 48 }
          else if (q === 'look') { b.set(D[0], 12 - Math.min(4, t * .6), D[1]); P.set(D[0] - .55 + t * .02, 1.70, D[1] + 1.75); L.set(D[0], 1.60, D[1]); fov = port ? 36 : 24; dev.headYaw = 0 }
          else if (q === 'drop') { const k = t < 1.42 ? cl(t / 1.42) : 0, f = Math.max(0, t - 1.42); if (f) b.set(D[0] - .1 - f * .5, Math.max(.05, 1.75 - 4.2 * f * f), D[1] + .34 + f * .55); else b.set(D[0], 7.5 - 5.7 * k * k, D[1] + .3); P.set(D[0] - 2.1, 1.1, D[1] + 4.3); L.set(D[0], 1.35, D[1]); fov = port ? 48 : 34 }
          else { b.set(D[0] - .8, .05, D[1] + 1.1); const k = ease(cl(t / 6)); P.set(2.2, 1.35, .9 - k * .9); L.set(1.75, .85, -7); fov = port ? 52 : 38 }
          for (const a of made) a.pose(t, dt); if (q === 'look') { const n = dev.bones[dev.ix.head]; n.rotateY(Math.sin(cl((t - .8) / .7) * Math.PI / 2) * -.75) }
          w.ball.position.copy(b); w.ball.scale.setScalar(q === 'up' || q === 'under' ? 2.4 : 1); w.cam.position.copy(P); w.cam.fov = fov; w.cam.updateProjectionMatrix(); w.cam.lookAt(L); w.u.hype.value = q === 'after' ? .1 : .7; w.focus(q === 'up' || q === 'after' ? 0 : D[0], q === 'up' || q === 'after' ? 0 : D[1]); w.render(dt); if (!s.up) { s.up = true; onReady?.() }
        }; raf = requestAnimationFrame(loop)
      } catch (e) { console.error(e); if (live) onFail?.() }
    })()
    const rs = () => w?.size(innerWidth, innerHeight); addEventListener('resize', rs)
    return () => { live = false; cancelAnimationFrame(raf); removeEventListener('resize', rs); made.forEach(a => a.dispose()); w?.dispose(); clearCast() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={cv} className="cr-film" aria-hidden="true" />
}
