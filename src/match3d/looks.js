// Turns a player's appearance sheet into body shape, hair, beard, headgear and a painted texture atlas.
import DATA from './looks.json'
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }
export const SKIN = ['#eec0a4', '#e5b092', '#d99f7b', '#c88a63', '#b2744d', '#965c3a', '#7c492c', '#643a24', '#50301f', '#40261a']
const HAIRC = { black: '#1b1512', brown: '#4a3020', dark: '#241a14', blond: '#c9a05a', red: '#9a4a22', grey: '#8d8a88', bleach: '#c08a3a', ginger: '#c25a1e', silver: '#c9ccd2', blue: '#2456d6', pink: '#d8407f', green: '#2f8a4a' }
const BUILD = { slim: { lean: .95 }, lean: { lean: .45 }, avg: {}, strong: { strong: .85 }, burly: { strong: .9, heavy: .55 }, heavy: { heavy: 1.15 } }
const FACE = { oval: {}, round: { round: .8 }, square: { square: .85 }, long: { long: .85 }, tri: { tri: .85 }, diamond: { diamond: .8 }, wide: { wide: .85 } }
const NOSE = { small: { nsmall: .8 }, avg: {}, broad: { nbroad: .8 }, long: { nlong: .8 }, hook: { nhook: .85 } }

/** The player you create in career mode. */
const MADE = new Set()
export const setLook = (name, row) => { DATA[name] = row; MADE.add(name) }
// Anyone still under 18 gets a plain, shared look, never a likeness. Take a name off after their 18th birthday.
const MINORS = new Set(['Vaibhav Suryavanshi'])
export function lookFor(name) {
  const minor = MINORS.has(name); const h = hash(minor ? 'young player' : name), row = ((minor ? `176|avg|5|oval|avg|short|black|none|${(DATA[name] || '').split('|')[8] || 'R'}|R|medium|0|` : DATA[name]) || `${174 + h % 16}|avg|${3 + h % 5}|oval|avg|short|black|${['none', 'stubble', 'short'][h % 3]}|R|R|medium|0|`).split('|')
  const [height, build, skin, face, nose, hair, hc, beard, bat, arm, bowl, number, extras = ''] = [...row], x = new Set(extras.split(',').filter(Boolean)), s = +skin
  const morphs = { ...BUILD[build], ...FACE[face], ...NOSE[nose] }
  const fem = x.has('w'); if (fem) { morphs.fem = 1; morphs.fbody = .75; for (const k of ['square', 'nbroad', 'strong', 'heavy']) if (morphs[k]) morphs[k] *= .5 }
  if (s >= 8) morphs.afr = .75; else if (s <= 3) morphs.eur = .6
  // Dress: long sleeves, shoe and pad colours, so no two players look cloned.
  const long = x.has('armsleeve') || h % 5 === 0, shoe = ['#f4f6fb', '#f4f6fb', '#ff4d2e', '#c9f23c', '#23262f', '#2ec5ff'][(h >>> 7) % 6]
  // A small personal offset so team-mates with similar sheets still differ.
  if (!MADE.has(name)) {
    for (const k in { ...FACE[face], ...NOSE[nose] }) morphs[k] *= 1.3
    const r = i => ((Math.imul(h ^ i * 0x9e3779b1, 2654435761) >>> 8) % 1000) / 500 - 1; for (let i = 1; i < 7; i++) morphs['x' + i] = r(i) * (fem ? .45 : i === 4 ? .7 : .95) // jaw, nose, lips, eyes, cheeks, skull
    if (h % 7 < 2 && !fem) morphs.old = .25 + (h >>> 5) % 50 / 100
  } else for (const k in { ...FACE[face], ...NOSE[nose], ...BUILD[build] }) morphs[k] *= BUILD[build]?.[k] ? 1.4 : 1.6 // a created face shows exactly what was picked
  return { name, fem, long, shoe, height: +height, scale: Math.max(.9, Math.min(1.13, +height / 182)), skin: SKIN[s - 1] || SKIN[4], skinN: s, face, nose, build, made: MADE.has(name), morphs, hair, hairColour: HAIRC[hc] || HAIRC.black, beard, bat, arm, bowl, number: +number || 1 + h % 98, x, tattoo: x.has('tattoos') }
}

