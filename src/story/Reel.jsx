// Plays a film from reels.js in 3D behind the words. The place is the big ground or the dirt lot.
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { World } from '../match3d/world.js'
import { loadCast, clearCast, Actor } from '../match3d/cast.js'
import { lookFor, setLook } from '../match3d/looks.js'
import { locker } from '../match3d/locker.js'
import { lotSet } from './lot.js'
import { LOOKS } from './people.js'
import { REELS } from './reels.js'
const PLAIN = { c1: '#d8d3c4', c2: '#a89f88', c3: '#d8d3c4', ink: '#d8d3c4', pattern: 'plain', sponsor: ' ', trousers: '#3b4a63' }
export default function Reel({ name, shot, hero, kit, number, onReady, onFail }) {
  const cv = useRef(null), S = useRef({}); if (S.current.shot !== shot) { S.current.shot = shot; S.current.t = 0; S.current.cue?.(shot) }
  useEffect(() => {
    let live = true, raf, w, r, set, ball, sc, c, key; const s = S.current, A = {}, R = REELS[name], big = R.set !== 'lot', low = locker().set.quality === 'low', H = lookFor(hero), o = H.bat === 'L' ? -1 : 1
    const size = () => { if (w) return w.size(innerWidth, innerHeight); r.setSize(innerWidth, innerHeight, false); c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix() }
    ;(async () => {
      try {
        if (big) { w = new World(cv.current, { quality: low ? 'low' : 'auto' }); w.size(innerWidth, innerHeight) } else {
          r = new THREE.WebGLRenderer({ canvas: cv.current, antialias: true }); r.setPixelRatio(Math.min(1.75, devicePixelRatio)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = R.dim ? .92 : 1.15; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; sc = new THREE.Scene(); c = new THREE.PerspectiveCamera(40, 1, .1, 90); set = lotSet(sc); ball = set.ball; if (R.dim) set.lamp.intensity *= .6; size() }
        addEventListener('resize', size); await loadCast(); if (!live) return
        if (big) { await w.load({ stadium: R.set, time: 'night', pitch: 'flat', mow: 'stripes', crowd: R.crowd, colours: [kit.c1, kit.c2, '#ffffff'] }); if (!live) return; sc = w.scene; c = w.cam; ball = w.ball; for (const k of ['dot', 'mark', 'hit', 'zone']) if (w[k]) w[k].visible = false }
        for (const [id, role] of Object.entries(R.who)) {
          const you = id === 'me' || id === 'veer', L = you ? H : (setLook(`Cast ${id}`, LOOKS[id][0]), lookFor(`Cast ${id}`)); if (!you && LOOKS[id][2]) L.morphs.old = LOOKS[id][2]
          const team = big && (you || id === 'dev' || id === 'dez'), a = A[id] = new Actor({ look: L, kit: team ? kit : you ? PLAIN : LOOKS[id][1], role, name: team ? (number && (id === 'veer' || name === 'walk') ? hero.split(' ').pop() : (you ? hero : id).split(' ').pop()) : ' ', number: team ? (number || L.number) : '', helmet: R.helmet === id, mirror: role === 'bat' && L.bat === 'L' }); sc.add(a.root)
        }
        if (big) { key = new THREE.DirectionalLight('#fff1dc', 1.5); sc.add(key, key.target) }   // a camera lamp, so faces read at night
        s.cue = q => { const T = R.shots[q]?.go(o); if (!T) return; for (const id in A) { A[id].root.visible = !!T[id]; A[id].track = T[id] || [{ t0: 0, clip: 'idle', to: [0, 60], yaw: 0 }] } }
        s.t = 0; s.cue(s.shot); let last = performance.now(), n = 0, slow = 0
        const loop = now => {
          if (!live) return; raf = requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; const Q = R.shots[s.shot]; if (!Q) return
          if (++n > 12 && raw < .5) { slow += (raw - slow) * .08; if (n % 30 === 0 && slow > .032) { slow = .02; if (w) { if (w.comp && !w.plain) w.plain = true; else if (w.dpr > .8) { w.dpr = Math.max(.8, w.dpr * .8); w.r.setPixelRatio(w.dpr); size() } } else { const pr = r.getPixelRatio(); if (pr > .8) { r.setPixelRatio(Math.max(.8, pr * .75)); size() } else set.lamp.castShadow = false } } }
          s.t += dt; const t = s.t, k = Q.loop ? t % Q.loop : t, port = c.aspect < .85
          for (const id in A) if (A[id].root.visible) A[id].pose(k, dt); if (Q.head) A.dev.bones[A.dev.ix.head].rotateY(Q.head(t))
          const b = Q.ball?.(k, o); ball.visible = !!b && b[1] > 0; if (b) ball.position.set(...b); if (w) ball.scale.setScalar(Q.big ? 2.4 : 1)
          const v = Q.at(t, o); c.position.set(...v.P); c.fov = v.f[port ? 1 : 0]; if (port) c.clearViewOffset(); else c.setViewOffset(innerWidth, innerHeight, 0, innerHeight * (innerHeight < 480 ? .16 : .07), innerWidth, innerHeight); c.updateProjectionMatrix();   /* wide screens: lift the picture clear of the words */ c.lookAt(...v.Q)
          if (key) { key.position.set(v.P[0] + 1.5, v.P[1] + 2.2, v.P[2] + 1); key.target.position.set(...v.Q) }
          if (w) { w.u.hype.value = R.crowd ? .6 : 0; const f = Object.values(A).find(a => a.root.visible)?.root.position; w.focus(f?.x || 0, f?.z || 0); w.men = Object.values(A); w.render(dt) } else r.render(sc, c)
          if (!s.up) { s.up = true; onReady?.() }
        }; raf = requestAnimationFrame(loop)
      } catch (e) { console.error(e); if (live) onFail?.() }
    })()
    return () => { live = false; cancelAnimationFrame(raf); removeEventListener('resize', size); s.up = false; s.cue = null; Object.values(A).forEach(a => a.dispose()); clearCast(); if (w) w.dispose(); else if (r) { set?.dispose(); r.dispose(); setTimeout(() => { if (!r.domElement.isConnected) r.forceContextLoss() }, 60) } }
  }, [name]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={cv} className="cr-film" aria-hidden="true" />
}
