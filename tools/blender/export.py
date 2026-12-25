"""Packs meshes, morphs, skeleton and motion into public/3d/cricketer.bin (gzip) and saves a .blend of the parts."""
import sys, os, json, gzip, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from anims import *; from rig import _D
OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../public/3d'); buf = bytearray(); NM = _D['names']; ix = {n: i for i, n in enumerate(ORDER)}
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return [o, int(a.size)]
def vnorm(V, F):
    n = np.zeros_like(V)
    for f in F:
        for i in range(1, len(f) - 1):
            k = np.cross(V[f[i]] - V[f[0]], V[f[i + 1]] - V[f[0]])
            for q in (f[0], f[i], f[i + 1]): n[q] += k
    # weld normals across duplicated positions
    key = {}; r = np.round(V * 2e4).astype(int)
    for i, k in enumerate(map(tuple, r)): key.setdefault(k, []).append(i)
    l = np.linalg.norm(n, axis=1, keepdims=True); out = n / np.maximum(l, 1e-12)
    out[l[:, 0] < 1e-12] = [0, 1, 0]   # points of collapsed faces: a zero normal would turn into NaN pixels, which bloom spreads into black blocks
    return out
def pack(V, F, UV, W=None, M=None, N=None, A=None):
    n = vnorm(V, F) if N is None else N; seen = {}; vi, uv, idx = [], [], []
    for f, u in zip(F, UV):
        c = []
        for a, b in zip(f, u):
            k = (a, round(b[0] * 8192), round(b[1] * 8192))
            if k not in seen: seen[k] = len(vi); vi.append(a); uv.append(b)
            c.append(seen[k])
        for i in range(1, len(c) - 1): idx += [c[0], c[i], c[i + 1]]
    vi = np.array(vi); uv = np.array(uv); o = dict(n=len(vi), pos=put((V[vi] * 10000).round().astype('<i2')), nor=put((n[vi] * 127).round().astype('i1')), uv=put(((np.stack([uv[:, 0], 1 - uv[:, 1]], 1) + .25) / 1.5 * 65535).clip(0, 65535).round().astype('<u2')), idx=put(np.array(idx, '<u2')))
    if A is not None: o['ax'] = put((A[vi] * 255).clip(0, 255).round().astype('u1'))   # shade, two free coordinates (hair strands, skin warmth), 0 where gear can cover it
    if W is not None:
        w = W[vi]; j = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, j, 1); ww /= ww.sum(1, keepdims=True); q = (ww * 255).round().astype(int); q[:, 0] += 255 - q.sum(1); o['ji'] = put(np.vectorize(lambda a: ix[NM[a]])(j).astype('u1')); o['jw'] = put(q.astype('u1'))
    if M: o['m'] = {k: [float(np.abs(d).max() / 127), put((d[vi] / (np.abs(d).max() / 127)).round().astype('i1'))] for k, d in M.items()}
    return o
H = dict(joints=[[n, ix.get(PAR[n], -1), *(J[n] - (J[PAR[n]] if PAR[n] else 0)).round(5).tolist()] for n in ORDER], parts={k: pack(p['V'], p['F'], p['UV'], p['W'], p.get('M'), A=p.get('A')) for k, p in _D['parts'].items()}, clips={}, eye=_D['eye'].tolist())
# ── Bat: local frame origin = grip, -Y to the toe, +Z the face ──
def loft(rows):
    m = len(rows[0]); V = np.array(rows).reshape(-1, 3); F = []
    for a in range(len(rows) - 1):
        for b in range(m): c = (b + 1) % m; F.append([a * m + b, a * m + c, (a + 1) * m + c, (a + 1) * m + b])
    F.append(list(range(m))[::-1]); F.append([(len(rows) - 1) * m + i for i in range(m)]); return V, F
rows = []; q = np.linspace(0, 2 * np.pi, 12, endpoint=False)
for y, r in ((.135, .010), (.132, .0165), (-.10, .0155), (-.175, .0165)): rows.append([[r * np.sin(a), y, r * np.cos(a) * 1.1] for a in q])
hV, hF = loft(rows); rows = []
for y, w, t, sp in ((-.165, .020, .012, .016), (-.20, .036, .014, .022), (-.225, .054, .015, .026), (-.35, .0545, .016, .034), (-.55, .055, .018, .046), (-.66, .055, .018, .042), (-.725, .054, .016, .026), (-.745, .044, .012, .016)):
    e = .006; rows.append([[-w, y, .010 - e], [-w + e, y, .012], [0, y, .0135], [w - e, y, .012], [w, y, .010 - e], [w, y, .010 - t], [w * .55, y, .008 - t - (sp - t) * .45], [0, y, .010 - sp], [-w * .55, y, .008 - t - (sp - t) * .45], [-w, y, .010 - t]])
bV, bF = loft(rows); fix = lambda V, F: F if sum(np.dot(np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]), V[f].mean(0) - V.mean(0) * [0, 1, 0] - [0, V[f].mean(0)[1] * 0, 0]) for f in F) > 0 else [f[::-1] for f in F]
def facet(V, F):  # crisp edges
    v, f = [], []
    for q_ in F: f.append(list(range(len(v), len(v) + len(q_)))); v += [V[i] for i in q_]
    return np.array(v), f
def outw(V, F):
    c0 = V.mean(0); out = []
    for f in F:
        n = np.cross(V[f[1]] - V[f[0]], V[f[2]] - V[f[0]]); c = V[f].mean(0) - c0; c[1] *= .05; out.append(f if n @ c > 0 or (abs(n[1]) > .9 * np.linalg.norm(n) and n[1] * (V[f].mean(0) - c0)[1] > 0) else f[::-1])
    return out
hF = outw(hV, hF); bF = outw(bV, bF); hU = [np.array([[.03, .5 + (V_[1]) * 1.0] for V_ in hV[f]]) for f in hF]; hN = vnorm(hV, hF); bv, bf_ = facet(bV, bF)
def bu(f):
    p = bv[f]; n = np.cross(p[1] - p[0], p[2] - p[0]); front = n[2] > 0; return np.stack([(.30 if front else .70) + p[:, 0] / .055 * .18 * (1 if front else -1), np.clip((-p[:, 1] - .16) / .60, 0, 1)], 1)
bU = [bu(f) for f in bf_]; H['bat'] = [pack(hV, hF, hU, N=hN), pack(bv, bf_, bU)]
H['clips'] = write_clips(CL, put)
h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = struct.pack('<I', len(h)) + h + bytes(buf); g = gzip.compress(raw, 9); open(OUT + '/cricketer.bin', 'wb').write(g); print('raw', len(raw), 'gz', len(g), 'clips', len(CL))
if '--blend' in sys.argv:
    from bl import *; reset(); 
    for i, (k, p) in enumerate(_D['parts'].items()): o = mesh(k, p['V'], p['F'], mat('Kit', (.7, .7, .75))); o.location.x = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.dirname(os.path.abspath(__file__)) + '/cricketer.blend', compress=True)
