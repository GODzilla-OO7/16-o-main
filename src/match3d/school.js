// A small-town school ground: the school building behind one end, a low wall all round, trees, houses, and children sitting on the wall.
import * as THREE from 'three'
/** Adds the place to the scene and returns seat positions [x, y, z, ...] for the children watching. */
export function school(sc, nt) {
  const mats = {}, M = (c, x = {}) => mats[c + JSON.stringify(x)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: .92, envMapIntensity: .4, ...x }), geo = new THREE.BoxGeometry(1, 1, 1), sets = {}
  // Boxes of one colour are drawn together, so the whole town costs a handful of draws.
  const box = (w, h, d, c, x, y, z, ry = 0) => (sets[c] ||= []).push([w, h, d, x, y, z, ry]); let s = 13; const r = () => (s = s * 16807 % 2147483647) / 2147483647
  // Ground beyond the boundary
  const g = new THREE.Mesh(new THREE.RingGeometry(70, 260, 64, 1), M('#a5794a')); g.rotation.x = -Math.PI / 2; g.position.y = -.03; sc.add(g)
  // The school, two floors, behind the bowler's end
  const z = -86; box(88, 13, 9, '#e6c981', 0, 6.5, z); box(88.4, 3, 9.4, '#2f7f8c', 0, 1.5, z); box(90, .7, 11.5, '#b9503a', 0, 13.3, z); box(88.6, .5, 11, '#f3e6c4', 0, 6.8, z + .8); box(14, 5, 9.6, '#e6c981', 0, 15.5, z); box(15, .7, 10.6, '#b9503a', 0, 18.2, z)
  for (let i = -10; i <= 10; i++) for (const y of [3.6, 9.8]) { if (Math.abs(i) < 1 && y < 5) continue; box(2.3, 2.9, .3, '#23323d', i * 4.05, y, z + 4.65); box(2.7, .3, .5, '#f3e6c4', i * 4.05, y + 1.65, z + 4.7) } for (let i = -11; i < 11; i++) box(.55, 13, .8, '#f3e6c4', i * 4.05 + 2, 6.5, z + 5.2); box(4, 5.4, .4, '#6b3f22', 0, 2.7, z + 4.9)
  // Boundary wall, half painted, with a gap for the gate
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2, x = Math.sin(a) * 78, q = Math.cos(a) * 78; if (q < -70) continue; if (i === 6 || i === 7) continue; box(7.8, 1.5, .4, i % 9 < 5 ? '#dcd2ba' : '#c9b58e', x, .75, q, a); box(7.8, .2, .6, '#b9503a', x, 1.6, q, a) }
  // Houses behind the wall
  for (let i = 0; i < 46; i++) { const a = .55 + i / 46 * 5.2 + r() * .06, R = 100 + r() * 46, h = 5 + r() * 9, x = Math.sin(a - Math.PI + .1) * R, q = Math.cos(a - Math.PI + .1) * R; if (q < -74 && Math.abs(x) < 60) continue; const c = ['#d8a27a', '#cfc3a8', '#7fa9a8', '#d98f86', '#e2cd9a', '#a9b7c9'][Math.floor(r() * 6)], w = 8 + r() * 9, d = 8 + r() * 6; box(w, h, d, c, x, h / 2, q, a); box(w + .6, .5, d + .6, '#8a5a48', x, h, q, a); if (r() < .5) box(1.6, 1.5, 1.6, '#22262e', x, h + 1.2, q, a) }
  // Benches and a water tank by the building, bicycles as simple frames
  for (const x of [-30, -24, 24, 30]) { box(4.4, .16, .9, '#7a4f2c', x, .8, -73.5); box(.2, .8, .8, '#5c3a20', x - 1.8, .4, -73.5); box(.2, .8, .8, '#5c3a20', x + 1.8, .4, -73.5) } box(5, 3.2, 5, '#c9b58e', 42, 1.6, -74); box(4, 2.6, 4, '#22262e', 42, 4.5, -74)
  const o = new THREE.Object3D(); for (const c in sets) { const I = new THREE.InstancedMesh(geo, M(c), sets[c].length); sets[c].forEach(([w, h, d, x, y, q, ry], i) => { o.position.set(x, y, q); o.rotation.set(0, ry, 0); o.scale.set(w, h, d); o.updateMatrix(); I.setMatrixAt(i, o.matrix) }); I.frustumCulled = false; sc.add(I) }
  // Trees
  const T = []; for (let i = 0; i < 30; i++) { const a = r() * 6.28, R = 81 + r() * 12, x = Math.sin(a) * R, q = Math.cos(a) * R; if (q < -66 && Math.abs(x) < 50) continue; T.push([x, q, 4 + r() * 4]) } T.push([-52, -70, 9], [54, -68, 8])
  const tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(.35, .55, 1, 7), M('#5f4129'), T.length), lf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M('#4f7d33', { flatShading: true }), T.length * 3); T.forEach(([x, q, h], i) => { o.rotation.set(0, i, 0); o.position.set(x, h / 2, q); o.scale.set(1, h, 1); o.updateMatrix(); tr.setMatrixAt(i, o.matrix); for (let k = 0; k < 3; k++) { const R = h * (.55 - k * .08); o.position.set(x + (k - 1) * h * .32, h + (k % 2) * h * .28, q + (k === 1 ? h * .2 : 0)); o.scale.set(R, R * .8, R); o.updateMatrix(); lf.setMatrixAt(i * 3 + k, o.matrix) } }); tr.frustumCulled = lf.frustumCulled = false; sc.add(tr, lf)
  // Name of the school over the door
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const q = c.getContext('2d'); q.fillStyle = '#7a2418'; q.fillRect(0, 0, 1024, 96); q.fillStyle = '#f7e9bf'; q.font = '800 62px "Barlow Condensed", Impact, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('MODEL SCHOOL, KESARPUR', 512, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const b = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.1), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); b.position.set(0, 11.9, z + 5.9); sc.add(b)
  // Children: on the wall, on the benches, and along the corridor upstairs
  const P = []; for (let i = 0; i < 150; i++) { const a = -1.9 + r() * 3.8; P.push(Math.sin(a) * 77.4, 1.0 + r() * .1, Math.cos(a) * 77.4) } for (let i = 0; i < 46; i++) P.push(-40 + r() * 80, .1, -74.5 - r() * 3); for (let i = 0; i < 50; i++) P.push(-42 + r() * 84, 7.2, z + 6.1)
  return new Float32Array(P)
}
