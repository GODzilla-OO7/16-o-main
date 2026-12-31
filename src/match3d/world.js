// Stadium, sky, light, ground, crowd, stumps and particles.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { rim } from './cast.js'
export const STADIUMS = [{ id: 'crown', name: 'Crown Arena', note: 'Huge floodlit bowl' }, { id: 'coast', name: 'Coral Bay', note: 'Sea breeze and sails' }, { id: 'royal', name: 'Royal Gardens', note: 'Sandstone palace ground' }]
export const TIMES = [{ id: 'day', name: 'Day' }, { id: 'sunset', name: 'Sunset' }, { id: 'night', name: 'Night' }]
export const PITCHES = [{ id: 'flat', name: 'Flat', note: 'Great for batting' }, { id: 'green', name: 'Green', note: 'Seam and bounce' }, { id: 'dusty', name: 'Dusty', note: 'Big spin' }, { id: 'cracked', name: 'Cracked', note: 'Uneven bounce' }]
export const MOWS = [{ id: 'stripes', name: 'Stripes' }, { id: 'rings', name: 'Rings' }, { id: 'checks', name: 'Checks' }]
const L = {
  day:    { top: '#1f7be0', mid: '#66b8f5', low: '#d9f1ff', sun: '#fff3dc', sunI: 3.3, dir: [38, 62, 26], sky: '#bfe0ff', gnd: '#6f9a4c', hemi: 1.45, env: .5, fog: '#cfeaff', lamp: .25, exp: 1.0, rim: [.35, .45, .6], stars: 0, bloom: 0, grade: [1.03, 1.01, .97] },
  sunset: { top: '#3a2f86', mid: '#e8628a', low: '#ffc56b', sun: '#ffb870', sunI: 3.2, dir: [-52, 24, -34], sky: '#d2a4e0', gnd: '#6a6a44', hemi: 1.25, env: .5, fog: '#f4a47c', lamp: 1.3, exp: 1.05, rim: [1, .55, .3], stars: .15, bloom: .5, grade: [1.06, 1.0, .95] },
  night:  { top: '#050a26', mid: '#101c55', low: '#2c3f95', sun: '#eaf1ff', sunI: 3.3, dir: [26, 58, 30], sky: '#8fa6ff', gnd: '#24452b', hemi: .62, env: .3, fog: '#131f4f', lamp: 3.6, exp: 1.08, rim: [.45, .6, 1.1], stars: 1, bloom: 1, grade: [1.0, 1.01, 1.04] },
}
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] }
const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t }

