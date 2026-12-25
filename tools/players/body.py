import sys, pickle, os, json, time; from hm import *
import bpy, math; from bl import *; from scipy.spatial import cKDTree
import head as HD
D = pickle.load(open('/home/user/work-players/parts.pkl', 'rb')); H = Human(); names = D['names']; B = H.bones; j = lambda n: B[n]['head']; OUT = {}
def norms(V, F): n = np.zeros_like(V); [np.add.at(n, list(f), np.cross(V[f[1]] - V[f[0]], V[f[-1]] - V[f[0]])) for f in F]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def tris(F): return [t for f in F for t in ([[f[0], f[i], f[i + 1]] for i in range(1, len(f) - 1)])]
LITE = '--lite' in sys.argv; LIM = dict(arms=800, hands=2200)
def put(name, V, F, W, col=None, n=None, R=None, ao=None):
    if LITE and name in LIM: V0_, F, W, c_, n = decimate(np.asarray(V), F, W, np.asarray(col), LIM[name]); V, col = V0_, c_
    V = np.asarray(V); T = tris(F); n = norms(V, T) if n is None else n; q = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, q, 1); w = w / np.maximum(w.sum(1, keepdims=True), 1e-9)
    OUT[name] = dict(p=V.round(5).ravel().tolist(), n=n.round(4).ravel().tolist(), i=np.array(T).ravel().tolist(), j=q.ravel().tolist(), w=w.round(4).ravel().tolist(), r=(V if R is None else R).round(4).ravel().tolist()); 
    if col is not None: OUT[name]['c'] = np.asarray(col).round(4).ravel().tolist()
    print(name, len(T))
def decimate(V, F, W, R, n):
    reset(); o = mesh('d', V, F); m = o.modifiers.new('D', 'DECIMATE'); t = sum(len(f) - 2 for f in F); m.ratio = min(1, n / t); m.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', Q); Q = b2g(Q.reshape(-1, 3)); f = [list(p.vertices) for p in e.polygons]
    d, i = cKDTree(V).query(Q, k=3); k = 1 / (d + 1e-5); k /= k.sum(1, keepdims=True); nn = norms(V, F); a = lambda A: (A[i] * k[..., None]).sum(1); N = a(nn); return Q, f, a(W), a(R), N / np.linalg.norm(N, axis=1, keepdims=True)
def settle(nm, V, F, R):   # keep the broad folds, calm the fine crumple, and stay inside the pads
    from scipy.sparse import coo_matrix
    e = np.array([(a, b) for f in F for a, b in zip(f, f[1:] + f[:1])]); m = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(V),) * 2).tocsr(); m.data[:] = 1; d = np.asarray(m.sum(1)).ravel()[:, None]
    def sm(X, n):
        for _ in range(n): X = X * .5 + (m @ X) / d * .5
        return X
    lo = sm(V, 25); mid = sm(V, 3); x, y, z = R.T; ax = np.abs(x)
    if nm == 'jersey':
        ch = (ss(1.13, 1.20, y) * ss(1.40, 1.33, y) * ss(.22, .16, ax))[:, None]; Q = mid * (1 - ch * .5) + lo * ch * .5; edge = np.exp(-np.minimum(np.abs(y - R[:, 1].min()), 1) / .012)[:, None]; Q = Q * (1 - edge) + (lo * .5 + R * .5) * edge
        k = ss(1.34, 1.14, y) * ss(.24, .19, ax); Q[:, 0] *= 1 - .075 * k * ss(.97, 1.08, y); hip = ss(1.02, .95, y); Q[:, 0] *= 1 + .02 * hip; Q[:, 2] += np.sign(z) * .006 * hip; return Q
    leg = np.sign(x); cx = np.interp(y, [.08, .5, .95], [.200, .150, .105]) * leg; cz = np.interp(y, [.08, .5, .95], [-.01, .01, .01]); fr = ss(-.75, .1, (z - cz) / np.maximum(np.hypot(x - cx, z - cz), .02)); k = (ss(.72, .60, y) * (.35 + .65 * fr))[:, None]; T_ = R - np.stack([x - cx, 0 * y, z - cz], 1) * .06; O = mid * (1 - k) + T_ * k; w = ss(.86, .93, y)[:, None]; return O - np.stack([x * .07, 0 * y, z * .14], 1) * w
