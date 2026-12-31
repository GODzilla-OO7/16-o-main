import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from theme import *
s = Song('Sixteen and None', bars=16, tempo=124.138, tail_seconds=5, config=CFG, characters='auto', brief='A cricket match under lights, in layers the game fades: calm between balls, drive, tension, the last over, on fire')
for n, i in (('field', 'the ground between balls'), ('answer', 'the hook answered'), ('climb', 'the turn, higher'), ('home', 'back to the hook and its close')): s.section(n, 4, i)
CH = ['Dm','Dm','Bb','C','Dm','Dm','Gm','A7sus4','Bb','C','Dm','F','Gm','Bb','C','A7']
for i, c in enumerate(CH): s.harmony(i + 1, 1, c)
ROOT = {'Dm':'D','Bb':'Bb','C':'C','Gm':'G','A7sus4':'A','F':'F','A7':'A'}
PAD = {'Dm':['D3','A3','D4','F4'],'Bb':['D3','Bb3','D4','F4'],'C':['E3','G3','C4','E4'],'Gm':['D3','Bb3','D4','G4'],'A7sus4':['E3','A3','D4','G4'],'F':['C3','A3','C4','F4'],'A7':['E3','A3','C#4','G4']}
ARP = {'Dm':['D4','A4','D5','F5','A4','E5','D5','A4'],'Bb':['D4','F4','Bb4','D5','F4','C5','Bb4','F4'],'C':['E4','G4','C5','E5','G4','D5','C5','G4'],'Gm':['D4','G4','Bb4','D5','G4','A4','Bb4','G4'],'A7sus4':['E4','A4','D5','E5','A4','G4','D5','A4'],'F':['C4','F4','A4','C5','F4','G4','A4','F4'],'A7':['E4','A4','C#5','E5','A4','G4','C#5','A4']}
def low(c, o): return ROOT[c] + str(o)
# ---- base: the ground breathing. Bass, clean guitar in 3+3+2, hand drums, a sitar call.
bass = s.part('bass', 'bass', 'bass_darkblack 0:33', mix={'level_dbfs': -22.5, 'reverb_db': None, 'lowpass': 4200})
gtr = s.part('guitar', 'harmony', 'fsbs_clean 0:0', mix={'level_dbfs': -28, 'pan': -.35, 'reverb_db': -16, 'highpass': 180})
pad = s.part('pad', 'texture', 'vsco 0:49', mix={'level_dbfs': -31, 'reverb_db': -14, 'highpass': 160})
hand = s.part('hands', 'drums', 'vcsl_world 128:25', mix={'level_dbfs': -26, 'pan': .12, 'reverb_db': -20})
sitar = s.part('sitar', 'melody', 'default 0:104', mix={'level_dbfs': -23.5, 'pan': .25, 'reverb_db': -13, 'highpass': 200})
for b, c in enumerate(CH, 1):
    r = low(c, 2 if ROOT[c] in ('C','D','E') else 1)
    for t, l, v in ((1,.7,96),(1.75,.7,82),(2.5,.45,86),(3.5,.45,80),(4,.4,88),(4.5,.45,78)): bass.note(b, t, r, l, velocity=v)
    for i, p in enumerate(ARP[c]): gtr.note(b, 1 + i * .5, p, .5, velocity=84 if i in (0, 3, 6) else 64)
    pad.chord(b, 1, PAD[c], 4, velocity=58)
    # a slow keherwa-like wheel: low strokes on 1 and the and of 2, answers around them
    for t, k, v in ((1,35,92),(1.5,46,52),(1.75,45,60),(2.5,44,84),(3,46,60),(3.5,35,70),(4,45,78),(4.5,46,56),(4.75,46,48)): hand.note(b, t, k, .25, velocity=v)
    for i in range(8): hand.note(b, 1 + i * .5, 71, .25, velocity=60 if i % 2 else 40)
    if b % 4 == 0: [hand.note(b, 4 + i * .25, 48 - i, .25, velocity=70 + i * 8) for i in range(4)]
for b, ns in ((1,[(3,'A4',.5),(3.5,'D5',1.5)]),(3,[(3,'F5',.5),(3.5,'E5',.5),(4,'D5',1)]),(5,[(3,'A4',.5),(3.5,'D5',1.5)]),(7,[(2.5,'D5',.5),(3,'Bb4',.5),(3.5,'A4',1.5)]),(9,[(3,'D5',.5),(3.5,'F5',1.5)]),(11,[(3,'F5',.5),(3.5,'E5',.5),(4,'D5',1)]),(13,[(2.5,'G4',.5),(3,'Bb4',.5),(3.5,'D5',1.5)]),(15,[(3,'E5',.5),(3.5,'D5',.5),(4,'C5',1)])):
    for t, p, l in ns: sitar.note(b, t, p, l, velocity=82)
