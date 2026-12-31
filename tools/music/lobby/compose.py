import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from theme import *
s = Song('Gates Open', bars=32, tempo=104, tail_seconds=5, config=CFG, characters='auto', brief='The menu of a cricket game: the ground filling up before a night match. Bright, unhurried, wearable for a long time')
for n, i in (('gates','the ground fills: hand drums, guitar, a sitar calling'),('hook','the band comes in with the hook'),('walk','the walk round the boundary: strings lead, the band thins'),('lights','the lights come on: the hook with its answer above it')): s.section(n, 8, i)
CH = ['D','D','C','G','D','Bm','G','A7sus4','D','C','Bm','G','D','C','G','A','Bm','G','D','A','Bm','G','Em','A7sus4','D','C','Bm','G','D','C','G','A']
for i, c in enumerate(CH): s.harmony(i + 1, 1, c)
R = {'D':'D2','C':'C2','G':'G1','Bm':'B1','A':'A1','A7sus4':'A1','Em':'E2'}
ARP = {'D':['D4','A4','D5','F#5','A4','E5','D5','A4'],'C':['E4','G4','C5','E5','G4','D5','C5','G4'],'G':['D4','G4','B4','D5','G4','A4','B4','G4'],'Bm':['D4','F#4','B4','D5','F#4','C#5','B4','F#4'],'A':['E4','A4','C#5','E5','A4','B4','C#5','A4'],'A7sus4':['E4','A4','D5','E5','A4','G4','D5','A4'],'Em':['E4','G4','B4','E5','G4','F#4','B4','G4']}
PAD = {'D':['D3','A3','D4','F#4'],'C':['E3','G3','C4','E4'],'G':['D3','B3','D4','G4'],'Bm':['D3','B3','D4','F#4'],'A':['E3','A3','C#4','E4'],'A7sus4':['E3','A3','D4','G4'],'Em':['E3','B3','E4','G4']}
bass = s.part('bass','bass','bass_darkblack 0:33', mix={'level_dbfs':-22,'reverb_db':None,'lowpass':4500})
gtr = s.part('guitar','harmony','fsbs_clean 0:0', mix={'level_dbfs':-27.5,'pan':-.32,'reverb_db':-16,'highpass':170})
hand = s.part('hands','drums','vcsl_world 128:25', mix={'level_dbfs':-23,'pan':.15,'reverb_db':-19})
sitar = s.part('sitar','melody','default 0:104', mix={'level_dbfs':-20.5,'pan':.22,'reverb_db':-13,'highpass':200})
pad = s.part('pad','texture','vsco 0:49', mix={'level_dbfs':-29,'reverb_db':-13})
kit = s.part('kit','drums','default 128:0', mix={'level_dbfs':-19.5,'reverb_db':-21,'eq':[[9000,2.5]]})
clap = s.part('claps','rhythm','vcsl_world 128:25', mix={'level_dbfs':-29,'pan':-.12,'reverb_db':-14,'highpass':300})
brass = s.part('brass','melody','vsco 0:61', mix={'level_dbfs':-18.5,'reverb_db':-15,'highpass':150})
vln = s.part('violins','melody','vsco_strings 0:40', mix={'level_dbfs':-21.5,'pan':-.18,'reverb_db':-13,'highpass':180})
rock = s.part('crunch','harmony','fsbs_dist1 0:0', mix={'level_dbfs':-27,'pan':.38,'reverb_db':-22,'highpass':110,'lowpass':6500})
bell = s.part('bells','countermelody','iowa_perc 0:9', mix={'level_dbfs':-32,'pan':.35,'reverb_db':-11})
for b, c in enumerate(CH, 1):
    r = R[c]; thin = 17 <= b <= 24
    for t, l, v in (((1,1.4,92),(2.5,.45,80),(3,1.4,86),(4.5,.45,76)) if thin or b <= 8 else ((1,.7,96),(1.75,.7,84),(2.5,.45,88),(3,.9,90),(4,.45,86),(4.5,.45,82))): bass.note(b, t, r, l, velocity=v)
    for i, p in enumerate(ARP[c]): gtr.note(b, 1 + i * .5, p, .5, velocity=86 if i in (0,3,6) else 66)
    pad.chord(b, 1, PAD[c], 4, velocity=60)
    for t, k, v in ((1,35,90),(1.75,45,62),(2.5,44,84),(3,46,58),(3.5,35,74),(4,45,80),(4.5,46,60),(4.75,46,48)): hand.note(b, t, k, .25, velocity=v)
    for i in range(8): hand.note(b, 1 + i * .5, 71, .25, velocity=62 if i % 2 else 42)
    if b % 8 == 0: [hand.note(b, 3 + i * .25, (48,47,46,45,44,44,35,44)[i], .25, velocity=70 + i * 6) for i in range(8)]
    if 9 <= b <= 16 or b >= 25:
        for t, v in ((1,108),(2.5,96),(3.5 if b % 2 else 3.25,90)): kit.note(b, t, 36, .25, velocity=v)
        for t in (2,4): kit.note(b, t, 38, .25, velocity=106); clap.note(b, t, 39, .25, velocity=92)
        for i in range(8): kit.note(b, 1 + i * .5, 46 if b % 4 == 0 and i == 7 else 42, .25, velocity=84 if i % 2 == 0 else 60)
        if b in (9, 25): kit.note(b, 1, 49, 2, velocity=100)
        q = pitch_of(r); q = q + 12 if q < 40 and c not in ('C','D') else q
        if c in ('D','C'): q = pitch_of(r)
        for t, l in ((1,1.4),(2.5,.45),(3,.9),(4,.9)): rock.chord(b, t, [q, q + 7], l, velocity=92)
    if thin:
        for t in (2,4): clap.note(b, t, 39, .25, velocity=70)
        kit.note(b, 1, 36, .25, velocity=88); kit.note(b, 3, 37, .25, velocity=70)
    if b in (8, 24): [kit.note(b, 3 + i * .25, k, .25, velocity=74 + i * 5) for i, k in enumerate((47,47,45,45,43,43,41,41))]