export class World {
  constructor(canvas, { quality = 'high' } = {}) {
    this.q = quality; const low = quality === 'low'
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.dpr = Math.min(window.devicePixelRatio || 1, low ? 1.4 : 2.5); this.r.setPixelRatio(this.dpr)
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, .1, 900); this.u = { t: { value: 0 }, hype: { value: .15 }, wave: { value: 0 }, wear: { value: 0 }, dew: { value: 0 }, lit: { value: 0 } }; this.fx = []; this.shake = 0
  }
  /** Film-style finish: HDR bloom on lamps and sparks, then tone mapping, grading and a touch of sharpening. */
  post() {
    if (this.q === 'low') return; const s = new THREE.Vector2(); this.r.getDrawingBufferSize(s); const rt = new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples: 4 }); const c = this.comp = new EffectComposer(this.r, rt); c.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), .14 + .16 * this.l.bloom, .55, 1.05); c.addPass(this.bloom)
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, ex: { value: this.l.exp }, px: { value: new THREE.Vector2(1 / s.x, 1 / s.y) }, warm: { value: new THREE.Vector3(...this.l.grade) } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float ex; uniform vec2 px; uniform vec3 warm; varying vec2 u;
        vec3 fit(vec3 v){ vec3 a=v*(v+.0245786)-.000090537; vec3 b=v*(.983729*v+.4329510)+.238081; return a/b; }
        vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); return clamp(B*fit(A*c*ex/.6),0.,1.); }
        vec3 t(vec2 p){ return aces(texture2D(tDiffuse,p).rgb); }
        void main(){ vec3 c=t(u); vec3 n=t(u+vec2(px.x,0.))+t(u-vec2(px.x,0.))+t(u+vec2(0.,px.y))+t(u-vec2(0.,px.y)); c=clamp(c+(c*4.-n)*.16,0.,1.); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,.97); c=mix(c,c*c*(3.-2.*c),.16); c*=mix(vec3(1.),warm,smoothstep(.15,.9,l)); vec2 q=u-.5; c*=1.-dot(q,q)*.30; gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
 }`.replace('#include', '\n#include') }); c.addPass(this.grade)
  }
  size(w, h) { if (this.comp) { this.comp.setPixelRatio(this.dpr); this.comp.setSize(w, h); this.grade.uniforms.px.value.set(1 / (w * this.dpr), 1 / (h * this.dpr)) } this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix() }
  async load({ stadium = 'crown', time = 'night', pitch = 'flat', mow = 'stripes', crowd = 1, colours = ['#B8F23C', '#FF8A1F', '#2EC5FF'] }) {
    this.l = L[time] || L.night; const l = this.l; this.r.toneMappingExposure = l.exp; rim.value.setRGB(...l.rim); this.scene.fog = new THREE.Fog(l.fog, 130, 620)
    this.sky(l); this.lights(l); this.ground(mow, pitch, l); this.props()
    const [g, seats] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/3d/stadium_${stadium}.glb`), fetch(`/3d/seats_${stadium}.bin`).then(r => r.arrayBuffer())])
    this.stadium(g.scene, l); this.crowd(new Float32Array(seats), crowd, colours); this.particles(); this.post(); this.led(['16-0', 'GO UNBEATEN']); this.screen({})
  }
  sky(l) {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(l.top) }, b: { value: new THREE.Color(l.mid) }, c: { value: new THREE.Color(l.low) }, st: { value: l.stars }, sd: { value: new THREE.Vector3(...l.dir).normalize() }, sc: { value: new THREE.Color(l.sun) }, sg: { value: l.stars > .5 ? 0 : 1 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 a,b,c,sd,sc; uniform float st,sg; varying vec3 d;
        float h(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); float a=h(vec3(i,1.)),b=h(vec3(i+vec2(1,0),1.)),c=h(vec3(i+vec2(0,1),1.)),e=h(vec3(i+1.,1.)); return mix(mix(a,b,f.x),mix(c,e,f.x),f.y); }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 col=mix(c,b,smoothstep(0.,.22,y)); col=mix(col,a,smoothstep(.12,.75,y));
          vec2 q=v.xz/(v.y+.18)*2.2; float cl=smoothstep(.52,.86,n(q)*.55+n(q*2.3)*.3+n(q*5.1)*.15)*smoothstep(.02,.2,v.y); col=mix(col,mix(col,vec3(1.),.75),cl*(1.-st*.93));
          float s=max(dot(v,sd),0.); col+=sc*(pow(s,900.)*4.+pow(s,18.)*.25)*sg;
          vec3 g=floor(v*190.); col+=step(.9972,h(g))*st*smoothstep(.12,.4,v.y)*(.4+.6*h(g+3.)); gl_FragColor=vec4(col,1.); #include <colorspace_fragment>
        }`.replace('#include', '\n#include') })
    m.toneMapped = false; this.dome = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), m); this.dome.frustumCulled = false; this.dome.renderOrder = -9; this.scene.add(this.dome)
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), m)); const fl = new THREE.Mesh(new THREE.CircleGeometry(48, 16), new THREE.MeshBasicMaterial({ color: l.gnd })); fl.rotation.x = -Math.PI / 2; fl.position.y = -2; s.add(fl)
    for (let i = 0; i < 4 && l.lamp > 1; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(9, 3, .3), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 6, 6.5) })); b.position.set([30, -30, 30, -30][i], 22, [30, 30, -30, -30][i]); b.lookAt(0, 0, 0); s.add(b) }
    const p = new THREE.PMREMGenerator(this.r); this.scene.environment = p.fromScene(s, .03).texture; this.scene.environmentIntensity = l.env; p.dispose()
  }
  lights(l) {
    this.scene.add(new THREE.HemisphereLight(l.sky, l.gnd, l.hemi)); const s = this.sun = new THREE.DirectionalLight(l.sun, l.sunI); s.castShadow = true; const n = this.q === 'low' ? 1024 : 2048; s.shadow.mapSize.set(n, n); const c = s.shadow.camera; c.left = c.bottom = -15; c.right = c.top = 15; c.near = 10; c.far = 150; s.shadow.bias = -.0004; s.shadow.normalBias = .03; s.shadow.radius = 3
    this.scene.add(s, s.target); this.sunDir = new THREE.Vector3(...l.dir).normalize(); this.focus(0, 6)
    if (l.stars > .5) { const f = new THREE.DirectionalLight('#9db4ff', .9); f.position.set(-40, 40, -40); this.scene.add(f) }
  }
  focus(x, z) { const s = this.sun, q = 30 / this.sun.shadow.mapSize.x; x = Math.round(x / q) * q; z = Math.round(z / q) * q; s.target.position.set(x, 0, z); s.position.copy(this.sunDir).multiplyScalar(75).add(s.target.position); s.target.updateMatrixWorld() }
  ground(mow, pitch, l) {
    const [c, g] = cv(256, 256); const d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + Math.random() * 137; d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v; d.data[i + 3] = 255 } g.putImageData(d, 0, 0); g.globalAlpha = .5; g.drawImage(c, 1, 2); g.drawImage(c, 0, 5); const nt = new THREE.CanvasTexture(c); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.anisotropy = 8; this.nt = nt
    const m = new THREE.MeshStandardMaterial({ roughness: .95, envMapIntensity: .3 }), mode = { stripes: 0, rings: 1, checks: 2 }[mow] ?? 0
    m.onBeforeCompile = s => { s.uniforms.nt = { value: nt }; s.uniforms.mode = { value: mode }; s.uniforms.dew = this.u.dew; s.uniforms.night = { value: l.stars > .5 ? 1 : 0 }; s.vertexShader = 'varying vec3 wp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix*vec4(position,1.)).xyz;')
      s.fragmentShader = 'varying vec3 wp; uniform sampler2D nt; uniform float mode; uniform float night; uniform float dew;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec2 p=wp.xz; float r=length(p); float w=.035*r*.06+.03;
        float a=smoothstep(-w,w,sin(p.y*.5236)); float b=smoothstep(-w,w,sin(p.x*.5236)); float ring=smoothstep(-w,w,sin(r*.5712)); float band=mode<.5?a:(mode<1.5?ring:mix(a,1.-a,b));
        float n1=texture2D(nt,p*.9).r, n2=texture2D(nt,p*.067+.3).r, n3=texture2D(nt,p*.011).r; float fade=exp(-distance(cameraPosition,wp)*.035);
        vec3 gA=vec3(.075,.255,.030), gB=vec3(.135,.375,.050); vec3 col=mix(gA,gB,band); float d0=distance(cameraPosition,wp); float near=exp(-d0*.09);
        float bl=texture2D(nt,vec2(p.x*3.1,p.y*.8)).r*.6+texture2D(nt,vec2(p.x*1.3+.4,p.y*2.7)).r*.4;
        col*=mix(1.,.55+.80*n1,.25+.65*fade); col*=mix(1.,.45+1.05*bl,near); col*=.80+.34*n2; col*=.84+.30*n3; col=mix(col,col*vec3(1.25,1.12,.62),smoothstep(.62,.95,n2*n3*1.7)*.45);
        float sq=smoothstep(.4,0.,max(abs(p.x)-9.,abs(p.y)-12.)); col=mix(col,col*vec3(1.12,1.05,.95),sq*.6);
        float ir=abs(length(p-vec2(0.,clamp(p.y,-10.,10.)))-27.4); float dots=step(.55,fract(atan(p.x,p.y-clamp(p.y,-10.,10.))*14.)); col=mix(col,vec3(.85),smoothstep(.10,.05,ir)*dots*.85);
        col=mix(col,vec3(.55,.42,.25)*(.8+.3*n1),smoothstep(66.4,66.9,r)*.0); { vec3 vd=normalize(cameraPosition-wp); float sh=(band*2.-1.)*vd.z*(mode<.5?1.:.35); col*=1.+.16*sh; } col*=mix(1.,mix(.66,.36,smoothstep(14.,68.,r)),night); /* floodlights pool on the square and fall away to the rope */ if(dew>.02){ float sp=texture2D(nt,p*6.3).r*texture2D(nt,p*9.7+.5).r; col=mix(col,col*vec3(.86,1.02,1.12)+vec3(.012,.020,.026),dew*.7); col+=vec3(.75,.9,1.)*smoothstep(.50,.62,sp)*dew*near*.9; } diffuseColor.rgb=col;`) }
    const f = new THREE.Mesh(new THREE.CircleGeometry(71, 96), m); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; f.userData.pip = true; this.scene.add(f)
    // Pitch strip
    const W = 512, H = 2048, [pc, q] = cv(W, H), P = { flat: ['#bd9d66', '#a88650'], green: ['#8d9650', '#738840'], dusty: ['#b98a56', '#9d6e3f'], cracked: ['#ad9066', '#91754c'] }[pitch] || ['#d9bf8c', '#c8ab74'], k = H / 22.6
    q.fillStyle = P[0]; q.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { q.globalAlpha = .05 + Math.random() * .1; q.fillStyle = Math.random() < .5 ? P[1] : '#d8bd8a'; const s = 2 + Math.random() * 26; q.beginPath(); q.ellipse(Math.random() * W, Math.random() * H, s, s * (1 + Math.random() * 3), 0, 0, 7); q.fill() }
    if (pitch === 'green') for (let i = 0; i < 5000; i++) { q.globalAlpha = .3; q.fillStyle = Math.random() < .5 ? '#6f9440' : '#9db85c'; q.fillRect(Math.random() * W, Math.random() * H, 2, 7) }
    for (const z of [.16, .84]) { const gr = q.createRadialGradient(W / 2, H * z, 8, W / 2, H * z, 200); gr.addColorStop(0, 'rgba(110,72,36,.45)'); gr.addColorStop(1, 'rgba(110,72,36,0)'); q.globalAlpha = 1; q.fillStyle = gr; q.fillRect(0, H * z - 200, W, 400) }
    if (pitch === 'cracked' || pitch === 'dusty') { q.globalAlpha = pitch === 'cracked' ? .62 : .22; q.strokeStyle = '#5d4526'; for (let i = 0; i < (pitch === 'cracked' ? 90 : 40); i++) { q.lineWidth = 1 + Math.random() * 2.4; let x = Math.random() * W, y = Math.random() * H; q.beginPath(); q.moveTo(x, y); for (let j = 0; j < 7; j++) { x += (Math.random() - .5) * 70; y += (Math.random() - .3) * 54; q.lineTo(x, y) } q.stroke() } }
    q.globalAlpha = .95; q.fillStyle = '#fff'; const zY = z => H / 2 + z * k, ln = (x0, z0, x1, z1) => q.fillRect(W / 2 + x0 * W / 3.4, zY(z0), (x1 - x0) * W / 3.4, (z1 - z0) * k)
    for (const s of [1, -1]) { const b = s * 10.06, p = s * 8.84; ln(-1.32, b - .025, 1.32, b + .025); ln(-1.7, p - .03, 1.7, p + .03); for (const x of [-1.32, 1.32]) ln(x - .025, Math.min(p, s * 11.28), x + .025, Math.max(p, s * 11.28)); for (const x of [-.89, .89]) ln(x - .02, Math.min(p, b), x + .02, Math.max(p, b)) }
    // Cracks, each with its own strength: the strong ones open first as the match wears on.
    const [cc, x] = cv(512, 2048), crack = (a, b, ang, n, w, v) => { x.strokeStyle = `rgb(${v},${v},${v})`; for (let i = 0; i < n; i++) { ang += (Math.random() - .5) * 1.1; const l = 10 + Math.random() * 22, c = a + Math.cos(ang) * l * .8, d = b + Math.sin(ang) * l * 1.5; x.lineWidth = Math.max(.8, w * (1 - i / n)); x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); if (w > 1.6 && Math.random() < .3) crack(c, d, ang + (Math.random() < .5 ? 1 : -1) * 1.1, 3 + Math.random() * 3 | 0, w * .55, v * .85 | 0); a = c; b = d } }
    x.fillStyle = '#000'; x.fillRect(0, 0, 512, 2048); x.lineCap = 'round'; for (let i = 0; i < 46; i++) crack(50 + Math.random() * 412, Math.random() * 2048, Math.random() * 6.3, 5 + Math.random() * 7 | 0, 1.4 + Math.random() * 2, 110 + Math.random() * 145 | 0); const crk = tex(cc); crk.anisotropy = 16; crk.colorSpace = THREE.NoColorSpace
    const pt = tex(pc); pt.anisotropy = 16; const pm = new THREE.MeshStandardMaterial({ map: pt, roughness: .9, envMapIntensity: .3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), _g = (pm.onBeforeCompile = z => { z.uniforms.nt = { value: this.nt }; z.uniforms.wear = this.u.wear; z.uniforms.crk = { value: crk }; z.vertexShader = 'varying vec3 wp;\n' + z.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;'); z.fragmentShader = 'varying vec3 wp; uniform sampler2D nt, crk; uniform float wear;\n' + z.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float g1=texture2D(nt,wp.xz*1.7).r, g2=texture2D(nt,wp.xz*.33).r, g3=texture2D(nt,wp.xz*vec2(5.,2.2)).r; diffuseColor.rgb*=(.74+.30*g1)*(.80+.28*g2)*(.86+.22*g3); if(wear>.02){ float ck=texture2D(crk,vec2(wp.x/3.4+.5,wp.z/22.6+.5)).r; diffuseColor.rgb*=1.-smoothstep(1.02-wear,1.3-wear,ck)*.72; vec2 f1=(abs(wp.xz)-vec2(.55,6.1))/vec2(.42,1.5); float ft=smoothstep(1.1,.2,length(f1)+(g1-.5)*.9)*wear; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.125,.055)*(.55+.9*g1),ft*.8); } float e=smoothstep(1.7,1.45,abs(wp.x)+(g1-.5)*.35); diffuseColor.rgb=mix(vec3(.10,.27,.04)*(.6+.6*g1),diffuseColor.rgb,e);') }), ps = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 22.6), pm); ps.rotation.x = -Math.PI / 2; ps.position.y = .006; ps.userData.pip = true; ps.receiveShadow = true; this.scene.add(ps)
    this.glow = new THREE.PointLight('#ff3018', 0, 9, 1.6); this.glow.visible = false; this.scene.add(this.glow)
    // Boundary cushions
    const [rc, rg] = cv(256, 32); ['#ff2e55', '#f6f7ff', '#ff8a1f', '#f6f7ff'].forEach((v, i) => { rg.fillStyle = v; rg.fillRect(i * 64, 0, 64, 32) }); const rt = tex(rc, true); rt.repeat.set(60, 1); const rope = new THREE.Mesh(new THREE.TorusGeometry(66.3, .17, 6, 160), new THREE.MeshStandardMaterial({ map: rt, roughness: .6 })); rope.rotation.x = Math.PI / 2; rope.position.y = .13; this.scene.add(rope)
  }
  props() {
    this.sets = [1, -1].map(s => { const G = new THREE.Group(); G.position.z = 10.06 * s; const sm = new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: .4, emissive: '#ff2200', emissiveIntensity: 0 }), st = [-.105, 0, .105].map(x => { const p = new THREE.Group(), m = new THREE.Mesh(new THREE.CapsuleGeometry(.019, .68, 3, 8), sm); m.position.y = .355; m.castShadow = true; p.add(m); p.position.x = x; G.add(p); return p }), bm = new THREE.MeshStandardMaterial({ color: '#f6f7ff', emissive: '#ff1030', emissiveIntensity: 0 }), bl = [-.053, .053].map(x => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(.012, .085, 2, 6), bm); m.rotation.z = Math.PI / 2; m.position.set(x, .728, 0); G.add(m); return m }); this.scene.add(G); return { G, st, bl, sm, bm, s } })
    const [c, g] = cv(128, 64); g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#d63a3a'; g.fillRect(0, 26, 128, 3); g.fillRect(0, 35, 128, 3); g.fillStyle = '#999'; for (let i = 0; i < 32; i++) g.fillRect(i * 4, 30, 2, 4); this.ball = new THREE.Mesh(new THREE.SphereGeometry(.052, 16, 12), new THREE.MeshStandardMaterial({ map: tex(c), roughness: .35, emissive: '#fff', emissiveIntensity: .18 })); this.ball.castShadow = true; this.scene.add(this.ball)
    // Glow trail
    const n = 26, tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const al = new Float32Array(n * 2), id = []; for (let i = 0; i < n; i++) { al[i * 2] = al[i * 2 + 1] = 1 - i / (n - 1); if (i < n - 1) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) } tg.setAttribute('al', new THREE.BufferAttribute(al, 1)); tg.setIndex(id)
    this.trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: 2, blending: THREE.AdditiveBlending, uniforms: { col: { value: new THREE.Color('#ffd9a0') }, op: { value: .55 } }, vertexShader: 'attribute float al; varying float a; void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 col; uniform float op; varying float a; void main(){gl_FragColor=vec4(col*a*a*op,1.);}' })); this.trail.frustumCulled = false; this.trailN = n; this.scene.add(this.trail)
    const ring = (r0, r1, col) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); m.visible = false; m.renderOrder = 5; this.scene.add(m); return m }
    this.mark = ring(.17, .24, '#ffd23f'); this.mark.rotation.x = -Math.PI / 2; this.mark.position.y = .02; this.dot = ring(0, .07, '#ffffff'); this.dot.rotation.x = -Math.PI / 2; this.dot.position.y = .02; this.hit = ring(.235, .258, '#ffffff'); this.path = new THREE.Mesh(new THREE.PlaneGeometry(.075, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#b8f23c', transparent: true, opacity: .8, depthWrite: false, depthTest: false, toneMapped: false })); this.path.position.y = .02; this.path.visible = false; this.path.renderOrder = 5; this.scene.add(this.path); this.zone = ring(.205, .25, '#b8f23c')
  }
  /** Stumps as a pure function of time since they were hit. */
  setStumps(i, dt, dx = 0, dirz = 1) {
    const s = this.sets[i], on = dt > 0, t = on ? dt : 0
    s.st.forEach((p, k) => {
      const near = Math.abs((k - 1) * .105 - dx), hit = near < .1, side = (k - 1) * .105 - dx || .02
      if (on && hit) {   // knocked clean out: it cartwheels away, bounces and lies still
        const T = 1.25, u = Math.min(t, T), e = u - u * u / (2 * T) * .8, y = .05 + 2.5 * u - 4.9 * u * u, b = y < .05 ? Math.abs(Math.sin((u - .55) * 7)) * .16 * Math.max(0, 1 - (u - .55) * 1.6) : y
        p.position.set((k - 1) * .105 + side * 7 * e, Math.max(.03, b), dirz * 3.4 * e); p.rotation.set(dirz * (Math.min(1, u / T) * (Math.PI * 2.5)), 0, -side * 9 * e)
      } else { const kk = on ? Math.min(1, t * 3.2) : 0, a = kk * (2 - kk) * .42; p.position.set((k - 1) * .105, 0, a * .1 * dirz); p.rotation.set(a * dirz, 0, -(k - 1) * .4 * a) }
    })
    s.bl.forEach((b, k) => { const y = .728 + t * 4.4 - 4.9 * t * t, v = Math.min(t, 1.05); b.position.set((k ? .053 : -.053) + (k ? 1.3 : -1.1) * v, Math.max(.02, y), v * 2.6 * dirz); b.rotation.set(v * 13, v * 8, Math.PI / 2 + v * 17) })
    s.bm.emissiveIntensity = on ? 7 : 0; s.sm.emissiveIntensity = on ? (t < .12 ? 5 : 2.2 * (.6 + .4 * Math.sin(t * 34))) : 0
    if (this.glow) { if (on && t < 1.6) { this.glow.visible = true; this.glow.position.set(0, .5, 10.06 * s.s); this.glow.intensity = 34 * Math.max(0, 1 - t / 1.6) * (.7 + .3 * Math.sin(t * 34)); this.glowOf = i } else if (this.glowOf === i) { this.glow.visible = false; this.glowOf = null } }
  }
  /** How the match has aged the ground. wear, dew: 0..1. */
  age(wear = 0, dew = 0) { this.u.wear.value = wear; this.u.dew.value = dew }
  /** The stands empty when it is lost, and hold up their phones when it is close. k: 0..1. */
  empty(k) { this.gone = k } phones(on) { this.lit = on ? 1 : 0 }
  stadium(root, l) {
    this.stad = root; const lamp = [], self = this; root.traverse(o => { if (!o.isMesh) return; o.castShadow = false; o.receiveShadow = false; const n = o.material.name; o.matrixAutoUpdate = false; o.updateMatrix()
      if (n === 'LED' || n === 'M_ribbon') { self.ledT ??= (() => { const [c, g] = cv(2048, 64); const t = tex(c, true); t.repeat.set(4, 1); self.ledG = g; return t })(); o.material = new THREE.MeshBasicMaterial({ map: self.ledT, toneMapped: false }) }
      else if (n === 'Screen') { const [c, g] = cv(640, 360); self.scrG = g; self.scrT = tex(c); o.material = new THREE.MeshBasicMaterial({ map: self.scrT, toneMapped: false }) }
      else if (n === 'Lamps') { o.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, .95).multiplyScalar(l.lamp > 1 ? 3 : .8) }); lamp.push(o) }
      else if (n === 'Flags') { o.material.side = 2; o.material.onBeforeCompile = s => { s.uniforms.uT = this.u.t; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelMatrix*vec4(transformed,1.); mvPosition.xyz += vec3(sin(uT*5.+uv.x*7.+mvPosition.x),cos(uT*4.+uv.x*6.)*.5,cos(uT*5.+uv.x*7.))*uv.x*.35; mvPosition = viewMatrix*mvPosition; gl_Position = projectionMatrix*mvPosition;') } }
      else { this.detail(o.material, n); o.material.envMapIntensity = .75; if (/roof|sail/i.test(n)) o.material.emissiveIntensity = l.stars > .5 ? .35 : .1 } })
    this.scene.add(root); if (l.bloom) { const [c, g] = cv(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.12, 'rgba(225,235,255,.55)'); gr.addColorStop(.4, 'rgba(150,180,255,.13)'); gr.addColorStop(1, 'rgba(120,150,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const m = new THREE.SpriteMaterial({ map: tex(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .75 * l.bloom, fog: false }); for (let i = 0; i < 4; i++) { const e = root.getObjectByName('LightRig_' + i); if (!e) continue; const s = new THREE.Sprite(m), p = e.getWorldPosition(new THREE.Vector3()); s.position.copy(p).multiplyScalar(.97); s.scale.setScalar(46); this.scene.add(s) } }
  }
  /** One supporter, drawn as light (red), skin (green) and hair or shades (blue). 64 x 128 units. */
  fan(g, i) {
    const up = i > 3, L = (x0, y0, x1, y1, a, b, G = 0, B = 0) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgb(${a},${G},${B})`); q.addColorStop(1, `rgb(${b},${G},${B})`); return q }
    g.lineCap = 'round'; g.lineJoin = 'round'; const arm = (pts, w) => { g.lineWidth = w; g.strokeStyle = L(-20, 60, 20, 100, 235, 150); g.beginPath(); g.moveTo(...pts[0]); g.lineTo(...pts[1]); g.stroke(); g.lineWidth = w * .72; g.strokeStyle = L(-20, 20, 20, 100, 240, 170, 255); g.beginPath(); g.moveTo(...pts[1]); g.lineTo(...pts[2]); g.stroke(); g.fillStyle = 'rgb(235,255,0)'; g.beginPath(); g.arc(...pts[2], w * .46, 0, 7); g.fill() }
    g.fillStyle = L(0, 96, 0, 128, 70, 40); g.beginPath(); g.roundRect(-17, 98, 34, 30, 8); g.fill()
    if (!up) { arm([[-14, 66], [-20, 86], [-9 + i, 98]], 9); arm([[14, 66], [20, 86], [8, 98 - i]], 9) }
    g.fillStyle = L(-16, 56, 18, 104, 255, 140); g.beginPath(); g.moveTo(-7, 57); g.quadraticCurveTo(-18, 58, -18, 70); g.lineTo(-15, 106); g.lineTo(15, 106); g.lineTo(18, 70); g.quadraticCurveTo(18, 58, 7, 57); g.fill()
    g.strokeStyle = 'rgba(90,0,0,.5)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-6, 72); g.lineTo(-9, 100); g.moveTo(8, 70); g.lineTo(7, 98); g.stroke(); if (i % 2) { g.fillStyle = 'rgb(255,0,0)'; g.fillRect(-15, 76, 30, 7) }
    if (up) { arm([[-14, 64], [-24, 46], [-20 - i, 24 + (i % 3) * 3]], 9); arm([[14, 64], [24, 46], [19 + i, 22 + (i % 2) * 5]], 9) }
    g.fillStyle = L(-5, 48, 5, 60, 190, 130, 255); g.fillRect(-5, 48, 10, 12); g.fillStyle = L(-11, 28, 12, 54, 255, 165, 255); g.beginPath(); g.ellipse(0, 41, 10.5, 13, 0, 0, 7); g.fill()
    g.fillStyle = 'rgb(40,0,255)'; if (i % 4 === 1) { g.fillStyle = L(-12, 24, 12, 38, 255, 170); g.beginPath(); g.arc(0, 38, 12, Math.PI, 0); g.fill(); g.fillRect(-13, 35.500, 26, 4) } else if (i % 4 === 2) { g.beginPath(); g.arc(0, 38, 12.500, Math.PI * .9, Math.PI * .1); g.fill(); g.fillRect(-12.500, 36, 4.500, 20); g.fillRect(8, 36, 4.500, 20) } else { g.beginPath(); g.moveTo(-11, 40); g.quadraticCurveTo(-13, 25, 0, 25); g.quadraticCurveTo(13, 25, 11, 40); g.quadraticCurveTo(6, 32, -2, 33); g.quadraticCurveTo(-9, 33, -11, 40); g.fill() }
    g.fillStyle = 'rgb(30,0,230)'; if (i % 3 === 0) g.fillRect(-8, 39, 16, 4); else { g.fillRect(-5.500, 40, 3, 2); g.fillRect(2.500, 40, 3, 2) } g.fillStyle = up ? 'rgb(255,0,60)' : 'rgb(90,40,170)'; g.beginPath(); g.ellipse(0, 48.500, up ? 4 : 2.800, up ? 2.600 : .9, 0, 0, 7); g.fill()
  }
  detail(m, name) {
    const k = /concrete|sand|trim|paint/i.test(name) ? 1 : /seats/i.test(name) ? .5 : /foliage|ground/i.test(name) ? 2 : 0; if (!k) return
    m.onBeforeCompile = s => { s.uniforms.nt = { value: this.nt }; s.vertexShader = 'varying vec3 wp; varying vec3 wn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz; wn=normalize(mat3(modelMatrix)*normal);')
      s.fragmentShader = 'varying vec3 wp; varying vec3 wn; uniform sampler2D nt;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 a=abs(wn); vec2 q=a.y>.6?wp.xz:vec2(atan(wp.x,wp.z)*78.,wp.y); float g1=texture2D(nt,q*.21).r,g2=texture2D(nt,q*.037).r,g3=texture2D(nt,q*vec2(.35,.02)).r; float f=1.-smoothstep(60.,190.,distance(cameraPosition,wp));
        ${k === 2 ? 'diffuseColor.rgb*=.62+.75*g1*(.7+.6*g2);' : `diffuseColor.rgb*=mix(1.,.80+.36*g1,f)*(.84+.30*g2)*(.90+.18*g3); ${k === 1 ? 'vec2 e=abs(fract(q/vec2(3.2,1.6))-.5); float ln=smoothstep(.492,.5,max(e.x,e.y*.985)); diffuseColor.rgb*=1.-ln*.34*f;' : ''}`}`) }
  }
  crowd(P, dens, cols) {
    const N = Math.min(P.length / 3, Math.round((this.q === 'low' ? 6500 : 11000) * dens)); if (!N) return; const [c, g] = cv(1536, 384)   // an empty ground
    for (let i = 0; i < 8; i++) { g.save(); g.translate(i * 192 + 96, 0); g.scale(3, 3); this.fan(g, i); g.restore() }
    const t = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(.95, 1.45); t.anisotropy = 4; geo.translate(0, .52, 0); const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: .42, alphaToCoverage: this.q !== 'low' }); const K = this.crowdK = { a: { value: new THREE.Color(cols[0]) }, b: { value: new THREE.Color(cols[2]) } }
    m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: this.u.t, uH: this.u.hype, uW: this.u.wave }); s.vertexShader = 'attribute vec4 rnd; uniform float uT,uH,uW; varying vec3 vSkin; varying float vF;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        float ex = clamp(uH*1.35 - rnd.y*.6, 0., 1.); float fr = floor(rnd.x*4.) + step(.35, ex)*4.; vMapUv = vec2((uv.x + fr)/8., uv.y); vSkin = mix(vec3(.86,.62,.46), vec3(.25,.13,.08), rnd.z); vF = rnd.w;`).replace('#include <begin_vertex>', `vec3 transformed = position; float ph = rnd.x*6.28; transformed.y += abs(sin(uT*(4.5+rnd.y*3.)+ph))*(.03+.38*ex); transformed.x += sin(uT*1.7+ph)*.03; float ang = atan(instanceMatrix[3].x, instanceMatrix[3].z); transformed.y += smoothstep(.94,1.,cos(ang-uW))*step(.001,uW)*.55;`)
      s.fragmentShader = 'varying vec3 vSkin; varying float vF;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); diffuseColor.a *= tx.a; vec3 cloth = vColor*tx.r*1.12; vec3 dk = vSkin*.16; diffuseColor.rgb = mix(mix(cloth, vSkin*tx.r*1.15, tx.g), dk, tx.b);').replace('#include <color_fragment>', '') }
    for (let i = P.length / 3 - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); for (let e = 0; e < 3; e++) { const v = P[i * 3 + e]; P[i * 3 + e] = P[j * 3 + e]; P[j * 3 + e] = v } }   // in no order, so people leave from all over
    const I = new THREE.InstancedMesh(geo, m, N), o = new THREE.Object3D(), col = new THREE.Color(), rnd = new Float32Array(N * 4), mix = [[.44, cols[0]], [.16, cols[1]], [.20, cols[2]], [.07, '#f6f7ff'], [.05, '#ffd23f'], [.04, '#ff2e55'], [.04, '#1f2a6b']]
    for (let i = 0; i < N; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; o.position.set(x, y, z); o.rotation.y = Math.atan2(-x, -z); const s = .92 + Math.random() * .2; o.scale.set(s, s, s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); let r = Math.random(), c2 = '#f6f7ff'; for (const [p, v] of mix) if ((r -= p) <= 0) { c2 = v; break } I.setColorAt(i, col.set(c2).multiplyScalar(.7 + Math.random() * .3)); rnd.set([Math.random(), Math.random(), Math.random(), 0], i * 4) }
    geo.setAttribute('rnd', new THREE.InstancedBufferAttribute(rnd, 4)); I.frustumCulled = false; this.scene.add(I); this.fans = I; this.fanN = N; this.gone = this.goneNow = 0
    // Camera flashes and phone lights in the stands
    const F = this.flN = 420, fg = new THREE.BufferGeometry(), fp = new Float32Array(F * 3), fr = new Float32Array(F); for (let i = 0; i < F; i++) { const j = Math.floor(Math.random() * N); fp.set([P[j * 3] * .995, P[j * 3 + 1] + 1, P[j * 3 + 2] * .995], i * 3); fr[i] = Math.random() } fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('r', new THREE.BufferAttribute(fr, 1))
    const fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.u.t, uH: this.u.hype, uL: this.u.lit }, vertexShader: 'attribute float r; uniform float uT,uH,uL; varying float a; void main(){ float k=fract(uT*(.35+r*.5)+r*17.); a=step(k,.07)*(.25+uH*1.2)*step(r,.22)+uL*(.34+.16*sin(uT*1.8+r*40.))*step(.22,r); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=a>0.?clamp(1500./-m.z,3.,34.):0.; }', fragmentShader: 'varying float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.)*a*smoothstep(.5,0.,d)*smoothstep(.5,.05,d),1.); }' }); const pts = new THREE.Points(fg, fm); pts.frustumCulled = false; this.scene.add(pts)
  }
  led(words, c1 = '#0a0f2c', c2 = '#ffffff', flash = false) { const g = this.ledG; if (!g) return; const W = 2048; g.fillStyle = c1; g.fillRect(0, 0, W, 64); g.fillStyle = c2; g.font = '900 50px "Night", Impact'; g.textBaseline = 'middle'; const n = words.length, step = W / (n * 2); for (let i = 0; i < n * 2; i++) { g.textAlign = 'center'; g.fillStyle = c2; g.fillText(words[i % n], step * (i + .5), 35); g.fillStyle = flash ? '#fff' : '#ff8a1f'; g.fillRect(step * i - 4, 14, 8, 36) } this.ledT.needsUpdate = true; this.ledSp = flash ? .16 : .02 }
  screen({ title = '16-0', big = '', sub = '', c1 = '#ff8a1f', c2 = '#ff2e55' }) { const g = this.scrG; if (!g) return; const l = g.createLinearGradient(0, 0, 640, 360); l.addColorStop(0, c1); l.addColorStop(1, c2); g.fillStyle = '#0a0f2c'; g.fillRect(0, 0, 640, 360); g.fillStyle = l; g.beginPath(); g.moveTo(0, 0); g.lineTo(640, 0); g.lineTo(640, big ? 90 : 360); g.lineTo(0, big ? 120 : 360); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${big ? 64 : 190}px "Night", Impact`; g.fillText(title, 320, big ? 54 : 190, 600); if (big) { g.font = '900 170px "Night", Impact'; g.fillText(big, 320, 215, 610); g.font = '800 46px "Night", Impact'; g.fillStyle = '#ffd23f'; g.fillText(sub, 320, 322, 600) } this.scrT.needsUpdate = true }
  particles() {
    const n = this.pN = this.q === 'low' ? 420 : 900, g = new THREE.BufferGeometry(); this.pt = { p: new Float32Array(n * 3), v: new Float32Array(n * 3), c: new Float32Array(n * 3), s: new Float32Array(n), life: new Float32Array(n), max: new Float32Array(n), k: new Float32Array(n), i: 0 }
    g.setAttribute('position', new THREE.BufferAttribute(this.pt.p, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.pt.c, 3)); g.setAttribute('s', new THREE.BufferAttribute(this.pt.s, 1)); g.setAttribute('k', new THREE.BufferAttribute(this.pt.k, 1))
    this.pp = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: this.u.t, h: { value: 800 } }, vertexShader: 'attribute vec3 c; attribute float s,k; uniform float h,uT; varying vec3 vc; varying float vk; varying float r; void main(){ vc=c; vk=k; r=uT*6.+position.x*9.; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=s*h/-m.z; }', fragmentShader: 'varying vec3 vc; varying float vk,r; void main(){ vec2 q=gl_PointCoord-.5; if(vk<.5){ float a=cos(r),b=sin(r); q=mat2(a,-b,b,a)*q; q.y/=max(.18,abs(sin(r*1.3))); if(abs(q.x)>.34||abs(q.y)>.24) discard; gl_FragColor=vec4(vc,1.);} else { float d=length(q); gl_FragColor=vec4(vc*(vk>1.5?1.:1.6),smoothstep(.5,.0,d)*(vk>1.5?.45:1.)); } }' })); this.pp.frustumCulled = false; this.scene.add(this.pp)
  }
  /** kind: 0 confetti, 1 spark, 2 dust */
  emit(kind, n, [x, y, z], { spread = 1, up = 5, vel = 3, size = .12, life = 2, cols = ['#ffd23f', '#ff2e55', '#2ec5ff', '#b8f23c', '#ff8a1f', '#fff'] } = {}) {
    const P = this.pt, c = new THREE.Color(); if (!P) return; if (this.q === 'low') n = Math.ceil(n / 2)
    for (let j = 0; j < n; j++) { const i = P.i = (P.i + 1) % this.pN, a = Math.random() * 6.283, v = vel * (.25 + Math.random()); P.p.set([x + (Math.random() - .5) * spread, y + (Math.random() - .5) * spread * .4, z + (Math.random() - .5) * spread], i * 3); if (kind === 1) { const e = Math.acos(2 * Math.random() - 1); P.v.set([Math.sin(e) * Math.cos(a) * v, Math.cos(e) * v + up, Math.sin(e) * Math.sin(a) * v], i * 3) } else P.v.set([Math.cos(a) * v, up * (.5 + Math.random() * .7), Math.sin(a) * v], i * 3); c.set(cols[Math.floor(Math.random() * cols.length)]); P.c.set([c.r, c.g, c.b], i * 3); P.s[i] = size * (.6 + Math.random() * .8); P.max[i] = P.life[i] = life * (.6 + Math.random() * .6); P.k[i] = kind }
  }
  firework(x, z) { const cols = [['#ffd23f', '#ff8a1f'], ['#2ec5ff', '#f6f7ff'], ['#ff2e55', '#ffd23f'], ['#b8f23c', '#f6f7ff']][Math.floor(Math.random() * 4)]; this.emit(1, 90, [x, 34 + Math.random() * 14, z], { spread: .5, up: 0, vel: 17, size: 1.1, life: 1.7, cols }) }
  setTrail(pts, op, col) { const a = this.trail.geometry.attributes.position, cam = this.cam.position, d = new THREE.Vector3(), s = new THREE.Vector3(); this.trail.visible = op > .01 && pts.length > 2; if (!this.trail.visible) return; for (let i = 0; i < this.trailN; i++) { const p = pts[Math.min(i, pts.length - 1)], q = pts[Math.min(i + 1, pts.length - 1)], w = .055 * (1 - i / this.trailN) + .004; d.subVectors(p, q); s.subVectors(cam, p).cross(d).normalize().multiplyScalar(w); if (!isFinite(s.x) || d.lengthSq() < 1e-9) s.set(0, 0, 0); a.setXYZ(i * 2, p.x + s.x, p.y + s.y, p.z + s.z); a.setXYZ(i * 2 + 1, p.x - s.x, p.y - s.y, p.z - s.z) } a.needsUpdate = true; this.trail.material.uniforms.op.value = op; if (col) this.trail.material.uniforms.col.value.set(col) }
  render(dt) {
    this.u.t.value += dt; this.u.lit.value += ((this.lit || 0) - this.u.lit.value) * Math.min(1, dt * .9); if (this.fans && this.gone !== this.goneNow) { this.goneNow += Math.max(-dt * .5, Math.min(dt * .07, this.gone - this.goneNow)); if (Math.abs(this.gone - this.goneNow) < .002) this.goneNow = this.gone; this.fans.count = Math.round(this.fanN * (1 - this.goneNow)) } if (this.ledT) this.ledT.offset.x += dt * (this.ledSp || .02); const P = this.pt
    if (P) { for (let i = 0; i < this.pN; i++) { if (P.life[i] <= 0) { P.s[i] = 0; continue } P.life[i] -= dt; const o = i * 3, k = P.k[i], dr = k === 0 ? 1.6 : k === 1 ? 1.1 : 2.4; P.v[o + 1] -= (k === 0 ? 3.4 : k === 1 ? 5 : .6) * dt; for (let e = 0; e < 3; e++) { P.v[o + e] *= 1 - Math.min(.9, dr * dt); P.p[o + e] += P.v[o + e] * dt } if (P.p[o + 1] < .02) { P.p[o + 1] = .02; P.v[o] = P.v[o + 2] = 0 } if (P.life[i] < .35) P.s[i] *= .93 } for (const n of ['position', 's', 'c', 'k']) this.pp.geometry.attributes[n].needsUpdate = true; this.pp.material.uniforms.h.value = this.r.domElement.height / (2 * Math.tan(this.cam.fov * Math.PI / 360)) }
    if (this.shake > .002) { // a knock that rolls and settles, not noise: waves at odd speeds, fading in real time
      const t = this.u.t.value, a = this.still ? 0 : this.shake, n = (p, q, r) => Math.sin(t * p) * .6 + Math.sin(t * q + 1.7) * .3 + Math.sin(t * r + 4.1) * .1
      this.cam.position.x += n(47, 71, 113) * a * .55; this.cam.position.y += n(53, 83, 127) * a * .55; this.cam.rotateZ(n(41, 67, 97) * a * .11); this.shake *= Math.exp(-dt * 6.5)
    }
    if (this.comp && !this.plain) this.comp.render(); else this.r.render(this.scene, this.cam)
  }
  /** The spot on the ground under a point of the screen: [x, z]. */
  groundAt(px, py, W, H) { const v = new THREE.Vector3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(this.cam).sub(this.cam.position), k = v.y < -1e-4 ? -this.cam.position.y / v.y : 400; return [this.cam.position.x + v.x * k, this.cam.position.z + v.z * k] }
  /** Draws the pitch side-on into a small box: only the given players, stumps and ball, so it costs little. box = [x, y from bottom, w, h] in CSS pixels. */
  inset(box, men, W, H) {
    const r = this.r, c = this.pc ??= new THREE.PerspectiveCamera(); if (!this.pcOn) { this.pcOn = true; c.layers.set(1); this.scene.traverse(o => { if (o.isLight || o.userData.pip) o.layers.enable(1) }); for (const g of [...this.sets.map(s => s.st[0].parent), this.ball]) g.traverse(o => o.layers.enable(1)) }
    const [x, y, w, h] = box; c.aspect = w / h; c.fov = 2 * Math.atan(11.9 / 27 / c.aspect) * 180 / Math.PI; c.near = 5; c.far = 140; c.position.set(25, 10, 0); c.lookAt(0, .7, 0); c.updateProjectionMatrix()
    const size = (a, k) => { a.root.scale.setScalar(k); a.root.updateMatrixWorld(true); a.mesh.skeleton.update() } // the bones must follow, or only the bat grows
    const s = men.map(a => { a.root.traverse(o => o.layers.enable(1)); const k = a.root.scale.x; size(a, k * 1.9); return k }), b = this.ball.scale.x; this.ball.scale.setScalar(4)
    const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(null); r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.setScissorTest(true); r.setClearColor('#2f7a35', 1); r.render(this.scene, c)
    r.setClearColor(0, 0); r.setScissorTest(false); r.setViewport(0, 0, W, H); r.shadowMap.autoUpdate = au; men.forEach((a, i) => size(a, s[i])); this.ball.scale.setScalar(b)
  }
  dispose() { this.scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { x.map?.dispose?.(); x.dispose() }) }); this.scene.environment?.dispose(); this.r.dispose(); const r = this.r; setTimeout(() => { if (!r.domElement.isConnected) r.forceContextLoss() }, 60) }
}
