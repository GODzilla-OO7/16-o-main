import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Full-screen jackpot burst: flash, light rays, shock ring and tumbling bits.
// `tier` 0-3 scales it, so a stronger pull pays out bigger. Never blocks taps.
export function Burst({ color = '#FF8A1F', tier = 1, y = '40%' }) {
  const [live, setLive] = useState(() => !reduced())
  const ms = 1100 + tier * 250
  useEffect(() => { const t = setTimeout(() => setLive(false), ms + 500); return () => clearTimeout(t) }, [ms])
  const bits = useMemo(() => {
    const cols = [color, '#FFD23F', '#F6F7FF', tier > 1 ? '#FFD23F' : '#2EC5FF', '#FF8A1F']
    return Array.from({ length: 18 + tier * 16 }, (_, i) => {
      const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * (170 + tier * 60)
      return {
        '--x': `${Math.cos(a) * r}px`, '--y': `${Math.sin(a) * r - 60}px`, '--r': `${Math.random() * 1400 - 700}deg`,
        '--s': `${8 + Math.random() * 10}px`, '--c': cols[i % cols.length],
        '--t': `${(ms - 200) * (.75 + Math.random() * .25)}ms`, '--d': `${Math.random() * 90}ms`,
      }
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!live) return null
  return createPortal(
    <div className="burst-screen" aria-hidden="true" style={{ '--bc': color, '--bd': `${ms}ms`, '--burst-y': y }}>
      <div className="burst-flash" />
      <div className="burst"><div className="burst-rays" /><div className="burst-ring" />{bits.map((s, i) => <i key={i} className="burst-bit" style={s} />)}</div>
    </div>, document.body)
}

// Number that rolls up to its value once.
export function CountUp({ to, from = 0, ms = 700, delay = 150 }) {
  const [v, setV] = useState(() => (reduced() ? to : from))
  useEffect(() => {
    if (reduced()) { setV(to); return }
    let raf, t0
    const step = t => {
      t0 ??= t
      const k = Math.max(0, Math.min(1, (t - t0 - delay) / ms))
      setV(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to]) // eslint-disable-line react-hooks/exhaustive-deps
  return <>{v}</>
}
