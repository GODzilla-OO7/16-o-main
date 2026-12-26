import { useEffect, useRef, useState } from 'react'
import Icon from './icons.jsx'
import { SwBtn, SwReel, SwStage } from '../swing/Swing.jsx'
import '../swing/swing.css'
import './fullswing.css'
import { STEPS } from '../components/ModeSelect.jsx'
import { fetchTotalPlays } from '../hooks/useAuth.js'
import { offlineReady, onOffline } from '../utils/offline.js'

const PLAY_COUNT_OFFSET = 103
const ROW_KEY = 'fsw_row'

function formatCount(n) {
  if (n == null) return null
  const total = n + PLAY_COUNT_OFFSET
  if (total >= 1000) return (total / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
  return String(total)
}

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }

const Cog = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" fillRule="evenodd">
    <path d="M9.93 4.79 L10.10 1.77 L13.90 1.77 L14.07 4.79 L15.64 5.44 L17.89 3.43 L20.57 6.11 L18.56 8.36 L19.21 9.93 L22.23 10.10 L22.23 13.90 L19.21 14.07 L18.56 15.64 L20.57 17.89 L17.89 20.57 L15.64 18.56 L14.07 19.21 L13.90 22.23 L10.10 22.23 L9.93 19.21 L8.36 18.56 L6.11 20.57 L3.43 17.89 L5.44 15.64 L4.79 14.07 L1.77 13.90 L1.77 10.10 L4.79 9.93 L5.44 8.36 L3.43 6.11 L6.11 3.43 L8.36 5.44 Z" />
    <path d="M8.50 12.00 a3.5 3.5 0 1 0 7.0 0 a3.5 3.5 0 1 0 -7.0 0 Z" fill="#0A1138" />
  </svg>
)

/**
 * The board: the ground's old scoreboard is the menu. Tap a row and its lamp comes on;
 * the one orange button plays the row that is lit. Nothing here is a new route — every
 * row calls the same callback today's menu calls.
 */
