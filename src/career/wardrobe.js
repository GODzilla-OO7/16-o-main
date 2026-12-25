// What everyone wears, and what they hold.
import * as THREE from 'three'
import { setLook } from '../match3d/looks.js'
export const LOOK = { mum: 'Career Mum', dad: 'Career Dad', sami: 'Sami Career', dev: 'Dev Arora', dada: 'Dada Sen', tara: 'Tara Bose', ricky: 'Ricky Vance', kane: 'Victor Kane', rex: 'Rex Malik', zara: 'Zara Khan', doc: 'Doctor Iyer', raghav: 'Raghav Ballmaker', usha: 'Usha Nair', kabir: 'Kabir Suri', bala: 'Bala Murugan' }
const plain = (c1, c2, trousers) => ({ c1, c2, c3: c1, ink: c1, pattern: 'plain', sponsor: ' ', trousers })
const OWN = { me: plain('#d8d3c4', '#a89f88', '#3b4a63'), dad: plain('#6d6a55', '#4b4838', '#2f3340'), mum: plain('#c9486a', '#e6b84a', '#7a2f4a'), dev: plain('#7e2a26', '#5a1d1a', '#2b2f3d'), dada: plain('#e6e0d0', '#2f6a9a', '#6a6456'), tara: plain('#24477c', '#16305a', '#23242c'), ricky: plain('#e8e4f4', '#7a4ac0', '#20202a'), kane: plain('#15151d', '#7a1228', '#101016'), rex: plain('#3a3f4c', '#c8283c', '#23262f'), zara: plain('#8e1a34', '#4e0a1c', '#1c1c26'), doc: plain('#eef4f2', '#79c4b4', '#5aa89a'), sami: plain('#2f7a54', '#1c4a34', '#33363f'), raghav: plain('#b9a98a', '#7d1f1d', '#4a4038'), usha: plain('#1f6f73', '#e0a13a', '#1a3f44'), kabir: plain('#f4f4ee', '#1d3f8a', '#8a8f9c'), bala: plain('#f4f4ee', '#1d3f8a', '#8a8f9c') }
/** Cut of their own clothes, for a cast that has them. */
export const WEAR = { me: 'hoodie', mum: 'kurta', dad: 'shirt', dada: 'kurta', dev: 'shirt', tara: 'blouse', zara: 'blouse', kane: 'suit', ricky: 'suit', doc: 'coat', sami: 'hoodie', rex: 'shirt', raghav: 'kurta', usha: 'kurta', kabir: 'shirt', bala: 'shirt' }
const PLAY = new Set(['dressing', 'ground', 'rain', 'nets'])
/** Club or country kit where cricket happens, their own clothes everywhere else. */
export const outfit = (id, set, kits, own) => PLAY.has(set) && kits[id] ? { kit: kits[id], key: 'kit' } : { kit: own?.[id] || OWN[id] || OWN.me, key: 'own' }
/** Small things people hold, by pose. */
export function props(junk) {
  const M = (color, x = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .5, ...x }); junk.push(m); return m }, G = g => { junk.push(g); return g }
  const make = f => { const g = new THREE.Group(); f((geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(G(geo), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q }); g.visible = false; return g }
  return {
    phone: make(a => { a(new THREE.BoxGeometry(.074, .15, .012), M('#101218')); a(new THREE.PlaneGeometry(.066, .136), M('#9fc8ff', { emissive: '#7ab0ff', emissiveIntensity: .9 }), 0, 0, .0065) }),
    mic: make(a => { a(new THREE.CylinderGeometry(.014, .011, .19, 12), M('#15171e')); a(new THREE.SphereGeometry(.03, 14, 10), M('#3a3e4a', { roughness: .9 }), 0, .11, 0); a(new THREE.BoxGeometry(.06, .05, .06), M('#ffd23f'), 0, .055, 0) }),
    paper: make(a => { a(new THREE.BoxGeometry(.2, .28, .003), M('#f6f1e2', { roughness: 1 })); for (let i = 0; i < 6; i++) a(new THREE.BoxGeometry(.14, .006, .002), M('#8a8fa4'), -.01, .09 - i * .035, .002) }),
    ball: make(a => { a(new THREE.SphereGeometry(.05, 20, 14), M('#8e1b1b', { roughness: .35 })); const s = a(new THREE.TorusGeometry(.0505, .0035, 6, 40), M('#efe6d2')); s.rotation.y = .5 }),
    cup: make(a => { const g = M('#ffc83a', { metalness: .75, roughness: .25, emissive: '#7a4a00', emissiveIntensity: .35 }); a(new THREE.CylinderGeometry(.13, .05, .2, 24), g, 0, .12, 0); a(new THREE.CylinderGeometry(.03, .03, .09, 12), g, 0, -.02, 0); a(new THREE.CylinderGeometry(.08, .1, .06, 20), M('#1b1f3f'), 0, -.09, 0); for (const s of [-1, 1]) { const h = a(new THREE.TorusGeometry(.06, .012, 8, 18), g, s * .14, .13, 0); h.scale.y = 1.3 } }),
  }
}
export const HOLDS = { phone: 'phone', text: 'phone', mic: 'mic', hold: 'paper', cup: 'cup', stitch: 'ball', ball: 'ball' }
setLook('Raghav Ballmaker', '170|lean|6|long|avg|receding|grey|tache|R|R|medium|0|')
setLook('Usha Nair', '165|lean|6|oval|avg|lowbun|dark|none|R|R|medium|0|w')
setLook('Kabir Suri', '160|slim|3|oval|small|side|dark|none|R|R|medium|1|')
setLook('Bala Murugan', '158|slim|8|round|broad|curly|black|none|R|R|medium|5|')
