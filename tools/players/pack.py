"""Everything the game needs to build any player: one head with its morphs, one body in two weights, the skin layers. -> players.bin + 4 small pictures."""
import sys, os, json, gzip, struct, math; sys.path.insert(0, '/home/claude/16-o-main/tools/blender'); os.environ.setdefault('MH_SRC', '/home/claude/makehumancommunity'); os.environ.pop('CH', None)
import numpy as np, bpy
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bl; import head as HD; from hm import grp, ss
from faces import F as PEOPLE
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); H = HD.H; NAMES = json.loads(open('joints.json').read()); IX = {n: i for i, n in enumerate(NAMES)}
buf = bytearray(); hdr = {}
def put(a, t): 
    a = np.ascontiguousarray(a, t); 
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return [o, a.size]
def deci(P, I, n, uv=None, keep=None):
    bl.reset(); o = bl.mesh('h', P, I.tolist())
    if uv is not None: u = o.data.uv_layers.new(name='u'); u.data.foreach_set('uv', uv[I.ravel()].ravel())
    m = o.modifiers.new('D', 'DECIMATE'); m.use_collapse_triangulate = True; r = min(1, n / len(I))
    if keep is not None:
        g = o.vertex_groups.new(name='k'); [g.add([i], float(x), 'REPLACE') for i, x in enumerate(keep) if x > .01]; m.vertex_group = 'k'; m.invert_vertex_group = True; m.vertex_group_factor = .6
    for _ in range(6): m.ratio = r; bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); k = len(e.data.polygons); r = min(1, r * (n / k) ** 1.1)
    e = e.data; Q = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', Q); Q = bl.b2g(Q.reshape(-1, 3)); T = np.array([list(p.vertices) for p in e.polygons]); w = None
    if uv is not None:
        w = np.zeros((len(Q), 2)); L = e.uv_layers[0].data
        for p in e.polygons:
            for c, v in zip(p.loop_indices, p.vertices): w[v] = L[c].uv
    return Q, T, w
def skinw(j, w, q):   # weights must add up to exactly 255: one part in 255 short moves a shoulder by 5 mm
    x = np.maximum(w[q], 0); x = x / x.sum(1, keepdims=True); r = np.floor(x * 255).astype(int); m = np.argsort(-(x * 255 - r), 1); [np.add.at(r, (np.arange(len(r)), m[:, e]), (255 - r.sum(1) > 0).astype(int)) for e in range(4)]; assert (r.sum(1) == 255).all()
    return np.array([IX[N0[k]] for k in j[q].ravel()], 'u1'), r.astype('u1')
