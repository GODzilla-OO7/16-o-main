// Loads the Blender-built cricketer and turns it into posable actors.
import * as THREE from 'three'
import { gunzipSync } from 'fflate'
import { loadPeople, dress, clearPeople, rim as rim2, clock, ready } from './people.js'
import { paintAtlas, partsFor, setMasks } from './looks.js'
let D = null, loading = null, shared = null
const img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
export async function loadCast() {
  const [d] = await Promise.all([loadOld(), NEW() && loadPeople().catch(e => console.warn('new players', e.message))]); return d
}
function loadOld() {
  return loading ??= (async () => {
    const [ab, m, ao, nm] = await Promise.all([fetch('/3d/cricketer.bin').then(r => { if (!r.ok) throw new Error('cricketer.bin ' + r.status); return r.arrayBuffer() }), img('/3d/face_masks.webp'), img('/3d/kit_ao.webp'), img('/3d/kit_normal.webp'), document.fonts?.load?.('900 40px "Night"').catch(() => 0)])
    let u = new Uint8Array(ab); if (u[0] === 0x1f && u[1] === 0x8b) u = gunzipSync(u)
    const n = new DataView(u.buffer, u.byteOffset).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))), base = u.slice(4 + n).buffer
    D = { H, a: (T, [o, c]) => new T(base, o, c) }; setMasks(m, ao)
    for (const k in H.clips) { const c = H.clips[k]; c.Q = D.a(Int16Array, c.q); c.QS = D.a(Int16Array, c.qs); c.R = D.a(Int16Array, c.root); if (c.bat) c.B = D.a(Int16Array, c.bat); c.name = k }
    const normal = new THREE.Texture(nm); normal.anisotropy = 8; normal.needsUpdate = true
    // Roughness per surface: cloth, face, then the colour cells (skin hair shoe sole cap cap2 collar belt | eye helmet grille pad strap glove glove2 beard)
    const rc = document.createElement('canvas'); rc.width = rc.height = 128; const g = rc.getContext('2d'), G = v => `rgb(0,${Math.round(v * 255)},0)`; g.fillStyle = G(.86); g.fillRect(0, 0, 128, 128); g.fillStyle = G(.58); g.fillRect(64, 64, 54, 64)
    ;[.56, .62, .42, .7, .85, .85, .88, .62, .10, .24, .30, .62, .74, .66, .72, .75].forEach((v, i) => { g.fillStyle = G(v); g.fillRect(118 + 5.1 * (i >> 3), 64 + 8 * (i % 8), 5.2, 8) }); const rough = new THREE.CanvasTexture(rc)
    shared = { normal, rough, bat: buildBat(), weave: weave() }; return D
  })()
}
// The new players sit beside the old ones until they are approved: ?old=1 shows the old.
const NEW = () => !globalThis.__old16 && !/[?&]old=1/.test(globalThis.location?.search || '')
export const clipInfo = n => D.H.clips[n]
// Jersey knit (red), skin pores (green) and hair strands (blue), tiled.
function weave() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N), R = (() => { let s = 5; return () => (s = s * 16807 % 2147483647) / 2147483647 })(), col = Float32Array.from({ length: N }, R), sm = Array.from(col, (v, i) => (col[(i + N - 1) % N] + v * 2 + col[(i + 1) % N]) / 4), off = Float32Array.from({ length: N }, R)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, k = Math.abs(Math.sin((x + (Math.floor(y / 8) % 2) * 4) * Math.PI / 8)) * Math.abs(Math.sin(y * Math.PI / 8)); d.data[i] = 70 + 185 * Math.pow(k, .5) - R() * 18; d.data[i + 1] = 120 + R() * 135; d.data[i + 2] = 255 * Math.max(0, Math.min(1, (sm[x] - .5) * 1.7 + .5 + .22 * Math.sin((y / N + off[x]) * 6.2832))); d.data[i + 3] = 255 }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t
}
const blob = () => shared.blob ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.62)'); q.addColorStop(.5, 'rgba(0,0,0,.26)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return { m: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), g: new THREE.PlaneGeometry(1.15, .95).rotateX(-Math.PI / 2) } })()
const geoCache = new Map()
function geometry(look, spec) {
  const key = look.name + JSON.stringify(look.morphs) + spec.key; if (geoCache.has(key)) return geoCache.get(key)
  const P = spec.parts.map(k => [k, D.H.parts[k]]).filter(p => p[1]); let nv = 0, ni = 0; for (const [, p] of P) { nv += p.n; ni += p.idx[1] }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), ax = new Uint8Array(nv * 4).fill(255), idx = [], morphs = { ...look.morphs, ...spec.fit }, hand = D.H.joints.map(([n]) => /^(hand|thumb|index|middle|ring|pinky)/.test(n)); let o = 0
  for (const [k, p] of P) {
    const a = D.a(Int16Array, p.pos), b = D.a(Int8Array, p.nor), c = D.a(Uint16Array, p.uv), q = D.a(Uint16Array, p.idx)
    for (let i = 0; i < p.n * 3; i++) pos[o * 3 + i] = a[i] / 10000
    for (const m in morphs) { const d = p.m?.[m]; if (!d || !morphs[m]) continue; const v = D.a(Int8Array, d[1]), s = d[0] * morphs[m]; for (let i = 0; i < p.n * 3; i++) pos[o * 3 + i] += v[i] * s }
    for (let i = 0; i < p.n; i++) { nor[(o + i) * 4] = b[i * 3]; nor[(o + i) * 4 + 1] = b[i * 3 + 1]; nor[(o + i) * 4 + 2] = b[i * 3 + 2]; uv[(o + i) * 2] = c[i * 2] / 65535 * 1.5 - .25; uv[(o + i) * 2 + 1] = c[i * 2 + 1] / 65535 * 1.5 - .25 }
    si.set(D.a(Uint8Array, p.ji), o * 4); sw.set(D.a(Uint8Array, p.jw), o * 4)
    if (p.ax) ax.set(D.a(Uint8Array, p.ax), o * 4)
    const ji = D.a(Uint8Array, p.ji), hands = spec.hide === 'hands' && k.startsWith('arms'), off = p.ax && ((spec.fit.cap && /^(head|hair)/.test(k)) || (spec.fit.tuck && k.startsWith('trousers'))) ? D.a(Uint8Array, p.ax) : null
    for (let i = 0; i < q.length; i += 3) { const u = q[i], v = q[i + 1], w = q[i + 2]; if (hands && hand[ji[u * 4]] && hand[ji[v * 4]] && hand[ji[w * 4]]) continue; if (off && !off[u * 4 + 3] && !off[v * 4 + 3] && !off[w * 4 + 3]) continue; idx.push(o + u, o + v, o + w) }
    o += p.n
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aux', new THREE.BufferAttribute(ax, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(idx)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3); geoCache.set(key, g); return g
}
function buildBat() {
  return D.H.bat.map(p => { const g = new THREE.BufferGeometry(), a = D.a(Int16Array, p.pos), b = D.a(Int8Array, p.nor), c = D.a(Uint16Array, p.uv), n = new Float32Array(p.n * 3); for (let i = 0; i < n.length; i++) n[i] = b[i] / 127
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(a, v => v / 10000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(c, v => v / 65535 * 1.5 - .25), 2)); g.setIndex(Array.from(D.a(Uint16Array, p.idx))); return g })
}
/** Willow: pale, straight grain, a darker strip of heartwood, tape on the edges, and the marks of every ball it has hit. */
function batMaterial(kit, mirror) {
  const W = 512, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), rnd = Math.random; g.fillStyle = '#efdcb6'; g.fillRect(0, 0, W, H)
  for (const x0 of [64, 268]) { const n = 9 + (rnd() * 3 | 0); for (let i = 0; i < n; i++) { const x = x0 + (i + .5 + (rnd() - .5) * .3) / n * 180, w = 180 / n; const q = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); q.addColorStop(0, 'rgba(206,172,122,0)'); q.addColorStop(.82, 'rgba(190,150,98,.20)'); q.addColorStop(1, 'rgba(146,104,60,.38)'); g.fillStyle = q; g.fillRect(x - w / 2, 0, w, H) } const e = g.createLinearGradient(x0, 0, x0 + 180, 0); e.addColorStop(0, 'rgba(150,104,62,.0)'); e.addColorStop(.86, 'rgba(150,104,62,.0)'); e.addColorStop(1, 'rgba(150,104,62,.42)'); g.fillStyle = e; g.fillRect(x0, 0, 180, H) }
  for (let i = 0; i < 2600; i++) { g.globalAlpha = .05 + rnd() * .10; g.fillStyle = rnd() < .5 ? '#f3e4c4' : '#8c683c'; g.fillRect(rnd() * W, rnd() * H, 1, 10 + rnd() * 60) } g.globalAlpha = 1
  const t0 = g.createLinearGradient(0, H * .88, 0, H); t0.addColorStop(0, 'rgba(110,84,52,0)'); t0.addColorStop(1, 'rgba(110,84,52,.55)'); g.fillStyle = t0; g.fillRect(0, H * .88, W, H * .12)
  for (const x of [154, 358]) { g.save(); g.translate(x, 0); g.fillStyle = kit.c1; g.beginPath(); g.moveTo(-84, 120); g.lineTo(84, 74); g.lineTo(84, 350); g.lineTo(-84, 420); g.fill(); g.fillStyle = kit.c2; g.beginPath(); g.moveTo(-84, 436); g.lineTo(84, 366); g.lineTo(84, 392); g.lineTo(-84, 464); g.fill(); g.translate(0, 248); g.rotate(-Math.PI / 2); g.scale(1, mirror ? -1 : 1); g.fillStyle = '#f4f1e8'; g.font = '900 118px "Night", Impact'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('16-0', 0, 0); g.restore() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapT = THREE.ClampToEdgeWrapping; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .68, envMapIntensity: .6 }), fx = m.userData.fx = { value: 0 }; m.userData.g = g
  m.onBeforeCompile = s => { s.uniforms.uFx = fx; s.vertexShader = 'uniform float uFx;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float k=max(0.,-.12-position.y); transformed.z+=uFx*k*k; }') }; m.customProgramCacheKey = () => 'bat'
  for (let i = 0; i < 5; i++) scar(m, (rnd() - .5) * .06, -.45 - rnd() * .2, .35); return m
}
/** A cherry-and-grass smudge where the ball met the blade. x, y in metres on the face. */
function scar(m, x, y, a = .7) {
  const g = m.userData.g, px = (.14 + (x + .055) / .11 * .32) * 512, py = (1 - (.025 + (y + .745) / .58 * .967)) * 1024, R = 15; g.save(); g.translate(px, py); g.rotate(Math.random() * 3); g.scale(1, 1.25); const q = g.createRadialGradient(0, 0, 2, 0, 0, R); q.addColorStop(0, `rgba(120,70,52,${.10 * a})`); q.addColorStop(.72, `rgba(128,62,48,${.50 * a})`); q.addColorStop(1, 'rgba(128,62,48,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.fillStyle = `rgba(96,48,38,${.55 * a})`; for (let i = -3; i < 4; i++) g.fillRect(-9, i * 3.6, 18 * Math.random(), 1.2); g.restore(); m.map.needsUpdate = true
}
// Soft rim light so players separate from the stands at night.
export const rim = rim2
export { clock }
/** One material for the whole player. The atlas position says what a pixel is made of: cloth, skin, hair or gear. */
function skinShader(m, long) {
  m.onBeforeCompile = s => {
    s.uniforms.uRim = rim; s.uniforms.uWv = { value: shared.weave }; s.uniforms.uLong = { value: long ? 1 : 0 }
    s.vertexShader = 'attribute vec4 aux; varying vec3 vAux;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAux = aux.xyz;')
    s.fragmentShader = 'uniform vec3 uRim; uniform sampler2D uWv; uniform float uLong; varying vec3 vAux; float kSkin, kCloth, kHair, vHs;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 ku = vMapUv; float right = step(.5, ku.x), cells = step(.92, ku.x), low = step(ku.y, .5), row = floor((.5 - ku.y) * 16.), c2 = step(.96, ku.x), top = 1. - step(.5, fract((.5 - ku.y) * 16.));
          float face = right * (1. - cells) * low, body = 1. - right * low, id = row + c2 * 8.;
          #define IS(n) (cells * low * (1. - step(.5, abs(id - n))))
          float arm = IS(7.); kSkin = min(1., face + IS(0.) + arm * (1. - uLong)); kHair = IS(1.) + IS(15.) * top; kCloth = min(1., body + arm * uLong + IS(4.) + IS(5.) + IS(6.));
          float ao = clamp(vAux.x, .02, 1.); /* multisampling can extrapolate below 0, and pow() of that is NaN */ diffuseColor.rgb *= mix(vec3(1.), vec3(1.02, .84, .78), vAux.y * kSkin * (1. - face)); diffuseColor.rgb *= mix(vec3(ao), pow(vec3(ao), vec3(.62, .95, 1.1)), kSkin);
          vec3 wv = texture2D(uWv, ku * vec2(46., 34.)).rgb; diffuseColor.rgb *= mix(1., .86 + .24 * wv.r, body);
          float pr = texture2D(uWv, ku * vec2(29., 31.) + .37).g; diffuseColor.rgb *= mix(1., .95 + .08 * pr, face);
          vec2 hu = vec2(vAux.y * 11., vAux.z * 1.3); float st = texture2D(uWv, hu).b * .65 + texture2D(uWv, hu * vec2(2.7, 1.7) + .3).b * .35; vHs = st; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (.82 + .38 * st), kHair); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, roughnessFactor * (1.25 - .45 * vAux.x), 1. - kSkin);')
      .replace('#include <opaque_fragment>', `
        { vec3 V = normalize(vViewPosition); float nv = saturate(dot(V, normal)), fr = pow(1. - nv, 3.2); const vec3 W = vec3(.2126, .7152, .0722);
          #if NUM_DIR_LIGHTS > 0
          float nl = dot(normal, directionalLights[0].direction); outgoingLight += kSkin * diffuseColor.rgb * directionalLights[0].color * vec3(.105, .040, .022) * smoothstep(-.55, .05, nl) * (1. - smoothstep(.05, .75, nl));
          outgoingLight += kHair * directionalLights[0].color * (diffuseColor.rgb * .30 + .006) * (.3 + vHs) * smoothstep(.15, .95, dot(normal, normalize(directionalLights[0].direction + V)));
          #endif
          // Skin keeps its own colour under blue floodlights: light changes how bright it is, not what hue it has.
          vec3 tint = diffuseColor.rgb / max(dot(diffuseColor.rgb, W), .004); float l = dot(outgoingLight, W); outgoingLight = mix(outgoingLight, l * mix(vec3(1.), tint, .78) * 1.06, kSkin * .74);
          outgoingLight += uRim * fr * (.25 + diffuseColor.rgb) * mix(1., .28, kSkin) * mix(1., .22, kHair);
          outgoingLight += kCloth * diffuseColor.rgb * pow(1. - nv, 2.2) * .30 * dot(outgoingLight, W); }
        #include <opaque_fragment>`)
  }
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), ax = new THREE.Vector3()
export class Actor {
  constructor({ look, kit, role = 'field', name = '', number, helmet = true, lo = false, tex = 1024, mirror = false, shadow = true }) {
    this.look = look; this.role = role; this.far = lo === 'far'; this.mirror = mirror; this.s = look.scale; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); { const b = blob(); this.sh = new THREE.Mesh(b.g, b.m); this.sh.position.y = .013; this.sh.renderOrder = 1; this.root.add(this.sh) } this.body.scale.set(mirror ? -this.s : this.s, this.s, this.s)
    this.bones = D.H.joints.map(([n, p, x, y, z]) => { const b = new THREE.Bone(); b.name = n; b.position.set(x, y, z); b.userData.p = p; return b }); this.bones.forEach(b => { if (b.userData.p >= 0) this.bones[b.userData.p].add(b) })
    this.ix = Object.fromEntries(D.H.joints.map((j, i) => [j[0], i]));
    this.N = this.bones.length; this.neu = NEW() && ready(); if (this.neu) { const d = dress(this, { look, kit, role, name, number, helmet, mirror, shadow, tier: lo === 'far' ? 'far' : 'full' }); this.fit = d; this.mat = d.mat; this.mesh = d.mesh } else {
      const spec = partsFor(look, role, { helmet, lo }), atlas = paintAtlas({ look, kit, size: tex, mirror, name, number: number ?? look.number, role }), t = new THREE.CanvasTexture(atlas); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 16
      this.mat = new THREE.MeshStandardMaterial({ map: t, normalMap: shared.normal, roughnessMap: shared.rough, roughness: 1, metalness: 0 }); this.mat.normalScale.set(mirror ? -1.1 : 1.1, 1.1); skinShader(this.mat, look.long && role !== 'ump')
      this.mesh = new THREE.SkinnedMesh(geometry(look, spec), this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = !lo; this.mesh.add(this.bones[0]); this.body.add(this.mesh); this.bones[0].updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones), this.mesh.matrixWorld)
    }
    this.P = [new Float32Array(this.N * 4), new Float32Array(this.N * 4)]; this.rootP = [new Float32Array(3), new Float32Array(3)]; this.batP = [new Float32Array(7), new Float32Array(7)]
    if (role === 'bat') { this.batMat = batMaterial(kit, mirror); this.gripMat = new THREE.MeshStandardMaterial({ color: kit.c2, roughness: .8 }); this.bat = new THREE.Group(); this.bat.add(new THREE.Mesh(shared.bat[0], this.gripMat), new THREE.Mesh(shared.bat[1], this.batMat)); this.bat.children.forEach(m => { m.castShadow = shadow }); this.body.add(this.bat) }
    if (!this.neu) this.bones[this.ix.head].scale.setScalar(1.06); this.track = []; this.headYaw = 0; this.look3 = null
  }
  sample(k, name, t) {
    const c = D.H.clips[name], n = c.n, P = this.P[k]; t = c.loop ? ((t % c.dur) + c.dur) % c.dur : Math.max(0, Math.min(c.dur, t)); const f = t / c.dur * (n - 1), i = Math.min(n - 2, Math.floor(f)), u = f - i, na = c.an.length, q = c.Q
    for (let j = 0; j < c.st.length; j++) { const b = c.st[j] * 4; for (let e = 0; e < 4; e++) P[b + e] = c.QS[j * 4 + e] / 32767 }
    for (let j = 0; j < na; j++) { const a0 = (i * na + j) * 4, a1 = a0 + na * 4, b = c.an[j] * 4; let l = 0; for (let e = 0; e < 4; e++) { const v = q[a0 + e] + (q[a1 + e] - q[a0 + e]) * u; P[b + e] = v; l += v * v } l = 1 / Math.sqrt(l); for (let e = 0; e < 4; e++) P[b + e] *= l }
    for (let e = 0; e < 3; e++) this.rootP[k][e] = (c.R[i * 3 + e] + (c.R[i * 3 + 3 + e] - c.R[i * 3 + e]) * u) / 5000
    if (c.B) { const B = this.batP[k]; let l = 0; for (let e = 0; e < 7; e++) { const v = c.B[i * 7 + e] + (c.B[i * 7 + 7 + e] - c.B[i * 7 + e]) * u; B[e] = v; if (e > 2) l += v * v } l = 1 / Math.sqrt(l); for (let e = 0; e < 7; e++) B[e] *= e < 3 ? 1 / 5000 : l } else this.batP[k][3] = this.batP[k][4] = this.batP[k][5] = this.batP[k][6] = 0
    return !!c.B
  }
  /** Track = [{ t0, clip, ct, sp, from:[x,z], to:[x,z], t1, yaw, yaw1, fade }], sampled at any time, so replays just rewind T. */
  pose(T, dt = 0) {
    const tr = this.track; let i = tr.length - 1; while (i > 0 && tr[i].t0 > T) i--
    const s = tr[i]; if (!s) return
    const ct = q => (q.ct || 0) + (T - q.t0) * (q.sp ?? 1), has = this.sample(0, s.clip, ct(s)), fade = s.fade ?? .16; let w = 1
    if (i > 0 && T - s.t0 < fade) { w = (T - s.t0) / fade; w = w * w * (3 - 2 * w); this.sample(1, tr[i - 1].clip, ct(tr[i - 1])) }
    const A = this.P[0], B = this.P[1]
    for (let b = 0; b < this.N; b++) { const o = b * 4, q = this.bones[b].quaternion; q.set(A[o], A[o + 1], A[o + 2], A[o + 3]); if (w < 1) { qa.set(B[o], B[o + 1], B[o + 2], B[o + 3]); q.copy(qa.slerp(q, w)) } }
    const r = this.rootP; this.bones[0].position.set(...[0, 1, 2].map(e => w < 1 ? r[1][e] + (r[0][e] - r[1][e]) * w : r[0][e]))
    if (this.bat) { const b = this.batP; this.bat.visible = has; this.bat.position.fromArray(b[0]); this.bat.quaternion.fromArray(b[0], 3); if (w < 1 && (b[1][3] || b[1][4] || b[1][5] || b[1][6])) { va.fromArray(b[1]); this.bat.position.copy(va.lerp(this.bat.position, w)); qa.fromArray(b[1], 3); this.bat.quaternion.copy(qa.slerp(this.bat.quaternion, w)) } }
    const pl = q => { let k = q.t1 > q.t0 ? Math.max(0, Math.min(1, (T - q.t0) / (q.t1 - q.t0))) : 1; if (q.ease) k = k * k * (3 - 2 * k); const f = q.from || q.to || [0, 0], to = q.to || f; return [f[0] + (to[0] - f[0]) * k, f[1] + (to[1] - f[1]) * k] }
    const p = pl(s); this.root.position.set(p[0], 0, p[1]); let yaw = s.yaw ?? 0
    if (i > 0 && T - s.t0 < .22) { let y0 = tr[i - 1].yaw ?? 0, d = yaw - y0; d -= Math.round(d / 6.28318) * 6.28318; yaw = y0 + d * Math.min(1, (T - s.t0) / .22) }
    this.root.rotation.y = yaw; { const q = this.bones[0].position; this.sh.position.x = q.x * (this.mirror ? -1 : 1) * this.s; this.sh.position.z = q.z * this.s }
    // Eyes on the ball
    if (this.look3 && !s.noLook) {
      va.copy(this.look3).sub(this.root.position); let d = Math.atan2(va.x, va.z) - yaw; d -= Math.round(d / 6.28318) * 6.28318; if (this.mirror) d = -d; const want = Math.abs(d) > 2.1 ? 0 : Math.max(-1.05, Math.min(1.05, d)); this.headYaw += (want - this.headYaw) * Math.min(1, dt * 7 || 1)
      const pit = Math.max(-.6, Math.min(.35, -Math.atan2(this.look3.y - 1.65, Math.hypot(va.x, va.z) + .6)))
      if (!this.bat) this.bones[this.ix.spine_03].quaternion.premultiply(qb.setFromAxisAngle(Y, this.headYaw * .18)) // the shoulders follow the eyes a little
      for (const n of ['neck_01', 'head']) this.bones[this.ix[n]].quaternion.premultiply(qb.setFromAxisAngle(Y, this.headYaw * .5)).multiply(qa.setFromAxisAngle(X, pit * .5))
    }
    if (this.neu) this.ground(T, dt, s)
    if (this.batMat?.userData.fx) { const t = T - (this.hitT ?? 1e9); this.batMat.userData.fx.value = t > 0 && t < .5 ? .11 * Math.exp(-t * 13) * Math.sin(t * 88) : 0 }
    // Cloth: creases shift as the trunk turns, and it flaps with speed.
    const U = this.mat.userData.U; if (U?.uMv && dt > 0) { const a = this.bones[this.ix.spine_02].quaternion, b = this.bones[this.ix.thigh_l].quaternion, e = this.bones[this.ix.upperarm_r].quaternion, k = Math.min(1, dt * 9), m = U.uMv.value, v = s.t1 > s.t0 && s.from && s.to && T < s.t1 ? Math.hypot(s.to[0] - s.from[0], s.to[1] - s.from[1]) / (s.t1 - s.t0) / 7 : 0; m.x += (.5 + .5 * Math.sin(a.y * 9 + b.x * 3.4 + e.z * 2.6) - m.x) * k; m.y += (a.x * .12 + b.x * .05 - m.y) * k; m.z += (Math.min(1, v) - m.z) * k }
    // No two people stand alike: each has his own lean and his own breathing. Batters are left alone, because the bat must stay in the hands.
    if (!this.bat && this.ix.spine_02 != null) { const h = this.own ??= [...(this.look?.name || 'x')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), a = (h % 97) / 97, b = (h % 89) / 89, br = Math.sin(performance.now() / 1000 * (1.5 + a * .7) + b * 6.28); this.bones[this.ix.spine_02].quaternion.multiply(qa.setFromAxisAngle(X, (a - .5) * .05 + br * .014)).multiply(qb.setFromAxisAngle(Y, (b - .5) * .06)) }
  }
  /** Weight and grip. A batter rocks back, then goes through the ball; a foot on the ground stays on that spot until it lifts. */
  ground(T, dt, s) {
    const B = this.body.position; B.set(0, 0, 0); if (this.far) return
    const c = this.bat && D.H.clips[s.clip.replace('~', '')]?.marks?.contact; if (c) { const t = (s.ct || 0) + (T - s.t0) * (s.sp ?? 1) - c.t, b = Math.exp(-(((t + .17) / .075) ** 2)), f = t > 0 ? Math.sin(Math.min(1, t / .34) * Math.PI) * Math.exp(-t * 1.6) : 0; B.set((this.mirror ? -1 : 1) * this.s * (f * .085 - b * .05), -.03 * f - .018 * b, 0) }
    const F = this.feet ??= [this.ix, this.ix].map((x, i) => ({ b: ['thigh_', 'calf_', 'foot_', 'ball_'].map(n => this.bones[x[n + 'lr'[i]]]), p: [0, 1, 2, 3].map(() => new THREE.Vector3()), q: [0, 1, 2].map(() => new THREE.Quaternion()), on: false, x: 0, z: 0, ox: 0, oz: 0, oy: 0 })), jump = !(dt > 0) ? 0 : Math.abs(T - this.lastT) > .25 || T < this.lastT; if (dt > 0) this.lastT = T; else if (this.lastT == null) return
    const r = this.root, cy = Math.cos(r.rotation.y), sy = Math.sin(r.rotation.y), sc = this.s, mx = this.mirror ? -sc : sc, pel = this.bones[0]
    for (const f of F) {
      const [th, ca, fo, ba] = f.b, [H, K, A, L] = f.p, [q1, q2, q3] = f.q; q1.copy(pel.quaternion).multiply(th.quaternion); q2.copy(q1).multiply(ca.quaternion); q3.copy(q2).multiply(fo.quaternion)
      H.copy(th.position).applyQuaternion(pel.quaternion).add(pel.position); K.copy(ca.position).applyQuaternion(q1).add(H); A.copy(fo.position).applyQuaternion(q2).add(K); L.copy(ba.position).applyQuaternion(q3).add(A)
      // Where the front of the foot is in the world, before any weight shift.
      const lx = L.x * mx + B.x, lz = L.z * sc + B.z, x = r.position.x + lx * cy + lz * sy, z = r.position.z - lx * sy + lz * cy, low = L.y < .05
      if (dt > 0) {
        if (jump) { f.on = false; f.ox = f.oz = 0 } else if (f.on) { f.ox = f.x - x; f.oz = f.z - z; if (!low || Math.hypot(f.ox, f.oz) > .2) f.on = false } else { const k = Math.exp(-dt * 11); f.ox *= k; f.oz *= k; if (low && L.y < .032) { f.on = true; f.x = x + f.ox; f.z = z + f.oz } }
      }
      const dx = (f.ox * cy - f.oz * sy) / mx, dz = (f.ox * sy + f.oz * cy) / sc, dy = low || f.on ? -B.y / sc : 0; if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) < .002) continue
      // Bend the knee and swing the thigh so the ankle lands there; the foot keeps its own angle.
      va.set(A.x + dx, A.y + dy, A.z + dz); const a = ca.position.length(), b = fo.position.length(), d = Math.min(a + b - .003, va.distanceTo(H)), d0 = A.distanceTo(H), bend = (u, v, w) => Math.acos(Math.max(-1, Math.min(1, (u * u + v * v - w * w) / (2 * u * v)))), turn = bend(a, b, d0) - bend(a, b, d)
      ax.copy(K).sub(H).cross(vb.copy(A).sub(K)); if (ax.lengthSq() < 1e-7) ax.set(1, 0, 0).applyQuaternion(q1); ax.normalize(); qa.setFromAxisAngle(ax, turn); vb.copy(A).sub(K).applyQuaternion(qa).add(K).sub(H).normalize(); q2.premultiply(qa)
      qb.setFromUnitVectors(vb, va.sub(H).normalize()); q1.premultiply(qb); q2.premultiply(qb); qa.copy(pel.quaternion).invert(); th.quaternion.copy(qa).multiply(q1); ca.quaternion.copy(q1).invert().multiply(q2); fo.quaternion.copy(q2).invert().multiply(q3)
    }
  }
  /** The bat met the ball at time t: it shivers, and keeps the mark. */
  struck(t, x = 0, y = -.55) { this.hitT = t; if (this.batMat) scar(this.batMat, Math.max(-.045, Math.min(.045, x)), Math.max(-.7, Math.min(-.3, y))) }
  joint(n, out = new THREE.Vector3(), along = 0) { this.root.updateMatrixWorld(true); const b = this.bones[this.ix[n]]; b.getWorldPosition(out); if (along) { const c = this.bones[this.ix[n.replace('hand', 'middle_01')]]; c.getWorldPosition(vb); out.lerp(vb, along) } return out }
  batPoint(y, out = new THREE.Vector3()) { this.root.updateMatrixWorld(true); return out.set(0, y, .012).applyMatrix4(this.bat.matrixWorld) }
  dispose() { if (this.fit) this.fit.dispose(); else { this.mat.map.dispose(); this.mat.dispose() } this.batMat?.map.dispose(); this.batMat?.dispose(); this.gripMat?.dispose(); this.mesh.skeleton.dispose(); this.root.removeFromParent() }
}
export function clearCast() { geoCache.forEach(g => g.dispose()); geoCache.clear(); clearPeople() }
