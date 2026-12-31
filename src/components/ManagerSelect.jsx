import { useState, useRef, useEffect, useMemo } from 'react'
import { getInterleavedManagers } from '../data/managers.js'
import { MODE_CONFIG } from '../data/players.js'
import { calcTeamStrength } from '../utils/simulator.js'
import { playTickClick } from '../utils/audioEngine.js'
import Icon from '../ui/icons.jsx'
import { Burst } from '../ui/Burst.jsx'

function CoachPlate({ name = '', winner, size = 52, blur }) {
  const initials = name.split(/\s+/).map(w => w[0]).join('').slice(0, 2)
  return (
    <span className="sx ui-num" style={{ '--sx': winner ? 'linear-gradient(180deg,#FFE98F,#FFD23F)' : 'linear-gradient(180deg,#7FDDFF,#2EC5FF)', width: size, height: size, flexShrink: 0, display: 'inline-grid', placeItems: 'center', fontSize: size * 0.52, color: 'var(--ink)', filter: blur ? 'blur(1.2px)' : 'none' }}>{initials}</span>
  )
}

function scaleDisplay(v) { return Math.max(1, Math.min(99, Math.round(v * 0.88 + 8))) }

function getPredictedRank(str, mode) {
  if (mode === 'ipl') {
    if (str >= 85) return { pos: '1st–2nd',  label: 'Champions contender', color: '#FFD23F' }
    if (str >= 80) return { pos: 'Top 4',    label: 'Playoff favourite',   color: '#ff3b79' }
    if (str >= 75) return { pos: '5th–6th',  label: 'On the bubble',       color: '#ff3b79' }
    if (str >= 68) return { pos: '7th–8th',  label: 'Mid-table side',      color: '#dae4df' }
    return               { pos: 'Bottom 3',  label: 'Uphill battle',        color: '#ff6e4d' }
  }
  if (str >= 84) return { pos: 'Champions',     label: 'Tournament favourite', color: '#FFD23F' }
  if (str >= 78) return { pos: 'Semi-final',    label: 'Deep run expected',    color: '#ff3b79' }
  if (str >= 70) return { pos: 'Quarter-final', label: 'Competitive side',     color: '#ff3b79' }
  return               { pos: 'Group stage',    label: 'Underdog story',        color: '#dae4df' }
}

function getStoryPrediction(team, manager, mode, str) {
  const rank = getPredictedRank(str, mode)
  const avgBatRaw  = team.reduce((s, p) => s + p.batting, 0) / team.length
  const top5Bowl   = [...team].map(p => p.bowling).sort((a, b) => b - a).slice(0, Math.min(5, team.length))
  const avgBowlRaw = top5Bowl.reduce((s, v) => s + v, 0) / top5Bowl.length
  const avgBat     = scaleDisplay(avgBatRaw)
  const avgBowl    = scaleDisplay(avgBowlRaw)

  const coachName = manager.name.split(' ').pop()
  const isWCWinner = manager.wcWinnerFor?.includes(mode)
  const coachLine = isWCWinner
    ? `${manager.name} knows what it takes to win this tournament — and he's brought that mentality here.`
    : `${manager.name} has built a reputation for getting the most out of every player in the squad.`

  // Mode-specific flavour
  const modeLabel = mode === 'ipl' ? 'season' : 'tournament'

  // Build the narrative based on strength and balance
  const gap = avgBat - avgBowl

  let battleLine
  if (rank.pos === 'Champions' || rank.pos === '1st–2nd') {
    battleLine = gap > 5
      ? `The batting is exceptional, and if the bowlers hold their nerve, this side has everything it needs to go all the way.`
      : gap < -5
      ? `This bowling attack is capable of dismantling any line-up, and on their day, the runs will follow.`
      : `With balance across the XI and a clear identity under ${coachName}, they look like genuine title challengers.`
  } else if (rank.pos === 'Top 4' || rank.pos === 'Semi-final') {
    battleLine = `A deep run feels very much on the cards — though a moment of brilliance from an individual may be the difference in the big games.`
  } else if (rank.pos === '5th–6th' || rank.pos === 'Quarter-final') {
    battleLine = `There's enough quality to cause an upset or two, but consistent performances across the ${modeLabel} will be crucial for a late push.`
  } else {
    battleLine = `It will be a tough road ahead — but stranger things have happened in cricket, and a few inspired performances could change everything.`
  }

  return { narrative: `${coachLine} ${battleLine}`, predictedPos: rank.pos, predictedColor: rank.color }
}