for nm, cnt in ((('jersey', 3800), ('trousers', 2400)) if LITE else (('jersey', 11000), ('trousers', 7500))):
    c = pickle.load(open(f'cl_{nm}.pkl', 'rb')); c['V'] = settle(nm, c['V'], c['F'], c['R']); 
    if nm == 'jersey':
        R_ = c['R']; W_ = c['W'].copy(); ix = {n: i for i, n in enumerate(names)}
        for s_, S_ in ((1, '_l'), (-1, '_r')):
            a_, b_ = j('upperarm' + S_), j('lowerarm' + S_); t_ = (R_ - a_) @ (b_ - a_) / ((b_ - a_) @ (b_ - a_)); m_ = (R_[:, 0] * s_ > .16) & (c['W'][:, ix['upperarm' + S_]] + c['W'][:, ix['lowerarm' + S_]] > .30); k_ = (ss(-.02, .42, t_) * m_)[:, None]; tw = np.zeros((1, len(names))); tw[0, ix['upperarm' + S_]] = 1; W_ = W_ * (1 - k_) + tw * k_
        W_[:, ix['lowerarm_l']] *= .0; W_[:, ix['lowerarm_r']] *= .0; from scipy.sparse import coo_matrix
        e_ = np.array([(a, b) for f in c['F'] for a, b in zip(f, f[1:] + f[:1])]); M_ = coo_matrix((np.ones(len(e_) * 2), (np.r_[e_[:, 0], e_[:, 1]], np.r_[e_[:, 1], e_[:, 0]])), shape=(len(R_),) * 2).tocsr(); M_.data[:] = 1; dg_ = np.maximum(np.asarray(M_.sum(1)).ravel()[:, None], 1)
        for _ in range(8): W_ = W_ * .5 + (M_ @ W_) / dg_ * .5
        c['W'] = W_ / np.maximum(W_.sum(1, keepdims=True), 1e-9)
    V, F, W, R, N = decimate(c['V'], c['F'], c['W'], c['R'], cnt); put(nm, V, F, W, n=N, R=R)
# forearms, with real muscle
st = [(f'armslegs/{s}-{p}-incr', w) for s in 'lr' for p, w in (('lowerarm-scale-horiz', .25), ('lowerarm-scale-depth', .25), ('lowerarm-muscle', .7), ('upperarm-muscle', .6))]; st = HD.tryadd(st); Vb = style(H.V, st, HD.K)
side = lambda n, s: j(n + ('_l' if s > 0 else '_r')); prj = lambda p, a, b: (p - a) @ (b - a) / ((b - a) @ (b - a)); F = []
for f in H.F:
    if max(f) < 13380:
        c = H.V[f].mean(0); s = 1 if c[0] > 0 else -1
        if abs(c[0]) > .22 and c[1] > .7 and prj(c, side('upperarm', s), side('lowerarm', s)) > .55 and prj(c, side('lowerarm', s), side('hand', s)) < 1.0: F.append(f)
u = np.unique(np.concatenate(F)); m = -np.ones(len(H.V), int); m[u] = np.arange(len(u)); V = Vb[u]; Fm = [[int(m[i]) for i in f] for f in F]; n = norms(V, Fm)
for s in (1, -1):   # slimmer above the hem so the arm never pokes out of the sleeve
    a, b = side('upperarm', s), side('lowerarm', s); k = np.array([prj(p, a, b) for p in V]); mm = (V[:, 0] * s > 0) & (k < .85); V[mm] = V[mm] - n[mm] * (.012 * (1 - ss(.72, .85, k[mm])))[:, None]
