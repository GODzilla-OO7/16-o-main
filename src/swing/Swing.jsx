import { useEffect, useRef, useState } from 'react'
import './swing.css'

const cx = (...a) => a.filter(Boolean).join(' ')

/** Button. tone: orange (main), blue (second), white (quiet), gold (buy), off (locked). */
export function SwBtn({ tone = 'orange', big, sm, go, sub, className, children, ...p }) {
  return <button type="button" className={cx('sw-btn', `t-${tone}`, big && 'big', sm && 'sm', className)} {...p}>{go && <i className="sw-go" aria-hidden="true" />}<span>{children}{sub && <small>{sub}</small>}</span></button>
}

/** Any tilted panel. as="button" for one you can press. */
export function SwTile({ as: As = 'div', tone = 'navy', img, className, children, ...p }) {
  return <As className={cx('sw-tile', `t-${tone}`, className)} {...(As === 'button' ? { type: 'button' } : {})} {...p}>{img && <img src={img} alt="" />}{children}</As>
}

export const SwCoins = ({ n }) => <span className="sw-coins">{n.toLocaleString('en-IN')}</span>

export function SwStat({ name, value, note, tone = 'orange' }) {
  return <SwTile><div style={{ display: 'flex', justifyContent: 'space-between', gap: '.4rem' }}><b className="sw-num">{value}</b><div style={{ textAlign: 'right' }}><div className="sw-p">{name}</div>{note && <div className="sw-s">{note}</div>}</div></div><div className={cx('sw-bar', `t-${tone}`)}><i style={{ width: `${value}%` }} /></div></SwTile>
}

export function SwPick({ label, options, value, onChange }) {
  return <div className="sw-pick" role="radiogroup" aria-label={label}>{options.map(o => <button type="button" key={o} role="radio" aria-checked={o === value} className={cx('sw-btn', o === value ? 't-blue' : 't-off')} onClick={() => onChange(o)}>{o}</button>)}</div>
}

export const SwSwitch = ({ label, on, onChange }) => <button type="button" className="sw-switch" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />

export function SwStage({ hero, heroStyle, children, className }) {
  return <div className={cx('sw sw-stage', className)}><div className="sw-crowd" aria-hidden="true" />{hero && <img className="sw-hero" src={hero} alt="" style={heroStyle} />}<div style={{ position: 'relative' }}>{children}</div></div>
}

const BULBS = (() => { const o = []; for (let i = 0; i < 10; i++) o.push([`${i * 10}%`, 0]); for (let i = 0; i < 3; i++) o.push(['100%', `${i * 33}%`]); for (let i = 0; i < 10; i++) o.push([`${100 - i * 10}%`, '100%']); for (let i = 0; i < 3; i++) o.push([0, `${100 - i * 33}%`]); return o })()
const STEP = 57, DRAG = 72, THROW = .2, MOST = 3, // finger travel per row, how far a flick carries, most rows one flick can add
  near = d => { const v = Math.max(0, 1 - Math.abs(d)); return v * v * (3 - 2 * v) }

/**
 * The spinning menu. items: [{ id, name, info, tone }], value: chosen id.
 * Flick or drag to spin, tap a row to bring it in, tap the lit row (or press Enter) to open it.
 * onTick runs as each row passes, onLand when it stops: hang sound and the batter's shot on them.
 */
