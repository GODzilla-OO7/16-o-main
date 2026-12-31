"""Three moods for the stories, on one pulse and length so they can be swapped at a bar."""
from theme import *
T = 69.231
def base(title, folder, brief, ch):
    s = Song(title, bars=8, tempo=T, tail_seconds=6, config=CFG, characters='auto', brief=brief); s.section('first', 4, 'the thought'); s.section('second', 4, 'the thought again, further')
    for i, c in enumerate(ch): s.harmony(i + 1, 1, c)
    s.project['loop'] = {'start_bar': 0}; s.project['style'] = {'primary': 'game/town' if folder == 'warm' else 'game/dungeon' if folder == 'dark' else 'game/overworld'}; words(s, folder); return s
def put(part, rows, v=78):
    for b, t, p, l in rows: part.note(b, t, p, l, velocity=v)
def warm():
    s = base('Tea After Nets', 'warm', 'A quiet talk: friends, family, a kitchen after a match', ['D','Bm','G','A7sus4','D','F#m','G','A'])
    pno = s.part('piano','harmony','piano_salamander 0:0', mix={'level_dbfs':-21,'reverb_db':-15}); gtr = s.part('guitar','harmony','fsbs_clean 0:0', mix={'level_dbfs':-29,'pan':-.35,'reverb_db':-14,'highpass':160})
    cel = s.part('cello','countermelody','vsco_strings 0:42', mix={'level_dbfs':-25,'pan':.2,'reverb_db':-13}); st = s.part('strings','texture','vsco 0:49', mix={'level_dbfs':-29,'reverb_db':-12}); fl = s.part('flute','melody','vsco 0:73', mix={'level_dbfs':-25,'pan':.12,'reverb_db':-12})
    V = [['D3','A3','D4','F#4'],['B2','F#3','B3','D4'],['G2','D3','B3','D4'],['A2','E3','A3','D4'],['D3','A3','D4','F#4'],['C#3','F#3','A3','C#4'],['B2','D3','G3','B3'],['A2','E3','A3','C#4']]
    for b, v in enumerate(V, 1):
        for i, k in enumerate((0,1,2,3,2,1,2,3)): pno.note(b, 1 + i * .5, v[k], .5 if i else 1, velocity=(66,50,54,58,50,46,50,54)[i])
        for t, k in ((1,0),(2.5,2),(4,3)): gtr.note(b, t, pitch_of(v[k]) + 12, 1, velocity=62)
        st.chord(b, 1, [pitch_of(x) for x in v[1:]], 4, velocity=54)
    put(pno, [(1,1,'A4',1.5),(1,2.5,'G4',.5),(1,3,'A4',1),(1,4,'D5',1),(2,1,'C#5',1.5),(2,2.5,'A4',.5),(2,3,'F#4',2),(3,1,'G4',1.5),(3,2.5,'A4',.5),(3,3,'B4',1),(3,4,'D5',1),(4,1,'E5',3)], 74)
    put(fl, [(5,1,'A4',1.5),(5,2.5,'G4',.5),(5,3,'A4',1),(5,4,'F#5',1),(6,1,'E5',1.5),(6,2.5,'C#5',.5),(6,3,'A4',2),(7,1,'B4',1.5),(7,2.5,'D5',.5),(7,3,'G5',2),(8,1,'E5',3)], 72)
    put(cel, [(1,1,'D3',4),(2,1,'B2',4),(3,1,'G2',4),(4,1,'A2',4),(5,1,'F#3',2),(5,3,'D3',2),(6,1,'C#3',2),(6,3,'A3',2),(7,1,'B3',2),(7,3,'G3',2),(8,1,'A3',3)], 68); done(s, 'warm')
def dark():
    s = base('Rain on the Covers', 'dark', 'A threat, a lie found out, a loss: low, close and unfinished', ['Dm','Dm','Bb','Gm','Dm','Eb','Bb','A'])
    pno = s.part('piano','rhythm','piano_salamander 0:0', mix={'level_dbfs':-24,'reverb_db':-12}); low = s.part('basses','bass','vsco_extra 0:43', mix={'level_dbfs':-22,'reverb_db':-16}); cel = s.part('cellos','melody','vsco_strings 0:42', mix={'level_dbfs':-21,'pan':.12,'reverb_db':-13}); tr = s.part('shiver','texture','vsco_strings 0:45', mix={'level_dbfs':-30,'pan':-.25,'reverb_db':-11}); hit = s.part('drum','drums','default 0:116', keys=(30,60), mix={'level_dbfs':-25,'reverb_db':-10}); gl = s.part('glass','texture','vcsl_world 0:92', mix={'level_dbfs':-35,'pan':.35,'reverb_db':-8})
    B = ['D2','D2','Bb1','G1','D2','Eb2','Bb1','A1']; O = {'Dm':['D4','A4'],'Bb':['D4','Bb4'],'Gm':['D4','Bb4'],'Eb':['Eb4','Bb4'],'A':['E4','A4']}; CH = ['Dm','Dm','Bb','Gm','Dm','Eb','Bb','A']; G = ['D5','D5','D5','D5','D5','Eb5','D5','E5']
    for b in range(1, 9):
        q = pitch_of(B[b-1]); low.note(b, 1, q if q >= 28 else q + 12, 4, velocity=74)
        for t, k in ((1.5,0),(2.5,1),(3.5,0),(4.5,1)): pno.note(b, t, O[CH[b-1]][k], .5, velocity=52 if k else 60)
        tr.note(b, 1, O[CH[b-1]][0], 4, velocity=60); hit.note(b, 1, 'D2', 1, velocity=88); hit.note(b, 1.5, 'D2', 1, velocity=62)
        if b % 2 == 0: gl.note(b, 3, G[b-1], 2, velocity=58)
    put(cel, [(1,1,'A3',2),(1,3,'G3',1),(1,4,'A3',1),(2,1,'D4',3),(2,4,'C4',1),(3,1,'Bb3',3),(3,4,'A3',1),(4,1,'G3',4),(5,1,'A3',2),(5,3,'D4',1),(5,4,'F4',1),(6,1,'Eb4',3),(6,4,'D4',1),(7,1,'D4',2),(7,3,'F4',2),(8,1,'E4',2),(8,3,'C#4',2)], 80); done(s, 'dark')
