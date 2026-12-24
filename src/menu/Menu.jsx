// The four tabs you see outside a match: Home, Play, Friends, You.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fetchTotalPlays } from '../hooks/useAuth.js'
import { offlineReady, onOffline } from '../utils/offline.js'
import Icon from '../ui/icons.jsx'
import { Ball, Btn, Card, Plates, Row, Sheet } from '../ui/parts.jsx'
import { musicOn, setMusic } from '../ui/sound.js'
import { progress, runBest, coins } from './progress.js'
import './menu.css'

const TABS = [['home', 'Home', 'home'], ['play', 'Play', 'bat'], ['friends', 'Friends', 'friends'], ['you', 'You', 'user']]
const CUPS = [['ipl', 'IPL', '14 matches, then playoffs'], ['odi-wc', 'ODI', 'World Cup'], ['t20-wc', 'T20', 'World Cup']]
const STEPS = [
  ['bat', 'Bat with a swipe', 'Swipe where you want to hit as the ball arrives. Too early or too late gives the fielders a chance.'],
  ['target', 'Bowl to a spot', 'Choose where the ball lands, then flick or tap when the needle is green.'],
  ['spin', 'Spin for your players', 'Each spin lands on a real squad from history. Pick one player, then spin again.'],
  ['user', 'Pick a coach', 'A coach who has won this tournament makes the whole team stronger.'],
  ['trophy', 'Stay unbeaten', 'Win every match and you finish 16-0.'],
]
// Which tab you were on, so coming back from a match returns you there.
let last = 'home', shown = false

