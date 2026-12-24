// Saves for Pro Career. Separate keys, so the story career and its saves are never touched.
const IX = 'pro_index', K = id => 'pro_save_' + id, LV = 'pro_live'
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
export const index = () => get(IX, [])
export const load = id => { const s = get(K(id), null); return s?.v === 1 ? s : null }
/** Returns false when the device has no room, so the screen can say so. */
export function save(s, note) { try { localStorage.setItem(K(s.id), JSON.stringify(s)); localStorage.setItem(IX, JSON.stringify([{ id: s.id, n: s.label, at: Date.now(), ...note }, ...index().filter(x => x.id !== s.id)])); return true } catch { return false } }
export function drop(id) { try { localStorage.removeItem(K(id)); localStorage.setItem(IX, JSON.stringify(index().filter(x => x.id !== id))); if (get(LV, null)?.id === id) localStorage.removeItem(LV) } catch { /* private window */ } }
/** A match being played, kept ball by ball. */
export const live = { get: id => { const v = get(LV, null); return v?.id === id ? v.d : null }, set: (id, d) => { try { d ? localStorage.setItem(LV, JSON.stringify({ id, d })) : localStorage.removeItem(LV) } catch { /* fine */ } } }
