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
def cell_uv(c, a=.5, b=.25):   # every cell has a main colour (lower half) and a second one, written "shoe2"
    if c not in CELL: c, b = c[:-1], .75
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
    def __init__(s, V, F, W, uv, name): s.V, s.F, s.W, s.uv, s.name, s.uvs, s.ao, s.flow = np.asarray(V, float), [list(map(int, f)) for f in F], W, uv, name, None, None, None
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
    F = [list(p.vertices) for p in me.polygons]; W = np.zeros((len(V), len(N))); gn = {g.index: bid[g.name] for g in o.vertex_groups if g.name in bid}
    for v in me.vertices:
        for g in v.groups:
            if g.group in gn: W[v.index, gn[g.group]] = g.weight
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


class Asm:
    """Collects hand-modelled pieces (own cell, weights and painted shade each) into one part."""
    def __init__(s): s.V, s.F, s.W, s.U, s.A, s.n = [], [], [], [], [], 0
    def add(s, V, F, w, cell, ao=1., uv=None):
        V = np.asarray(V, float).reshape(-1, 3); s.V.append(V); s.W.append(only(len(V), w) if isinstance(w, dict) else w); s.A.append(np.broadcast_to(np.asarray(ao, float).ravel(), (len(V),)).copy())
        for i, f in enumerate(F): s.F.append([int(q) + s.n for q in f]); s.U.append(np.tile(cell_uv(cell if isinstance(cell, str) else cell[i]), (len(f), 1)) if uv is None else uv[list(f)])
        s.n += len(V); return s
    def part(s, name):
        p = Part(np.concatenate(s.V), s.F, np.concatenate(s.W), None, name); p.uvs, p.ao = s.U, np.concatenate(s.A); return p
def orient(V, F, out):
    """Flip a whole sheet so it faces away from out(centres)."""
    V = np.asarray(V, float).reshape(-1, 3); c = np.array([V[f].mean(0) for f in F]); n = np.array([np.cross(V[f[1]] - V[f[0]], V[f[-1]] - V[f[0]]) for f in F]); return F if ((c - out(c)) * n).sum() > 0 else flip(F)
def bvh(*ps):
    from mathutils.bvhtree import BVHTree
    V, F, o = [], [], 0
    for v, f in ps: V += [tuple(q) for q in v]; F += [[int(i) + o for i in q] for q in f]; o += len(v)
    return BVHTree.FromPolygons(V, F)
def fuse(p, dist=.004, pick=None):   # merge slivers left by plane cuts
    o = p.obj('_f'); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if pick is None or pick(b2g(np.array(v.co)))], dist=dist)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=1e-5); bm.to_mesh(o.data); bm.free(); return read(o, p.name, p.uv)
def loops(F):
    """Ordered open edges."""
    E = set()
    for f in F:
        for a, b in zip(f, f[1:] + [f[0]]): E.add((a, b))
    nx = {a: b for a, b in E if (b, a) not in E}; out = []
    while nx:
        a, b = nx.popitem(); L = [a]
        while b in nx: L.append(b); b = nx.pop(b)
        out.append(L)
    return out
def guard(p, tris, keep, k=1.):
    """Decimate, sparing the vertices where keep(V) is high (hems, eyes, lips)."""
    t = sum(len(f) - 2 for f in p.F)
    if t <= tris: return p
    q = np.clip(keep(p.V), 0, 1); r = tris / t
    for _ in range(7):   # protected vertices push the count up, so search for the ratio
        o = p.obj('_g'); g = o.vertex_groups.new(name='_keep')
        for i, x in enumerate(q):
            if x > .01: g.add([i], float(x), 'REPLACE')
        m = o.modifiers.new('D', 'DECIMATE'); m.ratio = r; m.use_collapse_triangulate = True; m.vertex_group = '_keep'; m.invert_vertex_group = True; m.vertex_group_factor = k
        dg = bpy.context.evaluated_depsgraph_get(); n = len(o.evaluated_get(dg).data.polygons)
        if abs(n - tris) < tris * .03: break
        bpy.data.objects.remove(o); r = float(np.clip(r * (tris / n) ** 1.2, .02, 1))
    else: o = p.obj('_g'); g = o.vertex_groups.new(name='_keep'); [g.add([i], float(x), 'REPLACE') for i, x in enumerate(q) if x > .01]; m = o.modifiers.new('D', 'DECIMATE'); m.ratio = r; m.use_collapse_triangulate = True; m.vertex_group = '_keep'; m.invert_vertex_group = True; m.vertex_group_factor = k; bpy.context.view_layer.update()
    o.vertex_groups.remove(o.vertex_groups['_keep']) if False else None; return read(o, p.name, p.uv)

# ── Body skin ────────────────────────────────────────────────────────────
reset(); MAT = mat('Kit', (.8, .8, .8))
# The joints are fixed by now, so the surface can be restyled freely: athletic V shape, calmer and less doll-like face.
STYLE = [('torso/torso-vshape-incr', .45), ('neck/neck-scale-horiz-incr', .25), ('head/head-age-incr', .22), ('expression/units/caucasian/eye-left-slit', .22), ('expression/units/caucasian/eye-right-slit', .22), ('expression/units/caucasian/eyebrows-left-down', .30), ('expression/units/caucasian/eyebrows-right-down', .30),
    ('expression/units/caucasian/mouth-corner-puller', .34), ('mouth/mouth-upperlip-volume-incr', .35), ('mouth/mouth-lowerlip-volume-incr', .15), ('mouth/mouth-scale-horiz-incr', .15), ('cheek/l-cheek-bones-incr', .35), ('cheek/r-cheek-bones-incr', .35), ('nose/nose-width2-incr', .15)]
from human import target as _t
_d = np.zeros_like(V0)
for n_, w_ in STYLE: _t(n_, _d, w_)
V0 += _d * .1
body = [f for f in H.F if max(f) < 13380]; tights = [f for f in H.F if min(f) >= 15328 and max(f) <= 18001]
cen = lambda f: V0[f].mean(0)
def proj(p, a, b): d = b - a; return (p - a) @ d / (d @ d)
hw = H.wof('head', 'neck_01')
headF = [f for f in body if (hw[f].mean() > .3 and cen(f)[1] > 1.47 and abs(cen(f)[0]) < .17) or (cen(f)[1] > 1.455 and abs(cen(f)[0]) < .055 and cen(f)[2] > .04)]
def side(n, s): return j(n + ('_l' if s > 0 else '_r'))
def armF(s):
    a, b = side('upperarm', s), side('lowerarm', s)
    return [f for f in body if cen(f)[1] > .7 and cen(f)[0] * s > .25 and proj(cen(f), a, b) > .70]
