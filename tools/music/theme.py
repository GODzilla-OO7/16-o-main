"""The 16-0 theme and the grooves the whole suite shares. Every note here is written by hand."""
import sys, json, os
sys.path.insert(0, os.path.join(os.environ['MUSIC_SKILL'], 'scripts'))   # github.com/owoevan-dev/music-skill, skills/music-production
from musiclib.builder import Song, pitch_of, name
from musiclib import expression
CFG = os.environ['MUSIC_SKILL_CONFIG']
HERE = os.path.dirname(os.path.abspath(__file__))
# The hook, 3+3+2 then two long notes: four bars, question and answer. (beat in bars, beat, note, length)
HOOK = [(1,1,'A4',.75),(1,1.75,'A4',.75),(1,2.5,'G4',.5),(1,3,'A4',1),(1,4,'D5',1),
        (2,1,'C5',.75),(2,1.75,'A4',.75),(2,2.5,'G4',.5),(2,3,'F4',1),(2,4,'G4',1),
        (3,1,'A4',.75),(3,1.75,'A4',.75),(3,2.5,'G4',.5),(3,3,'A4',1),(3,4,'F5',1),
        (4,1,'E5',.75),(4,1.75,'D5',.75),(4,2.5,'C5',.5),(4,3,'D5',2)]
# The turn: it climbs where the hook circled.
TURN = [(1,1,'F5',1.5),(1,2.5,'E5',.5),(1,3,'D5',1),(1,4,'F5',1),
        (2,1,'G5',1.5),(2,2.5,'F5',.5),(2,3,'E5',1),(2,4,'C5',1),
        (3,1,'D5',.75),(3,1.75,'E5',.75),(3,2.5,'F5',.5),(3,3,'G5',1),(3,4,'A5',1),
        (4,1,'A5',.75),(4,1.75,'G5',.75),(4,2.5,'E5',.5),(4,3,'A5',2)]
def play(part, tune, bar, vel=92, up=0, acc=None, sharp=(), gate=None, last=None):
    """A tune placed at a bar. sharp: note letters raised a semitone (F for D major)."""
    for b, t, p, l in tune:
        if last and b > last: continue
        q = pitch_of(p) + up + (1 if p[0] in sharp else 0)
        v = vel + (8 if t in (1, 4) else 0) - (6 if t == 2.5 else 0)
        part.note(bar + b - 1, t, q, l, velocity=max(1, min(127, v)), gate=gate)
def words(song, folder, whole=None, gives=None):
    a = json.load(open(os.path.join(HERE, folder, 'association.json')))
    if 'words' in a and a['words']:
        song.project['association'] = {'source': 'draw', 'seed': a['seed'], 'words': a['words'], 'whole': whole, 'gives': gives}
    else: song.project['association'] = {'none': a.get('reason') or 'part of the suite'}
def done(song, folder):
    expression.apply(song.project, seed=16)
    print(folder, song.save(os.path.join(HERE, folder, 'song.json')))
def triad(sym, lo=50):
    from musiclib import harmony
    return sym
