import { useState, useRef, useEffect, useCallback } from 'react'
import { MODE_CONFIG } from '../data/players.js'
import Icon from '../ui/icons.jsx'

function getYear(entry) {
  if (typeof entry.season === 'number') return entry.season
  return parseInt(entry.season?.match(/\d{4}/)?.[0] ?? '2000')
}

const DIFFICULTY = [
  { key: 'easy',   label: 'Easy',   rerolls: 5, desc: '5 rerolls' },
  { key: 'normal', label: 'Medium', rerolls: 3, desc: '3 rerolls' },
  { key: 'hard',   label: 'Hard',   rerolls: 1, desc: '1 reroll'  },
]

// ─── Dual range slider ────────────────────────────────────────────────────────

function DualRangeSlider({ min, max, low, high, onChange, formatLabel }) {
  const trackRef = useRef(null)
  const lowRef   = useRef(low)
  const highRef  = useRef(high)
  lowRef.current  = low
  highRef.current = high

  const pct = v => `${((v - min) / (max - min) * 100).toFixed(2)}%`
  const fmt = v => formatLabel ? formatLabel(v) : String(v)

  function getVal(clientX) {
    if (!trackRef.current) return null
    const rect = trackRef.current.getBoundingClientRect()
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    return Math.round(min + fraction * (max - min))
  }

  function startDrag(thumb, e) {
    e.preventDefault(); e.stopPropagation()
    const onMove = ev => {
      const cx  = ev.touches ? ev.touches[0].clientX : ev.clientX
      const val = getVal(cx)
      if (val === null) return
      if (thumb === 'low') onChange(Math.min(val, highRef.current), highRef.current)
      else                 onChange(lowRef.current, Math.max(val, lowRef.current))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup',   onUp)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend',  onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup',   onUp)
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend',  onUp)
  }

  function onTrackClick(e) {
    const val = getVal(e.clientX)
    if (val === null) return
    const lowDist  = Math.abs(val - low)
    const highDist = Math.abs(val - high)
    if (lowDist <= highDist) onChange(Math.min(val, high), high)
    else                     onChange(low, Math.max(val, low))
  }

  const overlap = (high - low) / (max - min) < 0.12

  const thumbStyle = {
    position: 'absolute', top: '50%',
    width: 22, height: 22, borderRadius: '50%',
    background: '#FF8A1F', border: '3px solid var(--bg)',
    cursor: 'grab', zIndex: 3, boxSizing: 'border-box',
    transform: 'translate(-50%, -50%)',
  }

  return (
    <div style={{ userSelect: 'none', padding: '2rem 14px 1.4rem' }}>
      <div
        ref={trackRef} className="hit-y"
        style={{ position: 'relative', height: 6, background: 'var(--border2)', borderRadius: 3, cursor: 'pointer', overflow: 'visible' }}
        onMouseDown={onTrackClick}
      >
        <div style={{ position: 'absolute', left: pct(low), width: `${((high - low) / (max - min) * 100).toFixed(2)}%`, top: 0, bottom: 0, background: '#FF8A1F', borderRadius: 3, pointerEvents: 'none' }} />

        <div className="hit" style={{ ...thumbStyle, left: pct(low) }} onMouseDown={e => startDrag('low', e)} onTouchStart={e => startDrag('low', e)}>
          <div style={{ position: 'absolute', bottom: '130%', left: '50%', transform: overlap ? 'translateX(-140%)' : 'translateX(-50%)', background: '#FF8A1F', color: 'var(--bg)', fontSize: '0.9rem', fontWeight: 900, padding: '2px 7px', borderRadius: '4px', whiteSpace: 'nowrap', pointerEvents: 'none', boxShadow: '0 2px 6px #00000044' }}>
            {fmt(low)}
          </div>
        </div>

        <div className="hit" style={{ ...thumbStyle, left: pct(high) }} onMouseDown={e => startDrag('high', e)} onTouchStart={e => startDrag('high', e)}>
          <div style={{ position: 'absolute', bottom: '130%', left: '50%', transform: overlap ? 'translateX(40%)' : 'translateX(-50%)', background: '#FF8A1F', color: 'var(--bg)', fontSize: '0.9rem', fontWeight: 900, padding: '2px 7px', borderRadius: '4px', whiteSpace: 'nowrap', pointerEvents: 'none', boxShadow: '0 2px 6px #00000044' }}>
            {fmt(high)}
          </div>
        </div>

        <div style={{ position: 'absolute', left: 0, top: '150%', fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600, transform: 'translateX(-25%)' }}>{fmt(min)}</div>
        <div style={{ position: 'absolute', right: 0, top: '150%', fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600, transform: 'translateX(25%)' }}>{fmt(max)}</div>
      </div>
    </div>
  )
}

// ─── Single range slider (budget) ─────────────────────────────────────────────

function SingleSlider({ min, max, step = 5, value, onChange, formatLabel }) {
  const trackRef = useRef(null)
  const pct = `${((value - min) / (max - min) * 100).toFixed(1)}%`
  const fmt = v => formatLabel ? formatLabel(v) : String(v)

  function getVal(clientX) {
    if (!trackRef.current) return value
    const rect = trackRef.current.getBoundingClientRect()
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const raw = min + fraction * (max - min)
    return Math.max(min, Math.min(max, Math.round(raw / step) * step))
  }

  function startDrag(e) {
    e.preventDefault()
    const onMove = ev => {
      const cx = ev.touches ? ev.touches[0].clientX : ev.clientX
      onChange(getVal(cx))
    }
    const onUp = () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend', onUp)
    onMove(e)
  }

  return (
    <div style={{ userSelect: 'none', padding: '1.75rem 14px 1.6rem' }}>
      <div
        ref={trackRef} className="hit-y"
        style={{ position: 'relative', height: 6, background: 'var(--border2)', borderRadius: 3, cursor: 'pointer', overflow: 'visible' }}
        onMouseDown={startDrag}
        onTouchStart={startDrag}
      >
        <div style={{ position: 'absolute', left: 0, width: pct, top: 0, bottom: 0, background: '#FF8A1F', borderRadius: 3, pointerEvents: 'none' }} />
        <div style={{
          position: 'absolute', top: '50%', left: pct,
          width: 22, height: 22, borderRadius: '50%',
          background: '#FF8A1F', border: '3px solid var(--bg)',
          cursor: 'grab', zIndex: 3,
          transform: 'translate(-50%, -50%)',
          boxShadow: '0 2px 6px #00000044',
          pointerEvents: 'none',
        }}>
          <div style={{
            position: 'absolute', bottom: '130%', left: '50%',
            transform: 'translateX(-50%)',
            background: '#FF8A1F', color: 'var(--bg)',
            fontSize: '0.9rem', fontWeight: 900,
            padding: '2px 7px', borderRadius: '4px',
            whiteSpace: 'nowrap',
            boxShadow: '0 2px 6px #00000044',
          }}>
            {fmt(value)}
          </div>
        </div>
        <div style={{ position: 'absolute', left: 0, top: '150%', fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600, transform: 'translateX(-25%)' }}>{fmt(min)}</div>
        <div style={{ position: 'absolute', right: 0, top: '150%', fontSize: '0.8rem', color: 'var(--muted)', fontWeight: 600, transform: 'translateX(25%)' }}>{fmt(max)}</div>
      </div>
    </div>
  )
}

// ─── Toggle row ───────────────────────────────────────────────────────────────

function ToggleRow({ icon, label, desc, value, onChange, isLast }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: '1rem', padding: '1rem 1.25rem',
      borderBottom: isLast ? 'none' : '1px solid var(--border)',
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.05rem', fontWeight: 700, color: 'var(--text)', marginBottom: '0.25rem' }}>
          <Icon name={icon} size={20} style={{ color: 'var(--sky)' }} />{label}
        </div>
        <div style={{ fontSize: '0.88rem', color: '#9AA5D9', lineHeight: 1.4 }}>{desc}</div>
      </div>
      <button
        role="switch" aria-checked={value} aria-label={label}
        onClick={() => onChange(!value)}
        style={{ width: 60, height: 44, flexShrink: 0, border: 'none', background: 'none', position: 'relative', cursor: 'pointer' }}
      >
        <span style={{ position: 'absolute', left: 3, right: 3, top: 8, height: 28, transform: 'skewX(-8deg)', borderRadius: 5, background: value ? 'var(--saffron)' : 'rgba(150,170,255,.22)', transition: 'background 0.18s' }} />
        <span style={{ position: 'absolute', top: 11, left: 7, width: 22, height: 22, borderRadius: 3, background: value ? 'var(--ink)' : 'var(--flood)', transform: `translateX(${value ? 24 : 0}px) skewX(-8deg)`, transition: 'transform 0.2s cubic-bezier(.16,1,.3,1), background 0.18s' }} />
      </button>
    </div>
  )
}