def glory():
    s = base('Carried Off', 'glory', 'The cup, the crowd on the grass, the whole side on one another\'s shoulders', ['D','A','Bm','G','D','F#m','G','A'])
    br = s.part('brass','melody','vsco 0:61', mix={'level_dbfs':-19,'reverb_db':-13}); hn = s.part('horns','countermelody','vsco 0:60', mix={'level_dbfs':-23,'pan':-.2,'reverb_db':-12}); st = s.part('strings','harmony','vsco 0:48', mix={'level_dbfs':-23,'reverb_db':-13}); ah = s.part('voices','texture','vocal_ah 0:52', mix={'level_dbfs':-26,'reverb_db':-10}); bs = s.part('bass','bass','bass_darkblack 0:33', mix={'level_dbfs':-21,'reverb_db':None}); kit = s.part('kit','drums','default 128:0', mix={'level_dbfs':-20,'reverb_db':-16}); tk = s.part('big_drum','drums','default 0:116', keys=(30,60), mix={'level_dbfs':-23,'reverb_db':-13}); be = s.part('bells','texture','iowa_perc 0:9', mix={'level_dbfs':-31,'pan':.3,'reverb_db':-10})
    V = [['A3','D4','F#4'],['A3','C#4','E4'],['B3','D4','F#4'],['B3','D4','G4'],['A3','D4','F#4'],['A3','C#4','F#4'],['B3','D4','G4'],['A3','C#4','E4']]; R = ['D2','C#2','B1','G1','D2','F#1','G1','A1']; W = [['D3','A3'],['E3','A3'],['D3','B3'],['D3','B3'],['F#3','A3'],['F#3','A3'],['G3','B3'],['E3','A3']]
    for b in range(1, 9):
        for h in (1, 3): st.chord(b, h, V[b-1], 2, velocity=82)
        ah.chord(b, 1, W[b-1], 4, velocity=80)
        for i in range(8): bs.note(b, 1 + i * .5, R[b-1], .45, velocity=92 if i % 2 == 0 else 78)
        kit.note(b, 1, 36, .5, velocity=108); kit.note(b, 2.5, 36, .5, velocity=94); kit.note(b, 3, 38, .5, velocity=112)
        for i in range(8): kit.note(b, 1 + i * .5, 51, .5, velocity=80 if i % 2 == 0 else 62)
        if b in (1, 5): kit.note(b, 1, 49, 2, velocity=108)
        for t, v in ((1,108),(2.5,86),(4,80),(4.5,92)): tk.note(b, t, 'D2', .5, velocity=v)
        be.note(b, 1, ['D6','E6','F#6','D6','A6','F#6','G6','E6'][b-1], 2, velocity=84)
    [kit.note(8, 3 + i * .25, k, .25, velocity=84 + i * 5) for i, k in enumerate((47,47,45,45,43,43,41,41))]
    put(br, [(1,1,'A4',.75),(1,1.75,'A4',.75),(1,2.5,'G4',.5),(1,3,'A4',1),(1,4,'D5',1),(2,1,'C#5',.75),(2,1.75,'A4',.75),(2,2.5,'B4',.5),(2,3,'C#5',1),(2,4,'E5',1),(3,1,'D5',.75),(3,1.75,'D5',.75),(3,2.5,'C#5',.5),(3,3,'D5',1),(3,4,'F#5',1),(4,1,'G5',1.5),(4,2.5,'D5',.5),(4,3,'B4',2),(5,1,'A4',.75),(5,1.75,'A4',.75),(5,2.5,'G4',.5),(5,3,'A4',1),(5,4,'F#5',1),(6,1,'E5',.75),(6,1.75,'C#5',.75),(6,2.5,'E5',.5),(6,3,'F#5',2),(7,1,'G5',1.5),(7,2.5,'A5',.5),(7,3,'B5',1),(7,4,'G5',1),(8,1,'A5',1.5),(8,2.5,'G5',.5),(8,3,'E5',2)], 98)
    put(hn, [(1,1,'F#4',2),(1,3,'D4',2),(2,1,'E4',4),(3,1,'F#4',2),(3,3,'B4',2),(4,1,'G4',4),(5,1,'F#4',4),(6,1,'C#4',2),(6,3,'F#4',2),(7,1,'D4',2),(7,3,'G4',2),(8,1,'E4',2),(8,3,'C#4',2)], 86); done(s, 'glory')
warm(); dark(); glory()
