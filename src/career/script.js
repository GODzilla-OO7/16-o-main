// The ten seasons of a player career: the matches, and what people say around them. `{}` holds the place
// of a scene that used to be here, so saved careers still open on the right match.
// Line: [who, text, condition?, effect?, shot?]. In a film beat `shot` names the camera; on any other narrator line it names who is on screen, and every one needs it (tools/story/check.mjs).
// Conditions: flag names, "!flag", "won" / "lost" (last match). Effects: shake, flash, heart.
// Tokens: {me} {sur} {nation} {team} {opp} {age}
export const CAST = {
  me: ['{me}', 'You'], mum: ['Mum', 'She sold her gold for your bat'], dad: ['Dad', 'Drives the night bus'], sami: ['Sami', 'Your little brother'], dev: ['Dev Arora', 'Your best friend'],
  dada: ['Dada Sen', 'Your first coach'], tara: ['Tara Bose', 'Reporter'], ricky: ['Ricky Vance', 'Your agent'], kane: ['Victor Kane', 'Billionaire'], rex: ['Rex Malik', 'Senior pro'], zara: ['Zara Khan', 'Commentary'], doc: ['Dr Iyer', 'Team doctor'], n: ['', ''],
}
const M = m => ({ m })
export const SEASONS = [
  { t: 'The night bus', beats: [
    {},
    {},
    {},
    M({ t: 'Debut night', opp: 'T1', kind: 'chase', need: 12, balls: 6, down: 5, turn: { k: 'bat', over: 11, par: 7 }, pre: [['rex', 'Nobody knows your name, kid. In six balls they will either know it or forget it.']], mid: [['zara', 'There is a bus parked outside the ground with its lights on. The driver says his {son} is batting.', '!wasout', 'heart'], ['zara', 'There is a bus parked outside the ground with its lights on. The driver says his {son} made {made} tonight.', 'wasout', 'heart'], ['rex', 'You have done your bit, kid. Pads off. Shout for the others.', 'wasout']], win: [['zara', 'Remember this name: {me} {sur}. Base price!', 0, 'flash'], ['dad', 'I stopped the bus. All forty passengers watched. Nobody asked for a refund.']], lose: [['rex', 'You cried in the shower. Good. The ones who do not cry do not last.'], ['dad', 'You looked like you belonged. I can wait for the rest.']] }),
    {},
    M({ t: 'Bat for your place', opp: 'T4', kind: 'survive', need: 0, balls: 7, down: 7, pre: [['dada', 'I am in the cheap seats. I brought a sandwich. Do not get out before I finish it.']], win: [['dada', 'Lovely sandwich. Lovely innings.']], lose: [['rex', 'You are dropped for a week. Come back angry.']] }),
    M({ t: 'Dev across the net', opp: 'T2', kind: 'defend', need: 13, balls: 6, down: 5, turn: { k: 'bat', over: 14, par: 8 }, pre: [['dev', 'My team, your team. No mercy, yes?'], ['me', 'No mercy.']], mid: [['dev', 'They paid fourteen crore for me and everyone in this ground is singing YOUR name. Funny.']], win: [['n', 'You put your arm around Dev. For half a second, he does not put his around you.', 0, '', 'dev']], lose: [['dev', 'Fourteen crore, {bro}. That is the difference.'], ['me', 'He was joking. He was joking?']] }),
  ] },
  { t: 'The leak', beats: [
    {},
    {},
    {},
    M({ nat: 1, t: 'First cap', opp: 'N1', kind: 'chase', need: 16, balls: 7, down: 5, turn: { k: 'bat', over: 9, par: 8 }, pre: [['rex', 'Your cap. There are fewer of these than there are billionaires. Do not lose it.'], ['mum', 'We are in row Z. I can see the top of your head. It is the best head here.']], mid: [['zara', 'Only nine fingers on that bat! Look at the glove!', 'taped&!wasout', 'shake'], ['rex', 'You made {made}. Now sit next to me and let the lads finish it.', 'wasout'], ['zara', 'They are testing the new {boy}. Short, fast and at the throat.', '!taped&!wasout', 'shake']], win: [['zara', '{nation} have found somebody!'], ['mum', 'That one is mine! Everybody, that one is mine!', 0, 'heart']], lose: [['zara', 'A cruel first night. But did you see the way {he} walked off? Slowly. Looking back.'], ['mum', 'You wore the shirt. Nobody can un-wear the shirt.']] }),
    {},
    M({ t: 'Playoff', opp: 'T3', boss: 1, kind: 'hunt', need: 2, balls: 10, down: 5, turn: { k: 'bat', over: 16, par: 9 }, pre: [['tara', 'Off the record. The leak came from a phone registered to Dev Arora.'], ['me', '...'], ['tara', 'I am sorry. Go and play. Use it.']], mid: [['dev', 'I heard she told you. I was going to give it back. The place. I swear, I was going to give it back.', 0, 'heart']], win: [['n', 'You walk past Dev\'s outstretched hand. A photographer catches it. It is on every front page by dawn.', 0, 'flash', 'dev']], lose: [['dev', 'Now you know what it feels like.', 0, 'shake']] }),
  ] },
  { t: 'Row Z', beats: [
    {},
    M({ nat: 1, t: 'World Cup: the must-win', opp: 'N2', kind: 'defend', need: 11, balls: 6, down: 6, turn: { k: 'bat', over: 12, par: 9 }, pre: [['rex', 'Lose and we fly home tonight. My bags are not packed.']], mid: [['zara', 'If they lose this, {nation} are out before the weekend.']], win: [['zara', '{nation} are in the semi-final!']], lose: [['zara', 'They lose, but wait. Rain in the other match! {nation} sneak through on run rate!', 0, 'flash']] }),
    {},
    M({ nat: 1, t: 'World Cup semi-final', opp: 'N3', boss: 1, kind: 'chase', need: 21, balls: 9, down: 5, turn: { k: 'bowl', over: 15, par: 8 }, pre: [['n', 'You look for Dad in row Z before the toss. He waves with both arms, like he is landing a plane.', 0, '', 'dad']], mid: [['n', 'The twelfth man runs on. He is not carrying water. He is carrying a note.', 0, 'shake', 'me'], ['doc', 'It is your father. He collapsed in the stand. They are taking him now.', 0, 'heart'], ['n', 'Row Z. An empty seat. A flag folded on it.', 0, '', 'me']],
      win: [['zara', 'They have done it! {nation} are in the World Cup final! But where is {he} looking?', 0, 'flash']], lose: [['zara', 'Heartbreak. {nation} are out of the World Cup, and nobody in this ground is angry. They all know.', 0, 'heart']] }),
    {},
    M({ nat: 1, when: 'won', final: 'T20 World Cup', t: 'World Cup final', opp: 'N1', boss: 1, kind: 'defend', need: 10, balls: 6, down: 6, turn: { k: 'bat', over: 17, par: 10 }, pre: [['rex', 'You do not have to play tonight.'], ['me', 'Yes. I do.'], ['n', 'You write one word on your glove. It says ROW Z.', 0, 'heart', 'me']], mid: [['zara', 'Ninety thousand people are holding up their phone lights. Every one of them for {his} father.', 0, 'heart']] }),
  ] },
  { t: 'Kane', beats: [
    {},
    {},
    {},
    M({ t: 'The no-ball', opp: 'T4', kind: 'defend', need: 12, balls: 6, down: 5, turn: { k: 'bat', over: 10, par: 9 }, pre: [['kane', 'I am in the third box. I will be the one not clapping.']], mid: [['n', 'Your phone buzzes in the dugout. A photograph. Sami, asleep, taken from inside his room.', 0, 'shake', 'sami']], win: [['kane', 'You had a very simple job.', 0, 'shake'], ['n', 'Two days later the brakes on your car do not work. The wall is soft. This time.', 0, 'flash', 'me']], lose: [['kane', 'Thank you.'], ['me', 'I did not throw it! I LOST!'], ['kane', 'Who will ever know the difference?', 0, 'shake']] }),
    {},
    M({ t: 'Anger', opp: 'T2', kind: 'hunt', need: 2, balls: 10, down: 5, turn: { k: 'bat', over: 6, par: 10 }, pre: [['rex', 'You are playing like you want to hit somebody. Good. Hit the stumps.']], mid: [['zara', 'Something is very wrong with {me} {sur} tonight. {He} is not even celebrating.', 0, 'shake']], win: [['n', 'You break a stump. The fine is half your match fee. You frame the letter.', 0, '', 'me']], lose: [['n', 'You break the dressing-room mirror. Rex sweeps it up himself and never mentions it.', 0, 'heart', 'rex']] }),
    M({ nat: 1, t: 'The old enemy', opp: 'N3', boss: 1, kind: 'chase', need: 22, balls: 9, down: 5, turn: { k: 'bowl', over: 13, par: 8 }, pre: [['dev', 'They have picked us to bat together. You do not have to talk to me. Just run when I say run.']], mid: [['dev', 'I know you hate me. Hate me at the other end. YES! RUN!']], win: [['n', 'You and Dev hug before you remember. Then you both let go.', 0, 'heart', 'dev']], lose: [['dev', 'You did not run. I called, and you did not run.'], ['me', 'I did not trust the call.']] }),
  ] },
  { t: 'The dropped catch', beats: [
    {},
    {},
    {},
    M({ half: 1, t: 'IPL final, first half', opp: 'T5', boss: 1, kind: 'chase', need: 21, balls: 8, down: 5, turn: { k: 'bat', over: 8, par: 9 }, pre: [['zara', 'The IPL final! Rex Malik\'s last night in cricket!']], mid: [['rex', 'My knee is gone. Finish it for me, {me}. Please.', '!wasout', 'heart'], ['rex', 'My knee is gone and you are out. So we sit here and we pray.', 'wasout', 'heart']], win: [['zara', 'What a platform! Now they only have to hold their catches.']], lose: [['zara', 'A few short of what they wanted. Now they must hold every catch.']] }),
    {},
    {},
  ] },
  { t: 'Exile', beats: [
    {},
    M({ t: 'The village match', opp: 'T6', village: 1, kind: 'survive', need: 0, balls: 8, down: 7, pre: [['dada', 'Bat for one hour. Not for the cameras. There are none. Remember why.']], win: [['dada', 'There. There is the {boy} from the lot.', 0, 'heart'], ['dada', 'Kane did this to another man once. Thirty-five years ago. Ask your mother who.']], lose: [['dada', 'You got out playing for a headline. Again. Until you hear the ball.'], ['dada', 'Kane did this to another man once. Thirty-five years ago. Ask your mother who.']] }),
    {},
    M({ t: 'District final', opp: 'T5', village: 1, kind: 'chase', need: 18, balls: 7, down: 6, pre: [['n', 'Three hundred people. A tractor for a sightscreen. The trophy is a pressure cooker.', 0, '', 'dada']], win: [['mum', 'NOW you win something useful.', 0, 'heart']], lose: [['n', 'You lose to a man who sells umbrellas. He tells everyone for the rest of his life.', 0, '', 'me']] }),
    {},
    {},
    {},
    M({ t: 'The comeback', opp: 'T1', boss: 1, kind: 'chase', need: 23, balls: 9, down: 6, turn: { k: 'bowl', over: 14, par: 8 }, pre: [['zara', '{me} {sur} is back. Listen to that. Half of them are booing. The other half do not know what to do.', 0, 'shake']], mid: [['n', 'Row three has a banner. It says: B. PRICE FOR {nation}. The village scorer is holding one end.', 'mask', 'heart', 'dada'], ['dada', 'You have hit eighty thousand balls in the dark. This one has lights on it. Easy.', 'alone6'], ['n', 'Forty children in the front row. Nine new pairs of shoes each. Mira is holding the sign.', 'kids', 'heart', 'me'], ['n', 'A child in the front row holds up a sign. It says: I NEVER BELIEVED THEM.', 0, 'heart', 'me']], win: [['zara', 'The booing has stopped. Sixty thousand people are on their feet. They are saying sorry the only way they know.', 0, 'flash']], lose: [['zara', '{He} walks off to silence. Then one person starts clapping. Then ten. Then a stand.']] }),
  ] },
  { t: 'Two captains', beats: [
    {},
    {},
    M({ nat: 1, t: 'World Cup semi-final', opp: 'N4', boss: 1, kind: 'hunt', need: 3, balls: 12, down: 5, turn: { k: 'bat', over: 18, par: 11 }, pre: [['dev', 'You bat at seven tonight. Captain\'s decision.'], ['me', 'I have batted at three all year.'], ['dev', 'I said. Captain\'s decision.', 0, 'shake']], mid: [['rex', 'I am only the water carrier now. But listen. He is scared of you. Be bigger than it.']], win: [['zara', '{nation} are in the World Cup final!', 0, 'flash']], lose: [['zara', 'Beaten, but the opposition used a banned substitute! The result is thrown out. {nation} go through!', 0, 'shake']] }),
    {},
    {},
    M({ nat: 1, final: 'World Cup', t: 'The World Cup final', opp: 'N1', boss: 1, kind: 'chase', need: 24, balls: 9, down: 6, turn: { k: 'bowl', over: 19, par: 9 }, pre: [['tara', 'Row Z. Ring on. Do not you dare look up here and miss a straight one.', 'married', 'heart'], ['n', 'Somewhere over the sea, a plane has a television in every seat. In 14C, nobody is asleep.', 'london', 'heart', 'tara'], ['n', 'You look for Tara in the press box. Her chair has somebody else in it.', 'silent', 'heart', 'me'], ['n', 'You walk out for the toss as captain. Dev holds the door.', 'captain7', '', 'dev'], ['zara', 'One hundred thousand people. Two kids from the same dirt lot. One World Cup.']], mid: [['dev', 'You and me, last pair. Like the lot. First to miss buys the ice.', 'forgave', 'heart'], ['dev', 'I will block. You win it. That is the last thing I will ever ask you.', '!forgave', 'heart']] }),
  ] },
  { t: 'Blood', beats: [
    {},
    {},
    {},
    M({ nat: 1, final: 'Champions Cup', t: 'Three hours', opp: 'N2', boss: 1, kind: 'defend', need: 10, balls: 6, down: 6, turn: { k: 'bat', over: 12, par: 11 }, pre: [['n', 'Your hands are shaking so badly that Rex has to tie your pads.', 0, '', 'rex']], mid: [['n', 'The big screen flickers. It is not the replay.', 0, 'flash', 'me'], ['n', 'Forty police went through the warehouse door eleven minutes ago.', 'raid', 'shake', 'me'], ['n', 'Dev never came back from the car. Now you see why. His shirt is torn and he is carrying somebody.', 'rescue', 'heart', 'dev'], ['n', 'You had already written the letter to your mother. It is in your left pocket.', 'swap', 'heart', 'me'], ['n', 'It is the players\' tunnel. A thin boy with a split lip, wearing a police jacket three sizes too big.', 0, 'heart', 'sami'], ['sami', 'HIT THEM! HIT ALL OF THEM!', 0, 'shake'], ['zara', 'I do not know what is happening, but {he} is laughing and crying and {he} has asked for the ball!']] }),
    {},
    M({ t: 'The benefit match', opp: 'T6', kind: 'chase', need: 24, balls: 9, down: 5, turn: { k: 'bowl', over: 11, par: 8 }, pre: [['zara', 'Every rupee tonight goes to families hurt by illegal betting. And look who is tossing the coin. Sami {sur}.', 0, 'heart']], mid: [['kane', 'Enjoy the applause. My lawyers have found a very sleepy judge.', 0, 'shake']], win: [['sami', 'We raised nine crore. That is three of me.']], lose: [['sami', 'You lost to a charity team. I have never been so happy.']] }),
    {},
  ] },
  { t: 'The man who bought your team', beats: [
    {},
    {},
    M({ t: 'The eleven they sacked', opp: 'T3', kind: 'hunt', need: 3, balls: 11, down: 5, turn: { k: 'bat', over: 7, par: 11 }, pre: [['doc', 'I told you not to play.'], ['me', 'You told me what could happen. That is different.']], mid: [['n', 'A bouncer. You see two of them. You duck the wrong one.', 0, 'shake', 'me'], ['doc', 'Look at me. How many fingers? {me}. HOW MANY FINGERS?', 0, 'flash'], ['me', 'Enough.']], win: [['zara', 'They have no sponsor, no money, and they are going to the final!']], lose: [['zara', 'They lose, but the points table is wild. They squeeze into the final by one run!', 0, 'flash']] }),
    M({ final: 'IPL', t: 'Final: against your own shirt', opp: 'MYTEAM', boss: 1, kind: 'chase', need: 25, balls: 9, down: 6, turn: { k: 'bowl', over: 16, par: 9 }, pre: [['n', 'If you lose tonight, the club is his forever. You signed it.', 'bet', 'shake', 'kane'], ['dev', 'I have the armband and you have the bat. Same as the lot, except I am allowed to shout.', 'devcap'], ['mum', 'Eleven shirts, and every one says the last bus of the night on the back. He would ask who paid for the printing.', 'nightbus', 'heart'], ['kane', 'I own the ground, the ball and the light bulbs. What do you own?'], ['me', 'Six balls.']], mid: [['n', 'The floodlights go out. Every one of them.', 0, 'flash', 'me'], ['n', 'Outside, an engine starts. Then a hundred engines. Buses. Night buses. Headlights pour in through the gates.', 0, 'shake', 'me'], ['dad', 'I rang some friends!', 'surgery', 'heart'], ['mum', 'He would have loved this. Your father\'s friends all came. Every driver on the route.', '!surgery', 'heart']] }),
    {},
  ] },
  { t: 'The last ball', beats: [
    {},
    {},
    M({ nat: 1, t: 'Semi-final', opp: 'N4', boss: 1, kind: 'defend', need: 8, balls: 6, down: 6, turn: { k: 'bat', over: 15, par: 12 }, pre: [['rex', 'I am the coach now. My whole speech is this: do not let {me} down.']], mid: [['dada', 'I am eighty-one. The doctors said do not travel. I told them about the goat.', 0, 'heart']], win: [['zara', 'One more! Just one more!', 0, 'flash']], lose: [['zara', 'It is a loss, and yet! A tie in the other group, and {nation} are through to the final by a hair!', 0, 'shake']] }),
    {},
    M({ nat: 1, final: 'World Cup', t: 'The last ball', opp: 'N1', boss: 1, last: 1, kind: 'chase', need: 26, balls: 9, down: 7, turn: { k: 'bowl', over: 19, par: 9 }, pre: [['zara', 'Ten seasons ago nobody would bid for {him}. Tonight there is nobody on earth who is not watching.', 0, 'flash']], mid: [['zara', 'The verdict is in! Kane is GUILTY! On every count!', 0, 'flash'], ['n', 'The noise is so loud you cannot hear the bowler. So you close your eyes.', 0, '', 'me'], ['dad', 'Six more, {son}. Then I have to drive.', 0, 'heart'], ['me', 'You say that every night.', 0, 'heart']] }),
  ] },
]
export const TROPHY = [['zara', 'THEY HAVE WON THE {cup}! {me} {sur}, you beautiful, impossible {man}!', 0, 'shake'], ['n', 'You do not lift it. You carry it, slowly, all the way up the steps. To row Z.', 0, 'heart', 'me'], ['mum', 'It is very shiny. Where will we put it?']]
export const HEARTBREAK = [['zara', 'It is over. The {cup} belongs to {opp}. By a whisker.', 0, 'shake'], ['n', 'You sit on the grass until they switch the lights off. Somebody sits down next to you. It is Dev. Neither of you speaks.', 0, 'heart', 'dev'], ['mum', 'Come home. There is food.']]
export const ENDINGS = {
  legend: ['The statue', 'They put you in bronze outside the ground. Your mother says the nose is wrong. Every night at eleven, the last bus stops beside it and flashes its lights.'],
  family: ['The dirt lot', 'You never coach a famous team. You coach the lot behind the depot, under one street light, with Dev at the other end and Sami keeping score. A child asks for six more. You give them seven.'],
  honour: ['The clean {man}', 'The new anti-corruption law has your father\'s name on it. His ban is struck from the book, thirty-five years late. His cap hangs in the national museum. Worn once, by you.'],
  alone: ['Row Z', 'You won everything there was to win. On match nights you buy one ticket at the very top of the stand, and keep the seat beside you empty.'],
}

