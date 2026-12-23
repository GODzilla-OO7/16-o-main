"""Builds the cricketer: body, kit, equipment. Exports a parts blend used by anims.py / export.
All parts share one 53-bone skeleton and one texture atlas."""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, bmesh
from scipy.spatial import cKDTree
from mathutils import noise, Vector
from human import Human, grp
from bl import *
WORK = os.environ.get('WORK', '/home/claude/work')
H = Human(); V0, W0, N = H.V, H.W, H.names
B = H.bones
j = lambda n: B[n]['head']
bid = {n: i for i, n in enumerate(N)}

# ── Atlas ────────────────────────────────────────────────────────────────
CELL = dict(skin=0, hair=1, shoe=2, sole=3, cap=4, cap2=5, collar=6, belt=7, eye=8, helmet=9, grille=10, pad=11, strap=12, glove=13, glove2=14, beard=15)
def cell_uv(c, a=.5, b=.5):
    i = CELL[c]; return (.92 + .04 * (i // 8) + .04 * (.08 + .84 * a), .5 + .0625 * (i % 8) + .0625 * (.08 + .84 * b))
def ang(x, z): return np.arctan2(x, z)
def uv_jersey(p, c):          # one continuous cylinder: front centred at u=.25, back at u=.75
    t = ang(p[:, 0] / 1.35, p[:, 2] + .01); tc = ang(c[0] / 1.35, c[2] + .01)
    t = np.where(t - tc > np.pi, t - 2 * np.pi, np.where(tc - t > np.pi, t + 2 * np.pi, t))
    return np.stack([.25 + t / (2 * np.pi), np.clip((1.56 - p[:, 1]) / (1.56 - .87), .004, .996) * .5], 1)
def uv_limb(p, c, a, b, box, lo=-.05, hi=1.05):
    d = b - a; L = np.linalg.norm(d); d = d / L
    f = np.array([0, 0, 1.]); f -= d * f.dot(d); f /= np.linalg.norm(f); s = np.cross(f, d)
    def th(q): return np.arctan2((q - a) @ s, (q - a) @ f)
    t, tc = th(p), th(c); t = np.where(t - tc > np.pi, t - 2 * np.pi, np.where(tc - t > np.pi, t + 2 * np.pi, t))
    k = ((p - a) @ d / L - lo) / (hi - lo)
    u = np.clip(t / (2 * np.pi) + .5, .01, .99); v = np.clip(k, .01, .99)
    return np.stack([box[0] + u * (box[2] - box[0]), box[1] + v * (box[3] - box[1])], 1)
FACEBOX = (.5, .5, .92, 1.)
def uv_face(p, c):
    t = ang(p[:, 0], p[:, 2] - .035); tc = ang(c[0], c[2] - .035)
    t = np.where(t - tc > np.pi, t - 2 * np.pi, np.where(tc - t > np.pi, t + 2 * np.pi, t))
    a = np.minimum(np.abs(t) / np.pi, 1); f = np.sign(t) * 3 * a / (1 + 2 * a)
    return np.stack([.71 + .207 * f, 1 - np.clip((p[:, 1] - 1.47) / (1.835 - 1.47), .005, .995) * .5], 1)
def uv_cell(c):
    return lambda p, cc: np.tile(cell_uv(c), (len(p), 1))

# ── Mesh utilities (numpy, glTF space) ───────────────────────────────────
def compact(V, F, W):
    used = np.unique(np.concatenate([np.asarray(f) for f in F])); m = -np.ones(len(V), int); m[used] = np.arange(len(used))
    return V[used].copy(), [[int(m[i]) for i in f] for f in F], W[used].copy()
def normals(V, F):
    n = np.zeros_like(V)
    for f in F:
        a, b, c = V[f[0]], V[f[1]], V[f[-1]]; k = np.cross(b - a, c - a)
        for i in f: n[i] += k
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def neighbours(nv, F):
    from scipy.sparse import coo_matrix
    r, c = [], []
    for f in F:
        for a, b in zip(f, list(f[1:]) + [f[0]]): r += [a, b]; c += [b, a]
    m = coo_matrix((np.ones(len(r)), (r, c)), shape=(nv, nv)).tocsr(); m.data[:] = 1
    return m
def smooth(V, F, it, k=.5, w=None):
    m = neighbours(len(V), F); d = np.asarray(m.sum(1)).ravel()[:, None]
    for _ in range(it):
        L = (m @ V) / d - V; V = V + k * L * (1 if w is None else w[:, None])
    return V
def nearest_w(V):
    d, i = cKDTree(V0[:18002]).query(V, k=5); k = 1 / (d + 1e-4); k /= k.sum(1, keepdims=True)
    return (W0[i] * k[..., None]).sum(1)
def only(n, bones):
    w = np.zeros((n, len(N)))
    for b, v in bones.items(): w[:, bid[b]] = v
    return w
def fbm(p, s, o=3):
    return np.array([noise.fractal(Vector(q * s), 1., 2., o, noise_basis='PERLIN_ORIGINAL') for q in p])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class Part:
    def __init__(s, V, F, W, uv, name): s.V, s.F, s.W, s.uv, s.name = np.asarray(V, float), [list(map(int, f)) for f in F], W, uv, name
    def obj(s, name=None):
        o = mesh(name or s.name, s.V, s.F, MAT); w = s.W
        for b in range(len(N)):
            idx = np.nonzero(w[:, b] > .004)[0]
            if len(idx):
                g = o.vertex_groups.new(name=N[b])
                for i in idx: g.add([int(i)], float(w[i, b]), 'REPLACE')
        return o
def read(o, name, uv):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh()
    V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', V); V = b2g(V.reshape(-1, 3))
    F = [list(p.vertices) for p in me.polygons]; W = np.zeros((len(V), len(N))); gn = {g.index: bid[g.name] for g in o.vertex_groups}
    for v in me.vertices:
        for g in v.groups: W[v.index, gn[g.group]] = g.weight
    e.to_mesh_clear(); W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
    bpy.data.objects.remove(o); return Part(V, F, W, uv, name)
def modify(p, *mods):
    o = p.obj('_tmp')
    for typ, kw in mods:
        m = o.modifiers.new(typ, typ)
        for k, v in kw.items(): setattr(m, k, v)
    bpy.context.view_layer.update(); return read(o, p.name, p.uv)
def subdiv(p, n): return modify(p, ('SUBSURF', dict(levels=n, render_levels=n)))
def decim(p, tris):
    t = sum(len(f) - 2 for f in p.F); return p if t <= tris else modify(p, ('DECIMATE', dict(ratio=tris / t, use_collapse_triangulate=True)))
def cut(p, co, no, pick=None):  # keep the side the normal points away from
    o = p.obj('_cut'); bm = bmesh.new(); bm.from_mesh(o.data)
    if pick:
        fs = [f for f in bm.faces if pick(b2g(np.array(f.calc_center_median()[:])))]; g = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
    else: g = bm.verts[:] + bm.edges[:] + bm.faces[:]
    bmesh.ops.bisect_plane(bm, geom=g, dist=1e-5, plane_co=Vector(g2b(co)), plane_no=Vector(g2b(no)), clear_outer=True)
    bm.to_mesh(o.data); bm.free(); return read(o, p.name, p.uv)
def rim(p, pick, inset, depth_dir=None):
    """Turn cloth edges inwards so hems look thick."""
    cnt = {}
    for f in p.F:
        for a, b in zip(f, f[1:] + [f[0]]): cnt[(a, b)] = 1
    V, W, F = [*p.V], [*p.W], [*p.F]; new = {}; nn = normals(p.V, p.F)
    for (a, b) in list(cnt):
        if (b, a) in cnt or not (pick(p.V[a]) and pick(p.V[b])): continue
        for i in (a, b):
            if i not in new: new[i] = len(V); V.append(p.V[i] - nn[i] * inset + (0 if depth_dir is None else depth_dir)); W.append(p.W[i])
        F.append([b, a, new[a], new[b]])
    return Part(np.array(V), F, np.array(W), p.uv, p.name)
def grid(P, closed_u=False):
    n, m = P.shape[:2]; F = []
    for a in range(n - 1):
        for b in range(m if closed_u else m - 1): c = (b + 1) % m; F.append([a * m + b, a * m + c, (a + 1) * m + c, (a + 1) * m + b])
    return P.reshape(-1, 3), F
def flip(F): return [f[::-1] for f in F]
def tube(path, r, k=6, closed=False):
    path = np.asarray(path, float); n = len(path); R = []
    for i in range(n):
        t = path[(i + 1) % n if closed else min(i + 1, n - 1)] - path[(i - 1) % n if closed else max(i - 1, 0)]; t /= np.linalg.norm(t)
        a = np.cross(t, [0, 1, 0.01]); a /= np.linalg.norm(a); b = np.cross(t, a)
        R.append([path[i] + r * (a * math.cos(q) + b * math.sin(q)) for q in np.linspace(0, 2 * np.pi, k, endpoint=False)])
    if closed: R.append(R[0])
    v, f = grid(np.array(R), True); return v, flip(f)
def merge(parts):   # [(V,F,W,cell)]
    V, F, W, C, o = [], [], [], [], 0
    for v, f, w, c in parts: V.append(v); F += [[i + o for i in q] for q in f]; W.append(w); C += [c] * len(f); o += len(v)
    return np.concatenate(V), F, np.concatenate(W), C

# ── Body skin ────────────────────────────────────────────────────────────
reset(); MAT = mat('Kit', (.8, .8, .8))
body = [f for f in H.F if max(f) < 13380]; tights = [f for f in H.F if min(f) >= 15328 and max(f) <= 18001]
cen = lambda f: V0[f].mean(0)
def proj(p, a, b): d = b - a; return (p - a) @ d / (d @ d)
hw = H.wof('head', 'neck_01')
headF = [f for f in body if hw[f].mean() > .3 and cen(f)[1] > 1.47 and abs(cen(f)[0]) < .17]
def side(n, s): return j(n + ('_l' if s > 0 else '_r'))
def armF(s):
    a, b = side('upperarm', s), side('lowerarm', s)
    return [f for f in body if cen(f)[0] * s > .25 and proj(cen(f), a, b) > .42]
def visible(F, V):   # drop the mouth bag and eye sockets: nobody can see them
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromPolygons([tuple(v) for v in V], F); rs = np.random.RandomState(0); D = rs.normal(size=(60, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); out = []
    for f in F:
        p = V[f]; n = np.cross(p[1] - p[0], p[-1] - p[0]); n /= np.linalg.norm(n) + 1e-12; c = p.mean(0) + n * .0006
        if sum(t.ray_cast(Vector(c), Vector(d), .5)[0] is None for d in D if d @ n > .1) >= 2: out.append(f)
    return out
_all = headF; headF = visible(headF, V0[:13380]); _k = {tuple(f) for f in headF}; headF += [f for f in _all if tuple(f) not in _k and cen(f)[1] > 1.70 and cen(f)[2] < .06 and np.linalg.norm(cen(f) - [0, 1.735, .037]) > .07]
head = Part(*compact(V0, headF, W0), uv_face, 'head')
WR = {s: (side('hand', s), side('lowerarm', s)) for s in (1, -1)}
def arm_uv(p, c):   # forearms have their own colour cell so players can wear long sleeves
    w, e = WR[1 if c[0] > 0 else -1]; return np.tile(cell_uv('belt' if proj(c, w, e) > .06 else 'skin'), (len(p), 1))
arms = Part(*compact(V0, armF(1) + armF(-1), W0), arm_uv, 'arms')

# ── Jersey ───────────────────────────────────────────────────────────────
HEM = .905
T = Part(*compact(V0, tights, W0), None, 'suit')
je = cut(T, np.array([0, HEM, 0]), np.array([0, -1., 0])); je = cut(je, np.array([0, 1.548, 0]), np.array([0, 1., .45]))
for s in (1, -1):
    a, b = side('upperarm', s), side('lowerarm', s); je = cut(je, a + (b - a) * .72, (b - a), lambda c, s=s: c[0] * s > .24)
armw = lambda p: p.W[:, [bid['upperarm_l'], bid['upperarm_r'], bid['lowerarm_l'], bid['lowerarm_r']]].sum(1)
je = subdiv(je, 1)
aw = armw(je); y = je.V[:, 1]
je.V = smooth(je.V, je.F, 14, .5, ss(1.49, 1.41, y))
ta = np.array([proj(p, side('upperarm', 1 if p[0] > 0 else -1), side('lowerarm', 1 if p[0] > 0 else -1)) for p in je.V])
off = .012 + .020 * ss(1.30, 1.05, y) + .012 * ss(1.0, .9, y); off = off * (1 - aw) + aw * (.014 + .026 * ss(.1, .7, ta))
off *= ss(1.55, 1.46, y) * .6 + .4
je.V = je.V + normals(je.V, je.F) * off[:, None]; je.V = smooth(je.V, je.F, 4, .4, ss(1.50, 1.42, y))
def jersey_uv(p, c):
    s = 1 if c[0] > 0 else -1; a, b = side('upperarm', s), side('lowerarm', s)
    if abs(c[0]) > .205 and proj(c, a, b) > .02 : return uv_limb(p, c, a, b, (0, .5, .25, .72) if s > 0 else (.25, .5, .5, .72), -.15, .78)
    return uv_jersey(p, c)
je.uv = jersey_uv; je.name = 'jersey'

# ── Trousers ─────────────────────────────────────────────────────────────
tr = cut(T, np.array([0, 1.02, 0]), np.array([0, 1., 0])); tr = cut(tr, np.array([0, .062, 0]), np.array([0, -1., 0])); tr = subdiv(tr, 1)
y = tr.V[:, 1]; tr.V = smooth(tr.V, tr.F, 12, .5, ss(1.0, .92, y))
inner = np.clip(1 - np.abs(tr.V[:, 0]) / .06, 0, 1) * ss(.70, .85, y)
off = (.012 + .012 * ss(.95, .6, y) + .004 * ss(.45, .10, y)) * (1 - .15 * inner) + .010 * inner
tr.V = tr.V + normals(tr.V, tr.F) * off[:, None]
def trouser_uv(p, c):
    s = 1 if c[0] > 0 else -1; hip = np.array([.105 * s, 1.03, 0]); ank = np.array([.205 * s, .05, .02])
    return uv_limb(p, c, hip, ank, (0, .72, .25, 1) if s > 0 else (.25, .72, .5, 1), 0, 1)
tr.uv = trouser_uv; tr.name = 'trousers'

# ── Shoes: voxel-fused feet with a flat sole ─────────────────────────────
def shoe(s):
    F = [f for f in body if cen(f)[1] < .125 and cen(f)[0] * s > 0]; v, f, w = compact(V0, F, W0)
    v = v + normals(v, f) * .010; ank = side('foot', s)
    p = Part(v, f, w, None, 'shoe'); o = p.obj('_s'); m = o.modifiers.new('S', 'SOLIDIFY'); m.thickness = .012; m = o.modifiers.new('R', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0055
    dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh(); v = b2g(np.array([q.co[:] for q in me.vertices])); f = [list(q.vertices) for q in me.polygons]; bpy.data.objects.remove(o)
    v = smooth(v, f, 14, .5); v = v + normals(v, f) * .005
    v[:, 1] = np.where(v[:, 1] < .022, np.maximum(-.004, v[:, 1] * .0 - .004) + np.clip(v[:, 1], 0, .022) * 1.0, v[:, 1])
    tip = ss(.17, .26, v[:, 2]); v[:, 1] += tip * .008
    return v, f, nearest_w(v)
sh = [shoe(1), shoe(-1)]; v, f, w, _ = merge([(*x, 0) for x in sh])
shoes = Part(v, f, w, lambda p, c: np.tile(cell_uv('sole' if c[1] < .017 or (c[1] < .06 and c[2] < -.0 and .035 < c[1]) else 'shoe'), (len(p), 1)), 'shoes')

# ── Collar + placket ─────────────────────────────────────────────────────
def collar():
    E = {}
    for f in je.F:
        for a, b in zip(f, f[1:] + [f[0]]): E[(a, b)] = 1
    loop = np.array([je.V[a] for a, b in E if (b, a) not in E and je.V[a][1] > 1.47 and abs(je.V[a][0]) < .13])
    c = loop.mean(0); t = np.arctan2(loop[:, 0], loop[:, 2] - c[2]); o = np.argsort(t); q = np.linspace(.10, 2 * np.pi - .10, 45); q = (q + np.pi) % (2 * np.pi) - np.pi
    P0 = np.stack([np.interp(q, np.concatenate([t[o] - 2 * np.pi, t[o], t[o] + 2 * np.pi]), np.tile(loop[o][:, i], 3)) for i in range(3)], 1)
    n = P0 - c; n[:, 1] = 0; n /= np.linalg.norm(n, axis=1, keepdims=True); fr = np.clip(np.cos(q), 0, 1)[:, None]; P = []
    for dr, dy in [(.004, -.034), (.000, .012), (.000, .027), (.005, .030), (.010, .024), (.016, .006), (.021, -.006), (.018, -.009)]:
        out = max(0, dr) / .03; P.append(P0 + n * (dr + .002) + np.array([0, 1, 0]) * (dy - .020 * fr ** 6 * out) + n * .006 * fr * out)
    v, f = grid(np.array(P)); return v, f, nearest_w(v)
cv, cf, cw = collar()
collar_p = Part(cv, cf, cw, uv_cell('collar'), 'collar')

# ── Eyes ─────────────────────────────────────────────────────────────────
def eyes():
    out = []
    for g in ('helper-l-eye', 'helper-r-eye'):
        s = set(grp(g).tolist()); out.append(compact(V0, [f for f in H.F if set(f) <= s], W0))
    plug = np.array([[-.03, 1.636, .118], [.03, 1.636, .118], [.03, 1.652, .118], [-.03, 1.652, .118]]); v, f, w, _ = merge([(*x, 0) for x in out] + [(plug, [[0, 1, 2, 3]], out[0][2][:4], 0)]); w = only(len(v), {'head': 1})
    cs = [x[0].mean(0) for x in out]; r = np.ptp(out[0][0][:, 1]) / 2
    def uv(p, c):
        if c[1] < 1.66: return np.tile(cell_uv('beard'), (len(p), 1))
        k = cs[0] if c[0] > 0 else cs[1]; q = (p - k) / r
        return np.array([cell_uv('eye', np.clip(.5 + .5 * a[0], 0, 1), np.clip(.5 - .5 * a[1], 0, 1)) for a in q])
    return Part(v, f, w, uv, 'eyes')
eye = eyes(); EYE_L = eye.V[eye.V[:, 0] > 0].mean(0)

# ── Hair, beard, caps from the scalp ─────────────────────────────────────
hV = head.V; hn = normals(hV, head.F)
def hairline(p):   # >0 inside hair
    x, y, z = p.T; f = ss(.02, .10, z)
    line = (1.768 + .012 * np.cos(x * 40)) * f + (1.635 + .045 * ss(-.03, .03, z)) * (1 - f)
    side_ = np.where((z > .035) & (z < .085), 1.712 + (z - .035) * 1.1, line); ear = (np.abs(x) > .066) & (y < 1.735) & (z > -.005) & (z < .05)
    return np.where(ear, -1, y - np.where(np.abs(x) > .055, np.maximum(line, side_), line))
def shell(pick, thick, name, cell, it=2, sink=.006, sub=1):
    """Surface grown off the skin; it dives under the skin past its edge so the outline is smooth."""
    k = pick(hV); F = [f for f in head.F if max(k[f]) > -.004]; v, f, w = compact(np.concatenate([hV, hn, k[:, None]], 1), F, head.W)
    p = subdiv(Part(v[:, :3], f, only(len(v), {'head': 1}), uv_cell(cell), name), sub); d, i = cKDTree(hV).query(p.V, k=3); wt = 1 / (d + 1e-5); wt /= wt.sum(1, keepdims=True)
    n = (hn[i] * wt[..., None]).sum(1); kk = pick(p.V); kk = smooth(np.stack([kk] * 3, 1), p.F, 2)[:, 0]
    e = ss(-.002, .012, kk); p.V = p.V + n * (-sink * (1 - e) + e * thick(p.V, kk))[:, None]; p.V = smooth(p.V, p.F, it, .35); return p
def nz(v, s, o=2): return fbm(v, s, o)
def add(p, extra, name):
    v, f, w, c = merge([(p.V, p.F, p.W, 'h')] + extra); return Part(v, f, w, p.uv, name)
rec = lambda p: hairline(p) - .030 * ss(.0, .06, p[:, 2]) * (1 - .55 * np.exp(-(p[:, 0] / .018) ** 2))
top_ = lambda v: ss(1.76, 1.82, v[:, 1]); fr_ = lambda v: ss(.0, .10, v[:, 2])
HAIR = {}
HAIR['buzz'] = shell(hairline, lambda v, k: .0025 + 0 * k, 'x', 'hair')
HAIR['short'] = shell(hairline, lambda v, k: .009 + .009 * top_(v) + .003 * nz(v, 55), 'x', 'hair')
HAIR['receding'] = shell(rec, lambda v, k: .004 + .005 * top_(v) + .003 * nz(v, 55), 'x', 'hair')
HAIR['side'] = shell(hairline, lambda v, k: .009 + .018 * top_(v) * ss(-.045, .02, v[:, 0]) - .006 * np.exp(-((v[:, 0] + .038) / .006) ** 2) * top_(v) + .003 * nz(v * [1, 1, .3], 90), 'x', 'hair')
HAIR['quiff'] = shell(hairline, lambda v, k: .010 + (.018 + .026 * fr_(v)) * top_(v) + .006 * nz(v * [1.6, .5, .5], 60), 'x', 'hair')
HAIR['curly'] = shell(hairline, lambda v, k: .014 + .012 * top_(v) + .012 * np.abs(nz(v, 75)), 'x', 'hair', 1)
HAIR['afro'] = shell(hairline, lambda v, k: .036 + .016 * top_(v) + .008 * nz(v, 60), 'x', 'hair', 1)
moh = lambda p: np.minimum(hairline(p), .022 - np.abs(p[:, 0])) ; HAIR['mohawk'] = add(shell(moh, lambda v, k: .030 + .006 * nz(v, 70), 'x', 'hair', 1), [(lambda q: (q.V, q.F, q.W, 'h'))(shell(hairline, lambda v, k: .0025 + 0 * k, 'x', 'hair'))], 'mohawk')
fade = lambda p: np.minimum(hairline(p), (p[:, 1] - 1.752 - .012 * ss(.05, -.06, p[:, 2])) * 1.2)
HAIR['fade'] = add(shell(fade, lambda v, k: .012 + .016 * top_(v) + .005 * nz(v, 60), 'x', 'hair', 1), [(lambda q: (q.V, q.F, q.W, 'h'))(shell(hairline, lambda v, k: .0022 + 0 * k, 'x', 'hair'))], 'fade')
HAIR['spiky'] = shell(hairline, lambda v, k: .006 + top_(v) * (.010 + .030 * np.clip(nz(v, 85, 1) * 1.6, 0, 1)), 'x', 'hair', 0)
HAIR['wavy'] = shell(hairline, lambda v, k: .016 + .018 * top_(v) + .010 * np.sin(v[:, 1] * 150 + v[:, 0] * 60) * (1 - .4 * top_(v)), 'x', 'hair', 1)
_b = np.array([[math.sin(a) * math.cos(b) * .034, math.cos(a) * .032, math.sin(a) * math.sin(b) * .034] for a in np.linspace(0, np.pi, 8) for b in np.linspace(0, 2 * np.pi, 12, endpoint=False)]).reshape(8, 12, 3) + [0, 1.815, -.055]
_bv, _bf = grid(_b, True); HAIR['bun'] = add(HAIR['short'], [(_bv, _bf, only(len(_bv), {'head': 1}), 'h')], 'bun')
def curtain(lo, r0, span, wob, name):
    P = []; q = np.linspace(np.pi - span, np.pi + span, 34)
    for k in np.linspace(0, 1, 9):
        y = 1.745 + (lo - 1.745) * k; r = r0 * (1 + .22 * np.sin(k * np.pi) - .10 * k)
        P.append([[math.sin(t) * (.082 + r) * (1 - .1 * k), y - .02 * math.cos(t - np.pi) * k * 0, .028 + math.cos(t) * (.092 + r) - .02 * k + wob * math.sin(t * 23 + k * 9) * k] for t in q])
    v, f = grid(np.array(P)); vi = v - (v - [0, 0, .028]) * [.10, 0, .10]; w = only(len(v), {'head': .8, 'neck_01': .2}); return [(v, f, w, 'h'), (vi, flip(f), w, 'h')]
base = shell(hairline, lambda v, k: .012 + .012 * top_(v) + .004 * nz(v * [1, .3, 1], 70), 'x', 'hair')
HAIR['long'] = add(base, curtain(1.545, .016, 1.95, .006, 'l'), 'long')
# Women's cuts: a fuller hairline that covers the temples and ears, with a centre parting.
def fline(p, front=1.747):
    x, y, z = p.T; ax = np.abs(x); f = ss(.055, .092, z); side_ = 1.640 + .070 * ss(.02, .075, z); line = (front + .010 * ss(.0, .05, ax) * 0) * f + side_ * (1 - f); ear = (ax > .064) & (y < 1.738) & (y > 1.63) & (z > -.012) & (z < .052); return np.where(ear, -1, np.where(z < -.02, np.minimum(y - 1.612, .03), y - line))
part_ = lambda v: np.exp(-(v[:, 0] / .0045) ** 2) * top_(v)
sleek = lambda t: shell(fline, lambda v, k: t + .010 * top_(v) - .006 * part_(v) + .0025 * nz(v * [2, .4, .4], 80), 'x', 'hair', 2)
full = shell(fline, lambda v, k: .017 + .012 * top_(v) - .008 * part_(v) + .004 * nz(v * [1.4, .3, 1], 70), 'x', 'hair', 2)
def fall(lo, r0, span, wave, flare=.0, n=46, m=15):
    P = []; q = np.linspace(np.pi - span, np.pi + span, n)
    for k in np.linspace(0, 1, m):
        y = 1.752 + (lo - 1.752) * k; r = r0 + flare * k + .010 * math.sin(k * np.pi); neck = 1 - .13 * ss(.25, .75, k)
        P.append([[math.sin(t) * (.080 + r) * neck + wave * .6 * math.sin(k * 15 + t * 2) * k, y + .016 * abs(math.sin(t * 5)) * k * k, .024 + math.cos(t) * (.092 + r) * (1 - .06 * k) - .012 * k + wave * math.sin(t * 17 + k * 11) * (.35 + k)] for t in q])
    v, f = grid(np.array(P)); d = v - [0, 0, .024]; vi = v - d * [.16, 0, .16]; w = only(len(v), {'head': .72, 'neck_01': .28}); return [(v, f, w, 'h'), (vi, flip(f), w, 'h')]
HAIR['flow'] = add(full, fall(1.475, .017, 2.22, .005, .010), 'flow'); HAIR['bob'] = add(full, fall(1.598, .018, 2.24, .002, .008), 'bob'); HAIR['curls'] = add(shell(fline, lambda v, k: .026 + .012 * top_(v) + .012 * np.abs(nz(v, 70)), 'x', 'hair', 1), fall(1.520, .026, 2.22, .012, .020), 'curls')
def rope(path, r, seg=9, bul=0, end=.4):
    P = np.array(path); t = np.linspace(0, len(P) - 1, len(P) * 4 - 3); C = np.stack([np.interp(t, np.arange(len(P)), P[:, i]) for i in range(3)], 1); C[1:-1] = (C[:-2] + 2 * C[1:-1] + C[2:]) / 4; R = []
    for i, c in enumerate(C):
        u = i / (len(C) - 1); rr = r * (.75 + .5 * math.sin(min(1, u * 1.6) * np.pi * .62)) * (1 - (1 - end) * ss(.7, 1, u)) * (1 + bul * abs(math.sin(i * 1.3))); d = C[min(i + 1, len(C) - 1)] - C[max(i - 1, 0)]; d /= np.linalg.norm(d); a = np.cross(d, [1, 0, .01]); a /= np.linalg.norm(a); b = np.cross(d, a); R.append([c + rr * (math.cos(h) * a + math.sin(h) * b) for h in np.linspace(0, 2 * np.pi, seg, endpoint=False)])
    v, f = grid(np.array(R), True); return v, f
def tail(path, r, w, **k): v, f = rope(path, r, **k); return [(v, f, only(len(v), w), 'h')]
HAIR['highpony'] = add(sleek(.007), tail([[0, 1.800, -.055], [0, 1.832, -.095], [0, 1.815, -.140], [0, 1.750, -.158], [0, 1.660, -.150], [0, 1.560, -.130]], .024, {'head': 1}, end=.25), 'highpony')
HAIR['plait'] = add(sleek(.008), tail([[.012, 1.665, -.080], [.045, 1.625, -.085], [.088, 1.575, -.035], [.098, 1.520, .045], [.092, 1.450, .110], [.086, 1.370, .125], [.084, 1.310, .120]], .019, {'neck_01': .4, 'spine_03': .6}, bul=.28, end=.35), 'plait')
_lb = (_b - [0, 1.815, -.055]) * [1.15, 1, .9] + [0, 1.668, -.096]; _lv, _lf = grid(_lb.reshape(8, 12, 3), True); HAIR['lowbun'] = add(sleek(.008), [(_lv, _lf, only(len(_lv), {'head': 1}), 'h')], 'lowbun')
def scarf():   # a wrapped cloth: rings from crown to shoulders with an opening for the face
    Y = [1.868, 1.860, 1.842, 1.812, 1.785, 1.768, 1.735, 1.700, 1.665, 1.632, 1.610, 1.592, 1.565, 1.535, 1.505, 1.480]; rx = [.004, .042, .072, .090, .097, .099, .099, .098, .095, .089, .084, .080, .078, .086, .112, .150]
    rz = [.004, .050, .087, .112, .121, .121, .116, .112, .105, .097, .093, .090, .086, .088, .100, .118]; cz = [.030, .030, .032, .034, .034, .034, .034, .034, .034, .034, .034, .030, .022, .016, .014, .014]; op = [0, 0, 0, 0, 0, .52, .80, .82, .78, .62, .34, 0, 0, 0, 0, 0]
    yy = np.linspace(0, len(Y) - 1, 46); I = lambda q: np.interp(yy, range(len(Y)), q); R_ = []
    for i, (y, x, z, c, o) in enumerate(zip(I(Y), I(rx), I(rz), I(cz), I(op))):
        k = ss(1.60, 1.49, y); R_.append([[math.sin(t) * x * (1 + .035 * k * math.sin(t * 9 + i * .25)), y + .006 * math.sin(t * 3 + 1) * k, c + math.cos(t) * z * (1 + .05 * k * math.sin(t * 7 + 2 + i * .3)) + (.010 * math.exp(-((abs(t) - o) / .12) ** 2) if o > .05 else 0)] for t in np.linspace(o, 2 * np.pi - o, 56)])
    v, f = grid(np.array(R_)); n = normals(v, f); vi = v - n * .007; W_ = only(len(v), {'head': 1}); q = ss(1.60, 1.50, v[:, 1])[:, None]; W_ = W_ * (1 - q) + only(len(v), {'spine_03': 1}) * q
    sg = np.sign((n * (v - [0, v[:, 1].mean(), .034])).sum(1).mean()) or 1
    if sg < 0: f = flip(f); vi = v + n * .007
    v, f, w, _ = merge([(v, f, W_, 'h'), (vi, flip(f), W_, 'h')]); return Part(v, f, w, uv_cell('cap'), 'scarf')
HAIR['scarf'] = scarf()
pt, pf = tube([[0, 1.74, -.075], [0, 1.735, -.105], [0, 1.70, -.120], [0, 1.65, -.118], [0, 1.60, -.108]], .016, 7); HAIR['ponytail'] = add(HAIR['short'], [(pt, pf, only(len(pt), {'head': 1}), 'h')], 'ponytail')
def strands(n, lo, r, spread):
    out = []; rs = np.random.RandomState(4)
    for i in range(n):
        t = np.pi + (i / (n - 1) - .5) * 2 * spread; y0 = 1.775 + rs.uniform(-.02, .02); y1 = lo + rs.uniform(-.02, .02); R = [.082, .092, .100, .098, .092]
        path = [[math.sin(t) * (a + (k % 2) * .004 * rs.uniform(-1, 1)), y0 + (y1 - y0) * k / 4, .03 + math.cos(t) * (a + .012)] for k, a in enumerate(R)]; v, f = tube(path, r, 4); out.append((v, f, only(len(v), {'head': .85, 'neck_01': .15}), 'h'))
    return out
HAIR['dreads'] = add(base, strands(30, 1.555, .0075, 1.95), 'dreads'); HAIR['braids'] = add(shell(hairline, lambda v, k: .004 + .006 * np.abs(np.sin(v[:, 0] * 260)), 'x', 'hair', 0), strands(20, 1.63, .005, 1.6), 'braids')
bk = lambda p: beard_k(p, 1.640, 1.572)
def beard_k(p, up, lo, side=True):
    x, y, z = p.T; ax = np.abs(x); sd = ss(.028, .064, ax); top = up * (1 - sd) + 1.695 * sd; k = np.minimum(np.minimum(top - y, y - lo), (z - .040) * .8)
    m = np.minimum(np.minimum(1.6645 - y, y - 1.6535), .036 - ax); mw = np.minimum(np.minimum(.004 + ax - .026, .040 - ax), np.minimum(1.660 - y, y - 1.60)); lip = np.maximum((ax - .0245), np.maximum(1.6305 - y, y - 1.6535)); 
    k = np.minimum(k, lip); return np.maximum(np.maximum(k, np.where(z > .10, m, -1)), np.where(z > .09, mw, -1)) if side else k
tk = lambda p: np.where(p[:, 2] > .11, np.minimum(np.minimum(1.6655 - p[:, 1], p[:, 1] - 1.6525), .036 - np.abs(p[:, 0])), -1)
hk = lambda p: np.maximum(tk(p), np.where(p[:, 2] > .09, np.minimum(np.minimum(np.abs(p[:, 0]) - .026, .037 - np.abs(p[:, 0])), np.minimum(1.660 - p[:, 1], p[:, 1] - 1.600)), -1))
gk = lambda p: np.maximum(tk(p), np.minimum(beard_k(p, 1.632, 1.572), .034 - np.abs(p[:, 0])))
BEARD = dict(short=shell(bk, lambda v, k: .0045 + .001 * nz(v, 90), 'x', 'beard', 1, .004), full=shell(bk, lambda v, k: .0085 + .005 * ss(1.63, 1.59, v[:, 1]) + .003 * nz(v, 70), 'x', 'beard', 1, .004),
    long=shell(bk, lambda v, k: .010 + .002 * nz(v, 70), 'x', 'beard', 1, .004), goatee=shell(gk, lambda v, k: .006 + 0 * k, 'x', 'beard', 1, .004), tache=shell(tk, lambda v, k: .0055 + 0 * k, 'x', 'beard', 0, .004), handlebar=shell(hk, lambda v, k: .006 + 0 * k, 'x', 'beard', 0, .004))
q = BEARD['long']; dn = ss(1.625, 1.580, q.V[:, 1]) * ss(.03, .10, q.V[:, 2]); q.V[:, 1] -= .050 * dn; q.V[:, 2] += .012 * dn; q.V[:, 0] *= 1 - .25 * dn
np.save(WORK + '/eye.npy', EYE_L)

HC = np.array([0, 1.735, .037])
_hd = hV - HC; _hr = np.linalg.norm(_hd, axis=1); _ht = cKDTree(_hd / _hr[:, None])
def dome(rx, ry, rz, low, nu=44, nv=11, gap=.006):
    P = []
    for a in range(nv + 1):
        row = []
        for t in np.linspace(0, 2 * np.pi, nu, endpoint=False):
            yl = low(t); m = math.acos(np.clip((yl - HC[1]) / ry, -.98, .98)); ph = m * (a / nv)
            row.append(HC + [math.sin(ph) * math.sin(t) * rx, math.cos(ph) * ry, math.sin(ph) * math.cos(t) * rz * (1.0 if math.cos(t) > 0 else 1.02)])
        P.append(row)
    P = np.array(P); d = P - HC; r = np.linalg.norm(d, axis=2); dd, ii = _ht.query(d / r[..., None], k=4); P = HC + d / r[..., None] * np.maximum(r, _hr[ii].max(-1) + gap)[..., None]
    return P
def peak(P, span, out, drop, thick=.004, crown=.012):
    """Brim growing from the dome's lower edge between ±span radians."""
    edge = P[-1]; n = len(edge); t = np.linspace(-span, span, 25); g = []
    e = np.array([[np.interp(q % (2 * np.pi), np.linspace(0, 2 * np.pi, n + 1), np.append(edge[:, c], edge[0, c])) for c in range(3)] for q in t])
    for k in np.linspace(0, 1, 6):
        L = out * k * (np.cos(t / span * np.pi / 2) ** .45)[:, None]
        d = np.stack([np.sin(t) * .35, np.zeros_like(t), np.ones_like(t)], 1); d /= np.linalg.norm(d, axis=1, keepdims=True)
        q = e + d * L; q[:, 1] += -drop * k ** 1.5 + crown * (np.cos(t / span * np.pi / 2) - .6) * k; g.append(q)
    g = np.array(g); top, f = grid(g); bot = top - [0, thick, 0]; m = len(top); nn = g.shape[1]
    F = f + [[i + m for i in q[::-1]] for q in f]; r = [(5 * nn + i, 5 * nn + i + 1) for i in range(nn - 1)]
    F += [[a, b, b + m, a + m][::-1] for a, b in r]; return np.concatenate([top, bot]), flip(F)
def cap():
    P = dome(.0865, .1015, .1105, lambda t: 1.752 + .010 * math.cos(t) - .012 * (1 - math.cos(t)) * .5); v, f = grid(P, True); hd = {'head': 1}
    pv, pf = peak(P, .98, .078, .020); bt, bf = tube([[0, HC[1] + .1015, HC[2]], [0, HC[1] + .1045, HC[2]]], .007, 8)
    band = [tube(np.concatenate([P[-1], P[-1][:1]])[:-1] * 1.0, .004, 5, True)]
    v, f, w, c = merge([(v, f, only(len(v), hd), 'cap'), (pv, pf, only(len(pv), hd), 'cap2'), (bt, bf, only(len(bt), hd), 'cap2')] + [(a, b, only(len(a), hd), 'cap2') for a, b in band]); return cells(v, f, w, c, 'cap')
def cells(v, f, w, c, name):
    p = Part(v, f, w, None, name); p.cells = c; return p
def hat():
    P = dome(.088, .108, .112, lambda t: 1.752, 36, 9); v, f = grid(P, True); e = P[-1]; g = []
    for k in np.linspace(0, 1, 5):
        d = e - HC; d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); q = e + d * .072 * k; q[:, 1] -= .016 * k ** 1.6 + .006 * k * np.cos(np.arange(len(e)) / len(e) * 4 * np.pi); g.append(q)
    a, b = grid(np.array(g), True); a2 = a - [0, .003, 0]; band, bf = tube(e * [1.02, 1, 1.0] + [0, .010, 0], .009, 5, True); hd = {'head': 1}
    return cells(*merge([(v, f, only(len(v), hd), 'cap'), (a, b, only(len(a), hd), 'cap'), (a2, flip(b), only(len(a), hd), 'cap'), (band, bf, only(len(band), hd), 'cap2')]), 'hat')
def helmet():
    low = lambda t: 1.757 if math.cos(t) > .62 else 1.757 - .105 * ss(.62, .30, math.cos(t))
    P = dome(.101, .116, .127, low, 56, 12); v, f = grid(P, True); hd = {'head': 1}; parts = [(v, f, only(len(v), hd), 'helmet')]
    rm, rf = tube(P[-1], .0055, 6, True); parts.append((rm, rf, only(len(rm), hd), 'strap'))
    a, b = peak(P, .92, .058, .014, .006, .010); parts.append((a, b, only(len(a), hd), 'helmet'))
    rv = [HC + [0, .1165 * math.cos(t), .1275 * math.sin(t)] for t in np.linspace(-1.1, 1.25, 16)]
    a, b = tube(np.array(rv), .006, 6); a[:, 0] *= 2.4; parts.append((a, b, only(len(a), hd), 'cap2'))
    def bar(y, rx, rz, sp): return [[math.sin(t) * rx, y + .010 * abs(math.sin(t)), HC[2] + .004 + math.cos(t) * rz] for t in np.linspace(-sp, sp, 17)]
    for y, rx, rz, sp in [(1.690, .104, .150, 1.45), (1.668, .104, .153, 1.45), (1.646, .102, .152, 1.42), (1.622, .098, .146, 1.36), (1.600, .090, .134, 1.25)]:
        a, b = tube(bar(y, rx, rz, sp), .0024, 5); parts.append((a, b, only(len(a), hd), 'grille'))
    for t, y1 in [(-1.38, 1.60), (-.62, 1.60), (.62, 1.60), (1.38, 1.60)]:
        a, b = tube([[math.sin(t) * .1035, y, HC[2] + .004 + math.cos(t) * (.150 if y > 1.61 else .136)] for y in np.linspace(1.735 if abs(t) > 1 else 1.690, y1, 6)], .0024, 5); parts.append((a, b, only(len(a), hd), 'grille'))
    return cells(*merge(parts), 'helmet')

def patka():
    P = dome(.0865, .103, .1115, lambda t: 1.762 + .006 * math.cos(t) - .040 * (1 - math.cos(t)) * .5); v, f = grid(P, True); hd = {'head': 1}
    k = np.array([[math.sin(a) * math.cos(b) * .026, .012 + math.cos(a) * .024, math.sin(a) * math.sin(b) * .026] for a in np.linspace(0, 1.9, 6) for b in np.linspace(0, 2 * np.pi, 10, endpoint=False)]).reshape(6, 10, 3) + [0, HC[1] + .100, HC[2] + .015]
    a, b = grid(k, True); return cells(*merge([(v, f, only(len(v), hd), 'cap2'), (a, b, only(len(a), hd), 'cap2')]), 'patka')
def turban():
    P = dome(.108, .128, .128, lambda t: 1.752 + .016 * math.cos(t) - .03 * (1 - math.cos(t)) * .5, 48, 14); t = np.arctan2(P[..., 0], P[..., 2]); n = P - HC; n /= np.linalg.norm(n, axis=2, keepdims=True)
    P = P + n * (.007 * np.abs(np.sin((P[..., 1] - 1.70) * 75 + np.abs(t) * 2.2)) - .012 * ss(1.80, 1.74, P[..., 1]) * 0)[..., None]; v, f = grid(P, True); return cells(v, f, only(len(v), {'head': 1}), ['cap2'] * len(f), 'turban')
def headband():
    a, b = tube(dome(.0855, .10, .1085, lambda t: 1.768 - .02 * (1 - math.cos(t)) * .5)[-1], .0065, 6, True); a[:, 1] = 1.762 + (a[:, 1] - 1.762) * 1.7; return cells(a, b, only(len(a), {'head': 1}), ['cap2'] * len(b), 'headband')
def shades():
    parts = []; hd = {'head': 1}
    for s in (1, -1):
        g = np.array([[[s * (.006 + .062 * u), 1.708 + (.014 - .030 * w) * (1 - .25 * u),   .171 - .062 * u ** 2.0] for u in np.linspace(0, 1, 8)] for w in np.linspace(0, 1, 5)]); a, b = grid(g); parts += [(a, b, only(len(a), hd), 'grille'), (a, flip(b), only(len(a), hd), 'grille')]
        a, b = tube([[s * .067, 1.712, .108], [s * .080, 1.712, .06], [s * .082, 1.708, .02]], .0022, 4); parts.append((a, b, only(len(a), hd), 'grille'))
    return cells(*merge(parts), 'shades')

# ── Pads ─────────────────────────────────────────────────────────────────
def pads():
    parts = []
    for s in (1, -1):
        k, an = side('calf', s), side('foot', s); d = an - k; L = np.linalg.norm(d); d = d / L; f = np.array([0, 0, 1.]) - d * d[2]; f /= np.linalg.norm(f); r = np.cross(f, d) * -1
        w = {'calf_l' if s > 0 else 'calf_r': 1}; rows = []; ys = np.linspace(-.175, L * .97, 25); th = np.linspace(-1.95, 1.95, 29)
        for q in ys:
            row = []
            knee = math.exp(-((q + .005) / .075) ** 2); roll = .010 * abs(math.sin((q + .085) / .0523 * np.pi)) if -.085 < q < .072 else 0
            for t in th:
                e = abs(t) / 1.95; rib = .0055 * (abs(math.cos(t * 3.58)) ** .6) if q > .072 or q < -.085 else 0
                base = .066 + .012 * ss(.05, .20, q) * ss(.42, .25, q) + .012 * knee; th_ = (.026 + rib + roll) * (1 - e ** 5) + .004
                rr = base + th_; wx = 1.0 + .10 * (1 - ss(-.17, 0, q)); top = .02 * (1 - math.cos(t)) if q < -.12 else 0
                row.append(k + d * (q + top * ss(-.12, -.175, q)) + f * rr * math.cos(t) + r * rr * math.sin(t) * wx)
            rows.append(row)
        P = np.array(rows); v, ff = grid(P); tri = ff if s > 0 else ff
        c = np.array([v[q].mean(0) for q in tri]); a0, a1 = v[tri[0]][1] - v[tri[0]][0], v[tri[0]][2] - v[tri[0]][0]
        nn = np.cross(a1 * 0 + (v[tri[350]][1] - v[tri[350]][0]), v[tri[350]][2] - v[tri[350]][0]); 
        if nn @ (c[350] - (k + d * ((c[350] - k) @ d))) < 0: tri = flip(tri)
        
        for cc in ('pad', 'strap'):
            sel = [t for t in tri if (cc == 'strap') == (min(t) % 29 in (4, 10, 17, 23) and (min(t) // 29 < 4 or min(t) // 29 > 10))]; parts.append((v, sel, only(len(v), w), cc))
        inner = v - 0; ax = k + ((v - k) @ d)[:, None] * d; inner = ax + (v - ax) * .80; iv = inner.reshape(25, 29, 3)[::4, ::4]; g, gf = grid(iv); parts.append((g, gf if tri != ff else flip(gf), only(len(g), w), 'strap'))
        for idx in (range(0, 29), range(24 * 29, 25 * 29)):  # rims
            ii = list(idx); e = v[ii]; e2 = inner[ii]; g, gf = grid(np.array([e, e2])); parts.append((g, gf, only(len(g), w), 'strap')); parts.append((g, flip(gf), only(len(g), w), 'strap'))
        for q in (.10, .22, .34):
            pth = [k + d * q + f * .087 * math.cos(t) + r * .087 * math.sin(t) for t in np.linspace(1.8, 2 * np.pi - 1.8, 12)]; g, gf = tube(pth, .009, 5); parts.append((g, gf, only(len(g), w), 'strap'))
    return cells(*merge(parts), 'pads')

# ── Gloves ───────────────────────────────────────────────────────────────
fing = [n for n in N if any(n.startswith(k) for k in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))]
def glove(name, off, keeper=False):
    parts = []
    for s, sd in ((1, '_l'), (-1, '_r')):
        ids = [n for n in fing if n.endswith(sd)]; hwt = H.wof(*ids); F = [f for f in body if hwt[f].mean() > .45]; v, f, w = compact(V0, F, W0); n = normals(v, f); d = np.full(len(v), off)
        wr, kn = side('hand', s), side('middle_01', s); ax = (kn - wr) / np.linalg.norm(kn - wr); q = (v - wr) @ ax; back = n @ np.cross(ax, side('pinky_01', s) - side('index_01', s)) * s
        tip = w[:, [bid[x] for x in ids if not x.startswith('hand')]].sum(1)
        if not keeper: d += .010 * tip * np.abs(np.sin(q / .0165 * np.pi)) * (np.sign(back) * .5 + .5) + .006 * (1 - tip) * (np.sign(back) * .5 + .5)
        v = v + n * d[:, None]; v = smooth(v, f, 2 if not keeper else 8, .4); c = ['glove2' if (tip[g].mean() > .5 and np.sin(q[g].mean() / .033 * np.pi) > .55) else 'glove' for g in f]
        parts.append((v, f, w, 'glove')); el = side('lowerarm', s); d2 = (el - wr) / np.linalg.norm(el - wr); a = np.cross(d2, [0, 0, 1.]); a /= np.linalg.norm(a); b = np.cross(d2, a); g = []
        for t, r in ((-.030, .036), (-.012, .043), (.012, .045 if not keeper else .054), (.034, .045 if not keeper else .060), (.037, .034)): g.append([wr + d2 * t + r * (a * math.cos(x) * 1.0 + b * math.sin(x)) for x in np.linspace(0, 2 * np.pi, 18, endpoint=False)])
        gv, gf = grid(np.array(g), True); gw = only(len(gv), {'hand' + sd: 1.} if not keeper else {'hand' + sd: .7, 'lowerarm' + sd: .3}); parts.append((gv, gf, gw, 'glove2'))
    v, f, w, c = merge(parts); p = cells(v, f, w, c, name)
    return p

# Orient all analytic shells outward
def outward(p):
    o = p.obj('_o'); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); 
    p.F = [[v.index for v in f.verts] for f in bm.faces]; bm.free(); bpy.data.objects.remove(o); return p
def cell_part(p):
    kd = cKDTree(np.array([p.V[f].mean(0) for f in p.F])); cs = p.cells
    p.uv = lambda q, c: np.tile(cell_uv(cs[kd.query(c)[1]]), (len(q), 1)); return p

def folds(p, kind):
    """High-poly cloth with folds, used only as the bake source."""
    q = subdiv(p, 2 if kind == 'j' else 2); V = q.V; n = normals(V, q.F); x, y, z = V.T; r = lambda s: 1 - np.abs(fbm(V * s, 1., 3)) * 1.8
    if kind == 'j':
        aw = armw(q); s = .0075 * ss(1.42, 1.15, y) + .0022; diag = np.stack([x * 5 + np.sign(x) * y * 5, y * 9 - np.abs(x) * 14, z * 6], 1)
        a = 1 - np.abs(np.array([noise.fractal(Vector(t), 1., 2., 3) for t in diag])) * 1.9; b = np.array([noise.noise(Vector((t[0] * 22, t[1] * 5, t[2] * 22))) for t in V])
        d = s * a * (1 - aw) + aw * .006 * a + .004 * b * ss(1.1, .9, y) 
    else:
        k = np.exp(-((y - .53) / .10) ** 2) + 1.3 * ss(.26, .08, y) + .7 * np.exp(-((y - .86) / .07) ** 2); h = np.stack([x * 7, y * 26 + 3 * np.sin(x * 20), z * 7], 1)
        a = 1 - np.abs(np.array([noise.fractal(Vector(t), 1., 2., 2) for t in h])) * 1.9; b = np.array([noise.noise(Vector((t[0] * 16, t[1] * 3.2, t[2] * 16))) for t in V]); d = .0065 * a * k + .006 * b
    q.V = V + n * d[:, None]; return q

if __name__ == '__main__':
    import pickle
    je = rim(rim(je, lambda p: p[1] < HEM + .06, .006, np.array([0, .012, 0])), lambda p: abs(p[0]) > .27, .010)
    out = {}
    hiJ, hiT = folds(je, 'j'), folds(tr, 't'); hiH = subdiv(head, 1)
    P = dict(head=decim(head, 3000), arms=decim(arms, 2000), jersey=decim(je, 2300), trousers=decim(tr, 1500), shoes=decim(shoes, 800), collar=collar_p, eyes=eye)
    L = dict(head_lo=decim(head, 900), arms_lo=decim(arms, 640), jersey_lo=decim(je, 760), trousers_lo=decim(tr, 560), shoes_lo=decim(shoes, 240), collar_lo=decim(collar_p, 160))
    E_ = [cap(), hat(), helmet(), pads(), glove('gloves', .009), glove('kgloves', .017, True), patka(), turban(), headband(), shades()]
    for p in E_: cell_part(p)
    tri = dict(cap=640, hat=640, helmet=2300, pads=99999, gloves=2200, kgloves=1200, patka=500, turban=900, headband=300, shades=200); E2 = {}
    for p in E_: c = p.uv; q = decim(p if p.name == 'pads' else outward(p), tri[p.name]); q.uv = c; E2[p.name] = q
    ht = dict(flow=1500, curls=1500, bob=1200, plait=1100, highpony=1100, lowbun=900, scarf=1300, long=1100, dreads=1400, braids=1100, mohawk=900, curly=1100)
    Hn = {'hair_' + k: decim(p, ht.get(k, 700)) for k, p in HAIR.items()}; Hn.update({'beard_' + k: decim(p, 560) for k, p in BEARD.items()})
    # Shape morphs, sampled onto every part from the MakeHuman targets
    M = 'macrodetails/'; U = M + 'universal-male-young-'
    MORPH = dict(wide=[('head/head-scale-horiz-incr', .8), ('head/head-fat-incr', .5)], long=[('head/head-scale-vert-incr', .6), ('head/head-rectangular', .5)], round=[('head/head-round', .8), ('head/head-fat-incr', .6)],
        square=[('head/head-square', .8), ('chin/chin-width-incr', .8)], tri=[('head/head-triangular', -.0), ('head/head-invertedtriangular', .8), ('chin/chin-triangle', .5)], diamond=[('head/head-diamond', .9)],
        nbroad=[('nose/nose-width3-incr', .7), ('nose/nose-width2-incr', .6), ('nose/nose-flaring-incr', .6)], nlong=[('nose/nose-scale-vert-incr', .7), ('nose/nose-scale-depth-incr', .5)], nhook=[('nose/nose-hump-incr', .8), ('nose/nose-point-down', .7), ('nose/nose-scale-depth-incr', .4)], nsmall=[('nose/nose-scale-depth-decr', .5), ('nose/nose-scale-horiz-decr', .4)],
        old=[('head/head-age-incr', .9)], afr=[(M + 'african-male-young', .7), (M + 'caucasian-male-young', -.45), (M + 'asian-male-young', -.2)], eur=[(M + 'african-male-young', -.3), (M + 'caucasian-male-young', .5), (M + 'asian-male-young', -.2)],
        heavy=[(U + 'averagemuscle-maxweight', .62), (U + 'averagemuscle-averageweight', -.62)], lean=[(U + 'averagemuscle-minweight', .6), (U + 'averagemuscle-averageweight', -.6)], strong=[(U + 'maxmuscle-averageweight', .55), (U + 'averagemuscle-averageweight', -.55)])
    from human import target
    sc = 1.0; hb = V0[:13380, 1]; raw = Human.__new__(Human); from human import load_obj, MH; R, _, _, _ = load_obj(MH + '3dobjs/base.obj'); 
    k_ = .1  # MakeHuman units are decimetres
    headw = np.clip(H.wof('head') * 1.0 + H.wof('neck_01') * .5, 0, 1)[:, None]; MD = {}
    for n, L_ in MORPH.items():
        d = np.zeros_like(V0)
        for t, w in L_: target(t, d, w)
        d = d * k_; ishead = n not in ('heavy', 'lean', 'strong'); d *= headw if ishead else 1
        if not ishead: d[:, 1] *= .35
        else:
            hh = np.nonzero(H.wof('head')[:13380] > .9)[0]; m = d[hh] / np.maximum(headw[hh], 1e-6); d = (d / np.maximum(headw, 1e-6) - m.mean(0) * [1, 1, 1]) * headw ** 2
        MD[n] = d
    def build(sex):
        X = R.copy()
        for r, w in (('african', .3), ('asian', .2), ('caucasian', .5)): target(M + r + f'-{sex}-young', X, w)
        t = f'universal-{sex}-young-'; mm = ('maxmuscle', .62, .38) if sex == 'male' else ('maxmuscle', .25, .75)
        target(M + t + 'maxmuscle-averageweight', X, mm[1]); target(M + t + 'averagemuscle-averageweight', X, mm[2])
        if sex == 'female': target('breast/female-young-averagemuscle-averageweight-mincup-averagefirmness', X, .6)
        return X
    Xm, Xf = build('male'), build('female'); hgt = lambda X: np.ptp(X[:13380, 1])
    for X in (Xm, Xf): X *= 1.82 / hgt(X); X[:, 1] -= X[:13380, 1].min()
    hd_ = np.nonzero(H.wof('head')[:13380] > .9)[0]; hw = np.clip(H.wof('head') + H.wof('neck_01') * .35, 0, 1)[:, None]
    d = Xf - Xm; hc = Xm[hd_].mean(0); s_ = np.ptp(Xm[hd_, 1]) / np.ptp(Xf[hd_, 1]); dh = ((Xf - Xf[hd_].mean(0)) * s_ * .985 - (Xm - hc)); MD['fem'] = dh * hw ** 2
    db = d.copy(); db[:, 1] *= .1; sh = np.zeros_like(db)
    for n_ in H.names:
        if any(q in n_ for q in ('upperarm', 'lowerarm', 'hand', 'thumb', 'index', 'middle', 'ring', 'pinky', 'thigh', 'calf', 'foot', 'ball')):
            jj = H.names.index(n_); gg = np.nonzero(H.dom[:13380] == jj)[0]
            if len(gg): sh += H.W[:, jj:jj + 1] * db[gg].mean(0) * (.75 if 'thigh' in n_ or 'upperarm' in n_ else 1)
    MD['fbody'] = (db - sh) * (1 - np.clip(H.wof('head') + H.wof('neck_01') * .5, 0, 1))[:, None]
    print('fem', np.abs(MD['fem']).max(), np.abs(MD['fbody']).max())
    tree = cKDTree(V0[:18002]); allp = {**P, **L, **E2, **Hn}
    for k, p in allp.items():
        uv = [p.uv(p.V[f], p.V[f].mean(0)) for f in p.F]; dd, ii = tree.query(p.V, k=6); w = 1 / (dd + .004); w /= w.sum(1, keepdims=True); mo = {}
        if k in ('helmet', 'cap', 'hat', 'patka', 'turban', 'shades', 'headband'): pass
        else:
            for n, d in MD.items():
                e = (d[ii] * w[..., None]).sum(1)
                if np.abs(e).max() > .0008: mo[n] = e
        out[k] = dict(V=p.V, F=p.F, W=p.W, UV=uv, M=mo); print(k, sum(len(f) - 2 for f in p.F), end='  ')
    hi = {k: dict(V=p.V, F=p.F) for k, p in dict(jersey=hiJ, trousers=hiT, head=hiH).items()}
    pickle.dump(dict(parts=out, hi=hi, bones=B, names=N, eye=EYE_L), open(WORK + '/parts.pkl', 'wb'))
