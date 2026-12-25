import sys, pickle, os, json, time; sys.path.insert(0, '/home/claude/16-o-main/tools/blender'); os.environ.setdefault('MH_SRC', '/home/claude/makehumancommunity')
import numpy as np, bpy, bmesh
from scipy.spatial import cKDTree
from human import Human, grp, target
from bl import *
which = sys.argv[1]; T0 = time.time()
D = pickle.load(open('/home/user/work-players/parts.pkl', 'rb')); H = Human(); V0 = H.V.copy(); V0[:, 0] *= 1
hi = D['hi'][which]; V, F = np.array(hi['V']), [list(map(int, f)) for f in hi['F']]; print('hi', V.shape, len(F), V.min(0), V.max(0))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
reset(); bodyF = [f for f in H.F if max(f) < 13380 and V0[f].mean(0)[1] < 1.60]; tight = [f for f in H.F if min(f) >= 15328 and max(f) <= 18001]
col = mesh('body', V0, bodyF + (tight if which == 'trousers' else tight)); col.modifiers.new('c', 'COLLISION'); col.collision.thickness_outer = .004; col.collision.cloth_friction = 6; col.collision.damping = .6
if which == 'trousers':
    for n in ('shoes',):
        p = D['parts'][n]; o = mesh(n, p['V'], p['F']); o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .003
o = mesh('cloth', V, F); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0008)
tgt = int(os.environ.get('EDGE', '12')) / 1000.
for _ in range(3):
    e = [x for x in bm.edges if x.calc_length() > tgt * 1.5]
    if e: bmesh.ops.subdivide_edges(bm, edges=e, cuts=1, use_grid_fill=True)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bmesh.ops.beautify_fill(bm, faces=[f for f in bm.faces if len(f.verts) == 3], edges=[e for e in bm.edges]) 
bm.to_mesh(o.data); bm.free(); n = len(o.data.vertices); P = np.empty(n * 3); o.data.vertices.foreach_get('co', P); P = b2g(P.reshape(-1, 3)); print('sim verts', n)
g = o.vertex_groups.new(name='pin'); y = P[:, 1]
pin = ss(1.485, 1.515, y) * (np.abs(P[:, 0]) < .12) if which == 'jersey' else ss(.965, .985, y)
for i in np.nonzero(pin > .02)[0]: g.add([int(i)], float(pin[i]), 'REPLACE')
m = o.modifiers.new('cl', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = .18; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 6; s.bending_stiffness = float(os.environ.get('BEND', '.08')); s.air_damping = 1.5; s.vertex_group_mass = 'pin'; s.shrink_min = s.shrink_max = float(os.environ.get('SHR', '-.07'))
c = m.collision_settings; c.use_collision = True; c.distance_min = .004; c.collision_quality = 3; c.use_self_collision = True; c.self_distance_min = .003
N_ = int(os.environ.get('FR', '45')); m.point_cache.frame_start = 1; m.point_cache.frame_end = N_; sc = bpy.context.scene
for f in range(1, N_ + 1): sc.frame_set(f)
e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q = np.empty(n * 3); e.vertices.foreach_get('co', Q); Q = b2g(Q.reshape(-1, 3)); FF = [list(p.vertices) for p in e.polygons]; print('sim', time.time() - T0, 'moved', np.linalg.norm(Q - P, axis=1).mean(), Q.min(0), Q.max(0))
pw = D['parts'][which]; d, i = cKDTree(pw['V']).query(P, k=4); k = 1 / (d + 1e-3); k /= k.sum(1, keepdims=True); W = (np.asarray(pw['W'])[i] * k[..., None]).sum(1)
pickle.dump(dict(V=Q, R=P, F=FF, W=W, names=D['names']), open(f'cl_{which}.pkl', 'wb'))