export const EPILOGUE = [
  ['Dad', 'Retired from the buses. Still corrects your grip through the television.', 'surgery'], ['Dad', 'Seat 14, row Z is never sold. There is a small brass plate on it.', '!surgery'],
  ['Mum', 'Uses the World Cup as a doorstop. Her gold is back. You bought every piece.'],
  ['Sami', 'Runs the helpline for young gamblers. He answers the first call himself, every night.', 'witness'], ['Sami', 'Told the world the truth on live television. You had never asked him to.', 'burned'], ['Sami', 'Sends one postcard a year. This year\'s said: come and visit.', 'tape'],
  ['Dev Arora', 'Coaches the lot behind the depot. Nobody there has ever dropped a catch without him laughing first.', 'forgave'], ['Dev Arora', 'Commentates. Whenever your name comes up, he goes quiet for exactly one ball.', '!forgave'],
  ['Tara Bose', 'Wrote the book. You are in it. So is the onion ring.', 'married'], ['Tara Bose', 'Lives in London. There is a noodle shop under her flat. She has not moved in years.', 'london'], ['Tara Bose', 'Married somebody kind. Sent you an invitation. You kept it.', 'silent'],
  ['Rex Malik', 'Finally has a winner\'s medal. You left yours in his coat.'], ['Mira', 'The girl who bowled you first ball at the village ground. She made her debut last week.', 'kids'], ['Victor Kane', 'Prisoner 1991. He is not allowed to bet on anything.'],
]
/** One-line headlines for the season card. [text, condition] in order of drama. */
export const NEWS = [
  [], [['Base-price {boy} becomes the bargain of the season', 'won'], ['One good year or a one-year wonder?', 'lost'], ['Bus stops mid-route so driver can watch {his} debut']],
  [['Dressing-room leak: who sold the story?'], ['{nation} new {boy} played with a broken finger', 'taped'], ['Handshake that never was: the photo everyone is sharing']],
  [['Row Z: a nation says goodnight to a bus driver', '!surgery'], ['Row Z: driver leaves hospital, asks for his bus back', 'surgery'], ['{He} walked out of a semi-final. {He} was right.', 'left'], ['{He} stayed. The whole ground knew why.', 'stayed']],
  [['Police open file on betting ring after tip-off', 'police'], ['Billionaire Kane buys two more newspapers. Including this one.'], ['Is {me} {sur} cracking up?']],
  [['DISGRACED', 0], ['Twelve questions {me} {sur} will not answer'], ['Rex Malik gone: no farewell, no trophy']],
  [['Brother jailed. Star cleared. Family silent.', 'tape'], ['Ban ends. Questions do not.', 'burned'], ['Star walks {his} own brother into a police station', 'witness'], ['Mystery 53-year-old wins district final', 'mask']],
  [['Champions of the world', 'won'], ['So close it will hurt for years', 'lost'], ['The hug: two kids from one dirt lot', 'forgave']],
  [['Kane arrested at the airport. Then released by lunch.'], ['Doctors divided on {sur} scan'], ['Sami {sur}: I am ready to talk']],
  [['Kane guilty? Verdict due on final night'], ['A hundred buses, one trophy', 'won'], ['One last World Cup, at home']],
]

