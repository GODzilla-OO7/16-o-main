// Things a player can learn, and the one-line goal of a short match.
export const PERKS = [
  { id: 'cool', n: 'Ice in the veins', d: 'Timing window 25% wider', c: '#2ec5ff' }, { id: 'power', n: 'Railway sleeper', d: 'Your big hits carry further', c: '#ff3b79' },
  { id: 'life', n: 'Friendly umpire', d: 'First wicket you lose each match is given not out', c: '#6ede9d' }, { id: 'gold', n: 'Golden six', d: 'Your first six each match counts as 12', c: '#ffd23f' },
  { id: 'heli', n: 'Helicopter', d: 'Yorkers are easy to hit', c: '#ff542e' }, { id: 'start', n: 'Head start', d: 'Chase 3 fewer, defend 3 more', c: '#6ede9d' },
  { id: 'hands', n: 'Bucket hands', d: 'Fielders catch almost everything', c: '#2ec5ff' }, { id: 'riddle', n: 'The riddle', d: 'Batters misread your bowling more often', c: '#b06bff' },
  { id: 'crowd', n: 'Twelfth man', d: 'Heat starts half full', c: '#ff3b79' }, { id: 'calm', n: 'Slow heartbeat', d: 'The ball reaches you slower', c: '#2ec5ff' }, { id: 'steady', n: 'Steady hand', d: 'A wider green zone when you bowl', c: '#ffd23f' },
]
export const mission = c => c.kind === 'chase' ? `Score ${c.need} off ${c.balls} balls` : c.kind === 'defend' ? `Stop them scoring ${c.need} off ${c.balls} balls` : c.kind === 'hunt' ? `Take ${c.need} wickets in ${c.balls} balls` : `Survive ${c.balls} balls without losing a wicket`
