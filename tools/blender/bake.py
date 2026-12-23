"""Bakes cloth folds + AO into the atlas and paints the face masks."""
import sys, os, pickle; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree
from bl import *
import cricketer as C
W = C.WORK; OUT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../../public/3d'); os.makedirs(OUT, exist_ok=True)
D = pickle.load(open(W + '/parts.pkl', 'rb')); P = D['parts']; reset()
def withuv(name, p, m):
    o = mesh(name, p['V'], p['F'], m); uv = o.data.uv_layers.new(name='UV'); a = np.concatenate(p['UV']); a = np.stack([a[:, 0], 1 - a[:, 1]], 1); uv.data.foreach_set('uv', a.ravel()); return o
S = 1024; sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.bake.margin = 6
m = mat('bake', (1, 1, 1)); img = bpy.data.images.new('n', S, S, float_buffer=False); img.colorspace_settings.name = 'Non-Color'; img.generated_color = (.5, .5, 1, 1); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t
lo = {k: withuv('lo_' + k, P[k], m) for k in ('jersey', 'trousers', 'head', 'shoes', 'arms', 'collar')}
hm = mat('hi', (1, 1, 1)); hi = {k: mesh('hi_' + k, v['V'], v['F'], hm) for k, v in D['hi'].items()}
sc.cycles.samples = 1; sc.render.bake.use_clear = False
for k in ('jersey', 'trousers', 'head'):
    bpy.ops.object.select_all(action='DESELECT'); hi[k].select_set(True); lo[k].select_set(True); bpy.context.view_layer.objects.active = lo[k]
    bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=.03, max_ray_distance=.07, normal_space='TANGENT', use_clear=False)
img.filepath_raw = W + '/n.png'; img.file_format = 'PNG'; img.save()
# AO from the high-poly cloth against the assembled figure
for k in ('jersey', 'trousers', 'head'): lo[k].hide_render = False
ao = bpy.data.images.new('ao', S, S); ao.generated_color = (1, 1, 1, 1); t.image = ao; sc.cycles.samples = 48
if not sc.world: sc.world = bpy.data.worlds.new('w')
sc.world.light_settings.distance = .22
for k in ('jersey', 'trousers', 'head'):
    for q in hi: hi[q].hide_render = q != k
    for q in lo: lo[q].hide_render = q == k and False
    bpy.ops.object.select_all(action='DESELECT'); hi[k].select_set(True); lo[k].select_set(True); bpy.context.view_layer.objects.active = lo[k]
    for q in lo: lo[q].hide_render = (q != k and q in hi and False)
    bpy.ops.object.bake(type='AO', use_selected_to_active=True, cage_extrusion=.03, max_ray_distance=.07, use_clear=False)
ao.filepath_raw = W + '/ao.png'; ao.file_format = 'PNG'; ao.save()
nm = np.asarray(Image.open(W + '/n.png').convert('RGB')).copy(); from scipy.ndimage import binary_dilation; bad = binary_dilation(nm[..., 2] < 170, iterations=4); nm[bad] = (128, 128, 255); Image.fromarray(nm).save(OUT + '/kit_normal.webp', quality=88)
A = Image.open(W + '/ao.png').convert('L').filter(ImageFilter.GaussianBlur(1)); A.save(OUT + '/kit_ao.webp', quality=80)
# ── Face masks: rasterise head positions in atlas space ──
F = 512; h = P['head']; pos = np.full((F, F, 3), np.nan)
def tri(uv, p):
    q = np.stack([(uv[:, 0] - .5) / .42 * F, (uv[:, 1] - .5) * 2 * F], 1); a, b = np.floor(q.min(0) - 1).astype(int), np.ceil(q.max(0) + 1).astype(int); a = np.maximum(a, 0); b = np.minimum(b, F - 1)
    if (b < a).any(): return
    X, Y = np.meshgrid(np.arange(a[0], b[0] + 1), np.arange(a[1], b[1] + 1)); T = np.array([q[0] - q[2], q[1] - q[2]]).T
    if abs(np.linalg.det(T)) < 1e-9: return
    l = np.einsum('ij,jkl->ikl', np.linalg.inv(T), np.array([X + .5 - q[2, 0], Y + .5 - q[2, 1]])); l3 = 1 - l[0] - l[1]; k = (l[0] > -.02) & (l[1] > -.02) & (l3 > -.02)
    pos[Y[k], X[k]] = (l[0][k][:, None] * p[0] + l[1][k][:, None] * p[1] + l3[k][:, None] * p[2])