/** Live reactions during play: [speaker, line, who must be there / condition]. Speakers: dev, rex (beside you), foe (the opposition), zara, dada, kane, tara, sami. */
export const BANTER = {
  six: [['dev', 'That landed in our old school!', 'dev'], ['dev', 'Show-off. Do it again.', 'dev'], ['rex', 'I have been in this game twenty years and I felt that one.', 'rex'], ['zara', 'That has gone into the car park! Somebody check the cars!'], ['zara', 'Oh my word. Oh my WORD.'], ['kane', 'Enjoy it.', 's4+'], ['dada', 'The goat is applauding.', 'village'], ['foe', 'Lucky. Try that again.'], ['sami', 'THAT IS MY {BRO}!', 's7+'], ['zara', '{He} is hitting them from memory now.', 's10']],
  four: [['dev', 'Did not even have to run. I love you.', 'dev'], ['rex', 'Time that. Never hit it harder than that.', 'rex'], ['zara', 'Nobody moved. Nobody had time to.'], ['foe', 'Move the fielder! No, the OTHER one!'], ['dada', 'That one went through a washing line.', 'village'], ['zara', 'Timing. You cannot buy it.']],
  got: [['rex', 'He walked before the finger went up. That is respect.', 'rex'], ['dev', 'I told you he hated that ball!', 'dev'], ['zara', 'Gone! And the stadium has lifted off the ground!'], ['foe', 'How did he miss that?'], ['dada', 'Now the next one. Do not celebrate like a tourist.', 'village'], ['kane', 'Somebody get me my phone.', 's5+']],
  lost: [['rex', 'Breathe. One ball. That is all it ever is.', 'rex'], ['dev', 'My fault. My fault. Stay with me.', 'dev'], ['foe', 'Off you go. Mind the step.'], ['zara', 'Oh no. Oh, that could be the match.'], ['kane', 'There it is.', 's5+'], ['dada', 'Next.', 'village']],
  hurt: [['rex', 'Forget it. He guessed. Bowl it again.', 'rex'], ['foe', 'Is that your best one?'], ['zara', 'That is a statement.'], ['dev', 'Slower ball. Trust me on this one.', 'dev']],
  dot: [['foe', 'Feeling the pressure yet?'], ['dev', 'Quick single next. Just call it.', 'dev'], ['zara', 'You can hear the clock in this silence.'], ['rex', 'Wait for yours. It is coming.', 'rex']],
  last: [['zara', 'One ball. That is all that is left.'], ['dev', 'Like the lot, {me}. Last ball. Loser buys the ice.', 'dev'], ['rex', 'I would not want anybody else out there.', 'rex'], ['foe', 'You are shaking. I can see it from here.'], ['dada', 'Listen for it. Do not look for it.', 'village']],
}
