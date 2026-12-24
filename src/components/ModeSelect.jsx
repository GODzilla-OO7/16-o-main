import { useState, useEffect, useRef } from 'react'
import { fetchTotalPlays, subscribeToPlays } from '../hooks/useAuth.js'
import Icon from '../ui/icons.jsx'
import '../ui/home.css'
import { offlineReady, onOffline } from '../utils/offline.js'

const PLAY_COUNT_OFFSET = 103

function formatCount(n) {
  if (n == null) return null
  const total = n + PLAY_COUNT_OFFSET
  if (total >= 1000) return (total / 1000).toFixed(1).replace(/\.0$/, '') + 'k'
  return String(total)
}

const TOURNAMENTS = [
  { id: 'ipl',    name: 'IPL', sub: 'Every season since 2008', icon: 'trophy', cls: 'ipl' },
  { id: 'odi-wc', name: 'ODI', sub: 'World Cup',               icon: 'globe',  cls: 'odi' },
  { id: 't20-wc', name: 'T20', sub: 'World Cup',               icon: 'bolt',   cls: 't20' },
]

const STEPS = [
  { icon: 'spin',   title: 'Spin and draft',        body: 'Each spin lands on a real squad from history. Pick one player, then spin again until you have eleven. Rerolls are limited.' },
  { icon: 'user',   title: 'Pick a coach',          body: 'One last spin. A coach who has won this tournament makes the whole team stronger.' },
  { icon: 'bat',    title: 'Bat with a swipe',      body: 'Swipe where you want to hit. Time it as the ball arrives: early or late gives the fielders a chance.' },
  { icon: 'target', title: 'Bowl with aim and timing', body: 'Choose where the ball pitches, then stop the meter in the sweet spot.' },
  { icon: 'trophy', title: 'Stay unbeaten',         body: 'Win every league match and the playoffs to finish 16-0.' },
]

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
)

