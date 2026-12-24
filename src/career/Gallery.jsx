// Review tool for test links only (never on the live site): every story line as a picture.
// #scenes=1 shows season 1 as phone-sized frames, #scenes=1&p=2 the next page, #scene=0.3.pre.1 one line on its own.
import { useEffect, useState } from 'react'
import '../story/story.css'
import './career.css'
import { SEASONS, TROPHY, HEARTBREAK } from './script.js'
import { Cine, Choice } from './Career.jsx'
import { DEF, kitFor } from './core.js'
const Q = () => new URLSearchParams(location.hash.slice(1))
const who = q => ({ id: 'gallery', season: 0, beat: 0, heart: 50, fame: 30, honour: 50, flags: (q.get('f') || '').split(',').filter(Boolean), perks: [], cups: [], log: [], w: 0, l: 0, salt: 1, last: q.get('last') || 'won', p: { ...DEF, name: q.get('sex') === 'w' ? 'Asha Rane' : 'Arjun Rane', sex: q.get('sex') || 'm' } })
/** Every line in a season: [address, how it is staged]. */
function lines(s) {
  const out = []; SEASONS[s].beats.forEach((b, j) => { const add = (k, L) => (L || []).forEach((l, i) => out.push(`${s}.${j}.${k}.${i}`)); add('s', b.s); add('lines', b.lines); if (b.d) { out.push(`${s}.${j}.d.0`); b.d.o.forEach((_, i) => out.push(`${s}.${j}.o.${i}`)) } if (b.m) { for (const k of ['pre', 'mid', 'win', 'lose']) add(k, b.m[k]); if (b.m.midD) out.push(`${s}.${j}.midD.0`) } }); if (s === 9) out.push('T.0', 'T.1', 'T.2', 'H.0', 'H.1', 'H.2'); return out
}
function One({ at, q }) {
  const [s, j, k, i] = at.split('.'), c = who(q), stay = () => {}
  if (s === 'T' || s === 'H') return <Cine lines={s === 'T' ? TROPHY : HEARTBREAK} from={+j} c={c} bg={s === 'T' ? 'gold' : 'rain'} cup={s === 'T'} x={{ cup: 'World Cup', opp: 'Australia' }} onDone={stay} all />
  const b = SEASONS[s].beats[j]; c.season = +s
  if (k === 'd' || k === 'midD') return <Choice d={k === 'd' ? b.d : b.m.midD} c={c} onPick={stay} />
  if (k === 'o') return <Cine lines={[b.d.o[i].say]} c={c} bg="night" onDone={stay} all />
  return <Cine lines={b[k] || b.m[k]} from={+i} c={c} all bg={b.bg || { pre: b.m?.village ? 'street' : 'dressing', mid: 'stadium', win: 'stadium', lose: 'rain', lines: 'rain' }[k]} live={k === 'mid'} film={k === 's' && b.film && { lot: b.film === 2, kit: kitFor(c.p.team), foe: kitFor('Chennai Super Kings'), hero: c.p.name }} x={{ made: 24 }} onDone={stay} />
}
export default function Gallery() {
  const [q, setQ] = useState(Q); useEffect(() => { const f = () => setQ(Q()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  if (q.get('scene')) return <One key={q.toString()} at={q.get('scene')} q={q} />
  const s = Math.max(1, +q.get('scenes') || 1) - 1, n = +q.get('n') || 12, p = Math.max(1, +q.get('p') || 1), L = lines(s), w = +q.get('w') || 360, h = +q.get('h') || 740, z = +q.get('z') || .5, extra = ['f', 'last', 'sex'].filter(k => q.get(k)).map(k => `&${k}=${q.get(k)}`).join('')
  return <main style={{ background: '#111', color: '#fff', minHeight: '100vh', padding: 8, display: 'flex', flexWrap: 'wrap', gap: 8, font: '12px sans-serif' }}>{L.slice((p - 1) * n, p * n).map(a => <div key={a} style={{ width: w * z }}><div>{a} of {L.length}</div><div style={{ height: h * z, overflow: 'hidden' }}><iframe title={a} src={`/?g=1#scene=${a}${extra}`} style={{ border: 0, width: w, height: h, transform: `scale(${z})`, transformOrigin: '0 0' }} /></div></div>)}</main>
}