// ─── Composition data ─────────────────────────────────────────────────────────

const ROLE_DEFS = [
  { key: 'opener',        label: 'Openers',      short: 'OPR', color: '#FF8A1F', min: 1, max: 4 },
  { key: 'top-order',     label: 'Top order',    short: 'TOP', color: '#FFAB57', min: 0, max: 4 },
  { key: 'middle-order',  label: 'Middle order', short: 'MID', color: '#FFC98F', min: 0, max: 4 },
  { key: 'wicket-keeper', label: 'Keeper',       short: 'WK',  color: '#FFD23F', min: 1, max: 4 },
  { key: 'all-rounder',   label: 'All-rounders', short: 'AR',  color: '#B8F23C', min: 0, max: 4 },
  { key: 'pace-bowler',   label: 'Pace bowlers', short: 'PAC', color: '#FF4D6D', min: 0, max: 5 },
  { key: 'spin-bowler',   label: 'Spin bowlers', short: 'SPN', color: '#2EC5FF', min: 0, max: 5 },
]

const DEFAULT_COMP = {
  opener: 2, 'top-order': 2, 'middle-order': 1,
  'wicket-keeper': 1, 'all-rounder': 2,
  'pace-bowler': 2, 'spin-bowler': 1,
}

const COMP_PRESETS = [
  { label: 'Balanced', color: '#FF8A1F', comp: { opener: 2, 'top-order': 2, 'middle-order': 1, 'wicket-keeper': 1, 'all-rounder': 2, 'pace-bowler': 2, 'spin-bowler': 1 } },
  { label: 'Batting',  color: '#FFD23F', comp: { opener: 2, 'top-order': 2, 'middle-order': 2, 'wicket-keeper': 1, 'all-rounder': 2, 'pace-bowler': 1, 'spin-bowler': 1 } },
  { label: 'Pace attack', color: '#FF4D6D', comp: { opener: 2, 'top-order': 1, 'middle-order': 1, 'wicket-keeper': 1, 'all-rounder': 2, 'pace-bowler': 3, 'spin-bowler': 1 } },
  { label: 'Spin web', color: '#2EC5FF', comp: { opener: 2, 'top-order': 1, 'middle-order': 1, 'wicket-keeper': 1, 'all-rounder': 2, 'pace-bowler': 1, 'spin-bowler': 3 } },
]