const HAIR_PART = { bald: null, buzz: 'buzz', short: 'short', side: 'side', quiff: 'quiff', curly: 'curly', afro: 'afro', long: 'long', ponytail: 'ponytail', mohawk: 'mohawk', dreads: 'dreads', braids: 'braids', receding: 'receding', fade: 'fade', spiky: 'spiky', wavy: 'wavy', bun: 'bun', flow: 'flow', bob: 'bob', curls: 'curls', highpony: 'highpony', plait: 'plait', lowbun: 'lowbun', scarf: 'scarf' }
const BEARD_PART = { short: 'short', full: 'full', long: 'long', goatee: 'goatee', tache: 'tache', handlebar: 'handlebar', tachestubble: 'tache' }
/** role: 'bat' | 'field' | 'keep' | 'ump' */
export function partsFor(look, role, { helmet = true, lo = false } = {}) {
  const s = lo ? '_lo' : '', P = ['head', 'arms', 'jersey', 'trousers', 'shoes', 'collar', 'eyes'].filter(k => k !== 'collar' || look.hair !== 'scarf').map(k => k + s)
  let hatY = null, hide = ''; const wrap = look.hair === 'patka' || look.hair === 'turban'
  if (role === 'bat') { P.push('pads', 'gloves'); hide = 'hands'; if (helmet) { P.push('helmet'); hatY = 1.74 } else if (wrap) P.push(look.hair) }
  else if (role === 'ump') { P.push('hat'); hatY = 1.752 }
  else {
    if (role === 'keep') { P.push('pads', 'kgloves'); hide = 'hands' }
    if (wrap) P.push(look.hair + s); else if (look.x.has('bandana') || look.x.has('headband')) P.push('headband')
    else if (!['dreads', 'mohawk', 'afro', 'scarf'].includes(look.hair) || role === 'keep') { P.push('cap' + s); hatY = 1.752 }
  }
  if (look.x.has('shades') && role === 'field') P.push('shades')
  const h = HAIR_PART[look.hair]; if (h) P.push('hair_' + h + (role === 'keep' || (role === 'bat' && helmet) ? '_lo' : s)) // little of it shows under a helmet or behind the stumps
  const b = BEARD_PART[look.beard]; if (b) P.push('beard_' + b + s)
  // fit: hair pressed under headgear, trousers held by the pads. hide: skin nobody can see (hands in gloves, scalp under a hat).
  return { parts: P, hatY, hide, fit: { cap: hatY ? 1 : 0, tuck: P.includes('pads') ? 1 : 0 }, key: P.join() }
}

