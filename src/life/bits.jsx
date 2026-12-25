import '../swing/swing.css'
import './full.css'
import { audio } from '../match3d/audio.js'
export const tap = (n = 'ui_tap') => { audio.unlock(); audio.play(n) }
/** The one main act on a screen is orange, anything second is blue. */
export const Btn = ({ children, quiet, onClick, disabled, snd = 'ui_confirm', cls = '', go }) => <button type="button" className={`sw-btn ${disabled ? 't-off' : quiet ? 't-blue' : 't-orange'} ${cls}`} disabled={disabled} onClick={() => { tap(snd); onClick() }}>{go && <i className="sw-go" aria-hidden="true" />}<span>{children}</span></button>
export const Link = ({ children, onClick, cls = '' }) => <button className={`ui-link ${cls}`} onClick={() => { tap(); onClick() }}>{children}</button>
export const Sheet = ({ title, children, onClose }) => <div className="lf-sheet" role="dialog" aria-label={title}><div><header><h2>{title}</h2><Link onClick={onClose}>Close</Link></header>{children}</div></div>
/** Every page has one way back, always in the same place. */
export const Page = ({ title, back, children, cls = '', label = 'Home', right }) => <main className={`lf-page ${cls}`}>{back && <header><button className="lf-back sw-slab t-white" aria-label={`Back to ${label.toLowerCase()}`} onClick={() => { tap(); back() }}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M17 3v18L4 12z" fill="currentColor" /></svg></button>{title && <h1>{title}</h1>}{right}</header>}{title && !back && <h1>{title}</h1>}{children}</main>
/** The four doors at the foot of a home page. */
export const Doors = ({ list, go }) => <nav className="lf-doors">{list.map(([v, n, d], i) => <button key={v} type="button" className={`sw-tile t-${['red', 'orange', 'blue', 'green'][i]}`} onClick={() => { tap('ui_swipe'); go(v) }}><img src={`/art/swing/${['helmet', 'bat', 'ball', 'gloves'][i]}.webp`} alt="" /><b>{n}</b><small>{d}</small></button>)}</nav>