# ---- body
parts = {}; full, lite = json.load(open('body.json')), json.load(open('body_lite.json')); N0 = lite['names']; assert full['names'] == N0
SIZE = dict(jersey=(3400, 1100), trousers=(2100, 700), arms=(800, 260), hands=(2199, 520), helmet=(1500, 600), pads=(2000, 800), kpads=(2000, 800), shoes=(856, 260), collar=(1800, 260), hat=(1300, 400), cap=(1400, 1400), headband=(288, 144), shades=(240, 120), gloves=(4200, 1300), kgloves=(2200, 700))
for k, (a, b) in SIZE.items():
    src = (full if k == 'jersey' else lite)['m'][k]; g = lambda n, m, s=src: np.array(s[n], float).reshape(-1, m); P, N, I, J, W = g('p', 3), g('n', 3), g('i', 3).astype(int), g('j', 4).astype(int), g('w', 4).astype(float); R = g('r', 3) if 'r' in src else P; C = g('c', 3) if 'c' in src else None
    if k == 'cap':   # the peak is a piece of its own: mark it so the game can give it the second colour
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        wl = cKDTree(P).query(P, k=6, distance_upper_bound=1e-5); w0 = np.where(np.isfinite(wl[0]), wl[1], len(P)).min(1); e = w0[np.concatenate([I[:, [0, 1]], I[:, [1, 2]]])]; lab = connected_components(coo_matrix((np.ones(len(e)), e.T), (len(P),) * 2), directed=False)[1][w0]
        for x in np.unique(lab): q = lab == x; print('cap piece', x, q.sum(), P[q].min(0).round(3), P[q].max(0).round(3), C[q].mean(0).round(2))
        C = C.copy(); C[[P[lab == x][:, 2].max() > .2 for x in lab]] = [1, 0, 0]
    if k in ('jersey', 'collar'):   # iron out knife folds and saw-tooth edges
        cls = (C.max(1) > .4).astype(int) if C is not None else np.zeros(len(P)); wl = cKDTree(np.c_[P, cls]).query(np.c_[P, cls], k=8, distance_upper_bound=1e-5); w0 = np.where(np.isfinite(wl[0]), wl[1], len(P)).min(1)
        if k == 'collar':
            u = np.unique(w0); m_ = np.zeros(len(P), int); m_[u] = np.arange(len(u)); T_ = m_[w0[I]]; T_ = T_[(T_[:, 0] != T_[:, 1]) & (T_[:, 1] != T_[:, 2]) & (T_[:, 0] != T_[:, 2])]; bl.reset(); o_ = bl.mesh('c', P[u], T_.tolist()); bpy.context.view_layer.objects.active = o_; q_ = o_.modifiers.new('s', 'SUBSURF'); q_.levels = 1; e_ = o_.evaluated_get(bpy.context.evaluated_depsgraph_get()); e_ = e_.data
            X = np.empty(len(e_.vertices) * 3); e_.vertices.foreach_get('co', X); X = bl.b2g(X.reshape(-1, 3)); I2 = []; [I2.extend([[p.vertices[0], p.vertices[i], p.vertices[i + 1]] for i in range(1, len(p.vertices) - 1)]) for p in e_.polygons]; I2 = np.array(I2)
            from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; q_ = cKDTree(P).query(X)[1]; lab = connected_components(coo_matrix((np.ones(len(I2) * 2), np.concatenate([I2[:, [0, 1]], I2[:, [1, 2]]]).T), (len(X),) * 2), directed=False)[1]; Cn = C[q_].copy()
            for x in np.unique(lab): z_ = lab == x; Cn[z_] = np.median(C[q_][z_], 0); print('collar piece', x, z_.sum(), X[z_].min(0).round(3), X[z_].max(0).round(3), Cn[z_][0].round(2))
            J, W, C, I, P = J[q_], W[q_], Cn, I2, X; R = P; w0 = np.arange(len(P))
        e = w0[np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])]; key = np.sort(e, 1); uq, ct = np.unique(key, axis=0, return_counts=True); edge = np.zeros(len(P), bool); be = uq[ct == 1]; edge[be.ravel()] = True; P0 = P.copy(); cls_ = (C.max(1) < .4)[:, None] if C is not None else 1; it = 14 if k == 'jersey' else 22
        for t in range(it * 2):
            S_ = np.zeros_like(P); c_ = np.zeros(len(P)); [(np.add.at(S_, uq[:, x], P[uq[:, 1 - x]]), np.add.at(c_, uq[:, x], 1)) for x in (0, 1)]; Sb = np.zeros_like(P); cb = np.zeros(len(P)); [(np.add.at(Sb, be[:, x], P[be[:, 1 - x]]), np.add.at(cb, be[:, x], 1)) for x in (0, 1)]
            av = np.where(edge[:, None], Sb / np.maximum(cb, 1)[:, None], S_ / np.maximum(c_, 1)[:, None]); P = (P + (cls_ if k == 'collar' else 1) * (.55 if t % 2 == 0 else -.53) * (av - P))[w0]
        n3 = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P); [np.add.at(N, w0[I[:, x]], n3) for x in range(3)]; N = N[w0] / np.maximum(np.linalg.norm(N[w0], axis=1, keepdims=True), 1e-12); print(k, 'smoothed, moved mm', (np.linalg.norm(P - P0, axis=1) * 1000).mean().round(2))
        if k == 'jersey': b_ = ss(.19, .235, np.abs(R[:, 0]))[:, None]; DD = (R - P) * b_; exec('for _ in range(50): S_ = np.zeros_like(DD); [np.add.at(S_, uq[:, x], DD[uq[:, 1 - x]]) for x in (0, 1)]; DD = (.4 * DD + .6 * S_ / np.maximum(c_, 1)[:, None])[w0]') ; R = P + DD   # the print is laid straight on the body; only sleeves keep the cloth's own measure
    if k == 'jersey':   # sew the panels together, or thin gaps open along the seams
        u = np.unique(w0); m_ = np.zeros(len(P), int); m_[u] = np.arange(len(u)); I = m_[w0[I]]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]; P, N, R, J, W = P[u], N[u], R[u], J[u], W[u]; print('jersey sewn', len(w0), len(u))
    DW = np.zeros((len(P), len(N0))); [np.add.at(DW, (np.arange(len(P)), J[:, x]), W[:, x]) for x in range(4)]
    if k in ('jersey', 'collar', 'trousers'):   # even out how the cloth follows the bones, or straight lines go wavy when he moves
        wl = cKDTree(P).query(P, k=6, distance_upper_bound=1e-5); w1 = np.where(np.isfinite(wl[0]), wl[1], len(P)).min(1); uu = np.unique(np.sort(w1[np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]])], 1), axis=0); cc = np.zeros(len(P)); [np.add.at(cc, uu[:, x], 1) for x in (0, 1)]
        if k == 'collar': near_ = cKDTree(P).query(P, k=60)[1]
        for _ in range(10 if k != 'collar' else 2):
            if k == 'collar': DW = DW[near_].mean(1); continue
            S_ = np.zeros_like(DW); [np.add.at(S_, uu[:, x], DW[uu[:, 1 - x]]) for x in (0, 1)]; DW = (.4 * DW + .6 * S_ / np.maximum(cc, 1)[:, None])[w1]
    BT = BVHTree.FromPolygons([tuple(p) for p in P], I.tolist())
    def blend(Q):
        out = np.zeros((len(Q), DW.shape[1]))
        for x, a_ in enumerate(Q): c_, _, f_, _ = BT.find_nearest(Vector(a_)); t_ = I[f_]; w_ = np.linalg.lstsq(np.vstack([P[t_].T, np.ones(3) * .1]), np.r_[np.array(c_), .1], rcond=None)[0].clip(0, 1); out[x] = w_ @ DW[t_]
        jj = np.argsort(-out, 1)[:, :4]; ww = np.take_along_axis(out, jj, 1); ww /= ww.sum(1, keepdims=True); return jj, ww
    if False:   # (older way)
        e = np.unique(np.sort(np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]), 1), axis=0); wl = cKDTree(P).query(P, k=4, distance_upper_bound=1e-5); w0 = np.where(np.isfinite(wl[0]), wl[1], len(P)).min(1); e = w0[e]; D_ = (R - P)
        for _ in range(60): S_ = np.zeros_like(D_); c_ = np.zeros(len(P)); [(np.add.at(S_, e[:, x], D_[e[:, 1 - x]]), np.add.at(c_, e[:, x], 1)) for x in (0, 1)]; D_ = (.4 * D_[w0] + .6 * (S_ / np.maximum(c_, 1)[:, None])[w0])
        print('print moved', np.abs(D_ - (R - P)).max(0)); R = P + D_
    for l, n in (('n', a), ('f', b)):
        if n >= len(I): Q, T, q = P, I, np.arange(len(P))
        else: Q, T, _ = deci(P, I, n); q = cKDTree(P).query(Q)[1]
        jj, ww = blend(Q) if k in ('jersey', 'collar', 'trousers') else (J[q], W[q]); j, w = skinw(jj, ww, slice(None)); d = dict(n=len(Q), p=put(np.round(Q * 10000), 'i2'), no=put(np.round(N[q] * 127).clip(-127, 127), 'i1'), j=put(j, 'u1'), w=put(w, 'u1'), i=put(T, 'u2'))
        if C is not None: d['c'] = put(np.round(C[q] ** (1 / 2.2) * 255).clip(0, 255), 'u1')   # stored as seen
        else:
            bt = BVHTree.FromPolygons([tuple(p) for p in P], I.tolist()); rr = []
            for a_ in Q: c_, _, f_, _ = bt.find_nearest(Vector(a_)); t_ = I[f_]; rr.append(np.linalg.lstsq(np.vstack([P[t_].T, np.ones(3) * .1]), np.r_[np.array(c_), .1], rcond=None)[0].clip(0, 1) @ (R - P)[t_] + Q[len(rr)])
            d['r'] = put(np.round(np.array(rr) * 10000), 'i2')
        parts.setdefault(k, {})[l] = d
