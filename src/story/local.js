// The sides a story plays for when it is not at a big ground: Sunday leagues, works teams and villages.
// Each one: shirt colours, the ink on it, and eleven people who have to be up for work tomorrow.
const P = (c1, c2, ink, names) => [c1, c2, ink, names.split('|')]
export const LOCAL = {
  'Depot Lane CC': P('#f2efe6', '#8a6a3a', '#2a2c34', 'Bus Driver Bala|Tailor Yusuf|Postman Pat Nair|Uncle Kishore|Tony Two-Shoes|Schoolmaster Reddy|Goat Sharma|Plumber Dias|Young Farhan|Constable Bose|Baker Sunil'),
  'Goat Hill XI': P('#d9b45a', '#3f5d2e', '#22301a', 'Farmer Gopal|Well-Digger Anand|Teacher Kamala Das|Headman Rathod|Carpenter Joseph|Cowherd Mani|Tractor Singh|Potter Lakhan|Barber Ismail|Long Arm Velu|Little Ganesh'),
  'Brickyard XI': P('#b5482f', '#f0e2cf', '#fff3e4', 'Big Dave Mullins|Hod Hassan|Cement Carlo|Foreman Briggs|Trowel Terry|Scaffold Sid|Nightshift Noor|Kiln Kenny|Barrow Bailey|Lefty Lomax|Apprentice Ali'),
  'Yard End School': P('#20426b', '#e8d27a', '#ffffff', 'Caretaker Cyril|Geography Gomes|Miss Pinto|Nurse Fathima|Cook Ravi|Old Boy Omar|Old Boy Ben|Drama D\'Souza|Lab Coat Lim|Bell Ringer Basil|Coach Kutty'),
  'Old Mill XI': P('#6b8f71', '#f2efe6', '#ffffff', 'Miller Raghu|Vet Kapoor|Joseph Tractor|Hari Hardware|Big Salim|Little Salim|Priest Mohan|Farmer Gill|Doc Fernandes|Tea Stall Vinod|Lefty Paul'),
  'Umbrella Street': P('#5a4a8c', '#ffd23f', '#ffd23f', 'Umbrella Iqbal|Banker Rao|Chemist Das|Lucky Lobo|Ravi Radio|Slow Subbu|Captain Prem|Electric Eddy|Mango Manoj|Singer Shaan|Silent Biju'),
  'Harbour Lights': P('#123f5c', '#7fd4e6', '#ffffff', 'Ferry Felix|Net Mender Nash|Crab Kumar|Lighthouse Lou|Anchor Arun|Salt Samuel|Diver Dinesh|Pilot Pereira|Gull Gurung|Dock Dominic|Tide Tariq'),
  'Station Road': P('#8c1c2e', '#f1e9dc', '#ffffff', 'Ticket Tom Joseph|Signal Sharma|Guard Gupta|Porter Pinto|Platform Prakash|Whistle Wahid|Engine Ekka|Canteen Chacko|Points Patel|Late Larry|Express Emran'),
  'Temple Tank CC': P('#e0812b', '#4a1f0e', '#2c1206', 'Flower Seller Selvam|Bell Balu|Lamp Latif|Coconut Cherian|Drummer Dhanush|Sweet Shop Swamy|Peacock Pillai|Silk Suresh|Morning Murali|Steps Stephen|Quiet Qadir'),
  'Gasworks United': P('#3c4650', '#ff8a1f', '#ff8a1f', 'Meter Mike|Flame Fazal|Pipe Pritchard|Valve Vikram|Pressure Pete|Spanner Sol|Leak Lennox|Boiler Bashir|Gauge Gavin|Torch Tobias|Smoke Shakeel'),
  'Market Square': P('#2f7d57', '#f6e27a', '#ffffff', 'Onion Osman|Fish Fernando|Scales Sita Ram|Bargain Bhatt|Melon Mehta|Spice Saeed|Egg Edwin|Barrow Babu|Change Chandra|Butcher Bell|Loud Lakshman'),
  'Night Shift XI': P('#10131c', '#8fb8ff', '#8fb8ff', 'Security Sam|Taxi Tahir|Baker Before Dawn|Nurse Nikhil|Cleaner Clive|Radio Rehan|Porter Percy|Ambulance Anil|Warehouse Wes|Printer Prabhu|Owl Oliver'),
}
const ROLE = ['opener', 'opener', 'top-order', 'middle-order', 'wicket-keeper', 'all-rounder', 'all-rounder', 'spin-bowler', 'pace-bowler', 'pace-bowler', 'spin-bowler']
export const localXI = t => LOCAL[t][3].map((name, k) => ({ id: `${t}${k}`, name, role: ROLE[k], nationality: 'Local', batting: 79 - k * 4, bowling: k > 4 ? 78 : 30, overall: 74 }))