# ---- drive: kit, power chords, the hook on brass
kit = s.part('kit', 'drums', 'default 128:0', mix={'level_dbfs': -20, 'reverb_db': -22})
clap = s.part('claps', 'rhythm', 'vcsl_world 128:25', mix={'level_dbfs': -30, 'pan': -.15, 'reverb_db': -14, 'highpass': 300})
dist = s.part('crunch', 'harmony', 'fsbs_dist1 0:0', mix={'level_dbfs': -25, 'pan': -.4, 'reverb_db': -24, 'highpass': 110, 'lowpass': 7000})
dist2 = s.part('crunch_right', 'harmony', 'fsbs_dist1 0:0', mix={'level_dbfs': -26, 'pan': .42, 'reverb_db': -24, 'highpass': 130, 'lowpass': 6400})
brass = s.part('brass', 'melody', 'vsco 0:61', mix={'level_dbfs': -19.5, 'pan': .05, 'reverb_db': -15, 'highpass': 150})
for b, c in enumerate(CH, 1):
    fill = b % 8 == 0
    for t, v in ((1,112),(2.5,100),(3.25 if b % 2 else 3.5,94)): kit.note(b, t, 36, .25, velocity=v)
    for t in (2, 4): kit.note(b, t, 38, .25, velocity=112)
    if b % 4 == 3: kit.note(b, 3.75, 38, .25, velocity=48)
    if not fill:
        for i in range(8): kit.note(b, 1 + i * .5, 42 if not (b % 4 == 0 and i == 7) else 46, .25, velocity=86 if i % 2 == 0 else 62)
    else:
        for i, k in enumerate((50,50,48,48,47,45,43,41)): kit.note(b, 3 + i * .25, k, .25, velocity=88 + i * 4)
    if b in (1, 9): kit.note(b, 1, 49, 2, velocity=104)
    for t in (2, 4): clap.note(b, t, 39, .25, velocity=92)
    r = low(c, 2 if ROOT[c] in ('C','D','E','F','G') else 2); q = pitch_of(r); 
    if ROOT[c] in ('Bb', 'A'): q = pitch_of(low(c, 2))
    for t, l, v in ((1,.7,104),(1.75,.7,96),(2.5,1.2,100),(4,.45,92),(4.5,.45,88)):
        for part in (dist, dist2): part.chord(b, t, [q, q + 7], l, velocity=v)