function getSubtitle(mode) {
  if (mode === 'ipl')    return <>Spin the wheel to get a coach. IPL-winning coaches give an extra <span style={{ color: '#FFD23F', fontWeight: 700 }}>+3 or +4 strength</span> bonus.</>
  if (mode === 'odi-wc') return <>Spin the wheel to get a coach. ODI World Cup-winning coaches give an extra <span style={{ color: '#FFD23F', fontWeight: 700 }}>+4 or +5 strength</span> bonus.</>
  if (mode === 't20-wc') return <>Spin the wheel to get a coach. T20 World Cup-winning coaches give an extra <span style={{ color: '#FFD23F', fontWeight: 700 }}>+3 or +4 strength</span> bonus.</>
  return 'Spin the wheel to get a coach.'
}

function getWCChipLabel(mode, manager) {
  const n = manager?.bonus?.strength ?? ''
  const bonus = n ? `+${n}` : ''
  if (mode === 'ipl')    return `${bonus} IPL title bonus`
  if (mode === 'odi-wc') return `${bonus} ODI WC bonus`
  if (mode === 't20-wc') return `${bonus} T20 WC bonus`
  return `${bonus} WC bonus`
}

function getSpinChipLabel(mode) {
  if (mode === 'ipl')    return 'IPL champion'
  if (mode === 'odi-wc') return 'ODI World Cup winner'
  if (mode === 't20-wc') return 'T20 World Cup winner'
  return 'World Cup winner'
}