for f, uv in zip(h['F'], h['UV']):
    for i in range(1, len(f) - 1): tri(uv[[0, i, i + 1]], h['V'][[f[0], f[i], f[i + 1]]])
ok = ~np.isnan(pos[..., 0]); from scipy.ndimage import distance_transform_edt, gaussian_filter
ix = distance_transform_edt(~ok, return_distances=False, return_indices=True); pos = pos[ix[0], ix[1]]; p = pos.reshape(-1, 3); x, y, z = p.T; ax = np.abs(x); e = D['eye']; ss = C.ss
rs = np.random.RandomState(1); hairn = gaussian_filter(rs.rand(F, F), (2.2, .5)); hairn = (hairn - hairn.min()) / np.ptp(hairn)
u = (ax - .010) / .046; cy = e[1] + .0165 + .0065 * np.sin(np.clip(u, 0, 1) * np.pi * .75); th = .0050 * (1 - .65 * np.clip(u, 0, 1)); brow = ss(1.15, .6, np.abs(y - cy) / th) * ss(-.02, .06, u) * ss(1.05, .9, u) * (z > .05)
st = np.clip(C.beard_k(p, 1.642, 1.545) / .010 + .3, 0, 1); lipmask = np.asarray(Image.open(C.H and (__import__('human').MP + 'textures/mpfb_lips.jpg')).convert('L')) / 255.
vv = np.full((13380, 2), np.nan)
for f, ft in zip(C.H.F, C.H.FT):
    if max(f) < 13380:
        for a, b in zip(f, ft): vv[a] = C.H.VT[b]
def vmask(name):
    im = np.asarray(Image.open(__import__('human').MP + f'textures/mpfb_{name}.jpg').convert('L')) / 255.; H_, W_ = im.shape
    val = im[np.clip(((1 - vv[:, 1]) * H_).astype(int), 0, H_ - 1), np.clip((vv[:, 0] * W_).astype(int), 0, W_ - 1)]; d, i = cKDTree(C.V0[:13380]).query(p, k=4); w = 1 / (d + 3e-4); return (val[i] * w).sum(1) / w.sum(1)
lips = vmask('lips'); lids = vmask('eyelids'); print('lips', lips.min(), lips.max(), 'lids', lids.min(), lids.max())
if lips.mean() > .5: lips, lids = 1 - lips, 1 - lids
scalp = np.clip(C.hairline(p) / .010, 0, 1)
shade = .55 * np.exp(-(((ax - e[0]) / .020) ** 2 + ((y - e[1] + .014) / .008) ** 2)) * (z > .05) + .5 * np.clip(lids, 0, 1) + .35 * np.exp(-((ax - .030 - .6 * np.maximum(1.675 - y, 0)) / .004) ** 2) * ss(1.63, 1.645, y) * ss(1.68, 1.665, y) * (z > .08)
blush = np.exp(-(((ax - .045) / .018) ** 2 + ((y - 1.672) / .018) ** 2)) + np.exp(-((x / .012) ** 2 + ((y - 1.675) / .012) ** 2)) * (z > .13) + .5 * np.clip((ax - .068) / .01, 0, 1) * (np.abs(y - 1.70) < .03)
hn = hairn.reshape(-1); tiles = [brow * (.55 + .6 * hn), st * (.45 + .8 * hn), lips, scalp * (.7 + .4 * hn), shade, blush]
M = np.concatenate([np.clip(t, 0, 1).reshape(F, F) for t in tiles], 1); Image.fromarray((M * 255).astype('uint8')).save(OUT + '/face_masks.webp', quality=82)
