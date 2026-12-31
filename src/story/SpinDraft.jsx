// Eleven quick spins. Chance picks the squad, you pick the player, or gamble on the hidden card.
import { useEffect, useMemo, useRef, useState } from 'react'
import './story.css'
import { WHEEL_ENTRIES } from '../data/players.js'
import { battingOrder } from '../season/engine.js'
import { teamStyle } from '../ui/teams.js'
import { audio } from '../match3d/audio.js'
import { Juice, buzz } from '../match3d/juice.js'
const SLOTS = [['Opener', ['opener']], ['Opener', ['opener']], ['Top order', ['top-order', 'opener']], ['Middle order', ['middle-order', 'top-order']], ['Wicket-keeper', ['wicket-keeper']], ['All-rounder', ['all-rounder']], ['All-rounder', ['all-rounder']], ['Fast bowler', ['pace-bowler']], ['Fast bowler', ['pace-bowler']], ['Spinner', ['spin-bowler']], ['Last bowler', ['pace-bowler', 'spin-bowler']]]
const any = a => a[Math.floor(Math.random() * a.length)], slim = p => ({ id: p.id, name: p.name, role: p.role, nationality: p.nationality, batting: p.batting, bowling: p.bowling, primeBatting: p.primeBatting, primeBowling: p.primeBowling, overall: p.overall })
const ALL = [...new Map(WHEEL_ENTRIES.flatMap(e => e.players).sort((a, b) => a.overall - b.overall).map(p => [p.name, p])).values()]
function deal(i, xi) {
  const roles = SLOTS[i][1], has = new Set(xi.map(p => p.name)), ok = p => roles.includes(p.role) && !has.has(p.name); let e, c
  for (let k = 0; k < 60; k++) { e = any(WHEEL_ENTRIES); c = e.players.filter(ok); if (c.length >= 2) break } if (!c?.length) { c = ALL.filter(ok); e = { teamName: 'All Stars', season: '' } }
  const two = [...c].sort(() => Math.random() - .5).slice(0, 2), used = new Set([...has, ...two.map(p => p.name)]), top = Math.random() < .5, g = ALL.filter(p => ok(p) && !used.has(p.name)).sort((a, b) => b.overall - a.overall)
  return { e, two, wild: any(top ? g.slice(0, 14) : g.slice(Math.floor(g.length * .45))) || two[0], hot: top }
}
const Pl = ({ p }) => <><em className={p.overall >= 90 ? 'gold' : ''}>{p.overall}</em><b>{p.name}</b><span>Bat {p.batting} · Bowl {p.bowling}</span></>
export default function SpinDraft({ title, last, onDone, onBack }) {
  const [xi, setXi] = useState([]), [st, setSt] = useState('ready'), [d, setD] = useState(null), [re, setRe] = useState(3), [open, setOpen] = useState(null), jc = useRef(null), J = useRef(null), live = useRef(true), i = xi.length
  const names = useMemo(() => Array.from({ length: 13 }, () => any(WHEEL_ENTRIES)), [i, st === 'spin']) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { live.current = true; audio.load('menu')?.catch?.(() => {}); audio.load('match')?.catch?.(() => {}); const j = J.current = new Juice(jc.current); let r, t0 = 0; const f = t => { r = requestAnimationFrame(f); j.frame(Math.min(.05, (t - t0) / 1000)); t0 = t }; r = requestAnimationFrame(f); return () => { live.current = false; cancelAnimationFrame(r) } }, [])
  const spin = list => { audio.unlock(); setOpen(null); setD(deal(list.length, list)); setSt('spin'); for (let k = 0; k < 6; k++) setTimeout(() => live.current && audio.play('slot_tick', { rate: 1 + k * .07 }), k * 130); setTimeout(() => { if (!live.current) return; setSt('pick'); audio.play('ui_confirm'); buzz(25) }, 950) }
  const take = (p, wild) => { if (st !== 'pick') return; const star = p.overall >= 90; setSt('took'); setOpen(wild ? 'wild' : p.name); audio.play(star ? 'slot_win' : wild && p.overall < 80 ? 'crowd_groan' : 'combo_' + Math.min(6, 1 + Math.floor(i / 2))); buzz(star ? [40, 30, 80] : 20); if (star) { J.current.rays('#ffd23f', 1); J.current.confetti(90) } else J.current.confetti(16)
    const n = [...xi, slim(p)]; setTimeout(() => { if (!live.current) return; setXi(n); if (n.length === 11) { setSt('done'); audio.play('sting_fifty'); J.current.rain(140); J.current.rays('#6ede9d', 1.8) } else spin(n) }, wild ? 1250 : 520) }
  const luck = () => { audio.unlock(); let l = [...xi]; while (l.length < 11) { const q = deal(l.length, l); l = [...l, slim(any([...q.two, q.wild]))] } setXi(l); setSt('done'); audio.play('slot_win'); J.current.confetti(150); J.current.rays('#ffd23f', 1.4) }
  const t = d && teamStyle(d.e.teamName), avg = xi.length ? Math.round(xi.reduce((s, p) => s + p.overall, 0) / xi.length) : 0
  return <div className="st sd"><canvas ref={jc} className="m3-juice" style={{ position: 'fixed' }} /><header><button className="ui-link" onClick={onBack}>Back</button><h1>{title}</h1><b className="ui-num">{avg || ''}</b></header>
    <div className="sd-pips">{SLOTS.map((_, k) => <i key={k} className={k < i ? 'on' : k === i ? 'now' : ''} />)}</div>
    {st === 'done' ? <section className="sd-done"><h2>Your XI</h2><ol>{battingOrder(xi).map(p => <li key={p.id + p.name}><span>{p.name}</span><b className={p.overall >= 90 ? 'gold' : ''}>{p.overall}</b></li>)}</ol><button className="sx sx-btn" onClick={() => onDone(battingOrder(xi))}>Play with this team</button><button className="ui-link" onClick={() => { setXi([]); setRe(3); setSt('ready'); setD(null) }}>Spin a new team</button></section>
      : <section className="sd-main"><p className="sd-need">{i + 1} of 11</p><h2>{SLOTS[i][0]}</h2>
        <div className={`sd-reel ${st}`} style={{ '--t': t?.c1 || '#2f5f50', '--t2': t?.c2 || '#ff3b79' }}>{st === 'spin' ? <div className="sd-strip">{[...names.slice(0, 12), d.e].map((e, k) => <b key={k}><span>{e.teamName}<small>{e.season}</small></span></b>)}</div> : <b>{d ? <>{d.e.teamName}<small>{d.e.season}</small></> : 'Which squad will you land on?'}</b>}</div>
        {st === 'ready' && <><button className="sx sx-btn" onClick={() => spin(xi)}>Spin</button><p className="sd-help">Each spin lands on a real squad. Pick one of two players, or gamble on the hidden card: it could be a legend or a dud.</p><div className="sd-links"><button className="ui-link" onClick={luck}>Pick all 11 by luck</button>{last?.length === 11 && <button className="ui-link" onClick={() => onDone(last)}>Use my last team</button>}</div></>}
        {(st === 'pick' || st === 'took') && <div className="sd-cards">{d.two.map((p, k) => <button key={p.name} style={{ animationDelay: k * .07 + 's' }} className={open ? (open === p.name ? 'yes' : 'no') : ''} onClick={() => take(p)}><Pl p={p} /></button>)}<button style={{ animationDelay: '.14s' }} className={`wild ${open === 'wild' ? 'yes flip' : open ? 'no' : ''}`} onClick={() => take(d.wild, true)}>{open === 'wild' ? <Pl p={d.wild} /> : <><em>?</em><b>Gamble</b><span>Legend or dud</span></>}</button></div>}
        {st === 'pick' && <button className="ui-link" disabled={!re} onClick={() => { setRe(re - 1); spin(xi) }}>{re ? `Spin again (${re} left)` : 'No respins left'}</button>}</section>}
  </div>
}
