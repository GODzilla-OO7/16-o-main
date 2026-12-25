// A story scene acted in 3D. direct.js decides who stands where and which camera; this draws it.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { loadCast, clearCast, Actor } from '../match3d/cast.js'
import { lookFor } from '../match3d/looks.js'
import { locker } from '../match3d/locker.js'
import { Acting, acts, clipFor, walkClip, FACE } from './acting.js'
import { buildSet } from './sets.js'
import { frame } from './direct.js'
import { LOOK, WEAR, HOLDS, outfit, props } from './wardrobe.js'
export default function Stage({ plan, i, hero, kits, tint, own, kids = [], onReady, onFail }) {
  const cv = useRef(null), S = useRef({}); S.current.i = i
  useEffect(() => { S.current.cue?.(i) }, [i])
  useEffect(() => {
    let live = true, raf, r; const s = S.current, junk = [], sets = {}, people = {}, V = () => new THREE.Vector3(), low = locker().set.quality === 'low'
    try { r = new THREE.WebGLRenderer({ canvas: cv.current, antialias: !low, powerPreference: 'high-performance' }) } catch { onFail?.(); return }
    r.setPixelRatio(Math.min(low ? 1.1 : 1.75, devicePixelRatio)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .86; r.shadowMap.enabled = !low; r.shadowMap.type = THREE.PCFSoftShadowMap
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 90), P = V(), L = V(), lookAt = V(); sc.background = new THREE.Color('#000'); sc.fog = new THREE.Fog('#000', 10, 40); const fill = new THREE.DirectionalLight('#fff1e0', .85); sc.add(fill, fill.target)   // travels with the camera, so a face is never lost in the dark
    const size = () => { r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight }; size(); addEventListener('resize', size)
    const lost = e => { e.preventDefault?.(); if (live) onFail?.() }; cv.current.addEventListener('webglcontextlost', lost)
    loadCast().then(async () => {
      if (!live) return
      for (const p of plan) sets[p.set] ||= buildSet(p.set, junk, tint)
      for (const p of plan) for (const id in p.cast) { const o = outfit(id, p.set, kits, own), k = `${id}/${o.key}`; if (people[k]) continue; const n = id === 'me' ? hero.name : LOOK[id], kit = o.key === 'kit', a = new Actor({ look: lookFor(n), kit: o.kit, role: !kit && acts() ? 'casual' : 'civil', outfit: WEAR[id], expr: true, name: kit ? n : ' ', number: kit ? (id === 'me' ? hero.no : undefined) : '', helmet: false, tex: low ? 512 : 1024 }); a.root.visible = false; sc.add(a.root); if (kids.includes(id)) { a.s *= .82; a.body.scale.set(a.s * .88, a.s, a.s * .9); a.bones[a.ix.head].scale.set(1.5 / .94, 1.42, 1.5 / .95) } const h = props(junk); Object.values(h).forEach(q => sc.add(q)); people[k] = { a, act: new Acting(a, Object.keys(people).length + 1), h, id, head: V(), face: { smile: 0, brow: 0 } } }
      for (const k in sets) { sets[k].group.visible = false; sc.add(sets[k].group) }
      const show = p => { for (const k in sets) sets[k].group.visible = k === p.set; const q = sets[p.set]; sc.background.set(q.sky); sc.fog.color.set(q.sky); [sc.fog.near, sc.fog.far] = q.fog; for (const k in people) { for (const h of Object.values(people[k].h)) h.visible = false; people[k].a.root.visible = k === `${people[k].id}/${outfit(people[k].id, p.set, kits, own).key}` && !!p.cast[people[k].id] } }
      // Draw every place once behind the curtain, so cuts never stutter
      for (const k in sets) { show(plan.find(p => p.set === k)); r.compile(sc, cam) }
      let T = 0, t0 = performance.now(), n = 0, slow = 0, cur = null, seen = -1
      s.cue = j => { const p = plan[Math.min(j, plan.length - 1)], cut = !cur || cur.set !== p.set; if (seen === j) return; seen = j; cur = p; s.t = 0; show(p)
        for (const k in people) { const q = people[k], m = p.cast[q.id]; if (!q.a.root.visible) continue; const walk = p.enter === q.id && cut
          const talk = p.talk && p.who === q.id, clip = clipFor(m.pose, talk, j), base = clip || (acts() ? 's_stand' : 'idle'); q.act.own = !!clip
          if (cut) { const x = m.p[0] + (m.p[0] >= 0 ? 1.25 : -1.25); q.a.track = walk ? [{ t0: T, clip: walkClip(), from: [x, m.p[1] - .5], to: m.p, t1: T + 1.35, yaw: Math.atan2(m.p[0] - x, .5) }, { t0: T + 1.35, clip: base, to: m.p, yaw: m.yaw, noLook: true, fade: .3 }] : [{ t0: T - 9, clip: base, to: m.p, yaw: m.yaw, noLook: true }]; q.act.gaze = 0 }
          else if (q.a.track.at(-1)?.clip !== base) q.a.track = [...q.a.track.slice(-1), { t0: T, clip: base, to: m.p, yaw: m.yaw, noLook: true, fade: .35 }]
          q.a.root.position.y = m.y; q.y = m.y; q.act.set(walk || clip ? 'idle' : m.pose, { talk, snap: cut && !walk }); q.later = walk && !clip ? m.pose : null; q.talk = talk; q.pose = m.pose; q.to = p.who === q.id ? p.to : p.who }
        }
      s.cue(s.i)
      const loop = now => {
        if (!live) return; raf = requestAnimationFrame(loop); const raw = (now - t0) / 1000, dt = Math.min(.05, raw); t0 = now; if (document.hidden) return
        if (++n > 12 && raw < .5) { slow += (raw - slow) * .08; if (n % 30 === 0 && slow > .032) { const pr = r.getPixelRatio(); if (pr > .8) { r.setPixelRatio(Math.max(.8, pr * .75)); size() } else r.shadowMap.enabled && sc.traverse(o => { if (o.isSpotLight) o.castShadow = false }); slow = .02 } }
        T += dt; s.t += dt; const H = {}, on = Object.values(people).filter(q => q.a.root.visible); sets[cur.set].tick(T, dt)
        for (const q of on) { q.a.pose(T, dt); q.a.root.position.y = q.y || 0; if (q.later && s.t > 1.35) { q.act.set(q.later, { talk: cur.who === q.id && cur.talk }); q.later = null } const o = on.find(x => x.id === q.to); q.act.look = o ? o.head : lookAt.set(P.x, P.y - .05, P.z); q.act.update(dt); { const [sm, br] = FACE[q.pose] || [0, 0], k = 1 - Math.exp(-dt * 6), f = q.face; f.smile += (sm - f.smile) * k; f.brow += (br - f.brow) * k; q.a.talking = q.talk && s.t < 5; q.a.face = f } q.a.joint('head', q.head); q.head.y += .09; H[q.id] = q.head.toArray()
          for (const k in q.h) { const h = q.h[k], held = HOLDS[q.pose] === k || (k === 'mic' && q.id === 'zara' && q.pose === 'mic'); h.visible = held && !q.later; if (h.visible) { q.a.joint('hand_r', h.position, .55); if (k === 'cup') { const l = q.a.joint('hand_l', V()); h.position.lerp(l, .5); h.position.y += .06 } if (k === 'ball') { if (q.pose === 'stitch') h.position.lerp(q.a.joint('hand_l', V()), .5); h.position.y += .045 } if (k === 'paper') { const l = q.a.joint('hand_l', V()); h.position.lerp(l, .5); h.position.y += .06 } h.rotation.set(k === 'paper' ? -.5 : k === 'phone' && q.pose === 'text' ? -.7 : 0, q.a.root.rotation.y + (k === 'phone' && q.pose === 'phone' ? -1.5 : 0), k === 'mic' ? -.25 : 0) } } }
        const f = frame(cur, H, s.t, cam.aspect < .85); P.fromArray(f.P); L.fromArray(f.L); cam.position.copy(P); cam.fov = f.f; cam.updateProjectionMatrix(); cam.lookAt(L); fill.position.set(P.x + .5, P.y + .5, P.z); fill.target.position.copy(L); r.render(sc, cam); s.H = H; s.cam = cam; s.cur = cur
        if (!s.up) { s.up = true; onReady?.() }
      }; raf = requestAnimationFrame(loop)
    }).catch(e => { console.error(e); if (live) onFail?.() })
    return () => { live = false; s.cue = null; cancelAnimationFrame(raf); removeEventListener('resize', size); for (const k in people) people[k].a.dispose(); junk.forEach(x => x.dispose()); clearCast(); r.dispose(); setTimeout(() => { if (!r.domElement.isConnected) r.forceContextLoss() }, 60) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={cv} className="cr-film" aria-hidden="true" />
}
