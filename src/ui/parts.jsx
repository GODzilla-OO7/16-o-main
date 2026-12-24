// Shared parts for every screen outside the match. Styles: ground.css.
import { useEffect, useRef } from 'react'
import './ground.css'
import Icon from './icons.jsx'

export const Ball = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#C4242F" /><path d="M7.5 2.200c4.200 6 4.200 13.600 0 19.600M16.500 2.200c-4.200 6-4.200 13.600 0 19.600" fill="none" stroke="#fff" strokeWidth="1.600" strokeDasharray="1.800 1.500" /></svg>
)
/** kind: go (the one next step), plain (white, on grass), quiet (inside a card). */
export function Btn({ kind = 'go', big, icon, children, ...rest }) {
  return <button type="button" className={`g-btn ${kind}${big ? ' big' : ''}`} {...rest}>{icon && <Icon name={icon} />}<span>{children}</span></button>
}
export const Card = ({ rows, className = '', children }) => <section className={`g-card ${rows ? 'g-rows' : ''} ${className}`}>{children}</section>
/** A tappable line: what it is, what you get, and an optional fact at the end. */
export function Row({ icon, title, sub, end, onClick, ...rest }) {
  const T = onClick ? 'button' : 'div'
  return <T className="g-row" onClick={onClick} {...rest}><i className="ic"><Icon name={icon} /></i><span className="tx"><b>{title}</b>{sub && <span>{sub}</span>}</span><span className="end">{end}{onClick && !rest.role && <Icon name="next" />}</span></T>
}
/** A score on hanging plates, for example "5-0". */
export function Plates({ value, size, hang, label }) {
  return <div className={`g-plates ${hang ? 'hang' : ''}`} role="img" aria-label={label || value} style={size ? { '--pl': size } : undefined}>{[...value].map((c, i) => <i key={i} className={c === '-' ? 'dash' : ''} style={{ '--i': i }}>{c === '-' ? '–' : c}</i>)}</div>
}
export function Sheet({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const back = document.activeElement, key = e => { if (e.key === 'Escape') onClose() }
    ref.current?.focus(); window.addEventListener('keydown', key)
    return () => { window.removeEventListener('keydown', key); back?.focus?.() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="g g-veil" style={{ minHeight: 0 }} onClick={onClose}><div className="g-sheet" ref={ref} tabIndex={-1} style={{ outline: 0 }} role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}><h2 className="g-h1" style={{ marginBottom: 14 }}>{title}</h2>{children}</div></div>
}
export const Wait = () => <div className="g-wait" role="status" aria-label="Loading"><Ball /></div>
