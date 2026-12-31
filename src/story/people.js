// What everyone in the stories looks like: [appearance sheet, shirt colours, how old they look].
// The films and the portraits are both made from this, so a face is the same in each.
const K = (c1, c2, trousers = '#2b2f3d') => ({ c1, c2, c3: c1, ink: c1, pattern: 'plain', sponsor: ' ', trousers })
export const LOOKS = {
  dad: ['176|avg|6|long|avg|short|silver|tache|R|R|medium|0|', K('#5d6450', '#3f4537'), .9], mum: ['162|avg|5|round|avg|scarf|dark|none|R|R|medium|0|w', K('#b8471f', '#e0a93c'), .8], sami: ['172|slim|5|tri|avg|spiky|black|none|R|R|medium|0|', K('#2f7d57', '#1d4f38')],
  dev: ['183|lean|4|square|avg|wavy|black|stubble|R|R|medium|0|', K('#8e2f2a', '#5a1d1a')], dada: ['170|slim|6|long|long|short|silver|full|R|R|medium|0|', K('#ece6d8', '#b9ad93'), 1.25], tara: ['168|slim|4|tri|small|flow|dark|none|R|R|medium|0|w', K('#22375f', '#152340')],
  kane: ['185|strong|2|square|hook|quiff|silver|none|R|R|medium|0|', K('#17171b', '#7d1b2f'), .8], zara: ['170|slim|5|tri|small|long|black|none|R|R|medium|0|w', K('#c22a55', '#7a1836')], doc: ['166|slim|7|round|small|afro|black|none|R|R|medium|0|w', K('#f1f4f3', '#3c9c8c')],
  naina: ['167|slim|5|tri|small|bob|brown|none|R|R|medium|0|w', K('#e3b23c', '#a87716')], amma: ['158|avg|6|round|avg|lowbun|silver|none|R|R|medium|0|w', K('#6f2f63', '#c79a3a'), 1.1], brooks: ['181|strong|2|wide|broad|receding|silver|tachestubble|R|R|medium|0|', K('#274a6e', '#17304a'), .9],
  leela: ['172|slim|4|diamond|small|long|dark|none|R|R|medium|0|w', K('#0f5c4c', '#0a3a31'), .3], faiz: ['175|slim|5|long|long|curly|black|short|R|R|medium|0|', K('#8a6f4e', '#5b4731')], lal: ['170|heavy|7|round|broad|short|silver|none|R|R|medium|0|', K('#d8683a', '#8d3c1c'), .7],
  rohan: ['184|strong|5|square|avg|short|black|short|R|R|medium|0|', K('#3a6ea5', '#234567'), .2], isha: ['174|lean|5|diamond|avg|highpony|black|none|R|R|medium|0|w', K('#f3f3ee', '#23262f')], jai: ['179|slim|5|tri|avg|wavy|dark|none|R|R|fast|0|', K('#4a8f5b', '#2c5a38')],
  kid: ['170|slim|3|round|small|short|ginger|none|R|R|medium|0|', K('#f1f1ec', '#3a6ea5')], foe: ['184|strong|3|square|avg|short|brown|short|R|R|medium|7|', K('#ffcc1a', '#0b5d3b')],
  finch: ['177|slim|1|long|hook|receding|silver|short|R|R|medium|0|', K('#c9b88f', '#8b7a52'), 1.3], dez: ['190|strong|9|square|broad|fade|black|goatee|R|R|medium|0|', K('#b3202e', '#23262f'), .1], mags: ['165|avg|2|round|small|bob|ginger|none|R|R|medium|0|w', K('#5b4b8a', '#3a2f5c'), .4],
}