export default function ModeSelect({
  onSelect, onSeason, onH2H, onDailyChallenge, onWeeklyCup, onFriendsCup, onLiveCup,
  user, onSignIn, onGoogleSignIn, onAccount, onMedals,
  newAwards = [], streak = 0, streakBonus = 0,
  onStory, onCareer, onPro, onPlayNow, savedSeason = null, onLocker,
}) {
  const [totalPlays, setTotalPlays] = useState(null)
  const [off, setOff] = useState(offlineReady()); useEffect(() => onOffline(setOff), [])
  const [run] = useState(() => { try { const r = JSON.parse(localStorage.getItem('story_v1')); return r?.xi?.length ? r : null } catch { return null } })
  const [career] = useState(() => { try { return JSON.parse(localStorage.getItem('career_v1')) } catch { return null } })
  const [showHowToPlay, setShowHowToPlay] = useState(false)

  useEffect(() => {
    fetchTotalPlays().then(n => { if (n != null) setTotalPlays(n) })
    const unsub = subscribeToPlays(n => { if (n != null) setTotalPlays(n) })
    const poll = setInterval(() => {
      fetchTotalPlays().then(n => { if (n != null) setTotalPlays(n) })
    }, 8000)
    return () => { unsub(); clearInterval(poll) }
  }, [])

  const more = [
    { icon: 'calendar', label: 'Daily challenge',  desc: 'One new target every day',      onClick: onDailyChallenge },
    { icon: 'medal',    label: 'Weekly cup',       desc: 'Climb this week’s leaderboard', onClick: onWeeklyCup },
    { icon: 'friends',  label: 'Friends cup',      desc: 'Same cup, your own group',      onClick: onFriendsCup },
    { icon: 'live',     label: 'Live friends cup', desc: 'Everyone plays at once',        onClick: onLiveCup },
    { icon: 'versus',   label: 'Multiplayer',      desc: 'Draft head to head',            onClick: onH2H },
  ]

  return (
    <div className="hm">
      <div className="hm-art" aria-hidden="true" />

      <nav className="hm-nav">
        <img src="/logo.png" alt="16-0" width="38" height="38" />
        {streak > 0 && (
          <span className="hm-streak" title={streakBonus > 0 ? `Your streak adds ₹${streakBonus}cr to your next draft budget` : 'Days played in a row'}>
            <Icon name="flame" /><span>{streak} day{streak === 1 ? '' : 's'}</span>
            {streakBonus > 0 && <b>+₹{streakBonus}cr</b>}
          </span>
        )}
        <span className="hm-gap" />
        {onLocker && <button className="ui-link" onClick={onLocker} aria-label="Kits and stadium"><Icon name="shirt" /><span className="wide">Kits and stadium</span></button>}
        <button className="ui-link" onClick={() => setShowHowToPlay(true)} aria-label="How to play"><Icon name="help" /><span className="wide">How to play</span></button>
        <button className="ui-link hm-stats" onClick={user ? onAccount : onMedals} aria-label={newAwards.length ? `My stats, ${newAwards.length} new awards` : 'My stats'}>
          <Icon name={user ? 'user' : 'stats'} /><span className="wide">My stats</span>
          {newAwards.length > 0 && <b className="hm-badge">{newAwards.length}</b>}
        </button>
      </nav>

      <main className="hm-main">
        <section className="hm-hero">
          <h1 className="ui-display hm-h1"><span>Can you go</span> <span className="big">16-0?</span></h1>
          {off && <p className="hm-count">Saved on this device: plays without internet</p>}
          {totalPlays != null && (
            <p className="hm-count"><b>{formatCount(totalPlays)}</b> seasons played around the world</p>
          )}
          <div className="hm-cta">
            {onPlayNow && (
              <>
                <button className="sx sx-btn hm-play" onClick={onCareer}>
                  <Icon name="play" /><span>{career ? 'Continue career' : 'Career story'}</span>
                </button>
                <p className="hm-hook">{career ? `${career.label ? career.label + ': ' : ''}${career.p.name}, season ${career.season + 1} of 10` : 'Create a player. Live ten seasons. Every choice follows you.'}</p>
                {onPro && <button className="sx sx-btn quiet" onClick={onPro}><Icon name="trophy" /><span>Pro Career: player or manager</span></button>}
                <button className="sx sx-btn quiet" onClick={onStory}><Icon name="ball" /><span>{run ? `Unbeaten run: ${run.ch}-0` : 'Unbeaten run'}</span></button>
                <button className="sx sx-btn quiet" onClick={onPlayNow}><Icon name="bolt" /><span>Quick match</span></button>
              </>
            )}
            {onSeason && (savedSeason ? (
              <button className="sx hm-cont" onClick={onSeason} data-testid="season-mode">
                <span className="hm-cont-rec ui-num">{savedSeason.w}-{savedSeason.l}</span>
                <span className="hm-cont-txt">
                  <b>Continue {savedSeason.label}</b>
                  {savedSeason.next && <span>Next: {savedSeason.next}</span>}
                </span>
                <Icon name="next" />
              </button>
            ) : (
              <button className={`sx sx-btn ${onPlayNow ? 'quiet' : 'hm-play'}`} onClick={onSeason} data-testid="season-mode">
                <Icon name="trophy" /><span>Start a season</span>
              </button>
            ))}
          </div>
        </section>

        <div className="hm-lower">
          <section>
            <h2 className="ui-title">Build your XI</h2>
            <p className="hm-sub">Spin the wheel, draft legends, then play the tournament.</p>
            <div className="hm-tiles">
              {TOURNAMENTS.map(t => (
                <button key={t.id} className={`sx hm-tile ${t.cls}`} onClick={() => onSelect(t.id)} aria-label={`Build an XI for ${t.id === 'ipl' ? 'the IPL' : `the ${t.name} World Cup`}`}>
                  <Icon name={t.icon} />
                  <b className="ui-display">{t.name}</b>
                  <span>{t.sub}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="ui-title">Cups and friends</h2>
            <div className="ui-panel hm-list">
              {more.map(m => (
                <button key={m.label} onClick={m.onClick}>
                  <Icon name={m.icon} /><b>{m.label}</b><span>{m.desc}</span><Icon name="next" className="go" />
                </button>
              ))}
            </div>
          </section>
        </div>

        {!user && (
          <div className="hm-sign">
            <p>Sign in to keep your medals and stats when you close the tab.</p>
            <button onClick={onGoogleSignIn ?? onSignIn}><GoogleMark />Sign in with Google</button>
          </div>
        )}
        <p className="hm-foot">Unofficial fan game. Not affiliated with any cricket board or league.</p>
      </main>

      {showHowToPlay && <HowToPlay onClose={() => setShowHowToPlay(false)} />}
    </div>
  )
}

function HowToPlay({ onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.focus()
    const key = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="hm-modal" onClick={onClose}>
      <div className="hm-sheet" role="dialog" aria-modal="true" aria-label="How to play" onClick={e => e.stopPropagation()}>
        <header>
          <h2 className="ui-display">How to play</h2>
          <button ref={ref} className="ui-link" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </header>
        <ol>
          {STEPS.map(s => (
            <li key={s.title}><Icon name={s.icon} /><div><b>{s.title}</b><p>{s.body}</p></div></li>
          ))}
        </ol>
        <button className="sx sx-btn" onClick={onClose}>Got it</button>
      </div>
    </div>
  )
}