play(brass, HOOK, 1, 90); play(brass, HOOK, 5, 94, last=2)
for t, p, l in ((1,'Bb4',.75),(1.75,'Bb4',.75),(2.5,'A4',.5),(3,'G4',1),(4,'Bb4',1)): brass.note(7, t, p, l, velocity=94)
for t, p, l in ((1,'A4',1.5),(2.5,'G4',.5),(3,'A4',2)): brass.note(8, t, p, l, velocity=98)
for t, p, l in ((1,'D5',1.5),(2.5,'C5',.5),(3,'Bb4',1),(4,'D5',1)): brass.note(9, t, p, l, velocity=96)
for t, p, l in ((1,'E5',1.5),(2.5,'D5',.5),(3,'C5',1),(4,'G4',1)): brass.note(10, t, p, l, velocity=98)
for t, p, l in ((1,'A4',.75),(1.75,'D5',.75),(2.5,'E5',.5),(3,'F5',1),(4,'D5',1)): brass.note(11, t, p, l, velocity=102)
for t, p, l in ((1,'C5',.75),(1.75,'A4',.75),(2.5,'C5',.5),(3,'F5',2)): brass.note(12, t, p, l, velocity=104)
for t, p, l in ((1,'D5',.75),(1.75,'D5',.75),(2.5,'C5',.5),(3,'D5',1),(4,'G5',1)): brass.note(13, t, p, l, velocity=104)
for t, p, l in ((1,'F5',.75),(1.75,'D5',.75),(2.5,'C5',.5),(3,'Bb4',1),(4,'D5',1)): brass.note(14, t, p, l, velocity=102)
for t, p, l in ((1,'E5',.75),(1.75,'E5',.75),(2.5,'D5',.5),(3,'C5',1),(4,'E5',1)): brass.note(15, t, p, l, velocity=102)
for t, p, l in ((1,'E5',.75),(1.75,'D5',.75),(2.5,'C#5',.5),(3,'E5',2)): brass.note(16, t, p, l, velocity=106)
# ---- tension: the bowler at the top of his mark. Short cellos in sixteenths, a drum in threes, violins shaking above
cel = s.part('cellos', 'rhythm', 'vsco_strings 1:42', mix={'level_dbfs': -24.5, 'pan': .2, 'reverb_db': -18, 'highpass': 60})
vla = s.part('violas', 'rhythm', 'vsco_strings 1:41', mix={'level_dbfs': -26, 'pan': -.2, 'reverb_db': -18, 'highpass': 140})
drum = s.part('war_drum', 'drums', 'default 0:116', keys=(30, 60), mix={'level_dbfs': -22, 'reverb_db': -16})
trem = s.part('shiver', 'texture', 'vsco_strings 0:44', mix={'level_dbfs': -29, 'reverb_db': -12, 'highpass': 260})
CELL = {'Dm':['D3','D3','F3','D3','E3','D3','F3','D3'],'Bb':['D3','D3','F3','D3','Bb2','D3','F3','D3'],'C':['E3','E3','G3','E3','C3','E3','G3','E3'],'Gm':['D3','D3','G3','D3','Bb2','D3','G3','D3'],'A7sus4':['D3','D3','E3','D3','A2','D3','E3','D3'],'F':['C3','C3','F3','C3','A2','C3','F3','C3'],'A7':['C#3','C#3','E3','C#3','A2','C#3','E3','G3']}
HIGH = ['A4','A4','D5','C5','A4','A4','D5','A4','D5','C5','D5','C5','D5','D5','E5','E5']
for b, c in enumerate(CH, 1):
    for h in range(2):
        for i, p in enumerate(CELL[c]):
            on = 1 + h * 2 + i * .25; cel.note(b, on, p, .25, velocity=100 if i in (0, 3, 6) else 70)
            if i in (0, 3, 6): vla.note(b, on, pitch_of(p) + 12, .25, velocity=88)
    for t, v in ((1,110),(1.75,88),(2.5,96),(3,104),(3.75,86),(4.5,94)): drum.note(b, t, 'D2', .5, velocity=v)
    if b % 4 == 0: [drum.note(b, 4 + i * .25, 'D2', .25, velocity=84 + i * 10) for i in (1, 3)]
    trem.note(b, 1, HIGH[b - 1], 4, velocity=72)
# ---- last: the over that decides it. A heartbeat, a clock, one low note, and the hook at half speed on horns
heart = s.part('heartbeat', 'drums', engine='drum_synth', kit={'style': '808', 'decay': .6}, mix={'level_dbfs': -17, 'reverb_db': -20, 'lowpass': 900})
clock = s.part('clock', 'rhythm', 'vcsl_world 128:25', mix={'level_dbfs': -33, 'pan': .3, 'reverb_db': -12})
deep = s.part('deep', 'bass', 'vsco_extra 4:43', mix={'level_dbfs': -26, 'reverb_db': -18})
wire = s.part('wire', 'texture', 'vsco 0:40', mix={'level_dbfs': -33, 'pan': -.3, 'reverb_db': -10, 'highpass': 500})
horn = s.part('horns', 'melody', 'vsco 0:60', mix={'level_dbfs': -21, 'reverb_db': -11})
PED = ['D2','D2','D2','C2','D2','D2','G1','A1','Bb1','C2','D2','F2','G1','Bb1','C2','A1']
for b in range(1, 17):
    for t in (1, 3): heart.note(b, t, 36, .5, velocity=112); heart.note(b, t + .5, 36, .5, velocity=78)
    for i in range(4): clock.note(b, 1 + i, 75, .25, velocity=74 if i % 2 == 0 else 56)
    deep.note(b, 1, pitch_of(PED[b-1]) if pitch_of(PED[b-1]) >= 28 else pitch_of(PED[b-1]) + 12, 4, velocity=80)
    wire.note(b, 1, 'A5' if CH[b-1] not in ('Bb','C','Gm') else {'Bb':'F5','C':'G5','Gm':'D6'}[CH[b-1]], 4, velocity=60)
