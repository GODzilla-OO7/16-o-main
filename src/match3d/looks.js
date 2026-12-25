// Turns a player's appearance sheet into body shape, hair, beard, headgear and a painted texture atlas.
import DATA from './looks.json'
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
export const SKIN = ['#eec0a4', '#e5b092', '#d99f7b', '#c88a63', '#b2744d', '#965c3a', '#784529', '#5b331e', '#442517', '#331b11']
const HAIRC = { black: '#15110f', brown: '#4a3020', dark: '#241a14', blond: '#c9a05a', red: '#9a4a22', grey: '#8d8a88', bleach: '#c08a3a', ginger: '#c25a1e', silver: '#c9ccd2', blue: '#2456d6', pink: '#d8407f', green: '#2f8a4a' }
const BUILD = { slim: { lean: .95 }, lean: { lean: .45 }, avg: {}, strong: { strong: .85 }, burly: { strong: .9, heavy: .55 }, heavy: { heavy: 1.15 } }
const FACE = { oval: {}, round: { round: .8 }, square: { square: .85 }, long: { long: .85 }, tri: { tri: .85 }, diamond: { diamond: .8 }, wide: { wide: .85 } }
const NOSE = { small: { nsmall: .8 }, avg: {}, broad: { nbroad: .8 }, long: { nlong: .8 }, hook: { nhook: .85 } }

/** The player you create in career mode. */
const MADE = new Set()
export const setLook = (name, row) => { DATA[name] = row; MADE.add(name) }
/** The sheet of somebody the game already knows, or nothing. */
export const known = name => MADE.has(name) ? null : DATA[name]
export function lookFor(name) {
  const h = hash(name), row = (DATA[name] || `${174 + h % 16}|avg|${3 + h % 5}|oval|avg|short|black|${['none', 'stubble', 'short'][h % 3]}|R|R|medium|0|`).split('|')
  const [height, build, skin, face, nose, hair, hc, beard, bat, arm, bowl, number, extras = ''] = [...row], x = new Set(extras.split(',').filter(Boolean)), s = +skin
  const morphs = { ...BUILD[build], ...FACE[face], ...NOSE[nose] }
  const fem = x.has('w'); if (fem) { morphs.fem = 1; morphs.fbody = .75; for (const k of ['square', 'nbroad', 'strong', 'heavy']) if (morphs[k]) morphs[k] *= .5 }
  if (s >= 8) morphs.afr = .75; else if (s <= 3) morphs.eur = .6
  // Dress: long sleeves, shoe and pad colours, so no two players look cloned.
  const long = x.has('armsleeve') || h % 5 === 0, shoe = ['#f4f6fb', '#f4f6fb', '#ff4d2e', '#c9f23c', '#23262f', '#2ec5ff'][(h >> 7) % 6]
  // A small personal offset so team-mates with similar sheets still differ.
  if (!MADE.has(name)) { const j = ['wide', 'long', 'nbroad', 'nlong', 'square', 'tri'][h % 6]; morphs[j] = (morphs[j] || 0) + .12 + (h >> 5) % 20 / 100 } else for (const k in { ...FACE[face], ...NOSE[nose], ...BUILD[build] }) morphs[k] *= BUILD[build]?.[k] ? 1.4 : 1.6 // a created face shows exactly what was picked
  return { name, fem, long, shoe, height: +height, scale: Math.max(.9, Math.min(1.13, +height / 182)), skin: SKIN[s - 1] || SKIN[4], skinN: s, morphs, hair, hairColour: HAIRC[hc] || HAIRC.black, beard, bat, arm, bowl, number: +number || 1 + h % 98, x, tattoo: x.has('tattoos') }
}

