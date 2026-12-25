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
lo = {k: withuv('lo_' + k, P[k], m) for k in ('jersey', 'trousers', 'head', 'shoes', 'arms', 'collar_lo')}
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
    for q in lo: lo[q].hide_render = k == 'trousers' and q == 'jersey'   # the shirt lifts when a batter bends, so its shadow must not be printed on the trousers
    bpy.ops.object.select_all(action='DESELECT'); hi[k].select_set(True); lo[k].select_set(True); bpy.context.view_layer.objects.active = lo[k]
    bpy.ops.object.bake(type='AO', use_selected_to_active=True, cage_extrusion=.03, max_ray_distance=.07, use_clear=False)
ao.filepath_raw = W + '/ao.png'; ao.file_format = 'PNG'; ao.save()
nm = np.asarray(Image.open(W + '/n.png').convert('RGB')).copy(); from scipy.ndimage import binary_dilation; bad = binary_dilation(nm[..., 2] < 170, iterations=4); nm[bad] = (128, 128, 255); Image.fromarray(nm).save(OUT + '/kit_normal.webp', quality=88)
A = Image.open(W + '/ao.png').convert('L').filter(ImageFilter.GaussianBlur(1)); A.save(OUT + '/kit_ao.webp', quality=80)
# ── Face masks: rasterise head positions in atlas space ──
F = 640; h = P['head']; pos = np.full((F, F, 3), np.nan)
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
from scipy.ndimage import map_coordinates
rs = np.random.RandomState(1); _N = gaussian_filter(rs.rand(256, 256), 1.0, mode='wrap'); _N = np.clip((_N - _N.mean()) / _N.std() * .22 + .5, 0, 1)
def vn(a, b): return map_coordinates(_N, [np.asarray(b) % 256, np.asarray(a) % 256], order=1, mode='wrap')   # smooth value noise, unit cells
def cloud(s): return (vn(x * s + 31, y * s + z * s * .5) + .5 * vn(x * s * 2.3 + 7, y * s * 2.3 + z * s)) / 1.5
vv = np.full((13380, 2), np.nan)
for f, ft in zip(C.H.F, C.H.FT):
    if max(f) < 13380:
        for a, b in zip(f, ft): vv[a] = C.H.VT[b]
def vmask(name):
    im = np.asarray(Image.open(__import__('human').MP + f'textures/mpfb_{name}.jpg').convert('L')) / 255.; H_, W_ = im.shape
    val = im[np.clip(((1 - vv[:, 1]) * H_).astype(int), 0, H_ - 1), np.clip((vv[:, 0] * W_).astype(int), 0, W_ - 1)]; d, i = cKDTree(C.V0[:13380]).query(p, k=4); w = 1 / (d + 3e-4); return (val[i] * w).sum(1) / w.sum(1)
lips = vmask('lips'); lids = vmask('eyelids'); print('lips', lips.min(), lips.max(), 'lids', lids.min(), lids.max())
if lips.mean() > .5: lips, lids = 1 - lips, 1 - lids
side_ = np.sign(x); mm = 1000.
# Brows: single hairs that lean outwards, thin and broken at both ends
def browm(arch, lift, w0, w1, len_):   # two shapes: low and heavy, arched and lighter
    u = (ax - .0110) / len_; cu = np.clip(u, 0, 1); cy = e[1] + lift + arch * np.sin(cu * np.pi * .72) - .0035 * cu ** 3; th = w0 * (1 - w1 * cu ** 1.5); dy = (y - cy) / th
    lean = ax * mm * .95 - (y - cy) * mm * (.35 + 1.5 * (1 - cu)); hairs = .55 * vn(lean * 1.5 + 90 * (x > 0), (y - cy) * mm * .30 + 10) + .45 * vn(lean * 2.6, (y - cy) * mm * .4 + 90)
    return ss(1.25, .35, np.abs(dy) + (hairs - .5) * 1.1) * ss(-.03, .14, u + (hairs - .5) * .12) * ss(1.06, .82, u) * (.45 + .9 * hairs) * (z > .05)
