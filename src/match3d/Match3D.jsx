// The playable 3D match: flow, controls and HUD. Rendering lives in world/cast/director, rules in season/engine.
import { useEffect, useRef, useState, useCallback } from 'react'
import './match.css'
import '../story/story.css'
import { mission } from '../story/data.js'
import { World, STADIUMS } from './world.js'
import { loadCast, clearCast } from './cast.js'
import { lookFor } from './looks.js'
import { Director } from './director.js'
import * as Sim from './sim.js'
import { audio } from './audio.js'
import { Juice, buzz } from './juice.js'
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
  const cv = useRef(null), jc = useRef(null), G = useRef(null), coinEl = useRef(null)
  const [ui, setUi] = useState({ phase: 'load', pct: 'Building the stadium' }), [, tick] = useState(0), [pop, setPop] = useState(null), [menu, setMenu] = useState(false), [say, setSay] = useState(null), [loft, setLoft] = useState(!!story && story.kind !== 'survive'), loftR = useRef(!!story && story.kind !== 'survive')
  const patch = useCallback(p => setUi(u => ({ ...u, ...p })), []), redraw = useCallback(() => tick(x => x + 1), [])
  useEffect(() => { loftR.current = loft }, [loft])

  useEffect(() => {
    let live = true, raf = 0; const L = locker(), set = L.set, diff = DIFF[set.difficulty] || DIFF.normal
    const mobile = matchMedia('(pointer: coarse)').matches, quality = set.quality === 'auto' ? (mobile && (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'high') : set.quality
    const kit = story?.kit || userKit(), okit = oppKit(oppName, kit), total = story ? 20 : oversProp || set.overs
    const g = G.current = { live: true, L, set, diff, kit, okit, total, meter: 0, fever: 0, streak: 0, pts: 0, coins: 0, played: 0, playedRuns: 0, tok: 0, speed: 1, story, perk: id => !!story?.perks?.includes(id) }
    if (g.perk('crowd')) g.meter = 50
    let w, d, j
    ;(async () => {
      try {
        w = g.w = new World(cv.current, { quality }); w.size(innerWidth, innerHeight); j = g.j = new Juice(jc.current)
        await Promise.all([loadCast(), audio.load('match').catch(() => 0)]); if (!live) return
        await w.load({ ...(story ? { stadium: ['royal', 'coast', 'crown'][story.no % 3], time: story.boss ? 'night' : ['day', 'sunset', 'night'][story.no % 3] } : { stadium: set.stadium, time: set.time }), pitch: set.pitch, mow: set.mow, crowd: set.crowd, colours: [kit.c1, kit.c2, okit.c1] }); if (!live) return
        d = g.d = new Director(w, { audio, flightScale: diff.flight * (story ? .92 : 1) * (g.perk('calm') ? .85 : 1), helmet: set.helmet }); d.trailCol = trailCol(); d.noReplay = !set.replays
        d.teams({ bat: { kit, players: userXI }, bowl: { kit: okit, players: oppXI }, userBats: true, field: 'balanced' }); d.setup({ striker: userXI[0].name, nonStriker: userXI[1].name, bowler: [...oppXI].sort((a, b) => b.bowling - a.bowling)[0].name }); d.cam = 'orbit'; d.cut = true
        audio.startMatch(); audio.setIntensity(.25); audio.setCrowd(.35); let t0 = performance.now(), slow = 0, n = 0
        const loop = t => { if (!live) return; raf = requestAnimationFrame(loop); const raw = (t - t0) / 1000; t0 = t; const dt = Math.min(.05, raw); if (g.paused) return; d.update(dt * g.speed); w.u.hype.value += ((g.hype ?? .15) - w.u.hype.value) * Math.min(1, dt * 2.5); if (g.hype > .15) g.hype -= dt * .22; w.render(dt); j.frame(dt)
          if (++n > 20) { slow += (raw - slow) * .06; if (n % 45 === 0) { if (slow > .030 && w.dpr <= 1.25 && w.comp && !w.plain) { w.plain = true; slow = .02 } else if (slow > .029 && w.dpr > .8) { w.dpr = Math.max(.8, w.dpr * .84); w.r.setPixelRatio(w.dpr); w.size(innerWidth, innerHeight) } else if (slow > .045 && w.r.shadowMap.enabled && w.dpr <= .8) { w.sun.castShadow = false } } } }
        raf = requestAnimationFrame(loop); if (import.meta.env.DEV) { window.__m3 = g; window.__end = storyEnd; window.__turn = turnEnd } patch({ phase: 'toss' })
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
  function hot(add) { const g = G.current; if (g.fever > 0) return; g.meter = clamp(g.meter + add, 0, 100); if (g.meter >= 100) { g.fever = 6; g.meter = 100; g.d.fever = true; audio.setFever(true); audio.play('slot_win'); g.j.rays('#ff8a1f', 1.4); word('ON FIRE', 'Next 6 balls: bigger window, more power', 'fire', 1500); buzz([40, 40, 90]) } }
  function cooled() { const g = G.current; if (g.fever > 0 && --g.fever === 0) { g.meter = 0; g.d.fever = false; audio.setFever(false) } }
  const mult = () => { const g = G.current; return Math.min(8, 1 + Math.floor(g.streak / 2)) * (g.fever > 0 ? 2 : 1) }

  function celebrate(res, hit, mine) {
    const g = G.current, { w, j } = g, o = res.outcome, good = o.wicket ? !mine : mine, m = mult(), p = g.d.bp, set_ = (a, b, c, f) => w.led(a, b, c, f)
    const tc = (mine ? g.kit : g.okit)
    if (o.wicket) {
      set_(['WICKET', 'OUT'], '#ff2e55', '#fff', true); audio.play('sting_wicket'); audio.play(good ? 'crowd_roar' : 'crowd_groan'); audio.duck(.5, 1.6); g.hype = good ? 1 : .3; audio.setCrowd(good ? 1 : .4); buzz(good ? [60, 50, 120] : 200)
      const nm = { bowled: 'BOWLED', caught: 'CAUGHT', lbw: 'LBW', runout: 'RUN OUT', stumped: 'STUMPED' }[o.wicket]; if (good) { j.flash('#fff', .6); j.rays('#b8f23c', 1.3); j.ring('#b8f23c'); j.confetti(120); word(nm, 'Got him!', 'win', 1900); award(60 * m); g.streak += 2; hot(38); w.firework(-50, -70); setTimeout(() => g.live && w.firework(52, -64), 350) } else { j.flash('#ff2e55', .5); word(nm, o.wicket === 'runout' ? 'Short of the crease' : res.drop ? '' : hit && !hit.miss ? hit.label : 'Beaten', 'bad', 1900); g.streak = 0; if (g.fever <= 0) g.meter = Math.max(0, g.meter - 45) }
    } else if (o.runs === 6) {
      set_(['SIX', 'MAXIMUM'], good ? '#ffd23f' : '#ff2e55', good ? '#0a0f2c' : '#fff', true); audio.play('sting_six'); audio.play(good ? 'crowd_roar' : 'crowd_cheer'); audio.duck(.6, 2); g.hype = good ? 1 : .55; audio.setCrowd(good ? 1 : .6); w.u.wave.value = .01
      if (good) { g.streak += 2; buzz([50, 30, 50, 30, 160]); j.flash('#fff', .85); j.rays('#ffd23f', 1.7); j.streaks('#fff'); j.ring('#ffd23f'); setTimeout(() => j.ring('#ff2e55'), 130); j.confetti(170, undefined, undefined, 1.25); setTimeout(() => j.rain(130), 260); word('SIX', `${res.dist} metres${m > 1 ? ` · x${m}` : ''}`, 'six', 2100); award(60 * m); hot(34); for (let i = 0; i < 5; i++) setTimeout(() => { if (g.live) { w.firework((Math.random() - .5) * 120 + p.x * .5, p.z > 0 ? 70 : -72); audio.play('firework', { vol: .6 }) } }, 200 + i * 240); w.emit(0, 130, [p.x * .9, 9, p.z * .9], { spread: 14, up: 9, vel: 8, size: .5, life: 3 }) } else word('SIX', 'Into the stands', 'bad', 1500)
    } else if (o.runs === 4 && o.boundary) {
      set_(['FOUR', 'BOUNDARY'], good ? '#2ec5ff' : '#ff2e55', '#fff', true); audio.play('sting_four'); audio.play('rope'); audio.play('crowd_cheer'); audio.duck(.4, 1.2); g.hype = good ? .85 : .4; audio.setCrowd(good ? .85 : .5)
      if (good) { g.streak++; buzz([40, 30, 80]); j.flash('#2ec5ff', .45); j.rays('#2ec5ff', 1.1); j.ring('#2ec5ff'); j.confetti(95); word('FOUR', m > 1 ? `x${m} multiplier` : 'Races away', 'four', 1600); award(40 * m); hot(24); w.emit(0, 80, [p.x * .98, 1, p.z * .98], { spread: 8, up: 8, vel: 5, size: .4, life: 2.4 }) } else word('FOUR', '', 'bad', 1200)
    } else if (o.extra) { word('WIDE', '+1', mine ? 'four small' : 'bad small', 900) } else {
      if (mine) { if (o.runs) { award(8 * o.runs * m); audio.play('coin') } else { if (!hit || hit.miss) { g.streak = 0; if (res.near) { audio.play('crowd_ooh'); word('SO CLOSE', 'Just past the stumps', 'small', 900) } } hot(-6) } } else if (!o.runs) { g.streak++; award(12 * m); hot(9); word('DOT', m > 1 ? `x${m}` : '', 'win small', 800); audio.play('combo_' + clamp(g.streak, 1, 6)) } else g.streak = Math.max(0, g.streak - 1)
      g.hype = Math.max(g.hype || 0, .3)
    }
    setTimeout(() => { if (g.live) { board(); audio.setCrowd(.38 + g.tension * .3) } }, 2300)
  }
  function board() { const g = G.current, inn = g.inn; if (!inn) return; const s = teamStyle(inn.batTeam), need = inn.target ? inn.target - inn.runs : 0; g.w.led(inn.target ? [`${need} TO WIN`, '16-0', `${inn.maxBalls - inn.balls} BALLS`] : ['16-0', inn.batTeam.toUpperCase(), 'GO UNBEATEN'], '#0a0f2c', '#fff'); g.w.screen({ title: inn.batTeam.toUpperCase(), big: `${inn.runs}/${inn.wkts}`, sub: inn.target ? `NEED ${need} OFF ${inn.maxBalls - inn.balls}` : `OVER ${oversText(inn.balls)}`, c1: inn.batTeam === userName ? g.kit.c1 : g.okit.c1, c2: inn.batTeam === userName ? g.kit.c2 : s.c2 }) }
  function mood() { const g = G.current, i = g.inn; let t = .2 + .3 * i.balls / i.maxBalls; if (i.target) { const nd = i.target - i.runs, b = i.maxBalls - i.balls, rr = nd / Math.max(1, b) * 6; t = clamp(.35 + (1 - b / i.maxBalls) * .45 + (rr > 6 && rr < 20 ? .22 : 0), 0, 1) } g.tension = t; audio.setIntensity(t) }

  // ── Match flow ───────────────────────────────────────────────────────────
  const XI = who => who === 'user' ? userXI : oppXI, nm = who => who === 'user' ? userName : oppName
  function innings(bat, target) { const b = bat === 'user' ? 'opp' : 'user'; return newInnings({ batTeam: nm(bat), bowlTeam: nm(b), batXI: XI(bat), bowlXI: XI(b), target, maxBalls: G.current.total * 6, ratingType, mods }) }
  async function begin(userBatsFirst) {
    const g = G.current; g.userFirst = userBatsFirst; g.win = windows(g.total, g.set.play); g.no = 1; g.match = { userName, oppName, userBatsFirst, superOver: null, ratingType, moment: '3d', uStr: teamStrength(userXI, ratingType, mods), oStr: teamStrength(oppXI, ratingType) }
    g.inn = g.match.inn1 = innings(userBatsFirst ? 'user' : 'opp', null); startInnings()
  }
  function startInnings() { const g = G.current; g.mine = g.inn.batTeam === userName; mood(); board(); run() }
  /** Simulate up to the next over the player plays, then hand over. */
  async function run() {
    const g = G.current, inn = g.inn, tok = ++g.tok; let over = Math.floor(inn.balls / 6); const next = g.super ? over : g.win.find(o => o >= over) ?? 99
    if (!inn.done && next > over) {
      g.d.setup({ ...names(), cut: false }); g.d.cam = 'orbit'; g.skip = false; patch({ phase: 'sim', feed: [], to: next })
      const lastWin = g.win[g.win.length - 1]; let steer = null
      if (inn.target && next === lastWin) { const edge = (g.match.uStr - g.match.oStr) * .35 + (g.playedRuns - g.played * 1.75) * .3; steer = { at: next * 6, need: Math.round(clamp((g.mine ? 11 - edge : 11 + edge) * (g.total <= 5 ? .9 : 1) + (Math.random() - .5) * 6, 5, 22)) } }
      while (!inn.done && Math.floor(inn.balls / 6) < next) { const o = Math.floor(inn.balls / 6); simInnings(inn, { stopAt: (o + 1) * 6, steer }); const v = inn.overs[inn.overs.length - 1]; if (v) patch({ feed: [...(g.feed = [...(g.feed || []).filter(f => f.inn === inn), { inn, n: o + 1, balls: [...v.balls], score: `${inn.runs}/${inn.wkts}` }])] }); if (!g.skip) { audio.play('ui_tap', { vol: .25 }); await wait(g.total > 20 ? 170 : 300) } if (!g.live || tok !== g.tok) return }
      await wait(g.skip ? 150 : 600); if (!g.live || tok !== g.tok) return
    }
    if (inn.done) return endInnings(); mood(); board()
    if (!g.mine && !g.super && inn.curBowler == null) return patch({ phase: 'pick', opts: bowlers() }); overCard()
  }
  const names = () => { const i = G.current.inn; return { striker: i.bat[i.striker].name, nonStriker: i.bat[i.nonStriker].name, bowler: (i.bowl[i.curBowler ?? 0] || i.bowl[0]).name } }
  function bowlers() { const i = G.current.inn, per = Math.max(1, Math.ceil(i.maxBalls / 30)); return i.bowl.map((b, k) => ({ ...b, k })).filter(b => b.name === story?.hero ? b.k !== i.lastBowler : b.overs < per && b.k !== i.lastBowler && b.r >= 25).sort((a, b) => (b.name === story?.hero) - (a.name === story?.hero) || b.r - a.r).slice(0, 5) }
  function pickBowler(k) { G.current.bk = k; audio.play('ui_confirm'); startOverIfNeeded(G.current.inn, k); overCard() }
  async function overCard() { const g = G.current; startOverIfNeeded(g.inn); g.overRuns0 = g.inn.runs; g.overW0 = g.inn.wkts; stageBall(true); patch({ phase: 'over' }); audio.play('whistle', { vol: .5 }); await wait(1500); if (g.live && !g.out) ready() }
  function stageBall(cut) { const g = G.current; g.d.teams({ bat: { kit: g.mine ? g.kit : g.okit, players: XI(g.mine ? 'user' : 'opp') }, bowl: { kit: g.mine ? g.okit : g.kit, players: XI(g.mine ? 'opp' : 'user') }, userBats: g.mine, field: g.mine ? (g.inn.balls / g.inn.maxBalls > .75 ? 'defend' : 'balanced') : g.set.field }); g.d.setup({ ...names(), cut }) }
  function ready() {
    const g = G.current, { d, inn } = g; g.acted = false; const kind = d.kind; if (story && !g.inTurn && inn.maxBalls - inn.balls === 1) chat('last'); g.d.aimAt = null; g.d.on = { release() { }, contact: h => { if (g.mine) { const pf = h.perfect; if (pf) { audio.play('combo_' + clamp(g.streak + 1, 1, 6)); hot(10); g.streak++ } word(h.label, Sim.SHOTS[h.shot], 'tim ' + (pf ? 'perfect' : h.q > .6 ? 'ok' : 'off'), 850) } }, noShot: () => { if (g.acted) return; g.acted = true; d.play(null, Sim.resolve(d.d, null, { field: d.home, offSide: d.off })) }, escape: () => word('MISSED', 'The throw goes wide', 'win small', 1000), ranOne: n => word(String(n), n > 1 ? 'runs' : 'run', 'four small', 550), drop: () => word('DROPPED', g.mine ? 'Lucky!' : '', g.mine ? 'win' : 'bad', 1100), result, done: after, replay: on => patch({ rep: on }) }
    if (g.mine) { patch({ phase: 'bat', kind }); g.auto = setTimeout(() => { if (g.live && !g.paused) sendDown(); else if (g.live) g.pend = sendDown }, g.L.seenBat < 3 ? 1500 : 750) }
    else { g.type = g.type && Sim.BALLS[kind][g.type] ? g.type : 'good'; g.aim = [.06 * d.off, 0]; aim(0, 0); patch({ phase: 'aim', kind, type: g.type }) }
  }
  function sendDown() { const g = G.current, { d, inn } = g, b = inn.bowl[inn.curBowler]; d.win = Sim.timingWindow(inn.bat[inn.striker].r, g.diff.ease * (g.perk('cool') ? 1.25 : 1) * (story ? 1.15 - story.no * .022 : 1)) * (g.fever > 0 ? 1.35 : 1); d.bowlBall(Sim.aiBall({ kind: d.kind, skill: clamp(b.r + g.diff.ai + (story ? -14 + story.no * 1.3 : 0), 30, 99), death: ((inn.b0 || 0) + inn.balls) / ((inn.b0 || 0) + inn.maxBalls) > .78, offSide: d.off, pitch: g.set.pitch, fast: d.fast, arm: d.arm })); if (story?.first && (g.lessons = (g.lessons || 0) + 1) <= 2) { const f = () => { if (!g.live || g.acted) return; if (d.mode === 'run' && d.T >= d.tIdeal - .012) { g.frozen = true; g.speed = 0; return patch({ freeze: true }) } requestAnimationFrame(f) }; f() } }
  /** Bat. ang: degrees, 0 = straight up the screen, + = right. */
  function swing(ang, block) { const g = G.current, d = g?.d; if (!d || g.acted || !g.mine || d.mode !== 'run' || d.T < -.12) return; g.acted = true; const taught = g.frozen; if (taught) { g.frozen = false; g.speed = 1; patch({ freeze: false }) } const inn = g.inn, hit = Sim.strike(d.d, { aim: ang * d.off, loft: loftR.current && !block, block, err: taught ? 0 : d.T - d.tIdeal, heli: g.perk('heli') }, { skill: inn.bat[inn.striker].r, power: g.perk('power') ? 1.07 : 1, ease: g.diff.ease * (g.perk('cool') ? 1.25 : 1) * (story ? 1.15 - story.no * .022 : 1), offSide: d.off, fever: g.fever > 0 }); if (hit.miss) word(hit.fit < .5 ? 'WRONG SHOT' : hit.label, hit.fit < .5 ? 'Try another direction' : 'Missed', 'tim off', 850); const res = Sim.resolve(d.d, hit, { field: d.home, offSide: d.off, manual: true }); d.play(hit, res); if (res.live) { patch({ run: true }); const f = () => { if (!g.live || !d.live || d.live.dead) return patch({ run: false }); redraw(); setTimeout(f, 110) }; f() } }
  function aim(dx, dy) { const g = G.current, d = g.d; g.aim = [clamp(g.aim[0] + dx, -.75, .75), clamp(g.aim[1] + dy, -1.8, 1.8)]; const b = Sim.BALLS[d.kind][g.type] || Sim.BALLS[d.kind].good; d.aimAt = [g.aim[0], clamp(b.len + g.aim[1], -4, 9.3)] }
  function lockBowl() {
    const g = G.current, { d, inn } = g; if (ui.phase === 'aim') { audio.play('ui_tap'); g.mt = performance.now(); return patch({ phase: 'meter' }) } if (ui.phase !== 'meter') return
    const v = meterAt(g.mt), acc = clamp(1 - Math.abs(v - .5) * 2.1, .12, 1), bw = inn.bowl[inn.curBowler], bt = inn.bat[inn.striker]; if (!bw || !bt) return; audio.play(acc > .88 ? 'ui_confirm' : 'ui_tap'); if (acc > .88) { word('PERFECT', 'Right on the spot', 'tim perfect', 800); hot(8) } g.acc = acc
    const rep = (g.hist ||= []).slice(-3).filter(x => x === g.type).length; g.hist.push(g.type); const bl = Sim.makeDelivery({ kind: d.kind, type: g.type, kmh: Sim.kmhOf(d.kind, bw.r, d.fast), line: g.aim[0], lenShift: g.aim[1], accuracy: clamp(.42 + acc * .5 + bw.r * .0009, 0, .99), pitch: g.set.pitch, offSide: d.off, arm: d.arm })
    patch({ phase: 'watch' }); d.bowlBall(bl); const nd = inn.target ? inn.target - inn.runs : 0, rr = nd / Math.max(1, inn.maxBalls - inn.balls) * 6, aggr = inn.target ? clamp(rr / 8.5, .55, 1.6) : inn.balls / inn.maxBalls > .75 ? 1.4 : inn.balls / inn.maxBalls < .3 ? 1.1 : .9
    const weak = weakOf(bt) === g.type; const s = Sim.aiShot(bl, { skill: clamp(bt.r + g.diff.ai + (story ? -10 + story.no * .9 : 0), 20, 99), aggression: aggr, offSide: d.off, good: clamp(acc * .75 + (bw.r - 60) / 130, 0, 1), tail: bt.r < 45, surprise: (rep === 0 ? .4 : rep >= 2 ? -.35 : 0) + (weak && acc > .55 ? .95 : 0) + (g.perk('riddle') ? .35 : 0) })
    const go = h => { if (g.acted) return; g.acted = true; d.play(h, Sim.resolve(bl, h, { field: d.home, offSide: d.off, catching: g.perk('hands') ? 130 : 78, cautious: aggr > 1.2 ? .3 : .6 })) }; if (!s) return; const hit = Sim.strike(bl, s, { skill: bt.r, power: 1.075, offSide: d.off }); d.at(clamp(d.tIdeal + s.err, .02, d.tc - .02), () => go(hit))
  }
  /** Every batter has one ball he struggles with. It changes with the bowler's style. */
  const weakOf = b => { const k = Object.keys(Sim.BALLS[G.current.d.kind]).filter(x => x !== 'good'); let h = 7; for (const c of b.name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return k[h % k.length] }
  const meterAt = t0 => { const t = ((performance.now() - t0) / (G.current.perk('steady') ? 1250 : story && story.no < 4 ? 1050 : 780)) % 2; return t < 1 ? t : 2 - t }

  /** A line from someone who is there. */
  function chat(ev, chance = 1, delay = 0) { const g = G.current; if (!story?.banter || Math.random() > chance) return; setTimeout(() => { if (!g.live || g.d.mode === 'cere') return; const inn = g.inn, foe = g.mine ? inn.bowl[inn.curBowler]?.name : inn.bat[inn.striker]?.name, l = story.banter(ev, foe || oppName); if (!l) return; const id = Math.random(); setSay({ id, ...l }); setTimeout(() => setSay(s => s?.id === id ? null : s), 2900) }, delay) }
  function result(res, hit) {
    const g = G.current, inn = g.inn, o = res.outcome, before = { s: inn.striker, w: inn.wkts, r: inn.runs }; let r; const eo = o.extra ? { extra: 'wd', runs: 0 } : { runs: o.runs || 0, boundary: !!o.boundary, ...(o.wicket ? { wicket: o.wicket } : {}) }
    const real = g.mine; if (o.wicket && real && g.perk('life') && !g.lifeUsed) { g.lifeUsed = true; delete eo.wicket; res.saved = true; audio.play('slot_win'); word('NOT OUT', 'Friendly umpire', 'win', 1700) } else celebrate(res, hit, real); g.lastB = !!o.boundary; if (hit) cooled(); r = applyBall(inn, eo); g.lastOver = inn.overs[inn.overs.length - 1]; g.ev = r?.events || []; g.overDone = r?.overDone; g.wk = o.wicket ? { out: inn.bat.find(b => b.out && !b.seen) } : null; if (g.wk?.out) g.wk.out.seen = true
    if (!o.extra) chat(o.wicket ? (real ? 'lost' : 'got') : o.runs === 6 ? (real ? 'six' : 'hurt') : o.runs === 4 ? (real ? 'four' : 'hurt') : real && !o.runs ? 'dot' : '', o.wicket ? .85 : o.runs >= 4 ? .7 : .3, o.wicket ? 2000 : 1100)
    if (real && o.runs === 6 && g.perk('gold') && !g.goldUsed) { g.goldUsed = true; inn.runs += 6; if (inn.target && inn.runs >= inn.target) inn.done = true; setTimeout(() => g.live && word('GOLDEN SIX', 'Counts as 12', 'six', 1600), 1000) }
    if (!g.super && real) { g.played++; g.playedRuns += inn.runs - before.r } mood(); redraw()
  }
  async function after() {
    const g = G.current, inn = g.inn; if (!g.live) return; patch({ rep: false })
    const e = g.ev?.find(x => ['50', '100', 'hattrick', 'sixsixes'].includes(x.type)); g.ev = []
    if (e) { const up = (e.type === 'hattrick') !== g.mine; const T = { 50: 'FIFTY', 100: 'CENTURY', hattrick: 'HAT-TRICK', sixsixes: 'SIX SIXES' }[e.type]; word(T, e.name, up ? 'six' : 'bad', 2400); if (up) { audio.play('sting_fifty'); audio.play('crowd_roar'); g.j.rain(170); g.j.rays('#ffd23f', 2); award(200); g.hype = 1 } if (e.type !== 'hattrick' && g.mine) { stageBall(true); g.d.mode = 'play'; g.d.T = 0; g.d.tR0 = 99; g.d.res = { outcome: {}, end: {} }; g.d.hail(); g.d.on.done = () => { }; await wait(2300) } else await wait(1500); if (!g.live) return }
    if (inn.done || (story && !g.inTurn && story.kind === 'hunt' && inn.wkts - g.w0 >= story.need) || (story && !g.inTurn && story.kind === 'survive' && inn.wkts > g.w0)) return endInnings()
    if (g.overDone && story) { g.overDone = false; inn.lastBowler = null; startOverIfNeeded(inn, g.mine ? null : g.bk) }
    if (g.overDone) { g.overDone = false; return overEnd() }
    if (g.wk) { g.wk = null; stageBall(true); patch({ phase: 'newbat' }); await wait(1500); if (!g.live) return } else stageBall(true); ready()
  }
  async function overEnd() { const g = G.current, inn = g.inn, r = inn.runs - g.overRuns0, wk = inn.wkts - g.overW0, score = g.mine ? r - wk * 5 : 12 - r + wk * 8; audio.play('sting_over'); const tier = score >= 14 ? 3 : score >= 8 ? 2 : score >= 3 ? 1 : 0, sy = ['ball', 'four', 'star', 'six'], pick = () => sy[Math.floor(Math.random() * 4)]; let reels; if (tier >= 2 || (tier === 1 && Math.random() < .35)) { const s = tier === 3 ? 'six' : tier === 2 ? 'star' : 'four'; reels = [s, s, s] } else { reels = [pick(), pick(), pick()]; if (reels[0] === reels[1] && reels[1] === reels[2]) reels[2] = sy[(sy.indexOf(reels[2]) + 1) % 4] }
    const prize = [20, 50, 120, 300][tier] * (reels[0] === reels[1] && reels[1] === reels[2] ? 2 : 1); g.d.setup({ ...names(), cut: false }); g.d.cam = 'orbit'; patch({ phase: 'bonus', bonus: { r, wk, balls: g.lastOver?.balls || [], reels, prize, stop: 0, by: g.lastOver?.bowler } }); const tok = ++g.tok
    for (let i = 1; i <= 3; i++) { await wait(i === 3 && reels[0] === reels[1] ? 950 : 520); if (!g.live || tok !== g.tok) return; audio.play('slot_tick', { rate: 1 + i * .12 }); buzz(20); patch({ bonus: { r, wk, balls: g.lastOver?.balls || [], reels, prize, stop: i, by: g.lastOver?.bowler } }) }
    if (prize > 60) { audio.play('slot_win'); g.j.rays('#ffd23f', 1.2); g.j.confetti(110) } award(prize, innerWidth / 2, innerHeight * .5); await wait(1500); if (g.live && tok === g.tok) run() }
  function storyEnd() {
    const g = G.current, i = g.inn, k = story.kind, lost = i.wkts - g.w0, conceded = i.runs - g.r0; let won, why, s2, s3
    if (k === 'chase') { won = i.runs >= i.target; why = `You needed ${i.target - i.runs} more.`; s2 = lost === 0; s3 = g.lastB }
    if (k === 'defend') { won = i.runs < i.target; why = 'They got there. Bowl the ball the batter hates.'; s2 = lost > 0; s3 = i.target - 1 - i.runs >= 4 }
    if (k === 'hunt') { won = lost >= story.need; why = `You were ${story.need - lost} wicket${story.need - lost > 1 ? 's' : ''} short.`; s2 = i.maxBalls - i.balls >= 2; s3 = conceded < 10 }
    if (k === 'survive') { won = lost === 0; why = 'A wicket fell. Try the ground shot: it is safer.'; s2 = conceded >= 6; s3 = conceded >= 12 }
    setPop(null); const stars = won ? 1 + (s2 ? 1 : 0) + (s3 ? 1 : 0) : 0; g.d.cam = 'orbit'; audio.setFever(false); audio.play(won ? 'sting_win' : 'sting_lose'); g.hype = won ? 1 : .2; g.w.led([won ? 'WINNERS' : 'BEATEN', '16-0'], won ? '#b8f23c' : '#7a0f2c', won ? '#0a0f2c' : '#fff', won)
    if (won) { audio.play('crowd_roar'); if (!story.final) g.j.rays('#ffd23f', 2.4); g.j.confetti(200); g.j.rain(220); for (let q = 0; q < 8; q++) setTimeout(() => g.live && g.w.firework((Math.random() - .5) * 150, Math.random() < .5 ? -75 : 75), q * 280) }
    g.pts += won ? 80 * stars : 20; g.coins = g.pts; const L = saveLocker({ coins: locker().coins + g.pts, best: Math.max(locker().best, g.pts), seenBat: locker().seenBat + 1, seenBowl: locker().seenBowl + 1 }); g.out = { won, stars, why }; const sheet = { phase: 'sres', won, stars, why, wallet: L.coins, ticks: [won, won && s2, won && s3] }
    if (!story.final) return patch(sheet)
    g.sheet = sheet; patch({ phase: 'cere', won }); g.d.ceremony(won, story.hero || userXI[0].name, { kit: g.kit, players: userXI }, { kit: g.okit, players: oppXI }); if (won) for (let q = 0; q < 7; q++) setTimeout(() => { if (g.live && g.d.mode === 'cere') { g.j.rain(90); g.w.firework((Math.random() - .5) * 90, -72); audio.play('firework', { vol: .5 }) } }, 900 + q * 900); else g.w.led(['BEATEN'], '#12162f', '#5d6aa8', false); g.cereT = setTimeout(() => g.live && endCere(), won ? 9000 : 7500)
  }
  const endCere = () => { const g = G.current; clearTimeout(g.cereT); if (g.sheet) { const s = g.sheet; g.sheet = null; patch(s) } }
  /** Drop the player straight into the deciding moment. */
  function storyBegin() {
    const g = G.current, T = story.turn
    if (T && !g.turned) { // a middle over first: its result shifts the finish
      const i = g.inn = innings(T.k === 'bat' ? 'user' : 'opp', null), w = Math.min(6, Math.floor(T.over / 4)); g.mine = T.k === 'bat'; g.inTurn = true; g.match = {}; g.no = 2; g.win = [19]
      i.maxBalls = 6; i.b0 = (T.over - 1) * 6; i.runs = Math.round((T.over - 1) * 7.6); g.r0 = i.runs; crease(i, w); g.w0 = w; mood(); board(); if (!g.mine) return patch({ phase: 'pick', opts: bowlers() }); return overCard()
    }
    const bat = story.kind === 'chase' || story.kind === 'survive', t = 140 + Math.floor(Math.random() * 50), i = g.inn = innings(bat ? 'user' : 'opp', ['hunt', 'survive'].includes(story.kind) ? null : t); g.mine = bat; g.match = {}; g.userFirst = bat; g.win = [19]; g.no = 2
    g.inTurn = false; i.balls = 0; i.maxBalls = story.balls + (g.shift && !i.target ? g.shift : 0); i.b0 = 120 - i.maxBalls; const need = Math.max(3, story.need + (i.target ? (bat ? -1 : 1) * (g.shift || 0) : 0)); i.runs = i.target ? t - need : t; g.r0 = i.runs; crease(i, story.down); g.w0 = i.wkts
    i.bowl.forEach(b => { b.overs = 0 }); mood(); board(); if (!bat) return patch({ phase: 'pick', opts: bowlers() }); overCard()
  }
  function crease(i, w) {
    i.wkts = w; for (let q = 0; q < w; q++) { i.bat[q].out = 'out'; i.bat[q].seen = true } if (w > 4) { const top = [...i.bat.keys()].slice(w).sort((a, b) => i.bat[b].r - i.bat[a].r); i.bat = [...i.bat.slice(0, w), ...top.map(q => i.bat[q])] }
    if (story?.hero) { // you are on strike, with your story partner at the other end
      const lead = [story.hero, story.partner].map(n => n && i.bat.find(b => b.name === n)).filter(Boolean), rest = i.bat.filter(b => !lead.includes(b))
      if (lead[0]?.name === story.hero) { i.bat = [...rest.slice(0, w), ...lead, ...rest.slice(w)]; i.bat.forEach((b, q) => { b.out = q < w ? 'out' : null; b.seen = q < w }) }
    }
    i.striker = w; i.nonStriker = w + 1; i.nextIn = w + 2; i.wktLimit = 10; for (const q of [w, w + 1]) { const b = i.bat[q]; b.runs = 6 + Math.floor(Math.random() * 28); b.balls = Math.round(b.runs * .7); b.in = true }
  }
  function turnEnd() {
    const g = G.current, i = g.inn, T = story.turn, r = i.runs - g.r0, w = i.wkts - g.w0, d = T.k === 'bat' ? r - T.par - w * 2 : T.par - r + w * 3, s = g.shift = ['hunt'].includes(story.kind) ? (d >= 0 ? 1 : -1) : clamp(Math.round(d / 2), -3, 5); g.turned = true; setPop(null); g.d.cam = 'orbit'; audio.play(s >= 0 ? 'sting_four' : 'ui_tap'); if (s > 0) { g.j.confetti(110); award(20 * s) }
    patch({ phase: 'turn', tr: { r, w, s, unit: story.kind === 'hunt' ? 'ball' : 'run' } })
  }
  function endInnings() {
    if (story && G.current.inTurn) return turnEnd()
    if (story) return storyEnd()
    const g = G.current, m = g.match; g.d.cam = 'orbit'; g.d.fever = false; g.fever = 0; audio.setFever(false); audio.setIntensity(.3)
    if (g.super) { if (!g.super.second) { g.super.second = g.super.mk(g.super.userFirst ? 'opp' : 'user', g.super.first.runs + 1); g.inn = g.super.second; g.mine = g.inn.batTeam === userName; board(); return patch({ phase: 'break', sup: true }) } const u = g.super.userFirst ? g.super.first : g.super.second, o = g.super.userFirst ? g.super.second : g.super.first, bd = i => i.bat.reduce((s, x) => s + x.fours + x.sixes, 0); m.superOver = { decided: true, userWon: u.runs === o.runs ? bd(u) >= bd(o) : u.runs > o.runs, u: `${u.runs}/${u.wkts}`, o: `${o.runs}/${o.wkts}` }; return finish() }
    if (g.no === 1) { g.no = 2; g.feed = []; g.inn = m.inn2 = innings(g.userFirst ? 'opp' : 'user', m.inn1.runs + 1); g.mine = !g.userFirst; board(); return patch({ phase: 'break', sup: false }) }
    if (m.inn1.runs === m.inn2.runs) { g.super = prepareSuperOver(m, userXI, oppXI, mods); g.inn = g.super.first; g.mine = g.super.userFirst; board(); return patch({ phase: 'break', sup: true }) } finish()
  }
  function finish() {
    const g = G.current, o = matchOutcome(g.match), won = !!o.won; g.hype = won ? 1 : .2; audio.play(won ? 'sting_win' : 'sting_lose'); if (won) { audio.play('crowd_roar'); g.j.rays('#ffd23f', 2.4); g.j.confetti(200); g.j.rain(240); for (let i = 0; i < 10; i++) setTimeout(() => g.live && g.w.firework((Math.random() - .5) * 150, Math.random() < .5 ? -75 : 75), i * 300) } g.w.led([won ? 'WINNERS' : 'FULL TIME', '16-0'], won ? '#b8f23c' : '#0a0f2c', won ? '#0a0f2c' : '#fff', won)
    const bonus = won ? 250 : 60; g.pts += bonus; g.coins = g.pts; const L = saveLocker({ coins: locker().coins + g.pts, best: Math.max(locker().best, g.pts), seenBat: locker().seenBat + 4, seenBowl: locker().seenBowl + 4 }); patch({ phase: 'result', out: o, won, wallet: L.coins, bonus })
  }

  // ── Input ────────────────────────────────────────────────────────────────
  const ptr = useRef(null)
  const runNow = back => { const d = G.current.d; if (back ? d.back() : d.run()) { audio.play('ui_swipe'); buzz(15) } redraw() }
  const down = e => { audio.unlock(); const g = G.current; if (!g?.d) return; if (ui.phase === 'sim') { g.skip = true; return } if (g.d.live && !g.d.live.dead) return; if (g.d.skip?.()) return; ptr.current = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now() }
    if (ui.phase === 'meter') { ptr.current = null; return lockBowl() }
    if (ui.phase === 'bat' && g.d.mode === 'run') { ptr.current = null; if (g.d.T < -.12) return; swing(clamp((e.clientX / innerWidth - .5) * 2.1, -1, 1) * 92) } }
  const move = e => { const p = ptr.current; if (!p) return; if (ui.phase === 'aim') { const k = 2.6 / Math.min(innerWidth, 520); aim(-(e.clientX - p.lx) * k, -(e.clientY - p.ly) * k * 2.6); p.lx = e.clientX; p.ly = e.clientY; return } }
  const upp = () => { const p = ptr.current; ptr.current = null; }
  useEffect(() => {
    const K = {}; const f = e => { if (menu || e.repeat) return; const k = e.key.toLowerCase(); K[k] = 1; const g = G.current; if (!g?.d) return
      if (g.d.live && !g.d.live.dead) { if (k === ' ' || k === 'arrowup' || k === 'r') { e.preventDefault(); return runNow(false) } if (k === 'arrowdown' || k === 'c') { e.preventDefault(); return runNow(true) } }
      if (ui.phase === 'bat') { if (k === 'l') return setLoft(v => !v); const dir = { arrowup: 0, w: 0, arrowright: 90, d: 90, arrowleft: -90, a: -90, arrowdown: 160, s: 160 }; if (k === ' ') { e.preventDefault(); if (!g.d.skip()) swing(0) } else if (k in dir) { e.preventDefault(); const up = K.arrowup || K.w, a = dir[k]; swing(up && Math.abs(a) === 90 ? a / 2 : a) } else if (k === 'b') swing(0, true) }
      else if (ui.phase === 'aim' || ui.phase === 'meter') { const s = .08; if (k === ' ' || k === 'enter') { e.preventDefault(); lockBowl() } else if (k === 'arrowleft') aim(s, 0); else if (k === 'arrowright') aim(-s, 0); else if (k === 'arrowup') aim(0, .3); else if (k === 'arrowdown') aim(0, -.3) } else if (ui.phase === 'watch' && k === ' ') g.d.skip() }, u = e => { delete K[e.key.toLowerCase()] }
    addEventListener('keydown', f); addEventListener('keyup', u); return () => { removeEventListener('keydown', f); removeEventListener('keyup', u) }
  }) // latest closure each render
  const toggleMenu = v => { const g = G.current; setMenu(v); g.menuOpen = v; g.paused = v; if (!v && g.pend) { const f = g.pend; g.pend = null; f() } }

  const g = G.current, inn = g?.inn, P = ui.phase, L = locker(), code = n => n === userName ? 'YOU' : teamStyle(n).code
  return (
    <div className={`m3 ${g?.fever > 0 ? 'fever' : ''}`}>
      <canvas ref={cv} className="m3-gl" />
      <div className="m3-vig" />
      <canvas ref={jc} className="m3-juice" />
      <div className="m3-touch" onPointerDown={down} onPointerMove={move} onPointerUp={upp} onPointerCancel={upp} />
      {inn && !['toss', 'result', 'sres', 'load', 'error', 'cere', 'mid'].includes(P) && <Hud g={g} inn={inn} code={code} coinEl={coinEl} onMenu={() => toggleMenu(true)} userName={userName} />}
      {ui.rep && <div className="m3-rep">REPLAY</div>}
      {ui.freeze && <div className="m3-freeze"><b>TAP NOW</b><p>Left, middle or right of the screen. Aim for the green gap on the map.</p></div>}
      {story && inn && ['bat', 'aim', 'meter', 'watch'].includes(P) && (g.d?.mode === 'idle') && <div className="m3-obj">{g.inTurn ? (g.mine ? `Beat ${story.turn.par} this over` : `Keep them under ${story.turn.par}`) : objective(g, inn, story)}</div>}
      {pop && <div key={pop.id} className={`m3-pop ${pop.cls}`} aria-live="polite"><b data-t={pop.t} style={pop.t.length > 5 && !/tim|small/.test(pop.cls) ? { fontSize: `clamp(2.6rem, ${Math.round(158 / pop.t.length)}vw, 11rem)` } : undefined}>{pop.t}</b>{pop.sub && <span>{pop.sub}</span>}</div>}
      {P === 'load' && <Loading oppName={oppName} stage={stage} msg={ui.pct} />}
      {P === 'error' && <div className="m3-sheet"><h2>The 3D match could not start</h2><p>This device or browser may not support WebGL. {ui.err}</p><button className="sx sx-btn" onClick={onQuit}>Go back</button></div>}
      {P === 'toss' && story && <div className="m3-sheet"><small>{stage} · v {oppName}</small><h2>{story.turn ? `${story.turn.k === 'bat' ? 'Bat' : 'Bowl'} over ${story.turn.over} first` : mission(story)}</h2>{story.turn && <p><b>{story.turn.k === 'bat' ? `Beat ${story.turn.par} runs` : `Keep them under ${story.turn.par}`}</b> and the finish gets easier. Then: {mission(story).toLowerCase()}.</p>}<p>{{ chase: 'Look at the map for a gap with no fielders. When the white ring shrinks onto the green one, tap that side of the screen.', survive: 'You are batting. Do not get out. Ground shots are safer than big hits.', defend: 'You are bowling. Pick a ball, then tap to stop the needle in the green.', hunt: 'You are bowling. Pick the ball the batter hates, then stop the needle in the green.' }[story.turn ? (story.turn.k === 'bat' ? 'chase' : 'defend') : story.kind]}</p><button className="sx sx-btn" onClick={() => { audio.unlock(); audio.play('ui_confirm'); storyBegin() }}>{(story.turn ? story.turn.k === 'bat' : story.kind === 'chase' || story.kind === 'survive') ? 'Walk out to bat' : 'Take the ball'}</button><button className="ui-link" onClick={onQuit}>Back</button></div>}
      {P === 'toss' && !story && <Toss userName={userName} oppName={oppName} stage={stage} g={g} onGo={v => { audio.unlock(); audio.play('ui_confirm'); begin(v) }} onQuit={onQuit} />}
      {P === 'sim' && <div className="m3-feed"><p>{g.mine ? 'Your batters play on' : 'Your bowlers carry on'}</p><small>Highlights until {ui.to >= g.total ? 'the end of the innings' : `over ${ui.to + 1}, when you take over again`}</small>{ui.feed.slice(-6).map(f => <div key={f.n}><em>{f.n}</em><Chips balls={f.balls} /><b>{f.score}</b></div>)}<small>Tap to skip</small></div>}
      {P === 'pick' && <div className="m3-sheet low"><h2>Who bowls over {Math.floor(((inn.b0 || 0) + inn.balls) / 6) + 1}?</h2><p>{inn.target ? `${inn.target - inn.runs} needed off ${inn.maxBalls - inn.balls}` : `${inn.runs}/${inn.wkts}`}</p><div className="m3-list">{ui.opts.map((b, i) => <button key={b.k} className="m3-row" onClick={() => pickBowler(b.k)}><i>{lookFor(b.name).number}</i><span><b>{b.name}</b><small>{b.role === 'spin-bowler' ? 'Spin' : lookFor(b.name).bowl === 'fast' ? 'Fast' : ['off', 'leg', 'slow', 'chinaman'].includes(lookFor(b.name).bowl) ? 'Spin' : 'Pace'} · {b.wkts}/{b.runs} ({oversText(b.balls)})</small></span><em>{Math.round(b.r)}</em></button>)}</div></div>}
      {P === 'over' && <div className="m3-card"><small>Over {Math.floor(((inn.b0 || 0) + inn.balls) / 6) + 1} of {inn.b0 != null ? 20 : inn.maxBalls / 6}{g.super ? ' · Super Over' : ''}</small><h2>{inn.target ? `${inn.target - inn.runs} needed off ${inn.maxBalls - inn.balls}` : `${last(inn.bowl[inn.curBowler]?.name)} to bowl`}</h2><p>{last(inn.bat[inn.striker].name)} {inn.bat[inn.striker].runs} ({inn.bat[inn.striker].balls}) v {last(inn.bowl[inn.curBowler]?.name)} {inn.bowl[inn.curBowler]?.wkts}/{inn.bowl[inn.curBowler]?.runs}</p></div>}
      {P === 'newbat' && <div className="m3-card"><small>New batter</small><h2>{inn.bat[inn.striker].balls ? inn.bat[inn.nonStriker].name : inn.bat[inn.striker].name}</h2><p>Rating {Math.round(inn.bat[inn.striker].balls ? inn.bat[inn.nonStriker].r : inn.bat[inn.striker].r)}</p></div>}
      {P === 'bat' && !ui.run && !g.acted && <div className="m3-ctl bat">{!story && L.seenBat < 3 && inn.balls % 6 < 3 && <p className="m3-tip">When the white ring meets the green one, tap left, middle or right to choose where you hit.</p>}<button className={`m3-loft ${loft ? 'on' : ''}`} onClick={() => { audio.play('ui_tap'); setLoft(v => !v) }} aria-pressed={loft}><svg viewBox="0 0 40 24" aria-hidden="true"><path d={loft ? 'M3 21 C12 -4 26 -2 36 16' : 'M3 18 C14 13 24 15 36 17'} /><circle cx="36" cy={loft ? 16 : 17} r="3" /></svg><span>{loft ? 'Big hit' : 'Safe shot'}</span></button></div>}
      {P === 'bat' && !ui.run && !g.acted && <><Zones /><Radar g={g} /></>}
      {ui.run && g.d?.live && <RunPad d={g.d} go={runNow} />}
      {(P === 'aim' || P === 'meter') && <Bowling ui={ui} g={g} weak={weakOf(inn.bat[inn.striker])} batter={inn.bat[inn.striker]} setType={t => { g.type = t; g.aim = [(Sim.BALLS[g.d.kind][t].swing || 0) * -.1 * g.d.off + .05 * g.d.off, 0]; aim(0, 0); audio.play('ui_swipe'); g.mt = performance.now(); patch({ type: t, phase: 'meter' }) }} lock={lockBowl} meterAt={meterAt} tip={L.seenBowl < 3} />}
      {P === 'bonus' && <Bonus b={ui.bonus} />}
      {P === 'break' && <div className="m3-sheet"><h2>{ui.sup ? 'Scores level: Super Over' : g.mine ? `Chase ${inn.target}` : `Defend ${inn.target - 1}`}</h2><p>{ui.sup ? (inn.target ? `${g.mine ? 'You need' : 'Hold them under'} ${inn.target}` : `${g.mine ? 'You bat' : 'You bowl'} first. 6 balls, 2 wickets.`) : `${g.match.inn1.batTeam} made ${g.match.inn1.runs}/${g.match.inn1.wkts}. ${(inn.target / g.total).toFixed(1)} an over to win.`}</p>{!ui.sup && <Card inn={g.match.inn1} />}<button className="sx sx-btn" onClick={() => { audio.play('ui_confirm'); startInnings() }}>{g.mine ? 'Go and bat' : 'Take the field'}</button></div>}
      {P === 'turn' && <div className="m3-sheet"><small>Turning point</small><h2>{g.mine ? `You made ${ui.tr.r}` : `You gave away ${ui.tr.r}`}{ui.tr.w ? `, ${ui.tr.w} wicket${ui.tr.w > 1 ? 's' : ''}` : ''}</h2><p>{ui.tr.s > 0 ? `That swung it. The finish is ${ui.tr.s} ${ui.tr.unit}${ui.tr.s > 1 ? 's' : ''} easier.` : ui.tr.s < 0 ? `They are on top. The finish is ${-ui.tr.s} ${ui.tr.unit}${ui.tr.s < -1 ? 's' : ''} harder.` : 'Dead even. It comes down to the finish.'}</p><button className="sx sx-btn" onClick={() => { audio.play('ui_confirm'); story.mid ? patch({ phase: 'mid' }) : storyBegin() }}>{story.kind === 'chase' || story.kind === 'survive' ? 'Bat the finish' : 'Bowl the finish'}</button></div>}
      {say && !['cere', 'mid', 'sres', 'turn', 'load'].includes(P) && <div className="m3-say" key={say.id}>{say.img && <span style={{ backgroundImage: `url(${say.img})` }} />}<p><b>{say.name}</b>{say.text}</p></div>}
      {P === 'cere' && <div className={`m3-cere ${ui.won ? 'won' : ''}`} onClick={endCere}><h1>{ui.won ? `${story.final} winners` : 'So close'}</h1><p>{userName} · {stage}</p><span>Tap to continue</span></div>}
      {P === 'mid' && story.mid(storyBegin)}
      {P === 'sres' && <div className={`m3-sheet res ${ui.won ? 'won' : 'lost'}`}><h1>{ui.won ? 'You did it' : 'Not today'}</h1>{!ui.won && <p>{ui.why}</p>}<div className="m3-stars">{ui.ticks.map((s, i) => <svg key={i} viewBox="0 0 24 24" className={s ? 'on' : ''}><path d="M12 2.500l2.900 6.200 6.800.8-5 4.700 1.300 6.700L12 17.600 6 20.900l1.300-6.700-5-4.700 6.800-.8z" /></svg>)}</div><div className="m3-haul"><i /><b>+{g.pts}</b></div><button className="sx sx-btn" onClick={() => onDone(g.out)}>Continue</button></div>}
      {P === 'result' && <Result ui={ui} g={g} onDone={() => onDone(g.match)} userName={userName} />}
      {menu && <Pause g={g} onClose={() => toggleMenu(false)} onQuit={onQuit} onSim={() => { toggleMenu(false); const q = g; clearTimeout(q.auto); q.d.mode = 'done'; q.d.on = {}; q.win = [q.win[q.win.length - 1]]; if (Math.floor(q.inn.balls / 6) >= q.win[0]) { simInnings(q.inn); } else simInnings(q.inn, { stopAt: Math.ceil((q.inn.balls + .1) / 6) * 6 }); q.wk = null; q.overDone = false; run() }} />}
    </div>
  )
}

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
      {m > 1 && <div className="m3-mult" key={m}>x{m}</div>}
    </div>
  </header>
}
function Loading({ oppName, stage, msg }) { return <div className="m3-load"><small>{stage}</small><h1><span>Your XI</span><i>v</i><span>{oppName}</span></h1><div className="m3-bar"><div /></div><p>{msg}</p></div> }
function Toss({ userName, oppName, stage, g, onGo, onQuit }) {
  const [st, setSt] = useState('call'), [won, setWon] = useState(false), [opp, setOpp] = useState(false), S = g.set
  const call = () => { audio.unlock(); audio.play('coin'); setSt('flip'); setTimeout(() => { const w = Math.random() < .55; setWon(w); setOpp(Math.random() < .5); setSt('done'); audio.play(w ? 'slot_win' : 'ui_tap') }, 1250) }
  return <div className="m3-sheet"><small>{stage} · {STADIUMS.find(s => s.id === S.stadium)?.name} · {g.total} overs, you play {Math.min(S.play, g.total)} each innings</small><h2>{userName} v {oppName}</h2>
    <div className={`m3-flip ${st}`}><div><b>16</b><b>0</b></div></div>
    {st === 'call' && <div className="m3-two"><button className="sx sx-btn" onClick={call}>Heads</button><button className="sx sx-btn" onClick={call}>Tails</button></div>}
    {st === 'flip' && <p>In the air…</p>}
    {st === 'done' && won && <><p>You won the toss</p><div className="m3-two"><button className="sx sx-btn lime" onClick={() => onGo(true)}>Bat first</button><button className="sx sx-btn" onClick={() => onGo(false)}>Bowl first</button></div></>}
    {st === 'done' && !won && <><p>{oppName} won the toss and chose to {opp ? 'bowl' : 'bat'}</p><button className="sx sx-btn" onClick={() => onGo(opp)}>{opp ? 'Go and bat' : 'Take the field'}</button></>}
    <button className="ui-link" onClick={onQuit}>Leave match</button></div>
}
const objective = (g, i, s) => { const b = i.maxBalls - i.balls, w = i.wkts - g.w0; return s.kind === 'chase' ? `${Math.max(0, i.target - i.runs)} needed off ${b}` : s.kind === 'defend' ? `They need ${i.target - i.runs} off ${b}` : s.kind === 'hunt' ? `${s.need - w} wicket${s.need - w > 1 ? 's' : ''} to get, ${b} balls` : `Survive ${b} more` }
function Zones() { const A = r => <svg viewBox="0 0 48 48" style={{ transform: `rotate(${r}deg)` }}><path d="M24 42V8M10 22L24 8l14 14" /></svg>; return <div className="m3-zones" aria-hidden="true"><span>{A(-68)}Left</span><span>{A(0)}Straight</span><span>{A(68)}Right</span></div> }
/** Where the fielders are, seen from the batting camera. Hit where there are no dots. */
const GAPS = [-88, -66, -44, -22, 0, 22, 44, 66, 88]
/** Widest unguarded direction in front of the batter, in screen degrees. */
function bestGap(home) { const A = home.map(h => Math.atan2(h.x, 9 - h.z) * 180 / Math.PI); return GAPS.reduce((b, a) => { const m = Math.min(...A.map(q => Math.abs(((q - a + 540) % 360) - 180))); return m > b.m ? { a, m } : b }, { a: 0, m: -1 }).a }
/** Run and Back. The colour says how safe it is right now. */
function RunPad({ d, go }) {
  const L = d.live, o = d.runOdds() ?? 0, c = o > .45 ? 'safe' : o > -.1 ? 'risk' : 'no', busy = L.on && !L.back
  return <div className="m3-run"><button className="bk" disabled={!busy} onPointerDown={e => { e.preventDefault(); go(true) }}>Back</button><button className={`go ${c}`} disabled={L.dead || L.back} onPointerDown={e => { e.preventDefault(); go(false) }}><b>{L.back ? 'Turning' : busy ? (L.next ? 'Going again' : 'Run again') : 'Run'}</b><small>{busy && o < 0 ? 'Throw is coming!' : c === 'safe' ? 'Safe' : c === 'risk' ? 'Risky' : 'Stay home'}</small></button></div>
}
function Radar({ g }) {
  const home = g.d.home || [], show = (g.story?.no || 9) <= 3 || g.diff.name === 'Easy', a = bestGap(home) * Math.PI / 180, w = .2, P = t => `${Math.sin(t) * 66},${-Math.cos(t) * 66 + 9 * Math.cos(t) * .2}`
  return <div className="m3-radar"><svg viewBox="-70 -70 140 140" aria-label="Field map"><circle r="68" fill="rgba(20,90,40,.88)" stroke="#fff" strokeWidth="2" />{show && <path d={`M0,9 L${P(a - w)} L${P(a + w)} Z`} fill="#b8f23c" opacity=".85" />}<circle r="29" fill="none" stroke="rgba(255,255,255,.4)" strokeDasharray="4 4" /><rect x="-3" y="-10" width="6" height="20" fill="#d9bf8c" />{home.map((h, i) => <circle key={i} cx={h.x} cy={h.z} r="6.500" fill="#ffd23f" stroke="#0a0f2c" strokeWidth="1.500" />)}<circle cx="0" cy="9" r="5" fill="#2ec5ff" /></svg><span>{show ? 'Hit the green gap' : 'Find the gap'}</span></div>
}
const ARC = [[-75, -46, '#ff2e55'], [-46, -22, '#ff8a1f'], [-22, -7, '#ffd23f'], [-7, 7, '#b8f23c'], [7, 22, '#ffd23f'], [22, 46, '#ff8a1f'], [46, 75, '#ff2e55']], arc = (a, b, R = 92) => `M${Math.sin(a * .01745) * R},${-Math.cos(a * .01745) * R} A${R} ${R} 0 0 1 ${Math.sin(b * .01745) * R},${-Math.cos(b * .01745) * R}`
function Bowling({ ui, g, setType, lock, meterAt, tip, weak, batter }) {
  const n = useRef(null); useEffect(() => { if (ui.phase !== 'meter') return; let r; const f = () => { if (n.current) n.current.setAttribute('transform', `rotate(${meterAt(g.mt) * 150 - 75})`); r = requestAnimationFrame(f) }; f(); return () => cancelAnimationFrame(r) }, [ui.phase]) // eslint-disable-line react-hooks/exhaustive-deps
  const B = Sim.BALLS[ui.kind]
  return <div className="m3-ctl bowl"><p className="m3-weak">{ui.phase === 'aim' ? <>{last(batter.name)} hates the <b>{B[weak].label.toLowerCase()}</b></> : 'Tap anywhere to stop the needle in the green'}</p>
    {ui.phase === 'aim' && <div className="m3-balls">{Object.entries(B).sort((a, b) => (b[0] === weak) - (a[0] === weak)).map(([k, v]) => <button key={k} className={k === weak ? 'on' : ''} onClick={() => setType(k)}><b>{v.label}</b><small>{v.hint}</small></button>)}</div>}
    {ui.phase === 'meter' && <><svg className="m3-dial" viewBox="-110 -112 220 124" aria-hidden="true">{ARC.map(([a, b, col]) => <path key={a} d={arc(a, b)} stroke={col} />)}{[-75, -50, -25, 25, 50, 75].map(t => <path key={t} className="tk" d={`M${Math.sin(t * .01745) * 76},${-Math.cos(t * .01745) * 76} L${Math.sin(t * .01745) * 69},${-Math.cos(t * .01745) * 69}`} />)}<text y="-44">Perfect</text><g ref={n}><path className="nd" d="M-5 0 L-1.600 -102 L1.600 -102 L5 0Z" /></g><circle r="11" /></svg><button className="sx sx-btn" onPointerDown={e => { e.preventDefault(); lock() }}>Bowl</button></>}</div>
}
const SY = { six: ['6', '#ffd23f', '#0a0f2c'], four: ['4', '#2ec5ff', '#0a0f2c'], star: ['★', '#b8f23c', '#0a0f2c'], ball: ['●', '#ff2e55', '#fff'] }
function Bonus({ b }) { const all = ['six', 'four', 'star', 'ball', 'six', 'four', 'star', 'ball']; return <div className="m3-sheet bonus"><h2>{b.r} off the over{b.wk ? `, ${b.wk} wicket${b.wk > 1 ? 's' : ''}` : ''}</h2><Chips balls={b.balls} /><div className={`m3-slot ${b.stop === 3 ? 'end' : ''}`}>{b.reels.map((r, i) => <div key={i} className={b.stop > i ? 'stop' : ''}><div>{(b.stop > i ? [r] : all).map((s, k) => <i key={k} style={{ background: SY[s][1], color: SY[s][2] }}>{SY[s][0]}</i>)}</div></div>)}</div><p className="m3-prize">{b.stop === 3 ? `+${b.prize} coins` : 'Over bonus'}</p></div> }
function Card({ inn }) { return <div className="m3-tbl"><div><b>{inn.batTeam}</b><em>{inn.runs}/{inn.wkts}</em></div>{inn.bat.filter(b => b.balls || b.in).sort((a, b) => b.runs - a.runs).slice(0, 3).map(b => <div key={b.id}><span>{b.name}</span><em>{b.runs}{b.out ? '' : '*'} <small>({b.balls})</small></em></div>)}{inn.bowl.filter(b => b.balls).sort((a, b) => b.wkts - a.wkts || a.runs - b.runs).slice(0, 2).map(b => <div key={b.id} className="bw"><span>{b.name}</span><em>{b.wkts}/{b.runs} <small>({oversText(b.balls)})</small></em></div>)}</div> }
function Result({ ui, g, onDone, userName }) { const [n, setN] = useState(0); useEffect(() => { let r, t0; const f = t => { t0 ??= t; const k = Math.min(1, (t - t0) / 1300); setN(Math.round(g.pts * (1 - (1 - k) ** 3))); if (k < 1) r = requestAnimationFrame(f) }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r) }, [g]) ; const so = g.match.superOver
  return <div className={`m3-sheet res ${ui.won ? 'won' : 'lost'}`}><h1>{ui.won ? 'You win' : 'You lose'}</h1><p>{so ? `Super Over ${so.u} v ${so.o}` : `by ${ui.out.margin}`}</p><Card inn={g.match.inn1} /><Card inn={g.match.inn2} /><div className="m3-haul"><i /><b>+{n}</b><small>{ui.wallet} coins in your locker</small></div><button className="sx sx-btn" onClick={onDone}>Continue</button></div> }
function Pause({ g, onClose, onQuit, onSim }) {
  const [v, setV] = useState(audio.getVolumes()), [q, setQ] = useState(false), ch = p => { audio.setVolumes(p); setV({ ...v, ...p }) }
  return <div className="m3-over"><div className="m3-sheet"><h2>Paused</h2>{[['music', 'Music'], ['sfx', 'Crowd and effects']].map(([k, l]) => <label key={k} className="m3-vol"><span>{l}</span><input type="range" min="0" max="1" step=".05" value={v[k]} onChange={e => ch({ [k]: +e.target.value })} /></label>)}
    <label className="m3-vol"><span>Replays</span><input type="checkbox" defaultChecked={g.set.replays} onChange={e => { g.d.noReplay = !e.target.checked; saveLocker({ set: { replays: e.target.checked } }) }} /></label>
    <button className="sx sx-btn" onClick={onClose}>Resume</button>{g.inn && !g.story && <button className="sx sx-btn quiet" onClick={onSim}>Sim to the last over</button>}{q ? <><p>Leave now and this match won't count.</p><button className="sx sx-btn quiet" onClick={onQuit}>Yes, leave</button></> : <button className="ui-link" onClick={() => setQ(true)}>Leave match</button>}</div></div>
}
