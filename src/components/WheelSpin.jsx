import { useState, useRef, useEffect } from 'react'
import { getPrimeRatings } from '../data/players.js'
import Icon from '../ui/icons.jsx'
import { Burst, CountUp } from '../ui/Burst.jsx'

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ─── Role display ─────────────────────────────────────────────────────────

function roleCategory(role) {
  if (role === 'wicket-keeper') return 'Keeper'
  if (role === 'all-rounder')  return 'All-rounder'
  if (['pace-bowler','spin-bowler'].includes(role)) return role === 'pace-bowler' ? 'Pace' : 'Spin'
  return roleName(role)
}

const CAT_COLOR = {
  'Opener': '#ff6696', 'Top Order': '#ff6696', 'Mid Order': '#ff6696',
  'Keeper': '#FFD23F', 'All-rounder': '#6ede9d', 'Pace': '#ff927a', 'Spin': '#2EC5FF',
}

// ─── Spin rarity ─────────────────────────────────────────────────────────

function spinRarity(entry) {
  if (!entry?.players?.length) return null
  const sorted = [...entry.players].map(p => scaleDisplay(p.overall)).sort((a, b) => b - a)
  const top5   = sorted.slice(0, Math.min(5, sorted.length))
  const avg    = top5.reduce((s, v) => s + v, 0) / top5.length
  if (avg >= 91) return { label: 'Legendary squad', tier: 3 }
  if (avg >= 84) return { label: 'Elite squad', tier: 2 }
  if (avg >= 77) return { label: 'Rare squad', tier: 1 }
  if (avg >= 70) return { label: 'Solid squad', tier: 0 }
  return null
}

// ─── Auction budget ───────────────────────────────────────────────────────

export const STARTING_BUDGET = 110  // ₹110 cr

// Price in crores based on display overall rating (1–99).
// Quadratic curve: unknowns ≈ ₹0.5cr, stars ≈ ₹20-30cr.
export function calcPrice(rating) {
  const raw = 0.5 + Math.pow(Math.max(0, rating - 58) / 41, 2) * 29.5
  return Math.round(Math.min(30, raw) * 2) / 2   // round to nearest 0.5
}

function fmtCr(cr) {
  return cr >= 1 ? `₹${cr}cr` : `₹${Math.round(cr * 100)}L`
}

// ─── Rating scaling + prime ───────────────────────────────────────────────

function scaleDisplay(v) { return Math.max(1, Math.min(99, Math.round(v * 0.88 + 8))) }
// Prime shows the player's career peak — no inflation, raw historical best
function scalePrime(v)   { return Math.max(1, Math.min(99, v)) }