rs = np.random.RandomState(2); ph = rs.rand(24, 3) * 6.28; fq = rs.randn(24, 3) * np.linspace(20, 160, 24)[:, None]; nzv = np.cos(V @ fq.T + ph.sum(1)).sum(1) / 5; inn = np.clip(-n[:, 2] * .5 - n[:, 1] * .3, -.3, .6)
put('arms', V, Fm, H.W[u], np.clip(np.stack([1 + .05 * nzv + .10 * inn, 1 + .075 * nzv + .12 * inn, 1 + .085 * nzv + .13 * inn], 1), .5, 1.5))
hf = [f for f in H.F if max(f) < 13380 and abs(H.V[f].mean(0)[0]) > .22 and .55 < H.V[f].mean(0)[1] < 1.3 and prj(H.V[f].mean(0), side('lowerarm', 1 if H.V[f].mean(0)[0] > 0 else -1), side('hand', 1 if H.V[f].mean(0)[0] > 0 else -1)) >= .96]
u = np.unique(np.concatenate(hf)); m = -np.ones(len(H.V), int); m[u] = np.arange(len(u)); V = Vb[u]; put('hands', V, [[int(m[i]) for i in f] for f in hf], H.W[u], np.tile([1.03, .97, .95], (len(u), 1)))
# old hard parts: colour per atlas cell
CELL = ['skin', 'hair', 'shoe', 'sole', 'cap', 'cap2', 'collar', 'belt', 'eye', 'helmet', 'grille', 'pad', 'strap', 'glove', 'glove2', 'beard']; BL, OR, WH = '#12309c', '#f08a1c', '#f1efe8'
COL = {'shoe': '#f0efec', 'shoe2': OR, 'sole': '#dcdad4', 'sole2': '#3a3a3e', 'cap': BL, 'cap2': OR, 'collar': BL, 'collar2': '#f0efec', 'helmet': '#10277c', 'helmet2': '#0b1647', 'grille': '#aab2ba', 'grille2': '#2a2c30', 'pad': WH, 'pad2': '#e4e1d8', 'strap': '#e8e6e0', 'strap2': '#c9c6bd', 'beard': '#17120f', 'beard2': '#17120f', 'belt': BL, 'glove': WH, 'glove2': OR}
lin = lambda h: np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
for nm in ('helmet', 'pads', 'shoes', 'collar', 'hat', 'cap', 'headband', 'shades'):
    p = D['parts'][nm]; V, W, A = np.array(p['V']), np.array(p['W']), np.array(p['A']); nn = norms(V, p['F']); vi, cs, F = [], [], []; seen = {}; kinds = {}
    sm_n = nn
    for f, uv in zip(p['F'], p['UV']):
        uv = np.asarray(uv); m_ = uv.mean(0); i = int((m_[0] - .92) / .04) * 8 + int((m_[1] - .5) / .0625); fr = ((m_[1] - .5) / .0625) % 1; c = (CELL[i] if 0 <= i < 16 else '?') + ('2' if fr > .5 else ''); kinds[c] = kinds.get(c, 0) + 1; q = []
        for a in f:
            if (a, c) not in seen: seen[(a, c)] = len(vi); vi.append(a); cs.append(lin(COL.get(c, '#ff00ff')) * (.35 + .65 * float(A[a, 0]) if A.max() <= 1.01 else 1))
            q.append(seen[(a, c)])
        F.append(q)
    print(nm, kinds, 'A', A.min(0), A.max(0)); put(nm, V[vi], F, W[vi], cs, n=nn[vi])
# batting gloves: leather rolls over each finger and the back of the hand
Vg, Fg, Wg, Cg = [], [], [], []; bid = {n: i for i, n in enumerate(names)}
def blob(c, ax, r, w, col, nu=10, nv=6, e=.55):   # rounded box; ax rows: along, across, up
    o = sum(len(v) for v in Vg); P = []; sg = lambda x: np.sign(x) * abs(x) ** e
    for a in np.linspace(-np.pi / 2, np.pi / 2, nv):
        for b in np.linspace(0, 2 * np.pi, nu, endpoint=False): P.append(c + ax[0] * r[0] * sg(math.sin(a)) + ax[1] * r[1] * sg(math.cos(a)) * sg(math.cos(b)) + ax[2] * r[2] * sg(math.cos(a)) * sg(math.sin(b)))
    P = np.array(P); f = [[o + a * nu + b, o + a * nu + (b + 1) % nu, o + (a + 1) * nu + (b + 1) % nu, o + (a + 1) * nu + b] for a in range(nv - 1) for b in range(nu)]
    if np.cross(ax[1], ax[2]) @ ax[0] < 0: f = [x[::-1] for x in f]
    Ww = np.zeros((len(P), len(names))); [Ww.__setitem__((slice(None), bid[k]), v) for k, v in w.items()]; Vg.append(P); Fg.extend(f); Wg.append(Ww); d = np.abs((P - c) @ ax[0]) / r[0]; Cg.append(lin(col)[None] * (1 - .45 * d ** 3)[:, None])

HV, HF, HW = Vb[u], [[int(m[i]) for i in f] for f in hf], H.W[u]; HN = norms(HV, HF)   # the bare hand is the glove's core, so nothing floats
def core(off, tris, col, palm):
    V, F, W, C, n = decimate(HV + HN * off, HF, HW, HN, tris); o = sum(len(v) for v in Vg); Vg.append(V); Fg.extend([[a + o for a in f] for f in F]); Wg.append(W); c = np.zeros((len(V), 3)); 
    for s, S in ((1, '_l'), (-1, '_r')):
        h, al, ac, up = axes(s, S); q = V[:, 0] * s > 0; k = ss(.25, -.15, C[q] @ up)[:, None]; c[q] = lin(col) * (1 - k) + lin(palm) * k
    Cg.append(c)
