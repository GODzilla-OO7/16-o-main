"""Swaps only the movements inside public/3d/cricketer.bin and leaves every mesh byte as it is. Quick: unchanged clips come from a cache.
python3 clips.py [out.bin]   (run it after merging a cricketer.bin with new meshes, too)"""
import sys, os, json, gzip, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from anims import *
BIN = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../public/3d/cricketer.bin'); OUT = sys.argv[1] if len(sys.argv) > 1 else BIN
u = gzip.decompress(open(BIN, 'rb').read()); n = struct.unpack('<I', u[:4])[0]; H = json.loads(u[4:4 + n]); b = u[4 + n:]
if os.environ.get('ONLY'): CL[:] = [q for q in CL if q.name in os.environ['ONLY'].split(',')]
assert [j[0] for j in H['joints']] == ORDER, 'the skeleton changed: run export.py'
buf = bytearray(b[:min(c[k][0] for c in H['clips'].values() for k in ('q', 'qs', 'root', 'bat') if c.get(k))])
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return [o, int(a.size)]
H['clips'] = write_clips(CL, put); h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = struct.pack('<I', len(h)) + h + bytes(buf); g = gzip.compress(raw, 9, mtime=0); open(OUT, 'wb').write(g)
for c in CL:
    if c.out['err'] > .02: print('reach', c.name, round(c.out['err'], 3))
print('raw', len(raw), 'gz', len(g), 'clips', len(CL))