function displayRating(player, ratingType, mode) {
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

// ─── IPL overseas rule ────────────────────────────────────────────────────

// In IPL only India-nationality players count as domestic; all others are overseas
const isOverseas = (p) => p.nationality !== 'India'

// ─── Position enforcement ─────────────────────────────────────────────────

// With composition: returns which roles are over-quota (should be locked out)
// and which roles are strictly needed right now (must-pick)
function getPositionNeeds(team, composition) {
  const remaining = 11 - team.length
  const needs = []

  if (composition) {
    // Count how many of each role are already drafted
    const filled = {}
    for (const p of team) filled[p.role] = (filled[p.role] || 0) + 1
    // Find roles that still have quota and haven't been filled
    for (const [role, quota] of Object.entries(composition)) {
      const have = filled[role] || 0
      const still = quota - have
      if (still > 0) {
        // Is it a must-pick? Yes if remaining slots === total still needed across all roles
        const totalStillNeeded = Object.entries(composition)
          .reduce((s, [r, q]) => s + Math.max(0, q - (filled[r] || 0)), 0)
        needs.push({ role, label: roleName(role), must: remaining <= totalStillNeeded && still >= remaining })
      }
    }
  } else {
    // Fallback: original hard-coded rules
    const hasWK   = team.some(p => p.role === 'wicket-keeper')
    const openers = team.filter(p => p.role === 'opener').length
    const bowlers = team.filter(p => ['pace-bowler','spin-bowler'].includes(p.role)).length
    if (!hasWK)      needs.push({ role: 'wicket-keeper', label: 'WK',    must: remaining <= 1 })
    if (openers < 2) needs.push({ role: 'opener',        label: 'Opener', must: remaining <= (2 - openers) })
    if (bowlers < 3) needs.push({ role: 'bowler',        label: 'Bowler', must: remaining <= (3 - bowlers) })
  }
  return needs
}

// Cup-mode mandatory minimums: ≥1 WK, ≥1 opener, ≥1 bowler — enforced even when freePositions=true
function getCupMinimumNeeds(team) {
  const remaining = 11 - team.length
  const needs = []
  const hasWK     = team.some(p => p.role === 'wicket-keeper')
  const hasOpener = team.some(p => p.role === 'opener')
  const hasBowler = team.some(p => p.role === 'pace-bowler' || p.role === 'spin-bowler')
  const unmet = (!hasWK ? 1 : 0) + (!hasOpener ? 1 : 0) + (!hasBowler ? 1 : 0)
  if (!hasWK)     needs.push({ role: 'wicket-keeper', label: 'WK',    must: remaining <= unmet })
  if (!hasOpener) needs.push({ role: 'opener',        label: 'Opener', must: remaining <= unmet })
  if (!hasBowler) needs.push({ role: 'bowler',        label: 'Bowler', must: remaining <= unmet })
  return needs
}

// Is a player's role already full per the composition?
function isRoleFull(player, team, composition) {
  if (!composition) return false
  const quota = composition[player.role] || 0
  const have  = team.filter(p => p.role === player.role).length
  return have >= quota
}

function roleName(role) {
  const m = { 'opener': 'Opener', 'top-order': 'Top Order', 'middle-order': 'Mid Order',
    'wicket-keeper': 'WK', 'all-rounder': 'All-Rdr', 'pace-bowler': 'Pace', 'spin-bowler': 'Spin' }
  return m[role] || role
}

function isBowler(p) { return ['pace-bowler','spin-bowler'].includes(p.role) }
function satisfiesNeed(player, need) {
  if (need.role === 'bowler') return isBowler(player)
  return player.role === need.role
}

// Extract year from season string or number ("2024" → "2024", "2019 ODI WC" → "2019", 2019 → "2019")
function extractYear(season) {
  if (typeof season === 'number') return String(season)
  return season?.match(/\d{4}/)?.[0] ?? String(season ?? '')
}

// ─── Main ─────────────────────────────────────────────────────────────────

const MARQUEE_THRESHOLD = 86  // display overall at/above this triggers a bidding war

export default function WheelSpin({
  mode, settings, composition, slotIndex, totalSlots,
  draftedIds, releasedPlayerIds, team, rerollsLeft, onReroll, onResult,
  budget, onSpend, onRetryFromBeginning, onRetryBidding,
  biddingWarsUsed = 0, onBiddingWar,
  biddingWarsEnabled = true,
}) {
  const [phase, setPhase]             = useState('idle')
  const [landedEntry, setLandedEntry] = useState(null)
  const [cycleEntry, setCycleEntry]   = useState(null)
  const [activeBiddingPlayer, setActiveBiddingPlayer] = useState(null)  // triggers bidding war overlay
  const cycleRef = useRef(null)

  const entries             = settings.filteredEntries
  const hardMode            = settings.hardMode
  const ratingType          = settings.ratingType || 'season'
  const freePositions       = settings.freePositions ?? false
  const inCupDraft          = settings.inCupDraft ?? false
  const overseasLimitEnabled = settings.overseasLimit ?? true

  // Position needs — full composition enforcement unless freePositions.
  // In cup draft mode, even with freePositions=true, enforce the 3 mandatory minimums (WK/opener/bowler).
  const needs    = !freePositions ? getPositionNeeds(team, composition)
                 : inCupDraft     ? getCupMinimumNeeds(team)
                 : []
  const mustPick = needs.find(n => n.must) || null

  // IPL overseas rule — only enforced when overseasLimit is ON
  const isIPLMode            = mode === 'ipl'
  const overseasInTeam       = isIPLMode ? team.filter(p => isOverseas(p)).length : 0
  const overseasLimitReached = isIPLMode && overseasLimitEnabled && overseasInTeam >= 4

  useEffect(() => () => clearTimeout(cycleRef.current), [])
  useEffect(() => { window.scrollTo(0, 0) }, [])

  function startSpin() {
    setPhase('spinning')
    setLandedEntry(null)

    // ── Pre-filter entries so we NEVER land on an impossible squad ──────────
    // A squad is valid if it has at least one player we can actually pick:
    //   • not already drafted (by id or name)
    //   • satisfies the current mandatory role (if any)
    //   • role slot not yet full per composition
    //   • not overseas-blocked (IPL: max 4 overseas)

    const draftedNameSet  = new Set(team.map(p => p.name))
    const currentNeeds    = !freePositions ? getPositionNeeds(team, composition)
                          : inCupDraft     ? getCupMinimumNeeds(team)
                          : []
    const currentMust     = currentNeeds.find(n => n.must) || null
    const overseasInTeamNow = isIPLMode ? team.filter(p => isOverseas(p)).length : 0
    const overseasFull    = isIPLMode && overseasLimitEnabled && overseasInTeamNow >= 4

    const budgetExhausted = budget != null && budget < 0.5

    function playerIsPickable(p) {
      // Already drafted?
      if (draftedIds.has(p.id) || draftedNameSet.has(p.name)) return false
      // Released last season (impact sub out or not retained) — blocked by name for one auction
      if (releasedPlayerIds?.has(p.name)) return false
      // Pakistani players are barred from the IPL since 2009
      if (isIPLMode && p.nationality === 'Pakistan') return false
      // Role quota full? (skipped in freePositions mode)
      if (!freePositions && isRoleFull(p, team, composition)) return false
      // Mandatory role not satisfied? (skipped in freePositions mode)
      if (currentMust && !satisfiesNeed(p, currentMust)) return false
      // Overseas blocked? (skipped when overseasLimit is OFF)
      if (overseasFull && isOverseas(p)) return false
      // Over budget? (skip check if budget exhausted — must always be able to proceed)
      if (!budgetExhausted && budget != null) {
        const price = calcPrice(displayRating(p, ratingType, mode).overall)
        if (price > budget) return false
      }
      return true
    }

    const spinnable = entries.filter(entry =>
      entry.players.some(playerIsPickable)
    )

    // Released players are NEVER relaxable — always excluded regardless of fallback tier
    const notReleased = p => !releasedPlayerIds?.has(p.name)

    // Tiered fallbacks: relax constraints one at a time so we always spin somewhere
    let pool = spinnable
    if (pool.length === 0) {
      // Relax mustPick (keep overseas + budget + released block)
      pool = entries.filter(entry =>
        entry.players.some(p =>
          !draftedIds.has(p.id) && !draftedNameSet.has(p.name) &&
          notReleased(p) &&
          (freePositions || !isRoleFull(p, team, composition)) &&
          !(overseasFull && isOverseas(p)) &&
          (budgetExhausted || budget == null || calcPrice(displayRating(p, 'season').overall) <= budget)
        )
      )
    }
    if (pool.length === 0) {
      // Relax overseas too (keep budget + released block)
      pool = entries.filter(entry =>
        entry.players.some(p =>
          !draftedIds.has(p.id) && !draftedNameSet.has(p.name) &&
          notReleased(p) &&
          (freePositions || !isRoleFull(p, team, composition)) &&
          (budgetExhausted || budget == null || calcPrice(displayRating(p, 'season').overall) <= budget)
        )
      )
    }
    if (pool.length === 0) {
      // Relax budget too — still keep released block
      pool = entries.filter(entry =>
        entry.players.some(p =>
          !draftedIds.has(p.id) && !draftedNameSet.has(p.name) &&
          notReleased(p) &&
          (freePositions || !isRoleFull(p, team, composition))
        )
      )
    }
    if (pool.length === 0) pool = entries  // absolute last resort (budget exhausted + fully constrained)
    const shuffled = shuffle(pool)
    const chosen = shuffled[Math.floor(Math.random() * shuffled.length)]
    const TOTAL_TICKS = 18
    // The squad you get must be the last one to roll in, so it never goes past on the way there.
    const passing = shuffled.length > 1 ? shuffled.filter(e => e !== chosen) : shuffled
    let i = 0

    // Cubic ease-out: starts at 30ms, smoothly decelerates to 220ms over TOTAL_TICKS
    function getInterval(tick) {
      const t = tick / TOTAL_TICKS
      return Math.round(30 + 190 * (t * t * t))
    }

    function tick() {
      i++
      const isLast = i >= TOTAL_TICKS
      import('../utils/audioEngine.js').then(m => m.playTickClick()).catch(() => {})
      // Use shuffled pool so years change throughout the animation
      setCycleEntry(isLast ? chosen : passing[i % passing.length])
      if (isLast) {
        // Hold the squad it stopped on long enough to read. It used to change after a tenth of a
        // second, so the name people remembered was the one before it.
        cycleRef.current = setTimeout(() => {
          setLandedEntry(chosen)
          setPhase('selecting')
        }, 1150)
      } else {
        cycleRef.current = setTimeout(tick, getInterval(i))
      }
    }
    cycleRef.current = setTimeout(tick, getInterval(0))
  }

  function spin() {
    if (phase === 'spinning') return
    startSpin()
  }

  function spinAgain() {
    if (rerollsLeft <= 0) return
    clearTimeout(cycleRef.current)
    onReroll()
    setLandedEntry(null)
    setCycleEntry(null)
    // Auto-spin immediately on reroll
    startSpin()
  }

  function pickPlayer(player, overridePriceCr) {
    const price = overridePriceCr ?? (budget != null ? calcPrice(displayRating(player, 'season').overall) : null)
    if (onSpend && price != null) {
      onSpend(Math.min(price, budget))   // never go below 0
    }
    // Attach the IPL squad they came from so TeamSheet can display it
    const enriched = {
      ...player,
      iplTeam: landedEntry?.teamName ?? null,
      iplYear: landedEntry?.season   ?? null,
    }
    onResult(enriched)
    setPhase('idle')
    setLandedEntry(null)
    setCycleEntry(null)
  }

  function tryPickPlayer(player) {
    // Check if this is a marquee player that should trigger a bidding war
    const displayOvr = displayRating(player, ratingType, mode).overall
    const basePrice  = calcPrice(displayRating(player, 'season').overall)
    const isMarquee  = displayOvr >= MARQUEE_THRESHOLD && !player._budgetBlocked
    const canBid     = biddingWarsEnabled && budget != null && biddingWarsUsed < 4
    if (isMarquee && canBid && Math.random() < 0.6) {
      setActiveBiddingPlayer({ player, basePrice })
      onBiddingWar?.()
      return
    }
    pickPlayer(player)
  }

  // Build + sort player list — always descending overall, eligible first when mustPick
  const draftedNames = new Set(team.map(p => p.name))
  const rawPlayers = landedEntry
    ? landedEntry.players.filter(p =>
        !draftedIds.has(p.id) &&
        !draftedNames.has(p.name) &&
        !releasedPlayerIds?.has(p.name)   // released players never appear in the pick list
      )
    : []

  // Always sort by overall descending
  const sortByOvr = arr => [...arr].sort((a, b) =>
    displayRating(b, ratingType, mode).overall - displayRating(a, ratingType, mode).overall
  )

  const budgetExhaustedDisplay = budget != null && budget < 0.5

  function withBudget(p) {
    const price = budget != null ? calcPrice(displayRating(p, 'season').overall) : null
    const budgetBlocked = price != null && price > budget
    return { ...p, _price: price, _budgetBlocked: budgetBlocked }
  }

  let squadPlayers
  if (mustPick) {
    const eligible   = sortByOvr(rawPlayers.filter(p => satisfiesNeed(p, mustPick) && (freePositions || !isRoleFull(p, team, composition))))
    const ineligible = sortByOvr(rawPlayers.filter(p => !satisfiesNeed(p, mustPick) || (!freePositions && isRoleFull(p, team, composition))))
    if (eligible.length === 0) {
      squadPlayers = sortByOvr(rawPlayers).map(p => ({ ...withBudget(p), _eligible: false }))
    } else {
      squadPlayers = [
        ...eligible.map(p => ({ ...withBudget(p), _eligible: true })),
        ...ineligible.map(p => ({ ...withBudget(p), _eligible: false })),
      ]
    }
  } else {
    squadPlayers = sortByOvr(rawPlayers).map(p => ({
      ...withBudget(p),
      _eligible: freePositions || !isRoleFull(p, team, composition),
    }))
  }

  const allDrafted = landedEntry && rawPlayers.length === 0

  // Detect stuck state: all players ineligible (role-full per composition)
  const hasAnyEligible = squadPlayers.some(p => p._eligible)
  const isStuck = !allDrafted && squadPlayers.length > 0 && !hasAnyEligible

  // When stuck with no rerolls → unlock all so user can always proceed
  if (isStuck && rerollsLeft === 0) {
    squadPlayers = squadPlayers.map(p => ({ ...p, _eligible: true }))
  }

  // Auto-reroll when stuck but rerolls are available
  useEffect(() => {
    if (phase === 'selecting' && isStuck && rerollsLeft > 0) {
      spinAgain()
    }
  }, [phase, landedEntry])  // eslint-disable-line react-hooks/exhaustive-deps

  // Budget truly stuck: no rerolls AND no affordable eligible players
  const isBudgetStuck = rerollsLeft === 0 &&
    squadPlayers.filter(p => p._eligible && !p._budgetBlocked).length === 0

  return (
    <div style={{ width: '100%' }}>
      {/* Bidding War overlay */}
      {activeBiddingPlayer && (
        <BiddingWarOverlay
          player={activeBiddingPlayer.player}
          basePrice={activeBiddingPlayer.basePrice}
          ratingType={ratingType}
          onWin={(finalPriceCr) => {
            setActiveBiddingPlayer(null)
            pickPlayer(activeBiddingPlayer.player, finalPriceCr)
          }}
          onPass={() => {
            setActiveBiddingPlayer(null)
            // Free re-spin — rival won the player, no reroll used
            setLandedEntry(null)
            setCycleEntry(null)
            startSpin()
          }}
        />
      )}

      {phase !== 'selecting' ? (
        <SpinPhase
          phase={phase}
          cycleEntry={cycleEntry}
          slotIndex={slotIndex}
          totalSlots={totalSlots}
          needs={needs}
          mustPick={mustPick}
          rerollsLeft={rerollsLeft}
          budget={budget}
          isIPLMode={isIPLMode}
          overseasInTeam={overseasInTeam}
          overseasLimitReached={overseasLimitReached}
          overseasLimitEnabled={overseasLimitEnabled}
          onSpin={spin}
        />
      ) : (
        <SelectPhase
          entry={landedEntry}
          players={squadPlayers}
          allDrafted={allDrafted}
          compositionUnlocked={isStuck && rerollsLeft === 0}
          budgetExhausted={budgetExhaustedDisplay}
          budgetStuck={isBudgetStuck}
          hardMode={hardMode}
          ratingType={ratingType}
          mode={mode}
          needs={needs}
          mustPick={mustPick}
          slotIndex={slotIndex}
          totalSlots={totalSlots}
          rerollsLeft={rerollsLeft}
          overseasInTeam={overseasInTeam}
          overseasLimitReached={overseasLimitReached}
          overseasLimitEnabled={overseasLimitEnabled}
          isIPLMode={isIPLMode}
          budget={budget}
          onPick={tryPickPlayer}
          onSpinAgain={spinAgain}
          onRetryFromBeginning={onRetryFromBeginning}
          onRetryBidding={onRetryBidding}
        />
      )}
    </div>
  )
}

// ─── Spin phase ───────────────────────────────────────────────────────────

function BudgetBar({ budget }) {
  if (budget == null) return null
  const pct   = Math.max(0, Math.min(100, (budget / STARTING_BUDGET) * 100))
  const color = budget < 20 ? '#ff6e4d' : budget < 40 ? '#FFD23F' : '#6ede9d'
  return (
    <div style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.35rem' }}>
        <span style={{ fontSize: '0.9rem', color: 'var(--mute)' }}>{budget < 20 ? 'Purse running low' : 'Purse left'}</span>
        <span><b className="ui-num" style={{ fontSize: '1.5rem', color }}>{fmtCr(budget)}</b> <span style={{ fontSize: '0.85rem', color: 'var(--mute)' }}>of ₹{STARTING_BUDGET}cr</span></span>
      </div>
      <div style={{ height: 10, background: 'rgba(191, 214, 203,.16)', borderRadius: 2, overflow: 'hidden', transform: 'skewX(-8deg)' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, transition: 'width 0.45s cubic-bezier(.16,1,.3,1), background 0.3s' }} />
      </div>
    </div>
  )
}

function OverseasTracker({ overseasInTeam, limitReached }) {
  return (
    <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem', color: limitReached ? '#ffa28d' : 'var(--mute)' }}>
      <Icon name="plane" size={16} />
      <span style={{ flex: 1 }}>{limitReached ? 'Overseas places full' : 'Overseas players'}</span>
      <span role="img" aria-label={`${overseasInTeam} of 4`} style={{ display: 'flex', gap: 5 }}>
        {[0, 1, 2, 3].map(i => (
          <i key={i} style={{ width: 24, height: 12, borderRadius: 2, transform: 'skewX(-8deg)', transition: 'background 0.2s', background: i < overseasInTeam ? (limitReached ? '#ff6e4d' : 'var(--sky)') : 'rgba(191, 214, 203,.18)' }} />
        ))}
      </span>
    </div>
  )
}

const BULBS = (() => {
  const out = [], nx = 11, ny = 6
  for (let i = 0; i < nx; i++) out.push([`${4 + (92 * i) / (nx - 1)}%`, '7px'])
  for (let i = 1; i <= ny; i++) out.push(['calc(100% - 7px)', `${(100 * i) / (ny + 1)}%`])
  for (let i = nx - 1; i >= 0; i--) out.push([`${4 + (92 * i) / (nx - 1)}%`, 'calc(100% - 7px)'])
  for (let i = ny; i >= 1; i--) out.push(['7px', `${(100 * i) / (ny + 1)}%`])
  return out
})()

function ReelRow({ entry, off }) {
  if (!entry) return <div className="reel-row off" style={{ '--tc': '#326a58' }} />
  return (
    <div className={`reel-row ${off ? 'off' : ''}`} style={{ '--tc': entry.color }}>
      <b>{entry.teamName}</b><span>{extractYear(entry.season)}</span>
    </div>
  )
}

function SpinPhase({ phase, cycleEntry, slotIndex, totalSlots, needs, mustPick, rerollsLeft, budget, isIPLMode, overseasInTeam, overseasLimitReached, overseasLimitEnabled, onSpin }) {
  const isSpinning = phase === 'spinning'

  // Presentation only: remember the entries that just went past so the reel has rows
  // above and below, and notice when the ticks stop so the lights can lock on.
  const trail = useRef([])
  const ticks = useRef(0)
  if (cycleEntry && trail.current[0] !== cycleEntry) { trail.current = [cycleEntry, ...trail.current].slice(0, 3); ticks.current++ }
  if (!isSpinning) ticks.current = 0
  const [hit, setHit] = useState(false)
  useEffect(() => {
    setHit(false)
    if (!isSpinning || !cycleEntry) return
    const t = setTimeout(() => setHit(true), 235)   // slowest tick is 220ms, so this only fires on the last one
    return () => clearTimeout(t)
  }, [cycleEntry, isSpinning])
  const [now, prev, prev2] = trail.current

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.15rem', padding: '1.25rem 1rem 1.5rem' }}>
      <div style={{ width: '100%', maxWidth: 420, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '1rem' }}>
        <h1 className="ui-display" style={{ fontSize: '2.3rem' }}>Pick {slotIndex + 1} <span style={{ fontSize: '0.6em', color: 'var(--mute)' }}>of {totalSlots}</span></h1>
        <span style={{ fontSize: '0.95rem', color: 'var(--mute)' }}><b style={{ color: 'var(--flood)' }}>{rerollsLeft}</b> reroll{rerollsLeft !== 1 ? 's' : ''} left</span>
      </div>

      {mustPick && (
        <div style={{ width: '100%', maxWidth: 420, display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--gold)', fontWeight: 600, fontSize: '0.95rem' }}>
          <Icon name="alert" size={18} />You must pick a {mustPick.label} this round
        </div>
      )}

      <div className={`wheel-ticker reel ${isSpinning ? 'on' : ''} ${hit ? 'hit' : ''}`}>
        <div className="reel-bulbs" aria-hidden="true">{BULBS.map(([left, top], i) => <i key={i} style={{ left, top, '--i': i % 6 }} />)}</div>
        <span className="reel-arrow l" /><span className="reel-arrow r" />
        <div className="reel-win" aria-live="polite">
          {now ? (
            <div key={ticks.current} className={`reel-strip ${isSpinning ? 'go' : ''}`} style={{ '--tick': `${Math.round(30 + 190 * Math.pow(Math.min(18, ticks.current) / 18, 3))}ms` }}>
              <ReelRow entry={prev2 ?? prev} off /><ReelRow entry={now} /><ReelRow entry={prev} off /><ReelRow entry={prev2} off />
            </div>
          ) : (
            <div className="reel-idle">
              <b className="ui-display" style={{ fontSize: '2.1rem' }}>{isSpinning ? '' : 'Who’s up next?'}</b>
              <span style={{ color: 'var(--mute)', fontSize: '0.95rem' }}>{isSpinning ? '' : 'Spin to land on a squad'}</span>
            </div>
          )}
        </div>
      </div>

      <button className="spin-btn sx sx-btn" onClick={onSpin} disabled={isSpinning} style={{ maxWidth: 406, minHeight: 72, fontSize: '2.1rem' }}>
        {isSpinning ? 'Spinning…' : <><Icon name="spin" />Spin</>}
      </button>

      {(budget != null || (isIPLMode && overseasLimitEnabled)) && (
        <div style={{ width: '100%', maxWidth: 406, display: 'grid', gap: '0.9rem', marginTop: '0.35rem' }}>
          <BudgetBar budget={budget} />
          {isIPLMode && overseasLimitEnabled && <OverseasTracker overseasInTeam={overseasInTeam} limitReached={overseasLimitReached} />}
        </div>
      )}
    </div>
  )
}

// ─── Select phase ─────────────────────────────────────────────────────────

function SelectPhase({ entry, players, allDrafted, compositionUnlocked, budgetExhausted, budgetStuck, hardMode, ratingType, mode, needs, mustPick, slotIndex, totalSlots, rerollsLeft, overseasInTeam, overseasLimitReached, overseasLimitEnabled, isIPLMode, budget, onPick, onSpinAgain, onRetryFromBeginning, onRetryBidding }) {
  const canReroll = rerollsLeft > 0
  const year      = extractYear(entry.season)
  const rarity    = spinRarity(entry)
  const pickable  = p => p._eligible && !p._budgetBlocked && !(overseasLimitReached && isIPLMode && isOverseas(p))
  const star      = players.find(pickable)
  const count     = players.filter(p => p._eligible && !p._budgetBlocked).length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <Burst color={rarity?.tier >= 3 ? '#FFD23F' : entry.color} tier={rarity?.tier ?? 0} y="34%" />

      {/* Budget stuck overlay */}
      {budgetStuck && (
        <div style={{
          position: 'absolute', inset: 0, zIndex: 10, background: 'var(--ink-2)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: '0.8rem', padding: '2rem 1.25rem', textAlign: 'center', animation: 'fade-in 0.3s ease both',
        }}>
          <Icon name="rupee" size={52} style={{ color: 'var(--crimson)' }} />
          <h2 className="ui-display" style={{ fontSize: '2.2rem' }}>Your purse is empty</h2>
          <p style={{ color: '#dae4df', lineHeight: 1.45, maxWidth: 300, marginBottom: '0.6rem' }}>
            You can’t afford any player left on the wheel. Start the picks again with a full purse, or go back.
          </p>
          <button className="sx sx-btn" onClick={onRetryBidding}><Icon name="spin" />Restart my picks</button>
          <button className="ui-link" onClick={onRetryFromBeginning}>Go back</button>
        </div>
      )}

      {/* The reveal */}
      <div key={`${entry.teamName}-${entry.season}`} className="land" style={{ '--tc': entry.color }}>
        <div className="land-rays" aria-hidden="true" />
        <div className="land-team">
          {rarity && <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.4rem', fontWeight: 700, fontSize: '1rem', color: rarity.tier >= 2 ? '#FFE98F' : '#fff' }}><Icon name={rarity.tier >= 3 ? 'crown' : 'bolt'} size={18} />{rarity.label}</div>}
          <h1 className="ui-display" style={{ fontSize: '2.35rem', textShadow: '0 3px 12px rgba(14, 32, 27,.5)' }}>{entry.teamName} {year}</h1>
        </div>
        {star && (
          <div className="land-star">
            <span className="sx ui-num land-ovr">{hardMode ? '?' : <CountUp to={displayRating(star, ratingType, mode).overall} from={40} ms={650} delay={260} />}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.92rem', color: 'rgba(255,255,255,.85)' }}>{hardMode ? 'Ratings are hidden' : 'Best you can sign'}</div>
              <div style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: '1.6rem', lineHeight: 1.05 }}>{hardMode ? `${players.length} players to choose from` : star.name}</div>
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gap: '0.7rem', padding: '0.8rem 1.1rem 0.4rem', background: 'var(--ink-2)' }}>
        {budget != null && <BudgetBar budget={budget} />}
        {budgetExhausted && <div style={{ fontSize: '0.92rem', color: '#ffa28d', fontWeight: 600 }}>Purse empty. Only free players are left to you.</div>}
        {isIPLMode && overseasLimitEnabled && <OverseasTracker overseasInTeam={overseasInTeam} limitReached={overseasLimitReached} />}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', minHeight: 44 }}>
          <span style={{ fontSize: '0.95rem', color: compositionUnlocked ? '#ffa28d' : mustPick ? 'var(--gold)' : '#dae4df' }}>
            {compositionUnlocked ? 'Nobody fits your open slots, so pick anyone'
              : mustPick ? `You need a ${mustPick.label} this round`
              : `Pick ${slotIndex + 1} of ${totalSlots}: ${count} to choose from`}
          </span>
          {canReroll
            ? <button className="ui-link hot" onClick={onSpinAgain} style={{ flex: 'none', marginRight: '-0.6rem', fontWeight: 700 }}><Icon name="spin" />Reroll ({rerollsLeft})</button>
            : <span style={{ fontSize: '0.9rem', color: 'var(--mute)' }}>No rerolls left</span>}
        </div>
      </div>

      {/* Player list */}
      <div style={{ background: 'var(--card)', overflowY: 'auto', overflowX: 'hidden', maxHeight: '58vh' }}>
        {allDrafted ? (
          <div style={{ padding: '2rem 1.25rem', textAlign: 'center' }}>
            <p style={{ color: '#dae4df', marginBottom: '1rem' }}>Everyone from this squad is already in your XI.</p>
            {canReroll && <button className="sx sx-btn" onClick={onSpinAgain}><Icon name="spin" />Spin again</button>}
          </div>
        ) : (
          players.map((player, i) => {
            const isMustPick    = mustPick ? satisfiesNeed(player, mustPick) : false
            const isIneligible  = !player._eligible
            const overseas      = isIPLMode && isOverseas(player)
            const overseasBlock = overseasLimitReached && overseas
            const budgetBlock   = !!player._budgetBlocked

            // Divider between eligible+affordable and rest
            const showDivider = i > 0 && (
              (mustPick && !player._eligible && players[i-1]._eligible) ||
              (!mustPick && budgetBlock && !players[i-1]._budgetBlocked && players[i-1]._eligible)
            )

            return (
              <div key={player.id}>
                {showDivider && (
                  <div style={{ padding: '0.5rem 1rem', background: 'var(--ink)', fontSize: '0.88rem', color: 'var(--mute)' }}>
                    {mustPick && !player._eligible ? 'Wrong role for this pick' : 'Over your budget'}
                  </div>
                )}
                <PlayerRow
                  index={i}
                  player={player}
                  hardMode={hardMode}
                  ratingType={ratingType}
                  mode={mode}
                  isMustPick={isMustPick}
                  isIneligible={isIneligible || budgetBlock}
                  isOverseas={overseas}
                  isOverseasBlocked={overseasBlock}
                  isBudgetBlocked={budgetBlock}
                  onPick={isIneligible || overseasBlock || budgetBlock ? null : () => onPick(player)}
                />
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

// ─── Player row ───────────────────────────────────────────────────────────

function PlayerRow({ player, index, hardMode, ratingType, mode, isMustPick, isIneligible, isOverseas, isOverseasBlocked, isBudgetBlocked, onPick }) {
  const cat     = roleCategory(player.role)
  const ratings = displayRating(player, ratingType, mode)
  const blocked = isIneligible || isOverseasBlocked || isBudgetBlocked
  const why     = isOverseasBlocked ? 'overseas places full' : isBudgetBlocked ? 'over budget' : isIneligible ? 'role already full' : null

  return (
    <div
      className={`player-row prow ${blocked ? 'blocked' : isMustPick ? 'must' : ''}`}
      role="button" tabIndex={blocked ? -1 : 0} aria-disabled={blocked}
      onClick={blocked ? undefined : onPick}
      onKeyDown={e => { if (!blocked && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onPick() } }}
      style={{ '--i': Math.min(index, 9) }}
    >
      <span className={`sx ui-num prow-ovr ${hardMode ? '' : ratings.overall >= 86 ? 't1' : ratings.overall >= 78 ? 't2' : ''}`}>{hardMode ? '?' : ratings.overall}</span>
      <div style={{ minWidth: 0 }}>
        <div className="prow-name">{player.name}</div>
        <div className="prow-sub">
          <span className="prow-role" style={{ color: CAT_COLOR[cat] }}>{cat}</span>
          <span>{why ?? player.nationality}</span>
          {isOverseas && !why && <Icon name="plane" size={13} style={{ color: 'var(--sky)' }} />}
        </div>
      </div>
      {!hardMode ? (
        <div className="prow-stat"><span><b>{ratings.batting}</b>Bat</span><span><b>{ratings.bowling}</b>Bowl</span></div>
      ) : <span />}
      {player._price != null && !hardMode ? <span className="prow-price">{fmtCr(player._price)}</span> : <span />}
    </div>
  )
}

// ─── Bidding War ──────────────────────────────────────────────────────────────

const RIVAL_FRANCHISES = [
  { name: 'Mumbai Indians',        color: '#1d654e', textColor: '#829f90' },
  { name: 'Chennai Super Kings',   color: '#f5a623', textColor: '#f5a623' },
  { name: 'Royal Challengers',     color: '#c83210', textColor: '#e85f40' },
  { name: 'Kolkata Knight Riders', color: '#3a225d', textColor: '#9b6fd4' },
  { name: 'Delhi Capitals',        color: '#1d654e', textColor: '#829f90' },
  { name: 'Punjab Kings',          color: '#ed1b24' },
  { name: 'Rajasthan Royals',      color: '#ea1a8c' },
  { name: 'Sunrisers Hyderabad',   color: '#f7a721' },
]

// Probabilities per round: [lowerWins, higherWins, continues]
// Round 3 has no continues — 33/67 split and it ends
const ROUND_PROBS = [
  { lower: 0.22, higher: 0.39, continues: 0.39 },
  { lower: 0.30, higher: 0.60, continues: 0.10 },
  { lower: 0.33, higher: 0.67, continues: 0    },
]
const TIMER_SECS = 14

export function BiddingWarOverlay({ player, basePrice, ratingType, mode = 'ipl', onWin, onPass }) {
  const rival = useState(() => RIVAL_FRANCHISES[Math.floor(Math.random() * RIVAL_FRANCHISES.length)])[0]

  const [round, setRound]           = useState(1)
  const [rivalBid, setRivalBid]     = useState(basePrice)
  const [phase, setPhase]           = useState('bidding')  // 'bidding'|'won'|'lost'|'coinflip'
  const [timeLeft, setTimeLeft]     = useState(TIMER_SECS)
  const [resultMsg, setResultMsg]   = useState('')
  const [finalBid, setFinalBid]     = useState(null)
  const [coinFlipping, setCoinFlipping] = useState(false)

  const timerRef = useRef(null)

  // Timer — resets on each new round
  useEffect(() => {
    if (phase !== 'bidding') return
    setTimeLeft(TIMER_SECS)
    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current)
          setPhase('lost')
          setResultMsg("Time's up. You missed out!")
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timerRef.current)
  }, [round, phase])

  function stopTimer() { clearInterval(timerRef.current) }

  function resolve(choice) {  // choice: 'lower' | 'higher'
    stopTimer()
    const probs = ROUND_PROBS[round - 1]
    const roll  = Math.random()

    if (roll < probs.lower) {
      // Lower was enough — both choices win; lower pays less
      const bid = rivalBid + (choice === 'lower' ? 3 : 6)
      setFinalBid(bid)
      setResultMsg(choice === 'lower' ? 'Your cautious raise was enough!' : 'Won! (the rival had already folded)')
      setPhase('won')
    } else if (roll < probs.lower + probs.higher) {
      // Higher was needed
      if (choice === 'higher') {
        const bid = rivalBid + 6
        setFinalBid(bid)
        setResultMsg('Your aggressive raise sealed it!')
        setPhase('won')
      } else {
        // Chose lower but higher was needed — rival wins this round
        setResultMsg(`${rival.name} outbid you! Not enough.`)
        setPhase('lost')
      }
    } else {
      // Continues — rival counter-raises by 1–3cr
      const counter = 1 + Math.floor(Math.random() * 3)
      setRivalBid(prev => Math.round((prev + counter) * 2) / 2)
      setRound(r => r + 1)
      // phase stays 'bidding'; useEffect fires on round change → resets timer
    }
  }

  function matchBid() {
    stopTimer()
    setCoinFlipping(true)
    setPhase('coinflip')
    setTimeout(() => {
      setCoinFlipping(false)
      if (Math.random() < 0.5) {
        setFinalBid(rivalBid)
        setResultMsg('Heads! You win the flip.')
        setPhase('won')
      } else {
        setResultMsg('Tails. Your rival wins it.')
        setPhase('lost')
      }
    }, 1800)
  }

  const displayOvr = displayRating(player, ratingType, mode).overall
  const timerPct   = (timeLeft / TIMER_SECS) * 100
  const timerColor = timeLeft <= 4 ? '#ff6e4d' : timeLeft <= 8 ? '#FFD23F' : '#6ede9d'
  const showMatchBid = phase === 'bidding' && round >= 2

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(9, 22, 18,.9)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '1.5rem',
      animation: 'fade-in 0.2s ease',
    }}>
      <div style={{
        maxWidth: 380, width: '100%',
        background: `linear-gradient(180deg, ${rival.color}88, var(--ink-2) 46%)`,
        borderTop: `4px solid ${rival.textColor ?? rival.color}`,
        borderRadius: 5,
        padding: '1.5rem',
        boxShadow: `0 0 40px ${rival.color}33`,
        textAlign: 'center',
        animation: 'fade-in-up 0.3s ease',
      }}>

        {/* Header + round indicator */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <div className="ui-title">
            Bidding war
          </div>
          {phase === 'bidding' && (
            <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#b3c0ba' }}>
              Round {round}{round === 3 ? ' (Final)' : ''}
            </div>
          )}
        </div>

        {/* Timer bar */}
        {phase === 'bidding' && (
          <div style={{ marginBottom: '0.875rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
              <span style={{ fontSize: '0.86rem', color: '#b3c0ba', fontWeight: 700 }}>Decide in</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 900, color: timerColor }}>{timeLeft}s</span>
            </div>
            <div style={{ height: 4, background: 'rgba(255,255,255,0.12)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{
                width: `${timerPct}%`, height: '100%',
                background: timerColor,
                borderRadius: 2,
                transition: 'width 1s linear, background 0.3s',
              }} />
            </div>
          </div>
        )}

        {/* Player */}
        <div style={{ marginBottom: '0.875rem' }}>
          <div className="ui-num" style={{ fontSize: '4.2rem', color: 'var(--gold)' }}><CountUp to={displayOvr} from={40} /></div>
          <div className="ui-display" style={{ fontSize: '1.9rem' }}>{player.name}</div>
          <div style={{ fontSize: '0.9rem', color: '#b3c0ba' }}>{player.nationality}, {roleName(player.role)}</div>
        </div>

        {/* Rival chip */}
        <div style={{
          padding: '0.5rem 0.875rem', marginBottom: '1rem',
          background: `${rival.color}18`, border: `1px solid ${rival.color}44`,
          borderRadius: '0.625rem', fontSize: '0.92rem', fontWeight: 800,
          color: 'var(--flood)',
        }}>
          {phase === 'coinflip'
            ? (coinFlipping ? `${rival.name}, flipping a coin…` : `${rival.name}`)
            : `${rival.name} ${phase === 'bidding' ? 'is bidding against you' : ''}`
          }
        </div>

        {/* Rival's current bid */}
        <div style={{ marginBottom: '1.1rem' }}>
          <div style={{ fontSize: '0.86rem', color: '#b3c0ba', fontWeight: 700, marginBottom: '0.2rem' }}>
            {phase === 'won' ? 'You signed at' : phase === 'lost' ? 'Final bid' : `${rival.name}'s bid`}
          </div>
          <div style={{
            fontFamily: 'var(--display)', fontStyle: 'normal', fontSize: '3.2rem', fontWeight: 900, lineHeight: 1,
            color: phase === 'won' ? '#6ede9d' : phase === 'lost' ? '#ff6e4d' : '#FFD23F',
          }}>
            {phase === 'won' ? fmtCr(finalBid) : fmtCr(rivalBid)}
          </div>
          {phase === 'bidding' && (
            <div style={{ fontSize: '0.86rem', color: '#b3c0ba', marginTop: '0.2rem' }}>
              Base price: {fmtCr(basePrice)}
            </div>
          )}
          {(phase === 'won' || phase === 'lost') && resultMsg && (
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: phase === 'won' ? '#6ede9d' : '#ff6e4d', marginTop: '0.35rem' }}>
              {resultMsg}
            </div>
          )}
          {phase === 'coinflip' && coinFlipping && (
            <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#FFD23F', marginTop: '0.35rem', animation: 'pulse-glow 0.6s ease infinite' }}>
              Flipping the coin…
            </div>
          )}
        </div>

        {/* Action buttons */}
        {phase === 'bidding' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', marginBottom: '0.25rem' }}>
            <div style={{ display: 'flex', gap: '0.25rem' }}>
              <button
                onClick={() => resolve('lower')}
                className="sx sx-btn lime" style={{ flex: 1, padding: '.4rem' }}
              >
                Raise +₹3cr
              </button>
              <button
                onClick={() => resolve('higher')}
                className="sx sx-btn" style={{ flex: 1, padding: '.4rem' }}
              >
                Raise +₹6cr
              </button>
            </div>

            {showMatchBid && (
              <button
                onClick={matchBid}
                className="sx sx-btn quiet"
              >
                Match it on a coin flip (50/50)
              </button>
            )}

            <button
              onClick={onPass}
              className="ui-link" style={{ width: '100%' }}
            >
              Let {rival.name} have the player and spin again
            </button>
          </div>
        )}

        {phase === 'won' && <Burst color="#6ede9d" tier={2} y="45%" />}
        {phase === 'won' && finalBid != null && (
          <button
            onClick={() => onWin(finalBid)}
            className="sx sx-btn lime"
          >
            Sign {player.name} for {fmtCr(finalBid)}
          </button>
        )}

        {phase === 'lost' && (
          <button
            onClick={onPass}
            className="sx sx-btn quiet"
          >
            Back to the auction
          </button>
        )}
      </div>
    </div>
  )
}

