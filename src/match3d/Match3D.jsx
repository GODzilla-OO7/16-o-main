// The playable 3D match: flow, controls and HUD. Rendering lives in world/cast/director, rules in season/engine.
import { Flick, isPhone, hasMotion } from './flick.js'
import { power, learn, correct } from './stroke.js'
import { Air, canAir } from './air.js'
import { useEffect, useRef, useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import './match.css'
import '../story/story.css'
import { mission } from '../story/data.js'
import { World, STADIUMS } from './world.js'
import { loadCast, clearCast } from './cast.js'
import { lookFor } from './looks.js'
import { Director } from './director.js'
import * as Sim from './sim.js'
import * as F from './field.js'
import * as B from './brain.js'
import { audio } from './audio.js'
import { Juice, buzz } from './juice.js'
import Coin from './Coin.jsx'
import { locker, saveLocker, userKit, oppKit, trailCol, DIFF } from './locker.js'
import { newInnings, simInnings, applyBall, startOverIfNeeded, oversText, matchOutcome, teamStrength, batRating, bowlRating, prepareSuperOver } from '../season/engine.js'
import { stopMusic, startMusic } from '../utils/audioEngine.js'
import { teamStyle } from '../ui/teams.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), last = n => (n || '').split(' ').pop()
const wait = ms => new Promise(r => setTimeout(r, ms))
/** Which overs the player plays himself; the rest are simulated quickly. */
function windows(total, n) { if (n >= total) return Array.from({ length: total }, (_, i) => i); if (n <= 1) return [total - 1]; const s = new Set([total - 1]), step = (total - 1) / (n - 1); for (let i = 0; i < n - 1; i++) s.add(Math.min(total - 2, Math.floor((i + Math.random()) * step))); return [...s].sort((a, b) => a - b) } // a surprise over from each stretch, plus the finish
const CHIP = l => l === '4' ? 'b4' : l === '6' ? 'b6' : l === 'Wd' ? 'wd' : l.includes('W') ? 'w' : l === '0' ? 'dot' : ''
export const Chips = ({ balls }) => <span className="m3-chips">{balls.map((l, i) => <i key={i} className={CHIP(l)}>{l === '0' ? '' : l}</i>)}</span>

export default function Match3D({ userXI, oppXI, userName = 'Your XI', oppName, stage = 'Exhibition', ratingType, mods, overs: oversProp, story, onDone, onQuit }) {
  const cv = useRef(null), jc = useRef(null), pipEl = useRef(null), G = useRef(null), coinEl = useRef(null)
  const [ui, setUi] = useState({ phase: 'load', pct: 'Building the stadium' }), [, tick] = useState(0), [pop, setPop] = useState(null), [menu, setMenu] = useState(false), [say, setSay] = useState(null), [loft, setLoft] = useState(!!story && story.kind !== 'survive'), loftR = useRef(!!story && story.kind !== 'survive'), [mode, setMode] = useState('auto'), modeR = useRef('auto'), [tossed, setTossed] = useState(false), [teach, setTeach] = useState(false), [fieldOpen, setFieldOpen] = useState(false), [shift, setShift] = useState(null)
  const patch = useCallback(p => setUi(u => ({ ...u, ...p })), []), redraw = useCallback(() => tick(x => x + 1), [])
  useEffect(() => { loftR.current = loft; modeR.current = mode }, [loft, mode])

  useEffect(() => {
    let live = true, raf = 0; const L = locker(), set = L.set, diff = DIFF[set.difficulty] || DIFF.normal
    const mobile = matchMedia('(pointer: coarse)').matches, quality = set.quality === 'auto' ? (mobile && (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'high') : set.quality
    const kit = story?.kit || userKit(), okit = oppKit(oppName, kit), total = story ? 20 : oversProp || set.overs
    const g = G.current = { live: true, L, set, diff, kit, okit, total, meter: 0, fever: 0, streak: 0, pts: 0, coins: 0, played: 0, playedRuns: 0, tok: 0, speed: 1, story, perk: id => !!story?.perks?.includes(id), press: 0, dots: {}, spec: {}, seenBalls: {}, reviews: { mine: 1, theirs: 1 }, F: new B.Force(), field: { mine: set.plan ? set.plan.map(p => ({ ...p })) : null, opp: null, count: {}, moved: null } }
    if (g.perk('crowd')) g.meter = 50
    try { g.hint = !localStorage.getItem('m3-swiped') } catch { g.hint = false } // swipe arrows: only the first time you ever bat
    let w, d, j
    ;(async () => {
      try {
        w = g.w = new World(cv.current, { quality }); w.size(innerWidth, innerHeight); j = g.j = new Juice(jc.current)
        await Promise.all([loadCast(), audio.load('match').catch(() => 0)]); if (!live) return
        await w.load({ ...(story ? { stadium: ['royal', 'coast', 'crown'][story.no % 3], time: story.boss ? 'night' : ['day', 'sunset', 'night'][story.no % 3] } : { stadium: set.stadium, time: set.time }), pitch: set.pitch, mow: set.mow, crowd: set.crowd, colours: [kit.c1, kit.c2, okit.c1] }); if (!live) return
        d = g.d = new Director(w, { audio, flightScale: diff.flight * (story ? .92 : 1) * (g.perk('calm') ? .85 : 1), helmet: set.helmet }); d.trailCol = trailCol(); d.noReplay = !set.replays; d.noRing = set.ring === false; w.still = set.shake === false; j.calm ||= set.flash === false
        d.teams({ bat: { kit, players: userXI }, bowl: { kit: okit, players: oppXI }, userBats: true, field: 'balanced' }); d.setup({ striker: userXI[0].name, nonStriker: userXI[1].name, bowler: [...oppXI].sort((a, b) => b.bowling - a.bowling)[0].name }); d.cam = 'orbit'; d.cut = true
        audio.startMatch(); audio.setIntensity(.25); audio.setCrowd(.35); let t0 = performance.now(), slow = 0, n = 0
        const loop = t => { if (!live) return; raf = requestAnimationFrame(loop); const raw = (t - t0) / 1000; t0 = t; const dt = Math.min(.05, raw); if (g.paused) return; d.update(dt * g.speed); w.u.hype.value += ((g.hype ?? .15) - w.u.hype.value) * Math.min(1, dt * 2.5); if (g.hype > .15) g.hype -= dt * .22; w.render(dt); { const el = pipEl.current, on = d.pip && !!el; if (on !== g.pipOn) { g.pipOn = on; el?.classList.toggle('on', on) } if (on) { const q = el.getBoundingClientRect(); w.inset([q.left + 2, innerHeight - q.bottom + 2, q.width - 4, q.height - 4], [d.st, d.ns], innerWidth, innerHeight) } } j.frame(dt)
          if (++n > 20) { slow += (raw - slow) * .06; if (n % 45 === 0) { if (slow > .030 && w.dpr <= 1.25 && w.comp && !w.plain) { w.plain = true; slow = .02 } else if (slow > .029 && w.dpr > .8) { w.dpr = Math.max(.8, w.dpr * .84); w.r.setPixelRatio(w.dpr); w.size(innerWidth, innerHeight) } else if (slow > .045 && w.r.shadowMap.enabled && w.dpr <= .8) { w.sun.castShadow = false } } } }
        raf = requestAnimationFrame(loop); if (import.meta.env.DEV) { window.__m3 = g; window.__end = storyEnd; window.__turn = turnEnd; window.__noteShot = noteShot; window.__stage = stageBall; window.__box = { diveFor, pickEnd, patch, setSay, setShift, word } } patch({ phase: 'toss' })
      } catch (e) { console.error(e); if (live) patch({ phase: 'error', err: String(e?.message || e) }) }
    })()
    const rs = () => { w?.size(innerWidth, innerHeight); j?.size() }, vis = () => { g.paused = document.hidden || g.menuOpen; document.hidden ? audio.suspend() : audio.resume() }
    addEventListener('resize', rs); document.addEventListener('visibilitychange', vis); document.body.classList.add('m3-lock'); stopMusic()
    return () => { live = false; g.live = false; cancelAnimationFrame(raf); removeEventListener('resize', rs); document.removeEventListener('visibilitychange', vis); document.body.classList.remove('m3-lock'); audio.stopMatch(); d?.dispose(); w?.dispose(); clearCast(); try { if (localStorage.getItem('cricket-music-muted') !== 'true') startMusic() } catch { /* fine */ } }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Celebrations ─────────────────────────────────────────────────────────
  const coinTo = () => { const r = coinEl.current?.getBoundingClientRect(); return r ? [r.left + 14, r.top + r.height / 2] : [innerWidth - 40, 60] }
  const award = (n, x, y) => { const g = G.current; if (n <= 0) return; g.pts += n; const k = Math.min(26, Math.max(5, Math.round(n / 5))); let got = 0; g.j.coins(k, coinTo(), () => { got++; const add = Math.floor(n / k) + (got === k ? n % k : 0); g.coins += add; if (got % 3 === 0) audio.play('coin', { vol: .5, rate: 1 + got * .02 }); redraw() }, x, y) }
  const word = (t, sub, cls = '', ms = 1500) => { const id = Math.random(); setPop({ id, t, sub, cls }); setTimeout(() => setPop(p => p?.id === id ? null : p), ms) }
  function hot(add) { const g = G.current; if (g.fever > 0) return; g.meter = clamp(g.meter + add, 0, 100); if (g.meter >= 100) { g.fever = 6; g.meter = 100; g.d.fever = true; audio.setFever(true); audio.play('slot_win'); g.j.rays('#ff3b79', 1.4); word('ON FIRE', 'Next 6 balls: bigger window, more power', 'fire', 1500); buzz([40, 40, 90]) } }
  function cooled() { const g = G.current; if (g.fever > 0 && --g.fever === 0) { g.meter = 0; g.d.fever = false; audio.setFever(false) } }
  const mult = () => { const g = G.current; return Math.min(8, 1 + Math.floor(g.streak / 2)) * (g.fever > 0 ? 2 : 1) }

  function celebrate(res, hit, mine) {
    const g = G.current, { w, j } = g, o = res.outcome, good = o.wicket ? !mine : mine, m = mult(), p = g.d.bp, set_ = (a, b, c, f) => w.led(a, b, c, f)
    const tc = (mine ? g.kit : g.okit)
    if (o.wicket) {
      set_(['WICKET', 'OUT'], '#ff542e', '#fff', true); audio.play('sting_wicket'); audio.play(good ? 'crowd_roar' : 'crowd_groan'); audio.duck(.5, 1.6); g.hype = good ? 1 : .3; audio.setCrowd(good ? 1 : .4); buzz(good ? [60, 50, 120] : 200)
      const nm = { bowled: 'BOWLED', caught: 'CAUGHT', lbw: 'LBW', runout: 'RUN OUT', stumped: 'STUMPED' }[o.wicket]; if (good) { j.flash('#fff', .6); j.rays('#6ede9d', 1.3); j.ring('#6ede9d'); j.confetti(120); word(nm, 'Got him!', 'win', 1900); award(60 * m); g.streak += 2; hot(38); w.firework(-50, -70); setTimeout(() => g.live && w.firework(52, -64), 350) } else { j.flash('#ff542e', .5); word(nm, o.wicket === 'runout' ? 'Short of the crease' : res.drop ? '' : hit && !hit.miss ? hit.label : 'Beaten', 'bad', 1900); g.streak = 0; if (g.fever <= 0) g.meter = Math.max(0, g.meter - 45) }
    } else if (o.runs === 6) {
      set_(['SIX', 'MAXIMUM'], good ? '#ffd23f' : '#ff542e', good ? '#0e201b' : '#fff', true); audio.play('sting_six'); audio.play(good ? 'crowd_roar' : 'crowd_cheer'); audio.duck(.6, 2); g.hype = good ? 1 : .55; audio.setCrowd(good ? 1 : .6); w.u.wave.value = .01
      if (good) { g.streak += 2; buzz([50, 30, 50, 30, 160]); j.flash('#fff', .85); j.rays('#ffd23f', 1.7); j.streaks('#fff'); j.ring('#ffd23f'); setTimeout(() => j.ring('#ff542e'), 130); j.confetti(170, undefined, undefined, 1.25); setTimeout(() => j.rain(130), 260); word('SIX', `${res.dist} metres${m > 1 ? ` · x${m}` : ''}`, 'six', 2100); award(60 * m); hot(34); for (let i = 0; i < 5; i++) setTimeout(() => { if (g.live) { w.firework((Math.random() - .5) * 120 + p.x * .5, p.z > 0 ? 70 : -72); audio.play('firework', { vol: .6 }) } }, 200 + i * 240); w.emit(0, 130, [p.x * .9, 9, p.z * .9], { spread: 14, up: 9, vel: 8, size: .5, life: 3 }) } else word('SIX', 'Into the stands', 'bad', 1500)
    } else if (o.runs === 4 && o.boundary) {
      set_(['FOUR', 'BOUNDARY'], good ? '#2ec5ff' : '#ff542e', '#fff', true); audio.play('sting_four'); audio.play('rope'); audio.play('crowd_cheer'); audio.duck(.4, 1.2); g.hype = good ? .85 : .4; audio.setCrowd(good ? .85 : .5)
      if (good) { g.streak++; buzz([40, 30, 80]); j.flash('#2ec5ff', .45); j.rays('#2ec5ff', 1.1); j.ring('#2ec5ff'); j.confetti(95); word('FOUR', m > 1 ? `x${m} multiplier` : 'Races away', 'four', 1600); award(40 * m); hot(24); w.emit(0, 80, [p.x * .98, 1, p.z * .98], { spread: 8, up: 8, vel: 5, size: .4, life: 2.4 }) } else word('FOUR', '', 'bad', 1200)
    } else if (o.extra) { word('WIDE', '+1', mine ? 'four small' : 'bad small', 900) } else {
      if (mine) { if (o.runs) { award(8 * o.runs * m); audio.play('coin') } else { if (!hit || hit.miss) { g.streak = 0; if (res.near) { audio.play('crowd_ooh'); word('SO CLOSE', 'Just past the stumps', 'small', 900) } } hot(-6) } } else if (!o.runs) { g.streak++; award(12 * m); hot(9); word('DOT', m > 1 ? `x${m}` : '', 'win small', 800); audio.play('combo_' + clamp(g.streak, 1, 6)) } else g.streak = Math.max(0, g.streak - 1)
      g.hype = Math.max(g.hype || 0, .3)
    }
    setTimeout(() => { if (g.live) { board(); audio.setCrowd(.38 + g.tension * .3) } }, 2300)
  }
  function board() { const g = G.current, inn = g.inn; if (!inn) return; const s = teamStyle(inn.batTeam), need = inn.target ? inn.target - inn.runs : 0; g.w.led(inn.target ? [`${need} TO WIN`, '16-0', `${inn.maxBalls - inn.balls} BALLS`] : ['16-0', inn.batTeam.toUpperCase(), 'GO UNBEATEN'], '#0e201b', '#fff'); g.w.screen({ title: inn.batTeam.toUpperCase(), big: `${inn.runs}/${inn.wkts}`, sub: inn.target ? `NEED ${need} OFF ${inn.maxBalls - inn.balls}` : `OVER ${oversText(inn.balls)}`, c1: inn.batTeam === userName ? g.kit.c1 : g.okit.c1, c2: inn.batTeam === userName ? g.kit.c2 : s.c2 }) }
  function mood() { const g = G.current, i = g.inn; let t = .2 + .3 * i.balls / i.maxBalls; if (i.target) { const nd = i.target - i.runs, b = i.maxBalls - i.balls, rr = nd / Math.max(1, b) * 6; t = clamp(.35 + (1 - b / i.maxBalls) * .45 + (rr > 6 && rr < 20 ? .22 : 0), 0, 1) } g.tension = t; { const b = i.maxBalls - i.balls, nd = i.target ? i.target - i.runs : 99, rr = nd / Math.max(1, b) * 6; g.w?.phones(!!i.target && !g.inTurn && b <= 6 && nd <= b * 5 && g.w.l.stars > .5); g.w?.empty(i.target && b > 0 && b <= 60 ? clamp((rr - 17) / 14, 0, .55) : 0) } audio.setIntensity(t); audio.setLast(!!i.target && !g.inTurn && i.maxBalls - i.balls <= 6 && i.maxBalls >= 6) }

  // ── Match flow ───────────────────────────────────────────────────────────
  const XI = who => who === 'user' ? userXI : oppXI, nm = who => who === 'user' ? userName : oppName
  function innings(bat, target) { const b = bat === 'user' ? 'opp' : 'user'; return newInnings({ batTeam: nm(bat), bowlTeam: nm(b), batXI: XI(bat), bowlXI: XI(b), target, maxBalls: G.current.total * 6, ratingType, mods }) }
  async function begin(userBatsFirst) {
    const g = G.current; g.userFirst = userBatsFirst; g.win = windows(g.total, g.set.play); g.no = 1; g.match = { userName, oppName, userBatsFirst, superOver: null, ratingType, moment: '3d', uStr: teamStrength(userXI, ratingType, mods), oStr: teamStrength(oppXI, ratingType) }
    g.inn = g.match.inn1 = innings(userBatsFirst ? 'user' : 'opp', null); startInnings()
  }
  function startInnings() { const g = G.current; g.mine = g.inn.batTeam === userName; mood(); board(); run() }
  // While overs fly by, the pitch shows the biggest ball of the latest one, three times as fast, with the players who were there.
  function showBall() {
    const g = G.current, d = g.d, q = g.simQ; if (g.clip || !q || g.skip) return; g.simQ = null; const cur = d.st ? [d.st.name, d.ns.name, d.b.name] : [], slow = isPhone || d.w.q === 'low'
    let st = q.st, ns = q.ns, bw = q.bw; if (slow && cur[0]) { if (!d.has(ns, 'bat') && ns !== st) ns = cur.slice(0, 2).find(n => n !== st && d.bat.players.some(p => p.name === n)) || ns; if (!d.has(st, 'bat') && !d.has(bw, 'field') && d.bowl.players.some(p => p.name === cur[2])) bw = cur[2] }
    d.setup({ striker: st, nonStriker: ns, bowler: bw, cut: true }); d.sim = true; d.aimAt = null; const x = Sim.stagedBall(q.label, { kind: d.kind, fast: d.fast, arm: d.arm, offSide: d.off, field: d.home, pitch: g.set.pitch }); if (!x) return
    g.clip = q; g.speed = 3; const no = () => { }; d.on = { release: no, contact: no, drop: no, result: no, done: no, escape: no, ranOne: no, noShot: () => { if (d.mode === 'run') d.play(null, x.res) } }; d.bowlBall(x.d); d.ev = d.ev.filter(e => e.t > -.5); d.T = -.5; if (x.hit) d.at(Math.max(.02, d.tIdeal), () => d.play(x.hit, x.res))
    const big = { 6: ['SIX', 'six'], 4: ['FOUR', 'four'] }[q.label] || (/W/.test(q.label) && q.label !== 'Wd' ? ['WICKET', 'bad'] : null); if (big) d.at(d.tc + .55, () => { word(big[0], last(big[0] === 'WICKET' ? q.bw : q.st), (big[0] === 'WICKET' && !g.mine ? 'win' : big[1]) + ' small', 650); audio.play('crowd_roar', { vol: .3 }) })
    d.at(d.tc + (big ? 2.3 : 1.4), () => { g.clip = null; showBall() }); redraw()
  }
  function endClips() { const g = G.current; g.clip = g.simQ = null; g.speed = 1; g.d.sim = false; g.d.on = {}; g.d.mode = 'idle'; g.d.cam = 'orbit'; g.d.cut = true }
  /** One over of the innings, ball by ball, and the ball of it worth watching. */
  function simOver(inn, o, steer) {
    let best = null; const rank = l => l === 'Wd' ? 0 : l.includes('W') ? 9 : l === '3' ? 1.5 : +l || .5
    while (!inn.done && inn.balls < (o + 1) * 6) { const st = inn.bat[inn.striker]?.name, ns = inn.bat[inn.nonStriker]?.name, n = inn.overs.at(-1), k = n ? n.balls.length : 0; simInnings(inn, { stopAt: inn.balls + 1, steer }); const v = inn.overs.at(-1), label = (v === n ? v.balls.slice(k) : v.balls).at(-1); if (label && st && ns && (!best || rank(label) > rank(best.label))) best = { st, ns, bw: (inn.bowl[inn.curBowler ?? inn.lastBowler] || inn.bowl[0]).name, label, n: o + 1 } }
    return best
  }
  /** Simulate up to the next over the player plays, then hand over. */
  async function run() {
    const g = G.current, inn = g.inn, tok = ++g.tok; if (g.over) return; let over = Math.floor(inn.balls / 6); const next = g.super ? over : g.win.find(o => o >= over) ?? 99
    if (!inn.done && next > over) {
      stageBall(true); g.d.cam = 'orbit'; g.skip = false; g.clip = g.simQ = null; patch({ phase: 'sim', feed: [], to: next }); const t0 = performance.now(), beat = g.total > 20 ? 170 : 300; let k = 0
      const lastWin = g.win[g.win.length - 1]; let steer = null
      if (inn.target && next === lastWin) { const edge = (g.match.uStr - g.match.oStr) * .35 + (g.playedRuns - g.played * 1.75) * .3; steer = { at: next * 6, need: Math.round(clamp((g.mine ? 11 - edge : 11 + edge) * (g.total <= 5 ? .9 : 1) + (Math.random() - .5) * 6, 5, 22)) } }
      while (!inn.done && Math.floor(inn.balls / 6) < next) { const o = Math.floor(inn.balls / 6); g.simQ = simOver(inn, o, steer) || g.simQ; const v = inn.overs[inn.overs.length - 1]; if (v) patch({ feed: [...(g.feed = [...(g.feed || []).filter(f => f.inn === inn), { inn, n: o + 1, balls: [...v.balls], score: `${inn.runs}/${inn.wkts}` }])] }); if (!g.skip) { audio.play('ui_tap', { vol: .25 }); showBall(); await wait(Math.max(0, t0 + ++k * beat - performance.now())) } if (!g.live) return; if (tok !== g.tok) return endClips() }
      await wait(g.skip ? 150 : Math.max(0, t0 + k * beat + 600 - performance.now())); if (!g.live) return; endClips(); if (tok !== g.tok) return
    }
    if (inn.done) return endInnings(); mood(); board()
    if (!g.mine && !g.super && inn.curBowler == null) return patch({ phase: 'pick', opts: bowlers() }); overCard()
  }
  const names = () => { const i = G.current.inn; return { striker: i.bat[i.striker].name, nonStriker: i.bat[i.nonStriker].name, bowler: (i.bowl[i.curBowler ?? 0] || i.bowl[0]).name } }
  function bowlers() { const i = G.current.inn, per = Math.max(1, Math.ceil(i.maxBalls / 30)); return i.bowl.map((b, k) => ({ ...b, k })).filter(b => b.name === story?.hero ? b.k !== i.lastBowler : b.overs < per && b.k !== i.lastBowler && b.r >= 25).sort((a, b) => (b.name === story?.hero) - (a.name === story?.hero) || b.r - a.r).slice(0, 5) }
  function pickBowler(k) { G.current.bk = k; audio.play('ui_confirm'); startOverIfNeeded(G.current.inn, k); overCard() }
  async function overCard() { const g = G.current; if (g.over) return; startOverIfNeeded(g.inn); g.overRuns0 = g.inn.runs; g.overW0 = g.inn.wkts; stageBall(true); g.d.flyIn(); patch({ phase: 'over' }); audio.play(g.opened ? 'whistle' : 'sting_open', { vol: g.opened ? .5 : .8 }); g.opened = true; await wait(1500); if (g.live && !g.over && !g.out) ready() }
  function stageBall(cut) {
    const g = G.current, mine = g.mine
    if (mine && !g.field.opp) g.field.opp = F.preset(Sim.fieldPositions('balanced', 1, 0))   // the field they start with, before they answer your shots
    g.d.teams({ bat: { kit: mine ? g.kit : g.okit, players: XI(mine ? 'user' : 'opp') }, bowl: { kit: mine ? g.okit : g.kit, players: XI(mine ? 'opp' : 'user') }, userBats: mine, field: mine ? (g.inn.balls / g.inn.maxBalls > .75 ? 'defend' : 'balanced') : g.set.field, plan: mine ? g.field.opp : g.field.mine })
    age(); { const i = g.inn, last = i.target && i.maxBalls - i.balls <= 6; g.d.nerves = clamp((mine ? (last ? .5 : .1) : g.press / 130) + (last ? .3 : 0) + (batterNow()?.balls < 3 ? .15 : 0), 0, 1) } g.d.roundFor = n => !g.mine && !!g.round?.[n]; g.d.setup({ ...names(), cut }) }
  function ready() {
    const g = G.current, { d, inn } = g; if (g.over) return; keep(); g.acted = false; const kind = d.kind; if (story && !g.inTurn && inn.maxBalls - inn.balls === 1) chat('last', 1, 0, who()); g.d.aimAt = null; g.d.on = { release() { }, contact: h => { if (g.mine) { const pf = h.perfect; buzz(pf ? 35 : h.edge ? 8 : 16); if (pf) { audio.play('combo_' + clamp(g.streak + 1, 1, 6)); hot(10); g.streak++ } word(h.label, h.name || Sim.SHOTS[h.shot], 'tim ' + (pf ? 'perfect' : h.q > .6 ? 'ok' : 'off'), 850) } }, noShot: () => { if (g.acted) return; g.acted = true; if (g.slowT) { g.slowT = false; g.speed = 1 } d.play(null, freeHit(Sim.resolve(d.d, null, { field: d.home, offSide: d.off, duel: true }))) }, escape: () => word('MISSED', 'The throw goes wide', 'win small', 1000), ranOne: n => word(String(n), n > 1 ? 'runs' : 'run', 'four small', 550), drop: (n, ground, both) => word(both ? 'COLLISION' : ground ? 'MISFIELD' : 'DROPPED', both ? 'Nobody called for it' : g.mine ? 'Lucky!' : '', g.mine ? 'win' : 'bad', 1100), decisive, hush: () => { g.hype = 0; audio.hush(true) }, roar: () => { audio.hush(false); g.hype = 1 }, result, done: after, replay: on => patch({ rep: on }) }
    if (g.mine) { patch({ phase: 'bat', kind }); g.auto = setTimeout(() => { if (g.live && !g.paused) sendDown(); else if (g.live) g.pend = sendDown }, g.L.seenBat < 3 ? 1500 : 750) }
    else { g.sp = null; g.tell = null; g.noball = false; g.mt = performance.now(); g.d.trailCol = trailCol(); g.type = g.type && Sim.BALLS[kind][g.type] ? g.type : 'good'; place(.06 * d.off, Sim.BALLS[kind][g.type].len); patch({ phase: 'aim', kind, type: g.type, tell: null, duel: null }) }
  }
  function sendDown() { const g = G.current, { d, inn } = g, b = inn.bowl[inn.curBowler]; d.grace = airR.current?.state === 'on' ? .18 : canFlick() ? .06 : 0; d.win = Sim.timingWindow(inn.bat[inn.striker].r, g.diff.ease * (g.perk('cool') ? 1.25 : 1) * (story ? 1.15 - story.no * .022 : 1)) * (g.fever > 0 ? 1.35 : 1); d.bowlBall(Sim.aiBall({ kind: d.kind, skill: clamp(b.r + g.diff.ai + (story ? -14 + story.no * 1.3 : 0), 30, 99), death: ((inn.b0 || 0) + inn.balls) / ((inn.b0 || 0) + inn.maxBalls) > .78, offSide: d.off, pitch: g.set.pitch, fast: d.fast, arm: d.arm, wear: g.wear, dew: g.dew })); if (story?.first && !seen('m3-taught')) { const f = () => { if (!g.live || g.acted) return; if (d.mode === 'run' && d.T >= d.tIdeal - .012) { g.frozen = true; g.speed = 0; mark('m3-taught'); patch({ freeze: true }); setTimeout(() => g.live && patch({ freeze: false }), 4400); setTimeout(() => { if (g.live && g.frozen) { g.frozen = false; g.slowT = true; g.speed = .22 } }, 8000); return } requestAnimationFrame(f) }; f() } }
  /** Bat. ang: degrees, 0 = straight up the screen, + = right. */
  function swing(ang, block, at, pow, cam, fast) { const g = G.current, d = g?.d; if (!d || g.acted || !g.mine || d.mode !== 'run' || d.T < -.12) return; const T = at != null && d.T < d.tc + (cam ? .23 : pow ? .1 : -.02) ? Math.max(at, d.T - (cam ? .34 : pow ? .22 : .11)) : d.T; /* cameras take time: count from when the movement began */ g.acted = true; if (g.hint) try { localStorage.setItem('m3-swiped', '1') } catch { /* private window */ } const taught = g.frozen || g.slowT; if (taught) { g.frozen = g.slowT = false; g.speed = 1; patch({ freeze: false }) } const M = modeR.current, auto = canFlick() && M === 'auto'; if (auto && pow && pow < .86 && Math.abs(ang) < 40) block = true
    const up = !block && (auto ? (pow ? pow > 1.045 : fast ?? loftR.current) : canFlick() ? M === 'big' : loftR.current)   // the speed of a flick picks the shot
    const inn = g.inn, hit = Sim.strike(d.d, { aim: ang * d.off, loft: up, block, user: true, err: taught ? 0 : T - d.tIdeal, heli: g.perk('heli') }, { skill: inn.bat[inn.striker].r, power: (g.perk('power') ? 1.07 : 1) * (pow || 1), ease: g.diff.ease * (g.perk('cool') ? 1.25 : 1) * (story ? 1.15 - story.no * .022 : 1), offSide: d.off, fever: g.fever > 0 }); if (pow && !hit.miss && hit.label) hit.label += pow > 1.06 ? ', full power' : pow < .9 ? ', soft hands' : ''; if (hit.miss) word(hit.fit < .5 ? 'WRONG SHOT' : hit.label, hit.fit < .5 ? 'Try another direction' : 'Missed', 'tim off', 850); const res = Sim.resolve(d.d, hit, { field: d.home, offSide: d.off, manual: true, duel: true }); d.play(hit, res); if (d.live) { patch({ run: true }); const f = () => { if (!g.live || !d.live || d.live.dead) return patch({ run: false }); redraw(); setTimeout(f, 110) }; f() } }
  function aim(dx, dz) { const g = G.current; place(g.aim[0] + dx, g.aim[1] + dz) }
  /** The spot where the ball will land. */
  function place(x, z) { const g = G.current; g.d.aimAt = g.aim = Sim.pickSpot(g.d.kind, x, z); g.tw = null; g.d.wide = Sim.wideSpot(g.d.kind, g.d.off, g.aim); path() }
  /** Where the ball will go after it lands, with the spin asked for so far. tw: -1 left, 1 right. */
  const path = () => { const g = G.current; g.d.aimEnd = Sim.turnOf({ kind: g.d.kind, type: g.type || 'good', land: g.aim, lean: -(g.tw || 0), twist: g.tw == null ? null : -g.tw, pitch: g.set.pitch, offSide: g.d.off, arm: g.d.arm, round: g.d.round, wear: g.wear, dew: g.dew, turn: g.sp?.turn }).end }
  const under = e => { const g = G.current, [x, z] = g.w.groundAt(e.clientX, e.clientY - (e.pointerType === 'touch' ? 46 : 0), innerWidth, innerHeight); place(x, z) }   // above the thumb, so it can be seen
  /** How worn the pitch is and how wet the ball, from how far the match has gone. */
  function age() {
    const g = G.current, i = g.inn; if (!i) return; const over = ((i.b0 || 0) + i.balls) / 6, of = i.b0 != null ? 20 : i.maxBalls / 6, second = !!i.target || i.b0 != null; g.wear = B.wearOf(over, of, second); g.dew = B.dewOf(g.w.l.stars > .5, second, over, of); g.w.age(g.wear, g.dew)
    if (g.dew > .4 && !g.saidDew) { g.saidDew = true; note('Dew is down', 'The ball is slippery, so it grips and swings less.') } else if (g.wear > .62 && !g.saidWear) { g.saidWear = true; note('The pitch is breaking up', 'Cracks are opening. Spin turns more now.') }
  }
  const note = (title, text, ms = 3600) => { const id = Math.random(); setShift({ id, title, text }); setTimeout(() => setShift(s => s?.id === id ? null : s), ms) }
  const bowlerNow = () => { const i = G.current.inn; return i.bowl[i.curBowler ?? 0] || i.bowl[0] }, batterNow = () => { const i = G.current.inn; return i.bat[i.striker] }
  const histOf = n => G.current.seenBalls[n] ||= []
  function pickBall(t) { const g = G.current, sp = t === 'special' ? B.specialOf(bowlerNow().name, g.d.kind, g.d.fast) : null, b = Sim.BALLS[g.d.kind][sp ? sp.type : t]; g.sp = sp; g.type = sp ? sp.type : t; if (sp) place(sp.land[0] * g.d.off, sp.land[1]); else place(((b.swing || 0) * -.1 - (b.turn || 0) * .55 + .05) * g.d.off, b.len); audio.play('ui_swipe'); patch({ type: t }) }
  const aggrOf = () => { const inn = G.current.inn, nd = inn.target ? inn.target - inn.runs : 0, rr = nd / Math.max(1, inn.maxBalls - inn.balls) * 6; return inn.target ? clamp(rr / 8.5, .55, 1.6) : inn.balls / inn.maxBalls > .75 ? 1.4 : inn.balls / inn.maxBalls < .3 ? 1.1 : .9 }
  const spot_ = () => { const g = G.current, d = g.d; return { kind: d.kind, type: g.type, land: g.aim, pitch: g.set.pitch, offSide: d.off, arm: d.arm, round: d.round, wear: g.wear, dew: g.dew, bend: g.sp?.swing, turn: g.sp?.turn } }
  /** The run-up starts when you press. He gives something away on the way in, some of the time. */
  function startRun(latch) {
    const g = G.current, { d } = g, bw = bowlerNow(), bt = batterNow(); if (phR.current !== 'aim' || !bw || !bt || d.mode !== 'idle') return; phR.current = 'hold'; g.type ||= 'good'; g.d.picking = false; g.tw = null; g.ans = null; g.tell = null; g.force = null; g.latch = !!latch; g.wide = (g.diff.ai < 0 ? .05 : g.diff.ai > 0 ? -.015 : 0) + (g.perk('steady') ? .045 : 0) + (g.fever > 0 ? .04 : 0) + (story && story.no < 4 ? .035 : 0); g.top = Sim.kmhOf(d.kind, bw.r, d.fast) * Sim.BALLS[d.kind][g.type].spd * (g.sp?.kmh || 1); g.press0 = performance.now()
    audio.play('ui_confirm'); if (g.press >= 60) audio.setIntensity(1); buzz(12); d.bowlBall(Sim.makeDelivery({ ...spot_(), kmh: g.top, accuracy: .8 })); patch({ phase: 'hold', tell: null })
    const k = B.tellFor(B.habitOf(bt.name, bt.r < 45), { aggression: aggrOf(), desperate: g.press >= 100, balls: bt.balls }); if (k) d.at(Math.max(d.run0 + .35, -1.1), () => { if (phR.current !== 'hold') return; g.tell = k; g.tw = null; path(); const p = ptr.current; if (p) { p.x = p.lx; p.y = p.ly } d.tell(k); buzz(30); audio.play('ui_swipe'); patch({ tell: k }) }, true)
    d.at(-.03, () => { if (phR.current === 'hold') release(null, true) }, true)   // held too long: he oversteps
  }
  /** How far the finger slid: swing or spin, or the answer to what he is doing. */
  function slide(dx, dy) {
    const g = G.current; if (g.tell) { const dir = Math.abs(dx) > 34 && Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 34 ? 'down' : null; if (dir !== g.ans) { g.ans = dir; if (dir) { buzz(10); audio.play('ui_tap') } redraw() } return }
    const q = dx / Math.min(innerWidth * .24, 130); g.tw = Math.abs(q) < .12 ? null : clamp(q, -1, 1); path()
  }
  /** Let go. f: a flick { ang, pow }. Where the bar was decides the pace and how well he lands it. */
  function release(f, over) {
    const g = G.current, { d } = g; if (phR.current !== 'hold') return; phR.current = 'watch'
    const bw = bowlerNow(), bt = batterNow(), spin = d.kind === 'spin', L = B.letGo(over ? 1.1 : clamp((d.T - d.run0) / -d.run0, 0, .985), g.force, g.dew, g.wide), hist = histOf(bt.name), dir = f && Math.abs(f.ang) > 45 ? (Math.abs(f.ang) > 135 ? 'down' : f.ang > 0 ? 'right' : 'left') : g.ans, ans = g.tell ? B.answerFor(dir, d.off) : null, q = ans && B.answerBall(ans, d.kind, d.off)
    const tw = ans ? null : f && Math.abs(f.ang) > 12 && Math.abs(f.ang) < 130 ? Math.sin(f.ang * Math.PI / 180) : g.tw, sp = ans ? null : g.sp, type = q ? q.type : g.type, B0 = Sim.BALLS[d.kind][type], kmh = Sim.kmhOf(d.kind, bw.r, d.fast) * L.pace * (f ? 1 + (f.pow - 1) * .25 : 1) * (sp?.kmh || 1)
    const bl = Sim.makeDelivery({ ...spot_(), type, land: q ? q.land : g.aim, kmh, lean: -(tw || 0), twist: spin && tw != null && Math.abs(tw) > .12 ? -clamp(tw, -1, 1) : null, accuracy: clamp(.42 + L.acc * .5 + bw.r * .0009 - Math.abs(spin && tw || 0) * .04 - (g.dew || 0) * .07, 0, .99), bend: sp?.swing, turn: sp?.turn })
    const speed = `${Math.round(kmh * B0.spd)} km/h`, best = ans && B.TELLS[g.tell].best === ans; g.noball = L.noball; if (sp) { g.spec[bw.name] = false; g.sp = null }
    if (L.noball) { word('NO-BALL', 'Over the line. Free hit next', 'bad small', 1300); audio.play('sting_free'); buzz([60, 40, 60]) } else if (best) { word('READ HIM', ans === 'wide' ? 'Out of his reach' : ans === 'follow' ? 'Right at his toes' : 'Short and at him', 'tim perfect', 950); audio.play('ui_confirm'); hot(10) } else if (L.zone === 'green') { word('PERFECT', speed, 'tim perfect', 850); audio.play('ui_confirm'); hot(8) } else word(speed, L.zone === 'strain' ? 'Strained for it' : 'Let go early', 'tim ' + (L.zone === 'strain' ? 'off' : 'ok'), 800)
    const fresh = g.lastSide != null && g.lastSide !== d.side; g.lastSide = d.side; const h = B.habitOf(bt.name, bt.r < 45), e = g.tell ? B.answerEdge(g.tell, ans) : { surprise: 0, power: 1 }, hard = g.press >= 100, acc = L.acc, edge = clamp(B.surprise(hist, type, d.kind) + B.habitEdge(h, type, d.kind, bt.balls) * (acc > .5 ? 1 : .4) + (sp?.surprise || 0) + e.surprise + (fresh ? .3 : 0) + (hard ? .55 : 0) + (L.zone === 'early' ? -.25 : 0) + (g.perk('riddle') ? .35 : 0), -.9, 2)
    hist.push(type); if (hist.length > 12) hist.shift(); { const P = (g.spots ||= {})[bt.name] ||= []; P.push([bl.xp, bl.zp]); if (P.length > 3) P.shift() } patch({ phase: 'watch', tell: null }); d.trailCol = sp ? '#ffd23f' : L.zone === 'green' && !spin ? '#ff9a5c' : trailCol(); d.swapBall(bl)
    const aggr = aggrOf() * (hard ? 1.55 : 1), s = Sim.aiShot(bl, { skill: clamp(bt.r + g.diff.ai + (story ? -10 + story.no * .9 : 0), 20, 99), aggression: aggr, offSide: d.off, good: clamp(acc * .75 + (bw.r - 60) / 130, 0, 1), tail: bt.r < 45, surprise: edge, side: h.side })
    const base = { field: d.home, offSide: d.off, catching: g.perk('hands') ? 130 : 78, cautious: aggr > 1.2 ? .3 : .6, duel: true }
    const go = hit => {
      if (g.acted) return; g.acted = true; let res = Sim.resolve(bl, hit, { ...base, fix: true }); const q = res.field
      if (res.end.kind === 'catch' && q) {
        const drop = () => { let x; for (let k = 0; k < 6; k++) { x = Sim.resolve(bl, hit, { ...base, fix: false, duel: false }); if (x.drop) break } return x }
        if (!o_free() && !g.noball && q.i < 9 && q.t > .95 && !g.perk('hands') && (q.pCatch < .955 || Math.random() < .3)) return diveFor(res, hit, drop); if (Math.random() > q.pCatch) res = drop()
      }
      d.play(hit, freeHit(res)); if (res.chance) pickEnd(res)
    }
    if (!s) return; const hit = Sim.strike(bl, s, { skill: bt.r, power: 1.075 * e.power, offSide: d.off }); d.at(clamp(d.tIdeal + s.err, .02, d.tc - .02), () => go(hit))
  }

  // ── After the ball ─────────────────────────────────────────────────────────
  /** The catch is on, if you time the dive. */
  function diveFor(res, hit, drop) {
    const g = G.current, { d } = g; d.play(hit, res); const E = res.end.t, tt = E - .36, D = g.dive = { t: tt, from: Math.max(d.T + .05, E - 1.15), got: null, p: res.field.pCatch }
    d.dv = { a: D.from, b: E + .55, x: res.field.x, z: res.field.z }; d.at(D.from, () => { d.slow = { until: E - .1, k: .55 }; patch({ duel: { k: 'dive' } }) }); d.at(E - .2, () => { patch({ duel: null }); const ok = D.got ?? Math.random() < D.p * .6; g.dive = null; if (!ok) d.refield(drop()); else d.dust(res.field, 1.5) })
  }
  function diveNow() { const g = G.current, D = g.dive; if (!D || D.got != null) return; const e = Math.abs(g.d.T - D.t); D.got = e < .11 ? true : e < .2 ? Math.random() < .5 : false; buzz(D.got ? 40 : 12); audio.play(D.got ? 'ui_confirm' : 'ui_tap'); patch({ duel: { k: 'dive', done: D.got ? 'Got there' : g.d.T < D.t ? 'Too early' : 'Too late' } }) }
  /** They are chancing a run: which end? */
  function pickEnd(res) {
    const g = G.current, { d } = g; g.end = null; const at = Math.max(d.T + .05, res.end.t - .75), cut = Math.max(at + .3, res.tThrow - .07)
    d.at(at, () => { d.slow = { until: cut, k: .5 }; patch({ duel: { k: 'ends', ends: res.chance.ends, n: res.chance.runs + 1 } }) })
    d.at(cut, () => { patch({ duel: null }); const e = res.chance.ends.find(q => q.z === g.end) || res.chance.ends[0]; d.refield(Sim.throwAt(res, e.z, Math.random() < e.p * (g.end == null ? .6 : 1))) })
  }
  const ask = (duel, ms) => new Promise(ok => { const g = G.current; let t = 0; const done = v => { clearTimeout(t); g.reply = null; ok(v) }; g.reply = done; t = setTimeout(() => done(null), ms); patch({ duel }) })
  /** It hit the pad. Appeal, umpire, review. */
  async function appeal(res) {
    const g = G.current, { d } = g, L = res.lbw, close = !L.hit; let out; const T = ms => wait(ms), look = L.hit ? 'That looked straight.' : Math.abs(L.x) > .26 ? 'Going down, maybe.' : 'Close to the edge of the stumps.'
    if (!g.mine) {
      const v = await ask({ k: 'appeal', look }, 2600); patch({ duel: null }); if (!g.live) return
      if (v == null) { audio.play('crowd_groan', { vol: .5 }); return finish(false, true) }
      d.b.track.push({ t0: d.T, clip: 'appeal', to: d.bEnd, yaw: Math.PI, fade: .2 }); word('HOWZAT?', '', 'win small', 1000); audio.play('sting_appeal'); audio.play('crowd_roar', { vol: .5 }); buzz([30, 30, 60]); await T(1150); if (!g.live) return
      out = Math.random() < (L.hit ? .70 + .2 * v : .10 + .16 * v)
      if (out && close && g.reviews.theirs > 0 && Math.random() < .75) { g.reviews.theirs--; note('They review it', 'The batter thinks it was missing.', 2200); await T(900); await track(res); out = false } else if (!out && g.reviews.mine > 0) { word('NOT OUT', '', 'bad small', 900); const y = await ask({ k: 'review', n: g.reviews.mine, t: 'Not out. Review it?', look }, 3200); patch({ duel: null }); if (y) { await track(res); out = L.hit; if (!out) g.reviews.mine-- } }
    } else {
      word('HOWZAT?', '', 'bad small', 1000); audio.play('sting_appeal', { vol: .7 }); audio.play('crowd_roar', { vol: .4 }); await T(1150); if (!g.live) return; out = Math.random() < (L.hit ? .88 : .3)
      if (out && g.reviews.mine > 0) { d.u1.track.push({ t0: d.T, clip: 'u_out', to: d.up || d.u1.track[0].to, yaw: 0, fade: .25 }); const y = await ask({ k: 'review', n: g.reviews.mine, t: 'Given out. Review it?', look }, 3600); patch({ duel: null }); if (y) { await track(res); out = L.hit; if (out) g.reviews.mine-- } }
    }
    if (g.live) finish(out)
    function finish(o, quiet) { res.judged = true; d.settle(o); result(res, null, quiet) }
  }
  /** Ball tracking, then the verdict on screen. */
  const track = res => new Promise(ok => { const g = G.current, { d } = g, L = res.lbw, on = Math.abs(d.d.xp) < .24; const steps = [['Pitching', on ? 'In line' : 'Outside off', true], ['Impact', 'In line', true], ['Wickets', L.hit ? 'Hitting' : 'Missing', L.hit]]; d.track3(true, L.hit); audio.duck(.75, 3.4); audio.play('sting_review'); d.on.tracked = () => { word(L.hit ? 'OUT' : 'NOT OUT', '', (L.hit !== g.mine ? 'win' : 'bad') + ' small', 1200); setTimeout(() => { if (g.live) { d.track3(false); patch({ drs: null }) } ok() }, 900) }; patch({ drs: { steps, n: 0 } }); [700, 1500, 2300].forEach((t, i) => setTimeout(() => g.live && patch({ drs: { steps, n: i + 1 } }), t)) })

  /** Every batter has one ball he struggles with. It changes with the bowler's style. */
  const weakOf = b => B.hates(b.name, Object.keys(Sim.BALLS[G.current.d.kind]), b.r < 45)

  /** A line from someone who is there. */
  function chat(ev, chance = 1, delay = 0, ctx = {}) { const g = G.current; if (!story?.banter || !ev || ctx.you === false || Math.random() > chance) return; setTimeout(() => { if (!g.live || g.d.mode === 'cere') return; const inn = g.inn, foe = g.mine ? inn.bowl[inn.curBowler]?.name : inn.bat[inn.striker]?.name, l = story.banter(ev, ctx.foe || foe || oppName, ctx); if (!l) return; const id = Math.random(); setSay({ id, ...l }); setTimeout(() => setSay(s => s?.id === id ? null : s), 2900) }, delay) }
  /** Is your player in this ball, and is Dev out there with him? */
  const who = () => { const g = G.current, i = g.inn, s = i.bat[i.striker]?.name, n = i.bat[i.nonStriker]?.name, b = i.bowl[i.curBowler]?.name; return g.mine ? { bat: true, you: s === story?.hero, dev: n === story?.partner && !!n, foe: b } : { you: b === story?.hero, dev: true, foe: s } }
  const copy = x => JSON.parse(JSON.stringify(x)), heroIn = i => story?.hero && i?.bat.find(b => b.name === story.hero)
  /** On a free hit, or off a no-ball, only a run-out counts: the field knows it before the ball is dead. */
  const freeHit = res => { const g = G.current; if (g.mine || !(g.free || g.noball)) return res; if (res.lbw) { const { lbw, ...r } = res; return r } return res.outcome.wicket && res.outcome.wicket !== 'runout' ? { ...res, outcome: { runs: 0 }, free: true } : res }
  const o_free = () => { const g = G.current; return !g.mine && g.free }
  /** Will this ball settle the match? Then the ground holds its breath. */
  function decisive(res) { const g = G.current, i = g.inn, o = res.outcome; if (!i || g.inTurn || res.lbw || res.live || g.d.sim) return false; const lastBall = i.maxBalls - i.balls === 1, lastMan = o.wicket && i.wkts + 1 >= i.wktLimit; if (story?.kind === 'hunt') return !!o.wicket && i.wkts - g.w0 + 1 >= story.need; if (story?.kind === 'survive') return !!o.wicket || lastBall; return !!i.target && ((o.boundary && i.runs + o.runs >= i.target) || lastMan || (lastBall && !res.chance)) }
  function result(res, hit, quiet) {
    const g = G.current, inn = g.inn; if (res.lbw && !res.judged) return void appeal(res); const nb = g.noball && !g.mine; if (o_free() || nb) { if (res.outcome.wicket && res.outcome.wicket !== 'runout') { res.outcome = { runs: 0 }; res.free = true } }
    const o = res.outcome, ctx = who(); if (story?.lives && g.mine) g.snap = copy(inn); const before = { s: inn.striker, w: inn.wkts, r: inn.runs }; let r; const eo = nb ? { extra: 'nb', runs: o.runs || 0, boundary: !!o.boundary } : o.extra ? { extra: 'wd', runs: 0 } : { runs: o.runs || 0, boundary: !!o.boundary, ...(o.wicket ? { wicket: o.wicket } : {}) }
    const real = g.mine; if (real && hit && !hit.miss && !o.extra && !o.wicket && (o.runs || 0) > 0) noteShot(hit.az)
    if (o.wicket && real && g.perk('life') && !g.lifeUsed) { g.lifeUsed = true; delete eo.wicket; res.saved = true; audio.play('slot_win'); word('NOT OUT', 'Friendly umpire', 'win', 1700) } else if (res.free) word('FREE HIT', 'Not out', 'bad small', 1300); else if (!quiet || o.wicket) celebrate(res, hit, real); g.lastB = !!o.boundary; if (hit) cooled(); r = applyBall(inn, eo); g.lastOver = inn.overs[inn.overs.length - 1]; g.ev = r?.events || []; g.overDone = r?.overDone; g.wk = o.wicket ? { out: inn.bat.find(b => b.out && !b.seen) } : null; if (g.wk?.out) g.wk.out.seen = true; if (ctx.bat && g.wk?.out && g.wk.out.name === story?.hero) { ctx.you = true; ctx.out = true }
    if (!real) { const bn = bowlerNow().name, was = g.press; g.free = nb || (g.free && !!o.extra); g.press = nb ? Math.max(0, g.press - 20) : B.press(g.press, o); if (was < 100 && g.press >= 100) { audio.play('crowd_cheer', { vol: .6 }); g.hype = .8 } if (o.wicket) g.seenBalls[ctx.foe] = []; const dot = !nb && !o.extra && !o.runs; g.dots[bn] = dot ? (g.dots[bn] || 0) + 1 : 0; if (g.dots[bn] >= 3 && !g.spec[bn]) { g.spec[bn] = true; g.dots[bn] = 0; const sp = B.specialOf(bn, g.d.kind, g.d.fast); audio.play('slot_win', { vol: .6 }); note(`${sp.n} is ready`, `${last(bn)} earned it with three dot balls.`, 3000) } }
    if (!o.extra) chat(o.wicket ? (real ? 'lost' : 'got') : o.runs === 6 ? (real ? 'six' : 'hurt') : o.runs === 4 ? (real ? 'four' : 'hurt') : real && !o.runs ? 'dot' : '', o.wicket ? .85 : o.runs >= 4 ? .7 : .3, o.wicket ? 2000 : 1100, ctx)
    if (real && o.runs === 6 && g.perk('gold') && !g.goldUsed) { g.goldUsed = true; inn.runs += 6; if (inn.target && inn.runs >= inn.target) inn.done = true; setTimeout(() => g.live && word('GOLDEN SIX', 'Counts as 12', 'six', 1600), 1000) }
    if (!g.super && real) { g.played++; g.playedRuns += inn.runs - before.r } mood(); redraw()
  }
  /** Two scoring shots into the same sector and the fielding side puts two men there. */
  function noteShot(az) {
    const g = G.current, f = g.field, i = F.sectorOf(az)
    f.count[i] = (f.count[i] || 0) + 1
    if (f.count[i] < 2) return
    f.count = {}
    const r = F.shift(f.opp, i, F.fixedFor(g.d.kind))
    if (!r.moved.length) return
    f.opp = r.spots; f.moved = { sector: i, moved: r.moved, at: performance.now() }
    const id = Math.random(); setShift({ id, text: F.shiftWords(r.moved, i) })
    setTimeout(() => setShift(s => s?.id === id ? null : s), 3800)
    audio.play('ui_tap', { vol: .45 })
  }
  /** Bowl from the other side of the stumps. Each bowler keeps his side until you change it. */
  function swapSide() { const g = G.current, n = names().bowler, t = g.type; if (phR.current !== 'aim') return; g.round = { ...g.round, [n]: !g.round?.[n] }; audio.play('ui_confirm'); buzz(12); stageBall(false); g.type = t; ready() }
  /** Keep the field he placed, for the rest of this match and the next one. */
  function saveField(spots) {
    const g = G.current; g.field.mine = spots; g.field.moved = null; saveLocker({ set: { plan: spots } })
    setFieldOpen(false); audio.play('ui_confirm'); stageBall(true); ready()
  }
  async function after() {
    const g = G.current, inn = g.inn; if (!g.live || g.over) return; patch({ rep: false })
    const e = g.ev?.find(x => ['50', '100', 'hattrick', 'sixsixes'].includes(x.type)); g.ev = []
    if (e) { const up = (e.type === 'hattrick') !== g.mine; const T = { 50: 'FIFTY', 100: 'CENTURY', hattrick: 'HAT-TRICK', sixsixes: 'SIX SIXES' }[e.type]; word(T, e.name, up ? 'six' : 'bad', 2400); if (up) { audio.play('sting_fifty'); audio.play('crowd_roar'); g.j.rain(170); g.j.rays('#ffd23f', 2); award(200); g.hype = 1 } if (e.type !== 'hattrick' && g.mine) { stageBall(true); g.d.mode = 'play'; g.d.T = 0; g.d.tR0 = 99; g.d.res = { outcome: {}, end: {} }; g.d.hail(); g.d.on.done = () => { }; await wait(2300) } else await wait(1500); if (!g.live) return }
    if (story?.lives && g.mine && g.wk?.out && !g.goal && !g.took && (g.wk.out.name === story.hero || (story.kind === 'survive' && !g.inTurn)) && g.left > 0) return patch({ phase: 'life', life: 'out', who: g.wk.out.name })
    g.took = false
    if (g.goal) { if (inn.balls >= g.goalEnd || inn.wkts >= inn.wktLimit) return endInnings(); inn.done = false }
    else if (story && goalMet()) { const end = Math.min(inn.maxBalls, (Math.floor(((inn.b0 || 0) + inn.balls) / 6) + 1) * 6 - (inn.b0 || 0)); if (inn.balls > 0 && ((inn.b0 || 0) + inn.balls) % 6 && end > inn.balls && inn.wkts < inn.wktLimit) { g.goalEnd = end; return patch({ phase: 'goal', leftBalls: end - inn.balls }) } }
    if (!g.goal && (inn.done || (story && !g.inTurn && story.kind === 'hunt' && inn.wkts - g.w0 >= story.need) || (story && !g.inTurn && story.kind === 'survive' && inn.wkts > g.w0))) return endInnings()
    if (g.overDone && story) { g.overDone = false; inn.lastBowler = null; startOverIfNeeded(inn, g.mine ? null : g.bk) }
    if (g.overDone) { g.overDone = false; return overEnd() }
    if (g.wk) { g.wk = null; stageBall(true); patch({ phase: 'newbat' }); await wait(1500); if (!g.live || g.over) return } else stageBall(true); ready()
  }
  const goalMet = () => { const g = G.current, i = g.inn; return g.inTurn ? g.mine && i.runs - g.r0 >= story.turn.par : story.kind === 'chase' ? i.runs >= i.target : story.kind === 'hunt' ? i.wkts - g.w0 >= story.need : false }
  /** Target done: bat or bowl out the over for fun, or move on. */
  function goalGo(play) {
    const g = G.current, i = g.inn; g.goal = play ? 'play' : 'sim'; g.goalStat = { lost: i.wkts - g.w0, conceded: i.runs - g.r0, left: i.maxBalls - i.balls, lastB: g.lastB }
    if (play) { i.done = false; if (g.wk) { g.wk = null; g.d.cut = true } stageBall(true); return ready() }
    if (g.inTurn) { i.done = false; while (i.balls < g.goalEnd && !i.done) { const r = [0, 1, 1, 1, 2, 4][Math.floor(Math.random() * 6)]; if (!applyBall(i, { runs: r, boundary: r === 4 })) break } }
    endInnings()
  }
  function useLife() {
    const g = G.current; g.left--; g.ev = []; g.wk = null; g.overDone = false; setPop(null); setSay(null); audio.play('slot_win'); buzz([40, 40, 90]); word('SECOND CHANCE', `${g.left} ${g.left === 1 ? 'life' : 'lives'} left`, 'win', 1500)
    if (ui.life === 'out') { g.inn = g.snap; board(); stageBall(true); return ready() }
    g.inn = copy(g.fin0); g.goal = null; mood(); board(); if (!g.mine) return patch({ phase: 'pick', opts: bowlers() }); overCard()
  }
  function noLife() { const g = G.current; g.took = true; if (ui.life === 'out') return after(); storyEnd(true) }
  async function overEnd() { if (G.current.mine) G.current.hint = false; const g = G.current, inn = g.inn, r = inn.runs - g.overRuns0, wk = inn.wkts - g.overW0, score = g.mine ? r - wk * 5 : 12 - r + wk * 8; audio.play('sting_over'); const tier = score >= 14 ? 3 : score >= 8 ? 2 : score >= 3 ? 1 : 0, sy = ['ball', 'four', 'star', 'six'], pick = () => sy[Math.floor(Math.random() * 4)]; let reels; if (tier >= 2 || (tier === 1 && Math.random() < .35)) { const s = tier === 3 ? 'six' : tier === 2 ? 'star' : 'four'; reels = [s, s, s] } else { reels = [pick(), pick(), pick()]; if (reels[0] === reels[1] && reels[1] === reels[2]) reels[2] = sy[(sy.indexOf(reels[2]) + 1) % 4] }
    const prize = [20, 50, 120, 300][tier] * (reels[0] === reels[1] && reels[1] === reels[2] ? 2 : 1); g.d.setup({ ...names(), cut: false }); g.d.cam = 'orbit'; patch({ phase: 'bonus', bonus: { r, wk, balls: g.lastOver?.balls || [], reels, prize, stop: 0, by: g.lastOver?.bowler } }); const tok = ++g.tok
    for (let i = 1; i <= 3; i++) { await wait(i === 3 && reels[0] === reels[1] ? 950 : 520); if (!g.live || tok !== g.tok) return; audio.play('slot_tick', { rate: 1 + i * .12 }); buzz(20); patch({ bonus: { r, wk, balls: g.lastOver?.balls || [], reels, prize, stop: i, by: g.lastOver?.bowler } }) }
    if (prize > 60) { audio.play('slot_win'); g.j.rays('#ffd23f', 1.2); g.j.confetti(110) } award(prize, innerWidth / 2, innerHeight * .5); await wait(1500); if (g.live && tok === g.tok) run() }
  function storyEnd(final) {
    const g = G.current, i = g.inn, k = story.kind, lost = i.wkts - g.w0, conceded = i.runs - g.r0; let won, why, s2, s3
    if (k === 'chase') { won = i.runs >= i.target; why = `You needed ${i.target - i.runs} more.`; s2 = lost === 0; s3 = g.lastB }
    if (k === 'defend') { won = i.runs < i.target; why = 'They got there. Bowl the ball the batter hates.'; s2 = lost > 0; s3 = i.target - 1 - i.runs >= 4 }
    if (k === 'hunt') { won = lost >= story.need; why = `You were ${story.need - lost} wicket${story.need - lost > 1 ? 's' : ''} short.`; s2 = i.maxBalls - i.balls >= 2; s3 = conceded < 10 }
    if (k === 'survive') { won = lost === 0; why = 'A wicket fell. Try the ground shot: it is safer.'; s2 = conceded >= 6; s3 = conceded >= 12 }
    if (g.goalStat) { const q = g.goalStat; s2 = k === 'chase' ? q.lost === 0 : k === 'hunt' ? q.left >= 2 : s2; s3 = k === 'chase' ? q.lastB : k === 'hunt' ? q.conceded < 10 : s3 }
    if (!won && story.lives && g.left > 0 && final !== true && !(k === 'survive')) return patch({ phase: 'life', life: 'target', whyL: why })
    story.save?.(null); setPop(null); setSay(null); const stars = won ? 1 + (s2 ? 1 : 0) + (s3 ? 1 : 0) : 0; g.d.cam = 'orbit'; audio.setFever(false); audio.setLast(false); audio.play(won ? 'sting_win' : 'sting_lose'); g.hype = won ? 1 : .2; g.w.led([won ? 'WINNERS' : 'BEATEN', '16-0'], won ? '#6ede9d' : '#7a230f', won ? '#0e201b' : '#fff', won)
    if (won) { audio.play('crowd_roar'); if (!story.final) g.j.rays('#ffd23f', 2.4); g.j.confetti(200); g.j.rain(220); for (let q = 0; q < 8; q++) setTimeout(() => g.live && g.w.firework((Math.random() - .5) * 150, Math.random() < .5 ? -75 : 75), q * 280) }
    g.pts += won ? 80 * stars : 20; g.coins = g.pts; const L = saveLocker({ coins: locker().coins + g.pts, best: Math.max(locker().best, g.pts), seenBat: locker().seenBat + 1, seenBowl: locker().seenBowl + 1 }); g.out = { won, stars, why, hero: heroLine() }; const sheet = { phase: 'sres', won, stars, why, wallet: L.coins, ticks: [won, won && s2, won && s3] }
    if (!story.final) return patch(sheet)
    g.sheet = sheet; patch({ phase: 'cere', won }); g.d.ceremony(won, story.hero || userXI[0].name, { kit: g.kit, players: userXI }, { kit: g.okit, players: oppXI }); if (won) for (let q = 0; q < 7; q++) setTimeout(() => { if (g.live && g.d.mode === 'cere') { g.j.rain(90); g.w.firework((Math.random() - .5) * 90, -72); audio.play('firework', { vol: .5 }) } }, 900 + q * 900); else g.w.led(['BEATEN'], '#14241f', '#7a8b82', false); g.cereT = setTimeout(() => g.live && endCere(), won ? 9000 : 7500)
  }
  /** What your player did across the whole match. */
  function heroLine() { const g = G.current, h = { runs: 0, balls: 0, out: false, bat: false, wkts: 0, conceded: 0, bowled: 0 }; if (!story?.hero) return h; const L = [g.turnInn, g.inn].filter(Boolean), b = [...L].reverse().map(heroIn).find(x => x && (x.in || x.balls)); if (b) Object.assign(h, { runs: b.runs, balls: b.balls, out: !!b.out, bat: true }); L.forEach(i => { const w = i.bowl.find(x => x.name === story.hero); if (w) { h.wkts += w.wkts; h.conceded += w.runs; h.bowled += w.balls } }); return h }
  /** Pick a saved match up again, at the exact ball it was left. */
  function storyResume() {
    const g = G.current, r = story.resume; Object.assign(g, { inn: r.inn, turned: r.turned, inTurn: r.inTurn, turnInn: r.turnInn, shift: r.shift, r0: r.r0, w0: r.w0, left: r.left, fin0: r.fin0, bk: r.bk, mine: r.mine, goal: r.goal, goalEnd: r.goalEnd, goalStat: r.goalStat, pts: r.pts || 0, coins: r.pts || 0, match: {}, userFirst: r.mine, win: [19], no: 2 }); story.need = r.need
    mood(); board(); if (r.tr) return patch({ phase: 'turn', tr: r.tr }); if (!g.mine && g.inn.curBowler == null) return patch({ phase: 'pick', opts: bowlers() }); overCard()
  }
  const keep = tr => { const g = G.current; if (story?.save && g.inn) story.save({ inn: g.inn, turned: g.turned, inTurn: g.inTurn, turnInn: g.turnInn, shift: g.shift, r0: g.r0, w0: g.w0, left: g.left, fin0: g.fin0, bk: g.bk, mine: g.mine, goal: g.goal, goalEnd: g.goalEnd, goalStat: g.goalStat, pts: g.pts, need: story.need, tr }) }
  const endCere = () => { const g = G.current; clearTimeout(g.cereT); if (g.sheet) { const s = g.sheet; g.sheet = null; patch(s) } }
  /** Drop the player straight into the deciding moment. */
  function storyBegin() {
    const g = G.current, T = story.turn; g.left ??= story.lives || 0; g.goal = null; g.goalStat = null; g.took = false
    if (T && !g.turned) { // a middle over first: its result shifts the finish
      const i = g.inn = innings(T.k === 'bat' ? 'user' : 'opp', null), w = Math.min(6, Math.floor(T.over / 4)); g.mine = T.k === 'bat'; g.inTurn = true; g.match = {}; g.no = 2; g.win = [19]
      i.maxBalls = 6; i.b0 = (T.over - 1) * 6; i.runs = Math.round((T.over - 1) * 7.6); g.r0 = i.runs; crease(i, w); g.w0 = w; mood(); board(); if (!g.mine) return patch({ phase: 'pick', opts: bowlers() }); return overCard()
    }
    // The finish follows on from the over you played: same innings, or a target set by it.
    const bat = story.kind === 'chase' || story.kind === 'survive', prev = T && g.turnInn, same = prev && T.k === 'bat' && bat, between = Math.max(0, (120 - story.balls) / 6 - (T?.over || 0)), full = prev ? prev.runs + Math.round((20 - T.over) * 8) : 0
    const i = g.inn = innings(bat ? 'user' : 'opp', null); g.mine = bat; g.match = {}; g.userFirst = bat; g.win = [19]; g.no = 2
    const hasT = !['hunt', 'survive'].includes(story.kind); g.inTurn = false; i.balls = 0; i.maxBalls = story.balls + (g.shift && !hasT ? g.shift : 0); i.b0 = 120 - i.maxBalls; const need = Math.max(3, story.need + (hasT ? (bat ? -1 : 1) * (g.shift || 0) : 0))
    const t = same ? prev.runs + need + Math.round(between * 7.8) : prev ? full + 1 : 140 + Math.floor(Math.random() * 50); i.target = hasT ? t : null; i.runs = hasT ? t - need : prev ? Math.max(60, full - 24 - Math.floor(Math.random() * 14)) : t; g.r0 = i.runs; crease(i, story.down, same ? prev : null, between); g.w0 = i.wkts
    i.bowl.forEach(b => { b.overs = 0 }); g.fin0 = copy(i); mood(); board(); if (!bat) return patch({ phase: 'pick', opts: bowlers() }); overCard()
  }
  /** Set the batting card at a point in the innings. Anyone already out stays out. */
  function crease(i, w, prev, between = 0) {
    if (prev) i.bat = prev.bat.map(b => ({ ...b }))
    const out = i.bat.filter(b => b.out), lead = [story?.hero, story?.partner].map(n => n && i.bat.find(b => b.name === n && !b.out)).filter(Boolean), others = i.bat.filter(b => !b.out && !lead.includes(b)); if (prev) others.sort((a, b) => (b.in ? 1 : 0) - (a.in ? 1 : 0))
    w = Math.min(8, Math.max(w, out.length)); const fell = others.slice(0, w - out.length); fell.forEach(b => { b.out = 'out'; b.seen = true }); const rest = others.slice(w - out.length); if (w > 4 || prev) rest.sort((a, b) => b.r - a.r)
    i.bat = [...out, ...fell, ...lead, ...rest]; i.wkts = w; i.striker = w; i.nonStriker = w + 1; i.nextIn = w + 2; i.wktLimit = 10
    for (const q of [w, w + 1]) { const b = i.bat[q], add = b.in ? Math.round(between * (2.5 + Math.random() * 1.5)) : prev ? Math.floor(Math.random() * 12) : 6 + Math.floor(Math.random() * 28); b.runs += add; b.balls += Math.round(add * .7); b.in = true }
  }
  function turnEnd() {
    const g = G.current, i = g.inn, T = story.turn, r = i.runs - g.r0, w = i.wkts - g.w0, d = T.k === 'bat' ? r - T.par - w * 2 : T.par - r + w * 3, s = g.shift = ['hunt'].includes(story.kind) ? (d >= 0 ? 1 : -1) : clamp(Math.round(d / 2), -3, 5); g.turned = true; g.turnInn = i; g.goal = null; setPop(null); setSay(null); g.d.cam = 'orbit'; audio.play(s >= 0 ? 'sting_four' : 'ui_tap'); if (s > 0) { g.j.confetti(110); award(20 * s) }
    const tr = { r, w, s, unit: story.kind === 'hunt' ? 'ball' : 'run' }; keep(tr); patch({ phase: 'turn', tr })
  }
  function endInnings() {
    if (G.current.mine) G.current.hint = false
    if (story && G.current.inTurn) return turnEnd()
    if (story) return storyEnd()
    const g = G.current, m = g.match; g.d.cam = 'orbit'; g.d.fever = false; g.fever = 0; audio.setFever(false); audio.setIntensity(.3)
    if (g.super) { if (!g.super.second) { g.super.second = g.super.mk(g.super.userFirst ? 'opp' : 'user', g.super.first.runs + 1); g.inn = g.super.second; g.mine = g.inn.batTeam === userName; board(); return patch({ phase: 'break', sup: true }) } const u = g.super.userFirst ? g.super.first : g.super.second, o = g.super.userFirst ? g.super.second : g.super.first, bd = i => i.bat.reduce((s, x) => s + x.fours + x.sixes, 0); m.superOver = { decided: true, userWon: u.runs === o.runs ? bd(u) >= bd(o) : u.runs > o.runs, u: `${u.runs}/${u.wkts}`, o: `${o.runs}/${o.wkts}` }; return finish() }
    if (g.no === 1) { g.no = 2; g.feed = []; g.inn = m.inn2 = innings(g.userFirst ? 'opp' : 'user', m.inn1.runs + 1); g.mine = !g.userFirst; board(); return patch({ phase: 'break', sup: false }) }
    if (m.inn1.runs === m.inn2.runs) { g.super = prepareSuperOver(m, userXI, oppXI, mods); g.inn = g.super.first; g.mine = g.super.userFirst; board(); return patch({ phase: 'break', sup: true }) } finish()
  }
  function finish() {
    const g = G.current, o = matchOutcome(g.match), won = !!o.won; g.hype = won ? 1 : .2; audio.setLast(false); audio.play(won ? 'sting_win' : 'sting_lose'); if (won) { audio.play('crowd_roar'); g.j.rays('#ffd23f', 2.4); g.j.confetti(200); g.j.rain(240); for (let i = 0; i < 10; i++) setTimeout(() => g.live && g.w.firework((Math.random() - .5) * 150, Math.random() < .5 ? -75 : 75), i * 300) } g.w.led([won ? 'WINNERS' : 'FULL TIME', '16-0'], won ? '#6ede9d' : '#0e201b', won ? '#0e201b' : '#fff', won)
    const bonus = won ? 250 : 60; g.pts += bonus; g.coins = g.pts; const L = saveLocker({ coins: locker().coins + g.pts, best: Math.max(locker().best, g.pts), seenBat: locker().seenBat + 4, seenBowl: locker().seenBowl + 4 }); patch({ phase: 'result', out: o, won, wallet: L.coins, bonus })
  }
  /** Walk off: the match ends there, goes down as a loss, and takes the ending a played match takes. */
  function forfeit() {
    const g = G.current; if (!g?.live || g.over) return
    g.over = true; clearTimeout(g.auto); g.frozen = g.slowT = false; g.speed = 1; g.paused = false; g.clip = g.simQ = null
    toggleMenu(false); setPop(null); setSay(null); setShift(null)
    if (g.d) { g.d.on = {}; g.d.mode = 'idle'; g.d.sim = false; g.d.cam = 'orbit' }
    g.w?.led(['FORFEIT', '16-0'], '#7a230f', '#fff', false)
    audio.setFever(false); audio.setCrowd(.2); audio.play('sting_lose')
    const opp = g.match?.oppName || oppName, why = `It goes down as a loss${opp ? ` to ${opp}` : ''}, and no prize money comes in.`
    if (story) {
      story.save?.(null); g.out = { won: false, stars: 0, why, hero: heroLine(), forfeit: true }
      return patch({ phase: 'forfeit', why })
    }
    g.match = g.match || {}
    patch({ phase: 'result', out: { won: false, tie: false, margin: '', forfeited: true }, won: false, wallet: locker().coins, bonus: 0 })
  }

  // ── Input ────────────────────────────────────────────────────────────────
  // Swing the phone, or flick on a trackpad. Only listens around the moment of the shot.
  const flickR = useRef(null), fk = useRef(null), airR = useRef(null), [air, setAir] = useState('off')
  const canFlick = () => { const s = G.current?.set || {}; return airR.current?.state === 'on' || (isPhone ? hasMotion && s.motion !== false && flickR.current?.motion === 'ok' : s.flick !== false) }
  const canPlay = () => { const g = G.current, d = g?.d; return !!(d && g.mine && !g.acted && !g.paused && d.mode === 'run' && (g.frozen || g.slowT || (d.T > d.tIdeal - .38 && d.T < d.tc + .2))) }
  useEffect(() => { const F = flickR.current = new Flick({ opt: () => { const s = G.current?.set || {}; return airR.current?.state === 'on' ? { ...s, flick: false, motion: false } : s }, armed: () => !!calR.current || canPlay() || canBowl(), onFlick: (...a) => fk.current(...a) }); return () => F.dispose() }, [])
  const phR = useRef(''); phR.current = ui.phase; const canBowl = () => { const g = G.current; return !!g && !g.paused && (phR.current === 'hold' ? g.latch && performance.now() - g.press0 > 260 : phR.current === 'aim' && performance.now() - g.mt > 500 && (airR.current?.state === 'on' || isPhone && flickR.current?.motion === 'ok') && !fieldR.current) }, fieldR = useRef(false); fieldR.current = fieldOpen
  /** Every flick lands here: corrected for how this player's hand moves, and measured against their own normal speed. */
  const calR = useRef(null); fk.current = (raw, r, t0, src) => {
    if (calR.current) return calR.current(raw, r, src); const g = G.current, C = g.set.cal?.[src] || {}, ang = correct(raw, C), pow = power(r / (C.v || 1)); if (airR.current) airR.current.last = { a: ang, p: pow, at: performance.now() }
    if (!canPlay() && !canBowl()) return; if (!C.m) { const k = (C.n || 0) + 1, v = C.v || 1; saveCal(src, { n: k, v: +clamp(v + (r - v) * Math.max(.1, 1 / (k + 2)), .4, 2.4).toFixed(3) }) }
    if (canBowl()) { if (phR.current === 'aim') return startRun(true); return release({ ang, pow }) }
    swing(ang, false, g.d.T - (performance.now() - t0) / 1000 * (g.speed || 1), pow, src === 'air')
  }
  const saveCal = (src, c) => { const g = G.current; g.set.cal = { ...g.set.cal, [src]: c }; saveLocker({ set: { cal: g.set.cal } }) }
  /** Webcam control. On a sheet you can practise: the picture says which way it read you. */
  const airOn = on => {
    G.current.set.air = on; saveLocker({ set: { air: on } }); airR.current?.dispose(); airR.current = null; if (!on) return setAir('off')
    const A = airR.current = new Air({ onState: setAir, watch: () => { const g = G.current; return document.hidden ? false : !!calR.current || !!document.querySelector('.m3-air.try') || phR.current === 'aim' || canBowl() || !!(g.d && g.mine && !g.acted && !g.paused && g.d.mode === 'run') }, onFlick: (a, r, t) => fk.current(a, r, t, 'air') }); A.start()
  }
  useEffect(() => { if (canAir && locker().set.air) airOn(true); return () => airR.current?.dispose() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Point with a finger in front of the camera to choose the spot.
  useEffect(() => {
    if (ui.phase !== 'aim' || air !== 'on') return; let r, last = performance.now(), p = null; const g = G.current
    const f = n => { r = requestAnimationFrame(f); const A = airR.current, k = Math.min(.1, (n - last) / 1000); last = n; if (g.paused || !A?.point || n - A.seen > 250) return
      const x = (.5 - A.point[0]) * 3.4, z = 9.3 - (A.point[1] - .25) / .45 * 13.3, a = 1 - Math.exp(-k * 9); p ||= [...g.aim]; const dx = (x - p[0]) * a, dz = (z - p[1]) * a; p = [p[0] + dx, p[1] + dz]; place(...p)
    }
    r = requestAnimationFrame(f); return () => cancelAnimationFrame(r)
  }, [ui.phase, air]) // eslint-disable-line react-hooks/exhaustive-deps
  const ptr = useRef(null)
  const runNow = back => { const d = G.current.d; if (back === 'dive' ? d.dive() : back ? d.back() : d.run()) { audio.play('ui_swipe'); buzz(15) } redraw() }
  const down = e => { audio.unlock(); const g = G.current; if (!g?.d) return; if (ui.phase === 'sim') { g.skip = true; return } if (g.d.live && !g.d.live.dead) return; if (g.dive) return diveNow(); if (ui.duel || ui.drs) return; if (g.d.skip?.()) return; ptr.current = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now() }
    if (ui.phase === 'aim') { ptr.current.spot = [...g.aim]; ptr.current.mouse = e.pointerType === 'mouse'; return }   // drag to move the landing spot, click to put it there
    if (ui.phase === 'hold') { if (g.latch) { ptr.current.go = true } return }
    if (ui.phase === 'bat' && g.d.mode === 'run') { const p = ptr.current; p.T = g.d.T; p.bat = true; clearTimeout(p.w); p.w = setTimeout(() => { if (ptr.current === p && !p.fired) tapShot(p) }, 130) } }
  /** The bowl button. Hold it to run in and let go to bowl, or tap once to run in and tap again to bowl. */
  const press = e => { audio.unlock(); e.stopPropagation(); const g = G.current; g.F.read(e.nativeEvent, g.touch); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* fine */ } const p = ptr.current = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp }; if (phR.current === 'hold') { p.go = true; return } p.bowl = true; startRun(false) }
  const feel = e => { G.current.touch = e.touches?.[0] || e.changedTouches?.[0] || null }
  /** A still tap plays to that side of the screen; a swipe plays exactly where it points. */
  const tapShot = p => { p.fired = true; swing(clamp((p.x / innerWidth - .5) * 2.1, -1, 1) * 92, false, p.T) }
  const move = e => { const p = ptr.current; if (!p) return; if (p.spot) { const dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.hypot(dx, dy) > 6) { p.moved = true; G.current.d.picking = true; place(p.spot[0] - dx * 2.2 / Math.min(innerWidth, 520), p.spot[1] - dy * 13 / Math.min(innerHeight, 700)) } return } if (p.bowl || p.go) { G.current.F.read(e.nativeEvent || e, G.current.touch); p.lx = e.clientX; p.ly = e.clientY; return slide(e.clientX - p.x, e.clientY - p.y) } if (p.bat) { const dx = e.clientX - p.x, dy = e.clientY - p.y, now = performance.now(), v = Math.hypot(e.clientX - p.lx, e.clientY - p.ly) / Math.max(4, now - (p.lt || p.t)); p.lx = e.clientX; p.ly = e.clientY; p.lt = now; if (!p.fired && Math.hypot(dx, dy) > 28) { p.fired = true; clearTimeout(p.w); swing(Math.atan2(dx, -dy) * 180 / Math.PI, false, p.T, undefined, false, v > .9) } return } }
  const upp = e => { const p = ptr.current; ptr.current = null; if (p?.spot) { G.current.d.picking = false; if (!p.moved && p.mouse && e) under(e); return } if (p?.go) return release(); if (p?.bowl) { if (e && e.timeStamp - p.t < 190) { G.current.latch = true; redraw(); return } return release() } if (p?.bat && !p.fired) { clearTimeout(p.w); tapShot(p) } }
  useEffect(() => {
    const K = {}; const f = e => { if (menu || e.repeat) return; const k = e.key.toLowerCase(); K[k] = 1; const g = G.current; if (!g?.d) return
      if (g.d.live && !g.d.live.dead) { if (k === ' ' || k === 'arrowup' || k === 'r') { e.preventDefault(); return runNow(false) } if (k === 'arrowdown' || k === 'c') { e.preventDefault(); return runNow(true) } if (k === 'd' || k === 'shift') { e.preventDefault(); return runNow('dive') } }
      if (ui.phase === 'bat') { if (k === 'l') return nextMode(); const dir = { arrowup: 0, w: 0, arrowright: 90, d: 90, arrowleft: -90, a: -90, arrowdown: 180, s: 180 }; if (k === ' ') { e.preventDefault(); if (!g.d.skip()) swing(0) } else if (k in dir) { e.preventDefault(); const up = K.arrowup || K.w, a = dir[k]; swing(Math.abs(a) === 90 ? (up ? a / 2 : K.arrowdown || K.s ? a * 1.5 : a) : a) } else if (k === 'b') swing(0, true) }
      else if (g.dive && (k === ' ' || k === 'enter')) { e.preventDefault(); diveNow() }
      else if (g.reply && (k === ' ' || k === 'enter')) { e.preventDefault(); g.reply(.6) }
      else if (ui.duel?.k === 'ends' && /arrow(left|right)/.test(k)) { g.end = Sim.STUMPS_Z * (k === 'arrowleft' ? 1 : -1); redraw() }
      else if (ui.phase === 'aim') { if (k === ' ' || k === 'enter') { e.preventDefault(); K.run = e.timeStamp; startRun(false) } else if (k === 'arrowleft') aim(.08, 0); else if (k === 'arrowright') aim(-.08, 0); else if (k === 'arrowup') { e.preventDefault(); aim(0, .3) } else if (k === 'arrowdown') { e.preventDefault(); aim(0, -.3) } else if (/^[1-7]$/.test(k)) { const L = cards(); if (L[k - 1]) pickBall(L[k - 1]) } }
      else if (ui.phase === 'hold') { if (k === ' ' || k === 'enter') { e.preventDefault(); if (g.latch) release() } else if (/^arrow/.test(k)) { e.preventDefault(); if (g.tell) { g.ans = { arrowleft: 'left', arrowright: 'right', arrowdown: 'down' }[k] || null; redraw() } else if (k !== 'arrowup' && k !== 'arrowdown') { g.tw = clamp((g.tw || 0) + (k === 'arrowleft' ? -.34 : .34), -1, 1); path() } } }
      else if (ui.phase === 'watch' && k === ' ' && !ui.duel && !ui.drs) g.d.skip(); if (k === 'o' && ui.phase === 'aim') swapSide(); if (k === 'f' && ui.phase === 'aim') { e.preventDefault(); setFieldOpen(true) } }, u = e => { const k = e.key.toLowerCase(); delete K[k]; if ((k === ' ' || k === 'enter') && phR.current === 'hold' && !G.current.latch) { if (e.timeStamp - (K.run || 0) < 190) { G.current.latch = true; redraw() } else release() } }
    addEventListener('keydown', f); addEventListener('keyup', u); return () => { removeEventListener('keydown', f); removeEventListener('keyup', u) }
  }) // latest closure each render
  /** The balls on offer, the one he struggles with first, a special ball before all of them. */
  const cards = () => { const g = G.current, w = weakOf(batterNow()), L = Object.keys(Sim.BALLS[g.d.kind]).sort((a, b) => (b === w) - (a === w)); return g.spec[bowlerNow().name] ? ['special', ...L] : L }
  const nextMode = () => { audio.play('ui_tap'); if (canFlick()) setMode(m => ({ auto: 'big', big: 'ground', ground: 'auto' })[m]); else setLoft(v => !v) }
  const toggleMenu = v => { const g = G.current; setMenu(v); g.menuOpen = v; g.paused = v; if (!v && g.pend) { const f = g.pend; g.pend = null; f() } }

  const g = G.current, inn = g?.inn, P = ui.phase, L = locker(), code = n => n === userName ? 'YOU' : teamStyle(n).code, needToss = !!story && !story.resume && !story.turn && !story.quick
  return (
    <div className={`m3 ${g?.fever > 0 ? 'fever' : ''} ${g?.mine && g.d?.off > 0 ? 'rh' : ''}`} onClickCapture={() => flickR.current?.ask()}>
      <canvas ref={cv} className="m3-gl" />
      <div className="m3-vig" />
      <div ref={pipEl} className="m3-pip" aria-hidden="true" />
      <canvas ref={jc} className="m3-juice" />
      <div className="m3-touch" onPointerDown={down} onPointerMove={move} onPointerUp={upp} onPointerCancel={upp} />
      {inn && !['toss', 'result', 'sres', 'load', 'error', 'cere', 'mid', 'life', 'forfeit'].includes(P) && <Hud g={g} inn={inn} code={code} coinEl={coinEl} onMenu={() => toggleMenu(true)} userName={userName} />}
      {ui.rep && <button className="m3-rep" onClick={() => { g.d.skip(); patch({ rep: false }) }}>Replay<small>Tap to skip</small></button>}
      {ui.freeze && <div className="m3-freeze"><b>{air === 'on' ? 'FLICK YOUR FINGER' : hasMotion && flickR.current?.motion !== 'ok' ? 'SWIPE NOW' : HOW.now}</b><p>Any direction, even behind you. The faster you go, the harder it is hit. Aim for the green gap on the map.</p></div>}
      {/* Every message in play sits in one place: over the stands, never over the batter, the bowler or the pitch. */}
      <div className="m3-notes">
        {story && inn && ['bat', 'aim', 'watch'].includes(P) && (g.d?.mode === 'idle') && (g.inTurn || !inn.target) && <div className="m3-obj">{g.inTurn ? (g.mine ? `Beat ${story.turn.par} this over` : `Keep them under ${story.turn.par}`) : objective(g, inn, story)}</div>}
        {pop && <div key={pop.id} className={`m3-pop ${pop.cls}`} aria-live="polite"><b data-t={pop.t} style={pop.t.length > 5 && !/tim|small/.test(pop.cls) ? { fontSize: `min(${Math.round(158 / pop.t.length)}vw, 13dvh, 8rem)` } : undefined}>{pop.t}</b>{pop.sub && <span>{pop.sub}</span>}</div>}
        {shift && <div className="m3-shift" key={shift.id}><b>{shift.title || 'The field moves'}</b><span>{shift.text}</span></div>}
        {say && !['life', 'goal', 'cere', 'mid', 'sres', 'turn', 'load'].includes(P) && <div className="m3-say" key={say.id}>{say.img && <span style={{ backgroundImage: `url(${say.img})` }} />}<p><b>{say.name}</b>{say.text}</p></div>}
      </div>
      {P === 'load' && <Loading oppName={oppName} stage={stage} msg={ui.pct} />}
      {P === 'error' && <div className="m3-sheet"><h2>The 3D match could not start</h2><p>This device or browser may not support WebGL. {ui.err}</p><button className="sx sx-btn" onClick={onQuit}>Go back</button></div>}
      {P === 'toss' && story && <div className="m3-sheet"><small>{stage} · v {oppName}</small><h2>{story.resume ? 'Match in progress' : story.turn ? `${story.turn.k === 'bat' ? 'Bat' : 'Bowl'} over ${story.turn.over} first` : mission(story)}</h2>{story.turn && <p><b>{story.turn.k === 'bat' ? `Beat ${story.turn.par} runs` : `Keep them under ${story.turn.par}`}</b> and the finish gets easier. Then: {mission(story).toLowerCase()}.</p>}<p>{{ chase: `${WHEN()}, ${air === 'on' ? 'flick your finger the way you want to hit it.' : HOW.that} Aim for a gap on the map.`, survive: 'You are batting. Do not get out. Ground shots are safer than big hits.', defend: `Pick a ball. ${bowlHow(air === 'on')}`, hunt: `Pick the ball the batter hates. ${bowlHow(air === 'on')}` }[story.turn ? (story.turn.k === 'bat' ? 'chase' : 'defend') : story.kind]}</p>{needToss && <StoryToss oppName={oppName} bat={story.kind === 'chase' || story.kind === 'survive'} onLanded={() => setTossed(true)} />}{(!needToss || tossed) && <button className="sx sx-btn" onClick={() => { audio.unlock(); audio.play('ui_confirm'); story.resume ? storyResume() : storyBegin() }}>{story.resume ? 'Carry on' : (story.turn ? story.turn.k === 'bat' : story.kind === 'chase' || story.kind === 'survive') ? 'Walk out to bat' : 'Take the ball'}</button>}{canAir && <AirSetup air={air} A={airR.current} onToggle={airOn} />}{(air === 'on' || !isPhone || hasMotion) && <button className="ui-link" onClick={() => setTeach(true)}>Teach it your flick</button>}<button className="ui-link" onClick={onQuit}>Back</button></div>}
      {P === 'toss' && !story && <Toss userName={userName} oppName={oppName} stage={stage} g={g} onGo={v => { audio.unlock(); audio.play('ui_confirm'); begin(v) }} onQuit={onQuit} />}
      {P === 'sim' && <div className="m3-feed"><p>{g.mine ? 'Your batters play on' : 'Your bowlers carry on'}</p><small>Highlights until {ui.to >= g.total ? 'the end of the innings' : `over ${ui.to + 1}, when you take over again`}</small>{ui.feed.slice(-4).map(f => <div key={f.n} className={g.clip?.n === f.n ? 'now' : ''}><em>{f.n}</em><Chips balls={f.balls} /><b>{f.score}</b></div>)}<small>Tap to skip</small></div>}
      {P === 'pick' && <div className="m3-sheet low"><h2>Who bowls over {Math.floor(((inn.b0 || 0) + inn.balls) / 6) + 1}?</h2><p>{inn.target ? `${inn.target - inn.runs} needed off ${inn.maxBalls - inn.balls}` : `${inn.runs}/${inn.wkts}`}</p><div className="m3-list">{ui.opts.map((b, i) => <button key={b.k} className="m3-row" onClick={() => pickBowler(b.k)}><i>{lookFor(b.name).number}</i><span><b>{b.name}</b><small>{b.role === 'spin-bowler' ? 'Spin' : lookFor(b.name).bowl === 'fast' ? 'Fast' : ['off', 'leg', 'slow', 'chinaman'].includes(lookFor(b.name).bowl) ? 'Spin' : 'Pace'} · {b.wkts}/{b.runs} ({oversText(b.balls)})</small></span><em>{Math.round(b.r)}</em></button>)}</div></div>}
      {P === 'over' && <div className="m3-card"><small>Over {Math.floor(((inn.b0 || 0) + inn.balls) / 6) + 1} of {inn.b0 != null ? 20 : inn.maxBalls / 6}{g.super ? ' · Super Over' : ''}</small><h2>{inn.target ? `${inn.target - inn.runs} needed off ${inn.maxBalls - inn.balls}` : `${last(inn.bowl[inn.curBowler]?.name)} to bowl`}</h2><p>{last(inn.bat[inn.striker].name)} {inn.bat[inn.striker].runs} ({inn.bat[inn.striker].balls}) v {last(inn.bowl[inn.curBowler]?.name)} {inn.bowl[inn.curBowler]?.wkts}/{inn.bowl[inn.curBowler]?.runs}</p></div>}
      {P === 'newbat' && <div className="m3-card"><small>New batter</small><h2>{inn.bat[inn.striker].balls ? inn.bat[inn.nonStriker].name : inn.bat[inn.striker].name}</h2><p>Rating {Math.round(inn.bat[inn.striker].balls ? inn.bat[inn.nonStriker].r : inn.bat[inn.striker].r)}</p></div>}
      {P === 'bat' && !ui.run && !g.acted && <div className="m3-ctl bat">{!story && <Once k="m3-tip"><p className="m3-tip">{WHEN()}, {HOW.that}</p></Once>}<ShotMode mode={canFlick() ? mode : loft ? 'big' : 'ground'} next={nextMode} /></div>}
      {P === 'bat' && !ui.run && !g.acted && <>{g.hint && <Once k="m3-zones"><Zones /></Once>}{g.set.map !== false && <Radar g={g} />}</>}
      {ui.run && g.d?.live && <RunPad d={g.d} go={runNow} />}
      {(P === 'aim' || P === 'hold') && <Bowling ui={ui} g={g} cards={cards()} onField={() => setFieldOpen(true)} onSide={swapSide} batter={batterNow()} hist={histOf(batterNow().name)} bowler={bowlerNow()} press={{ onPointerDown: press, onPointerMove: move, onPointerUp: upp, onPointerCancel: upp, onTouchStart: feel, onTouchMove: feel }} setType={pickBall} air={air === 'on'} />}
      {ui.duel && <Duel u={ui.duel} g={g} onDive={diveNow} onEnd={z => { g.end = z; audio.play('ui_confirm'); buzz(15); redraw() }} onReply={v => g.reply?.(v)} />}
      {ui.drs && <div className="m3-drs"><b>Ball tracking</b>{ui.drs.steps.map(([a, t, ok], i) => <div key={a} className={i < ui.drs.n ? (ok ? 'on' : 'on no') : ''}><span>{a}</span><i>{i < ui.drs.n ? t : ''}</i></div>)}</div>}
      {P === 'bonus' && <Bonus b={ui.bonus} />}
      {P === 'break' && <div className="m3-sheet"><h2>{ui.sup ? 'Scores level: Super Over' : g.mine ? `Chase ${inn.target}` : `Defend ${inn.target - 1}`}</h2><p>{ui.sup ? (inn.target ? `${g.mine ? 'You need' : 'Hold them under'} ${inn.target}` : `${g.mine ? 'You bat' : 'You bowl'} first. 6 balls, 2 wickets.`) : `${g.match.inn1.batTeam} made ${g.match.inn1.runs}/${g.match.inn1.wkts}. ${(inn.target / g.total).toFixed(1)} an over to win.`}</p>{!ui.sup && <Card inn={g.match.inn1} />}<button className="sx sx-btn" onClick={() => { audio.play('ui_confirm'); startInnings() }}>{g.mine ? 'Go and bat' : 'Take the field'}</button></div>}
      {P === 'turn' && <div className="m3-sheet"><small>Turning point</small><h2>{g.mine ? `You made ${ui.tr.r}` : `You gave away ${ui.tr.r}`}{ui.tr.w ? `, ${ui.tr.w} wicket${ui.tr.w > 1 ? 's' : ''}` : ''}</h2><p>{ui.tr.s > 0 ? `That swung it. The finish is ${ui.tr.s} ${ui.tr.unit}${ui.tr.s > 1 ? 's' : ''} easier.` : ui.tr.s < 0 ? `They are on top. The finish is ${-ui.tr.s} ${ui.tr.unit}${ui.tr.s < -1 ? 's' : ''} harder.` : 'Dead even. It comes down to the finish.'}</p><button className="sx sx-btn" onClick={() => { audio.play('ui_confirm'); story.mid ? patch({ phase: 'mid' }) : storyBegin() }}>{story.kind === 'chase' || story.kind === 'survive' ? 'Bat the finish' : 'Bowl the finish'}</button></div>}
      {P === 'life' && <div className="m3-sheet life"><Hearts n={g.left} of={story.lives} big /><h2>{ui.life === 'out' ? `${ui.who === story.hero ? 'You are out' : `${last(ui.who)} is out`}` : 'Target missed'}</h2><p>{ui.life === 'out' ? 'Use a life and that ball never happened.' : `${ui.whyL} Use a life and play the finish again.`}</p><button className="sx sx-btn lime" onClick={useLife}>Use a life</button><button className="ui-link" onClick={noLife}>{ui.life === 'out' ? 'Accept it and walk off' : 'Accept the result'}</button></div>}
      {P === 'goal' && <div className="m3-sheet"><h2>Target done</h2><p>{g.inTurn ? `You have beaten ${story.turn.par} with ${ui.leftBalls} ball${ui.leftBalls > 1 ? 's' : ''} to spare. More runs still make the finish easier.` : `That wins it. ${ui.leftBalls} ball${ui.leftBalls > 1 ? 's' : ''} left in the over.`}</p><button className="sx sx-btn" onClick={() => { audio.play('ui_confirm'); goalGo(true) }}>Play out the over</button><button className="sx sx-btn quiet" onClick={() => { audio.play('ui_tap'); goalGo(false) }}>{g.inTurn ? 'Sim the rest' : 'Finish the match'}</button></div>}
      {fieldOpen && g.d && <FieldSheet g={g} off={g.d.off || 1} onClose={() => setFieldOpen(false)} onSave={saveField} />}
      {air === 'on' && !['toss', 'load'].includes(P) && (g.mine || P === 'hold' || P === 'aim') && inn && P !== 'cere' && P !== 'sres' && P !== 'result' && <AirView A={airR.current} bowl={!g.mine} />}
      {P === 'cere' && <div className={`m3-cere ${ui.won ? 'won' : ''}`} onClick={endCere}><h1>{ui.won ? `${story.final} winners` : 'So close'}</h1><p>{userName} · {stage}</p><span>Tap to continue</span></div>}
      {P === 'mid' && story.mid(storyBegin, { out: !!heroIn(g.turnInn)?.out && story.turn?.k === 'bat', runs: heroIn(g.turnInn)?.runs })}
      {P === 'sres' && <div className={`m3-sheet res ${ui.won ? 'won' : 'lost'}`}><h1>{ui.won ? 'You did it' : 'Not today'}</h1>{!ui.won && <p>{ui.why}</p>}<div className="m3-stars">{ui.ticks.map((s, i) => <svg key={i} viewBox="0 0 24 24" className={s ? 'on' : ''}><path d="M12 2.500l2.900 6.200 6.800.8-5 4.700 1.300 6.700L12 17.600 6 20.900l1.300-6.700-5-4.700 6.800-.8z" /></svg>)}</div><div className="m3-haul"><i /><b>+{g.pts}</b></div><button className="sx sx-btn" onClick={() => onDone(g.out)}>Continue</button></div>}
      {P === 'forfeit' && <div className="m3-sheet res lost"><h1>You forfeit</h1><p>{ui.why}</p><button className="sx sx-btn" onClick={() => onDone(g.out)}>Continue</button></div>}
      {P === 'result' && <Result ui={ui} g={g} onDone={() => onDone(g.match)} userName={userName} />}
      {teach && <Teach air={air === 'on'} A={airR.current} hook={calR} save={saveCal} onClose={() => { calR.current = null; setTeach(false) }} />}
      {menu && !teach && <Pause onTeach={() => setTeach(true)} onAir={airOn} g={g} oppName={oppName} onForfeit={forfeit} onClose={() => toggleMenu(false)} onQuit={onQuit} onSim={() => { toggleMenu(false); const q = g; clearTimeout(q.auto); q.d.mode = 'done'; q.d.on = {}; q.win = [q.win[q.win.length - 1]]; if (Math.floor(q.inn.balls / 6) >= q.win[0]) { simInnings(q.inn); } else simInnings(q.inn, { stopAt: Math.ceil((q.inn.balls + .1) / 6) * 6 }); q.wk = null; q.overDone = false; run() }} />}
    </div>
  )
}

const Hearts = ({ n, of, big }) => <div className={`m3-lives ${big ? 'big' : ''}`} role="img" aria-label={`${n} of ${of} lives left`}>{Array.from({ length: of }, (_, i) => <svg key={i} viewBox="0 0 24 24" className={i < n ? 'on' : ''}><path d="M12 21C4 14.500 2 11 2 7.500 2 4.500 4.300 2.500 7 2.500c2 0 3.800 1.100 5 3 1.200-1.900 3-3 5-3 2.700 0 5 2 5 5 0 3.500-2 7-10 13.500z" /></svg>)}</div>
function Hud({ g, inn, code, coinEl, onMenu, userName }) {
  const s = inn.bat[inn.striker], n = inn.bat[inn.nonStriker], b = inn.bowl[inn.curBowler ?? inn.lastBowler ?? 0], ov = inn.overs[inn.overs.length - 1], mine = inn.batTeam === userName, nd = inn.target ? inn.target - inn.runs : 0
  const m = Math.min(8, 1 + Math.floor(g.streak / 2)) * (g.fever > 0 ? 2 : 1)
  return <header className="m3-hud">
    <div className="m3-bug" style={{ '--t': mine ? g.kit.c1 : g.okit.c1, '--t2': mine ? g.kit.c2 : g.okit.c2 }}>
      <div className="m3-score"><i>{code(inn.batTeam)}</i><b key={inn.runs}>{inn.runs}<small>/{inn.wkts}</small></b><span>{oversText((inn.b0 || 0) + inn.balls)}<small>/{inn.b0 != null ? 20 : inn.maxBalls / 6}</small></span></div>
      <div className="m3-line">{inn.target ? <strong>{nd > 0 ? `Need ${nd} off ${inn.maxBalls - inn.balls}` : 'Target reached'}</strong> : <strong>Run rate {(inn.runs / Math.max(1, (inn.b0 || 0) + inn.balls) * 6).toFixed(1)}</strong>}</div>
      <div className="m3-ppl"><span className="on">{last(s.name)} <b>{s.runs}</b><small>{s.balls}</small></span><span>{last(n.name)} <b>{n.runs}</b><small>{n.balls}</small></span></div>
      <div className="m3-ppl b"><span>{last(b?.name)} <b>{b?.wkts}/{b?.runs}</b></span>{ov && inn.curBowler != null && <Chips balls={ov.balls} />}</div>
    </div>
    <div className="m3-side">
      <div className="m3-top"><div className="m3-coin" ref={coinEl}><i />{g.coins}</div><button className="m3-btn" onClick={onMenu} aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" /></svg></button></div>
      <div className={`m3-heat ${g.fever > 0 ? 'on' : ''}`}><div style={{ transform: `scaleX(${g.fever > 0 ? g.fever / 6 : g.meter / 100})` }} /><span>{g.fever > 0 ? `On fire: ${g.fever}` : 'Heat'}</span></div>
      {g.story?.lives > 0 && <Hearts n={g.left ?? g.story.lives} of={g.story.lives} />}
      {m > 1 && <div className="m3-mult" key={m}>x{m}</div>}
    </div>
  </header>
}
function Loading({ oppName, stage, msg }) { return <div className="m3-load"><small>{stage}</small><h1><span>Your XI</span><i>v</i><span>{oppName}</span></h1><div className="m3-bar"><div /></div><p>{msg}</p></div> }
/** Heads or tails: the call decides the toss, and the coin lands on the side it fell. */
function useCoin(after) {
  const [st, setSt] = useState('call'), [call, setCall] = useState(null), [res, setRes] = useState(null)
  const go = c => { if (st !== 'call') return; audio.unlock(); audio.play('coin'); const r = Math.random() < .5 ? 'heads' : 'tails'; setCall(c); setRes(r); setSt('flip'); setTimeout(() => { setSt('done'); audio.play(r === c ? 'slot_win' : 'ui_tap'); after?.() }, 1550) }
  return { st, call, res, go, won: !!call && call === res }
}
const FACE_WORD = res => res === 'heads' ? 'Heads' : 'Tails'
function Toss({ userName, oppName, stage, g, onGo, onQuit }) {
  const [opp, setOpp] = useState(false), S = g.set, { st, res, go, won } = useCoin(() => setOpp(Math.random() < .5))
  return <div className="m3-sheet"><small>{stage} · {STADIUMS.find(s => s.id === S.stadium)?.name} · {g.total === 1 ? "one over each" : `${g.total} overs, you play ${Math.min(S.play, g.total)} each innings`}</small><h2>{userName} v {oppName}</h2>
    <Coin state={st} result={res} />
    {st === 'call' && <><p>Call it.</p><div className="m3-two"><button className="sx sx-btn" onClick={() => go('heads')}>Heads</button><button className="sx sx-btn" onClick={() => go('tails')}>Tails</button></div></>}
    {st === 'flip' && <p>In the air…</p>}
    {st === 'done' && won && <><p role="status">{FACE_WORD(res)}. You won the toss.</p><div className="m3-two"><button className="sx sx-btn lime" onClick={() => onGo(true)}>Bat first</button><button className="sx sx-btn" onClick={() => onGo(false)}>Bowl first</button></div></>}
    {st === 'done' && !won && <><p role="status">{FACE_WORD(res)}. {oppName} won the toss and chose to {opp ? 'bowl' : 'bat'}.</p><button className="sx sx-btn" onClick={() => onGo(opp)}>{opp ? 'Go and bat' : 'Take the field'}</button></>}
    <button className="ui-link" onClick={onQuit}>Leave match</button></div>
}
/** The same coin before a career or story match, where the innings are already written. */
function StoryToss({ oppName, bat, onLanded }) {
  const { st, res, go, won } = useCoin(onLanded)
  return <>
    <Coin state={st} result={res} />
    {st === 'call' && <><p>Call it.</p><div className="m3-two"><button className="sx sx-btn" onClick={() => go('heads')}>Heads</button><button className="sx sx-btn" onClick={() => go('tails')}>Tails</button></div></>}
    {st === 'flip' && <p>In the air…</p>}
    {st === 'done' && <p role="status">{FACE_WORD(res)}. {won ? `You won the toss and chose to ${bat ? 'bat' : 'bowl'}.` : `${oppName} won the toss and chose to ${bat ? 'bowl' : 'bat'}.`}</p>}
  </>
}
const objective = (g, i, s) => { const b = i.maxBalls - i.balls, w = i.wkts - g.w0; return g.goal ? 'Target done. Enjoy it' : s.kind === 'chase' ? `${Math.max(0, i.target - i.runs)} needed off ${b}` : s.kind === 'defend' ? `They need ${i.target - i.runs} off ${b}` : s.kind === 'hunt' ? `${s.need - w} wicket${s.need - w > 1 ? 's' : ''} to get, ${b} balls` : `Survive ${b} more` }
const WHEN = () => locker().set.ring === false ? 'As the ball reaches your bat' : 'When the white ring shrinks onto the green one'
const HOW = hasMotion && locker().set.motion !== false ? { now: 'SWING YOUR PHONE', that: 'flick your phone the way you want to hit it, or swipe the screen.', any: 'Swing any way' } : isPhone ? { now: 'SWIPE NOW', that: 'swipe the way you want to hit it.', any: 'Swipe any way' } : { now: 'FLICK NOW', that: 'flick the trackpad or mouse the way you want to hit it, or press an arrow key.', any: 'Flick any way' }
const WAY = a => ['Straight', 'Straight right', 'Right', 'Behind right', 'Behind', 'Behind left', 'Left', 'Straight left'][Math.round(((a + 360) % 360) / 45) % 8]
/** What the camera sees, mirrored, with a dot on your fingertip. */
const bowlHow = air => air ? 'Drag to pick where it lands. Flick a finger to run in, and flick again to bowl.' : `${isPhone ? 'Drag to' : 'Click'} where it should land. Hold the button to run in, slide to bend it, and let go in the green. ${isPhone ? 'Press harder for more pace.' : 'Space bar works too.'}`
const seen = k => { try { return !!localStorage.getItem(k) } catch { return false } }, mark = k => { try { localStorage.setItem(k, '1') } catch { /* private window */ } }
/** Help that fades after four seconds and is shown once ever. */
function Once({ k, children }) { const [on, set] = useState(() => !seen(k)); useEffect(() => { if (!on) return; mark(k); const t = setTimeout(() => set(false), 4400); return () => clearTimeout(t) }, []) /* eslint-disable-line react-hooks/exhaustive-deps */; return on ? <div className="m3-once">{children}</div> : null }
const MODES = { auto: ['Flick speed', 'Soft: block. Hard: big hit', 'M3 21 C10 16 14 2 20 12 S30 22 36 12'], big: ['Big hit', 'In the air: sixes or catches', 'M3 21 C12 -4 26 -2 36 16'], ground: ['Ground shot', 'Along the grass: safer', 'M3 18 C14 13 24 15 36 17'] }
function ShotMode({ mode, next }) { const [t, s, p] = MODES[mode]; return <button className={`m3-loft ${mode !== 'ground' ? 'on' : ''}`} onClick={next}><svg viewBox="0 0 40 24" aria-hidden="true"><path d={p} /><circle cx="36" cy={mode === 'auto' ? 12 : mode === 'big' ? 16 : 17} r="3" /></svg><span>{t}<small>{s}</small></span></button> }
const DIRS = ['up', 'right', 'down', 'left']
/** Eight flicks teach the game how this hand moves. Then a free try shows what it reads. */
function Teach({ air, A, hook, save, onClose }) {
  const [n, setN] = useState(0), [bad, setBad] = useState(false), [got, setGot] = useState(null), S = useRef({ m: [[], [], [], []], v: [], src: null })
  hook.current = (a, r, src) => {
    const s = S.current; if (s.cal) { const p = power(r / s.cal.v); audio.play('ui_tap'); return setGot({ a: correct(a, s.cal), p, id: performance.now() }) } if (s.src && src !== s.src) return
    s.src = src; s.m[n % 4].push(a); s.v.push(r); audio.play('ui_tap'); buzz(20); if (n < 7) { setBad(false); return setN(n + 1) }
    const c = learn(s.m); if (!c) { S.current = { m: [[], [], [], []], v: [], src: null }; setBad(true); return setN(0) } const v = [...s.v].sort((x, y) => x - y); s.cal = { ...c, v: +((v[3] + v[4]) / 2).toFixed(2) }; save(src, s.cal); audio.play('ui_confirm'); setN(8)
  }
  const done = n === 8, a = done ? got?.a : n % 4 * 90
  return <div className="m3-over"><div className="m3-sheet teach"><h2>{done ? 'Learned' : `Flick ${DIRS[n % 4]}`}</h2><svg className="m3-arrow" viewBox="-60 -60 120 120" aria-hidden="true"><circle r="56" />{a != null && <path key={done ? got.id : n} transform={`rotate(${a}) scale(${done ? got.p : 1})`} d="M0 34V-34M-20 -14L0 -36L20 -14" />}</svg>
    <p role="status">{done ? (got ? `${WAY(got.a)}, ${got.p > 1.045 ? 'hard: big hit' : got.p < .86 ? 'soft: block' : 'normal: ground shot'}` : 'Try any flick to see how it is read.') : bad ? 'Those were too alike. Once more, one clear flick at a time.' : `${n + 1} of 8. Use your normal speed.`}</p>{air && <AirView A={A} big />}<button className={`sx sx-btn ${done ? '' : 'quiet'}`} onClick={onClose}>{done ? 'Done' : 'Cancel'}</button></div></div>
}
const TURN = t => `${Math.abs(t) > .66 ? 'Sharp turn' : Math.abs(t) > .3 ? 'Turns' : 'Slight turn'} ${t > 0 ? 'right' : 'left'}`
/** Puts something in the message area at the top, with every other message. */
function Up({ children }) { const [el, set] = useState(null); useEffect(() => set(document.querySelector('.m3-notes')), []); return el ? createPortal(children, el) : null }
const LEN = z => z > 7.9 ? 'Yorker length' : z > 5.2 ? 'Full' : z > .8 ? 'Good length' : z > -1 ? 'Short' : 'Bouncer length', SIDE = x => x > .62 ? 'wide outside off' : x > .16 ? 'outside off' : x > -.16 ? 'at the stumps' : 'down leg'
function AirView({ A, big, bowl }) {
  const box = useRef(null), dot = useRef(null), txt = useRef(null)
  useEffect(() => {
    const v = A?.video; if (!v || !box.current) return; box.current.prepend(v); v.play().catch(() => {}); let r; const f = () => { r = requestAnimationFrame(f); const n = performance.now(), on = A.tip && n - A.seen < 400; if (dot.current) { dot.current.style.opacity = on ? 1 : 0; if (on) { dot.current.style.left = A.tip[0] * 100 + '%'; dot.current.style.top = A.tip[1] * 100 + '%' } } if (txt.current) { const l = A.last && n - A.last.at < 1300 ? `${WAY(A.last.a)}${A.last.p > 1.045 ? ', hard' : A.last.p < .88 ? ', soft' : ''}` : on ? (big ? 'Got you. Try a flick' : 'Hand seen') : 'Show your hand'; if (txt.current.textContent !== l) txt.current.textContent = l } }; f(); return () => { cancelAnimationFrame(r); v.remove(); v.play().catch(() => {}) }
  }, [A, big])
  return <div className={`m3-air ${big ? 'try' : ''} ${bowl ? 'bowl' : ''}`} ref={box}><i ref={dot} /><b ref={txt} /></div>
}
function AirSetup({ air, A, onToggle }) {
  if (air === 'on') return <div className="m3-airset"><AirView A={A} big /><p>{isPhone ? 'Stand the phone up, hold your hand about an arm away, and flick a finger. Video stays on this phone.' : 'Hold your hand up, about an arm from the screen, and flick a finger. Video stays on this laptop.'}</p><button className="ui-link" onClick={() => onToggle(false)}>Turn the camera off</button></div>
  return <div className="m3-airset"><button className="sx sx-btn quiet" disabled={air === 'loading'} onClick={() => onToggle(true)}>{air === 'loading' ? 'Starting the camera' : 'Flick in the air instead'}</button><p role="status">{{ denied: 'The camera is blocked. Allow it from the address bar, then try again.', none: 'No camera found.', failed: `Hand tracking could not start on this browser. ${isPhone ? 'Swiping' : 'The trackpad'} still works.`, loading: 'Say yes if your browser asks. The first time takes a few seconds.' }[air] || `Uses your camera. Video stays on this ${isPhone ? 'phone' : 'laptop'}. Downloads 8 MB once.`}</p></div>
}
function Zones() { return <div className="m3-swipe" aria-hidden="true"><svg viewBox="-60 -60 120 120">{[0, 45, 90, 135, 180, 225, 270, 315].map(r => <path key={r} transform={`rotate(${r})`} d="M0 -34V-54M-7 -47L0 -54L7 -47" />)}<circle r="13" /></svg><span>{HOW.any}</span></div> }
/** Where the fielders are, seen from the batting camera. Hit where there are no dots. */
const GAPS = [-88, -66, -44, -22, 0, 22, 44, 66, 88]
/** Widest unguarded direction in front of the batter, in screen degrees. */
function bestGap(home) { const A = home.map(h => Math.atan2(h.x, 9 - h.z) * 180 / Math.PI); return GAPS.reduce((b, a) => { const m = Math.min(...A.map(q => Math.abs(((q - a + 540) % 360) - 180))); return m > b.m ? { a, m } : b }, { a: 0, m: -1 }).a }
/** Run, turn back or dive. */
function RunPad({ d, go }) {
  const L = d.live, busy = L.on && !L.back, tap = v => e => { e.preventDefault(); go(v) }
  return <div className="m3-run"><button className="bk" disabled={!busy} onPointerDown={tap(true)}>Back</button><button className="go" disabled={L.dead || L.back} onPointerDown={tap(false)}>{L.back ? 'Turning' : busy ? (L.next ? 'Going again' : 'Run again') : 'Run'}</button><button className={`dv ${busy && L.t1 - d.T < .85 ? 'now' : ''}`} disabled={!d.canDive()} onPointerDown={tap('dive')}>Dive</button></div>
}
function Radar({ g }) {
  const home = g.d.home || [], show = (g.story?.no || 9) <= 3 || g.diff.name === 'Easy', a = bestGap(home) * Math.PI / 180, w = .2, P = t => `${Math.sin(t) * 66},${-Math.cos(t) * 66 + 9 * Math.cos(t) * .2}`
  return <div className="m3-radar"><svg viewBox="-70 -70 140 140" aria-label="Field map"><circle r="68" fill="rgba(20,90,40,.88)" stroke="#fff" strokeWidth="2" />{show && <path d={`M0,9 L${P(a - w)} L${P(a + w)} Z`} fill="#6ede9d" opacity=".85" />}<circle r="29" fill="none" stroke="rgba(255,255,255,.4)" strokeDasharray="4 4" /><rect x="-3" y="-10" width="6" height="20" fill="#d9bf8c" />{home.map((h, i) => { const mv = g.field?.moved, hot = !!mv && performance.now() - mv.at < 5000 && mv.moved.some(m => m.i === i); return <circle key={i} cx={h.x} cy={h.z} r={hot ? 8.4 : 6.5} fill={hot ? '#6ede9d' : '#ffd23f'} stroke="#0e201b" strokeWidth="1.5" /> })}<circle cx="0" cy="9" r="5" fill="#2ec5ff" /></svg><span>{show ? 'Green gap' : 'Fielders'}</span></div>
}

/** The short name of a fielding position, for the map. */
const SHORT = n => (n || '').replace('deep midwicket', 'd midwkt').replace('deep ', 'd ').replace('midwicket', 'midwkt').replace('square leg', 'sq leg').replace('behind the wicket', 'behind').replace('fine leg', 'fine leg')
/** Between balls: pick a fielder up and put him down where you want him. */
function FieldSheet({ g, off = 1, onClose, onSave }) {
  const d = g.d, fixed = F.fixedFor(d.kind, off)
  const [spots, setSpots] = useState(() => F.canonical(d.home, off)), [drag, setDrag] = useState(null), [pick, setPick] = useState(null)
  const svg = useRef(null)
  const at = e => { const s = svg.current, m = s?.getScreenCTM?.(); if (!m) return { x: 0, z: 0 }; const p = s.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(m.inverse()); return { x: -q.x, z: -q.y } }
  // The sheet opens while you bowl, so the map is drawn from your end: your crease at the bottom,
  // the striker's at the top, the field read from there. The same ground turned round, not a mirror.
  const toMap = p => ({ x: -p.x, y: -p.z })
  const world = s => ({ x: s.ax * off, z: s.z })
  const others = i => spots.filter((_, j) => j !== i).map(s => ({ x: s.ax * off, z: s.z }))
  const grab = i => e => { e.preventDefault(); e.stopPropagation(); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* fine */ } const p = at(e); setDrag({ i, x: p.x, z: p.z }); setPick(i) }
  const move = e => { if (!drag) return; const p = F.legal(at(e), others(drag.i), fixed); setDrag({ i: drag.i, x: p.x, z: p.z }); setPick(drag.i) }
  const drop = e => { if (!drag) return; const p = F.legal(at(e), others(drag.i), fixed), i = drag.i; setSpots(s => s.map((q, j) => j === i ? { ...q, ax: Math.round(p.x * off * 10) / 10, z: p.z } : q)); setDrag(null) }
  const reset = () => { setSpots(F.preset(Sim.fieldPositions(g.set.field, off, 0))); setDrag(null); setPick(null) }
  const live = pick != null ? (drag || world(spots[pick])) : null, info = live ? F.describe(live) : null
  return <div className="m3-over"><div className="m3-sheet field">
    <small>Next ball · {d.kind === 'spin' ? 'spin' : 'pace'} · {g.field.mine ? 'your field' : `${g.set.field} field`}</small>
    <h2>Place your field</h2>
    <div className="m3-fmap">
      <svg ref={svg} viewBox="-74 -74 148 148" onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onPointerLeave={drop} aria-label="Ground map: drag a fielder">
        <circle r="70" className="m3-fg" />
        <circle r={F.EDGE} className="m3-frope" />
        <circle r={F.RING} className="m3-fring" />
        <text x={40 * off} y="0" className="m3-fside">LEG</text>
        <text x={-40 * off} y="0" className="m3-fside">OFF</text>
        <rect x="-3" y="-10" width="6" height="20.1" className="m3-fpitch" />
        <circle cx="0" cy="-9" r="1.9" className="m3-fbat" />
        <circle cx="0" cy="9" r="1.9" className="m3-fbat" />
        <circle cx={-fixed[1].x + 1.7} cy={-fixed[1].z + 8.7} r="2.7" className="m3-fix" style={{ fill: '#ff6340' }} />
        <circle cx={-fixed[0].x} cy={-fixed[0].z} r="2.7" className="m3-fix" style={{ fill: 'var(--gold)' }} />
        {live && <line x1="0" y1="-9" x2={-live.x} y2={-live.z} className="m3-fguide" />}
        {spots.map((s, i) => { const p = drag?.i === i ? drag : world(s), on = pick === i; return <g key={i} className={'m3-fgrp' + (on ? ' on' : '')} onPointerDown={grab(i)}>
          <circle cx={toMap(p).x} cy={toMap(p).y} r="4.4" className="m3-fman" />
          <text x={toMap(p).x} y={toMap(p).y + 8.6} className="m3-flab">{SHORT(s.name)}</text>
        </g> })}
      </svg>
    </div>
    <p className="m3-finfo">{info ? <><b>{spots[pick].name}</b><span>{Math.round(info.r)} m out · {info.zone} · {Math.max(0, Math.round(info.inside))} m inside the rope</span></> : <><b>Keeper and bowler stay put</b><span>Drag a fielder anywhere on the ground</span></>}</p>
    <button className="sx sx-btn" onClick={() => onSave(spots)}>Set this field</button>
    <button className="ui-link" onClick={reset}>Back to the {g.set.field} field</button>
    <button className="ui-link" onClick={onClose}>Cancel</button>
  </div></div>
}
const ARC = [[-75, -46, '#ff542e'], [-46, -22, '#ff3b79'], [-22, -7, '#ffd23f'], [-7, 7, '#6ede9d'], [7, 22, '#ffd23f'], [22, 46, '#ff3b79'], [46, 75, '#ff542e']], arc = (a, b, R = 92) => `M${Math.sin(a * .01745) * R},${-Math.cos(a * .01745) * R} A${R} ${R} 0 0 1 ${Math.sin(b * .01745) * R},${-Math.cos(b * .01745) * R}`
/** The bowler's side of the battle: what to bowl, what the batter is waiting for, and one button to hold. */
function Bowling({ ui, g, cards, setType, batter, hist, bowler, air, press, onField, onSide }) {
  const all = Sim.BALLS[ui.kind || g.d.kind], hold = ui.phase === 'hold', e = B.expects(hist, ui.kind), h = B.habitOf(batter.name, batter.r < 45), sp = B.specialOf(bowler.name, ui.kind, g.d.fast), hate = B.hates(batter.name, Object.keys(all), batter.r < 45), bub = useRef(null), num = useRef(null), bar = useRef(null), grn = useRef(null), pad = useRef(null), spot = useRef(null), spots = useRef(null)
  useEffect(() => { let r; const f = () => {
    r = requestAnimationFrame(f); const d = g.d, st = d?.st; if (!st) return
    if (bub.current) { const q = st.root.position.clone(); q.y = 2.05; q.project(g.w.cam); bub.current.style.transform = `translate(${clamp((q.x + 1) / 2 * innerWidth + 14, 8, innerWidth - 150)}px, ${(1 - q.y) / 2 * innerHeight - 52}px)`; const L = innerHeight < 641 && innerWidth > innerHeight; bub.current.classList.toggle('l', L); if (L) bub.current.style.transform = `translate(calc(${(q.x + 1) / 2 * innerWidth - 16}px - 100%), ${(1 - q.y) / 2 * innerHeight - 40}px)` }
    if (spots.current) (g.spots?.[batter.name] || []).forEach((l, i) => { const el = spots.current.children[i], q = st.root.position.clone(); if (!el) return; q.set(l[0], .02, l[1]).project(g.w.cam); el.setAttribute('transform', `translate(${(q.x + 1) / 2 * innerWidth} ${(1 - q.y) / 2 * innerHeight})`) })
    if (spot.current) { const t = g.d.wide ? 'Wide' : g.tw != null ? (ui.kind === 'spin' ? TURN(g.tw) : `Swing ${g.tw > 0 ? 'right' : 'left'}`) : `${LEN(g.aim[1])}, ${SIDE(g.aim[0] * d.off)}`; if (spot.current.textContent !== t) { spot.current.textContent = t; spot.current.classList.toggle('bad', !!g.d.wide) } }
    if (hold && d.mode === 'run') { const F = g.F.v; if (F != null) g.force = g.force == null ? F : g.force + (F - g.force) * .2; const c = clamp((d.T - d.run0) / -d.run0, 0, 1), v = B.fill(c, g.force), [a, b] = B.greenOf(g.force, g.dew, g.wide), z = v >= 1 ? 'over' : v > b ? 'strain' : v >= a ? 'green' : ''
      if (num.current) num.current.textContent = Math.max(0, B.speedAt(c, g.force, g.top || 130)); if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1.08, v) / 1.08})`; if (grn.current) { grn.current.style.left = a / 1.08 * 100 + '%'; grn.current.style.width = (b - a) / 1.08 * 100 + '%' } if (pad.current && pad.current.dataset.z !== z) { pad.current.dataset.z = z; if (z === 'green') buzz(18) } g.w.shake = Math.max(g.w.shake, v * v * .012 * (1 + (g.force || 0))) }
  }; f(); return () => cancelAnimationFrame(r) }, [ui.phase, ui.kind]) // eslint-disable-line react-hooks/exhaustive-deps
  const T = ui.tell && B.TELLS[ui.tell], opt = dir => { const k = B.answerFor(dir, g.d.off), [n, s] = B.ANSWERS[k]; return <span className={`${dir} ${T.best === k ? 'best' : ''} ${g.ans === dir ? 'on' : ''}`}><b>{n}</b>{T.best === k ? 'Best answer' : s}</span> }
  return <>
    {!hold && e && <div ref={bub} className="m3-bub"><span>He's expecting</span><b>{B.SAY[e.feel]}</b></div>}
    {!hold && <svg ref={spots} className="m3-spots" aria-hidden="true">{(g.spots?.[batter.name] || []).map((q, i) => <g key={i}><ellipse rx="8" ry="4" /><text x="11" y="4">{i + 1}</text></g>)}</svg>}
    {g.press >= 100 && <div className="m3-hot" />}
    <Up>{(g.press > 0 || g.free) && <div className={`m3-press ${g.press >= 100 ? 'full' : ''}`}><div><b>{g.free ? 'Free hit' : g.press >= 100 ? 'Desperate' : 'Pressure'}</b><span>{g.free ? 'Only a run-out counts' : g.press >= 100 ? 'Rash shot likely' : 'Dot balls build it'}</span></div><i><u style={{ transform: `scaleX(${g.press / 100})` }} /></i></div>}
    {hold && T && <h3 className="m3-tell">{T.t}</h3>}</Up>
    <div className={`m3-ctl bowl ${hold ? 'hold' : ''}`}>
      {!hold && <><p className="m3-weak">{e?.n > 2 ? <><b>Trap set.</b> {B.WHY[e.feel]}</> : <>{last(batter.name)}: {h.n.toLowerCase()}, hates the <b>{all[hate].label.toLowerCase()}</b></>}</p>
        <div className="m3-pair"><button className="m3-fbtn" onClick={onSide} aria-label="Change the side you bowl from"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M12 5v14M15 5v14" /><path d={(g.d.side > 0) ? 'M4 20V7M1.500 10L4 7l2.500 3' : 'M20 20V7M17.500 10L20 7l2.500 3'} /></svg><span>{g.d.round ? 'Round' : 'Over'} the wicket<small>Switch side</small></span></button><button className="m3-fbtn" onClick={onField}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="5.4" r="1.7" /><circle cx="18" cy="15.6" r="1.7" /><circle cx="6" cy="15.6" r="1.7" /><circle cx="12" cy="19.4" r="1.7" /></svg><span>Field<small>Move fielders</small></span></button></div>
        <div className="m3-balls">{cards.map(k => k === 'special' ? <button key={k} className={`gold ${g.sp ? 'on' : ''}`} aria-pressed={!!g.sp} onClick={() => setType(k)}><b>{sp.n}</b><small>{sp.d}. One use</small></button> : <button key={k} className={!g.sp && k === g.type ? 'on' : ''} aria-pressed={!g.sp && k === g.type} onClick={() => setType(k)}><b>{all[k].label}</b><small>{B.reads(hist, k, ui.kind) || all[k].hint}</small></button>)}</div></>}
      {hold && T ? <div className="m3-ans">{opt('left')}<svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="9" /><path d="M-22 0H-50M-40 -10L-51 0L-40 10M22 0H50M40 -10L51 0L40 10M0 22V50M-10 40L0 51L10 40" /></svg>{opt('right')}{opt('down')}</div> : hold && <Up><p className="m3-weak spot" ref={spot} /></Up>}
      {!hold && <Up><Once k="m3-spot2"><div className="m3-tip">{air ? 'Flick a finger to run in' : `${isPhone ? 'Drag on' : 'Click'} the pitch to choose where it lands`}</div></Once></Up>}
      {hold && <div className="m3-speed" ref={pad}><b><span ref={num}>0</span><small>km/h</small></b><div><em ref={grn} /><i ref={bar} /><s /></div></div>}
      <button className="sx sx-btn m3-go" {...press}>{hold ? (g.latch ? 'Tap to bowl' : T ? 'Slide and let go' : 'Let go in the green') : 'Hold to run in'}<small>{hold ? (T ? '' : ui.kind === 'spin' ? 'Slide to spin it' : 'Slide to swing it') : <span ref={spot} />}</small></button>
    </div></>
}
/** Things to do once the ball is hit. */
function Duel({ u, g, onDive, onEnd, onReply }) {
  const ring = useRef(null), t0 = useRef(0); useEffect(() => { if (u.k !== 'dive') return; let r; const f = () => { r = requestAnimationFrame(f); const D = g.dive, el = ring.current; if (!D || !el) return; const v = g.d.dv; if (!v) return; const q = g.d.bp.clone(); q.set(v.x, 1.1, v.z); q.project(g.w.cam); const k = clamp((D.t - g.d.T) / Math.max(.2, D.t - D.from), -.3, 1); el.style.transform = `translate(${clamp((q.x + 1) / 2 * innerWidth, 50, innerWidth - 50)}px, ${clamp((1 - q.y) / 2 * innerHeight, 190, Math.max(200, innerHeight - 170))}px)`; el.firstChild.style.transform = `translate(-50%, -50%) scale(${1 + Math.max(0, k) * 2.2})`; el.dataset.go = Math.abs(g.d.T - D.t) < .11 ? 1 : 0 }; f(); return () => cancelAnimationFrame(r) }, [u.k]) // eslint-disable-line react-hooks/exhaustive-deps
  if (u.k === 'dive') return <><Up><h3 className="m3-tell lime">{u.done || 'Dive!'}</h3></Up>{!u.done && <div className="m3-ring" ref={ring}><i /><u /></div>}{!u.done && <div className="m3-duel"><button className="lime" onPointerDown={onDive}>Dive<small>Tap as the rings meet</small></button></div>}</>
  if (u.k === 'ends') return <><Up><div className="m3-tell say"><b>They're chancing a {['', 'single', 'second', 'third'][u.n] || 'run'}</b>Pick an end before he lets go</div></Up><div className="m3-duel">{u.ends.map(e => <button key={e.z} className={`${e.z > 0 ? 'pale' : 'lime'} ${g.end === e.z ? 'on' : ''}`} onPointerDown={() => onEnd(e.z)}>{e.z > 0 ? 'Keeper' : 'Bowler'}<small>{Math.round(e.p * 100)}% run-out</small></button>)}</div></>
  if (u.k === 'appeal') return <><Up><div className="m3-tell say"><b>It hit the pad</b>{u.look}</div></Up><div className="m3-duel"><button className="pink" onPointerDown={() => { t0.current = performance.now() }} onPointerUp={() => onReply(clamp((performance.now() - t0.current) / 900, 0, 1))}>Appeal<small>Hold it to shout louder</small></button></div></>
  return <><Up><div className="m3-tell say"><b>{u.t}</b>{u.look}</div></Up><div className="m3-duel"><button className="pale" onClick={() => onReply(null)}>Leave it</button><button className="pink" onClick={() => onReply(1)}>Review<small>{u.n} left</small></button></div></>
}
const SY = { six: ['6', '#ffd23f', '#0e201b'], four: ['4', '#2ec5ff', '#0e201b'], star: ['★', '#6ede9d', '#0e201b'], ball: ['●', '#ff542e', '#fff'] }
function Bonus({ b }) { const all = ['six', 'four', 'star', 'ball', 'six', 'four', 'star', 'ball']; return <div className="m3-sheet bonus"><h2>{b.r} off the over{b.wk ? `, ${b.wk} wicket${b.wk > 1 ? 's' : ''}` : ''}</h2><Chips balls={b.balls} /><div className={`m3-slot ${b.stop === 3 ? 'end' : ''}`}>{b.reels.map((r, i) => <div key={i} className={b.stop > i ? 'stop' : ''}><div>{(b.stop > i ? [r] : all).map((s, k) => <i key={k} style={{ background: SY[s][1], color: SY[s][2] }}>{SY[s][0]}</i>)}</div></div>)}</div><p className="m3-prize">{b.stop === 3 ? `+${b.prize} coins` : 'Over bonus'}</p></div> }
function Card({ inn }) { return <div className="m3-tbl"><div><b>{inn.batTeam}</b><em>{inn.runs}/{inn.wkts}</em></div>{inn.bat.filter(b => b.balls || b.in).sort((a, b) => b.runs - a.runs).slice(0, 3).map(b => <div key={b.id}><span>{b.name}</span><em>{b.runs}{b.out ? '' : '*'} <small>({b.balls})</small></em></div>)}{inn.bowl.filter(b => b.balls).sort((a, b) => b.wkts - a.wkts || a.runs - b.runs).slice(0, 2).map(b => <div key={b.id} className="bw"><span>{b.name}</span><em>{b.wkts}/{b.runs} <small>({oversText(b.balls)})</small></em></div>)}</div> }
function Result({ ui, g, onDone, userName }) { const [n, setN] = useState(0); useEffect(() => { let r, t0; const f = t => { t0 ??= t; const k = Math.min(1, (t - t0) / 1300); setN(Math.round(g.pts * (1 - (1 - k) ** 3))); if (k < 1) r = requestAnimationFrame(f) }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r) }, [g]) ; const so = g.match.superOver
  return <div className={`m3-sheet res ${ui.won ? 'won' : 'lost'}`}><h1>{ui.won ? 'You win' : ui.out.forfeited ? 'You forfeit' : 'You lose'}</h1><p>{so ? `Super Over ${so.u} v ${so.o}` : ui.out.forfeited ? 'You walked off. It goes down as a loss.' : `by ${ui.out.margin}`}</p>{g.match.inn1 && <Card inn={g.match.inn1} />}{g.match.inn2 && <Card inn={g.match.inn2} />}<div className="m3-haul"><i /><b>+{n}</b><small>{ui.wallet} coins in your locker</small></div><button className="sx sx-btn" onClick={onDone}>Continue</button></div> }
function Pause({ g, onClose, onQuit, onSim, onAir, onTeach, onForfeit, oppName }) {
  const [v, setV] = useState(audio.getVolumes()), [q, setQ] = useState(false), [fq, setFq] = useState(false), ch = p => { audio.setVolumes(p); setV({ ...v, ...p }) }
  // A mouse on a laptop: the wheel steps through the menu and the page stays still. Keys and taps are unchanged.
  const box = useRef(null)
  useEffect(() => {
    const el = box.current; if (!el) return
    let last = 0
    const onWheel = e => {
      const items = [...el.querySelectorAll('button, input, [role="button"]')].filter(b => b.offsetParent !== null && !b.disabled)
      if (items.length < 2) return
      e.preventDefault()
      const now = Date.now(); if (now - last < 140) return
      if (Math.abs(e.deltaY) < 4) return
      last = now
      const at = items.indexOf(document.activeElement), next = at < 0 ? (e.deltaY > 0 ? 0 : items.length - 1) : (at + (e.deltaY > 0 ? 1 : -1) + items.length) % items.length
      items[next].focus({ preventScroll: true })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [q, fq])
  // The confirm is its own small sheet, so the two answers are never below the fold on a phone.
  if (fq) return <div className="m3-over"><div className="m3-sheet" ref={box}><h2>Forfeit?</h2><p>The match goes down as a loss{g.match?.oppName || oppName ? ` to ${g.match?.oppName || oppName}` : ''}, and no prize money comes in.</p><button className="sx sx-btn quiet" onClick={onForfeit}>Yes, forfeit</button><button className="ui-link" onClick={() => setFq(false)}>Keep playing</button></div></div>
  return <div className="m3-over"><div className="m3-sheet" ref={box}><h2>Paused</h2>{[['music', 'Music'], ['sfx', 'Crowd and effects']].map(([k, l]) => <label key={k} className="m3-vol"><span>{l}</span><input type="range" min="0" max="1" step=".05" value={v[k]} onChange={e => ch({ [k]: +e.target.value })} /></label>)}
    <label className="m3-vol"><span>Replays</span><input type="checkbox" defaultChecked={g.set.replays} onChange={e => { g.d.noReplay = !e.target.checked; saveLocker({ set: { replays: e.target.checked } }) }} /></label>
    {[['ring', 'Timing ring on the ball'], ['map', 'Field map'], ['shake', 'Camera shake'], ['flash', 'Flashes and confetti'], hasMotion && ['motion', 'Swing the phone to bat and bowl'], !isPhone && ['flick', 'Flick to bat and bowl, no click'], !isPhone && ['reverse', 'Reverse two-finger flick']].filter(Boolean).map(([k, l]) => <label key={k} className="m3-vol"><span>{l}</span><input type="checkbox" defaultChecked={g.set[k] !== false} onChange={e => { g.set[k] = e.target.checked; g.d.noRing = g.set.ring === false; g.w.still = g.set.shake === false; g.j.calm = g.set.flash === false || matchMedia('(prefers-reduced-motion: reduce)').matches; saveLocker({ set: { [k]: e.target.checked } }) }} /></label>)}
    {hasMotion && <label className="m3-vol"><span>Swing sensitivity</span><input type="range" min=".5" max="2" step=".1" defaultValue={g.set.sense ?? 1} onChange={e => { g.set.sense = +e.target.value; saveLocker({ set: { sense: g.set.sense } }) }} /></label>}
    {canAir && <label className="m3-vol"><span>Flick in the air (camera)</span><input type="checkbox" defaultChecked={!!g.set.air} onChange={e => onAir(e.target.checked)} /></label>}
    {(canAir || !isPhone || hasMotion) && <button className="ui-link" onClick={onTeach}>Teach it your flick</button>}
    <button className="sx sx-btn" onClick={onClose}>Resume</button>{g.inn && !g.story && <button className="sx sx-btn quiet" onClick={onSim}>Sim to the last over</button>}{g.story?.save ? <><button className="sx sx-btn quiet" onClick={onQuit}>Career home</button><button className="sx sx-btn quiet" onClick={g.story.home}>Main menu</button><p>Saved after every ball. You can carry on from here.</p></> : g.story ? <button className="ui-link" onClick={() => setFq(true)}>Forfeit the match</button> : q ? <><p>Leave now and this match won't count.</p><button className="sx sx-btn quiet" onClick={onQuit}>Yes, leave</button></> : <button className="ui-link" onClick={() => setQ(true)}>Leave match</button>}</div></div>
}
