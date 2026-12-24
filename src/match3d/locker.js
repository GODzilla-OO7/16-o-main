// Coins, kits and match settings, kept on the device.
import { patternFor } from './looks.js'
import { teamStyle } from '../ui/teams.js'
export const KITS = [
  { id: 'volt', name: 'Volt', price: 0, c1: '#1d46b4', c2: '#ff8a1f', c3: '#ffffff', pattern: 'slash', ink: '#ffffff' },
  { id: 'lime', name: 'Limelight', price: 0, c1: '#0f7a4f', c2: '#b8f23c', c3: '#ffffff', pattern: 'chest', ink: '#ffffff' },
  { id: 'flare', name: 'Flare', price: 400, c1: '#e8294a', c2: '#ffd23f', c3: '#ffffff', pattern: 'rays', ink: '#ffffff' },
  { id: 'midnight', name: 'Midnight', price: 700, c1: '#141a3c', c2: '#2ec5ff', c3: '#ffffff', pattern: 'shards', ink: '#ffffff' },
  { id: 'coral', name: 'Coral Reef', price: 1000, c1: '#ff6f5e', c2: '#0fb5ae', c3: '#fff3dc', pattern: 'fade', ink: '#ffffff' },
  { id: 'royal', name: 'Purple Reign', price: 1500, c1: '#5a1fb0', c2: '#ffd23f', c3: '#ffffff', pattern: 'panel', ink: '#ffffff' },
  { id: 'retro', name: 'Retro 92', price: 2200, c1: '#0b5fa8', c2: '#f04e98', c3: '#ffffff', pattern: 'hoops', ink: '#ffffff' },
  { id: 'ice', name: 'Whiteout', price: 3000, c1: '#eef2ff', c2: '#2ec5ff', c3: '#1238d6', pattern: 'shards', ink: '#0a0f2c' },
  { id: 'gold', name: 'Sixteen-Nil Gold', price: 6000, c1: '#c98a10', c2: '#1a1330', c3: '#ffe9a8', pattern: 'rays', ink: '#fff6d8' },
]
export const TRAILS = [{ id: 'chalk', name: 'Chalk', price: 0, col: '#ffe2b0' }, { id: 'comet', name: 'Comet', price: 500, col: '#2ec5ff' }, { id: 'acid', name: 'Acid', price: 1200, col: '#b8f23c' }, { id: 'rose', name: 'Rose', price: 2000, col: '#ff4fa0' }]
const DEF = { coins: 0, owned: ['volt', 'lime', 'chalk'], kit: 'volt', trail: 'chalk', best: 0, seenBat: 0, seenBowl: 0, set: { stadium: 'crown', time: 'night', pitch: 'flat', mow: 'stripes', crowd: 1, difficulty: 'normal', overs: 20, play: 2, quality: 'auto', helmet: true, field: 'balanced', replays: true, motion: true, sense: 1, flick: true, reverse: false, air: false, left: false, own: null, ring: true, map: true, cal: {} } }
const KEY = 'm3-locker'
let S = null
export function locker() { if (!S) { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); S = { ...DEF, ...v, set: { ...DEF.set, ...v.set } } } catch { S = structuredClone(DEF) }
  if (S.set.calV !== 2) S.set = { ...S.set, calV: 2, cal: { ...S.set.cal, motion: undefined } }   // phone swings are measured differently now, so what was learned before does not fit
} return S }
export function saveLocker(p) { S = { ...locker(), ...p, set: { ...locker().set, ...(p.set || {}) } }; try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { /* private window */ } return S }
export const userKit = () => KITS.find(k => k.id === locker().kit) || KITS[0]
export const trailCol = () => (TRAILS.find(t => t.id === locker().trail) || TRAILS[0]).col
const far = (a, b) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), [x, y] = [p(a), p(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) }
export function oppKit(name, mine = userKit()) { const t = teamStyle(name), k = { c1: t.c1, c2: t.c2, c3: '#ffffff', ink: t.ink === '#fff' ? '#ffffff' : t.ink, pattern: patternFor(name) }; return far(k.c1, mine.c1) < 90 ? { ...k, c1: k.c2, c2: k.c1, ink: '#ffffff' } : k }
export const DIFF = { easy: { ease: 1.35, flight: .52, ai: -10, name: 'Easy' }, normal: { ease: 1.05, flight: .62, ai: 0, name: 'Normal' }, hard: { ease: .82, flight: .74, ai: 7, name: 'Hard' } }
