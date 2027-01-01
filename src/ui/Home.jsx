// The front door, laid out like a broadcaster's split screen: one camera feed for each way
// to play, and a score strip along the bottom that picks up where you left off.
import { useEffect, useRef, useState } from 'react'
import './home.css'
import { MusicLevel } from '../components/MusicPlayer.jsx'
import Saves from '../story/Saves.jsx'
import { saves as games, openNext, where, NAMES } from '../story/saves.js'
import { offlineReady, onOffline } from '../utils/offline.js'
const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }, LAST = 'last_mode'
/** Career is hidden, not removed: set this to true to bring its tile and its Continue strip back. The page itself still opens at /?career. */
const SHOW_CAREER = false
const STEPS = [
  ['Bat', 'Swipe or flick where you want to hit it. Do it as the white ring closes on the green one.'],
  ['Bowl', 'Pick a ball, choose where it lands, then hold to run in and let go in the green.'],
  ['Run', 'After a hit, tap Run. Tap Back if the throw is coming in.'],
  ['Win', 'You play the overs that matter. The rest are played for you.'],
]
export function Sheet({ title, onClose, children }) {
  const box = useRef(null)
  useEffect(() => { box.current?.focus(); const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { removeEventListener('keydown', k); document.body.style.overflow = '' } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="hm-scrim" onClick={onClose}><div ref={box} tabIndex={-1} className="hm-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}><header><h2>{title}</h2><button className="ui-link" onClick={onClose}>Close</button></header>{children}</div></div>
}
export default function Home({ onCareer, onStory, onQuick, onLocker, onSelect, onSeason, onDailyChallenge, onWeeklyCup, user, onGoogleSignIn, onAccount, onMedals, newAwards = [], savedSeason, streak = 0 }) {
  const [view, setView] = useState(null), [off, setOff] = useState(offlineReady())
  useEffect(() => onOffline(setOff), [])
  const [saves] = useState(() => ({ career: read('career_v1'), tale: games().find(g => !g.over), last: localStorage.getItem(LAST) }))
  const go = (id, f) => { try { localStorage.setItem(LAST, id) } catch { /* private window */ } f?.() }
  const { career: c, tale: b } = saves
  // What the strip can offer, and the one you touched last comes first.
  const open = [
    SHOW_CAREER && c && (c.p || c.m) && { id: 'career', who: (c.p || c.m).name, what: `Career, season ${c.season + 1} of 10`, go: onCareer },
    b && { id: 'story', who: NAMES[b.tale], what: `${b.p.name}. ${where(b)}`, go: () => { openNext(b.id); onStory() } },
    savedSeason && { id: 'go', who: savedSeason.label, what: savedSeason.next ? `Next: ${savedSeason.next}` : `${savedSeason.w} won, ${savedSeason.l} lost`, go: onSeason },
  ].filter(Boolean).sort((x, y) => (y.id === saves.last) - (x.id === saves.last))[0]
  const FEEDS = [
    ...(SHOW_CAREER ? [['career', 'Career', 'Ten seasons as a player or a manager', onCareer]] : []), ['story', 'Story', 'Three dramas, ten seasons each', onStory],
    ['go', 'Go 16-0', 'Build a team and win every match', () => setView('go')], ['quick', 'Quick match', 'One over or a full game', onQuick],
  ]
  if (view === 'go') return <div className="st"><header className="pg-top"><button className="ui-link" onClick={() => setView(null)}>Home</button><h1>Go 16-0</h1></header>
    <p className="pg-say">Spin for eleven real players, then win every match.</p>
    <main className="pg-cards">
      {savedSeason && <button className="pg-card on" onClick={() => onSeason()}><b>Carry on</b><span>{savedSeason.label}. {savedSeason.next ? `Next: ${savedSeason.next}` : `${savedSeason.w} won, ${savedSeason.l} lost`}.</span></button>}
      {[['ipl', 'IPL', 'Squads from every season since 2008', 'career'], ['t20-wc', 'T20 World Cup', 'Twenty overs, for your country', 'go'], ['odi-wc', 'ODI World Cup', 'Fifty overs, the long way round', 'quick']].map(([id, n, d, img]) => <button key={id} className="pg-card" onClick={() => onSelect(id)}><img src={`/art/feed/${img}.webp`} alt="" /><b>{n}</b><span>{d}</span></button>)}
    </main>
    <div className="pg-more"><button className="ui-link" onClick={onDailyChallenge}>Today's challenge</button><button className="ui-link" onClick={onWeeklyCup}>This week's cup</button></div></div>
  return <div className="hm">
    <header><h1>16-0</h1>{streak > 1 && <span>{streak} days in a row</span>}<button className="ui-link" onClick={() => setView('menu')}>Menu{newAwards.length > 0 && <i>{newAwards.length}</i>}</button></header>
    <main>{FEEDS.map(([id, n, d, f]) => <button key={id} onClick={() => go(id, f)}><img src={`/art/feed/${id}.webp`} alt="" /><span><b>{n}</b><small>{d}</small></span></button>)}</main>
    <button className="hm-bug" onClick={() => open ? go(open.id, open.go) : go('quick', () => onQuick('chase'))}>
      <span><b>{open ? open.who : 'First time here?'}</b><small>{open ? open.what : 'Win a match in one over'}</small></span><em>{open ? 'Continue' : 'Play'}</em></button>
    {view === 'menu' && <Sheet title="Menu" onClose={() => setView(null)}>
      <button className="hm-row" onClick={() => setView('saves')}><b>Saved games</b><span>Carry on from where you left off</span></button>
      <button className="hm-row" onClick={onLocker}><b>Kit and ground</b><span>Your colours, stadium, pitch and settings</span></button>
      <button className="hm-row" onClick={() => user ? onAccount() : onMedals()}><b>Medals and stats</b><span>{newAwards.length ? `${newAwards.length} new` : 'What you have won so far'}</span></button>
      <button className="hm-row" onClick={() => setView('how')}><b>How to play</b><span>Four things to know</span></button>
      {!user && <button className="hm-row" onClick={onGoogleSignIn}><b>Sign in with Google</b><span>Keep your medals on every device</span></button>}
      <MusicLevel /><p>Unofficial fan game.{off ? ' Saved on this device, so it also works offline.' : ''}</p></Sheet>}
    {view === 'saves' && <Sheet title="Saved games" onClose={() => setView(null)}>
      {savedSeason && <button className="hm-row" onClick={() => go('go', onSeason)}><b>Go 16-0</b><span>{savedSeason.label}. {savedSeason.next ? `Next: ${savedSeason.next}` : `${savedSeason.w} won, ${savedSeason.l} lost`}</span></button>}
      <Saves onOpen={g => go('story', () => { openNext(g.id); onStory() })} empty={!savedSeason && <p>Nothing saved yet. Start a story and it saves itself after every scene and every ball.</p>} /></Sheet>}
    {view === 'how' && <Sheet title="How to play" onClose={() => setView(null)}><dl className="hm-how">{STEPS.map(([a, t]) => <div key={a}><dt>{a}</dt><dd>{t}</dd></div>)}</dl></Sheet>}
  </div>
}
