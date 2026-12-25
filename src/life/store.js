// Saves for the career. Their own names, so no other mode's saves are touched.
const IX = 'life_index', K = id => 'life_save_' + id, LV = 'life_live', get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
export const index = () => get(IX, [])
export const load = id => { const s = get(K(id), null); return s?.v === 2 || s?.v === 3 ? s : null }
export function save(s, t) { try { localStorage.setItem(K(s.id), JSON.stringify(s)); localStorage.setItem(IX, JSON.stringify([{ id: s.id, n: s.label, t, at: Date.now() }, ...index().filter(x => x.id !== s.id)])); return true } catch { return false } }
export function drop(id) { try { localStorage.removeItem(K(id)); localStorage.setItem(IX, JSON.stringify(index().filter(x => x.id !== id))); if (get(LV, null)?.id === id) localStorage.removeItem(LV) } catch { /* private window */ } }
export const live = { get: id => { const v = get(LV, null); return v?.id === id ? v.d : null }, set: (id, d) => { try { d ? localStorage.setItem(LV, JSON.stringify({ id, d })) : localStorage.removeItem(LV) } catch { /* fine */ } } }