brow, brow2 = browm(.0060, .0170, .0040, .60, .0445), browm(.0030, .0150, .0056, .45, .0470)
# Stubble: follows the beard area but fades out softly and is broken up into dots
sd = C.beard_k(p) + (cloud(55.) - .5) * .010; dots = .6 * vn(x * 900 + z * 500, y * 900) + .4 * vn(x * 1700, y * 1700 + z * 900); st = ss(-.007, .008, sd) * ss(.040, .062, z) * (.62 + .38 * ss(.036, .026, ax) * 1.) * (.35 + .95 * dots)
ks = C.hairline(p) + (cloud(80.) - .5) * .008; strands = vn(ax * 900 + z * 300, y * 160 + z * 90); scalp = ss(-.006, .007, ks + (strands - .5) * .010) * (.72 + .45 * strands)
nrmz = z   # soft creases: eye sockets, nostrils, smile lines, under the lip, under the jaw
sock = np.exp(-(((ax - .0285) / .021) ** 2 + ((y - e[1] - .008) / .008) ** 2)) * .75 + np.exp(-(((ax - .016) / .007) ** 2 + ((y - e[1] - .002) / .010) ** 2)) * .55 + np.exp(-(((ax - .031) / .018) ** 2 + ((y - e[1] + .0135) / .0035) ** 2)) * .30
smile = .45 * np.exp(-((ax - .0215 - .52 * np.maximum(1.660 - y, 0)) / .0032) ** 2) * ss(1.622, 1.636, y) * ss(1.662, 1.650, y)
nost = 1.0 * np.exp(-(((ax - .0075) / .0042) ** 2 + ((y - 1.6535) / .0022) ** 2)) * (z > .14) + .5 * np.exp(-(((ax - .0165) / .003) ** 2 + ((y - 1.660) / .006) ** 2)) * (z > .12)
under = .40 * np.exp(-((x / .017) ** 2 + ((y - 1.6120) / .0035) ** 2)) + .22 * np.exp(-((x / .0035) ** 2 + ((y - 1.6455) / .005) ** 2)) + .35 * ss(1.590, 1.570, y) * (z > .02) + .30 * np.exp(-(((ax - .066) / .004) ** 2 + ((y - 1.69) / .02) ** 2)) * (z < .06)
shade = (sock + smile + nost + under) * (z > .03) + .30 * under * 0
line = np.exp(-((y - 1.6285 - .0006 * np.cos(x * 230)) / .0011) ** 2) * ss(.0285, .024, ax) * (z > .10)   # where the lips meet
lash = np.clip(lids, 0, 1)
blush = .9 * np.exp(-(((ax - .046) / .018) ** 2 + ((y - 1.668) / .016) ** 2)) + .9 * np.exp(-((x / .012) ** 2 + ((y - 1.663) / .012) ** 2)) * (z > .14) + .8 * ss(.072, .082, ax) * (np.abs(y - 1.70) < .04) + .35 * np.exp(-((x / .02) ** 2 + ((y - 1.592) / .010) ** 2)); blush *= .7 + .6 * cloud(120.)
light = .8 * np.exp(-((x / .034) ** 2 + ((y - 1.752) / .014) ** 2)) + .9 * np.exp(-((x / .0045) ** 2)) * ss(1.655, 1.665, y) * ss(1.712, 1.695, y) + .9 * np.exp(-(((ax - .047) / .013) ** 2 + ((y - 1.683) / .006) ** 2)) + .5 * np.exp(-((x / .012) ** 2 + ((y - 1.596) / .008) ** 2)) + .45 * np.exp(-(((ax - .036) / .014) ** 2 + ((y - 1.7125 - .0) / .0028) ** 2)); light *= (z > .05)
mott = np.clip(.5 + 1.1 * (cloud(38.) - .5) + .9 * (cloud(210.) - .5) + .5 * (dots - .5), 0, 1)
lips = lips * (.82 + .36 * vn(x * 1500, y * 260)); tiles = [brow, st, lips, scalp, np.maximum(shade, 0), blush, light, np.maximum(line, 0), lash, mott, brow2]
M = np.concatenate([np.clip(t, 0, 1).reshape(F, F) for t in tiles], 1); Image.fromarray((M * 255).astype('uint8')).save(OUT + '/face_masks.webp', quality=74)