for b, ns in ((1,[(3,'A4',.5),(3.5,'D5',1.5)]),(2,[(2.5,'E5',.5),(3,'F#5',.5),(3.5,'D5',1.5)]),(3,[(3,'E5',.5),(3.5,'C5',1.5)]),(4,[(2.5,'D5',.5),(3,'B4',.5),(3.5,'G4',1.5)]),(5,[(3,'A4',.5),(3.5,'D5',1.5)]),(6,[(2.5,'F#5',.5),(3,'E5',.5),(3.5,'D5',1.5)]),(7,[(3,'B4',.5),(3.5,'D5',1.5)]),(8,[(1,'E5',1),(2,'D5',2)]),(12,[(3.5,'B4',.5),(4,'D5',1)]),(16,[(3.5,'C#5',.5),(4,'E5',1)]),(18,[(3.5,'D5',.5),(4,'G5',1)]),(20,[(3.5,'E5',.5),(4,'C#5',1)]),(22,[(3.5,'D5',.5),(4,'B4',1)]),(28,[(3.5,'B4',.5),(4,'D5',1)]),(32,[(3.5,'C#5',.5),(4,'E5',1)])):
    for t, p, l in ns: sitar.note(b, t, p, l, velocity=84)
def hook(part, b0, vel):
    play(part, HOOK, b0, vel, sharp=('F',), last=3)
    for t, p, l in ((1,'E5',.75),(1.75,'D5',.75),(2.5,'B4',.5),(3,'D5',2)): part.note(b0 + 3, t, p, l, velocity=vel)
