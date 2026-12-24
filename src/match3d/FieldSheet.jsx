// Set your field: pick a ready-made one, or drag any fielder. Seen the way the bowler sees it, with the batter at the top.
import { useRef, useState } from 'react'
import { PRESETS, userField, toGround, moveMan, legal, isOut } from './fields.js'
import { buzz } from './juice.js'
const last = n => (n || '').split(' ').pop()
export function FieldSheet({ set, off, batter, onChange, onClose }) {
  const [f, setF] = useState(() => userField(set).map(m => [...m])), [on, setOn] = useState(null), [msg, setMsg] = useState(''), svg = useRef(null), was = useRef(null), L = legal(f)
  const at = e => { const r = svg.current.getBoundingClientRect(), k = 144 / r.width; return [(e.clientX - r.left) * k - 72, (e.clientY - r.top) * k - 72] }
  const grab = e => { const [x, y] = at(e); let b = null; f.forEach((m, i) => { const [gx, gz] = toGround(m[1], m[2], off), d = Math.hypot(-gx - x, -gz - y); if (d < 17 && d < (b?.d ?? 99)) b = { i, d } }); if (!b) return setOn(null); was.current = f; setMsg(''); setOn(b.i); svg.current.setPointerCapture(e.pointerId); buzz(10) }
  const drag = e => { if (!was.current || on == null) return; const [x, y] = at(e); setF(q => moveMan(q, on, -x, -y, off)) }
  const drop = () => { if (!was.current) return; const old = was.current; was.current = null; if (f === old) return; if (!L.ok) { setMsg(L.why); setF(old); buzz(60); return } setMsg(''); onChange({ field: 'own', own: f }) }
  const pick = p => { setF(p.f.map(m => [...m])); setOn(null); setMsg(''); onChange({ field: p.id }) }
  return <div className="m3-sheet low fieldset" role="dialog" aria-label="Set your field"><h2>Your field</h2><p className="who">{last(batter)} bats {off > 0 ? 'right' : 'left'}-handed. Drag a fielder to move him.</p>
    <svg ref={svg} viewBox="-72 -72 144 144" onPointerDown={grab} onPointerMove={drag} onPointerUp={drop} onPointerCancel={drop}>
      <circle r="66" className="g" /><circle r="29" className="r" /><rect x="-3" y="-10" width="6" height="20" className="p" />
      <text x={off > 0 ? 44 : -44} y="-2">{'Off side'}</text><text x={off > 0 ? -44 : 44} y="-2">{'Leg side'}</text>
      <circle cx="0" cy="-19" r="4" className="k" /><circle cx="0" cy="12" r="4" className="k" /><circle cx="0" cy="-9" r="4" className="b" />
      {f.map((m, i) => { const [x, z] = toGround(m[1], m[2], off); return <g key={i} transform={`translate(${-x} ${-z})`} className={`${on === i ? 'on' : ''} ${isOut(m[2]) ? 'out' : ''}`}><circle r="5.500" />{on === i && <text y={-z < -52 ? 15 : -9} textAnchor={-x > 40 ? 'end' : -x < -40 ? 'start' : 'middle'}>{m[0]}</text>}</g> })}</svg>
    <p className={`rule ${msg || !L.ok ? 'bad' : ''}`} role="status">{msg || L.why || `${L.out} of 5 on the boundary`}</p>
    <div className="m3-presets">{PRESETS.map(p => <button key={p.id} aria-pressed={set.field === p.id} className={set.field === p.id ? 'on' : ''} onClick={() => pick(p)}><b>{p.name}</b><small>{p.note}</small></button>)}{set.own && <button aria-pressed={set.field === 'own'} className={set.field === 'own' ? 'on' : ''} onClick={() => pick({ id: 'own', f: set.own })}><b>My field</b><small>The one you set</small></button>}</div>
    <button className="sx sx-btn" onClick={onClose}>Done</button></div>
}
