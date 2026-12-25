from hm import *
import bpy, math, sys, time
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import head as HD
T0 = time.time(); H = HD.H; S = int(os.environ.get('S', 1024)); Y0, Y1 = 1.44, 1.84; CZ = .035
VB = HD.build(); _ch = json.loads(os.environ.get('CH', '{}')); _k = ss(1.545, 1.615, VB[:, 1])[:, None]; V = HD.build(HD.tryadd([(n.replace('L-', q + '-'), w) for n, w in _ch.get('morph', []) for q in (('l', 'r') if 'L-' in n else ('',))]))
if 'style' in _ch: V = V - (VB - H.V) * (1 - _ch['style'])
V = VB + (V - VB) * _k   # VB: the shared head that every mask is drawn on. V: this person's own bones. Same points, so the painting always fits
hw = H.wof('head', 'neck_01')
F = [f for f in H.F if max(f) < 13380 and VB[f].mean(0)[1] > 1.445 and abs(VB[f].mean(0)[0]) < .125 and (hw[f].mean() > .02)]
# ---- one level of subdivision: smooth normals, curvature, shade
def catmull(V, F, n=1):
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); u = np.unique(np.concatenate(F)); m = -np.ones(len(V), int); m[u] = np.arange(len(u)); me.from_pydata(V[u].tolist(), [], [m[f].tolist() for f in F]); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o)
    q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = n; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); W = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', W); return W.reshape(-1, 3), np.array([list(p.vertices) for p in e.polygons]), u
WB, Q, U = catmull(VB, F, 1); W, Q, U = catmull(V, F, 1); tri = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
def vnorm(W, tri): n = np.zeros_like(W); k = np.cross(W[tri[:, 1]] - W[tri[:, 0]], W[tri[:, 2]] - W[tri[:, 0]]); [np.add.at(n, tri[:, i], k) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
Nn = vnorm(W, tri)
ed = np.unique(np.sort(np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]]), 1), axis=0); a, b = ed.T
d = W[b] - W[a]; k = ((Nn[b] - Nn[a]) * d).sum(1) / np.maximum((d * d).sum(1), 1e-9); cur = np.zeros(len(W)); cn = np.zeros(len(W)); [np.add.at(cur, i, k) for i in (a, b)]; [np.add.at(cn, i, 1) for i in (a, b)]; cur /= np.maximum(cn, 1)
def sm(x, it):
    for _ in range(it): s = np.zeros_like(x); np.add.at(s, a, x[b]); np.add.at(s, b, x[a]); x = .5 * x + .5 * s / np.maximum(cn, 1)
    return x
cur1, cur2 = sm(cur, 1), sm(cur, 8)
fe = [f for f in H.F if set(f) <= set(grp('helper-l-eye').tolist()) or set(f) <= set(grp('helper-r-eye').tolist())]
bv = BVHTree.FromPolygons([tuple(v) for v in W] + [tuple(v) for v in V], [list(map(int, f)) for f in Q] + [[int(i) + len(W) for i in f] for f in fe])
rs = np.random.RandomState(3); D = rs.normal(size=(72, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); ao = np.ones(len(W))
for i in range(len(W)):
    n = Nn[i]; c = Vector(W[i] + n * .0008); h = w = 0
    for q in D:
        z = q @ n
        if z > .08:
            r = bv.ray_cast(c, Vector(q), .09); w += z; h += z * (1 - (0 if r[0] is None else (1 - r[3] / .09) ** 1.0))
    ao[i] = h / w
ao = sm(ao, 1); print('ao', time.time() - T0)
# ---- texture space
def uvof(p, c):   # p: n x 3, c: centre
    t = np.arctan2(p[:, 0], p[:, 2] - CZ); tc = math.atan2(c[0], c[2] - CZ); t = np.where(t - tc > np.pi, t - 2 * np.pi, np.where(tc - t > np.pi, t + 2 * np.pi, t)); q = np.minimum(np.abs(t) / np.pi, 1.2); return np.stack([.5 + .5 * np.sign(t) * 3 * q / (1 + 2 * q), (Y1 - p[:, 1]) / (Y1 - Y0)], 1)
if __name__ == '__main__':
    A = np.concatenate([WB, Nn, ao[:, None], cur1[:, None], cur2[:, None]], 1); G = np.full((S, S, A.shape[1]), np.nan); Zb = np.full((S, S), -1.)
    for t in tri:
        p = WB[t]; uv = uvof(p, p.mean(0)) * S
        for sh in ((0,) if 0 <= uv[:, 0].min() and uv[:, 0].max() <= S else (0, S, -S)):
            q = uv + [sh, 0]; lo = np.maximum(np.floor(q.min(0) - 1).astype(int), 0); hi = np.minimum(np.ceil(q.max(0) + 1).astype(int), S - 1)
            if (hi < lo).any(): continue
            X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); M = np.array([q[0] - q[2], q[1] - q[2]]).T
            if abs(np.linalg.det(M)) < 1e-7: continue
            l = np.einsum('ij,jkl->ikl', np.linalg.inv(M), np.array([X + .5 - q[2, 0], Y + .5 - q[2, 1]])); l3 = 1 - l[0] - l[1]; r = p[:, 0].mean() ** 2 + (p[:, 2].mean() - CZ) ** 2
            k = (l[0] > -.03) & (l[1] > -.03) & (l3 > -.03) & (Zb[Y, X] < r)   # outermost surface wins
            Zb[Y[k], X[k]] = r; G[Y[k], X[k]] = l[0][k][:, None] * A[t[0]] + l[1][k][:, None] * A[t[1]] + l3[k][:, None] * A[t[2]]
    bad = np.isnan(G[..., 0]); ix = distance_transform_edt(bad, return_distances=False, return_indices=True); G = G[ix[0], ix[1]]; np.save('texel.npy', G.astype('f4')); np.savez('sub.npz', W=W, Q=Q, N=Nn, ao=ao, cur=cur1); print('raster', time.time() - T0)
