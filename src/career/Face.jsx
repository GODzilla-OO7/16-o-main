// A character's portrait. It is fetched before the scene needs it, tried again if it fails, and never leaves an empty space.
import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { FACES } from './stage.js'
import { row, kitFor } from './core.js'
const Preview = lazy(() => import('./Preview.jsx')), RIGHT = ['dev', 'kane', 'rex', 'ricky', 'tara', 'doc', 'veer', 'leela', 'brooks', 'faiz', 'isha', 'jai', 'dez'], art = who => `/art/cast/${who}.webp`, kept = new Map()
const fetchArt = src => { if (!kept.has(src)) { const i = new Image(); i.onerror = () => kept.delete(src); i.src = src; kept.set(src, i) } return kept.get(src) }
/** Keep every portrait in memory while the career is open, so a weak signal cannot hold one back. */
export const warmFaces = (list = FACES) => [...list.filter(w => w !== 'veer'), 'you'].forEach(w => fetchArt(art(w)))
/** Does this picture have anybody in it? A phone that lost its graphics saves a clear one, and it loads without an error. */
const blank = i => { try { const q = document.createElement('canvas'); q.width = 21; q.height = 27; const g = q.getContext('2d'); g.drawImage(i, 0, 0, 21, 27); const d = g.getImageData(0, 0, 21, 27).data; let n = 0; for (let p = 3; p < d.length; p += 4) if (d[p] > 40) n++; return n < 60 } catch { return false } }
const empty = src => new Promise(ok => { const i = new Image(); i.onerror = () => ok(true); i.onload = () => ok(blank(i)); i.src = src })
export default function Face({ who, c, inset }) {
  const list = who === 'me' || who === 'veer' ? [c.p.face_, art('you'), `${art('you')}?2`].filter(Boolean) : [art(who), `${art(who)}?2`], [k, setK] = useState(0), cls = inset ? 'st-inset' : `st-face ${RIGHT.includes(who) ? 'r' : ''}`
  if (k >= list.length) return <div className={`${cls} blank`} aria-hidden="true"><svg viewBox="0 0 70 90"><path d="M35 14a14 15 0 1 1 0 30 14 15 0 0 1 0-30zM4 90c0-26 12-40 31-40s31 14 31 40z" /></svg></div>
  const pic = <img src={list[k]} alt="" className={inset ? '' : cls} onError={() => setK(k + 1)} onLoad={e => blank(e.currentTarget) && setK(k + 1)} />
  return inset ? <span className={cls}>{pic}</span> : pic
}
/** Careers whose own portrait was never saved, or was saved empty, get a new one drawn quietly in the background. */
export function FixFace({ c, onFace }) {
  const [bad, setBad] = useState(false), snap = useRef(null), src = c.p.face_
  useEffect(() => { let live = true; if (!src) setBad(true); else empty(src).then(b => live && setBad(b)); return () => { live = false } }, [src])
  useEffect(() => { if (!bad) return; let n = 0; const t = setInterval(async () => { if (++n > 40) return clearInterval(t); const f = snap.current?.(); if (!f || await empty(f)) return; clearInterval(t); setBad(false); onFace(f) }, 700); return () => clearInterval(t) }, [bad]) // eslint-disable-line react-hooks/exhaustive-deps
  return bad ? <div className="cr-fix" aria-hidden="true"><Suspense fallback={null}><Preview row={row(c.p)} kit={kitFor(c.p.team)} name={c.p.name} no={c.p.no} close={0} snap={snap} /></Suspense></div> : null
}