export default function FullSwingMenu({
  onCareer, onStory, onPlayNow, onLocker, onSelect, onSeason,
  onH2H, onDailyChallenge, onWeeklyCup, onFriendsCup, onLiveCup,
  user, onSignIn, onGoogleSignIn, onAccount, onMedals, newAwards = [],
  savedSeason = null, streak = 0,
}) {
  const [row, setRow] = useState(() => localStorage.getItem(ROW_KEY) || 'quick')
  const wrapRef = useRef(null)
  const wheelAcc = useRef(0)
  const wheelLock = useRef(0)
  const hoverLock = useRef(0)
  const lastPt = useRef({ x: -1, y: -1 })
  const [sheet, setSheet] = useState(null)          // 'go' | 'friends' | 'dressing' | 'gear' | 'howto'
  const [plays, setPlays] = useState(null)
  const [off, setOff] = useState(offlineReady())
  const [career] = useState(() => read('career_v1'))
  const [run] = useState(() => { const r = read('story_v1'); return r?.xi?.length ? r : null })
  const [lastTeam] = useState(() => read('quick_xi'))

  useEffect(() => onOffline(setOff), [])
  // The music button floats bottom-right over the play button. Lift it while the board is up, and put it back on leave.
  useEffect(() => { document.body.classList.add('fsw-menu'); return () => document.body.classList.remove('fsw-menu') }, [])

  useEffect(() => { fetchTotalPlays().then(n => { if (n != null) setPlays(n) }) }, [])
  useEffect(() => { if (sheet) document.body.style.overflow = 'hidden'; else document.body.style.overflow = ''; return () => { document.body.style.overflow = '' } }, [sheet])

  const pick = (id) => { setRow(id); try { localStorage.setItem(ROW_KEY, id) } catch { /* fine */ } }

  const firstTime = !career && !run && !savedSeason && !lastTeam

  const items = [
    { id: 'career', name: 'Career', tone: 'blue', info: career ? `Season ${career.season + 1}` : 'Your own cricketer' },
    { id: 'story', name: 'Story', tone: 'red', info: run ? `${run.ch}-0` : 'Written stories' },
    { id: 'go', name: 'Go 16-0', tone: 'gold', info: savedSeason ? `${savedSeason.w} won, ${savedSeason.l} lost` : 'IPL, ODI, T20' },
    { id: 'quick', name: 'Quick match', tone: 'teal', info: 'Ten minutes' },
    { id: 'friends', name: 'Friends', tone: 'green', info: 'Head to head, cups' },
  ]

  const cta = {
    career: career
      ? ['Continue career', `${career.label ? career.label + ': ' : ''}${career.p?.name ?? 'Your player'}, season ${career.season + 1} of 10`]
      : ['Start a career', 'Ten seasons. Your choices follow you.'],
    story: run
      ? ['Continue the run', `Unbeaten run ${run.ch}-0`]
      : ['Open the stories', 'Blood and Leather, The last unbeaten, The List'],
    go: savedSeason
      ? [`Continue ${savedSeason.label}`, savedSeason.next ? `Next: ${savedSeason.next}` : 'Your season is waiting']
      : ['Start a season', 'Pick an XI and try to go 16-0'],
    quick: firstTime
      ? ['Play your first over', 'About ten minutes']
      : ['Play a quick match', lastTeam ? 'Your last team is offered first' : 'About ten minutes'],
    friends: ['Play a friend', 'A code or a link'],
  }

  const open = (id) => {
    pick(id)
    if (id === 'career') return onCareer?.()
    if (id === 'story') return onStory?.()
    if (id === 'quick') return onPlayNow?.()
    if (id === 'go') return setSheet('go')
    if (id === 'friends') return setSheet('friends')
  }

  // Mouse on a laptop: the wheel turns the board and hovering a row lights it. Touch and pen are untouched.
  useEffect(() => {
    const stage = wrapRef.current?.closest('.fsw')
    if (!stage) return
    const step = (dir) => {
      const i = items.findIndex(x => x.id === row)
      pick(items[((i < 0 ? 0 : i) + dir + items.length) % items.length].id)
    }
    const onWheel = (e) => {
      if (sheet) return
      e.preventDefault()
      const now = Date.now()
      if (now - wheelLock.current < 240) return
      wheelAcc.current += e.deltaY
      if (Math.abs(wheelAcc.current) < 24) return
      const dir = wheelAcc.current > 0 ? 1 : -1
      wheelAcc.current = 0
      wheelLock.current = now
      hoverLock.current = now + 700
      step(dir)
    }
    let hoverTimer = 0
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || e.buttons !== 0) return
      // A real mouse move changes the point. The browser also re-fires pointermove with the same point
      // when the rows slide under a still cursor, and that must not chase the board.
      const moved = Math.abs(e.clientX - lastPt.current.x) > 1 || Math.abs(e.clientY - lastPt.current.y) > 1
      lastPt.current = { x: e.clientX, y: e.clientY }
      if (!moved) return
      if (Date.now() < hoverLock.current) return
      const el = e.target?.closest?.('.sw-row')
      if (!el) return
      const id = el.id.replace(/^sw-/, '')
      if (id === row) return
      clearTimeout(hoverTimer)
      hoverTimer = setTimeout(() => { hoverLock.current = Date.now() + 700; pick(id) }, 110)
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    stage.addEventListener('pointermove', onMove)
    return () => { stage.removeEventListener('wheel', onWheel); stage.removeEventListener('pointermove', onMove); clearTimeout(hoverTimer) }
  }, [row, items, sheet])

  const lit = items.find(i => i.id === row) ?? items[0]
  const [ctaLabel, ctaSub] = cta[lit.id]

  return (
    <SwStage className="fsw" hero="/art/swing/hero-ready.webp" heroStyle={{ right: '44px', top: '11dvh', height: '58dvh' }}>
      <img className="fsw-ball" src="/art/swing/ball.webp" alt="" aria-hidden="true" />

      <header className="fsw-top">
        <h1 className="sw-h1 fsw-mark">16-0</h1>
        {streak > 0 && <span className="fsw-streak" title="Days played in a row"><Icon name="flame" />{streak}</span>}
        <span className="fsw-gap" />
        <SwBtn tone="white" sm onClick={() => setSheet('dressing')}>
          Dressing room{newAwards.length > 0 && <b className="fsw-badge">{newAwards.length}</b>}
        </SwBtn>
        <SwBtn tone="blue" sm className="fsw-cog" onClick={() => setSheet('gear')} aria-label="Gear and settings"><Cog /></SwBtn>
      </header>

      <div className="fsw-mid" aria-hidden="true" />

      <div className="fsw-reelwrap" ref={wrapRef}>
        <SwReel items={items} value={row} onChange={pick} onOpen={open} />
      </div>

      <div className="fsw-cta">
        <SwBtn big go onClick={() => open(lit.id)} sub={ctaSub}>{ctaLabel}</SwBtn>
      </div>

      <p className="fsw-foot">
        {off && <span className="fsw-off">Offline: plays saved on this device</span>}
        {plays != null && <span>{formatCount(plays)} seasons played</span>}
        <span>Unofficial fan game</span>
      </p>

      {sheet === 'go' && (
        <Sheet title="Go 16-0" onClose={() => setSheet(null)}>
          {savedSeason && <Item tone="orange" label={`Continue ${savedSeason.label}`} sub={savedSeason.next ? `Next: ${savedSeason.next}` : `${savedSeason.w} won, ${savedSeason.l} lost`} onClick={() => { setSheet(null); onSeason?.() }} />}
          <Item tone="blue" label="IPL" sub="Every season since 2008" onClick={() => { setSheet(null); onSelect?.('ipl') }} />
          <Item tone="blue" label="ODI World Cup" sub="Fifty overs" onClick={() => { setSheet(null); onSelect?.('odi-wc') }} />
          <Item tone="blue" label="T20 World Cup" sub="Twenty overs" onClick={() => { setSheet(null); onSelect?.('t20-wc') }} />
          <Item tone="teal" label="Today's challenge" sub="One new target every day" onClick={() => { setSheet(null); onDailyChallenge?.() }} />
          <Item tone="teal" label="This week's cup" sub="Climb this week's leaderboard" onClick={() => { setSheet(null); onWeeklyCup?.() }} />
        </Sheet>
      )}

      {sheet === 'friends' && (
        <Sheet title="Friends" onClose={() => setSheet(null)}>
          <Item tone="blue" label="Two players" sub="Draft head to head, a code or a link" onClick={() => { setSheet(null); onH2H?.() }} />
          <Item tone="teal" label="A cup for your group" sub="2 to 8 players, your own time" onClick={() => { setSheet(null); onFriendsCup?.() }} />
          <Item tone="green" label="Live friends cup" sub="Everyone plays at once" onClick={() => { setSheet(null); onLiveCup?.() }} />
        </Sheet>
      )}

      {sheet === 'dressing' && (
        <Sheet title="Dressing room" onClose={() => setSheet(null)}>
          <Item tone="blue" label="Kits and your ground" sub="Kit, ball trail, helmet, stadium, pitch, crowd" onClick={() => { setSheet(null); onLocker?.() }} />
          <Item tone="navy" label="Honours board" sub="My stats and medals" onClick={() => { setSheet(null); user ? onAccount?.() : onMedals?.() }} />
        </Sheet>
      )}

      {sheet === 'gear' && (
        <Sheet title="Gear" onClose={() => setSheet(null)}>
          <Item tone="blue" label="How to play" sub="Draft, bat, bowl, stay unbeaten" onClick={() => setSheet('howto')} />
          {!user && <Item tone="white" label="Sign in with Google" sub="Keep your medals and stats when you close the tab" onClick={() => { setSheet(null); (onGoogleSignIn ?? onSignIn)?.() }} />}
        </Sheet>
      )}

      {sheet === 'howto' && (
        <Sheet title="How to play" onClose={() => setSheet(null)}>
          <ol className="fsw-steps">
            {STEPS.map(s => <li key={s.title}><Icon name={s.icon} /><div><b>{s.title}</b><p>{s.body}</p></div></li>)}
          </ol>
        </Sheet>
      )}
    </SwStage>
  )
}

function Item({ tone = 'blue', label, sub, onClick }) {
  return (
    <button type="button" className={`sw-tile t-${tone} fsw-item`} onClick={onClick}>
      <b className="sw-p">{label}</b>
      {sub && <span className="sw-s">{sub}</span>}
    </button>
  )
}

function Sheet({ title, onClose, children }) {
  const panel = useRef(null)
  useEffect(() => {
    panel.current?.focus()
    const key = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="fsw-scrim" onClick={onClose}>
      <div ref={panel} tabIndex={-1} className="sw fsw-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <header>
          <h2 className="sw-h2">{title}</h2>
          <button type="button" className="fsw-x" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </div>
  )
}
