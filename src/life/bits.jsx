import { audio } from '../match3d/audio.js'
export const tap = (n = 'ui_tap') => { audio.unlock(); audio.play(n) }
export const Btn = ({ children, quiet, onClick, disabled, snd = 'ui_confirm', cls = '' }) => <button className={`sx sx-btn ${quiet ? 'quiet' : ''} ${cls}`} disabled={disabled} onClick={() => { tap(snd); onClick() }}>{children}</button>
export const Link = ({ children, onClick, cls = '' }) => <button className={`ui-link ${cls}`} onClick={() => { tap(); onClick() }}>{children}</button>
export const Sheet = ({ title, children, onClose }) => <div className="lf-sheet" role="dialog" aria-label={title}><div><header><h2>{title}</h2><Link onClick={onClose}>Close</Link></header>{children}</div></div>
/** Every page has one way back, always in the same place. */
export const Page = ({ title, back, children, cls = '', label = 'Home' }) => <main className={`lf-page ${cls}`}>{back && <header><button className="lf-back" onClick={() => { tap(); back() }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4 7 12l8 8" /></svg>{label}</button></header>}{title && <h1>{title}</h1>}{children}</main>
