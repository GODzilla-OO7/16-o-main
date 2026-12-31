import { calcTeamStrength } from '../utils/simulator.js'
import { getPrimeRatings } from '../data/players.js'
import Icon from '../ui/icons.jsx'

function scaleDisplay(v) { return Math.max(1, Math.min(99, Math.round(v * 0.88 + 8))) }
function scalePrime(v)   { return Math.max(1, Math.min(99, v)) }
function getRating(player, ratingType, mode) {
  if (ratingType === 'prime') {
    const primeMap = getPrimeRatings(mode)
    return {
      overall: scalePrime(primeMap[player.name] ?? player.overall),
      batting: scalePrime(player.primeBatting ?? player.batting),
      bowling: scalePrime(player.primeBowling ?? player.bowling),
    }
  }
  return { overall: scaleDisplay(player.overall), batting: scaleDisplay(player.batting), bowling: scaleDisplay(player.bowling) }
}
const isOverseas = (p) => p.nationality !== 'India'

function getPredictedRank(str, mode) {
  if (mode === 'ipl') {
    if (str >= 85) return { pos: '1st–2nd',  label: 'Champions contender', color: '#FFD23F' }
    if (str >= 80) return { pos: 'Top 4',    label: 'Playoff favourite',   color: '#ff3b79' }
    if (str >= 75) return { pos: '5th–6th',  label: 'On the bubble',       color: '#ff3b79' }
    if (str >= 68) return { pos: '7th–8th',  label: 'Mid-table side',      color: '#dae4df' }
    return               { pos: 'Bottom 3',  label: 'Uphill battle',        color: '#ff6e4d' }
  }
  if (str >= 84) return { pos: 'Champions',    label: 'Tournament favourite', color: '#FFD23F' }
  if (str >= 78) return { pos: 'Semi-final',   label: 'Deep run expected',   color: '#ff3b79' }
  if (str >= 70) return { pos: 'Quarter-final',label: 'Competitive side',    color: '#ff3b79' }
  return               { pos: 'Group stage',   label: 'Underdog story',      color: '#dae4df' }
}

function getWriteup(avgBat, avgBowl, str) {
  const gap = avgBat - avgBowl
  if (gap > 6) {
    if (str >= 80) return 'A batting-heavy powerhouse — your top order will put up big totals.'
    return 'Strong batting; the bowling will need to punch above its weight.'
  }
  if (gap < -6) {
    if (str >= 80) return 'A bowling-first machine — contain the opposition and let the bowlers win it.'
    return 'Solid bowling unit; runs will need to come from unlikely heroes.'
  }
  if (str >= 82) return 'A well-balanced, top-quality XI — dangerous in all conditions.'
  if (str >= 76) return 'Solid all-round side. Capable of a deep run on your day.'
  return 'Balanced team — key match-winners will need to rise to the occasion.'
}

// ─── Overseas Slots Visual ───────────────────────────────────────────────────

