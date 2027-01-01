// Floodlights stand in four corners, so at night every player has a faint shadow pointing away from each of them.
// The main light has a real shadow map; the other three are drawn here, limb by limb, as soft strips on the grass: one draw call for everybody.
import * as THREE from 'three'
const LIMBS = [['pelvis', 'spine_03', .15, .17], ['spine_03', 'head', .15, .10], ['thigh_l', 'calf_l', .085, .065], ['calf_l', 'foot_l', .06, .045], ['foot_l', 'ball_l', .05, .05], ['thigh_r', 'calf_r', .085, .065], ['calf_r', 'foot_r', .06, .045], ['foot_r', 'ball_r', .05, .05], ['upperarm_l', 'lowerarm_l', .05, .045], ['lowerarm_l', 'hand_l', .045, .05], ['upperarm_r', 'lowerarm_r', .05, .045], ['lowerarm_r', 'hand_r', .045, .05]], MEN = 18, N = MEN * (LIMBS.length + 1) * 3
const a = new THREE.Vector3(), b = new THREE.Vector3()
export class LampShadows {
  constructor(scene, dirs) {
    this.dirs = dirs.map(([x, y, z]) => [x / y, z / y]); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 2, 1, 0, 3, 2])
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.q = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); for (const k of ['p', 'q']) { this[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute('i' + k, this[k]) }
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: `attribute vec4 ip, iq; varying vec2 v; varying vec4 k; void main(){ vec2 d=iq.xy-ip.xy; float L=max(length(d),1e-4); d/=L; vec2 n=vec2(-d.y,d.x); float r=max(ip.z+ip.w,iq.z+iq.w); v=vec2(mix(-r,L+r,position.x*.5+.5),position.y*r); k=vec4(L,ip.z,iq.z,ip.w); vec2 w=ip.xy+d*v.x+n*v.y; gl_Position=projectionMatrix*viewMatrix*vec4(w.x,.014,w.y,1.); }`,
      fragmentShader: `varying vec2 v; varying vec4 k; void main(){ float t=clamp(v.x/k.x,0.,1.), r=mix(k.y,k.z,t), d=length(vec2(v.x-k.x*t,v.y))-r; gl_FragColor=vec4(.0,.004,.012,.24*smoothstep(k.w,-r*.7,d)); }` })
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh); this.g = g
  }
  /** men: the players on the field. Uses the bones as they were last drawn. */
  update(men) {
    let i = 0; const P = this.p.array, Q = this.q.array
    for (const m of men.slice(0, MEN)) {
      if (!m.root.visible) continue; const s = m.s, L = m.limbs ??= LIMBS.map(([x, y, r, q]) => [m.bones[m.ix[x]], m.bones[m.ix[y]], r, q])
      const put = (r, q) => { for (const [dx, dz] of this.dirs) { const o = i++ * 4, h = Math.max(a.y, 0), j = Math.max(b.y, 0); P[o] = a.x - dx * h; P[o + 1] = a.z - dz * h; P[o + 2] = r * s; P[o + 3] = .03 + .035 * h; Q[o] = b.x - dx * j; Q[o + 1] = b.z - dz * j; Q[o + 2] = q * s; Q[o + 3] = .03 + .035 * j } }
      for (const [x, y, r, q] of L) { a.setFromMatrixPosition(x.matrixWorld); b.setFromMatrixPosition(y.matrixWorld); put(r, q) }
      if (m.bat?.visible) { a.set(0, .1, 0).applyMatrix4(m.bat.matrixWorld); b.set(0, -.72, 0).applyMatrix4(m.bat.matrixWorld); put(.045, .045) }
    }
    this.g.instanceCount = i; this.p.needsUpdate = this.q.needsUpdate = true
  }
}