const FLEX_ORDER = ['middle-order', 'top-order', 'pace-bowler', 'spin-bowler', 'all-rounder', 'opener', 'wicket-keeper']

function autoBalance(prev, changedKey, newValue) {
  const def = ROLE_DEFS.find(r => r.key === changedKey)
  const clamped = Math.max(def.min, Math.min(def.max, newValue))
  const delta = clamped - (prev[changedKey] || 0)
  if (delta === 0) return prev
  const next = { ...prev, [changedKey]: clamped }
  let remaining = delta
  for (const key of FLEX_ORDER) {
    if (key === changedKey || remaining === 0) continue
    const d = ROLE_DEFS.find(r => r.key === key)
    const cur = next[key] || 0
    if (remaining > 0) {
      const canSteal = Math.min(remaining, cur - d.min)
      if (canSteal > 0) { next[key] = cur - canSteal; remaining -= canSteal }
    } else {
      const canGive = Math.min(-remaining, d.max - cur)
      if (canGive > 0) { next[key] = cur + canGive; remaining += canGive }
    }
    if (remaining === 0) break
  }
  return remaining === 0 ? next : prev
}

// ─── Role slider (compact, embedded) ─────────────────────────────────────────

function RoleSlider({ def, value, onDrag }) {
  const trackRef = useRef(null)

  const getValFromX = useCallback((clientX) => {
    if (!trackRef.current) return value
    const rect = trackRef.current.getBoundingClientRect()
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    return Math.max(def.min, Math.min(def.max, Math.round(frac * def.max)))
  }, [def, value])

  const startDrag = useCallback((e) => {
    e.preventDefault()
    const move = ev => {
      const cx = ev.touches ? ev.touches[0].clientX : ev.clientX
      onDrag(def.key, getValFromX(cx))
    }
    const up = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up)
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    window.addEventListener('touchmove', move, { passive: false })
    window.addEventListener('touchend', up)
    const cx = e.touches ? e.touches[0].clientX : e.clientX
    onDrag(def.key, getValFromX(cx))
  }, [def.key, getValFromX, onDrag])

  const pct = def.max > 0 ? (value / def.max) * 100 : 0
  const dots = Array.from({ length: def.max }, (_, i) => i + 1)

  return (
    <div style={{ marginBottom: '1.35rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.55rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ width: 7, height: 18, background: def.color, transform: 'skewX(-8deg)', borderRadius: 1 }} />
          <span style={{ fontSize: '0.95rem', fontWeight: 700, color: value > 0 ? 'var(--text)' : '#9AA5D9' }}>{def.label}</span>
          {def.min > 0 && (
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: def.color, background: def.color + '22', border: `1px solid ${def.color}44`, borderRadius: '999px', padding: '0.1rem 0.3rem' }}>
              min {def.min}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
          {dots.map(i => (
            <div key={i} onClick={() => onDrag(def.key, i)} style={{
              width: 9, height: 9, borderRadius: '50%', cursor: 'pointer',
              background: i <= value ? def.color : 'var(--border2)',
              border: `1.5px solid ${i <= value ? def.color : 'var(--border)'}`,
              transition: 'all 0.12s',
              boxShadow: i <= value ? `0 0 4px ${def.color}66` : 'none',
            }} />
          ))}
          <span style={{ marginLeft: 5, fontSize: '0.9rem', fontWeight: 900, minWidth: 14, textAlign: 'center', color: value > 0 ? def.color : '#7C88C4' }}>{value}</span>
        </div>
      </div>
      <div
        ref={trackRef} className="hit-y"
        onMouseDown={startDrag}
        onTouchStart={startDrag}
        style={{ position: 'relative', height: 8, borderRadius: 4, background: 'var(--border2)', cursor: 'pointer', userSelect: 'none', touchAction: 'none' }}
      >
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${pct}%`, background: value > 0 ? `linear-gradient(90deg, ${def.color}bb, ${def.color})` : 'transparent', borderRadius: 4, transition: 'width 0.12s', boxShadow: value > 0 ? `0 0 8px ${def.color}44` : 'none' }} />
        {value > 0 && (
          <div style={{ position: 'absolute', top: '50%', left: `${pct}%`, transform: 'translate(-50%, -50%)', width: 18, height: 18, borderRadius: '50%', background: def.color, border: '2.5px solid var(--bg)', boxShadow: `0 0 8px ${def.color}88`, zIndex: 2, transition: 'left 0.12s', pointerEvents: 'none' }} />
        )}
      </div>
    </div>
  )
}

// ─── Composition bar ──────────────────────────────────────────────────────────

function CompositionBar({ comp }) {
  return (
    <div>
      <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#9AA5D9', marginBottom: '0.35rem' }}>Balance</div>
      <div style={{ display: 'flex', height: 20, borderRadius: 4, overflow: 'hidden', border: '1px solid var(--border)' }}>
        {ROLE_DEFS.map(def => {
          const count = comp[def.key] || 0
          if (count === 0) return null
          return (
            <div key={def.key} title={`${def.label}: ${count}`} style={{ width: `${(count / 11) * 100}%`, background: def.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 900, color: '#0a0f1a', overflow: 'hidden', whiteSpace: 'nowrap', transition: 'width 0.2s' }}>
              {count >= 2 ? def.short : ''}
            </div>
          )
        })}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', marginTop: '0.35rem' }}>
        {ROLE_DEFS.map(def => {
          const count = comp[def.key] || 0
          if (count === 0) return null
          return (
            <div key={def.key} style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
              <div style={{ width: 7, height: 7, borderRadius: 2, background: def.color }} />
              <span style={{ fontSize: '0.75rem', color: '#9AA5D9', fontWeight: 600 }}>{count} {def.short}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Formation preview ────────────────────────────────────────────────────────

function FormationPreview({ comp, circleSize = 36 }) {
  const ROWS = [
    { roles: ['opener'] },
    { roles: ['top-order'] },
    { roles: ['middle-order', 'wicket-keeper'] },
    { roles: ['all-rounder'] },
    { roles: ['pace-bowler', 'spin-bowler'] },
  ]

  const players = []
  ROLE_DEFS.forEach(def => {
    const count = comp[def.key] || 0
    for (let i = 0; i < count; i++) {
      players.push({ role: def.key, color: def.color, short: def.short, label: def.label })
    }
  })

  const rows = ROWS.map(row => ({ ...row, players: players.filter(p => row.roles.includes(p.role)) }))

  return (
    <div style={{
      width: '100%', height: '100%',
      background: 'linear-gradient(180deg, #083d08 0%, #145214 35%, #145214 65%, #083d08 100%)',
      borderRadius: '50% / 12%',
      border: '2px solid #1e7a1e',
      position: 'relative',
      display: 'flex', flexDirection: 'column',
      justifyContent: 'space-evenly', alignItems: 'center',
      padding: '8% 6%',
      boxShadow: 'inset 0 0 30px rgba(0,0,0,0.4)',
    }}>
      <div style={{ position: 'absolute', left: '50%', top: '20%', bottom: '20%', width: circleSize * 0.6, transform: 'translateX(-50%)', background: 'linear-gradient(180deg, #c8a56a, #d4b87a)', borderRadius: 4, opacity: 0.75 }} />
      <div style={{ position: 'absolute', left: '50%', top: '22%', width: circleSize * 0.9, height: 2, transform: 'translateX(-50%)', background: 'rgba(255,255,255,0.5)' }} />
      <div style={{ position: 'absolute', left: '50%', bottom: '22%', width: circleSize * 0.9, height: 2, transform: 'translateX(-50%)', background: 'rgba(255,255,255,0.5)' }} />

      {rows.map((row, ri) => (
        <div key={ri} style={{ display: 'flex', gap: `${Math.max(4, circleSize * 0.15)}px`, justifyContent: 'center', zIndex: 1, width: '100%' }}>
          {row.players.map((p, pi) => (
            <div key={pi} title={p.label} style={{
              width: circleSize, height: circleSize, borderRadius: '50%',
              background: `radial-gradient(circle at 35% 35%, ${p.color}ee, ${p.color}99)`,
              border: '2px solid rgba(255,255,255,0.75)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: `${Math.max(8, circleSize * 0.22)}px`, fontWeight: 900, color: '#0a0f1a',
              boxShadow: `0 2px 8px ${p.color}77`,
              letterSpacing: '0.02em', flexShrink: 0, transition: 'all 0.2s',
            }}>
              {p.short}
            </div>
          ))}
        </div>
      ))}

      {players.length < 11 && (
        <div style={{ position: 'absolute', bottom: '8%', right: '8%', background: 'rgba(0,0,0,0.6)', borderRadius: 4, padding: '0.1rem 0.35rem' }}>
          <span style={{ fontSize: '0.75rem', color: '#ffffff99', fontWeight: 700 }}>{11 - players.length} left</span>
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function DraftSettings({ mode, onStart, onBack, defaultFreePositions = false }) {
  const cfg        = MODE_CONFIG[mode]
  const allEntries = cfg.entries
  const allYears   = [...new Set(allEntries.map(getYear))].sort()

  const minYear = allYears[0]
  const maxYear = allYears[allYears.length - 1]

  // ── Settings state ──────────────────────────────────────────────────────────
  const [difficulty,    setDifficulty]    = useState('normal')
  const [ratingType,    setRatingType]    = useState('season')
  const [iplRange,      setIplRange]      = useState([minYear, maxYear])
  const [draftBudget,   setDraftBudget]   = useState(110)

  // WC: checkboxes
  const [checkedYears, setCheckedYears] = useState(new Set())
  const [wcRange, setWcRange]           = useState([0, allYears.length - 1])  // eslint-disable-line no-unused-vars

  // Toggles
  const [enableQTEs,    setEnableQTEs]    = useState(true)
  const [biddingWars,   setBiddingWars]   = useState(true)
  const [overseasLimit, setOverseasLimit] = useState(true)
  const [freePositions, setFreePositions] = useState(defaultFreePositions)
  const [hiddenRatings, setHiddenRatings] = useState(false)

  // ── Composition state ───────────────────────────────────────────────────────
  const [comp,         setComp]         = useState({ ...DEFAULT_COMP })
  const [activePreset, setActivePreset] = useState(0)
  const [isMobile,     setIsMobile]     = useState(typeof window !== 'undefined' && window.innerWidth < 700)

  useEffect(() => { window.scrollTo(0, 0) }, [])
  useEffect(() => {
    const h = () => setIsMobile(window.innerWidth < 700)
    window.addEventListener('resize', h)
    return () => window.removeEventListener('resize', h)
  }, [])

  const handleDrag = useCallback((key, val) => {
    setComp(prev => autoBalance(prev, key, val))
    setActivePreset(-1)
  }, [])

  function applyPreset(preset, idx) {
    setComp({ ...preset.comp })
    setActivePreset(idx)
  }

  // ── Year filter helpers ─────────────────────────────────────────────────────
  function toggleYear(y) {
    setCheckedYears(prev => {
      const next = new Set(prev)
      if (next.has(y)) next.delete(y)
      else next.add(y)
      return next
    })
  }

  function getFilteredEntries() {
    if (mode === 'ipl') {
      const [lo, hi] = iplRange
      const iplEntries = allEntries.filter(e => { const y = getYear(e); return y >= lo && y <= hi })
      return iplEntries.map(e => ({
        ...e,
        players: (e.players ?? []).filter(p => p.nationality !== 'Pakistan'),
      })).filter(e => e.players.length > 0)
    }
    return allEntries.filter(e => checkedYears.has(getYear(e)))
  }

  // ── Composition validity ────────────────────────────────────────────────────
  const compTotal   = Object.values(comp).reduce((s, v) => s + v, 0)
  const compBowlers = (comp['pace-bowler'] || 0) + (comp['spin-bowler'] || 0)
  const isCompValid = freePositions || (compTotal === 11 && compBowlers >= 2)

  function handleStart() {
    const filtered = getFilteredEntries()
    const rerolls  = DIFFICULTY.find(d => d.key === difficulty)?.rerolls ?? 3
    onStart({
      hardMode:        hiddenRatings,
      filteredEntries: filtered.length > 0 ? filtered : allEntries,
      difficulty,
      ratingType,
      rerolls,
      freePositions,
      overseasLimit: mode === 'ipl' ? overseasLimit : false,
      biddingWars,
      enableQTEs,
      budget:      draftBudget,
      composition: freePositions ? null : { ...comp },
    })
  }

  const filteredCount = getFilteredEntries().length
  const noEditions    = mode !== 'ipl' && filteredCount === 0
  const canStart      = !noEditions && isCompValid

  function getBtnLabel() {
    if (noEditions) return 'Select editions first'
    if (!freePositions && compTotal !== 11) return `Set your XI  (${compTotal}/11)`
    if (!freePositions && compBowlers < 2)  return 'Need 2+ bowlers'
    return 'START DRAFT'
  }

  const S = {
    page: { minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0.75rem 1rem 6.5rem', position: 'relative', zIndex: 1 },
    card: { width: '100%', maxWidth: 720, background: 'var(--panel)', borderTop: '2px solid rgba(150,170,255,.38)', borderRadius: 4, overflow: 'hidden', boxShadow: '0 18px 44px rgba(3,5,22,.45)' },
    section: { padding: '1.1rem 1.25rem', borderBottom: '1px solid var(--border)' },
    label: { fontFamily: 'var(--display)', fontStyle: 'italic', fontWeight: 800, fontSize: '1.3rem', lineHeight: 1.1, color: 'var(--text)', marginBottom: '0.7rem' },
    row: { display: 'flex', gap: '0.6rem', flexWrap: 'wrap', padding: '0 4px' },
    pill: (active) => ({
      '--sx': active ? 'var(--flood)' : 'rgba(150,170,255,.12)',
      flex: '1 1 0', minHeight: 48, padding: '0 0.75rem', background: 'none', border: 'none',
      color: active ? 'var(--ink)' : '#C9D1F5',
      fontStyle: 'italic', fontSize: '1.15rem', fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap',
    }),
    yearChip: (on) => ({
      '--sx': on ? 'var(--flood)' : 'rgba(150,170,255,.12)',
      minWidth: 68, minHeight: 44, padding: '0 0.9rem', background: 'none', border: 'none',
      color: on ? 'var(--ink)' : '#C9D1F5',
      fontStyle: 'italic', fontSize: '1.1rem', fontWeight: 800, cursor: 'pointer',
    }),
  }

  return (
    <div style={S.page}>

      <div style={{ width: '100%', maxWidth: 720, display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0 0 0.9rem -0.6rem' }}>
        <button className="ui-link" onClick={onBack} aria-label="Back" style={{ color: 'var(--flood)' }}><Icon name="back" /></button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className="ui-display" style={{ fontSize: '2.3rem' }}>Set up your draft</h1>
          <p style={{ fontSize: '0.95rem', color: 'var(--mute)', marginTop: '0.2rem' }}>{mode === 'ipl' ? 'IPL. The defaults are a good place to start.' : `${cfg.label}. Choose which editions go on the wheel.`}</p>
        </div>
      </div>

      {/* ── Card 1: Mode Settings ────────────────────────────────────── */}
      <div style={{ ...S.card, marginBottom: '0.875rem' }}>

        {/* Difficulty */}
        <div style={S.section}>
          <div style={S.label}>Difficulty</div>
          <div style={S.row}>
            {DIFFICULTY.map(d => (
              <button key={d.key} className="sx" aria-pressed={difficulty === d.key} style={S.pill(difficulty === d.key)} onClick={() => setDifficulty(d.key)}>
                {d.label}
              </button>
            ))}
          </div>
          <div style={{ fontSize: '0.95rem', color: '#9AA5D9', marginTop: '0.5rem' }}>
            {DIFFICULTY.find(d => d.key === difficulty)?.desc} to use. Your coach always gets one spin.
          </div>
        </div>

        {/* Rating type */}
        <div style={S.section}>
          <div style={S.label}>Player ratings</div>
          <div style={S.row}>
            <button className="sx" aria-pressed={ratingType === 'season'} style={S.pill(ratingType === 'season')} onClick={() => setRatingType('season')}>Season form</button>
            <button className="sx" aria-pressed={ratingType === 'prime'} style={S.pill(ratingType === 'prime')}  onClick={() => setRatingType('prime')}>Career prime</button>
          </div>
          <div style={{ fontSize: '0.95rem', color: '#9AA5D9', marginTop: '0.5rem' }}>
            {ratingType === 'prime' ? 'Each player at their career best' : 'Each player as they were that season'}
          </div>
        </div>

        {/* Year filter */}
        <div style={S.section}>
          <div style={S.label}>{mode === 'ipl' ? 'Seasons on the wheel' : 'Editions on the wheel'}</div>

          {mode === 'ipl' ? (
            <>
              <DualRangeSlider
                min={minYear} max={maxYear}
                low={iplRange[0]} high={iplRange[1]}
                onChange={(lo, hi) => setIplRange([lo, hi])}
                formatLabel={v => String(v)}
              />
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                {[
                  { label: 'All seasons',       range: [minYear, maxYear] },
                  { label: 'Classic (2008–14)', range: [2008, 2014] },
                  { label: 'Modern (2015+)',    range: [2015, maxYear] },
                ].map(({ label, range }) => {
                  const isActive = iplRange[0] === range[0] && iplRange[1] === range[1]
                  return (
                    <button
                      key={label}
                      onClick={() => setIplRange(range)}
                      style={{
                        fontSize: '0.95rem',
                        color: isActive ? '#FF8A1F' : '#C9D1F5',
                        background: isActive ? 'rgba(255,138,31,.15)' : 'var(--border2)',
                        border: `1px solid ${isActive ? 'rgba(255,138,31,.5)' : 'var(--border)'}`,
                        borderRadius: 5, minHeight: 44,
                        padding: '0 0.8rem',
                        cursor: 'pointer',
                        fontWeight: isActive ? 700 : 600,
                        transition: 'all 0.15s',
                      }}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {allYears.map(y => (
                  <button key={y} className="sx" aria-pressed={checkedYears.has(y)} style={S.yearChip(checkedYears.has(y))} onClick={() => toggleYear(y)}>{y}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.6rem' }}>
                <button onClick={() => setCheckedYears(new Set(allYears))} style={{ minHeight: 44, padding: '0 0.4rem', fontSize: '1rem', color: '#FF8A1F', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Select All</button>
                <button onClick={() => setCheckedYears(new Set())} style={{ minHeight: 44, padding: '0 0.4rem', fontSize: '1rem', color: '#9AA5D9', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Clear All</button>
              </div>
            </>
          )}
        </div>

        {/* Draft Budget — IPL only (WC modes have no auction) */}
        {mode === 'ipl' && (
          <div style={{ ...S.section, borderBottom: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <div style={S.label}>Draft budget</div>
              <div style={{ fontSize: '1rem', fontWeight: 900, color: '#FF8A1F' }}>₹{draftBudget}cr</div>
            </div>
            <SingleSlider
              min={60} max={125} step={5}
              value={draftBudget}
              onChange={setDraftBudget}
              formatLabel={v => `₹${v}cr`}
            />
            <div style={{ fontSize: '0.95rem', color: '#9AA5D9', marginTop: '0.5rem' }}>
              Your auction purse. The default is ₹110cr.
            </div>
          </div>
        )}

        <div style={{ fontSize: '0.95rem', color: '#9AA5D9', textAlign: 'center', padding: '0.625rem 1.25rem', borderTop: '1px solid var(--border)' }}>
          {filteredCount} team{filteredCount !== 1 ? 's' : ''} on the wheel
        </div>
      </div>

      {/* ── Free Positions toggle (standalone card) ───────────────────── */}
      <div style={{ ...S.card, marginBottom: '0.875rem' }}>
        <ToggleRow
          icon="lock" label="Free positions"
          desc="Pick any player from any role with no slot restrictions. Turn off to set your team composition below."
          value={freePositions}
          onChange={setFreePositions}
          isLast
        />
      </div>

      {/* ── Composition card (shown when Free Positions is OFF) ───────── */}
      {!freePositions && (
        <div style={{ ...S.card, marginBottom: '0.875rem' }}>

          {/* Header */}
          <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
            <div style={{ ...S.label, margin: 0 }}>
              Shape your XI
            </div>
            <div style={{ fontSize: '0.88rem', color: '#C9D1F5', marginTop: '0.2rem' }}>
              Eleven slots, with at least one opener and one keeper.
            </div>
          </div>

          {/* Presets row */}
          <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {COMP_PRESETS.map((p, i) => (
              <button key={p.label} onClick={() => applyPreset(p, i)} style={{
                padding: '0 1rem', minHeight: 44,
                background: activePreset === i ? p.color + '22' : 'var(--border2)',
                border: `1.5px solid ${activePreset === i ? p.color : 'var(--border)'}`,
                borderRadius: 5,
                color: activePreset === i ? p.color : '#C9D1F5',
                fontSize: '0.9rem', fontWeight: 700, cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '0.25rem',
                transition: 'all 0.15s',
              }}>
                {p.label}
              </button>
            ))}
          </div>

          {/* Sliders + Formation */}
          <div style={{
            padding: '1.25rem 1.25rem',
            display: isMobile ? 'flex' : 'grid',
            flexDirection: isMobile ? 'column' : undefined,
            gridTemplateColumns: isMobile ? undefined : '1fr 0.72fr',
            gap: '1.5rem',
          }}>

            {/* Left: sliders + total */}
            <div>
              {ROLE_DEFS.map(def => (
                <RoleSlider key={def.key} def={def} value={comp[def.key] || 0} onDrag={handleDrag} />
              ))}

              {/* Total */}
              <div style={{ paddingTop: '0.625rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.86rem', color: '#9AA5D9', fontWeight: 700 }}>Total</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {compTotal !== 11 && (
                    <span style={{ fontSize: '0.86rem', color: compTotal < 11 ? '#FFD23F' : '#FF4D6D', fontWeight: 700 }}>
                      {compTotal < 11 ? `${11 - compTotal} more` : `${compTotal - 11} too many`}
                    </span>
                  )}
                  <span style={{ fontSize: '1.5rem', fontWeight: 900, color: compTotal === 11 ? '#B8F23C' : compTotal > 11 ? '#FF4D6D' : '#FFD23F' }}>
                    {compTotal}/11
                  </span>
                </div>
              </div>
              {compTotal === 11 && compBowlers < 2 && (
                <div style={{ marginTop: '0.4rem', fontSize: '0.88rem', color: '#FF4D6D', fontWeight: 700 }}>
                  Need at least 2 bowlers (pace or spin)
                </div>
              )}
            </div>

            {/* Right: pitch formation + bar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <div style={{ height: isMobile ? 210 : 270, flexShrink: 0 }}>
                <FormationPreview comp={comp} circleSize={isMobile ? 32 : 40} />
              </div>
              <CompositionBar comp={comp} />
            </div>
          </div>
        </div>
      )}

      {/* ── Card 2: Mode Options ──────────────────────────────────────── */}
      <div style={{ ...S.card, marginBottom: '1rem' }}>
        <div style={{ padding: '0.875rem 1.25rem', borderBottom: '1px solid var(--border)' }}>
          <div style={{ ...S.label, margin: 0 }}>Match and draft options</div>
        </div>

        <ToggleRow
          icon="bolt" label="Quick-time events"
          desc="Pause mid-match for the big moments: century balls, hat-trick chances, key fielding decisions."
          value={enableQTEs}
          onChange={setEnableQTEs}
        />
        {mode === 'ipl' && (
          <ToggleRow
            icon="rupee" label="Bidding wars"
            desc="Marquee players may trigger a bidding war. Pay more or lose them to a rival."
            value={biddingWars}
            onChange={setBiddingWars}
          />
        )}
        {mode === 'ipl' && (
          <ToggleRow
            icon="plane" label="Overseas limit"
            desc="IPL rule: max 4 overseas players per XI. Turn off to draft freely across nationalities."
            value={overseasLimit}
            onChange={setOverseasLimit}
          />
        )}
        <ToggleRow
          icon="eyeoff" label="Hidden ratings"
          desc="Player ratings are hidden during the draft. Build on instinct alone."
          value={hiddenRatings}
          onChange={setHiddenRatings}
          isLast
        />
      </div>

      {/* ── Start draft, always in reach ──────────────────────────────── */}
      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 20, padding: '1.6rem 1rem 1.15rem', background: 'linear-gradient(0deg, var(--ink) 45%, transparent)', display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
        <div style={{ width: '100%', maxWidth: 720, paddingRight: 52, pointerEvents: 'auto' }}>
          <button className="sx sx-btn" onClick={handleStart} disabled={!canStart} style={{ minHeight: 62, fontSize: '1.6rem' }}>
            {getBtnLabel()}
          </button>
        </div>
      </div>
    </div>
  )
}