# ---- cloth worn on the head, from the first model
z = gzip.open('/home/claude/16-o-main/public/3d/cricketer.bin').read(); n_ = struct.unpack('<I', z[:4])[0]; OH = json.loads(z[4:4 + n_]); z = z[4 + n_:]; HB = np.zeros(3); q = IX['head']
while q >= 0: HB += OH['joints'][q][2:]; q = OH['joints'][q][1]
for k, s_ in (('patka', 'patka'), ('turban', 'turban'), ('scarf', 'hair_scarf')):
    for l, t in (('n', ''), ('f', '_lo')):
        o = OH['parts'][s_ + t]; r_ = lambda a, ty, m: np.frombuffer(z, ty, a[1], a[0]).reshape(-1, m); Q = r_(o['pos'], 'i2', 3) / 10000.; Q = HB + (Q - HB) * [1.115, 1.105, 1.115]; N_ = r_(o['nor'], 'i1', 3) if 'nor' in o else None
        parts.setdefault(k, {})[l] = dict(n=len(Q), p=put(np.round(Q * 10000), 'i2'), no=put(N_, 'i1'), j=put(r_(o['ji'], 'u1', 4), 'u1'), w=put(r_(o['jw'], 'u1', 4), 'u1'), i=put(r_(o['idx'], 'u2', 3), 'u2'), c=put(np.full((len(Q), 3), 230), 'u1'))
