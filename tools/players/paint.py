import os; os.environ['S'] = os.environ.get('S', '2048')
import lm; from lm import *
from skin import *
CH = json.loads(os.environ.get('CH', '{}')); BS = CH.get('beard', 1.); os.environ.setdefault('SKIN', CH.get('skin', '#a98468')); SK = np.array([int(os.environ.get('SKIN', '#a98468')[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
if not os.path.exists('texel.npy') or np.load('texel.npy', mmap_mode='r').shape[0] != S or '--raster' in sys.argv:
    import subprocess; subprocess.run([sys.executable, os.path.dirname(os.path.abspath(__file__)) + '/skin.py'], check=True)
G = np.load('texel.npy').astype('f8'); P = G[..., :3]; x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x); ao = np.clip(G[..., 6], 0, 1); c1, c2 = G[..., 7], G[..., 8]
rs = np.random.RandomState(5); g = lambda s, m=None: gaussian_filter(rs.rand(S, S), s, mode='wrap')
def nz(sx, sy=None): a = gaussian_filter(rs.randn(S, S), (sy or sx, sx), mode='wrap'); return a / a.std()
B = lambda cx, cy, rx, ry: np.exp(-(((ax - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))
front = ss(.02, .07, z)
lips = 1 - vmask('lips')[:13380] if vmask('lips').mean() > .5 else vmask('lips')[:13380]
ears = vmask('ears')[:13380]; ears = 1 - ears if ears.mean() > .5 else ears; T3 = cKDTree(VB[:13380]); dd, ii = T3.query(P.reshape(-1, 3), k=4); w_ = 1 / (dd + 2e-4); lp = ((lips[ii] * w_).sum(1) / w_.sum(1)).reshape(S, S); lp = gaussian_filter(ss(.25, .75, lp), 3); ep = gaussian_filter(ss(.2, .6, ((ears[ii] * w_).sum(1) / w_.sum(1)).reshape(S, S)), 4)
EY, EX, MY = 1.7035, .0311, 1.6275
# ---------- strokes
def strokes(mask, n, L, dirf, wid, a, seed, taper=True):
    """Short hairs scattered where mask is high; returns coverage."""
    r = np.random.RandomState(seed); im = Image.new('L', (S, S), 0); d_ = ImageDraw.Draw(im); pp = np.clip(mask, 0, 1).ravel(); pp = pp / pp.sum(); k = r.choice(S * S, n, p=pp); v0, u0 = np.divmod(k, S)
    dx, dy = dirf(u0, v0, r); l = L * (.55 + .8 * r.rand(n))
    for i in range(n):
        q = [(u0[i], v0[i]), (u0[i] + dx[i] * l[i] * .5 + r.randn() * .4, v0[i] + dy[i] * l[i] * .5), (u0[i] + dx[i] * l[i], v0[i] + dy[i] * l[i])]; d_.line(q, fill=int(a * (.55 + .45 * r.rand()) * 255), width=wid)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), float) / 255
px = S / (Y1 - Y0) / 1000   # pixels per mm, vertical
# ---------- masks
jaw = 1.585 + .062 * ss(.02, .085, ax)                       # lower edge, rises to the ear
top = 1.634 + CH.get('cheekline', 0) + .066 * ss(.034, .086, ax) ** 1.25                      # upper cheek line
bn = .0016 * nz(14 * px / 5) 
fine = .0045 * nz(3.2 * px / 5) + .003 * nz(1.2 * px / 5); beard = ss(-.012, .016, top - y + bn + fine) ** 1.3 * ss(-.016, .012, y - jaw + .012 + bn + fine) * ss(-.014, .012, z + fine - .043 - .022 * ss(1.60, 1.65, y))
side = ss(.060, .066, ax) * ss(.054, .066, z + fine) * ss(.092, .078, z + bn + fine) * ss(1.655, 1.665, y) * ss(1.790, 1.775, y)
tash = ss(.034, .028, ax) * ss(1.6335, 1.6375, y + .10 * np.maximum(ax - .012, 0)) * ss(1.6535, 1.6490, y + .22 * np.maximum(ax - .008, 0)) * (z > .10) * (.55 + .45 * ss(.0015, .006, ax))
gap = 1 - .75 * B(.020, 1.610, .006, .006) * (ax > .012)      # thin patch beside the soul patch
beard = np.maximum(np.maximum(beard * gap, tash * CH.get('tash', 1)), side * CH.get('burns', 1)) * (1 - lp) * (1 - .9 * ss(.030, .024, ax) * ss(1.612, 1.617, y) * ss(1.640, 1.636, y)) * (1 - ep)
def hairline(ax, z): k = ss(.058, .088, z); return (1.622 + .100 * ss(-.028, .026, z)) * (1 - k) + (1.776 - .010 * ss(.02, .05, ax) - .030 * ss(.055, .076, ax)) * k
hl = hairline(ax, z); scalp = ss(-.004, .010, y - hl + .0016 * nz(9 * px / 5)) * (1 - ep)
u = (ax - .0125) / .043; cu = np.clip(u, 0, 1); by = EY + .0185 + CH.get('browy', 0) + .0055 * CH.get('arch', 1) * np.sin(cu * 2.3) - .0030 * cu ** 3; bt = CH.get('brow', 1) * .0046 * (1 - .62 * cu ** 1.6)
brow = ss(1.15, .55, np.abs(y - by) / bt) * ss(-.02, .16, u) * ss(1.04, .86, u) * (z > .06)
# ---------- colour: start from skin, move its lightness, redness and saturation by zone
lum = np.zeros((S, S)); red = np.zeros((S, S)); yel = np.zeros((S, S))
red += .55 * B(.044, 1.672, .020, .018) + .75 * B(0, 1.661, .016, .013) * (z > .14) + .35 * ep + .25 * B(0, 1.592, .022, .012) + .3 * B(EX, EY - .008, .018, .007) + .2 * ss(1.57, 1.50, y)
yel += .35 * B(0, 1.755, .05, .02) + .25 * B(.030, EY + .010, .02, .007)
lum += -.20 * B(EX - .001, EY + .0085, .019, .0065) - .16 * B(EX - .004, EY - .0125, .014, .0050) - .22 * B(.0135, EY + .001, .0055, .009) + .07 * B(0, 1.750, .045, .018) + .07 * B(.045, 1.687, .015, .008) + .08 * B(0, 1.69, .004, .03) * (z > .13) - .05 * ss(1.575, 1.55, y) - .05 * ss(.05, .08, ax)
lum += -.10 * ss(20, 150, -c2) + .05 * ss(20, 120, c2) - .14 * ss(60, 350, -c1)         # creases darker, ridges lighter
red += .5 * ss(60, 350, -c1)
mott = .030 * nz(22 * px / 5) + .022 * nz(7 * px / 5) + .016 * nz(2.2 * px / 5) + .012 * nz(.8); red += .12 * nz(16 * px / 5) + .08 * nz(5 * px / 5); lum += mott
# pores on nose, cheeks, forehead
pr = nz(1.15 * px / 5 + .25, 1.0 * px / 5 + .2); pore = ss(.9, 2.2, pr) * (.35 + .9 * B(.012, 1.665, .03, .03) + .6 * B(.045, 1.67, .03, .03) + .3 * B(0, 1.755, .05, .02)) * (1 - lp); lum -= .06 * pore
fr = np.zeros((S, S)); 
for k in range(11): fx, fy = rs.uniform(-.06, .06), rs.uniform(1.6, 1.77); lum -= .16 * np.exp(-(((x - fx) ** 2 + (y - fy) ** 2) / rs.uniform(.0005, .0010) ** 2)) * front
a = SK[None, None] * np.exp(lum * .95)[..., None]; a = a * np.exp(red[..., None] * np.array([.03, -.10, -.09])) * np.exp(yel[..., None] * np.array([.01, .01, -.10]))
# lips
lt = nz(1.6 * px / 5, 9 * px / 5); lc = SK * np.array([.84, .66, .68]) * np.exp(.05 * lt - .30 * np.exp(-((y - MY) / .0016) ** 2) + .10 * np.exp(-((y - 1.621) / .003) ** 2) - .12 * ss(MY + .001, MY + .006, y))[..., None]; lw = lp * .82; a = a * (1 - lw[..., None]) + lc * lw[..., None]
HC = np.array(CH.get('hair', [.075, .055, .045])); BC = np.array(CH.get('bhair', HC))
def over(cov, col=HC, k=1.): global a; a = a * (1 - (cov * k)[..., None]) + np.asarray(col) * (cov * k)[..., None]
PK_ = dict(M=a / SK)
# beard shadow under the skin, then hairs
beard = np.clip(beard, 0, 1); over(gaussian_filter(beard, 9) * .50 * max(BS, CH.get('shadow', 0)), SK * [.42, .40, .42]); sg = lambda u0: np.where(u0 > S / 2, 1., -1.)
def bdir(u0, v0, r): sx = sg(u0); near = np.abs(u0 - S / 2) / S; t = 1.35 + .35 * r.randn(len(u0)); return -sx * np.cos(t) * 1.2 * (near < .13) + sx * np.cos(t) * .5 * (near >= .13), np.sin(t)
beard = np.clip(beard, 0, 1); cov = strokes(beard ** 1.8, 74000, 1.9 * px, bdir, 1, .95, 1); over(cov, BC, .9 * BS); bh = cov
scalp = np.clip(scalp, 0, 1); sc = strokes(scalp * ss(1.9, 1.7, y), 90000, 3.0 * px, lambda u0, v0, r: (.35 * sg(u0) + .3 * r.randn(len(u0)), np.where(v0 < S * .15, -1., 1.) * np.ones(len(u0))), 1, .95, 2); over(gaussian_filter(scalp, 3) * CH.get('dens', .72), HC * 1.2); over(sc, k=.8 * CH.get('buzz', 1))
def wdir(u0, v0, r): sx = sg(u0); q = P[v0, u0]; c = np.clip((np.abs(q[:, 0]) - .0125) / .043, 0, 1); up = np.where(q[:, 1] < (EY + .0185 + .0055 * np.sin(c * 2.3) - .003 * c ** 3), 1, .1); t = (1.15 - 1.25 * c ** .6) * up - .25 * c + .16 * r.randn(len(u0)); return sx * np.cos(t) * 1.7, -np.sin(t)
bw = strokes(brow ** 1.1, 6500, 5.2 * px, wdir, 1, .95, 3); over(gaussian_filter(brow, 4) * .42, SK * .38); over(bw, HC * 1.1, .92)
lashl = np.exp(-((c1 - 0) / 1e9) ** 2) * 0
# waterline and lid rim: a touch darker and pinker close to the eye
ed_ = np.linalg.norm(P - np.array([1, 1, 1]) * np.stack([np.sign(x) * EX, np.full_like(x, EY), np.full_like(x, .133)], -1), axis=-1); rim = ss(.0178, .0162, ed_); over(rim * .45 * ss(EY - .001, EY + .003, y), SK * .28); over(rim * .35 * ss(EY + .001, EY - .003, y), SK * [.85, .55, .5])
if os.environ.get('PACK'): np.savez('pack.npz', M=PK_['M'], bsoft=gaussian_filter(beard, 9), bhair=bh, ssoft=gaussian_filter(scalp, 3), shair=sc, wsoft=gaussian_filter(brow, 4), whair=bw, rim=rim * ss(EY - .001, EY + .003, y))
a *= (.45 + .55 * ao ** .8)[..., None] ** np.array([.75, 1.05, 1.1])
Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).save('h_albedo.png')
# ---------- height, metres
h = np.zeros((S, S)); h -= 5.5e-5 * pore * 1.2; h += 1.1e-5 * nz(.9) + 1.6e-5 * nz(2.4) * (1 - .5 * lp); h += 3.2e-5 * lt * lp
for fy, d_ in ((1.742, 1.), (1.752, .8), (1.7625, .6)): h -= 1.5e-4 * d_ * np.exp(-((y - fy - .0022 * np.cos(x * 60) - .0006 * nz(40)) / .0009) ** 2) * ss(.052, .03, ax) * front
h -= 1.6e-4 * np.exp(-((ax - .0275 - .50 * np.maximum(1.655 - y, 0)) / .0014) ** 2) * ss(1.620, 1.634, y) * ss(1.660, 1.650, y) * (z > .1)
for k in (-.35, 0, .35): h -= 1.0e-4 * np.exp(-((y - EY - k * (ax - .046) - .001) / .0007) ** 2) * ss(.047, .050, ax) * ss(.062, .054, ax) * front
h -= .9e-4 * np.exp(-((y - EY + .0125 + 5 * (ax - EX) ** 2 * -4) / .0011) ** 2) * ss(.018, .012, np.abs(ax - EX))
h += 1.0e-4 * bh + 1.3e-4 * bw + 1.0e-4 * sc; h = gaussian_filter(h, .6)
du = np.linalg.norm(np.gradient(P, axis=1), axis=-1); dv = np.linalg.norm(np.gradient(P, axis=0), axis=-1); du, dv = np.clip(gaussian_filter(du, 2), 2e-5, 1), np.clip(gaussian_filter(dv, 2), 2e-5, 1)
nx, ny = -np.gradient(h, axis=1) / du, -np.gradient(h, axis=0) / dv; n = np.stack([nx, ny, np.ones_like(nx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); Image.fromarray(((n * .5 + .5) * 255).round().astype('uint8')).save('h_normal.png')
ro = .56 - .13 * B(0, 1.68, .012, .04) * (z > .12) - .08 * B(0, 1.755, .045, .02) + .04 * mott / .03 - .16 * lp + .14 * np.clip(beard, 0, 1) + .2 * scalp - .22 * rim; Image.fromarray(np.stack([np.clip(ao, 0, 1) * 255, np.clip(ro, .2, 1) * 255, 0 * ro], -1).astype('uint8')).save('h_orm.png')
# ---------- geometry for the viewer: original quads with smooth normals from the finer surface
nm = H.names; pos = V[U]; tN = cKDTree(W); vn_ = Nn[tN.query(pos)[1]]; m_ = -np.ones(len(V), int); m_[U] = np.arange(len(U)); seen = {}; vi, uv, idx = [], [], []
for f in F:
    q = uvof(VB[f], VB[f].mean(0)); c = []
    for a_, b_ in zip(f, q):
        k = (a_, round(b_[0] * 4096), round(b_[1] * 4096))
        if k not in seen: seen[k] = len(vi); vi.append(m_[a_]); uv.append(b_)
        c.append(seen[k])
    idx += [c[0], c[1], c[2], c[0], c[2], c[3]]
def wts(I): w = H.W[I]; j = np.argsort(-w, 1)[:, :4]; ww = np.take_along_axis(w, j, 1); ww /= ww.sum(1, keepdims=True); return j.ravel().tolist(), ww.round(4).ravel().tolist()
eg = {s: V[grp('helper-%s-eye' % ('l' if s > 0 else 'r'))] for s in (1, -1)}; EC = {s: (q.min(0) + q.max(0)) / 2 for s, q in eg.items()}; ER = float(np.ptp(eg[1][:, 1]) / 2)
def lidcurve(s, up):   # where the lid meets the eye, seen from the front
    out = []
    for X_ in np.linspace(abs(EC[s][0]) - .0145, abs(EC[s][0]) + .0150, 15):
        last = None
        for Y_ in np.linspace(EC[s][1], EC[s][1] + (.012 if up else -.012), 60):
            r = bv.ray_cast(Vector((s * X_, Y_, .3)), Vector((0, 0, -1)))
            if r[0] is None: break
            if r[2] < len(Q): last = r[0]; break
        out.append(list(last) if last else None)
    return out
J, Wt = wts(U[vi]); o = dict(eye=[EC[1].round(5).tolist(), EC[-1].round(5).tolist(), round(ER * .995, 5)], names=nm, head=dict(p=pos[vi].round(5).ravel().tolist(), n=vn_[vi].round(4).ravel().tolist(), uv=np.array(uv).round(5).ravel().tolist(), i=idx, j=J, w=Wt), lids=dict(ul=lidcurve(1, True), ur=lidcurve(-1, True), dl=lidcurve(1, False), dr=lidcurve(-1, False)))
# scalp patch for hair: finer mesh, with how deep inside the hairline each point is
wy = WB[:, 1]; wa = np.abs(WB[:, 0]); wz = WB[:, 2]; whl = hairline(wa, wz); k_ = wy - whl; ew = ears[T3.query(WB)[1]]; k_ = np.where(ew > .3, -1, k_)
sq = [q for q in Q if k_[q].max() > -.002]; su = np.unique(sq); sm_ = -np.ones(len(W), int); sm_[su] = np.arange(len(su)); si = []
for q in sq: q = sm_[q]; si += [int(q[0]), int(q[1]), int(q[2]), int(q[0]), int(q[2]), int(q[3])]
o['scalp'] = dict(p=W[su].round(5).ravel().tolist(), n=Nn[su].round(4).ravel().tolist(), k=k_[su].round(5).tolist(), i=si); uw = np.concatenate([uvof(WB[q:q + 1], WB[q]) for q in range(len(W))]); bv_ = gaussian_filter(np.clip(beard, 0, 1), 4)[np.clip((uw[:, 1] * S).astype(int), 0, S - 1), np.clip((uw[:, 0] * S).astype(int), 0, S - 1)]; bv_ = np.where(WB[:, 1] > 1.655, 0, bv_); sq = [q for q in Q if bv_[q].mean() > .45]; su = np.unique(sq); sm_ = -np.ones(len(W), int); sm_[su] = np.arange(len(su)); si = []
for q in sq: q = sm_[q]; si += [int(q[0]), int(q[1]), int(q[2]), int(q[0]), int(q[2]), int(q[3])]
ms = WB[:, 1] > 1.735; fit = [np.polyfit(WB[ms, a], W[ms, a], 1).round(5).tolist() for a in range(3)]; o['fit'] = fit; o['chin'] = dict(p=W[su].round(5).ravel().tolist(), n=Nn[su].round(4).ravel().tolist(), k=(bv_[su] * .02).round(5).tolist(), i=si); json.dump(o, open('hero.json', 'w')); print('head tris', len(idx) // 3, 'verts', len(vi), 'scalp', len(si) // 3, time.time() - T0)
