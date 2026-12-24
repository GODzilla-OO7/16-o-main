// Pro Career: the invented cricket world. Clubs, leagues and names are all made up.
export const LEAGUES = {
  fro: { id: 'fro', n: 'Frontier League', s: 'Frontier', pay: .8, no: 2, d: 'Small grounds, big dreams. Most careers begin here.' },
  sea: { id: 'sea', n: 'Open Seas T20', s: 'Open Seas', pay: 1, no: 6, d: 'Strong cricket around the world, and better money.' },
  zen: { id: 'zen', n: 'Zenith League', s: 'Zenith', pay: 1.6, no: 9, d: 'The richest league there is. Everybody is watching.' },
}
export const ORDER = ['fro', 'sea', 'zen']
// name, code, league, level (the standard of player it expects), plate, trim, ink
const C = [
  ['Mumbai Monsoon', 'MON', 'zen', 80, '#1B4FA8', '#9FE3F5', '#fff'], ['Bengaluru Voltage', 'VOL', 'zen', 79, '#D7263D', '#FFD23F', '#fff'], ['Chennai Breakwater', 'BRK', 'zen', 78, '#F2B705', '#12355B', '#0A0F2C'], ['Kolkata Tramlines', 'TRM', 'zen', 77, '#4B2A7B', '#F7C948', '#fff'],
  ['Delhi Comets', 'COM', 'zen', 76, '#103C8C', '#F0544F', '#fff'], ['Jaipur Sandstorm', 'SND', 'zen', 74, '#E0559A', '#F4D58D', '#fff'], ['Hyderabad Pearls', 'PRL', 'zen', 74, '#EE6C2C', '#1C1B1F', '#0A0F2C'], ['Lucknow Lanterns', 'LAN', 'zen', 73, '#0E8C8C', '#FFB347', '#fff'],
  ['Sydney Ferrymen', 'FER', 'sea', 70, '#0B7A5C', '#F4C430', '#fff'], ['London Lamplighters', 'LMP', 'sea', 70, '#2B2D42', '#F9A826', '#fff'], ['Melbourne Laneways', 'LNW', 'sea', 69, '#3C7A3F', '#F25F5C', '#fff'], ['Cape Town Cloudline', 'CLD', 'sea', 67, '#4EA5D9', '#0B2545', '#0A0F2C'],
  ['Manchester Looms', 'LOM', 'sea', 67, '#A4243B', '#D8C99B', '#fff'], ['Auckland Sails', 'SAI', 'sea', 66, '#1F2A44', '#7FD8E8', '#fff'], ['Perth Westerlies', 'WST', 'sea', 65, '#F46036', '#2E294E', '#0A0F2C'], ['Durban Tides', 'TID', 'sea', 64, '#1282A2', '#FEFCFB', '#fff'],
  ['Kochi Backwaters', 'BKW', 'fro', 60, '#12715B', '#FFE066', '#fff'], ['Colombo Lighthouse', 'LGT', 'fro', 59, '#273B7A', '#F3DE2C', '#fff'], ['Dhaka Rickshaws', 'RIK', 'fro', 58, '#157A4A', '#EE4266', '#fff'], ['Dubai Dunes', 'DUN', 'fro', 58, '#C9A227', '#5B2333', '#0A0F2C'],
  ['Bridgetown Flyers', 'FLY', 'fro', 57, '#7A1F3D', '#F6AE2D', '#fff'], ['Kathmandu Kites', 'KIT', 'fro', 55, '#C1292E', '#235789', '#fff'], ['Dublin Rooks', 'ROK', 'fro', 54, '#1E6B52', '#CFE795', '#fff'], ['Harare Kopjes', 'KOP', 'fro', 53, '#C8553D', '#588B8B', '#fff'],
]
export const CLUBS = C.map(([n, code, lg, q, c1, c2, ink], id) => ({ id, n, code, lg, q, c1, c2, ink }))
// What each club is trying to do. It decides who it chases and what it promises.
export const AIMS = {
  win: { n: 'Win it now', d: 'wants proven players who can win this season' },
  youth: { n: 'Build with youth', d: 'signs young players and gives them time' },
  stars: { n: 'Buy the big names', d: 'pays a lot for famous players' },
  value: { n: 'Find bargains', d: 'looks for good players nobody else has noticed' },
  rebuild: { n: 'Start again', d: 'is changing half its team' },
}
export const NATS = ['India', 'Australia', 'England', 'Pakistan', 'South Africa', 'New Zealand', 'West Indies', 'Sri Lanka', 'Bangladesh', 'Afghanistan', 'Ireland', 'Zimbabwe', 'Netherlands']
export const NAT_W = [34, 10, 10, 7, 8, 6, 6, 6, 5, 4, 2, 1, 1]
const sp = s => s.split(' ')
const IN = { m: sp('Aarav Vihaan Kabir Reyansh Ishaan Advait Dhruv Arnav Neil Parth Yuvan Tanmay Rudra Samar Vedant Ojas Laksh Aniket Harsh Kunal Pranav Siddharth Tejas Varun Jatin Omkar Nakul Raghav Sahil Tushar'), w: sp('Aadhya Diya Ishita Kavya Myra Naina Pari Riya Saanvi Tara Vanya Zoya Anika Charvi Devika Esha Gauri Hiya Jiya Lavanya Meher Nitya Ojasvi Prisha'), l: sp('Ambekar Bhalla Chitnis Dhanoa Ekbote Gokhale Hegde Inamdar Jamwal Kamath Lamba Mhatre Nambiar Oberoi Padukone Quenim Rajwade Sawhney Tambe Upasani Vartak Wadia Achrekar Barua Choudhary Dalvi Ghatak Kulkarni Marathe Phadke Sarangi Thapar') }
const AU = { m: sp('Lachlan Jack Hamish Cooper Angus Flynn Declan Rory Callum Archie Oscar Hugo Toby Fergus Jasper Beau'), w: sp('Matilda Imogen Sienna Harriet Tess Freya Poppy Maeve Clementine Willa Audrey Bridie'), l: sp('Ashdown Bannister Calloway Drummond Ellery Fairweather Garrick Hollis Ingram Jarvie Kingsford Lockyer Merriweather Northcott Prescott Radcliffe Selwyn Tolhurst Wetherby Yardley') }
const PK = { m: sp('Ahsan Bilal Danish Ehsan Fawad Haris Iqbal Junaid Kamran Mudassar Noman Osama Rizwan Saad Taimur Waleed Yasir Zubair'), w: sp('Aiman Bushra Dania Fariha Hira Javeria Komal Mahnoor Nashra Rameen Sana Tuba'), l: sp('Abbasi Bangash Chishti Durrani Farooqi Gondal Hashmi Jadoon Khattak Lodhi Mughal Niazi Orakzai Qureshi Rehmani Siddiqui Tareen Yousafzai Zaidi') }
const SA = { m: sp('Andile Bongani Christiaan Dewald Eben Francois Gerhard Heinrich Jacques Kagiso Lungelo Mandla Ruan Sipho Themba Wihan'), w: sp('Ayanda Bianca Chloe Dineo Elmarie Lerato Mieke Naledi Refilwe Suné Thandi Zanele'), l: sp('Barnard Coetsee Dlamini Esterhuizen Fourie Grobler Hattingh Jantjies Khumalo Labuschagne Mokoena Naidoo Oosthuizen Pretorius Radebe Strydom Tshabalala Venter Zondo') }
const WI = { m: sp('Andre Brandon Carlos Darnell Emmanuel Fabian Garfield Jermaine Kelvin Leon Marlon Nicholas Omari Raheem Shamar Tyrell'), w: sp('Aaliyah Brianna Chantel Danielle Kerisha Latoya Monique Natasha Renee Shanice Tamika Zaria'), l: sp('Alleyne Bascombe Carrington Denbow Edghill Forde Greenidge Hackett Inniss Joseph Kellman Layne Moseley Nurse Prescod Quashie Roachford Springer Trotman Worrell') }
const SL = { m: sp('Asela Bhanuka Chamod Dasun Eranga Gihan Isuru Janith Kavindu Lahiru Malith Nuwan Praveen Ravindu Sachin Tharindu'), w: sp('Achini Buddhika Chathuri Dilani Hasini Imalka Kaveesha Malsha Nethmi Oshadi Piumi Sachini'), l: sp('Abeysekera Bandaranayake Cooray Dissanayake Edirisinghe Gunathilaka Herath Jayakody Karunatilake Liyanage Munasinghe Nanayakkara Pathiraja Ranasinghe Senanayake Tennakoon Udawatte Wijeratne') }
const BD = { m: sp('Abir Farhan Imran Jubayer Kawsar Mahfuz Naeem Rakib Sajib Tanvir Umar Yeasin'), w: sp('Anika Farzana Israt Jannat Lamia Nahida Rubaiya Sadia Tahmina Urmi'), l: sp('Akanda Bhuiyan Chowdhury Dewan Fakir Howlader Kazi Laskar Majumder Pramanik Sarkar Talukder') }
const AF = { m: sp('Aimal Baryalai Darwish Farid Hekmat Jawid Karim Mirwais Najib Omid Rahmat Sharif'), w: sp('Arezo Benafsha Farzana Gulalai Husna Laila Marwa Nilofar Parwana Roya'), l: sp('Ahmadzai Barakzai Daudzai Ghilzai Hotak Kakar Mangal Noorzai Popal Safi Stanikzai Wardak Zadran') }
const ZW = { m: sp('Blessing Craig Farai Innocent Kudzai Liberty Munashe Ngoni Prosper Tatenda Simba Wellington'), w: sp('Chipo Fadzai Kuda Loreen Nyasha Precious Rudo Sharne Tariro Vimbai'), l: sp('Chigumba Dube Gumbo Hove Kaseke Madziva Mlambo Ncube Pfende Sibanda Tavengwa Zvobgo') }
const NL = { m: sp('Bas Daan Floris Jelle Koen Lars Maarten Niels Ruben Sander Thijs Wouter'), w: sp('Anouk Britt Femke Iris Lotte Maaike Noor Roos Sanne Yara'), l: sp('Bakker Dijkstra Hoekstra Kuiper Meijer Postma Smeets Terpstra Vermeulen Visser Wijnands Zijlstra') }
export const NAMES = { India: IN, Australia: AU, England: AU, 'New Zealand': AU, Ireland: { ...AU, l: sp('Brannigan Cassidy Devlin Fallon Geraghty Hanrahan Kilbride Lafferty McGinley Nolan Rafferty Tierney') }, Pakistan: PK, 'South Africa': SA, 'West Indies': WI, 'Sri Lanka': SL, Bangladesh: BD, Afghanistan: AF, Zimbabwe: ZW, Netherlands: NL }
export const SKINS = { India: [4, 7], Australia: [1, 4], England: [1, 5], 'New Zealand': [2, 6], Ireland: [1, 3], Netherlands: [1, 4], Pakistan: [3, 6], 'South Africa': [1, 9], 'West Indies': [7, 10], 'Sri Lanka': [6, 8], Bangladesh: [5, 7], Afghanistan: [3, 5], Zimbabwe: [3, 10] }