# ---- head
h = json.load(open('pk/hero.json')); hd = h['head']; g = lambda n, m: np.array(hd[n]).reshape(-1, m); P, U, I, J, W = g('p', 3), g('uv', 2), g('i', 3), g('j', 4), g('w', 4); VB = HD.build(); hid = cKDTree(VB[:13380]).query(P)[1]; N0 = h['names']
bv = BVHTree.FromPolygons([tuple(p) for p in P], I.tolist())
def bary(Q):
    ids, ws = [], []
    for q in Q:
        c, _, f, _ = bv.find_nearest(Vector(q)); t = I[f]; A = np.vstack([P[t].T, np.ones(3) * .1]); w = np.linalg.lstsq(A, np.r_[np.array(c), .1], rcond=None)[0]; ids.append(hid[t]); ws.append(w)
    return np.array(ids), np.array(ws)
names = ['style'] + sorted({m[0] for p in PEOPLE.values() for m in p['morph']} | {'head/head-triangular', 'head/head-diamond', 'head/head-invertedtriangular', 'head/head-rectangular', 'head/head-round', 'nose/nose-volume-decr', 'nose/nose-scale-horiz-decr', 'chin/chin-prominent-decr', 'mouth/mouth-scale-horiz-decr', 'mouth/mouth-lowerlip-volume-decr', 'eyes/L-eye-height2-incr', 'forehead/forehead-scale-vert-decr', 'fem'})
fade = ss(1.545, 1.615, VB[:, 1])[:, None]; from hm import tgt; D = {}
for n in names:
    if n == 'style': D[n] = VB - H.V
    elif n == 'fem': x = (tgt('macrodetails/caucasian-female-young') - tgt('macrodetails/caucasian-male-young'))[:len(VB)] * HD.K; D[n] = (x - x[:13380][VB[:13380, 1] > 1.60].mean(0)) * fade   # her face, not her height
    else:
        L = HD.tryadd([(n.replace('L-', q + '-'), 1) for q in (('l', 'r') if 'L-' in n else ('',))])
        if L: D[n] = sum(tgt(a)[:len(VB)] for a, _ in L) * HD.K * fade
D['style'] = D['style'] * fade; eg = [grp('helper-%s-eye' % s) for s in 'lr']
def mset(Q): 
    a, w = bary(Q); o = {}
    for n, d in D.items(): x = np.einsum('ijk,ij->ik', d[a], w); s = np.abs(x).max() / 127 or 1e-9; o[n] = [float(s), put(np.round(x / s), 'i1')]
    return o