export default function Menu(p) {
  const [tab, setTab] = useState(last), [help, setHelp] = useState(false), first = useRef(!shown)
  useEffect(() => { shown = true }, [])
  const go = t => { if (t === tab) return window.scrollTo({ top: 0, behavior: 'smooth' }); last = t; first.current = false; setTab(t) }
  useLayoutEffect(() => { window.scrollTo(0, 0) }, [tab])
  const on = useMemo(() => progress(p.savedSeason), [p.savedSeason]), open = { run: p.onStory, career: p.onCareer, season: p.onSeason }
  const at = TABS.findIndex(t => t[0] === tab), View = { home: Home, play: Play, friends: Friends, you: You }[tab]
  return (
    <div className="g g-turf mn">
      <View key={tab} {...p} on={on} open={open} go={go} hang={first.current} help={() => setHelp(true)} />
      <nav className="g-tabs" aria-label="Main" style={{ '--at': at }}>
        <div className="g-ball"><Ball /></div>
        {TABS.map(([id, name, icon]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon name={icon} />{name}{id === 'you' && p.newAwards?.length > 0 && <b className="mn-dot" aria-label={`${p.newAwards.length} new medals`} />}</button>)}
      </nav>
      {help && <Sheet title="How to play" onClose={() => setHelp(false)}>{STEPS.map(([i, t, d]) => <Row key={t} icon={i} title={t} sub={d} />)}<div style={{ height: 14 }} /><Btn onClick={() => setHelp(false)}>Got it</Btn></Sheet>}
    </div>
  )
}

function Home({ on, open, go, hang, onInstant, onCareer, onDailyChallenge, streak, streakBonus }) {
  const now = on[0], rest = on.slice(1), career = on.find(x => x.id === 'career')
  return (
    <div className="mn-home">
      <div className="mn-art" aria-hidden="true" />
      <header className="mn-top"><img src="/art/logo.webp" alt="16-0" width="46" height="50" />{streak > 1 && <p className="mn-streak"><Icon name="flame" />{streak} days in a row{streakBonus > 0 && `, ₹${streakBonus}cr bonus`}</p>}</header>
      <main className="mn-main">
        <section className="mn-now on-turf">
          <Plates value={now ? now.plates : '16-0'} hang={hang} label={now ? `Your record: ${now.plates}` : 'Sixteen wins, no losses'} />
          <h1 className="g-h1">{now ? now.title : 'Win sixteen in a row'}</h1>
          <p className="g-sub">{now ? now.sub : 'Nobody ever has. Start with one match.'}</p>
          <Btn big icon="play" onClick={now ? open[now.id] : onInstant}>{now ? now.cta : 'Play now'}</Btn>
          <div className="mn-two">
            {now ? <Btn kind="plain" onClick={onInstant}>Quick match</Btn> : <Btn kind="plain" onClick={onCareer}>Start a career</Btn>}
            <Btn kind="plain" onClick={() => go('play')}>All games</Btn>
          </div>
        </section>
        <section className="mn-more">
          {!career && now && <button className="g-card mn-career" onClick={onCareer}><img src="/art/cast/you.webp" alt="" loading="lazy" /><span><b className="g-h2">Start a career</b><span className="g-sub">Create a player and live ten seasons.</span></span></button>}
          <Card rows>
            {rest.map(x => <Row key={x.id} icon={{ run: 'ball', career: 'user', season: 'trophy' }[x.id]} title={x.name} sub={x.id === 'career' ? x.title : x.title} end={x.fact} onClick={open[x.id]} />)}
            <Row icon="calendar" title="Daily challenge" sub="A new rule for your team, every day" onClick={onDailyChallenge} />
            <Row icon="friends" title="Play with friends" sub="Start a cup or join with a code" onClick={() => go('friends')} />
          </Card>
        </section>
      </main>
    </div>
  )
}

const Top = ({ title, children }) => <header className="mn-head on-turf"><h1 className="g-h1">{title}</h1>{children}</header>

function Play({ on, onInstant, onPlayNow, onStory, onCareer, onSeason, onSelect, onDailyChallenge }) {
  const has = id => on.find(x => x.id === id), run = has('run'), career = has('career'), season = has('season')
  return (
    <main className="mn-page"><Top title="Play" />
      <Card><h2 className="g-h2">Quick match</h2><p className="g-sub">A strong team, a rival and the overs that decide it.</p><div className="mn-two"><Btn onClick={onInstant}>Play now</Btn><Btn kind="quiet" onClick={onPlayNow}>Pick my team</Btn></div></Card>
      <Card rows>
        <Row icon="user" title="Career" sub={career ? `${career.title}, ${career.sub.toLowerCase().replace(/, .*/, '')}` : 'Create a player and live ten seasons'} onClick={onCareer} />
        <Row icon="ball" title="Unbeaten run" sub={run ? run.title : 'Sixteen short matches, about two minutes each'} end={run?.fact} onClick={onStory} />
        <Row icon="calendar" title="Daily challenge" sub="A new rule for your team, every day" onClick={onDailyChallenge} />
      </Card>
      <Card><h2 className="g-h2">Full season</h2><p className="g-sub">Spin for eleven real players, then play the whole tournament.</p>
        {season && <div className="mn-keep"><Plates value={season.plates} size="46px" /><Btn onClick={onSeason}>Carry on</Btn></div>}
        <div className="mn-cups">{CUPS.map(([id, n, d]) => <button key={id} onClick={() => onSelect(id)} aria-label={`Start a new ${n} ${id === 'ipl' ? 'season' : 'World Cup'}`}><b>{n}</b><span>{d}</span></button>)}</div></Card>
    </main>
  )
}

function Friends({ onLiveCup, onFriendsCup, onH2H, onWeeklyCup }) {
  return (
    <main className="mn-page"><Top title="Friends"><p className="g-sub">Start a game and share the code, or type in one a friend sent you.</p></Top>
      <Card rows>
        <Row icon="live" title="Live cup" sub="Everyone drafts and plays at the same time" onClick={onLiveCup} />
        <Row icon="calendar" title="Friends cup" sub="Same cup, but each of you plays when you like" onClick={onFriendsCup} />
        <Row icon="versus" title="One against one" sub="Bid for players against a friend, then meet in the final" onClick={onH2H} />
      </Card>
      <Card rows><Row icon="medal" title="Weekly cup" sub="This week's table, open to everyone" onClick={onWeeklyCup} /></Card>
    </main>
  )
}

function You({ user, onAccount, onMedals, onGoogleSignIn, onSignIn, onLocker, newAwards = [], streak, help }) {
  const [music, setM] = useState(musicOn), [off, setOff] = useState(offlineReady()), [plays, setPlays] = useState(null)
  useEffect(() => onOffline(setOff), [])
  useEffect(() => { let live = true; fetchTotalPlays().then(n => { if (live && n != null) setPlays(n + 103) }).catch(() => {}); return () => { live = false } }, [])
  return (
    <main className="mn-page"><Top title="You" />
      <Card className="mn-stats"><dl><div><dt>Best run</dt><dd>{runBest()}-0</dd></div><div><dt>Days in a row</dt><dd>{streak || 1}</dd></div><div><dt>Coins</dt><dd>{coins().toLocaleString()}</dd></div></dl></Card>
      <Card rows>
        <Row icon="medal" title={user ? 'Medals and stats' : 'Medals'} sub={newAwards.length ? `${newAwards.length} new` : 'Everything you have won'} onClick={user ? onAccount : onMedals} />
        <Row icon="shirt" title="Kits, ground and match settings" sub="Colours, stadium, pitch and difficulty" onClick={onLocker} />
        <Row icon="help" title="How to play" onClick={help} />
        <Row icon={music ? 'sound' : 'mute'} title="Menu music" role="switch" aria-checked={music} end={<i className="g-switch" />} onClick={() => { setMusic(!music); setM(!music) }} />
      </Card>
      {!user && <Card><h2 className="g-h2">Keep your medals</h2><p className="g-sub">Your careers and runs are saved on this device. Medals and season stats need a sign-in.</p><Btn kind="quiet" onClick={onGoogleSignIn ?? onSignIn}>Sign in with Google</Btn></Card>}
      <footer className="mn-foot on-turf">{off && <p>Saved on this device, so you can play without internet.</p>}{plays != null && <p>{plays.toLocaleString()} seasons played by everyone so far.</p>}<p>Unofficial fan game. Not affiliated with any cricket board or league.</p></footer>
    </main>
  )
}