function OverseasTracker({ team }) {
  const overseas = team.filter(p => isOverseas(p))
  const count = overseas.length
  const limit = 4
  const pct = (count / limit) * 100
  const barColor = count >= limit ? '#ff6e4d' : count >= 3 ? '#FFD23F' : '#ff3b79'

  return (
    <div style={{ marginTop: '0.875rem', padding: '0.75rem 0.875rem', background: 'var(--card2)', border: '1px solid var(--border)', borderRadius: '0.625rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#b3c0ba' }}>
          Overseas players
        </span>
        <span style={{ fontSize: '0.88rem', fontWeight: 900, color: barColor }}>
          {count}/{limit} used
        </span>
      </div>

      {/* 4 slot indicators */}
      <div style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.45rem' }}>
        {[0, 1, 2, 3].map(i => {
          const player = overseas[i]
          const filled = i < count
          return (
            <div
              key={i}
              title={player ? `${player.name} (${player.nationality})` : 'Empty slot'}
              style={{
                flex: 1,
                height: 28,
                borderRadius: '0.35rem',
                background: filled ? barColor + '22' : 'var(--border2)',
                border: `1.5px solid ${filled ? barColor : 'var(--border)'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.8rem', fontWeight: 700,
                color: filled ? barColor : 'var(--border)',
                overflow: 'hidden',
                transition: 'all 0.3s ease',
              }}
            >
              {filled ? <Icon name="plane" size={15} /> : null}
            </div>
          )
        })}
      </div>

      {/* Progress bar */}
      <div style={{ height: 3, background: 'var(--border2)', borderRadius: 2, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: barColor, borderRadius: 2, transition: 'width 0.4s ease' }} />
      </div>

      {count >= limit && (
        <div style={{ marginTop: '0.35rem', fontSize: '0.8rem', color: '#ff6e4d', fontWeight: 700 }}>
          Overseas limit reached — no more overseas picks
        </div>
      )}
    </div>
  )
}

// ─── Main Panel ──────────────────────────────────────────────────────────────

export default function TeamStrengthPanel({ team, manager, mode, ratingType = 'season', showPenalty = false, onStart, hideStartButton = false }) {
  if (!team || team.length === 0) return null

  const rawStr = calcTeamStrength(team, manager, mode, ratingType === 'prime' ? 'prime' : 'overall')

  // ── Weighted attribute formula — works correctly for free-positions teams ──
  // Uses each player's actual batting/bowling attribute weighted by role contribution.
  // A team of 5 bowlers correctly shows low batting (their bat attrs are ~8-20).
  const BAT_WEIGHT  = { opener: 1.0, 'top-order': 1.0, 'middle-order': 1.0, 'wicket-keeper': 0.9, 'all-rounder': 0.7, 'pace-bowler': 0.15, 'spin-bowler': 0.15 }
  const BOWL_WEIGHT = { opener: 0.1, 'top-order': 0.1, 'middle-order': 0.1, 'wicket-keeper': 0.1, 'all-rounder': 0.7, 'pace-bowler': 1.0,  'spin-bowler': 1.0  }

  let batWtdSum = 0, batWtTotal = 0
  let bowlWtdSum = 0, bowlWtTotal = 0

  team.forEach(p => {
    const r   = getRating(p, ratingType, mode)
    const bw  = BAT_WEIGHT[p.role]  ?? 0.5
    const blw = BOWL_WEIGHT[p.role] ?? 0.5
    batWtdSum  += r.batting * bw;   batWtTotal  += bw
    bowlWtdSum += r.bowling * blw;  bowlWtTotal += blw
  })

  const avgBat  = batWtTotal  > 0 ? Math.round(batWtdSum  / batWtTotal)  : 50
  const avgBowl = bowlWtTotal > 0 ? Math.round(bowlWtdSum / bowlWtTotal) : 50

  // ── Positioning penalty: only applied (and displayed) when showPenalty=true ──
  // Rule 1: any opener not in positions 1-3 → flat -3
  // Rule 2: any pure batsman behind any pure bowler → flat -2
  let penaltyPts = 0
  let openerPenalty = 0
  let batsmanPenalty = 0
  if (showPenalty) {
    const PURE_BAT_ROLES = new Set(['opener','top-order','middle-order'])
    const BOWL_ROLES_P   = new Set(['pace-bowler','spin-bowler'])
    const numOpeners    = team.filter(p => p.role === 'opener').length
    const openersInTop3 = team.slice(0, 3).filter(p => p.role === 'opener').length
    openerPenalty = (Math.max(0, Math.min(numOpeners, 2) - openersInTop3) > 0) ? 3 : 0

    // Only pure batters (opener/top-order/middle-order) trigger "batsman below bowler"
    // WK and all-rounders can bat anywhere — no penalty
    const firstBowlerIdx = team.findIndex(p => BOWL_ROLES_P.has(p.role))
    const lastPureBatIdx = team.reduce((acc, p, i) => PURE_BAT_ROLES.has(p.role) ? i : acc, -1)
    batsmanPenalty = (firstBowlerIdx !== -1 && lastPureBatIdx > firstBowlerIdx) ? 2 : 0

    penaltyPts = openerPenalty + batsmanPenalty
  }
  // Bonus only applies if the coach has won this specific competition (matches simulator.js logic)
  const managerBonus = (manager && manager.wcWinnerFor?.includes(mode)) ? (manager.bonus?.strength ?? 0) : 0
  const baseOvr = Math.round((avgBat + avgBowl) / 2)
  const avgOvr  = Math.max(1, Math.min(99, baseOvr - penaltyPts + managerBonus))

  const rank    = getPredictedRank(rawStr, mode)
  const writeup = getWriteup(avgBat, avgBowl, rawStr)
  const hasPenalty = showPenalty && penaltyPts > 0
  const hasBonus   = managerBonus > 0

  const Bar = ({ label, value, color }) => (
    <div style={{ marginBottom: '0.6rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
        <span style={{ fontSize: '0.8rem', color: '#b3c0ba', fontWeight: 700 }}>{label}</span>
        <span style={{ fontSize: '0.88rem', fontWeight: 900, color }}>{value}</span>
      </div>
      <div style={{ height: 9, background: 'var(--border2)', borderRadius: 2, transform: 'skewX(-8deg)', overflow: 'hidden' }}>
        <div style={{ width: `${value}%`, height: '100%', background: color, transition: 'width 0.5s ease' }} />
      </div>
    </div>
  )

  return (
    <div style={{ background: 'var(--panel)', borderTop: '2px solid rgba(191, 214, 203,.38)', borderRadius: 4, padding: '1rem 1.1rem', marginTop: '0.75rem', animation: 'fade-in 0.3s ease both' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem' }}>
        <span className="ui-title">Team strength</span>
        <span className="ui-num" style={{ fontSize: '2.2rem', color: '#FFD23F' }}>{avgOvr}</span>
      </div>

      <Bar label="Batting"  value={avgBat}  color="#ff3b79" />
      <Bar label="Bowling"  value={avgBowl} color="#2EC5FF" />
      {/* Overall bar — shows penalty/bonus adjustments inline when active */}
      <div style={{ marginBottom: (hasPenalty || hasBonus) ? '0.25rem' : '0.6rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
          <span style={{ fontSize: '0.8rem', color: '#b3c0ba', fontWeight: 700 }}>Overall</span>
          <span style={{ fontSize: '0.88rem', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            {(hasPenalty || hasBonus) && (
              <span style={{ color: '#98a8a0', textDecoration: 'line-through', fontSize: '0.82rem' }}>{baseOvr}</span>
            )}
            <span style={{ color: '#FFD23F' }}>{avgOvr}</span>
            {hasPenalty && (
              <span style={{ color: '#ff6e4d', fontSize: '0.8rem', fontWeight: 800 }}>−{penaltyPts}</span>
            )}
            {hasBonus && (
              <span style={{ color: '#ff3b79', fontSize: '0.8rem', fontWeight: 800 }}>+{managerBonus}</span>
            )}
          </span>
        </div>
        <div style={{ height: 9, background: 'var(--border2)', borderRadius: 2, transform: 'skewX(-8deg)', overflow: 'hidden' }}>
          <div style={{ width: `${avgOvr}%`, height: '100%', background: '#FFD23F', transition: 'width 0.5s ease' }} />
        </div>
      </div>
      {(hasPenalty || hasBonus) && (
        <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.4rem', lineHeight: 1.5 }}>
          {openerPenalty > 0 && <div style={{ color: '#FFD23F' }}>−3: openers not in positions 1–3</div>}
          {batsmanPenalty > 0 && <div style={{ color: '#FFD23F' }}>−2: pure batsman below a bowler</div>}
          {hasBonus && <div style={{ color: '#ff3b79' }}>+{managerBonus}: coach bonus</div>}
        </div>
      )}

      {/* Manager bonus display */}
      {manager && (
        <div style={{ marginTop: '0.6rem', padding: '0.4rem 0.65rem', background: 'var(--border2)', borderRadius: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Icon name="user" size={18} style={{ color: 'var(--sky)' }} />
          <span style={{ fontSize: '0.82rem', color: '#dae4df', fontWeight: 600 }}>{manager.name}</span>
          <span style={{ marginLeft: 'auto', fontSize: '0.8rem', fontWeight: 700 }}>
            {manager.wcWinnerFor?.includes(mode)
              ? <span style={{ color: '#ff3b79' }}>+{manager.bonus?.strength ?? 0} strength</span>
              : <span style={{ color: '#b3c0ba' }}>No mode bonus</span>
            }
          </span>
        </div>
      )}

      {/* Predicted rank — only shown once coach is selected */}
      {manager ? (
        <>
          <div style={{ marginTop: '0.875rem', padding: '0.625rem 0.875rem', background: rank.color + '12', border: `1px solid ${rank.color}33`, borderRadius: '0.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#b3c0ba', fontWeight: 700 }}>Predicted finish</span>
              <span style={{ fontSize: '0.97rem', fontWeight: 900, color: rank.color }}>{rank.pos}</span>
            </div>
            <div style={{ fontSize: '0.82rem', color: rank.color, fontWeight: 600, opacity: 0.8 }}>{rank.label}</div>
          </div>
          <div style={{ marginTop: '0.625rem', fontSize: '0.85rem', color: '#b3c0ba', lineHeight: 1.5 }}>
            {writeup}
          </div>
        </>
      ) : null}

      {/* Start Season button — shown once coach is confirmed (hidden when parent renders it separately) */}
      {!hideStartButton && onStart && manager && (
        <button className="sx sx-btn" onClick={onStart} style={{ marginTop: '1.1rem', minHeight: 64, fontSize: '1.6rem' }}>
          <Icon name="play" />START SEASON
        </button>
      )}
    </div>
  )
}