hook(brass, 9, 88)
for b, ns in ((13,[(1,'A4',.75),(1.75,'A4',.75),(2.5,'G4',.5),(3,'A4',1),(4,'D5',1)]),(14,[(1,'E5',.75),(1.75,'C5',.75),(2.5,'D5',.5),(3,'E5',1),(4,'G5',1)]),(15,[(1,'D5',.75),(1.75,'B4',.75),(2.5,'A4',.5),(3,'B4',1),(4,'D5',1)]),(16,[(1,'C#5',1.5),(2.5,'B4',.5),(3,'A4',1)])):
    for t, p, l in ns: brass.note(b, t, p, l, velocity=92)
for b, ns in ((17,[(1,'F#5',3),(4,'E5',1)]),(18,[(1,'D5',3),(4,'B4',1)]),(19,[(1,'A4',2),(3,'D5',2)]),(20,[(1,'E5',4)]),(21,[(1,'F#5',2),(3,'B5',2)]),(22,[(1,'A5',1),(2,'G5',3)]),(23,[(1,'E5',2),(3,'G5',1),(4,'F#5',1)]),(24,[(1,'E5',3)])):
    for t, p, l in ns: vln.note(b, t, p, l, velocity=82)
hook(brass, 25, 94)
for b, ns in ((29,[(1,'A4',.75),(1.75,'A4',.75),(2.5,'G4',.5),(3,'A4',1),(4,'F#5',1)]),(30,[(1,'G5',.75),(1.75,'E5',.75),(2.5,'D5',.5),(3,'E5',1),(4,'G5',1)]),(31,[(1,'B5',1.5),(2.5,'A5',.5),(3,'G5',1),(4,'D5',1)]),(32,[(1,'E5',1.5),(2.5,'D5',.5),(3,'E5',1)])):
    for t, p, l in ns: brass.note(b, t, p, l, velocity=98)
# above the last hook, violins hold the long line the walk began with
for b, p, l in ((25,'F#5',4),(26,'E5',4),(27,'D5',4),(28,'B4',4),(29,'F#5',4),(30,'G5',4),(31,'D6',4),(32,'C#6',3)): vln.note(b, 1, p, l, velocity=78)
for b, p in ((9,'D6'),(11,'F#6'),(13,'D6'),(15,'B5'),(25,'D6'),(26,'G5'),(27,'F#6'),(28,'D6'),(29,'A6'),(30,'E6'),(31,'B6'),(32,'E6')): bell.note(b, 1, p, 2, velocity=80)
s.project['mix']['dynamics'] = 'wide'
s.project['loop'] = {'start_bar': 0, 'layers': {'calm': ['bass','guitar','hands','sitar','pad'], 'band': ['kit','claps','brass','violins','crunch','bells']}}
s.project['style'] = {'primary': 'game/town', 'borrow': {'timbre': 'rock/stadium-rock'}} if False else {'primary': 'game/town'}
s.project['plan'] = {'identity': 'The same clapping hook as the match, in daylight: D with a flat seventh', 'high_point': {'section': 'lights', 'means': 'the violins hold the walk\'s line over the hook'}, 'sections': [{'section':'gates','leads':'sitar'},{'section':'hook','leads':'brass','dynamics':'louder'},{'section':'walk','leads':'violins','dynamics':'softer'},{'section':'lights','leads':'brass','dynamics':'louder'}]}
words(s, 'lobby', 'The gates open. Kebab smoke and toffee on the air, a cat purrs on a trivet by the tea stall and its tail knocks a telephone off the hook; a father lifts a child from a highchair to see over the rail, brushing lint from a cap somebody embroidered. The roller drags like sandpaper, the scoreboard surfaces like a submarine, and when the lights come on an owl leaves the stand.',
  [{'level':'form','what':'the evening in order: gates, band, a walk round the rope, lights','where':'the four sections'},{'level':'sounds','what':'the sandpaper roller: a soft shaker that never stops','where':'hands'},{'level':'melody','what':'the owl leaving the stand: the violins rise to D6 in the last hook','where':'violins, bars 25-32'}])
s.project['decisions'] = ['style: a menu is none of the places on the maps; the town, whose periods come to rest, is the nearest to a place a player stays in.']
done(s, 'lobby')