def axes(s, S):
    h = j('hand' + S); a = j('middle_01' + S) - h; a /= np.linalg.norm(a); c = j('index_01' + S) - j('pinky_01' + S); c -= a * (c @ a); c /= np.linalg.norm(c); up = np.cross(a, c); up *= 1 if up @ np.array([s, .3, 0]) > 0 else -1; return h, a, c, up
def cuff(s, S, rows, cols, stretch=1.):   # one flared tube round the wrist
    h, a, c, up = axes(s, S); e_ = side('lowerarm', s); d = (e_ - h) / np.linalg.norm(e_ - h); u_ = up - d * (up @ d); u_ /= np.linalg.norm(u_); c_ = np.cross(d, u_); nu = 16; o = sum(len(v) for v in Vg); P = []; col = []
    for (t, r1, r2), cc in zip(rows, cols):
        for b in np.linspace(0, 2 * np.pi, nu, endpoint=False): P.append(h + d * t + c_ * r1 * math.cos(b) + u_ * r2 * math.sin(b)); col.append(lin(cc))
    f = [[o + i * nu + b, o + i * nu + (b + 1) % nu, o + (i + 1) * nu + (b + 1) % nu, o + (i + 1) * nu + b] for i in range(len(rows) - 1) for b in range(nu)]
    if np.cross(c_, u_) @ d < 0: f = [x[::-1] for x in f]
    P = np.array(P); t = ss(-.01, .075, (P - h) @ d)[:, None]; Ww = np.zeros((len(P), len(names))); Ww[:, bid['hand' + S]] = (1 - .55 * t)[:, 0]; Ww[:, bid['lowerarm' + S]] = (.55 * t)[:, 0]; Vg.append(P); Fg.extend(f); Wg.append(Ww); Cg.append(np.array(col)); return h, d, c_, u_
core(.0042, 2400 if LITE else 4200, WH, '#cdbf9f')
for s, S in ((1, '_l'), (-1, '_r')):
    h, along, ac, up = axes(s, S); NU, NV = (8, 5) if LITE else (10, 6)
    for f in ('index', 'middle', 'ring', 'pinky'):
        J = [j(f'{f}_0{i}{S}') for i in (1, 2, 3)]; J.append(J[2] + (J[2] - J[1]) * .8); wd = .0104 if f != 'pinky' else .0092
        for i in range(3):
            a, b = J[i], J[i + 1]; L = np.linalg.norm(b - a); d = (b - a) / L; u_ = up - d * (up @ d); u_ /= np.linalg.norm(u_); c_ = np.cross(d, u_); ns = 2 if i == 0 else 1
            for q in range(ns): blob(a + d * L * (q + .5) / ns + u_ * .0088, [d, c_, u_], [L / ns / 2 * 1.02, wd * 1.12, .0088], {f'{f}_0{i + 1}{S}': 1}, WH, NU, NV, .7)
        k = j(f + '_01' + S); a = h + (k - h) * .34; L = np.linalg.norm(k - a); d = (k - a) / L; u_ = up - d * (up @ d); u_ /= np.linalg.norm(u_); c_ = np.cross(d, u_)
        for q in range(3): blob(a + d * L * (q + .5) / 3 + u_ * .0145, [d, c_, u_], [L / 6 * 1.02, wd * 1.10, .0085], {'hand' + S: 1}, OR if q == 1 else WH, NU, NV, .7)
    T_ = [j(f'thumb_0{i}{S}') for i in (1, 2, 3)]; T_.append(T_[2] + (T_[2] - T_[1]) * .8)
    for i in (1, 2): a, b = T_[i], T_[i + 1]; L = np.linalg.norm(b - a); d = (b - a) / L; o_ = up * .75 + ac * .6; o_ -= d * (o_ @ d); o_ /= np.linalg.norm(o_); blob((a + b) / 2 + o_ * .0085, [d, np.cross(d, o_), o_], [L / 2 * 1.05, .0128, .0088], {f'thumb_0{i + 1}{S}': 1}, WH, NU, NV, .7)
    hh, d, c_, u_ = cuff(s, S, [(-.030, .040, .024), (-.012, .037, .0285), (.006, .0335, .0275), (.012, .0345, .0285), (.030, .0355, .0295), (.050, .0375, .0315), (.054, .0385, .0325), (.062, .0385, .0325), (.064, .0350, .0290)], [WH, WH, WH, OR, OR, WH, WH, WH, '#8d8778'])
    blob(hh + d * .021 + u_ * .0300, [d, c_, u_], [.011, .020, .0028], {'hand' + S: .8, 'lowerarm' + S: .2}, BL, 8, 5)