ears = None
def hairline(ax, z): k = ss(.058, .088, z); return (1.622 + .100 * ss(-.028, .026, z)) * (1 - k) + (1.776 - .010 * ss(.02, .05, ax) - .030 * ss(.055, .076, ax)) * k
import lm; e = lm.vmask('ears')[:13380]; e = 1 - e if e.mean() > .5 else e; ET = cKDTree(VB[:13380]); Z = np.load('pk/pack.npz'); BM = Z['bsoft']; S = BM.shape[0]; HEAD = {}
fr = np.clip((P[:, 2] - .06) / .05, 0, 1) * (np.abs(P[:, 0]) < .06)
for l, n in (('n', 4400), ('f', 1000)):
    Q, T, uv = deci(P, I, n, U); c_ = Q[T].mean(1); T = T[~((c_[:, 1] < 1.535) & ((np.abs(c_[:, 0]) > .072) | (c_[:, 2] < .02)))]; q = cKDTree(np.c_[P, U * .3]).query(np.c_[Q, uv * .3])[1]; Nn = g('n', 3)[q]; j, w = skinw(J.astype(int), W, q); ax = np.abs(Q[:, 0]); k = Q[:, 1] - hairline(ax, Q[:, 2]); k = np.where(e[ET.query(Q)[1]] > .3, -.05, k); b = BM[np.clip((uv[:, 1] * S).astype(int), 0, S - 1), np.clip((uv[:, 0] * S).astype(int), 0, S - 1)]
    weld = cKDTree(Q).query(Q, k=6, distance_upper_bound=2e-5); wl = np.where(np.isfinite(weld[0]), weld[1], len(Q)).min(1)
    HEAD[l] = dict(n=len(Q), p=put(np.round(Q * 17000), 'i2'), no=put(np.round(Nn * 127), 'i1'), uv=put(np.round(uv * 40000 + 10000).clip(0, 65535), 'u2'), j=put(j, 'u1'), w=put(w, 'u1'), i=put(T, 'u2'), k=put(np.round(k * 2000).clip(-127, 127), 'i1'), b=put(np.round(b * 255).clip(0, 255), 'u1'), weld=put(wl, 'u2'), m=mset(Q)); print('head', l, len(T))
Lp = [(k, i, p) for k in ('ul', 'ur', 'dl', 'dr') for i, p in enumerate(h['lids'][k]) if p]; HEAD['lash'] = dict(at=[[k, i] for k, i, _ in Lp], p=[[round(c, 5) for c in p] for *_, p in Lp], m=mset(np.array([p for *_, p in Lp])))
HEAD['eye'] = dict(c=h['eye'], m={n: [d[x].mean(0).round(5).tolist() for x in eg] for n, d in D.items()})
hdr = dict(names=NAMES, parts=parts, head=HEAD, grip=lite['grip'], people=PEOPLE)
js = json.dumps(hdr, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); raw = struct.pack('<I', len(js)) + js + bytes(buf); z = gzip.compress(raw, 9); open(OUT + '/players.bin', 'wb').write(z); print('bin', len(raw), len(z))
# ---- pictures: skin tone apart from its colour, then hair layers, bumps, shine
def small(a, s): return Image.fromarray((np.clip(a, 0, 1) * 255).round().astype('u1')).resize((s, s), Image.LANCZOS)
T = int(os.environ.get('TEX', 1024)); small(Z['M'] / 1.6, T).save(OUT + '/skin.webp', quality=88, method=6)
st = lambda a: np.clip(a, 0, 1); small(np.stack([st(Z['bhair']), st(Z['whair'] * .92 + Z['wsoft'] * .42), st(Z['shair'])], -1), T).save(OUT + '/hair.webp', quality=88, method=6)
orm = np.asarray(Image.open('pk/h_orm.png')).astype(float) / 255; small(np.stack([orm[..., 0], orm[..., 1], st(Z['bsoft'])], -1), T // 2).save(OUT + '/orm.webp', quality=90, method=6)
n = np.asarray(Image.open('pk/h_normal.png').convert('RGB').resize((T, T), Image.LANCZOS)); Image.fromarray(np.stack([n[..., 0], n[..., 1], np.asarray(small(st(Z['ssoft']), T))], -1)).save(OUT + '/bump.webp', quality=88, method=6)
