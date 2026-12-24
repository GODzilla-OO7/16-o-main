// Writes dist/sw.js with the list of files that make up this build.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
export default function offline() {
  let out; return { name: 'offline', apply: 'build', configResolved(c) { out = resolve(c.root, c.build.outDir) }, closeBundle() {
    const L = [], walk = (d, p) => readdirSync(d).forEach(n => { const f = join(d, n), q = `${p}/${n}`; if (statSync(f).isDirectory()) return walk(f, q); if (/^\/(hands\/|sw\.js|index\.html)/.test(q) || /\.(txt|map)$/.test(q)) return; L.push([q, createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 8)]) })   // hand tracking is big: it is kept once someone uses it
    walk(out, ''); writeFileSync(join(out, 'sw.js'), readFileSync(new URL('./sw.js', import.meta.url), 'utf8').replace('__FILES__', JSON.stringify(L)))
  } }
}