const HAIR_PART = { bald: null, buzz: 'buzz', short: 'short', side: 'side', quiff: 'quiff', curly: 'curly', afro: 'afro', long: 'long', ponytail: 'ponytail', mohawk: 'mohawk', dreads: 'dreads', braids: 'braids', receding: 'receding', fade: 'fade', spiky: 'spiky', wavy: 'wavy', bun: 'bun', flow: 'flow', bob: 'bob', curls: 'curls', highpony: 'highpony', plait: 'plait', lowbun: 'lowbun', scarf: 'scarf' }
const BEARD_PART = { short: 'short', full: 'full', long: 'long', goatee: 'goatee', tache: 'tache', handlebar: 'handlebar', tachestubble: 'tache' }
/** role: 'bat' | 'field' | 'keep' | 'ump' */
export function partsFor(look, role, { helmet = true, lo = false } = {}) {
  const s = lo ? '_lo' : '', P = ['head', 'arms', 'jersey', 'trousers', 'shoes', 'collar'].map(k => k + s); P.push('eyes')
  let hatY = null; const wrap = look.hair === 'patka' || look.hair === 'turban'
  if (role === 'bat') { P.push('pads', 'gloves'); if (helmet) { P.push('helmet'); hatY = 1.74 } else if (wrap) P.push(look.hair) }
  else if (role === 'ump') { P.push('hat'); hatY = 1.752 }
  else {
    if (role === 'keep') P.push('pads', 'kgloves')
    if (wrap) P.push(look.hair); else if (look.x.has('bandana') || look.x.has('headband')) P.push('headband')
    else if (!['dreads', 'mohawk', 'afro'].includes(look.hair) || role === 'keep') { P.push('cap'); hatY = 1.752 }
  }
  if (look.x.has('shades') && role === 'field') P.push('shades')
  const h = HAIR_PART[look.hair]; if (h) P.push('hair_' + h)
  const b = BEARD_PART[look.beard]; if (b) P.push('beard_' + b)
  return { parts: P, hatY, key: P.join() }
}