put('gloves', np.concatenate(Vg), Fg, np.concatenate(Wg), np.concatenate(Cg))
# wicketkeeper's gloves: a padded mitt with a web between thumb and first finger and a deep cuff
Vg, Fg, Wg, Cg = [], [], [], []; KG, KR = '#f3f0e6', '#c9472a'; core(.0085, 2400 if LITE else 4200, KG, KR)
for s, S in ((1, '_l'), (-1, '_r')):
    h, along, ac, up = axes(s, S); ti, tb, ib, im = j('thumb_03' + S) + (j('thumb_03' + S) - j('thumb_02' + S)) * .5, j('thumb_02' + S), j('index_01' + S), j('index_02' + S); o = sum(len(v) for v in Vg); P, Ww = [], []
    for side_ in (1, -1):
        for a in np.linspace(0, 1, 4):
            for b in np.linspace(0, 1, 5):
                p = (tb * (1 - a) + ti * a) * (1 - b) + (ib * (1 - a) + im * a) * b; P.append(p + up * (.0035 * side_ - .012 * math.sin(math.pi * b) * a)); w = np.zeros(len(names)); w[bid['thumb_02' + S]] = (1 - b); w[bid['index_01' + S]] = b; Ww.append(w)
    f = [[o + q * 20 + i * 5 + k, o + q * 20 + i * 5 + k + 1, o + q * 20 + (i + 1) * 5 + k + 1, o + q * 20 + (i + 1) * 5 + k] for q in (0, 1) for i in range(3) for k in range(4)]; nq = len(f) // 2; P = np.array(P); nn = np.cross(P[1] - P[0], P[5] - P[0]); f = [x[::-1] if ((nn @ up > 0) != (i < nq)) else x for i, x in enumerate(f)]; Vg.append(P); Fg.extend(f); Wg.append(np.array(Ww)); Cg.append(np.tile(lin(KR), (40, 1)))
    cuff(s, S, [(-.040, .047, .030), (-.015, .043, .034), (.004, .040, .034), (.030, .044, .038), (.060, .050, .044), (.078, .052, .046), (.082, .048, .042)], [KG, KG, OR, KG, KG, OR, '#8d8778'])
put('kgloves', np.concatenate(Vg), Fg, np.concatenate(Wg), np.concatenate(Cg))
# keeper's pads: the same shell, cut lower and closer to the shin
q = OUT['pads']; V = np.array(q['p']).reshape(-1, 3).copy(); y = V[:, 1]; sg = np.sign(V[:, 0]); cx = np.interp(y, [.08, .5], [.200, .150]) * sg; y0 = y.min(); V[:, 0] = cx + (V[:, 0] - cx) * .93; V[:, 2] = V[:, 2] * .95; V[:, 1] = y0 + (y - y0) * .72
def knee(V, k0): # above the knee the pad gives with the thigh, so it stays on the leg when he bends
    a = (ss(.44, .58, V[:, 1]) * k0)[:, None]; w = np.zeros((len(V), len(names))); r = V[:, 0] > 0
    for S_, m_ in (('_l', r), ('_r', ~r)): w[m_, names.index('calf' + S_)] = 1 - a[m_, 0]; w[m_, names.index('thigh' + S_)] = a[m_, 0]
    j_ = np.argsort(-w, 1)[:, :4]; return dict(j=j_.ravel().tolist(), w=np.take_along_axis(w, j_, 1).round(4).ravel().tolist())
OUT['kpads'] = dict(q, p=V.round(5).ravel().tolist(), **knee(V, .55)); OUT['pads'] = dict(q, **knee(np.array(q['p']).reshape(-1, 3), .40))
grip = {}
for s, S in ((1, '_l'), (-1, '_r')): h, a, c, up = axes(s, S); grip[S[1]] = (h + a * .098 - up * .046).round(4).tolist()
json.dump(dict(names=names, m=OUT, grip=grip), open('body_lite.json' if LITE else 'body.json', 'w'))
