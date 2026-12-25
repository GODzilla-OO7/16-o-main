// Who is on screen for every line of the story. Pure data, so tools/story/check.mjs can walk all ten seasons.
/** People each film camera can see. A speaker who is off camera gets a small portrait beside their name. */
export const SHOTS = { wide: ['dad', 'me', 'dev'], dad: ['dad'], you: ['me'], dev: ['dev'], mum: ['mum'], dada: ['dada'], up: [], under: ['dev'], look: ['dev'], drop: ['dev'], after: ['me', 'rex'] }
export const FACES = ['mum', 'dad', 'sami', 'dev', 'dada', 'tara', 'ricky', 'kane', 'rex', 'zara', 'doc']
export const shotOf = (l, film) => l[4] || (film === 2 ? 'wide' : 'after')
/** The person a line is about: the speaker, or for the narrator the one named on the line. */
export const about = (l, film) => l[0] !== 'n' ? l[0] : film ? SHOTS[shotOf(l, film)]?.[0] : l[4]
/** Where they are: 'film' (acting in the 3D shot), 'inset' (beside their name) or 'full' (the big portrait). `up` = the 3D shot is on screen. */
export function figure(l, film, up = true) {
  const who = about(l, film); if (!film || !up) return { who, at: 'full' }
  const s = shotOf(l, film); if (s === '+') return { who, at: 'full' }
  return { who, at: l[0] === 'n' || SHOTS[s]?.includes(who) ? 'film' : 'inset' }
}
