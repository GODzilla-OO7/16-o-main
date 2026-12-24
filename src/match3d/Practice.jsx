// Practise your flicks and see exactly what the game sees. It can also save your movements as numbers, to tune the controls to real hands.
import { useEffect, useRef, useState } from 'react'
import './match.css'
import { Flick, isPhone, hasMotion, tiltSpin, spinOf } from './flick.js'
import { Swipe } from './swipe.js'
import { Air, canAir } from './air.js'
import { correct, learn, power } from './stroke.js'
import { locker, saveLocker } from './locker.js'
const WAY = ['up', 'up and right', 'right', 'down and right', 'down', 'down and left', 'left', 'up and left'], way = a => WAY[Math.round(((a + 360) % 360) / 45) % 8], wrap = a => ((a + 540) % 360 + 360) % 360 - 180
const HOW = { touch: 'Swipe anywhere in the box, any direction.', motion: 'Hold the phone firmly. Turn your wrist left or right, or tip the top away or towards you, in one quick move.', air: 'Hold your hand up about an arm from the camera and flick a finger.', flick: 'Flick on the trackpad or mouse. No click needed.' }
const ASK = { touch: 'Swipe', motion: 'Swing', air: 'Flick', flick: 'Flick' }
/** Twelve flicks, three each way, shuffled so nobody falls into a rhythm. */
const deck = () => { const d = [0, 90, 180, -90, 0, 90, 180, -90, 0, 90, 180, -90]; for (let i = 11; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]] } return d }
export function Practice({ onClose, onSave }) {
  const [src, setSrc] = useState(isPhone ? 'touch' : 'flick'), [air, setAir] = useState('off'), [got, setGot] = useState(null), [run, setRun] = useState(null), [msg, setMsg] = useState(''), [mot, setMot] = useState('waiting')
  const box = useRef(null), vid = useRef(null), trail = useRef(null), dot = useRef(null), stat = useRef(null), ball = useRef(null), spin = useRef(null), S = useRef({ rec: [] }), srcR = useRef(src), runR = useRef(null); srcR.current = src; runR.current = run
  const s = S.current, set = locker().set
  const read = useRef(null); read.current = (raw, r, t0, from) => {
    if (from !== srcR.current) return; const C = set.cal?.[from] || {}, ang = correct(raw, C), p = power(r / (C.v || 1)), q = runR.current, lean = from === 'motion' ? s.F.lean(t0 - 40) : 0; const g = { ang, p, id: performance.now(), sp: spinOf(ang, tiltSpin(lean, 0), from === 'flick' ? 14 : 32) }
    if (q && q.n < 12) { const want = q.deck[q.n], ok = Math.abs(wrap(ang - want)) <= 40; g.ok = ok; s.rec.push({ ev: 'read', t: Math.round(performance.now()), want, raw: Math.round(raw), ang: Math.round(ang), r: +r.toFixed(2), took: Math.round(performance.now() - t0) }); const nx = { ...q, n: q.n + 1, hits: q.hits + (ok ? 1 : 0), marks: [...q.marks, [want, raw, r]] }; runR.current = nx; if (nx.n === 12) s.end = performance.now(); setRun(nx) } setGot(g)
  }
  const note = (k, t, v, x) => { if (runR.current && (runR.current.n < 12 || t - s.end < 900) && s.rec.length < 24000) s.rec.push([k, Math.round(t), ...(v || [null]).map(n => typeof n === 'number' ? +n.toFixed(3) : null), ...(x || [])]) }
  useEffect(() => {
    const F = s.F = new Flick({ armed: () => srcR.current === 'motion' || srcR.current === 'flick', opt: () => ({ ...set, motion: srcR.current === 'motion', flick: srcR.current === 'flick' }), onFlick: (...a) => read.current(...a) }); F.log = (t, v) => srcR.current === 'motion' && note('m', t, v)
    const W = s.W = new Swipe({ onSwipe: (a, r, t) => read.current(a, r, t, 'touch'), onTap: () => setGot({ tap: true, id: performance.now() }) }); let raf
    const f = () => { raf = requestAnimationFrame(f); const A = s.A; if (F.motion !== s.mot) setMot(s.mot = F.motion)
      if (ball.current) { const l = F.lean(), v = tiltSpin(l, 0); ball.current.style.transform = `rotate(${Math.max(-60, Math.min(60, l))}deg)`; const w = Math.abs(v) < .1 ? 'No spin' : `${Math.abs(v) > .66 ? 'Lots of' : Math.abs(v) > .35 ? 'Some' : 'A little'} spin, ${v > 0 ? 'right' : 'left'}`; if (spin.current.textContent !== w) spin.current.textContent = w }
      if (stat.current) { let w = ''; if (srcR.current === 'air' && A?.state === 'on') { const on = A.sees(); w = A.trouble() || `Hand seen, ${Math.round(A.fps) || '…'} pictures a second`; box.current.classList.toggle('lost', !on); if (dot.current) { dot.current.style.opacity = on && A.tip ? 1 : 0; if (A.tip) { dot.current.style.left = A.tip[0] * 100 + '%'; dot.current.style.top = A.tip[1] * 100 + '%' } } } else box.current.classList.remove('lost'); if (stat.current.textContent !== w) stat.current.textContent = w } }
    f(); return () => { cancelAnimationFrame(raf); F.dispose(); W.cancel(); s.A?.dispose(); s.A = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const camera = async () => { s.A?.dispose(); const A = s.A = new Air({ onState: setAir, watch: () => srcR.current === 'air' && !document.hidden, onFlick: (a, r, t) => read.current(a, r, t, 'air') }); A.log = (t, v, x) => note('a', t, v, x); await A.start(); if (A.video && vid.current && s.A === A) { vid.current.replaceChildren(A.video); A.video.play().catch(() => {}) } }
  const choose = k => { setSrc(k); srcR.current = k; setGot(null); setRun(null); setMsg(''); if (k === 'air') { if (!s.A || air !== 'on') camera() } else { s.A?.dispose(); s.A = null; setAir('off') } if (k === 'motion') { s.F.opt = () => ({ ...set, motion: true, flick: false }); s.F.ask() } }
  const start = () => { s.rec = []; s.end = 0; setGot(null); setMsg(''); setRun({ deck: deck(), n: 0, hits: 0, marks: [] }) }
  const P = e => { const b = box.current.getBoundingClientRect(); return [performance.now(), e.clientX, e.clientY, ((e.clientX - b.left) / b.width * 100).toFixed(1), ((e.clientY - b.top) / b.height * 100).toFixed(1)] }
  const down = e => { if (src !== 'touch') return; const p = P(e); e.currentTarget.setPointerCapture(e.pointerId); s.tr = `M${p[3]} ${p[4]}`; trail.current.setAttribute('d', s.tr); note('d', p[0], [p[1], p[2]]); s.W.down(p[0], p[1], p[2]) }
  const move = e => { if (src !== 'touch' || !s.W.on && !e.buttons) return; const p = P(e); s.tr += `L${p[3]} ${p[4]}`; trail.current.setAttribute('d', s.tr); note('v', p[0], [p[1], p[2]]); s.W.move(p[0], p[1], p[2]) }
  const up = e => { if (src !== 'touch') return; const p = P(e); note('u', p[0], [p[1], p[2]]); s.W.up(p[0], p[1], p[2]) }
  const miss = () => { const q = runR.current; s.rec.push({ ev: 'missed', t: Math.round(performance.now()), want: q.deck[q.n] }); setGot(null); setRun({ ...q, n: q.n + 1 }) }
  const over = run?.n === 12, C = over && run.marks.length >= 8 ? learn([0, 90, 180, -90].map(w => run.marks.filter(m => m[0] === w && Math.abs(wrap(m[1] - w)) < 75).map(m => m[1]))) : null
  const tune = () => { const v = run.marks.map(m => m[2]).sort((a, b) => a - b), cal = { ...C, v: +v[Math.floor(v.length / 2)].toFixed(2) }; set.cal = { ...set.cal, [src]: cal }; saveLocker({ set: { cal: set.cal } }); setMsg('Done. Matches now use this.') }
  /** Hand the numbers over as a file. Nothing leaves the device until the player picks where it goes. */
  const save = async () => {
    const body = JSON.stringify({ v: 1, control: src, read: run.hits, of: 12, cal: set.cal?.[src] || null, device: navigator.userAgent, screen: [innerWidth, innerHeight], rec: s.rec }), file = new File([body], `16-0-${src}-flicks.txt`, { type: 'text/plain' })
    if (onSave) return setMsg(await onSave(file.name, body))
    try { if (isPhone && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return setMsg('Shared.') } } catch (e) { if (e?.name === 'AbortError') return } const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); setMsg('Saved to your downloads.')
  }
  const modes = [isPhone && ['touch', 'Finger'], hasMotion && ['motion', 'Swing the phone'], !isPhone && ['flick', 'Trackpad'], canAir && ['air', 'Camera']].filter(Boolean), want = run && !over ? run.deck[run.n] : null, wait = src === 'air' && air !== 'on', blocked = src === 'motion' && mot !== 'ok'
  return <div className="m3-prac"><header><button className="ui-link" onClick={onClose}>Back</button><h1 className="ui-display">Practice</h1></header>
    <nav>{modes.map(([k, l]) => <button key={k} className={src === k ? 'on' : ''} aria-pressed={src === k} onClick={() => choose(k)}>{l}</button>)}</nav>
    <div className={`box ${src}`} ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><div className="vid" ref={vid} /><svg className="tr" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path ref={trail} /></svg><i ref={dot} />
      {want != null && <svg className="want" viewBox="-60 -60 120 120" aria-hidden="true"><path transform={`rotate(${want})`} d="M0 34V-34M-20 -14L0 -36L20 -14" /></svg>}
      {got && !got.tap && <svg key={got.id} className={`got ${got.ok === false ? 'bad' : ''}`} viewBox="-60 -60 120 120" aria-hidden="true"><path transform={`rotate(${got.ang}) scale(${got.p})`} d="M0 40V-40M-16 -24L0 -42L16 -24" /></svg>}
      <b ref={stat} className="stat" /></div>
    <h2 role="status">{want != null ? `${ASK[src]} ${way(want)}` : over ? `Read ${run.hits} of 12 the right way` : got ? got.tap ? 'That was a tap' : `Read as ${way(got.ang)}, ${got.p > 1.045 ? 'hard' : got.p < .86 ? 'soft' : 'normal'}` : HOW[src]}</h2>
    {want != null && <p>{got ? `Last one: read as ${way(got.ang ?? 0)}. ` : ''}{run.n + 1} of 12</p>}
    {src === 'motion' && !blocked && <div className="lean"><div ref={ball}><i /></div><span ref={spin} /></div>}
    {src === 'motion' && blocked && <p>{mot === 'denied' ? 'Motion is blocked. Close this page fully, open it again and choose Allow.' : 'If your phone asks to share motion, choose Allow.'}</p>}
    {wait && <p>{{ loading: 'Starting the camera. The first time takes a few seconds.', denied: 'The camera is blocked. Allow it for this site, then try again.', none: 'No camera found.', failed: 'Hand tracking could not start on this browser.' }[air] || 'Choose Camera to start.'}</p>}
    {over ? <><button className="sx sx-btn" onClick={save}>Save my recording</button><p>Only movement numbers and the type of device. No video, and nothing is sent until you share the file.</p>{C && <button className="sx sx-btn quiet" onClick={tune}>Tune the game to my hand</button>}<button className="ui-link" onClick={start}>Go again</button></>
      : want != null ? <button className="sx sx-btn quiet" onClick={miss}>It missed that one</button> : <button className="sx sx-btn" disabled={wait || blocked} onClick={start}>Test 12 {src === 'touch' ? 'swipes' : 'flicks'}</button>}
    {msg && <p role="status">{msg}</p>}</div>
}
export default Practice
