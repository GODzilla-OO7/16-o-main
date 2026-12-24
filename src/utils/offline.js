// Saves the game on the device so it opens without a connection.
let ready = false; const subs = new Set()
export const offlineReady = () => ready
export const onOffline = f => { subs.add(f); return () => subs.delete(f) }
export function startOffline() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  navigator.serviceWorker.addEventListener('message', e => { if (e.data && 'offline' in e.data) { ready = e.data.offline || !navigator.onLine; subs.forEach(f => f(ready)) } })
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(r => {
    const save = () => r.active?.postMessage('save'); if (!navigator.connection?.saveData) setTimeout(save, 6000)
  }).catch(() => {}))
}