export default function ManagerSelect({ mode, team, onSelect, onBack, inline = false, onLand, onStart }) {
  const [phase, setPhase] = useState('idle') // idle | spinning | landed | confirmed
  const [displayIdx, setDisplayIdx] = useState(0)
  const [landed, setLanded] = useState(null)
  const timerRef = useRef(null)
  const cfg = MODE_CONFIG[mode]

  // Stable interleaved list for this mode — winners spread evenly through the reel
  const managers = useMemo(() => getInterleavedManagers(mode), [mode])

  useEffect(() => () => clearTimeout(timerRef.current), [])

  function spin() {
    if (phase === 'spinning') return
    setPhase('spinning')
    setLanded(null)
    onLand?.(null)
    let i = 0
    let interval = 70

    // Pre-determine winner so last tick always shows the right name
    const chosen = managers[Math.floor(Math.random() * managers.length)]

    function tick() {
      i++
      playTickClick()
      const isLast = i >= 28
      if (isLast) {
        setDisplayIdx(managers.indexOf(chosen) >= 0 ? managers.indexOf(chosen) : 0)
        setTimeout(() => {
          setLanded(chosen)
          setPhase('landed')
          onLand?.(chosen)
        }, 900)
        return
      }
      setDisplayIdx(prev => (prev + 1) % managers.length)
      if (i > 18) interval = Math.min(interval + 18, 320)
      timerRef.current = setTimeout(tick, interval)
    }
    timerRef.current = setTimeout(tick, interval)
  }

  const displayed = phase === 'landed' ? landed : managers[displayIdx]
  const isSpinning = phase === 'spinning'
  const isWCWinner = landed?.wcWinnerFor?.includes(mode)
  const isDisplayedWCWinner = displayed?.wcWinnerFor?.includes(mode)

  // Predicted strength & story (only when landed)
  const predictedStr = landed && team
    ? calcTeamStrength(team, landed, mode)
    : null
  const storyData = landed && team && predictedStr !== null
    ? getStoryPrediction(team, landed, mode, predictedStr)
    : null

  // ── Full-page reel card ────────────────────────────────────────────────────
  const reelCard = (
    <div style={{
      position: 'relative',
      background: 'var(--card)',
      border: `2px solid ${phase === 'landed' ? '#ff3b7966' : 'var(--card-border)'}`,
      borderRadius: '1.25rem',
      overflow: 'hidden',
      marginBottom: '1rem',
      minHeight: 220,
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      padding: '1.75rem 1.5rem',
      transition: 'border-color 0.3s, box-shadow 0.3s',
      boxShadow: phase === 'landed' ? '0 0 40px #ff3b7918' : 'none',
    }}>
      {isSpinning && (
        <>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 40, background: 'linear-gradient(to bottom, var(--card), transparent)', zIndex: 2, pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 40, background: 'linear-gradient(to top, var(--card), transparent)', zIndex: 2, pointerEvents: 'none' }} />
        </>
      )}
      {displayed && (
        <div style={{ textAlign: 'center', zIndex: 3 }}>
          <div style={{ marginBottom: '0.8rem' }}><CoachPlate name={displayed.name} winner={isDisplayedWCWinner} size={92} blur={isSpinning} /></div>
          <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--text)', marginBottom: '0.2rem', letterSpacing: '-0.02em' }}>
            {displayed.name}
          </div>
          <div style={{ fontSize: '0.86rem', color: '#b3c0ba', marginBottom: phase === 'landed' ? '0.75rem' : 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            {displayed.nationality}, {displayed.style}
            {isDisplayedWCWinner && <span style={{ fontSize: '0.8rem', padding: '0.1rem 0.35rem', background: '#FFD23F22', border: '1px solid #FFD23F55', borderRadius: '999px', color: '#FFD23F', fontWeight: 800 }}>{getSpinChipLabel(mode)}</span>}
          </div>
          {phase === 'landed' && landed && (
            <div style={{ animation: 'fade-in 0.3s ease both' }}>
              <Burst color={isWCWinner ? '#FFD23F' : '#2EC5FF'} tier={isWCWinner ? 2 : 0} y="50%" />
              <div style={{ fontSize: '0.875rem', color: '#dae4df', lineHeight: 1.5, marginBottom: '0.625rem', maxWidth: 280, margin: '0 auto 0.625rem' }}>
                {landed.description}
              </div>
              {isWCWinner && (
                <div style={{ display: 'inline-block', padding: '0.25rem 0.7rem', background: '#FFD23F22', color: '#FFD23F', border: '1px solid #FFD23F44', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 800 }}>
                  {getWCChipLabel(mode, landed)}
                </div>
              )}
            </div>
          )}
          {phase === 'idle' && (
            <div style={{ fontSize: '0.95rem', color: 'var(--mute)', marginTop: '0.4rem' }}>
              Hit spin to get your coach
            </div>
          )}
        </div>
      )}
    </div>
  )

  const storyBlock = phase === 'landed' && storyData && (
    <div style={{
      background: 'var(--card2)', border: '1px solid var(--card-border)',
      borderRadius: '0.75rem', padding: '1.1rem 1.25rem',
      marginBottom: '1rem', animation: 'fade-in 0.4s ease both',
    }}>
      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#ff3b79', marginBottom: '0.4rem' }}>
        Season outlook
      </div>
      <p style={{ fontSize: '0.97rem', color: 'var(--muted)', lineHeight: 1.6, margin: '0 0 0.75rem', fontStyle: 'normal' }}>
        {storyData.narrative}
      </p>
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.625rem', textAlign: 'center' }}>
        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#b3c0ba', marginBottom: '0.25rem' }}>
          Predicted Finish
        </div>
        <div style={{ fontSize: '1.6rem', fontWeight: 900, color: storyData.predictedColor, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
          {storyData.predictedPos}
        </div>
      </div>
    </div>
  )

  const fullPageButtons = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem', alignItems: 'center' }}>
      {isSpinning ? (
        <div style={{ width: '100%', padding: '0.875rem', background: 'transparent', border: '1px solid var(--border)', borderRadius: '0.75rem', textAlign: 'center', color: '#b3c0ba', fontSize: '0.875rem', fontWeight: 700 }}>
          Spinning…
        </div>
      ) : phase === 'landed' ? (
        <button
          onClick={() => onSelect(landed)}
          className="sx sx-btn lime"
        >
          Pick {landed?.name?.split(' ').pop()} as Coach
        </button>
      ) : (
        <button
          onClick={spin}
          className="sx sx-btn"
        >
          Spin for a coach
        </button>
      )}
      <button
        onClick={() => onSelect(null)}
        style={{ background: 'none', border: 'none', color: 'var(--mute)', minHeight: 44, fontSize: '1rem', cursor: 'pointer', fontWeight: 600 }}
      >
        Continue without a manager
      </button>
    </div>
  )

  // ── Inline (compact) mode — embedded in draft screen right column ───────────
  if (inline) {
    // Confirmed: show coach summary (2 short sentences max) — Start Season is in TeamStrengthPanel
    if (phase === 'confirmed' && landed) {
      const shortDesc = landed.description?.split(/[.!]/).filter(Boolean).slice(0, 2).join('. ').trim() + '.'
      return (
        <div style={{ background: 'var(--panel)', borderTop: '2px solid var(--lime)', borderRadius: 4, padding: '0.75rem 0.875rem', animation: 'fade-in 0.3s ease both' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <CoachPlate name={landed.name} winner={isWCWinner} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: '0.97rem', fontWeight: 900, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                {landed.name}
                {isWCWinner && <span style={{ fontSize: '0.78rem', padding: '0.1rem 0.3rem', background: '#FFD23F22', border: '1px solid #FFD23F55', borderRadius: '999px', color: '#FFD23F', fontWeight: 800 }}>Winner</span>}
              </div>
              <div style={{ fontSize: '0.82rem', color: '#b3c0ba' }}>{landed.nationality}, {landed.style}</div>
            </div>
            <span style={{ fontSize: '0.9rem', color: '#ff3b79', fontWeight: 800, flexShrink: 0 }}><Icon name="check" /></span>
          </div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#dae4df', lineHeight: 1.5 }}>
            {shortDesc}
          </div>
        </div>
      )
    }

    return (
      <div style={{ background: 'var(--panel)', borderTop: '2px solid rgba(191, 214, 203,.38)', borderRadius: 4, padding: '0.75rem 0.875rem', animation: 'fade-in 0.3s ease both' }}>
        <div className="ui-title" style={{ marginBottom: '0.7rem' }}>
          Your coach
        </div>

        {/* Compact reel */}
        <div style={{
          position: 'relative',
          background: 'var(--bg)',
          border: `1.5px solid ${phase === 'landed' ? '#ff3b7966' : 'var(--border2)'}`,
          borderRadius: '0.625rem',
          overflow: 'hidden',
          marginBottom: '0.625rem',
          padding: '0.625rem 0.75rem',
          display: 'flex', alignItems: 'center', gap: '0.625rem',
          minHeight: 76,
          transition: 'border-color 0.3s',
        }}>
          {isSpinning && (
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, var(--bg), transparent 20%, transparent 80%, var(--bg))', zIndex: 2, pointerEvents: 'none' }} />
          )}
          <CoachPlate name={displayed?.name} winner={isDisplayedWCWinner} blur={isSpinning} />
          <div style={{ flex: 1, minWidth: 0, zIndex: 3 }}>
            <div style={{ fontSize: '0.97rem', fontWeight: 900, color: 'var(--text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', filter: isSpinning ? 'blur(1px)' : 'none', transition: 'filter 0.08s' }}>
              {displayed?.name ?? '—'}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#b3c0ba', filter: isSpinning ? 'blur(1px)' : 'none', transition: 'filter 0.08s' }}>
              {displayed ? `${displayed.nationality}, ${displayed.style}` : '—'}
              {isDisplayedWCWinner && <span style={{ marginLeft: '0.3rem', color: '#FFD23F' }}>Winner</span>}
            </div>
          </div>
        </div>

        {/* Landed coach brief description */}
        {phase === 'landed' && landed && <Burst color={isWCWinner ? '#FFD23F' : '#2EC5FF'} tier={isWCWinner ? 2 : 0} y="60%" />}
        {phase === 'landed' && landed && (
          <div style={{ fontSize: '0.85rem', color: '#dae4df', lineHeight: 1.45, marginBottom: '0.625rem', animation: 'fade-in 0.3s ease both' }}>
            {landed.description?.split(/[.!]/).filter(Boolean)[0]}.
            {isWCWinner && <span style={{ color: '#FFD23F', fontWeight: 700 }}> {getWCChipLabel(mode, landed)}.</span>}
          </div>
        )}

        {/* Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {isSpinning ? (
            <div style={{ padding: '0.6rem', background: 'transparent', border: '1px solid var(--border2)', borderRadius: '0.5rem', textAlign: 'center', color: '#b3c0ba', fontSize: '0.92rem', fontWeight: 700 }}>
              Spinning…
            </div>
          ) : phase === 'landed' ? (
            <button
              onClick={() => { setPhase('confirmed'); onSelect(landed) }}
          className="sx sx-btn lime"
            >
              Confirm {landed?.name?.split(' ').pop()}
            </button>
          ) : (
            <button
              onClick={spin}
          className="sx sx-btn"
            >
              Spin for a coach
            </button>
          )}
        </div>
      </div>
    )
  }

  const buttons = fullPageButtons

  // ── Full-page mode (standalone screen) ──────────────────────────────────────
  return (
    <div style={{ minHeight: '100vh', position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem' }}>
      <div style={{ width: '100%', maxWidth: 480 }}>
        <button className="ui-link" onClick={onBack} style={{ color: 'var(--flood)', marginLeft: '-0.6rem' }}>
          <Icon name="back" />Back
        </button>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h1 className="ui-display" style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>Pick your coach</h1>
          <div style={{ fontSize: '0.85rem', color: '#b3c0ba' }}>
            {getSubtitle(mode)}
          </div>
        </div>
        {reelCard}
        {storyBlock}
        {buttons}
      </div>
    </div>
  )
}
