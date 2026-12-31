"""Cuts the rendered music for the game: loops with a little of themselves kept at each end, one-shots trimmed, loudness matched to the old set."""
import sys, os, json, subprocess, numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'audio'))
P = HERE; OUT = os.path.join(HERE, '..', '..', 'public', 'audio'); import build as B
SR=44100
def load(path):
    x, r = sf.read(path, always_2d=True)
    if r != SR: from scipy import signal; import math; g=math.gcd(r,SR); x = signal.resample_poly(x, SR//g, r//g, axis=0)
    return x
def lufs(x):
    sf.write('/tmp/l.wav', x, SR, subtype='FLOAT'); o=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i','/tmp/l.wav','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    return float([l for l in o.splitlines() if l.strip().startswith('I:')][-1].split()[1])
def limit(x, ceil=10**(-1.7/20)):
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    p=np.abs(x).max(1); g=np.minimum(1, ceil/np.maximum(p,1e-9)); n=221; g=uniform_filter1d(minimum_filter1d(g, n), n); return x*g[:,None]
def level(x, want):
    x = x*10**((want-lufs(x))/20); 
    for _ in range(3):
        y = limit(x); d = want-lufs(y)
        if abs(d) < .3: break
        x = x*10**(d/20)
    return limit(x)
def loop(path, sec):
    x = load(path); n = round(sec*SR); assert len(x) >= n-3, (path, len(x)/SR, sec); x = x[:n]
    if len(x) < n: x = np.pad(x, ((0, n-len(x)), (0,0)))
    return x
man = json.load(open(OUT+'/manifest.json')); M = 16*4*60/124.138; S=8*4*60/69.231; L=32*4*60/104
J = [('match_base','match/out/layers/base.wav',M,-19.5,96,'D minor',124.138,16),('match_drive','match/out/layers/drive.wav',M,-18.2,96,'D minor',124.138,16),('match_tension','match/out/layers/tension.wav',M,-19.2,96,'D minor',124.138,16),('match_last','match/out/layers/last.wav',M,-18.7,96,'D minor',124.138,16),('fever','match/out/layers/fever.wav',M,-18.2,96,'D minor',124.138,16),('menu','lobby/out/layers/calm.wav',L,-17.5,96,'D major',104,32),('scene_warm','warm/out/loop.wav',S,-19.2,96,'D major',69.231,8),('scene_dark','dark/out/loop.wav',S,-20.2,96,'D minor',69.231,8),('scene_glory','glory/out/loop.wav',S,-16.3,96,'D major',69.231,8)]
only = sys.argv[1:]
for n, f, sec, want, kb, key, bpm, bars in J:
    if only and n not in only: continue
    x = level(loop(f'{P}/{f}', sec), want); man[n] = B.export(n, x, kb, True, False, {'bpm': bpm, 'bars': bars, 'key': key}); print(n, man[n], flush=True)
if not only or 'lobby' in only:
    x = level(loop(P+'/lobby/out/loop.wav', L), -14.0); m = B.export('lobby', x, 112, True, False, {}); print('lobby', m, os.path.getsize(OUT+'/lobby.m4a'))
C = {'four':(2.0,-14.5),'six':(3.8,-13.3),'wicket':(2.6,-14.5),'fifty':(3.4,-14.4),'win':(4.6,-14.6),'lose':(4.2,-17.2),'over':(1.9,-17.3),'open':(3.8,-15.2),'appeal':(1.9,-15.5),'review':(3.7,-16.5),'free':(1.9,-16.5)}
if not only or 'stings' in only:
    y = load(P+'/stings/out/master.wav'); bar = 4*60/124.138
    for i,(n,(sec,want)) in enumerate(C.items()):
        a = round(i*4*bar*SR); x = y[a:a+round(sec*SR)].copy(); k = round(min(.5, sec*.2)*SR); x[-k:] *= np.linspace(1,0,k)[:,None]**1.5; x = level(x, want); man['sting_'+n] = B.export('sting_'+n, x, 96, False, False, {}); print(n, man['sting_'+n])
json.dump(man, open(OUT+'/manifest.json','w'), indent=1)