// ── Atlas ────────────────────────────────────────────────────────────────
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})` }
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
let masks = null, aoImg = null
export function setMasks(img, ao) {
  aoImg = ao; const T = img.height; masks = []
  for (let i = 0; i < 6; i++) { const c = canvas(T), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, i * T, 0, T, T, 0, 0, T, T); const d = g.getImageData(0, 0, T, T); for (let p = 0; p < d.data.length; p += 4) { d.data[p + 3] = d.data[p]; d.data[p] = d.data[p + 1] = d.data[p + 2] = 255 } g.putImageData(d, 0, 0); masks.push(c) }
}
function pattern(g, S, kit) {
  const { c1, c2, c3 = '#ffffff', pattern: p = 'panel' } = kit, H = S / 2; g.fillStyle = c1; g.fillRect(0, 0, S, H)
  const each = f => { for (const cx of [.25, .75]) f(cx * S) }
  if (p === 'fade') { const l = g.createLinearGradient(0, H * .35, 0, H); l.addColorStop(0, c1); l.addColorStop(1, c2); g.fillStyle = l; g.fillRect(0, H * .35, S, H) }
  if (p === 'stripes') { g.fillStyle = c2; for (let i = 0; i < 16; i++) g.fillRect(i / 16 * S + S * .012, 0, S * .018, H) }
  if (p === 'hoops') { g.fillStyle = c2; for (let i = 1; i < 6; i++) g.fillRect(0, H * (.1 + i * .16), S, H * .055) }
  if (p === 'slash') each(x => { g.fillStyle = c2; g.beginPath(); g.moveTo(x - S * .17, H * .18); g.lineTo(x - S * .07, H * .12); g.lineTo(x + S * .17, H * .86); g.lineTo(x + S * .07, H * .92); g.fill() })
  if (p === 'chest') { g.fillStyle = c2; g.fillRect(0, H * .40, S, H * .16); g.fillStyle = c3; g.fillRect(0, H * .385, S, H * .015); g.fillRect(0, H * .56, S, H * .015) }
  if (p === 'shards') { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 60; i++) { const x = r() * S, y = H * (.45 + r() * .6), w = S * (.02 + r() * .06); g.globalAlpha = .35 + r() * .65; g.fillStyle = r() < .7 ? c2 : c3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y - w * 1.2); g.lineTo(x + w * .7, y + w); g.fill() } g.globalAlpha = 1 }
  if (p === 'rays') { g.fillStyle = c2; g.globalAlpha = .8; each(x => { for (let a = 0; a < 12; a += 2) { g.beginPath(); g.moveTo(x, H * .95); g.lineTo(x + Math.cos(Math.PI * (1 + a / 12)) * S * .25, H * .95 + Math.sin(Math.PI * (1 + a / 12)) * H); g.lineTo(x + Math.cos(Math.PI * (1 + (a + 1) / 12)) * S * .25, H * .95 + Math.sin(Math.PI * (1 + (a + 1) / 12)) * H); g.fill() } }); g.globalAlpha = 1 }
  // Side panels run under both arms on every kit.
  g.fillStyle = c2; for (const x of [0, .5, 1]) { g.beginPath(); g.moveTo((x - .012) * S, H * .30); g.lineTo((x + .012) * S, H * .30); g.lineTo((x + .040) * S, H); g.lineTo((x - .040) * S, H); g.fill() }
  g.fillStyle = shade(c1, -.3); g.fillRect(0, H * .905, S, H * .012)
}
export function paintAtlas({ look, kit, size = 1024, mirror = false, name = '', number = '', role = 'field' }) {
  const S = size, c = canvas(S), g = c.getContext('2d'), sk = look.skin, X = v => v * S
  const wht = role === 'ump'; const K = wht ? { c1: '#f2efe6', c2: '#c9463d', c3: '#222', pattern: 'plain', trousers: '#23262f', cap: '#efe9da' } : kit
  g.fillStyle = sk; g.fillRect(0, 0, S, S); pattern(g, S, K)
  const flipText = (x, y, f) => { g.save(); g.translate(x, y); g.scale(mirror ? -1.18 : 1.18, 1); f(); g.restore() }
  g.textAlign = 'center'; g.textBaseline = 'middle'; const ink = K.ink || '#ffffff', edge = shade(K.c1, -.45)
  const put = (t, px, y, x) => flipText(X(x), X(y), () => { g.font = `italic 900 ${px}px "Barlow Condensed", Impact, sans-serif`; g.lineJoin = 'round'; g.lineWidth = px * .14; g.strokeStyle = edge; g.strokeText(t, 0, 0); g.fillStyle = ink; g.fillText(t, 0, 0) })
  if (!wht) {
    let n = (name || '').split(' ').pop().toUpperCase(), px = S * .052; g.font = `italic 900 ${px}px "Barlow Condensed", Impact, sans-serif`; const w = g.measureText(n).width; if (w > S * .20) px *= S * .20 / w
    if (n) put(n, px, .128, .75); put(String(number), S * .165, .245, .75); put(String(number), S * .045, .165, .305)
    flipText(X(.25), X(.255), () => { g.font = `italic 900 ${S * .062}px "Barlow Condensed", Impact, sans-serif`; g.lineWidth = S * .008; g.strokeStyle = edge; const t = kit.sponsor || '16-0'; g.strokeText(t, 0, 0); g.fillStyle = ink; g.fillText(t, 0, 0) })
    g.save(); g.translate(X(.195), X(.165)); g.fillStyle = K.c2; g.beginPath(); g.moveTo(-S * .02, -S * .022); g.lineTo(S * .02, -S * .022); g.lineTo(S * .02, S * .008); g.lineTo(0, S * .026); g.lineTo(-S * .02, S * .008); g.fill(); g.restore()
  }
  // Sleeves, trousers with an outer stripe
  g.fillStyle = K.c1; g.fillRect(0, X(.5), X(.5), X(.22)); g.fillStyle = K.c2; g.fillRect(0, X(.655), X(.5), X(.065)); g.fillStyle = K.c3 || '#fff'; g.fillRect(0, X(.645), X(.5), X(.010))
  g.fillStyle = K.trousers || shade(K.c1, -.2); g.fillRect(0, X(.72), X(.5), X(.28)); g.fillStyle = K.c2; if (!wht) { g.fillRect(X(.25 * .75 - .012), X(.72), X(.024), X(.28)); g.fillRect(X(.25 + .25 * .25 - .012), X(.72), X(.024), X(.28)) }
  // Face
  const F = S / 2, fx = X(.5), fw = X(.42), layer = (i, col, a, bl) => { const t = canvas(F), q = t.getContext('2d'); if (bl) q.filter = `blur(${bl}px)`; q.drawImage(masks[i], 0, 0, F, F); q.filter = 'none'; q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, F, F); g.globalAlpha = a; g.drawImage(t, 0, 0, F, F, fx, X(.5), fw, F); g.globalAlpha = 1 }
  g.fillStyle = sk; g.fillRect(fx, X(.5), X(.5), F)
  if (masks) {
    const l = g.createLinearGradient(0, X(.62), 0, X(.98)); l.addColorStop(0, 'rgba(255,225,190,.12)'); l.addColorStop(1, 'rgba(60,20,10,.14)'); g.fillStyle = l; g.fillRect(fx, X(.5), fw, F)
    layer(5, look.skinN > 6 ? '#7a2f1c' : '#d2553f', look.skinN > 6 ? .22 : .26, F / 100); layer(4, shade(sk, -.62), .62, F / 260); layer(2, look.fem ? '#b3384a' : look.skinN > 6 ? shade(sk, -.28) : '#b65a50', look.fem ? .72 : .55)
    layer(3, look.hairColour, look.hair === 'bald' ? .10 : look.hair === 'scarf' ? .25 : .85)
    const bs = look.fem ? 0 : { none: .05, stubble: .50, tachestubble: .50, short: .72, full: .85, long: .85, goatee: .18, tache: .10, handlebar: .12 }[look.beard] ?? .1; layer(1, look.hairColour, bs)
    layer(0, look.hair === 'bald' || look.hairColour === HAIRC.bleach ? '#1d1511' : shade(look.hairColour, -.15), .95)
    if (look.x.has('zinc')) { g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(X(.67), X(.712), X(.03), X(.012)); g.fillRect(X(.72), X(.712), X(.03), X(.012)) }
  }
  if (aoImg) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .8; g.drawImage(aoImg, 0, 0, aoImg.width * .92, aoImg.height, 0, 0, X(.92), S); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
  // Flat colour cells
  const cell = (i, col) => { g.fillStyle = col; g.fillRect(X(.92 + .04 * (i >> 3)), X(.5 + .0625 * (i % 8)), X(.0402), X(.0628)) }
  const cap = K.cap || K.c1
  ;[shade(sk, -.05), look.hairColour, wht ? '#2a2c34' : look.shoe, K.c2, cap, wht ? '#333' : K.c2, wht ? '#d9d4c6' : K.c2, look.long && !wht ? shade(K.c1, -.12) : shade(sk, -.05), '#f7f5f0', K.helmet || shade(cap, -.12), role === 'field' ? '#101218' : '#9aa4b8', K.pads || '#f3f2ee', shade(K.pads || '#f3f2ee', -.22), K.gloves || '#f6f5f1', K.c2, look.hairColour === HAIRC.bleach ? '#7d5426' : look.hairColour].forEach((v, i) => cell(i, v))
  if (role === 'keep') { cell(13, K.c2); cell(14, K.c1) }
  const ex = X(.96) + X(.04) * .5, ey = X(.5) + X(.0625) * .5, r = X(.0088); g.fillStyle = look.skinN < 4 && hash(look.name) % 3 === 0 ? '#5f8fb0' : '#3a2416'; g.beginPath(); g.ellipse(ex, ey, r, r * 1.5, 0, 0, 7); g.fill(); g.fillStyle = '#080606'; g.beginPath(); g.ellipse(ex, ey, r * .5, r * .75, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(ex + r * .15, ey - r * .8, r * .35, r * .45)
  if (look.tattoo) { const x = X(.92), y = X(.5), w = X(.04), h = X(.0625); g.fillStyle = shade(sk, -.30); g.fillRect(x, y, w, h) }
  return c
}
export const PATTERNS = ['panel', 'fade', 'slash', 'chest', 'stripes', 'hoops', 'shards', 'rays']
export const patternFor = name => PATTERNS[hash(name) % PATTERNS.length]