def visible(F, V):   # drop the mouth bag and eye sockets: nobody can see them
    from mathutils.bvhtree import BVHTree
    t = BVHTree.FromPolygons([tuple(v) for v in V], F); rs = np.random.RandomState(0); D = rs.normal(size=(60, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); out = []
    for f in F:
        p = V[f]; n = np.cross(p[1] - p[0], p[-1] - p[0]); n /= np.linalg.norm(n) + 1e-12; c = p.mean(0) + n * .0006
        if (abs(c[0]) > .058 and c[2] < .075) or sum(t.ray_cast(Vector(c), Vector(d), .5)[0] is None for d in D if d @ n > .1) >= 2: out.append(f)
    return out
_all = headF; headF = visible(headF, V0[:13380]); _k = {tuple(f) for f in headF}; headF += [f for f in _all if tuple(f) not in _k and cen(f)[1] > 1.70 and cen(f)[2] < .06 and np.linalg.norm(cen(f) - [0, 1.735, .037]) > .07]
head = Part(*compact(V0, headF, W0), uv_face, 'head')
WR = {s: (side('hand', s), side('lowerarm', s)) for s in (1, -1)}
def arm_uv(p, c):   # forearms have their own colour cell so players can wear long sleeves
    w, e = WR[1 if c[0] > 0 else -1]; return np.tile(cell_uv('belt' if proj(c, w, e) > .06 else 'skin'), (len(p), 1))
arms = Part(*compact(V0, armF(1) + armF(-1), W0), arm_uv, 'arms')

# ── Cloth: garments hang from the widest point above, so they never look sprayed on ──
TB = bvh((V0, tights)); _T = Part(*compact(V0, tights, W0), None, 'suit')
def hang(ax, y1, y0, slope, ny=70, nt=48, rmax=.3, sig=(1.2, 1.5)):
    """Polar height map of the body around axis ax(y), draped downwards."""
    from scipy.ndimage import gaussian_filter
    ys = np.linspace(y1, y0, ny); th = np.linspace(-np.pi, np.pi, nt, endpoint=False); R = np.zeros((ny, nt))
    for i, y in enumerate(ys):
        o = Vector(ax(y))
        for k, t in enumerate(th): h = TB.ray_cast(o, Vector((math.sin(t), 0, math.cos(t))), rmax); R[i, k] = h[3] if h[0] is not None else np.nan
        if np.isnan(R[i]).any(): g = ~np.isnan(R[i]); R[i] = np.interp(th, th[g], R[i][g], period=2 * np.pi) if g.any() else R[i - 1]
    for i in range(1, ny): R[i] = np.maximum(R[i], R[i - 1] - slope * abs(ys[1] - ys[0]))
    R = gaussian_filter(R, sig, mode=('nearest', 'wrap')); dy = ys[0] - ys[1]
    def f(y, t):
        a = np.clip((ys[0] - y) / dy, 0, ny - 1.001); b = ((t + np.pi) / (2 * np.pi) * nt) % nt; i, k = a.astype(int), b.astype(int) % nt; u, v = a - i, b - np.floor(b); k2 = (k + 1) % nt
        return (R[i, k] * (1 - v) + R[i, k2] * v) * (1 - u) + (R[i + 1, k] * (1 - v) + R[i + 1, k2] * v) * u
    return f
def calm(w, F, it=8):   # soften skin weights so hems swing instead of tearing
    return smooth(w, F, it, .6)
def even(p, pick, n=6):
    """Open edges become clean smooth curves."""
    for L in loops(p.F):
        if not pick(p.V[L].mean(0)): continue
        q = p.V[L]; c0 = q.mean(0); r0 = np.linalg.norm(q - c0, axis=1).mean()
        for _ in range(n): q = q * .5 + (np.roll(q, 1, 0) + np.roll(q, -1, 0)) * .25
        c = q.mean(0); p.V[L] = c0 + (q - c) * r0 / np.linalg.norm(q - c, axis=1).mean() * 1.03   # smoothing shrinks a ring, so give it back its size
    return p
def lip(p, pick, inset, up, at, lo=False):
    """Folded hem: a crisp strip that turns inside, so cloth has thickness and no light leaks. at: its atlas spot."""
    V, W, F, U, A = [p.V], [p.W], [*p.F], p.uvs or [p.uv(p.V[f], p.V[f].mean(0)) for f in p.F], [np.ones(len(p.V)) if p.ao is None else p.ao]; o = len(p.V); nn = normals(p.V, p.F)
    for L in loops(p.F):
        if not pick(p.V[L].mean(0)): continue
        a = p.V[L]; n = nn[L]; m = len(L); u = up(a); rows = [a, a - n * inset + u] if lo else [a, a - n * inset * .5 - u * .1, a - n * inset + u]; R_ = len(rows); V += rows; W += [p.W[L]] * R_; A += [np.full(m, q) for q in ((.8, .3) if lo else (.95, .8, .3))]
        for r in range(R_ - 1): F += [[o + r * m + (i + 1) % m, o + r * m + i, o + (r + 1) * m + i, o + (r + 1) * m + (i + 1) % m] for i in range(m)]
        U += [np.tile(at(a.mean(0)), (4, 1))] * ((R_ - 1) * m); o += R_ * m
    q = Part(np.concatenate(V), F, np.concatenate(W), p.uv, p.name); q.uvs, q.ao = U, np.concatenate(A); return q

# ── Jersey ───────────────────────────────────────────────────────────────
HEM = .900
je = cut(_T, np.array([0, HEM, 0]), np.array([0, -1., 0])); je = cut(je, np.array([0, 1.546, 0]), np.array([0, 1., .6]))
SLEEVE = .80
for s in (1, -1):
    a, b = side('upperarm', s), side('lowerarm', s); je = cut(je, a + (b - a) * SLEEVE, (b - a), lambda c, s=s: c[0] * s > .24)
je = fuse(je, .002)
armw = lambda p: p.W[:, [bid['upperarm_l'], bid['upperarm_r'], bid['lowerarm_l'], bid['lowerarm_r']]].sum(1)
spine = lambda y: np.array([0, y, .004 + .012 * ss(1.15, 1.0, y)])
aw = armw(je); y = je.V[:, 1]; TR = hang(spine, 1.36, .88, .16)
je.V = smooth(je.V, je.F, 6, .5, ss(1.49, 1.41, y))
ta = np.array([proj(p, side('upperarm', 1 if p[0] > 0 else -1), side('lowerarm', 1 if p[0] > 0 else -1)) for p in je.V])
off = np.full(len(y), .013) * (1 - aw) + aw * (.014 + .012 * ss(.1, .8, ta)); off *= ss(1.55, 1.46, y) * .55 + .45
soft = je.V + normals(je.V, je.F) * off[:, None]
def torso_r(y, t): return TR(y, t) + .013 + .012 * ss(1.2, .95, y) + .003 * np.sin(t * 6 + 1.3) * ss(1.08, .90, y)
th_ = np.arctan2(je.V[:, 0], je.V[:, 2] - .004); r_ = torso_r(y, th_); hung = np.stack([np.sin(th_) * r_, y, spine(0)[2] * 0 + .004 + .012 * ss(1.15, 1.0, y) + np.cos(th_) * r_], 1)
k = (ss(1.37, 1.24, y) * (1 - ss(.05, .45, aw)))[:, None]; je.V = soft * (1 - k) + hung * k
je.V = smooth(je.V, je.F, 5, .4, ss(1.50, 1.42, y)); je = even(je, lambda c: c[1] < 1.48, 10)
for L in loops(je.F):
    if je.V[L, 1].mean() < 1.0: je.V[L, 1] = HEM
je.W = calm(je.W, je.F, 10)
SX = .205
for s in (1, -1):   # a straight armhole seam, so patterned kits meet the sleeve on a clean line
    o = je.obj('_c'); bm = bmesh.new(); bm.from_mesh(o.data); fs = [f for f in bm.faces if (q := b2g(np.array(f.calc_center_median()[:])))[0] * s > .12 and q[1] > 1.30]; g = list({v for f in fs for v in f.verts}) + list({e for f in fs for e in f.edges}) + fs
    bmesh.ops.bisect_plane(bm, geom=g, dist=1e-5, plane_co=Vector(g2b(np.array([SX * s, 1.4, 0]))), plane_no=Vector(g2b(np.array([s, 0., 0])))); bm.to_mesh(o.data); bm.free(); je = read(o, 'jersey', None)
def tuck_arm(p):   # the top of the bare arm narrows inside the sleeve
    for s in (1, -1):
        a, b = side('upperarm', s), side('lowerarm', s); m = np.nonzero(p.V[:, 0] * s > 0)[0]; k = (p.V[m] - a) @ (b - a) / ((b - a) @ (b - a)); c = a + k[:, None] * (b - a); up = k < .86; ctr_ = np.array([p.V[m][np.abs(k - q) < .05].mean(0) - (a + q * (b - a)) if (np.abs(k - q) < .05).any() else [0, 0, 0] for q in k]); c = c + ctr_
        p.V[m] = np.where(up[:, None], c + (p.V[m] - c) * (.62 + .38 * ss(.74, .86, k))[:, None], p.V[m])
    return p
def is_sleeve(c): return abs(c[0]) > SX - 1e-4 and c[1] > 1.12
def jersey_uv(p, c):
    s = 1 if c[0] > 0 else -1; a, b = side('upperarm', s), side('lowerarm', s)
    if is_sleeve(c): return uv_limb(p, c, a, b, (0, .5, .25, .72) if s > 0 else (.25, .5, .5, .72), -.15, SLEEVE + .06)
    return uv_jersey(p, c)
je.uv = jersey_uv; je.name = 'jersey'

# ── Trousers ─────────────────────────────────────────────────────────────
def leg_axis(s):
    h, k, a = side('thigh', s), side('calf', s), side('foot', s)
    return lambda y: np.array([np.interp(y, [a[1], k[1], h[1]], [a[0], k[0], h[0]]), y, np.interp(y, [a[1], k[1], h[1]], [a[2] + .004, k[2] - .008, h[2]])])
tr = cut(_T, np.array([0, 1.02, 0]), np.array([0, 1., 0])); tr = cut(tr, np.array([0, .050, .0]), np.array([0, -1., .16])); tr = fuse(tr, .002)
V = smooth(tr.V, tr.F, 6, .5, ss(1.0, .92, tr.V[:, 1])); y = V[:, 1]; inner = np.clip(1 - np.abs(V[:, 0]) / .06, 0, 1) * ss(.70, .85, y); base_ = V + normals(V, tr.F) * (.014 - .006 * inner)[:, None]; out_ = base_.copy()
for s in (1, -1):
    LX = leg_axis(s); LR = hang(LX, .90, .03, .085, rmax=.16); m = V[:, 0] * s > 0; a = np.array([LX(q) for q in y]); d = V - a; t = np.arctan2(d[:, 0], d[:, 2])
    r = LR(y, t) + .011 + .006 * ss(.75, .45, y) + .005 * ss(.30, .06, y); flat = .90 + .0 * y; r = np.maximum(r, .076 + .004 * np.cos(t)); q = a + np.stack([np.sin(t) * r, 0 * r, np.cos(t) * r], 1); q[:, 1] = y
    brk = np.exp(-((y - .105) / .030) ** 2) * (.008 * np.cos(t)) + np.exp(-((y - .165) / .022) ** 2) * .004 * np.cos(t + .8); q[:, 2] += brk   # the leg folds once where it meets the shoe
    k = ss(.90, .74, y)[:, None]; out_ = np.where(m[:, None], base_ * (1 - k) + q * k, out_)
tr.V = smooth(out_, tr.F, 3, .4); tr = even(tr, lambda c: c[1] < .3, 6); tr.W = calm(tr.W, tr.F, 6)
lowleg = ss(.24, .12, tr.V[:, 1])   # hems follow the shin, not the foot
for s, n_ in ((1, '_l'), (-1, '_r')):
    m = tr.V[:, 0] * s > 0; mv = tr.W[:, bid['foot' + n_]] * lowleg * .85 * m; tr.W[:, bid['foot' + n_]] -= mv; tr.W[:, bid['calf' + n_]] += mv
def trouser_uv(p, c):
    s = 1 if c[0] > 0 else -1; hip = np.array([.105 * s, 1.03, 0]); ank = np.array([.205 * s, .03, .02])
    return uv_limb(p, c, hip, ank, (0, .72, .25, 1) if s > 0 else (.25, .72, .5, 1), 0, 1)
tr.uv = trouser_uv; tr.name = 'trousers'

# ── Shoes: an upper lofted along the foot on a separate sole ─────────────
def shoes_(nz_=12, na=8, detail=True):
    A = Asm()
    for s, n_ in ((1, '_l'), (-1, '_r')):
        cx = lambda z: (.207 + .010 * ss(.0, .20, z) - .006 * ss(.18, .25, z)) * s
        z0, z1 = -.066, .243; wd = lambda z: np.interp(z, [-.05, -.02, .04, .10, .155, .195, .225], [.033, .037, .037, .043, .0495, .046, .036])
        def end(z): return np.sqrt(np.clip(1 - np.clip((z0 + .034 - z) / .034, 0, 1) ** 2.2, 0, 1)) * np.clip(1 - np.clip((z - z1 + .055) / .055, 0, 1) ** 2.4, 0, 1) ** .5
        top = lambda z: np.interp(z, [-.066, -.045, -.01, .045, .075, .11, .15, .19, .225, .243], [.075, .098, .104, .104, .092, .074, .061, .053, .044, .034])
        def S(z, a, o=0.): w = wd(z) * end(z) + o; h = top(z) - .018 + o; c, q = np.cos(a), np.sin(a); return np.array([cx(z) + w * np.sign(c) * abs(c) ** .75 * s, .018 + h * q ** .85, z])
        Z = z0 + (z1 - z0) * (.5 - .5 * np.cos(np.linspace(.0, np.pi, nz_))); Z = Z * .6 + np.linspace(z0, z1, nz_) * .4; an = np.linspace(0, np.pi, na)
        P = np.array([[S(z, a) for a in an] for z in Z]); v, f = grid(P); f = orient(v, f, lambda c: np.stack([cx(c[:, 2]), 0 * c[:, 0] + .03, c[:, 2] * .8 + .02], 1))
        def W(v): b = ss(.105, .165, v[:, 2])[:, None]; return only(len(v), {'foot' + n_: 1}) * (1 - b) + only(len(v), {'ball' + n_: 1}) * b
        ao = np.tile(np.r_[.72, np.ones(na - 2), .72], (nz_, 1)); A.add(v, f, W(v), 'shoe', ao)
        rim_ = lambda o, yy: np.array([[cx(z) + (wd(z) * end(z) + o) * q, yy + .010 * ss(.19, .245, z) + .004 * ss(-.03, -.066, z), z + (o if z > .1 else -o) * (1 - end(z))] for q, zz in ((1, Z), (-1, Z[::-1][1:-1])) for z in zz])
        rows = np.array([rim_(.0015, .000), rim_(.0045, .006), rim_(.0045, .018), rim_(.002, .025)]); v, f = grid(rows, True); f = orient(v, f, lambda c: np.stack([cx(c[:, 2]), c[:, 1], c[:, 2] * .8 + .02], 1)); m = rows.shape[1]; A.add(v, f, W(v), 'sole', np.repeat([.6, 1, 1, .8], m))
        b = rows[0]; c0 = np.array([[cx(z), .0, z] for z in Z]); nv = len(Z); L = [b[i] for i in range(nv)]; Rr = [b[0]] + [b[len(b) - i] for i in range(1, nv - 1)] + [b[nv - 1]]; v, f = grid(np.array([[x, y_] for x, y_ in zip(L, Rr)])); f = orient(v, f, lambda c: c + [0, 1, 0]); A.add(v, f, W(v), 'sole2')
        if detail:
            for z in (.078, .094, .110, .126): v, f = tube([S(z, a, .0012) for a in np.linspace(1.0, np.pi - 1.0, 5)], .0030, 3); A.add(v, f, W(v), 'shoe2')
            for a0, a1 in ((.10, .62), (np.pi - .10, np.pi - .62)):
                for zz in (.035, .062): v, f = grid(np.array([[S(zz + .022 * k + w, a0 + (a1 - a0) * k, .0012) for w in (0, .013)] for k in np.linspace(0, 1, 4)])); f = orient(v, f, lambda c: np.stack([cx(c[:, 2]), 0 * c[:, 0] + .03, c[:, 2]], 1)); A.add(v, f, W(v), 'shoe2')
    return A.part('shoes')
shoes = shoes_()

# ── Collar + placket ─────────────────────────────────────────────────────
HB = bvh((V0, body))
def neck_r(y, t):
    h = HB.ray_cast(Vector((0, y, .022)), Vector((math.sin(t), 0, math.cos(t))), .2); return h[3] if h[0] is not None else .07
def stand(t):
    """Collar stand at angle t: top radius and height, then base radius and height."""
    c = math.cos(t); f = max(c, 0) ** 3; yt = 1.553 - .030 * c - .010 * f; nr = lambda y: float(np.mean([neck_r(y, t + d) for d in (-.25, 0, .25)])); r1 = nr(yt) + .0085; yb = yt - .026; return r1, yt, min(nr(yb) + .006, r1 + .008), yb
for L in loops(je.F):   # the jersey's neckline is pulled exactly onto the base of the stand
    if je.V[L, 1].mean() > 1.45:
        for i in L: t = math.atan2(je.V[i, 0], je.V[i, 2] - .022); _, _, r0, yb = stand(t); je.V[i] = [math.sin(t) * (r0 + .0015), yb + .003, .022 + math.cos(t) * (r0 + .0015)]
        free = np.ones(len(je.V)); free[L] = 0; je.V = smooth(je.V, je.F, 8, .5, free * ss(1.44, 1.49, je.V[:, 1]))
JB = bvh((je.V, je.F))
def on_jersey(p, off):
    q, n, _, _ = JB.find_nearest(Vector(p)); n = np.array(n); q = np.array(q); return q + n * off * (1 if n[1] > -.2 else -1)
def collar(nu=33, detail=True):
    A = Asm(); th = np.pi + np.linspace(-1, 1, nu) * (np.pi - .07); rows = [[] for _ in range(6)]
    for t in th:
        c = math.cos(t); f = max(c, 0) ** 3; sg = 1 if math.sin(t) > 0 else -1; r1, yt, r0, yb = stand(t); P = lambda r, y, tt=t: np.array([math.sin(tt) * r, y, .022 + math.cos(tt) * r]); tt = t + sg * .16 * f; lf = .036 + .020 * f
        top_ = P(r1 + .0055, yt + .002); e = on_jersey(P(r1 + .006 + lf * .72, yt - lf * .74, tt), .0065); m = top_ * .45 + e * .55 + (P(1, 0, t) - P(0, 0, t)) * .0045 + [0, .004, 0]
        for q, p in zip(rows, (P(r0, yb), P(r1, yt - .002), top_, m, e, e * .985 + np.array([0, 1.5, .02]) * .015 - [0, .0045, 0])): q.append(p)
    R = np.array(rows); W = nearest_jw
    v, f = grid(R[:3]); f = orient(v, f, lambda c: c + (c - [0, 0, .022]) * [1, 0, 1]); A.add(v, f, W(v), 'collar', np.repeat([.45, .8, 1], nu))
    v, f = grid(R[2:5]); f = orient(v, f, lambda c: c * [0, 1, 0] + [0, -.05, .022]); A.add(v, f, W(v), 'collar', np.repeat([1, 1, .92], nu))
    v, f = grid(R[4:]); f = orient(v, f, lambda c: c + [0, 1, 0]); A.add(v, f, W(v), 'collar', .6)
    if detail:
        ys = np.linspace(1.500, 1.385, 7); hit = [(y, h[0].z) for y in np.linspace(1.485, 1.38, 15) if (h := JB.ray_cast(Vector((0, y, .5)), Vector((0, 0, -1.))))[0] is not None]; fit = np.polyfit(*zip(*hit), 2); up = max(z - np.polyval(fit, y) for y, z in hit)
        rowz = [[[x, y, np.polyval(fit, y) + up + o] for x, o in ((-.0145, -.0045), (-.0140, .0038), (0, .0050), (.0140, .0038), (.0145, -.0045))] for y in ys]   # one smooth strip, however the shirt creases under it
        v, f = grid(np.array(rowz)); f = orient(v, f, lambda c: c - [0, 0, 1]); A.add(v, f, W(v), 'collar', np.tile([.6, .95, 1, .95, .6], 7))
        for y in (1.478, 1.440, 1.402): z = np.interp(-y, -ys, [q[2][2] for q in rowz]); v, f = grid(np.array([[[r * math.sin(a), y + r * math.cos(a), z + h] for a in np.linspace(0, 2 * np.pi, 7)[:-1]] for r, h in ((.0052, -.001), (.0045, .0022), (.0004, .0024))]), True); f = orient(v, f, lambda c: c - [0, 0, 1]); A.add(v, f, W(v), 'collar2')
    return A.part('collar')
_jk = cKDTree(je.V)
def nearest_jw(V): d, i = _jk.query(np.asarray(V).reshape(-1, 3), k=6); k = 1 / (d + .01); k /= k.sum(1, keepdims=True); return (je.W[i] * k[..., None]).sum(1)
collar_p = collar()

# ── Eyes ─────────────────────────────────────────────────────────────────
def eyes(n=12, m=3):
    A = Asm(); C_ = []
    for s, g in ((1, 'helper-l-eye'), (-1, 'helper-r-eye')):
        q = V0[grp(g)]; c = (q.min(0) + q.max(0)) / 2; r = np.ptp(q[:, 1]) / 2; C_.append(c); P = []
        for a in np.linspace(.04, 1.35, m + 1): P.append([[c[0] + r * math.sin(a) * math.sin(t), c[1] + r * math.sin(a) * math.cos(t), c[2] + r * math.cos(a) * (1.02 if a < .5 else 1)] for t in np.linspace(0, 2 * np.pi, n, endpoint=False)])
        v, f = grid(np.array(P), True); f = orient(v, f, lambda x: x * 0 + c); f.append(list(range(n)) if np.cross(v[1] - v[0], v[n - 1] - v[0])[2] > 0 else list(range(n))[::-1])
        uv = np.array([cell_uv('eye', .5 + .5 * (a[0] - c[0]) / r, .5 - .5 * (a[1] - c[1]) / r) for a in v]); A.add(v, f, {'head': 1}, 'eye', 1, uv)
    global EYE_R; EYE_R = r; return A, C_[0]
_e, EYE_L = eyes()
# A dark plug sits right behind the lips so the mouth reads as a soft shadow line, never a hole.
_hf = [list(f) for f in headF]; ring_n = lambda n: np.linspace(0, 2 * np.pi, n, endpoint=False)
for L in loops(_hf):
    q = V0[L]
    if abs(q[:, 0].mean()) < .01 and q[:, 2].mean() > .10 and 1.60 < q[:, 1].mean() < 1.68:
        a_ = ring_n(18); xs = np.sin(a_) * .0262; o = np.argsort(q[:, 0]); v = np.stack([xs, np.interp(xs, q[o, 0], q[o, 1]) + np.cos(a_) * .0062, np.interp(xs, q[o, 0], q[o, 2]) - .0045 - .003 * np.abs(np.cos(a_))], 1); c = np.append(v, [[0, q[:, 1].mean(), q[:, 2].max() - .0035]], 0); n = len(v); f = [[i, (i + 1) % n, n] for i in range(n)]; f = orient(c, f, lambda x: x - [0, 0, 1]); _e.add(c, f, {'head': 1}, 'beard2')
        MOUTH = q.mean(0); print('mouth', q.min(0).round(4), q.max(0).round(4), len(L))
MOUTHPLUG = (c, f); eye = _e.part('eyes')
# ── Hair, beard, caps from the scalp ─────────────────────────────────────
hV = head.V; hn = normals(hV, head.F)
_HL = np.radians([0, 20, 33, 43, 48, 52, 55, 60, 63, 66, 84, 89, 95, 110, 150, 180]), np.array([1.777, 1.779, 1.773, 1.758, 1.738, 1.702, 1.684, 1.678, 1.692, 1.719, 1.721, 1.700, 1.662, 1.644, 1.632, 1.627])
def hairline(p):   # >0 inside hair: temples, sideburns in front of the ear, nape behind it
    x, y, z = p.T; t = np.arctan2(np.abs(x), z - .02); r = np.hypot(x, z - .02); g = lambda q: np.interp(q, *_HL); L = (g(t - .05) + g(t) * 2 + g(t + .05)) / 4; sl = (g(t + .06) - g(t - .06)) / .12 / np.maximum(r, .03)
    return (y - L) / np.sqrt(1 + np.minimum(np.abs(sl), 3) ** 2)
def lock(v, s, k=.22):   # clumps of hair running back from the forehead
    a = np.arctan2(v[:, 0], np.maximum(v[:, 1] - 1.70, .01)) * .085; return fbm(np.stack([a, v[:, 1] * k, v[:, 2] * k], 1), s, 2)
def shell(pick, thick, name, cell, it=2, sink=.006, sub=1, soft=.012):
    """Surface grown off the skin; it dives under the skin past its edge so the outline is smooth."""
    k = pick(hV); F = [f for f in head.F if max(k[f]) > -.004]; v, f, w = compact(np.concatenate([hV, hn, k[:, None]], 1), F, head.W)
    p = subdiv(Part(v[:, :3], f, only(len(v), {'head': 1}), uv_cell(cell), name), sub); d, i = cKDTree(hV).query(p.V, k=3); wt = 1 / (d + 1e-5); wt /= wt.sum(1, keepdims=True)
    n = (hn[i] * wt[..., None]).sum(1); kk = pick(p.V); kk = smooth(np.stack([kk] * 3, 1), p.F, 2)[:, 0]
    e = ss(-.002, soft, kk); p.V = p.V + n * (-sink * (1 - e) + e * thick(p.V, kk))[:, None]; p.V = smooth(p.V, p.F, it, .35); return p
def nz(v, s, o=2): return fbm(v, s, o)
def add(p, extra, name):
    if name in ('flow', 'bob', 'curls'): p = decim(p, 760)
    v, f, w, c = merge([(p.V, p.F, p.W, 'h')] + extra); return Part(v, f, w, p.uv, name)
rec = lambda p: hairline(p) - .030 * ss(.0, .06, p[:, 2]) * (1 - .55 * np.exp(-(p[:, 0] / .018) ** 2))
top_ = lambda v: ss(1.76, 1.82, v[:, 1]); fr_ = lambda v: ss(.0, .10, v[:, 2])
HAIR = {}
HAIR['buzz'] = shell(hairline, lambda v, k: .0022 + 0 * k, 'x', 'hair')
HAIR['short'] = shell(hairline, lambda v, k: .0055 + .009 * top_(v) + .0045 * lock(v, 95) * (.4 + .6 * top_(v)), 'x', 'hair')
HAIR['receding'] = shell(rec, lambda v, k: .004 + .005 * top_(v) + .003 * lock(v, 95), 'x', 'hair')
HAIR['side'] = shell(hairline, lambda v, k: .0055 + (.006 + .013 * ss(-.05, .03, v[:, 0])) * top_(v) - .0075 * np.exp(-((v[:, 0] + .036) / .0045) ** 2) * top_(v) + .005 * nz(v * [1.4, .5, .5], 70) * top_(v), 'x', 'hair')
HAIR['quiff'] = shell(hairline, lambda v, k: .0055 + (.010 + .024 * fr_(v)) * top_(v) + .008 * lock(v, 75) * top_(v), 'x', 'hair')
HAIR['curly'] = shell(hairline, lambda v, k: .010 + .014 * top_(v) + .016 * np.abs(nz(v, 70)), 'x', 'hair', 1)
HAIR['afro'] = shell(hairline, lambda v, k: .008 + (.022 + .018 * top_(v)) * ss(1.675, 1.745, v[:, 1]) + .014 * np.abs(nz(v, 75)), 'x', 'hair', 1)
_q = lambda p: (p.V, p.F, p.W, 'h')
moh = lambda p: np.minimum(hairline(p), .022 - np.abs(p[:, 0])); HAIR['mohawk'] = add(shell(moh, lambda v, k: .028 + .008 * nz(v * [.4, 1, 1], 70), 'x', 'hair', 1), [_q(shell(hairline, lambda v, k: .0022 + 0 * k, 'x', 'hair'))], 'mohawk')
fade = lambda p: np.minimum(hairline(p), (p[:, 1] - 1.758 - .012 * ss(.05, -.06, p[:, 2])) * 1.2)
HAIR['fade'] = add(shell(fade, lambda v, k: .009 + .012 * top_(v) + .007 * lock(v, 85), 'x', 'hair', 1), [_q(shell(hairline, lambda v, k: .0020 + 0 * k, 'x', 'hair'))], 'fade')
HAIR['spiky'] = shell(hairline, lambda v, k: .0055 + top_(v) * (.008 + .030 * np.clip(nz(v, 80, 1) * 1.6, 0, 1)), 'x', 'hair', 0)
HAIR['wavy'] = shell(hairline, lambda v, k: .012 + .014 * top_(v) + .008 * np.sin(v[:, 2] * 105 + 5 * nz(v, 22)) * (.35 + .65 * top_(v)) + .004 * lock(v, 60), 'x', 'hair', 1)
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
    x, y, z = p.T; ax = np.abs(x); f = ss(.055, .092, z); side_ = 1.640 + .070 * ss(.02, .075, z); line = (front + .010 * ss(.0, .05, ax) * 0) * f + side_ * (1 - f); ear = (ax > .064) & (y < 1.718) & (y > 1.63) & (z > .022) & (z < .066); return np.where(ear, -1, np.where(z < -.02, np.minimum(y - 1.612, .03), y - line))
part_ = lambda v: np.exp(-(v[:, 0] / .0045) ** 2) * top_(v)
sleek = lambda t: shell(fline, lambda v, k: t + .010 * top_(v) - .006 * part_(v) + .0025 * nz(v * [2, .4, .4], 80), 'x', 'hair', 2)
full = shell(fline, lambda v, k: .017 + .012 * top_(v) - .008 * part_(v) + .004 * nz(v * [1.4, .3, 1], 70), 'x', 'hair', 2)
def fall(lo, r0, span, wave, flare=.0, n=27, m=8):
    P = []; q = np.linspace(np.pi - span, np.pi + span, n)
    for k in np.linspace(0, 1, m):
        y = 1.744 + (lo - 1.744) * k; r = r0 + flare * k + .010 * math.sin(k * np.pi); ear = lambda t: .015 * math.exp(-((abs(t - np.pi) - 1.85) / .42) ** 2); neck = 1 - .13 * ss(.25, .75, k)
        P.append([[math.sin(t) * (.080 + r + ear(t)) * neck + wave * .6 * math.sin(k * 15 + t * 2) * k, y + .016 * abs(math.sin(t * 5)) * k * k, .024 + math.cos(t) * (.070 + r) * (1 - .06 * k) - .012 * k + wave * math.sin(t * 17 + k * 11) * (.35 + k)] for t in q])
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
# Beard regions as signed distances (metres, >0 inside), measured off the face: lips y 1.616-1.641, nose base 1.652, chin 1.585.
def lips_k(p): return (np.sqrt((p[:, 0] / .0285) ** 2 + ((p[:, 1] - 1.6285) / .0118) ** 2) - 1) * .0118
def beard_k(p):
    x, y, z = p.T; ax = np.abs(x); top = np.interp(ax, [0, .004, .010, .022, .031, .038, .050, .060, .067, .074], [1.6495, 1.6505, 1.6520, 1.6500, 1.6430, 1.6400, 1.6480, 1.6640, 1.6880, 1.7000])
    low = np.interp(z, [.05, .075, .105, .135, .155], [1.628, 1.609, 1.592, 1.581, 1.575]); return np.minimum(np.minimum((top - y) * .85, y - low), np.minimum((z - .056) * .9, lips_k(p)))
tk = lambda p: np.where(p[:, 2] > .11, np.minimum(beard_k(p), np.minimum(p[:, 1] - 1.6325 + .10 * np.abs(p[:, 0]), .034 - np.abs(p[:, 0]))), -1)
hk = lambda p: np.maximum(tk(p), np.where(p[:, 2] > .09, np.minimum(np.minimum(np.abs(p[:, 0]) - .0265, .0385 - np.abs(p[:, 0])), np.minimum(1.643 - p[:, 1], p[:, 1] - 1.592)), -1))
gk = lambda p: np.maximum(tk(p), np.minimum(beard_k(p), .0345 - np.abs(p[:, 0])))
bk = lambda p: np.minimum(beard_k(p) - .004, 1.668 - p[:, 1] + 0 * p[:, 0]); rough_ = lambda v, a: a * fbm(np.stack([v[:, 0], v[:, 1] * .35, v[:, 2] * .6], 1), 110, 2); chin_ = lambda v: ss(1.632, 1.595, v[:, 1]) * ss(.05, .11, v[:, 2])
BEARD = dict(short=shell(bk, lambda v, k: .0030 + .0015 * chin_(v) + rough_(v, .0012), 'x', 'beard', 1, .005, 1, .013), full=shell(bk, lambda v, k: .0036 + .0075 * chin_(v) + rough_(v, .0035), 'x', 'beard', 1, .005, 1, .013),
    long=shell(bk, lambda v, k: .0080 + .004 * chin_(v) + rough_(v, .004), 'x', 'beard', 1, .005, 1, .013), goatee=shell(gk, lambda v, k: .0042 + .003 * chin_(v) + rough_(v, .0015), 'x', 'beard', 1, .005, 1, .013), tache=shell(tk, lambda v, k: .0046 + rough_(v, .0015), 'x', 'beard', 1, .005, 1, .013), handlebar=shell(hk, lambda v, k: .0050 + rough_(v, .0015), 'x', 'beard', 1, .005, 1, .013))
q = BEARD['long']; dn = ss(1.625, 1.580, q.V[:, 1]) * ss(.03, .10, q.V[:, 2]); q.V[:, 1] -= .050 * dn; q.V[:, 2] += .012 * dn; q.V[:, 0] *= 1 - .25 * dn
np.save(WORK + '/eye.npy', EYE_L)

BACK = {"quiff", "wavy", "mohawk", "bun", "ponytail", "highpony", "lowbun", "side"}

# ── Headgear: closed-form shells, so every seam, peak and vent sits exactly on the surface ──
HC = np.array([0, 1.735, .037]); HD = {'head': 1}
class Shell:
    """Superellipsoid crown. at(t, k): t = angle from the front, k = 0 at the crown .. 1 at the edge."""
    def __init__(s, rx, ry, zf, zb, low, n=2.2, m=2.0): s.rx, s.ry, s.zf, s.zb, s.low, s.n, s.m = rx, ry, zf, zb, low, n, m
    def xz(s, x, y, back=False):
        e = np.clip(1 - np.abs((y - HC[1]) / s.ry) ** s.n if y > HC[1] else 1., 0, 1) ** (s.m / s.n); return HC[2] + (-s.zb if back else s.zf) * max(e - abs(x / s.rx) ** s.m, 0) ** (1 / s.m)
    def ring(s, y): return np.clip(1 - np.abs(np.maximum(y - HC[1], 0) / s.ry) ** s.n, 0, 1) ** (1 / s.n)
    def at(s, t, k, o=0.):
        yl = s.low(t); a0 = math.asin(np.clip((max(yl, HC[1]) - HC[1]) / s.ry, 0, 1) ** (s.n / 2)); y = HC[1] + s.ry * math.sin(np.pi / 2 + (a0 - np.pi / 2) * k) ** (2 / s.n) if yl >= HC[1] else None
        if y is None:   # below the widest line the wall drops straight, then tucks in a little
            L = np.pi / 2 * s.ry * .9; tot = L + HC[1] - yl; q = k * tot
            y = HC[1] + s.ry * math.sin(np.pi / 2 * (1 - q / L)) ** (2 / s.n) if q < L else HC[1] - (q - L)
        r = float(s.ring(y)) * (1 - .9 * max(HC[1] - y, 0) ** 1.35 * 1.6); c, q = math.cos(t), math.sin(t); z = s.zf if c > 0 else s.zb; d = (abs(q / s.rx) ** s.m + abs(c / z) ** s.m) ** (-1 / s.m)
        return np.array([HC[0] + q * (d * r + o), y + o * .5 * (y - HC[1]) / s.ry, HC[2] + c * (d * r + o)])
def ring_t(n): return np.linspace(0, 2 * np.pi, n, endpoint=False)
ctr = lambda c: np.stack([0 * c[:, 0], np.minimum(c[:, 1], HC[1]), 0 * c[:, 0] + HC[2]], 1)
def brim(A, S, span, reach, wide, arch, dip, cell, nt=17, nk=5, thick=.0032, lift=.002, cell2=None):
    """Curved peak: round outline, arched across, thickness and a stitched edge."""
    t = np.linspace(-1, 1, nt); P = []
    e = np.array([S.at((q * span) % (2 * np.pi), 1, .001) for q in t]); zE = e[0][2]
    for k in np.linspace(0, 1, nk):
        a = t * np.pi / 2; o = np.stack([wide * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .9, 0 * t, zE + (e[nt // 2][2] + reach - zE) * np.abs(np.cos(a)) ** .72], 1)
        q = e * (1 - k) + o * k; q[:, 1] = e[:, 1] + lift - dip * k ** 1.4 * np.abs(np.cos(a)) ** .5 - arch * (np.abs(q[:, 0]) / wide) ** 2 * (.35 + .65 * k); P.append(q)
    P = np.array(P); v, f = grid(P); f = orient(v, f, lambda c: c - [0, 1, 0]); ao = np.repeat(np.interp(np.linspace(0, 1, nk), [0, .2, .8, 1], [.70, 1, 1, .93]), nt); A.add(v, f, HD, cell, ao)
    b = v - [0, thick, 0]; A.add(b, flip(f), HD, cell2 or cell, .62); v2, f2 = grid(np.array([P[-1], P[-1] - [0, thick, 0]])); A.add(v2, orient(v2, f2, lambda c: c * 0 + [0, 1.75, .08]), HD, cell, .85)
def cap(nu=48, nk=9, lo=False):
    A = Asm(); low = lambda t: 1.7585 - .0135 * (1 - math.cos(t)) * .5 - .006 * math.sin(t) ** 2; S = Shell(.0890, .1020, .1265, .1150, low, 2.45, 2.12); T = ring_t(nu); K = np.linspace(0, 1, nk) ** .9; K[0] = .02
    seam = lambda i: (not lo) and i % (nu // 6) == 0   # six stitched panels
    P = np.array([[S.at(t, k, -.0011 if seam(i) and k < .93 else 0) for i, t in enumerate(T)] for k in K]); v, f = grid(P, True); f = orient(v, f, ctr); ao = np.array([[(.62 if seam(i) and .05 < k < .95 else 1.) * (.86 if k > .97 else 1) for i in range(nu)] for k in K]).ravel(); A.add(v, f, HD, 'cap', ao)
    # sweatband edge turning in
    e = P[-1]; q = HC * [1, 0, 1] + (e - HC * [1, 0, 1]) * [.93, 1, .93] + [0, .004, 0]; v, f = grid(np.array([e, e - [0, .0018, 0], q]), True); A.add(v, orient(v, f, lambda c: c + [0, .05, 0] - (c - HC) * [.2, 0, .2]), HD, 'cap2', np.repeat([.9, .8, .4], nu))
    brim(A, S, .92, .064, .083, .017, .013, 'cap2', 11 if lo else 19, 3 if lo else 5)
    if not lo: b = np.array([[[r * math.sin(a), HC[1] + .1020 + h, HC[2] + r * math.cos(a)] for a in ring_t(8)] for r, h in ((.0075, -.0012), (.0065, .0022), (.0005, .0032))]); v, f = grid(b, True); A.add(v, orient(v, f, ctr), HD, 'cap2')
    return A.part('cap')
def hat():
    A = Asm(); S = Shell(.0895, .104, .127, .115, lambda t: 1.754, 2.6, 2.1); T = ring_t(32); K = np.linspace(.03, 1, 8); P = np.array([[S.at(t, k) for t in T] for k in K]); v, f = grid(P, True); A.add(v, orient(v, f, ctr), HD, 'cap', np.repeat(np.r_[np.ones(7), .75], 32))
    e = P[-1]; g = []; d = e - HC; d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True)
    for k in np.linspace(0, 1, 5): q = e + d * .070 * k; q[:, 1] -= .014 * k ** 1.5 + .007 * k * np.cos(2 * T); g.append(q)
    v, f = grid(np.array(g), True); f = orient(v, f, lambda c: c - [0, 1, 0]); A.add(v, f, HD, 'cap', np.repeat([.7, 1, 1, 1, .9], 32)); A.add(v - [0, .003, 0], flip(f), HD, 'cap', .6); v, f = grid(np.array([g[-1], g[-1] - [0, .003, 0]]), True); A.add(v, orient(v, f, ctr), HD, 'cap')
    v, f = grid(np.array([[S.at(t, k, .0018) for t in T] for k in (.80, .84, .97, 1.)]), True); A.add(v, orient(v, f, ctr), HD, 'cap2', np.repeat([.7, 1, 1, .7], 32)); return A.part('hat')
def helmet():
    A = Asm(); low = lambda t: 1.757 - .098 * ss(.50, .18, math.cos(t)) + .012 * ss(-.55, -.95, math.cos(t)); S = Shell(.1045, .1170, .1400, .1330, low, 2.15, 2.1); T = ring_t(38); K = np.linspace(0, 1, 9); K[0] = .02
    P = np.array([[S.at(t, k) for t in T] for k in K]); v, f = grid(P, True); A.add(v, orient(v, f, ctr), HD, 'helmet', np.repeat(np.r_[np.ones(8), .72], 38))
    e = P[-1]; q = HC * [1, 0, 1] + (e - HC * [1, 0, 1]) * [.90, 1, .90] + [0, .006, 0]; v, f = grid(np.array([e + (e - HC) * [.018, 0, .018] + [0, .004, 0], e + (e - HC) * [.018, 0, .018] - [0, .003, 0], q]), True); A.add(v, orient(v, f, lambda c: c + [0, .06, 0] - (c - HC) * [.3, 0, .3]), HD, 'grille2', np.repeat([1, .9, .3], 38))
    brim(A, S, .80, .052, .080, .010, .010, 'helmet', 15, 3, .0045)
    # raised centre ridge in the second colour, and two rows of vents
    def surf(x, y, back, o): z = S.xz(x, y, back); n = np.array([x / S.rx ** 2, max(y - HC[1], 0) / S.ry ** 2, (z - HC[2]) / (S.zb if back else S.zf) ** 2]); return np.array([x, y, z]) + n / np.linalg.norm(n) * o
    def arc(x0, x1, a0, a1, n, o, tap=0):
        R = []
        for a in np.linspace(a0, a1, n):
            y = HC[1] + S.ry * math.cos(a) ** (2 / S.n) * .998; bk = a < 0; w = 1 - tap * abs(a) / 1.5; R.append([surf(x0 * w, y * 1. - 0, bk, .0002), surf(x0 * w * .86 + x1 * w * .14, y, bk, o), surf((x0 + x1) / 2 * w, y, bk, o * 1.15), surf(x1 * w * .86 + x0 * w * .14, y, bk, o), surf(x1 * w, y, bk, .0002)])
        return R
    top = np.concatenate([arc(-.021, .021, -1.42, -.06, 7, .0042, .25), arc(-.021, .021, .06, 1.33, 7, .0042, .25)]); v, f = grid(top); A.add(v, orient(v, f, ctr), HD, 'cap2', np.tile([.55, 1, 1, 1, .55], 14))
    for sx in (1, -1):
        for a0, a1 in ((.16, .42), (.54, .80), (-.42, -.16), (-.80, -.54)): v, f = grid(np.array(arc(.040 * sx, .053 * sx, a0, a1, 3, .0012))[:, [0, 2, 4]]); A.add(v, orient(v, f, ctr), HD, 'grille2', .5)
        c = S.at(1.22 * sx % (2 * np.pi), .985, .002) + [0, .036, 0]; d = ring_t(8); n = np.array([sx * .97, 0, .24]); u_ = np.array([0, 1, 0]); w_ = np.cross(n, u_); v, f = grid(np.array([[c + n * h + r * (u_ * math.cos(a) + w_ * math.sin(a)) for a in d] for r, h in ((.0105, -.001), (.0095, .004), (.0005, .0045))]), True); A.add(v, orient(v, f, ctr), HD, 'grille2')
    # Grille: a clear gap for the eyes, then four close bars in bright steel
    def bar(pts, r=.0029): v, f = tube(pts, r, 4); A.add(v, f, HD, 'grille')
    zc = HC[2] - .002; ex = lambda y: np.interp(y, [1.585, 1.605, 1.63, 1.665, 1.70], [.084, .096, .103, .1075, .1085]); ez = lambda y: np.interp(y, [1.585, 1.605, 1.63, 1.665, 1.70], [.134, .150, .158, .160, .157])
    pt = lambda y, t, dy=.0: np.array([math.sin(t) * ex(y), y + dy * math.sin(abs(t)) ** 2, zc + math.cos(t) * ez(y)])
    for y in (1.678, 1.656, 1.634, 1.612, 1.590): bar([pt(y, t, .012) for t in np.linspace(-1.5, 1.5, 11)], .0036 if y > 1.67 or y < 1.6 else .0031)
    for t in (-.42, .42): bar([pt(y, t, .012) for y in (1.678, 1.65, 1.62, 1.590)], .0031)
    for t in (-1.38, 1.38): bar([S.at(t % (2 * np.pi), .90, .004)] + [pt(y, t, .012) for y in (1.700, 1.678, 1.65, 1.62, 1.590)], .0036)
    return A.part('helmet')
def patka(nu=48, nk=11):   # thin cloth tied tight over the hair, gathered into a small top knot
    A = Asm(); S = Shell(.0850, .0965, .1255, .1100, lambda t: 1.768 - .058 * ((1 - math.cos(t)) * .5) ** .8, 2.1, 2.05); T = ring_t(nu); K = np.linspace(.03, 1, nk)
    fold = lambda t, k: .0024 * abs(math.sin(t * 5.5 + 2.5 * k)) * ss(1, .6, k) + .0022 * math.sin(k * 15 + math.cos(t) * 3)
    P = np.array([[S.at(t, k, fold(t, k)) for t in T] for k in K]); v, f = grid(P, True); A.add(v, orient(v, f, ctr), HD, 'cap2', np.array([[.66 + .34 * min(1, abs(math.sin(t * 5.5 + 2.5 * k)) * 2 + ss(.5, .8, k)) for t in T] for k in K]) * np.r_[np.ones(nk - 1), .8][:, None])
    e = P[-1]; q = e * [.93, 1, .93] + [0, .004, .003]; v, f = grid(np.array([e, q]), True); A.add(v, orient(v, f, lambda c: c + [0, 1, 0]), HD, 'cap2', .5); c0 = np.array([0, HC[1] + .099, HC[2] + .030])
    k = np.array([[[math.sin(a) * math.sin(b) * .021 * (1 + .10 * math.sin(b * 4 + a * 3)), math.cos(a) * .0165, math.sin(a) * math.cos(b) * .021 * (1 + .10 * math.sin(b * 4 + a * 3))] for b in ring_t(12)] for a in np.linspace(.05, 2.2, 7)]) + c0; v, f = grid(k, True); A.add(v, orient(v, f, lambda c: c * 0 + c0), HD, 'cap2', np.repeat([1, 1, 1, .95, .85, .65, .45], 12)); return A.part('patka')
def turban(nu=36, nk=18):
    A = Asm(); S = Shell(.108, .122, .137, .128, lambda t: 1.756 + .010 * abs(math.sin(t * .5 + .0)) ** .5 * 0 - .034 * (1 - math.cos(t)) * .5, 2.1, 2.05); T = ring_t(nu); K = np.linspace(.03, 1, nk)
    ph = lambda t, k: (k * 7.5 + (1 - abs(math.sin(t / 2))) * (-1.6) * k) % 1; P = np.array([[S.at(t, k, .0075 * ph(t, k) - .010 * ss(.90, 1, k)) for t in T] for k in K]); v, f = grid(P, True); A.add(v, orient(v, f, ctr), HD, 'cap2', np.array([[.62 + .38 * min(1, ph(t, k) * 2.5) for t in T] for k in K])); return A.part('turban')
def headband():
    A = Asm(); S = Shell(.0850, .1000, .1225, .1110, lambda t: 1.750 - .016 * (1 - math.cos(t)) * .5, 2.1, 2.05); T = ring_t(36); v, f = grid(np.array([[S.at(t, k, o) for t in T] for k, o in ((.78, -.003), (.80, .003), (.89, .0042), (.98, .003), (1, -.003))]), True); A.add(v, orient(v, f, ctr), HD, 'cap2', np.repeat([.6, .95, 1, .95, .6], 36)); return A.part('headband')
def shades():
    A = Asm()
    for s in (1, -1):
        g = np.array([[[s * (.007 + .060 * u), 1.7085 + (.0135 - .029 * w) * (1 - .22 * u), .1725 - .058 * u ** 2.0 + .003 * math.sin(w * np.pi)] for u in np.linspace(0, 1, 7)] for w in np.linspace(0, 1, 5)]); v, f = grid(g); f = orient(v, f, lambda c: c * [.5, 1, 0]); A.add(v, f, HD, 'grille2'); A.add(v - [0, 0, .002], flip(f), HD, 'grille2', .5)
        v, f = tube([[s * .064, 1.716, .118], [s * .080, 1.714, .07], [s * .083, 1.708, .02]], .0024, 4); A.add(v, f, HD, 'grille2')
    v, f = tube([[-.010, 1.716, .1735], [0, 1.718, .1745], [.010, 1.716, .1735]], .0022, 4); A.add(v, f, HD, 'grille2'); return A.part('shades')

# ── Pads: seven padded canes, a three-roll knee, piping and buckled straps ──
def pads():
    A = Asm(); rc = .0215
    for s in (1, -1):
        k, an = side('calf', s), side('foot', s); d = an - k; L = np.linalg.norm(d); d = d / L; f_ = np.array([0, 0, 1.]) - d * d[2]; f_ /= np.linalg.norm(f_); r_ = np.cross(d, f_) * -1; w = {'calf_l' if s > 0 else 'calf_r': 1}; ax = k + f_ * .004
        edge = np.linspace(-1.22, 1.22, 8); th, gr = [-1.86, -1.50], [0, 0]
        for i in range(7): a, b = edge[i], edge[i + 1]; th += [a, a + (b - a) * .22, a + (b - a) * .78]; gr += [1, 0, 0]
        th += [1.22, 1.50, 1.86]; gr += [1, 0, 0]; th, gr = np.array(th), np.array(gr, float)
        qs = [(-.190, 'e'), (-.180, 'c'), (-.094, 'c'), (-.086, 'g')]
        for i in range(3): q0 = -.086 + .052 * i; qs += [(q0 + .012, 'r'), (q0 + .040, 'r'), (q0 + .052, 'g')]
        qs += [(.078, 'c'), (.21, 'c'), (.34, 'c'), (L * .93, 'c'), (L * .965, 'e')]; P, AO = [], []
        for q, kd in qs:
            base = np.interp(q, [-.19, -.09, 0, .08, .20, .34, L], [.080, .074, .072, .068, .066, .060, .064]); row, ar = [], []
            for t, g in zip(th, gr):
                e = np.clip((abs(t) - 1.22) / .64, 0, 1); T_ = .026 * (1 - .75 * e)
                T_ += .007 if kd == 'r' else 0; dep = g * (.009 if kd == 'c' else .003); T_ -= dep; shade_ = 1 - .52 * g * (kd == 'c') - .10 * g * (kd == 'r')
                if kd == 'g': T_ -= .007 * (1 - e); shade_ = .5 + .4 * e
                if kd == 'e': T_ -= .010 * (1 - e); shade_ = .85
                fl = 1 + .06 * ss(-.05, -.19, q); rr = (base + T_) * fl; top = .016 * (1 - math.cos(t * .8)) * ss(-.09, -.19, q) - .014 * (1 - math.cos(t * .8)) * ss(L * .8, L, q)
                row.append(ax + d * (q + top) + f_ * rr * math.cos(t) * (.97 if abs(t) < 1.2 else 1) + r_ * rr * math.sin(t) * 1.03); ar.append(shade_)
            P.append(row); AO.append(ar)
        P = np.array(P); v, F = grid(P); axis = lambda c: ax + ((c - ax) @ d)[:, None] * d; F = orient(v, F, axis); A.add(v, F, w, 'pad', np.array(AO))
        In = np.array([[axis(p[None])[0] + (p - axis(p[None])[0]) * .74 for p in row[::4]] for row in P[[0, 2, 4, 8, 12, 14, -1]]]); g_, gf = grid(In); A.add(g_, flip(orient(g_, gf, axis)), w, 'strap', .7)
        for a_, b_ in ((P[0][::4], In[0]), (P[-1][::4], In[-1])): g_, gf = grid(np.array([a_, b_])); gf = orient(g_, gf, lambda c: ax + d * L * .4 + (c - axis(c)) * .9); A.add(g_, gf, w, 'pad', .75)
        for c_ in (P[:, 0][[0, 2, 4, 8, 12, 14, -1]], P[:, -1][[0, 2, 4, 8, 12, 14, -1]], P[0][::4]): g_, gf = tube(c_, .0044, 3); A.add(g_, gf, w, 'pad2')   # piping in the team colour
        for q, R_ in ((.075, .084), (.20, .082), (.335, .076)):
            pth = [ax + d * q + f_ * R_ * math.cos(t) + r_ * R_ * math.sin(t) for t in np.linspace(1.72, 2 * np.pi - 1.72, 7)]; g_ = np.array([[p + d * h + (p - ax - d * q) * o for h, o in ((-.013, 0), (-.012, .05), (.012, .05), (.013, 0))] for p in pth]); g_, gf = grid(g_); A.add(g_, orient(g_, gf, axis), w, 'strap', np.tile([.7, 1, 1, .7], 7))
            b0 = pth[1 if s < 0 else -2]; o_ = (b0 - ax - d * q); o_ /= np.linalg.norm(o_); u_ = np.cross(d, o_); g_ = np.array([[b0 + o_ * h + d * .015 * a + u_ * .011 * b for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for h in (.003, .0085)]); g_, gf = grid(g_, True); gf.append([4, 5, 6, 7]); A.add(g_, orient(g_, gf, lambda c: c * 0 + b0), w, 'strap2')
    return A.part('pads')

# ── Gloves: every finger is a chain of padded rolls that follows its own bones ──
def handframe(sd):
    w, k = j('hand' + sd), j('middle_01' + sd); i = j('index_01' + sd) - j('pinky_01' + sd); h = k - w; h /= np.linalg.norm(h); i = i - h * (i @ h); i /= np.linalg.norm(i); p = np.cross(h, i); c = j('middle_03' + sd) - k; return w, h, i, p if p @ c > 0 else -p
def glove(name, keeper=False):
    A = Asm(); big = 1.32 if keeper else 1.
    for s, sd in ((1, '_l'), (-1, '_r')):
        wr, h, ix_, palm = handframe(sd); back = -palm
        for fn in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            a, b, c = (j(f'{fn}_0{i}{sd}') for i in (1, 2, 3)); tip = c + (c - b) / np.linalg.norm(c - b) * (.030 if fn != 'thumb' else .034); th = fn == 'thumb'; R0 = (.0168 if fn != 'pinky' else .0150) * (1.10 if keeper else 1) * (1.06 if th else 1)
            st = []   # centre, radius, shade, joint weights
            H1 = {'hand' + sd: 1}; B = [{f'{fn}_0{i}{sd}': 1} for i in (1, 2, 3)]
            if not th and not keeper: st += [(a - h * .064, .30, .7, H1), (a - h * .052, .98, 1, H1), (a - h * .014, 1.04, 1, H1)]
            else: st += [(a - (b - a) * .25, .9, .8, H1)]
            pin = .95 if keeper else .80; sh = .9 if keeper else .50
            for p, q, w0, w1 in ((a, b, B[0], B[0]), (b, c, B[1], B[1]), (c, tip, B[2], B[2])):
                j0 = {**{k_: .5 for k_ in (H1 if p is a else B[0] if p is b else B[1])}, **{k_: .5 for k_ in w0}}; st += [(p, pin, sh, j0), (p + (q - p) * .24, 1.05, 1, w0), (p + (q - p) * .78, 1.03, 1, w1)]
            st += [(tip, .70, .9, B[2]), (tip + (tip - c) * .16, .10, .9, B[2])]
            G, W_, O = [], [], []; n = 6
            for i, (p, r, ao, w0) in enumerate(st):
                t = st[min(i + 1, len(st) - 1)][0] - st[max(i - 1, 0)][0]; t /= np.linalg.norm(t); u_ = np.cross(t, back); u_ /= np.linalg.norm(u_); bk = np.cross(u_, t); bk *= np.sign(bk @ back) or 1
                rr = r * R0 if r > .05 or i else .004
                for q in ring_t(n): cb = math.cos(q); G.append(p + back * (.003 if not th else 0) + rr * (bk * cb * (1.10 if cb > 0 else .86) + u_ * math.sin(q) * 1.02)); W_.append(only(1, w0)[0]); O.append(ao if cb > -.2 else .5 + .5 * ao)
            v, f = grid(np.array(G).reshape(-1, n, 3), True); C0 = np.array([q[0] for q in st]); f = orient(v, f, lambda c_: C0[cKDTree(C0).query(c_)[1]])
            A.add(v, f, np.array(W_), ['glove' if np.dot(v[q].mean(0) - C0[cKDTree(C0).query(v[q].mean(0))[1]], back) > -.004 * big else 'glove2x' for q in f] if not keeper else 'glove', O)
        # palm block, then the cuff
        kn = [j(f'{x}_01{sd}') for x in ('index', 'pinky')]; mid = (kn[0] + kn[1]) / 2; hw_ = np.linalg.norm(kn[0] - kn[1]) / 2 + .009 * big; P, O = [], []
        for k_, wx, tz, ao in ((-.10, .62, .95, .6), (.18, .80, 1.05, .9), (.55, .95, .95, 1), (.92, 1.0, .85, .8), (1.0, .8, .4, .5)): c = wr + (mid - wr) * k_; P.append([c + ix_ * math.sin(q) * (hw_ + .004) * wx + palm * math.cos(q) * .0200 * big * tz + palm * .002 for q in ring_t(10)]); O += [ao] * 10
        v, f = grid(np.array(P), True); f = orient(v, f, lambda c_: wr + ((c_ - wr) @ h)[:, None] * h); A.add(v, f, {'hand' + sd: 1}, 'glove2x' if not keeper else 'glove2', O)
        el = j('lowerarm' + sd); d2 = (el - wr) / np.linalg.norm(el - wr); a_ = np.cross(d2, palm); a_ /= np.linalg.norm(a_); b_ = np.cross(d2, a_)
        prof = ((-.030, .036, .6, 'glove'), (-.020, .043, 1, 'glove'), (.004, .0435, 1, 'glove'), (.007, .040, .55, 'glove2'), (.010, .0425, 1, 'glove2'), (.030, .0425, 1, 'glove2'), (.034, .040, .85, 'glove2'), (.026, .024, .35, 'glove2')) if not keeper else ((-.026, .040, .6, 'glove2'), (-.014, .050, 1, 'glove2'), (.030, .057, 1, 'glove2'), (.034, .054, .6, 'glove'), (.040, .059, 1, 'glove'), (.070, .062, 1, 'glove'), (.074, .058, .8, 'glove'), (.060, .030, .3, 'glove'))
        g = [[wr + d2 * t + r * (a_ * math.cos(x) + b_ * math.sin(x) * .86) for x in ring_t(14)] for t, r, _, _ in prof]; v, f = grid(np.array(g), True); f = orient(v, f, lambda c_: wr + ((c_ - wr) @ d2)[:, None] * d2 + d2 * .0); cl = [prof[min(q) // 14 + (1 if False else 0)][3] for q in f]; A.add(v, f, np.array([only(1, {'hand' + sd: 1 - q, 'lowerarm' + sd: q})[0] for q in [float(ss(-.034, -.004, p[0])) for p in prof] for _ in range(14)]), cl, np.repeat([p[2] for p in prof], 14))
        if keeper:   # webbing between thumb and first finger
            t1, t2, i1, i2 = j('thumb_02' + sd), j('thumb_03' + sd), j('index_01' + sd), j('index_02' + sd); g = np.array([[t1 * (1 - k_) + i1 * k_, (t1 + t2) / 2 * (1 - k_) + (i1 + i2) / 2 * k_, t2 * (1 - k_) + i2 * k_] for k_ in np.linspace(0, 1, 5)]); v, f = grid(g); W_ = np.array([only(1, {'thumb_02' + sd: 1 - k_, 'index_01' + sd: k_})[0] for k_ in np.linspace(0, 1, 5) for _ in range(3)]); A.add(v + palm * .004, f, W_, 'glove2'); A.add(v + palm * .003, flip(f), W_, 'glove2')
    return A.part(name)

def folds(p, kind):
    """High-poly cloth, used only as the bake source: a few long, soft tension folds where cloth really pulls."""
    q = subdiv(p, 2); V = q.V; n = normals(V, q.F); x, y, z = V.T; d = np.zeros(len(V))
    def stroke(a, b, wa, amp, P=None):   # a ridge from a to b in (u, v) space, metres
        U = P; a, b = np.array(a), np.array(b); e = b - a; L = e @ e; k = np.clip((U - a) @ e / L, 0, 1); r = np.linalg.norm(U - a - k[:, None] * e, axis=1) / (wa * (.6 + .8 * k)); return amp * (np.exp(-r ** 2) - .45 * np.exp(-(r / 2.1) ** 2)) * np.sin(np.pi * np.clip(k * .9 + .08, 0, 1)) ** .7
    if kind == 'j':
        aw = armw(q); t = np.arctan2(x, z - .01); P = np.stack([t * .17, y], 1); tw = 1 - ss(.1, .6, aw)
        for s in (1, -1):
            for (a, b, w, m) in [((s * .205, 1.33), (s * .10, 1.22), .012, 5.5), ((s * .225, 1.31), (s * .125, 1.13), .013, 5.5), ((s * .24, 1.27), (s * .16, 1.05), .012, 4.5), ((s * .32, 1.33), (s * .43, 1.20), .013, 5.5), ((s * .30, 1.30), (s * .385, 1.10), .013, 5), ((s * .285, 1.12), (s * .20, 1.00), .013, 4), ((s * .05, 1.01), (s * .075, .90), .014, 4), ((s * .16, 1.02), (s * .15, .90), .013, 4.5), ((s * .33, 1.03), (s * .345, .90), .014, 4.5), ((s * .43, 1.05), (s * .42, .90), .014, 4), ((s * .13, 1.46), (s * .20, 1.38), .010, 3)]:
                d += stroke(a, b, w, m * 1e-3, P) * tw
        ua = np.array([1. if q_ > 0 else -1. for q_ in x]); k = np.array([proj(p_, side('upperarm', s_), side('lowerarm', s_)) for p_, s_ in zip(V, ua)]) * .27; a0 = np.arctan2(z - .02, (np.abs(x) - .30) * .75 + (y - 1.35) * .66); P = np.stack([a0 * .06, k], 1)
        for (a, b, w, m) in [((-.10, .02), (-.03, .13), .010, 5), ((.10, .02), (.04, .14), .010, 5), ((-.16, .05), (-.11, .19), .010, 4), ((.15, .06), (.12, .20), .010, 4), ((0., .09), (.02, .20), .011, 3)]: d += stroke(a, b, w, m * 1e-3, P) * ss(.35, .8, aw)
        d += .0011 * fbm(V * [1, .45, 1], 16., 2) * ss(1.5, 1.4, y)
    else:
        for s in (1, -1):
            LX = leg_axis(s); a = np.array([LX(v) for v in np.linspace(0, 1.05, 60)]); ax_ = np.stack([np.interp(y, np.linspace(0, 1.05, 60), a[:, 0]), np.interp(y, np.linspace(0, 1.05, 60), a[:, 2])], 1); t = np.arctan2((x - ax_[:, 0]) * s, z - ax_[:, 1]); P = np.stack([t * .08, y], 1); m_ = x * s > 0
            for (a, b, w, m) in [((-.08, .87), (.05, .95), .012, 6), ((-.09, .83), (.04, .87), .012, 5), ((-.10, .79), (.00, .78), .011, 4), ((.02, .74), (.03, .60), .014, 3.5), ((-.06, .60), (.06, .575), .011, 5), ((-.05, .545), (.07, .52), .011, 4), ((.13, .60), (.24, .57), .010, 6), ((.12, .55), (.24, .535), .010, 5.5), ((-.24, .57), (-.13, .55), .010, 5), ((.05, .50), (.03, .28), .014, 4), ((-.10, .45), (-.06, .22), .014, 4),
                ((-.09, .205), (.06, .185), .011, 5.5), ((-.05, .150), (.11, .165), .011, 7), ((-.12, .115), (.05, .105), .011, 7), ((.10, .12), (.23, .10), .011, 6), ((-.23, .16), (-.12, .13), .011, 6)]: d += np.where(m_, stroke(a, b, w, m * 1e-3, P), 0)
        d += .0011 * fbm(V * [1, .4, 1], 16., 2)
    q.V = V + n * d[:, None]; return q
def shade_rays(p, occ, dist=.075, nr=36, gain=.85):
    """Per-vertex ambient shade against the assembled figure."""
    rs = np.random.RandomState(3); D = rs.normal(size=(nr, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); n = normals(p.V, p.F); o = np.zeros(len(p.V))
    for i, (v, q) in enumerate(zip(p.V, n)):
        c = D @ q; hit = tot = 0.
        for d, w in zip(D, c):
            if abs(w) < .08: continue
            d = d * np.sign(w); w = abs(w); tot += w; h = occ.ray_cast(Vector(v + q * .0022), Vector(d), dist)
            if h[0] is not None: hit += w * (1 - .6 * h[3] / dist)
        o[i] = hit / max(tot, 1e-6)
    return np.clip(1 - gain * o, 0, 1)
def hairflow(V, back):
    c = np.arctan2(V[:, 0], V[:, 1] - 1.70) if back else np.arctan2(V[:, 0], V[:, 2] + .012); return np.abs(c) / np.pi, (V[:, 2] + .2) * 2 if back else (V[:, 1] - 1.2) * 1.5

def warm(V):   # redder elbows, knuckles and fingertips
    o = np.zeros(len(V))
    for sd in ('_l', '_r'):
        for n_, r_, a_ in [('lowerarm', .035, .5)] + [(f'{f}_0{i}', .010, .7) for f in ('index', 'middle', 'ring', 'pinky', 'thumb') for i in (1, 2, 3)]: o = np.maximum(o, a_ * np.exp(-(np.linalg.norm(V - j(n_ + sd), axis=1) / r_) ** 2))
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'): c = j(f'{f}_03{sd}'); t = c + (c - j(f'{f}_02{sd}')) * .9; o = np.maximum(o, .9 * np.exp(-(np.linalg.norm(V - t, axis=1) / .012) ** 2))
    return o

if __name__ == '__main__':
    import pickle
    def square(p):   # sleeve ends lie on one plane, also after decimation
        for L in loops(p.F):
            s = 1 if p.V[L][:, 0].mean() > 0 else -1; a, b = side('upperarm', s), side('lowerarm', s); d = b - a; L_ = np.linalg.norm(d); d = d / L_
            if abs(p.V[L][:, 0].mean()) > .27: p.V[L] -= (((p.V[L] - a) @ d) - SLEEVE * L_)[:, None] * d
            elif p.V[L][:, 1].mean() < 1: p.V[L, 1] = HEM
        return p
    up_ = lambda a: np.tile((side('upperarm', np.sign(a[0, 0])) - side('lowerarm', np.sign(a[0, 0]))) / .27 * .016, (len(a), 1)); rise = lambda a: np.tile([0, .016, 0], (len(a), 1))
    def hemmed(p, lo=False): return lip(lip(square(p), lambda c: c[1] < HEM + .06, .006, rise, lambda c: (.36, .492), lo), lambda c: abs(c[0]) > .27, .007, up_, lambda c: (.12 if c[0] > 0 else .37, .700), lo)
    cuffed = lambda p, lo=False: lip(p, lambda c: c[1] < .2, .006, rise, lambda c: (.06 if c[0] > 0 else .31, .985), lo)
    out = {}; hem_j = lambda V: np.maximum(np.maximum((V[:, 1] < HEM + .012) * 1., (np.abs(np.abs(V[:, 0]) - SX) < .002) * (V[:, 1] > 1.2)), np.maximum(np.array([proj(p_, side('upperarm', np.sign(p_[0]) or 1), side('lowerarm', np.sign(p_[0]) or 1)) for p_ in V]) > SLEEVE - .05, V[:, 1] > 1.49)); hem_t = lambda V: (V[:, 1] < .075) * 1.
    faces = lambda V: np.maximum(np.maximum(np.exp(-(np.linalg.norm(np.stack([np.abs(V[:, 0]) - .031, (V[:, 1] - EYE_L[1]) * 1.3], 1), axis=1) / .024) ** 4), np.exp(-(np.hypot(V[:, 0] * .8, (V[:, 1] - MOUTH[1]) * 1.2) / .026) ** 4)), .55 * np.exp(-(np.hypot(V[:, 0], V[:, 1] - 1.675) / .024) ** 4)) * (V[:, 2] > .07)
    hands = lambda V: np.array([.5 if proj(p_, *WR[1 if p_[0] > 0 else -1]) < -.02 else 0. for p_ in V])
    hiJ, hiT = folds(je, 'j'), folds(tr, 't'); hiH = subdiv(head, 1)
    P = dict(head=guard(head, 3300, faces), arms=tuck_arm(guard(arms, 1800, hands)), jersey=hemmed(guard(je, 2200, hem_j)), trousers=cuffed(guard(tr, 1500, hem_t)), shoes=shoes, collar=collar_p, eyes=eye)
    ae, _ = eyes(9, 2); ae.add(MOUTHPLUG[0][[0, 3, 6, 9, 12, 15, 18]], [[0, 1, 6], [1, 2, 6], [2, 3, 6], [3, 4, 6], [4, 5, 6], [5, 0, 6]] if np.cross(MOUTHPLUG[0][3] - MOUTHPLUG[0][0], MOUTHPLUG[0][18] - MOUTHPLUG[0][0])[2] > 0 else [[1, 0, 6], [2, 1, 6], [3, 2, 6], [4, 3, 6], [5, 4, 6], [0, 5, 6]], {'head': 1}, 'beard2'); L = dict(head_lo=guard(head, 950, faces), arms_lo=tuck_arm(guard(arms, 480, hands, .6)), jersey_lo=hemmed(guard(je, 780, lambda V: hem_j(V) * (1 - .5 * (V[:, 1] > 1.3) * (np.abs(np.abs(V[:, 0]) - SX) < .002)), 1.), True), trousers_lo=cuffed(guard(tr, 430, hem_t, .8), True), shoes_lo=shoes_(7, 6, False), collar_lo=collar(15, False), eyes_lo=ae.part('eyes_lo'))
    E2 = {'cap': cap(), 'cap_lo': cap(20, 5, True), 'hat': hat(), 'helmet': helmet(), 'pads': pads(), 'gloves': glove('gloves'), 'kgloves': glove('kgloves', True), 'patka': patka(), 'patka_lo': patka(20, 6), 'turban': turban(), 'turban_lo': turban(20, 10), 'headband': headband(), 'shades': shades()}
    ht = dict(flow=1500, curls=1500, bob=1200, plait=1100, highpony=1100, lowbun=900, scarf=1300, long=1100, dreads=1400, braids=1100, mohawk=900, curly=1000, buzz=520)
    Hn = {'hair_' + k: decim(p, 99999 if k in ('flow', 'bob', 'curls') else ht.get(k, 780)) for k, p in HAIR.items()}; Hn.update({'beard_' + k: decim(p, 520) for k, p in BEARD.items()}); Hn.update({'hair_' + k + '_lo': decim(p, 390 if k in ('flow', 'curls', 'bob', 'plait', 'scarf', 'long', 'dreads', 'braids') else 360) for k, p in HAIR.items()}); Hn.update({'beard_' + k + '_lo': decim(p, 200) for k, p in BEARD.items()})
    # Shape morphs, sampled onto every part from the MakeHuman targets
    M = 'macrodetails/'; U = M + 'universal-male-young-'
    MORPH = dict(wide=[('head/head-scale-horiz-incr', .8), ('head/head-fat-incr', .5)], long=[('head/head-scale-vert-incr', .6), ('head/head-rectangular', .5)], round=[('head/head-round', .8), ('head/head-fat-incr', .6)],
        square=[('head/head-square', .8), ('chin/chin-width-incr', .8)], tri=[('head/head-triangular', -.0), ('head/head-invertedtriangular', .8), ('chin/chin-triangle', .5)], diamond=[('head/head-diamond', .9)],
        nbroad=[('nose/nose-width3-incr', .7), ('nose/nose-width2-incr', .6), ('nose/nose-flaring-incr', .6)], nlong=[('nose/nose-scale-vert-incr', .7), ('nose/nose-scale-depth-incr', .5)], nhook=[('nose/nose-hump-incr', .8), ('nose/nose-point-down', .7), ('nose/nose-scale-depth-incr', .4)], nsmall=[('nose/nose-scale-depth-decr', .5), ('nose/nose-scale-horiz-decr', .4)],
        x1=[('chin/chin-width-incr', .8), ('chin/chin-height-incr', .45), ('chin/chin-bones-incr', .5)], x2=[('nose/nose-point-width-incr', 1.4), ('nose/nose-width2-incr', .9), ('nose/nose-scale-vert-incr', .6), ('nose/nose-point-up', 1.2)], x3=[('mouth/mouth-upperlip-volume-incr', 1.3), ('mouth/mouth-lowerlip-volume-incr', 1.1), ('mouth/mouth-scale-horiz-incr', .8)],
        x4=[('eyes/l-eye-scale-incr', .7), ('eyes/r-eye-scale-incr', .7), ('eyebrows/eyebrows-trans-up', 1.0), ('eyebrows/eyebrows-angle-up', .9)], x5=[('head/head-fat-incr', .7), ('cheek/l-cheek-volume-incr', .9), ('cheek/r-cheek-volume-incr', .9), ('cheek/l-cheek-bones-decr', .6), ('cheek/r-cheek-bones-decr', .6)], x6=[('head/head-scale-vert-incr', .20), ('forehead/forehead-nubian-incr', .3), ('eyes/l-eye-trans-out', .5), ('eyes/r-eye-trans-out', .5), ('nose/nose-hump-incr', .4)],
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
    tree = cKDTree(V0[:18002]); sc_ = np.nonzero((V0[:13380, 1] > 1.735) & (H.wof('head')[:13380] > .9))[0]; stree = cKDTree(V0[sc_]); allp = {**P, **L, **E2, **Hn}; GEAR = ('helmet', 'cap', 'cap_lo', 'hat', 'patka', 'patka_lo', 'turban', 'turban_lo', 'shades', 'headband')
    CS = Shell(.0890, .1020, .1265, .1150, 0, 2.45, 2.12); core = lambda q: (q.V, q.F); lo_ = lambda q: P[q]; OH = bvh(core(P['head']), core(P['jersey'])); 
    def capped(V):   # hair pressed flat under a cap or helmet; what shows below the band is untouched
        q = V - HC; c = np.cos(np.arctan2(q[:, 0], q[:, 2])); f = ((np.abs(q[:, 0]) / CS.rx) ** CS.m + (np.abs(q[:, 2]) / np.where(q[:, 2] > 0, CS.zf, CS.zb)) ** CS.m) ** (CS.n / CS.m) + (np.maximum(q[:, 1], 0) / CS.ry) ** CS.n
        k = np.minimum(1, .94 / np.maximum(f, 1e-6) ** (1 / CS.n)); low = 1.7585 - .0135 * (1 - c) * .5; return q * (k - 1)[:, None] * ss(low - .010, low + .002, V[:, 1])[:, None]
    def tucked(V):   # trousers held in by the pads
        o = np.zeros_like(V)
        for s in (1, -1):
            k, an = side('calf', s), side('foot', s); L_ = np.linalg.norm(an - k); d = (an - k) / L_; q = (V - k) @ d; c = k + q[:, None] * d + [0, 0, .004]; e = V - c; r = np.linalg.norm(e, axis=1); R_ = np.interp(q, [-.19, -.09, 0, .08, .20, .34, L_], [.079, .070, .068, .063, .061, .055, .058]); o += (V[:, 0] * s > 0)[:, None] * e * (np.minimum(1, R_ / np.maximum(r, 1e-6)) - 1)[:, None] * (ss(-.24, -.17, q) * ss(L_ + .02, L_ - .04, q))[:, None]
        return o
    def covered(k, p):   # flagged skin, hair and cloth can be left out of the mesh when gear hides it
        y = p.V[:, 1]
        if k.startswith('head') and k != 'headband' or k.startswith('hair_') and 'scarf' not in k: return (y > 1.775) * 1.
        if not k.startswith('trousers'): return 0 * y
        o = 0 * y
        for s in (1, -1): kn, an = side('calf', s), side('foot', s); L_ = np.linalg.norm(an - kn); d = (an - kn) / L_; q = (p.V - kn) @ d; e = p.V - kn - q[:, None] * d; o += (p.V[:, 0] * s > 0) * (q > .02) * (q < L_ - .05) * (np.abs(np.arctan2(e[:, 0], e[:, 2])) < 1.45)
        return np.minimum(o, 1)
    for k, p in allp.items():
        uv = p.uvs if p.uvs is not None else [p.uv(p.V[f], p.V[f].mean(0)) for f in p.F]; mo = {}
        if k in GEAR:
            dd, ii = stree.query(p.V, k=60); w = 1 / (dd + .03); w /= w.sum(1, keepdims=True)
            if k != 'shades': mo = {n: e for n, d in MD.items() if n not in ('x1', 'x2', 'x3', 'x4', 'nbroad', 'nlong', 'nhook', 'nsmall', 'fbody', 'heavy', 'lean', 'strong') and np.abs(e := (d[sc_][ii] * w[..., None]).sum(1)).max() > .0008}
        else:
            dd, ii = tree.query(p.V, k=6); w = 1 / (dd + .004); w /= w.sum(1, keepdims=True)
            for n, d in MD.items():
                e = (d[ii] * w[..., None]).sum(1)
                if np.abs(e).max() > .0008: mo[n] = e
        if k.startswith('hair_') and 'scarf' not in k: mo['cap'] = capped(p.V)
        if k.startswith('trousers'): mo['tuck'] = tucked(p.V)
        mo = {n: d for n, d in mo.items() if np.abs(d).max() > 1e-5}
        ao = np.ones(len(p.V)) if p.ao is None else p.ao.astype(float); s_ = t_ = np.zeros(len(p.V)); base = k.replace('_lo', '')
        if base not in ('jersey', 'trousers', 'head'):
            hair_ = k.startswith(('hair_', 'beard_')); occ = OH if False else bvh(core(p), core(P['head']), core(P['jersey'])) if hair_ or k in GEAR or base in ('collar', 'eyes') else bvh(core(p), core(P['jersey'])) if base in ('arms', 'gloves', 'kgloves') else bvh(core(p), core(P['trousers'])) if base == 'shoes' else bvh(core(p))
            ao *= np.maximum(shade_rays(p, occ, .05 if hair_ else .06, 28), .42 if hair_ else .22)
            if hair_: s_, t_ = hairflow(p.V, base[5:] in BACK)
            if base in ('hair_afro', 'hair_curly', 'hair_curls'): ao *= .45 + .75 * np.clip(np.abs(fbm(p.V, 75., 2)) * 1.9, 0, 1); s_ = np.clip(np.abs(fbm(p.V, 130., 2)), 0, 1)   # tight curls: tufts instead of combed strands
            if base == 'arms': s_ = warm(p.V)
        out[k] = dict(V=p.V, F=p.F, W=p.W, UV=uv, M=mo, A=np.stack([ao, s_ % 1.0001, t_ % 1.0001, 1 - covered(k, p)], 1)); print(k, sum(len(f) - 2 for f in p.F), end='  ')
    hi = {k: dict(V=p.V, F=p.F) for k, p in dict(jersey=hiJ, trousers=hiT, head=hiH).items()}
    pickle.dump(dict(parts=out, hi=hi, bones=B, names=N, eye=EYE_L), open(WORK + '/parts.pkl', 'wb'))
