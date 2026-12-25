// Players from abroad: invented people, sorted by country.
const w = s => s.split(' ')
export const OSN = [
  ['Australia', w('Lachlan Hamish Cooper Angus Flynn Declan Callum Archie Hugo Jasper'), w('Ashdown Bannister Calloway Drummond Fairweather Hollis Kerrigan Loxton Merrick Tranter')],
  ['England', w('Alfie Barnaby Dominic Elliot Freddie Giles Laurie Ned Rupert Toby'), w('Ackroyd Birtwistle Carrow Dunmore Fenwick Hathersage Kettlewell Marlowe Prescott Whitcombe')],
  ['South Africa', w('Andile Bongani Dewald Eben Gerhard Lungelo Mandla Ruan Sipho Themba'), w('Barnard Coetsee Dlamini Esterhuizen Kriel Mahlaba Ntini-Zulu Oosthuizen Swart Viljoen')],
  ['New Zealand', w('Blair Corban Fraser Hemi Jarrod Manaia Nikau Reuben Tane Wiremu'), w('Aldridge Brightwell Cadwallader Hohepa Kingi Lockyer Paewai Rangihuna Thornbury Whitiora')],
  ['West Indies', w('Brandon Darnell Fabian Garfield Jermaine Kelvin Omari Raheem Shamar Tyrell'), w('Alleyne Bascombe Cuffy Dottin Forde Greaves Lashley Phillip Sealy Warrican')],
  ['Sri Lanka', w('Bhanuka Chamod Eranga Gihan Isuru Janith Lahiru Malith Praveen Tharindu'), w('Abeysekera Bandaranayake Dissanayaka Gamage Jayalath Kumarage Liyanage Rajakaruna Samarakoon Weerakkody')],
  ['Afghanistan', w('Aimal Baryalai Darwish Farid Hekmat Jawid Mirwais Najib Omid Sharif'), w('Ahmadzai Barakzai Daudzai Hotak Kakar Mangal Noorzai Popal Safi Wardak')],
  ['Bangladesh', w('Anik Fahim Imran Jubair Mahin Nafis Rakin Sabbir Tanvir Zahid'), w('Bhuiyan Chowdhury Hawlader Kazi Mollah Munshi Pramanik Sarker Sikder Talukdar')],
  ['Zimbabwe', w('Brighton Farai Innocent Kudzai Munashe Panashe Simba Tafadzwa Tinotenda Wesley'), w('Chigumba Dube Gumbo Mapfumo Moyo Ncube Nyathi Sibanda Tshuma Zvobgo')],
  ['Pakistan', w('Ahsan Bilal Danish Faizan Hamza Junaid Kashif Moiz Rizwan Zohaib'), w('Abbasi Bukhari Chaudhry Dar Gillani Khokhar Lodhi Mirza Qureshi Sheikh')],
]
/** The eight Big Bash sides: name, colours, short name. */
export const BBL = [['Adelaide Strikers', '#0084d6', '#0b2a5b', 'ADS'], ['Brisbane Heat', '#1fa39a', '#5a2c83', 'BRH'], ['Hobart Hurricanes', '#6b2c91', '#f05a9d', 'HBH'], ['Melbourne Renegades', '#c4161c', '#1b1b1f', 'MLR'], ['Melbourne Stars', '#00833e', '#0f3d24', 'MLS'], ['Perth Scorchers', '#f26722', '#23262f', 'PRS'], ['Sydney Sixers', '#d6418f', '#2a1030', 'SYS'], ['Sydney Thunder', '#7ac143', '#17301a', 'SYT']]
/** The sides India play, how strong each one is, and its colours. */
const Q = [76, 75, 74, 74, 69, 69, 68, 66, 60, 70], K = [['#f2c230', '#0f5b3a'], ['#1f3f8f', '#c8202f'], ['#0f7a4b', '#f2c230'], ['#15181c', '#c9d1d6'], ['#7a1230', '#f2b632'], ['#1c3c94', '#f2b632'], ['#1566c0', '#c8202f'], ['#0b6b4a', '#d8303a'], ['#c8202f', '#f2c230'], ['#0b5d3b', '#e9f2c9']]
export const NAT = OSN.map((o, i) => [o[0], K[i], Q[i]])
export function natSide(r, key, i, make, shape, n = 16) { const used = new Set(), [nat, f, l] = OSN[i]; return Array.from({ length: n }, (_, k) => { const p = make(r, { id: `${key}:${k}`, names: 'hindi', q: Q[i] + (n > 16 ? 0 : 3), role: shape(k), age: 22 + Math.floor(r() * 12) }); do p.n = `${f[Math.floor(r() * f.length)]} ${l[Math.floor(r() * l.length)]}`; while (used.has(p.n)); used.add(p.n); p.nat = nat; return p }) }