export function SwReel({ items, value, onChange, onOpen, onTick, onLand }) {
  const n = items.length, box = useRef(null), rows = useRef([]), cb = useRef({}), [hit, setHit] = useState(true)
  cb.current = { onChange, onOpen, onTick, onLand, items }
  const s = useRef({ x: Math.max(0, items.findIndex(i => i.id === value)), v: 0, to: null, drag: null, raf: 0, seen: 0 }).current
  const wrap = d => ((d % n) + n + n / 2) % n - n / 2

  const paint = () => {
    const spd = Math.min(1, Math.abs(s.v) / 14)
    rows.current.forEach((el, i) => {
      if (!el) return
      const d = wrap(i - s.x), k = near(d) * (1 - spd), h = 48 + 46 * k, y = d * STEP + Math.sign(d) * Math.min(1, Math.abs(d)) * 20 * (1 - spd)
      el.style.transform = `translateY(${y.toFixed(1)}px) scaleY(${(h / 94).toFixed(3)})`
      el.style.zIndex = 10 - Math.round(Math.abs(d) * 2); el.style.opacity = Math.abs(d) > n / 2 - .3 ? 0 : 1
      const b = el.firstChild; b.style.transform = `scaleY(${(94 / h).toFixed(3)})`; b.firstChild.style.transform = `scale(${(.5 + .5 * k).toFixed(3)})`
      el.style.filter = spd > .25 ? `blur(${(spd * 1.6).toFixed(1)}px)` : ''
    })
    const r = Math.round(s.x); if (r !== s.seen) { s.seen = r; cb.current.onTick?.() }
  }
  const settle = () => { s.v = 0; s.to = null; s.raf = 0; paint(); const i = ((Math.round(s.x) % n) + n) % n; setHit(true); cb.current.onChange?.(cb.current.items[i].id); cb.current.onLand?.(cb.current.items[i].id) }
  const run = () => {
    cancelAnimationFrame(s.raf); let last = performance.now()
    const f = t => {
      const dt = Math.min(.05, (t - last) / 1000); last = t
      const gap = s.to - s.x, before = s.x; s.x += gap * (1 - Math.exp(-dt * 7)); s.v = dt ? (s.x - before) / dt : 0; paint()
      if (Math.abs(gap) < .012) { s.x = s.to; settle() } else s.raf = requestAnimationFrame(f)
    }
    s.raf = requestAnimationFrame(f)
  }
  const spinTo = to => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) { s.x = to; settle(); return } s.to = to; setHit(false); run() }

  useEffect(() => { s.seen = Math.round(s.x); paint(); return () => cancelAnimationFrame(s.raf) }, [])
  useEffect(() => { if (s.drag) return; const i = items.findIndex(x => x.id === value), d = wrap(i - s.x); if (i < 0 || Math.abs(d) <= .02) return; const to = Math.round(s.x + d); if (s.raf) s.to = to; else spinTo(to) }, [value])

  const down = e => { cancelAnimationFrame(s.raf); s.raf = 0; s.drag = { y: e.clientY, x: s.x, t: e.timeStamp, ly: e.clientY, v: 0, moved: false, i: rows.current.findIndex(r => r?.contains(e.target)) }; box.current.setPointerCapture?.(e.pointerId) }
  const move = e => {
    const g = s.drag; if (!g) return; const dy = e.clientY - g.y; if (!g.moved && Math.abs(dy) < 8) return
    if (!g.moved) { g.moved = true; setHit(false) }
    const dt = Math.max(1, e.timeStamp - g.t); g.v = g.v * .6 - .4 * (e.clientY - g.ly) / dt * 1000 / DRAG; g.ly = e.clientY; g.t = e.timeStamp; s.v = g.v; s.x = g.x - dy / DRAG; paint()
  }
  const up = e => {
    const g = s.drag; s.drag = null; if (!g) return
    if (g.moved) { const v = e.timeStamp - g.t > 80 || Math.abs(g.v) < 3.5 ? 0 : g.v; return spinTo(Math.round(s.x + Math.max(-MOST, Math.min(MOST, v * THROW)))) }
    if (e.type === 'pointercancel' || g.i < 0) return spinTo(Math.round(s.x))
    const d = Math.round(wrap(g.i - s.x)); if (d === 0 && Math.abs(s.x - Math.round(s.x)) < .02) cb.current.onOpen?.(items[g.i].id); else spinTo(Math.round(s.x + wrap(g.i - s.x)))
  }
  const key = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); spinTo(Math.round(s.to ?? s.x) + (e.key === 'ArrowDown' ? 1 : -1)) } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cb.current.onOpen?.(value) } }

  return (
    <div ref={box} className={cx('sw-reel', hit && 'hit')} role="listbox" tabIndex={0} aria-label="Game modes" aria-activedescendant={`sw-${value}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
      {items.map((m, i) => <div key={m.id} id={`sw-${m.id}`} role="option" aria-selected={m.id === value} ref={el => { rows.current[i] = el }} className={`sw-row sw-slab t-${m.tone}`} onClick={e => { if (e.detail === 0) spinTo(Math.round(s.x + wrap(i - s.x))) }}><span><b>{m.name}</b>{m.info && <em>{m.info}</em>}</span></div>)}
      <div className="sw-frame" aria-hidden="true" style={{ zIndex: 11 }}>{BULBS.map(([left, top], i) => <i key={i} style={{ left, top, '--i': i % 3 }} />)}</div>
    </div>
  )
}