export const ROLES = { opener: 'Opener', 'middle-order': 'Middle order', 'wicket-keeper': 'Keeper', 'all-rounder': 'All-rounder', 'pace-bowler': 'Fast bowler', 'spin-bowler': 'Spinner' }
export const PLURAL = { opener: 'openers', 'middle-order': 'middle-order batters', 'wicket-keeper': 'keepers', 'all-rounder': 'all-rounders', 'pace-bowler': 'fast bowlers', 'spin-bowler': 'spinners' }
export const SLOTS = { opener: 2, 'middle-order': 3, 'wicket-keeper': 1, 'all-rounder': 2, 'pace-bowler': 2, 'spin-bowler': 1 }
export const DEPTH = { opener: 3, 'middle-order': 4, 'wicket-keeper': 2, 'all-rounder': 3, 'pace-bowler': 4, 'spin-bowler': 2 }
// The seven skills. A batter's rating comes from the first three, a bowler's from the next two plus nerve.
export const SKILLS = { timing: 'Timing', power: 'Power', accuracy: 'Accuracy', movement: 'Movement', nerve: 'Nerve', fitness: 'Fitness', fielding: 'Fielding' }
// Special shots and deliveries: each is a match power that already exists in the 3D game.
export const TRAITS = [
  { id: 'heli', n: 'Whip shot', d: 'Yorkers are easy to hit', for: 'bat', need: ['power', 62] },
  { id: 'power', n: 'Clean striker', d: 'Your big hits carry further', for: 'bat', need: ['power', 68] },
  { id: 'cool', n: 'Ice cold', d: 'A wider timing window', for: 'bat', need: ['nerve', 66] },
  { id: 'calm', n: 'Sees it early', d: 'The ball reaches you slower', for: 'bat', need: ['timing', 70] },
  { id: 'steady', n: 'Grooved action', d: 'The bowling needle moves slower', for: 'bowl', need: ['accuracy', 62] },
  { id: 'riddle', n: 'Mystery ball', d: 'Batters misread you more often', for: 'bowl', need: ['movement', 68] },
  { id: 'hands', n: 'Safe hands', d: 'Your fielders catch almost everything', for: 'any', need: ['fielding', 64] },
  { id: 'crowd', n: 'Crowd favourite', d: 'The crowd lifts you from the first ball', for: 'any', need: ['nerve', 72] },
]
