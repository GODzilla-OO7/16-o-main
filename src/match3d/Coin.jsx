// The toss coin: one minted gold piece, the 16-0 mark struck into the heads face and the
// ball struck into tails. Everything on a face is relief in the same metal, nothing is printed.
const TICKS = Array.from({ length: 72 }, (_, i) => i * 5)

/** Stitch marks across the seam: a row of short ticks square to the line. */
const SEAM = (() => {
  const a = [38.2, 33.2], b = [61.8, 54.8], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy)
  const px = -dy / L * 2.4, py = dx / L * 2.4
  return Array.from({ length: 6 }, (_, i) => { const t = (i + 1) / 7, x = a[0] + dx * t, y = a[1] + dy * t; return [x - px, y - py, x + px, y + py] })
})()

/** Struck lettering: a light edge up and left, a dark edge down and right, the metal between. */
const Mint = ({ children, y, size = 20, spacing = 0, fill = '#d99b12', x = 50 }) => (
  <g textAnchor="middle" fontFamily="'Barlow Condensed', system-ui, sans-serif" fontWeight="900" fontStyle="italic" fontSize={size} letterSpacing={spacing}>
    <text x={x - .6 - spacing / 2} y={y - .65} fill="#fffbe0">{children}</text>
    <text x={x + .65 - spacing / 2} y={y + .8} fill="#6f3d00">{children}</text>
    <text x={x - spacing / 2} y={y} fill={fill}>{children}</text>
  </g>
)

const Heads = () => <>
  <g filter="url(#m3c-up)">
    <path d="M50 15.4 L73.4 23.1 C73.4 45.4 65.9 60.3 50 71.2 C34.1 60.3 26.6 45.4 26.6 23.1 Z" fill="url(#m3c-plate)" stroke="#9c5e08" strokeWidth="1.35" />
  </g>
  <path d="M50 18.6 L70.4 25.4 C70.4 44.6 63.9 57.4 50 67.1 C36.1 57.4 29.6 44.6 29.6 25.4 Z" fill="none" stroke="#fff8d8" strokeWidth=".9" strokeOpacity=".85" />
  <Mint y={50.6} size={21.5}>16-0</Mint>
</>

const Tails = () => <>
  <g filter="url(#m3c-up)">
    <circle cx="50" cy="43.6" r="16.6" fill="url(#m3c-plate)" stroke="#9c5e08" strokeWidth="1.35" />
  </g>
  <path d="M40.6 32.6 C44.4 28.6 50.4 27.4 55.6 28.6" fill="none" stroke="#fff8d8" strokeWidth="1" strokeOpacity=".7" />
  <path d="M38.2 33.2 C45 39.4 55 48.6 61.8 54.8" fill="none" stroke="#8a5300" strokeWidth="1.1" strokeOpacity=".9" />
  <g stroke="#8a5300" strokeOpacity=".72" strokeWidth=".8">
    {SEAM.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}
  </g>
</>

function Face({ side }) {
  return <svg className={`m3-toss-face ${side}`} viewBox="0 0 100 100" aria-hidden="true">
    <defs>
      <radialGradient id="m3c-field" cx="33%" cy="25%" r="90%">
        <stop offset="0" stopColor="#fffbe2" />
        <stop offset=".34" stopColor="#ffe07c" />
        <stop offset=".68" stopColor="#e6a41a" />
        <stop offset="1" stopColor="#8f5600" />
      </radialGradient>
      <linearGradient id="m3c-plate" x1=".1" y1="0" x2=".7" y2="1">
        <stop offset="0" stopColor="#fff4b8" />
        <stop offset=".55" stopColor="#f6c74a" />
        <stop offset="1" stopColor="#d1920f" />
      </linearGradient>
      <filter id="m3c-up" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx=".25" dy="1.35" stdDeviation=".5" floodColor="#5c3200" floodOpacity=".95" />
      </filter>
    </defs>
    <circle cx="50" cy="50" r="50" fill="url(#m3c-field)" />
    <g stroke="#7c4700" strokeOpacity=".34" strokeWidth=".9">
      {TICKS.map(a => { const r = a * Math.PI / 180; return <line key={a} x1={50 + Math.cos(r) * 46.2} y1={50 + Math.sin(r) * 46.2} x2={50 + Math.cos(r) * 49.4} y2={50 + Math.sin(r) * 49.4} /> })}
    </g>
    <circle cx="50" cy="50" r="45.9" fill="none" stroke="#a76a03" strokeWidth="1.6" />
    <circle cx="50" cy="50" r="43.1" fill="none" stroke="#fff6c6" strokeWidth=".95" strokeOpacity=".75" />
    {side === 'heads' ? <Heads /> : <Tails />}
    <Mint y={85.4} size={11.4} spacing={1.7} fill="#cf9110">{side === 'heads' ? 'HEADS' : 'TAILS'}</Mint>
  </svg>
}

/**
 * The coin itself. state: 'call' rests on heads, 'flip' turns it end over end,
 * 'done' leaves it lying on the side it fell.
 */
export default function Coin({ state = 'call', result }) {
  const face = result === 'tails' ? 'tails' : 'heads'
  return <div className={`m3-toss-coin ${state} ${face}`} aria-hidden="true">
    <div><Face side="heads" /><Face side="tails" /></div>
    <i />
  </div>
}