for b, t, p, l in [(1,1,'A3',1.5),(1,2.5,'A3',1.5),(2,1,'A3',2),(2,3,'D4',2),(3,1,'D4',3),(3,4,'Bb3',1),(4,1,'C4',4),(5,1,'A3',1.5),(5,2.5,'A3',1.5),(6,1,'A3',2),(6,3,'F4',2),(7,1,'D4',2),(7,3,'Bb3',2),(8,1,'A3',4),(9,1,'F4',3),(9,4,'D4',1),(10,1,'E4',3),(10,4,'C4',1),(11,1,'D4',2),(11,3,'F4',2),(12,1,'C4',4),(13,1,'D4',2),(13,3,'G4',2),(14,1,'F4',2),(14,3,'D4',2),(15,1,'E4',4),(16,1,'E4',2),(16,3,'C#4',2)]: horn.note(b, t, p, l, velocity=84)
# ---- fever: on fire. A machine kick, a dhol that never stops, a reed playing the hook, wide saws
kick = s.part('machine', 'drums', engine='drum_synth', kit={'style': '909'}, mix={'level_dbfs': -18, 'reverb_db': None})
dhol = s.part('dhol', 'drums', 'vcsl_world 128:25', mix={'level_dbfs': -23, 'pan': -.1, 'reverb_db': -20})
reed = s.part('reed', 'melody', 'default 0:111', mix={'level_dbfs': -22, 'pan': .1, 'reverb_db': -15, 'highpass': 250, 'eq': [[2800, -2.5]]})
saw = s.part('saws', 'harmony', engine='synth', synth={'preset': 'supersaw_lead'}, mix={'level_dbfs': -28, 'reverb_db': -16, 'highpass': 220, 'lowpass': 9000})
UP = {'Dm':['D4','F4','A4'],'Bb':['D4','F4','Bb4'],'C':['E4','G4','C5'],'Gm':['D4','G4','Bb4'],'A7sus4':['D4','E4','A4'],'F':['C4','F4','A4'],'A7':['C#4','E4','A4']}
for b, c in enumerate(CH, 1):
    for t in (1, 2, 3, 4): kick.note(b, t, 36, .25, velocity=116)
    for t in (2, 4): kick.note(b, t, 39, .25, velocity=96)
    for t in (1.5, 2.5, 3.5, 4.5): kick.note(b, t, 46, .25, velocity=74)
    if b in (1, 9): kick.note(b, 1, 49, 2, velocity=96)
    # bhangra swing: long short, long short, with the low side on 1 and the and of 2
    for t, k, v in ((1,35,112),(1.5,44,78),(1.75,48,64),(2,44,94),(2.5,35,96),(2.75,48,66),(3,44,96),(3.5,44,78),(3.75,48,62),(4,35,104),(4.5,44,90),(4.75,48,72)): dhol.note(b, t, k, .25, velocity=v)
    for t, l in ((1,.6),(1.75,.6),(2.5,.45),(3,.45),(3.5,.45),(4.25,.6)): saw.chord(b, t, UP[c], l, velocity=92)
for b, t, p, l, v in [(b, n.get('on') % 4 + 1, n['pitch'], n['duration'], 92) for n in brass.track['notes'] for b in [int(n['on'] // 4) + 1]]: reed.note(b, t, p, l, velocity=v)
L = {'base':['bass','guitar','pad','hands','sitar'],'drive':['kit','claps','crunch','crunch_right','brass'],'tension':['cellos','violas','war_drum','shiver'],'last':['heartbeat','clock','deep','wire','horns'],'fever':['machine','dhol','reed','saws']}
s.project['loop'] = {'start_bar': 0, 'layers': L}
s.project['mix']['dynamics'] = 'wide'
s.project['plan'] = {'identity': 'One hook in 3+3+2 that a stand could clap, met in five states of the same sixteen bars', 'high_point': {'section': 'climb', 'means': 'the brass goes above the hook for the first time, over the move to F'}}
s.project['style'] = {'primary': 'game/battle'}
words(s, 'match', 'At a gritty ground a seller in suspenders calls papaya over the intercom while a draft lifts the pleats of the umpires\' coats. The tea is lukewarm, a sandwich waits in its paper, a boy tries to inflate a pumpkin-coloured ball, and the captain spreads his field like an octopus, eight arms out, his nostril flaring as the bowler turns.',
  [{'level': 'rhythm', 'what': 'the pleats: three, three and two', 'where': 'hook, guitar, cellos'}, {'level': 'sounds', 'what': 'the seller over the intercom: a two-note sitar call', 'where': 'sitar, every second bar'}, {'level': 'form', 'what': 'the octopus: five arms of one body, layers over the same sixteen bars', 'where': 'loop.layers'}])
s.project['decisions'] = ['sections_alike:field+answer: the sections are one loop the game crossfades by layer; what changes is which layers are heard, so each layer keeps its density.', 'sections_alike:answer+climb: as above.', 'sections_alike:climb+home: as above.', 'highpass:crunch: the bass and the kit hold the lows under the guitars.', 'highpass:crunch_right: as above.', 'style: no entry on the maps is a cricket match; the battle entry is the nearest of the places a game moves between, and the drive comes from rock and bhangra drumming.', 'The layers are heard in changing mixes, so the melody is doubled by the reed in fever on purpose: the game never plays the brass at full level under it.']
done(s, 'match')