// ── Atlas ────────────────────────────────────────────────────────────────
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})` }
const rgb = hex => hex[0] === '#' ? [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) : hex.match(/\d+/g).map(Number), lum = c => { const [r, g, b] = rgb(c); return (r * .3 + g * .59 + b * .11) / 255 }, clamp8 = v => Math.max(0, Math.min(255, Math.round(v)))
/** Lighter or darker, with its own saturation, so skin shadows stay warm instead of going grey. */
const tone = (hex, k, sat = 1) => { const c = rgb(shade(hex, k)), m = c[0] * .3 + c[1] * .59 + c[2] * .11; return `rgb(${c.map(v => clamp8(m + (v - m) * sat)).join()})` }
const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => clamp8(v + (y[i] - v) * k)).join()})` }
const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
let masks = null, aoImg = null
export function setMasks(img, ao) {
  aoImg = ao; const T = img.height; masks = []
  for (let i = 0; i < img.width / T; i++) { const c = canvas(T), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, i * T, 0, T, T, 0, 0, T, T); const d = g.getImageData(0, 0, T, T); for (let p = 0; p < d.data.length; p += 4) { d.data[p + 3] = d.data[p]; d.data[p] = d.data[p + 1] = d.data[p + 2] = 255 } g.putImageData(d, 0, 0); masks.push(c) }
}
export function pattern(g, S, kit) {
  const { c1, c2, c3 = '#ffffff', pattern: p = 'panel' } = kit, H = S / 2; g.fillStyle = c1; g.fillRect(0, 0, S, H)
  const each = f => { for (const cx of [.25, .75]) f(cx * S) }
  if (p === 'fade') { const l = g.createLinearGradient(0, H * .35, 0, H); l.addColorStop(0, c1); l.addColorStop(1, c2); g.fillStyle = l; g.fillRect(0, H * .35, S, H) }
  if (p === 'stripes') { g.fillStyle = c2; for (let i = 0; i < 16; i++) g.fillRect(i / 16 * S + S * .012, 0, S * .018, H) }
  if (p === 'hoops') { g.fillStyle = c2; for (let i = 1; i < 6; i++) g.fillRect(0, H * (.1 + i * .16), S, H * .055) }
  if (p === 'slash') each(x => { g.fillStyle = c2; g.beginPath(); g.moveTo(x - S * .17, H * .18); g.lineTo(x - S * .07, H * .12); g.lineTo(x + S * .17, H * .86); g.lineTo(x + S * .07, H * .905); g.fill() })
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
  // Face: warm base, painted light and creases, then stubble, brows and lids
  const F = S / 2, fx = X(.5), fw = X(.42), dark = look.skinN > 6, h = hash(look.name), t0 = canvas(F), q0 = t0.getContext('2d')
  const layer = (i, col, a, bl) => { q0.globalCompositeOperation = 'source-over'; q0.clearRect(0, 0, F, F); if (bl) q0.filter = `blur(${bl}px)`; q0.drawImage(masks[i], 0, 0, F, F); q0.filter = 'none'; q0.globalCompositeOperation = 'source-in'; q0.fillStyle = col; q0.fillRect(0, 0, F, F); g.globalAlpha = a; g.drawImage(t0, 0, 0, F, F, fx, X(.5), fw, F); g.globalAlpha = 1 }
  g.fillStyle = sk; g.fillRect(fx, X(.5), X(.5), F)
  if (masks) {
    layer(9, tone(sk, -.16, 1.12), .55); layer(6, tone(sk, dark ? .20 : .34, .95), dark ? .55 : .60, F / 120); layer(5, dark ? tone(sk, -.18, 1.35) : tone(sk, -.10, 1.75), dark ? .42 : .55, F / 90); layer(4, tone(sk, dark ? -.62 : -.55, 1.25), .80, F / 300)
    layer(2, look.fem ? tone(sk, -.18, 2.1) : dark ? tone(sk, -.16, 1.25) : tone(sk, -.17, 1.7), look.fem ? .9 : .78); layer(7, tone(sk, -.80, 1.3), .85)
    const hc = look.hairColour; layer(3, hc, look.hair === 'bald' ? .16 : look.hair === 'scarf' ? .1 : .92)
    // A clean-shaven man still has a faint cool shadow; stubble is hair colour broken into dots.
    const bs = look.fem ? 0 : { none: dark ? .10 : .13, stubble: .74, tachestubble: .66, short: .92, full: .95, long: .95, goatee: .34, tache: .20, handlebar: .24 }[look.beard] ?? .1; layer(1, look.beard === 'none' ? mix(hc, sk, .25) : hc, bs)
    const brow = hc === HAIRC.bleach || hc === HAIRC.silver || look.hair === 'bald' ? '#1d1511' : hc === HAIRC.blond ? '#8a6636' : ['#2456d6', '#d8407f', '#2f8a4a'].includes(hc) ? '#241a14' : shade(hc, -.1); const bi = look.fem ? 0 : (h >>> 11) % 2 * 10; layer(bi, brow, .70 + (h >>> 9) % 5 * .07)
    layer(8, tone(sk, -.62, 1.1), look.fem ? .75 : .45, look.fem ? 0 : F / 280); if (look.fem) layer(8, '#120b09', .45)
    if (look.x.has('zinc')) { g.fillStyle = 'rgba(255,255,255,.88)'; for (const x of [.683, .737]) { g.beginPath(); g.ellipse(X(x), X(.7295), X(.0125), X(.0055), 0, 0, 7); g.fill() } }
  }
  if (aoImg) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = .85; g.drawImage(aoImg, 0, 0, aoImg.width * .92, aoImg.height, 0, 0, X(.92), S); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
  // Colour cells: a main colour on top and a second one below (see cell_uv in cricketer.py)
  const cell = (i, a, b = a) => { const x = X(.92 + .04 * (i >> 3)), y = X(.5 + .0625 * (i % 8)), w = X(.0402), h = X(.0628); g.fillStyle = a; g.fillRect(x, y, w, h); if (b !== a) { g.fillStyle = b; g.fillRect(x, y + h / 2, w, h / 2) } }
  const cap = K.cap || K.c1, white = '#f1f0ec', hc = look.hairColour, steel = '#c9d0da', hands = tone(sk, -.04, 1.05)
  ;[[hands, tone(sk, .25, .8)], [hc], [wht ? '#23252c' : look.shoe, wht ? '#3a3d47' : lum(look.shoe) > .55 ? K.c1 : '#f4f6fb'], [wht ? '#17181c' : '#eceef2', wht ? '#17181c' : shade(K.c2, -.25)], [cap], [wht ? '#333' : K.c2], [wht ? '#d9d4c6' : K.c2, white], [look.long && !wht ? shade(K.c1, -.12) : hands], [white], [K.helmet || shade(cap, -.10)], [steel, '#14161c'], [K.pads || white, K.c1], [shade(K.pads || white, -.16), '#2a2d36'], [K.gloves || white, K.c1], [K.c2, shade(K.gloves || white, -.12)], [hc === HAIRC.bleach ? '#7d5426' : hc, tone(sk, -.86, 1.2)]].forEach((v, i) => cell(i, ...v))
  if (role === 'keep') { cell(13, K.c2); cell(14, K.c1) }
  // Eye: soft white, limbal ring, iris with depth, lid shadow and one catch-light
  { const x0 = X(.96), y0 = X(.5), cw = X(.0402), ch = X(.0628), ex = X(.98), ey = X(.53125), r = X(.0082), ry = r * 1.5625, iris = look.skinN < 4 ? ['#5f86a6', '#6d8a6a', '#5a3d25', '#7a5a38'][(h >>> 3) % 4] : look.skinN < 6 ? ['#4a2d18', '#5e3d20', '#3a2414'][(h >>> 3) % 3] : '#2c1a10', E = (k, col, dy = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(ex, ey + dy, r * k, ry * k, 0, 0, 7); g.fill() }
    g.save(); g.beginPath(); g.rect(x0, y0, cw, ch); g.clip(); g.fillStyle = dark ? '#e6ddd2' : '#ece7e1'; g.fillRect(x0, y0, cw, ch); let l = g.createRadialGradient(ex, ey, r * .9, ex, ey, r * 2.4); l.addColorStop(0, 'rgba(190,120,100,0)'); l.addColorStop(1, 'rgba(170,90,75,.55)'); g.fillStyle = l; g.fillRect(x0, y0, cw, ch)
    E(1.04, 'rgba(20,12,8,.55)'); E(.96, shade(iris, -.45)); E(.84, iris); E(.62, shade(iris, .18), ry * .12); E(.44, '#060404')
    l = g.createLinearGradient(0, ey - ry * 1.05, 0, ey + ry * .3); l.addColorStop(0, 'rgba(25,12,8,.78)'); l.addColorStop(.45, 'rgba(25,12,8,.28)'); l.addColorStop(1, 'rgba(25,12,8,0)'); g.fillStyle = l; g.fillRect(x0, y0, cw, ch)
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(ex + r * .30, ey - ry * .30, r * .17, ry * .17, 0, 0, 7); g.fill(); g.restore() }
  if (look.tattoo) { const x = X(.92), y = X(.5), w = X(.04), h = X(.0625); g.fillStyle = shade(sk, -.30); g.fillRect(x, y, w, h / 2) }
  return c
}
export const PATTERNS = ['panel', 'fade', 'slash', 'chest', 'stripes', 'hoops', 'shards', 'rays']
export const patternFor = name => PATTERNS[hash(name) % PATTERNS.length]
