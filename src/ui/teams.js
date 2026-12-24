// Short codes and plate colours for opponents. c1 = plate, c2 = trim, ink = readable text on c1.
const T = {
  'Your XI': ['YOU', '#B8F23C', '#FF8A1F', '#0A0F2C'],
  'Mumbai Indians': ['MI', '#0B5FD0', '#E7C15A', '#fff'],
  'Chennai Super Kings': ['CSK', '#FFC814', '#0E5FB5', '#0A0F2C'],
  'Kolkata Knight Riders': ['KKR', '#5A2C91', '#F2C230', '#fff'],
  'Royal Challengers Bangalore': ['RCB', '#DA1220', '#D9B25F', '#fff'],
  'Royal Challengers Bengaluru': ['RCB', '#DA1220', '#D9B25F', '#fff'],
  'Sunrisers Hyderabad': ['SRH', '#F9621F', '#17130F', '#0A0F2C'],
  'Rajasthan Royals': ['RR', '#EE2A8B', '#1E3FA8', '#fff'],
  'Delhi Capitals': ['DC', '#1C49C8', '#EF3340', '#fff'],
  'Punjab Kings': ['PBKS', '#E01E2E', '#D7DCE4', '#fff'],
  'Gujarat Titans': ['GT', '#26406F', '#C9A86A', '#fff'],
  'Lucknow Super Giants': ['LSG', '#1590D8', '#F68A1E', '#fff'],
  'Australia': ['AUS', '#FFC20E', '#0B6B3A', '#0A0F2C'],
  'England': ['ENG', '#1B3FC2', '#E8293B', '#fff'],
  'India': ['IND', '#1577E8', '#FF8A1F', '#fff'],
  'Pakistan': ['PAK', '#0C8A4A', '#D7F0C0', '#fff'],
  'South Africa': ['SA', '#0A7D4F', '#FFC72C', '#fff'],
  'New Zealand': ['NZ', '#2B3350', '#58D1E8', '#fff'],
  'West Indies': ['WI', '#98153B', '#FFC72C', '#fff'],
  'Sri Lanka': ['SL', '#1D3FA6', '#FFC72C', '#fff'],
  'Bangladesh': ['BAN', '#0A7A52', '#F0334A', '#fff'],
  'Afghanistan': ['AFG', '#1261D1', '#E8293B', '#fff'],
}
/** Other modes can add their own clubs: { name: [code, plate, trim, ink] }. */
export const addTeams = m => Object.assign(T, m)
export function teamStyle(name = '') {
  const t = T[name]
  if (t) return { code: t[0], c1: t[1], c2: t[2], ink: t[3] }
  const code = name.split(/\s+/).map(w => w[0]).join('').slice(0, 4).toUpperCase() || '?'
  return { code, c1: '#3A4AA8', c2: '#2EC5FF', ink: '#fff' }
}
