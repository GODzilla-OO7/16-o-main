#!/usr/bin/env python3
"""Procedural cricket stadiums -> public/3d/stadium_{crown,coast,royal}.glb + seats_*.bin

  python3 tools/blender/stadium.py [crown] [coast] [royal] [--no-ao]

Needs `bpy` + numpy (pip) and `npx @gltf-transform/cli` for the optimise step.

All modelling happens in three.js space (metres, Y up, pitch along Z, origin at the
centre of the pitch) and is converted to Blender's Z-up only when the mesh is created.
Angles: theta in degrees, 0 = -Z end, 90 = +X, 180 = +Z end. Seen from inside the
ground theta grows to the right, so u = theta/360 reads left to right.
"""
import math, os, subprocess, sys, tempfile, time
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', '3d')
V = lambda *a: np.array(a, float)
UP, DOWN = V(0, 1, 0), V(0, -1, 0)
rng = np.random.default_rng(16)


def hx(h, k=1.0):
    """'#rrggbb' (sRGB) -> linear rgb, optionally scaled."""
    if not isinstance(h, str):
        return np.asarray(h, float) * k
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) * k


def mix(a, b, t):
    return hx(a) * (1 - t) + hx(b) * t


def P(th, r, y):
    a = np.radians(th)
    return np.stack(np.broadcast_arrays(np.sin(a) * r, y, -np.cos(a) * r), -1).astype(float)


def tan_(th):
    a = math.radians(th); return V(math.cos(a), 0, math.sin(a))


def rad_(th):
    a = math.radians(th); return V(math.sin(a), 0, -math.cos(a))


def nrm(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


TOFIELD = lambda c: np.stack([-c[..., 0], 0 * c[..., 1], -c[..., 2]], -1)
OUTWARD = lambda c: -TOFIELD(c)


class Frame:
    """Local frame at angle th: x = tangent (right, seen from the field), y up, z = away from the field."""
    def __init__(s, th, r, y=0, x=0, turn=0):
        s.t, s.o = tan_(th + turn), rad_(th + turn)
        s.c = P(th, r, y) + tan_(th) * x
        s.th = th

    def p(s, x, y, z=0):
        x, y, z = np.broadcast_arrays(np.asarray(x, float), y, z)
        return s.c + x[..., None] * s.t + y[..., None] * UP + z[..., None] * s.o


class Scene:
    def __init__(s, name, mats):
        s.name, s.mats = name, mats        # mats: name -> dict(rough, metal, two)
        s.tri = {}                          # mat -> list of (P[n,3,3], N, C, UV)
        s.seats, s.rigs = [], []

    # ---- primitives -------------------------------------------------------
    def _add(s, mat, P_, N, C, UV=None):
        assert mat in s.mats, mat
        ar = np.linalg.norm(np.cross(P_[:, 1] - P_[:, 0], P_[:, 2] - P_[:, 0]), axis=-1)
        k = ar > 1e-6
        if UV is None:
            UV = np.zeros(P_.shape[:2] + (2,))
        s.tri.setdefault(mat, []).append((P_[k], N[k], C[k], UV[k]))

    def grid(s, mat, G, col, out=None, smooth=True, uv=None, wrap=False, both=False):
        """G[m,n,3] surface; col rgb or [m,n,3]; out = vector / callable(centres) that front faces follow."""
        G = np.asarray(G, float)
        m, n = G.shape[:2]
        C = np.broadcast_to(hx(col) if isinstance(col, str) else np.asarray(col, float), G.shape)
        a, b, c, d = G[:-1, :-1], G[1:, :-1], G[1:, 1:], G[:-1, 1:]
        f = np.cross(c - a, d - b)
        if out is not None:
            o = out((a + b + c + d) / 4) if callable(out) else np.asarray(out, float)
            flip = (f * o).sum(-1) < 0
        else:
            flip = np.zeros(f.shape[:2], bool)
        f = np.where(flip[..., None], -f, f)
        if smooth:
            N = np.zeros_like(G)
            N[:-1, :-1] += f; N[1:, :-1] += f; N[1:, 1:] += f; N[:-1, 1:] += f
            if wrap:
                N[:, 0] += N[:, -1]; N[:, -1] = N[:, 0]
            N = nrm(N)
            qn = [N[:-1, :-1], N[1:, :-1], N[1:, 1:], N[:-1, 1:]]
        else:
            qn = [nrm(f)] * 4
        qp, qc = [a, b, c, d], [C[:-1, :-1], C[1:, :-1], C[1:, 1:], C[:-1, 1:]]
        U = np.zeros((m, n, 2)) if uv is None else np.asarray(uv, float)
        qu = [U[:-1, :-1], U[1:, :-1], U[1:, 1:], U[:-1, 1:]]
        fl = flip.reshape(-1)
        for ids in ((0, 1, 2), (0, 2, 3)):
            t = lambda q: np.stack([q[i].reshape(-1, q[i].shape[-1]) for i in ids], 1)
            pp, nn, cc, uu = t(qp), t(qn), t(qc), t(qu)
            for arr in (pp, nn, cc, uu):
                arr[fl] = arr[fl][:, ::-1]
            s._add(mat, pp, nn, cc, uu)
            if both:
                nn = nn[:, ::-1] * -1
                s._add(mat, pp[:, ::-1] + nn * .03, nn, (cc if both is True else np.broadcast_to(hx(both), cc.shape))[:, ::-1], uu[:, ::-1])

    def quad(s, mat, a, b, c, d, col, out=None, uv=None):
        s.grid(mat, np.array([[a, d], [b, c]]), col, out, False, uv)

    def box(s, mat, fr, x0, x1, y0, y1, z0, z1, col, skip=''):
        """Axis box in a Frame. skip letters: x X y Y z Z (min/max faces)."""
        p = fr.p
        f = {'x': ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0), -fr.t),
             'X': ((x1, y0, z0), (x1, y0, z1), (x1, y1, z1), (x1, y1, z0), fr.t),
             'y': ((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), DOWN),
             'Y': ((x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1), UP),
             'z': ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), -fr.o),
             'Z': ((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), fr.o)}
        for k, (a, b, c, d, o) in f.items():
            if k not in skip:
                s.quad(mat, p(*a), p(*b), p(*c), p(*d), col, o)

    def beam(s, mat, p0, p1, w, col, n=3, w1=None):
        p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
        d = nrm(p1 - p0)
        a = nrm(np.cross(d, UP if abs(d[1]) < .9 else V(1, 0, .3)))
        b = np.cross(d, a)
        q = np.linspace(0, 2 * np.pi, n + 1) + np.pi / n
        ring = np.cos(q)[:, None] * a + np.sin(q)[:, None] * b
        w1 = w if w1 is None else w1
        away = lambda c: c - (p0 + ((c - p0) @ d)[..., None] * d)
        k = .7 if n == 4 else .5                          # n == 4: crisp square section of side w
        s.grid(mat, np.stack([p0 + ring * w * k, p1 + ring * w1 * k]), col, away, n != 4, wrap=n != 4)

    def lathe(s, mat, o, prof, n, col, smooth=True, th=0, sq=1.0, half=None):
        o = np.asarray(o, float)
        prof = np.asarray(prof, float)
        q = np.linspace(*(half or (0, 2 * np.pi)), n + 1) + math.radians(th)
        G = np.stack([o + np.stack([np.sin(q) * r, np.full(n + 1, y), -np.cos(q) * r * sq], -1) for r, y in prof])
        if isinstance(col, list):
            col = np.stack([np.broadcast_to(hx(c), (n + 1, 3)) for c in col])
        # front = away from the profile's inside (right-hand side when walking up)
        dr, dy = np.diff(prof[:, 0]), np.diff(prof[:, 1])
        qm = (q[:-1] + q[1:]) / 2
        hint = np.stack([np.stack([np.sin(qm) * b, np.full(n, -a), -np.cos(qm) * b], -1) for a, b in zip(dr, dy)])
        s.grid(mat, G, col, lambda c: hint, smooth, wrap=smooth and half is None)

    def arc(s, mat, t0, t1, n, prof, col, out=TOFIELD, uv=False, ang=360.):
        """Sweep an (r,y) polyline round the ground; each profile edge is a separate crisp face."""
        th = np.linspace(t0, t1, n + 1)
        for i in range(len(prof) - 1):
            (r0, y0), (r1, y1) = prof[i], prof[i + 1]
            c = col[i] if isinstance(col, list) else col
            U = np.stack([np.stack([th / ang, 0 * th], -1), np.stack([th / ang, 0 * th + 1], -1)]) if uv else None
            s.grid(mat, np.stack([P(th, r0, y0), P(th, r1, y1)]), c, out, True, U)

    # ---- output -----------------------------------------------------------
    def bake_ao(s, rays=30, R=10., skip=()):
        t = time.time()
        occ = [p for m, l in s.tri.items() if m not in ('LED', 'Flags', 'M_water') for p, *_ in l]
        g = 400.
        occ.append(np.array([[[-g, 0, -g], [-g, 0, g], [g, 0, g]], [[-g, 0, -g], [g, 0, g], [g, 0, -g]]]))
        T = np.concatenate(occ)
        tree = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist(), all_triangles=True)
        i = np.arange(rays) + .5
        ph, rr = i * 2.399963, np.sqrt(i / rays)
        D = np.stack([rr * np.cos(ph), rr * np.sin(ph), np.sqrt(1 - rr * rr)], -1)
        cnt = 0
        for m, l in s.tri.items():
            if m in ('LED', 'Screen', 'Lamps', 'Flags', 'M_water', 'M_ribbon') or m in skip:
                continue
            Pm, Nm, Cm, Um = (np.concatenate([x[k] for x in l]) for k in range(4))
            cen = Pm.mean(1, keepdims=True)
            dirc = cen - Pm
            ln = np.linalg.norm(dirc, axis=-1, keepdims=True)
            O = (Pm + dirc / np.maximum(ln, 1e-9) * np.minimum(.07, ln * .3) + Nm * .04).reshape(-1, 3)
            N = Nm.reshape(-1, 3)
            key = np.round(np.concatenate([O, N * 4], -1) * 20).astype(np.int64)
            _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
            inv = inv.reshape(-1)
            ao = np.ones(len(first))
            far = np.hypot(Pm.reshape(-1, 3)[first, 0], Pm.reshape(-1, 3)[first, 2]) > 135
            cast = tree.ray_cast
            for j, f in enumerate(first):
                if far[j]:
                    continue
                n = N[f]
                a = np.array([n[1], -n[0], 0]) if abs(n[2]) < .8 else np.array([0, n[2], -n[1]])
                a /= math.sqrt(a @ a)
                b = np.array([n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]])
                o = Vector(O[f]); q = 0.
                for d in (D @ np.stack([a, b, n])).tolist():
                    h = cast(o, d, R)[3]
                    if h is not None:
                        q += 1 - h / R
                ao[j] = 1 - q / rays
                cnt += 1
            # share the value between coincident corners so the mesh still welds
            k2 = np.round(np.concatenate([Pm.reshape(-1, 3) * 50, N * 20], -1)).astype(np.int64)
            _, g2 = np.unique(k2, axis=0, return_inverse=True)
            g2 = g2.reshape(-1)
            a_ = np.bincount(g2, ao[inv]) / np.bincount(g2)
            x = (.16 + .84 * np.clip(a_[g2], 0, 1) ** 1.1).reshape(-1, 3, 1)
            # multi-bounce tint (Jimenez): coloured surfaces keep saturated shadows
            A = Cm
            mb = ((x * (2.0404 * A - .3324) + (-4.7951 * A + .6417)) * x + (2.7552 * A + .6903)) * x
            s.tri[m] = [(Pm, Nm, Cm * np.clip(np.maximum(x, mb), 0, 1), Um)]
        print(f'  AO {cnt} verts {time.time() - t:.1f}s')

    def export(s):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        total = 0
        for m, l in s.tri.items():
            Pm, Nm, Cm, Um = (np.concatenate([x[k] for x in l]) for k in range(4))
            n = len(Pm); total += n
            zup = lambda a: np.stack([a[..., 0], -a[..., 2], a[..., 1]], -1)
            me = bpy.data.meshes.new(m)
            me.vertices.add(n * 3); me.loops.add(n * 3); me.polygons.add(n)
            me.vertices.foreach_set('co', zup(Pm).astype('f').ravel())
            me.loops.foreach_set('vertex_index', np.arange(n * 3, dtype='i'))
            me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype='i'))
            me.polygons.foreach_set('use_smooth', np.ones(n, bool))
            fac = np.maximum(Cm.reshape(-1, 3).max(0), .02) if m.startswith('M_') else np.ones(3)
            ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
            ca.data.foreach_set('color', np.concatenate([Cm.reshape(-1, 3) / fac, np.ones((n * 3, 1))], -1).astype('f').ravel())
            me.color_attributes.active_color = ca
            if m in ('LED', 'Screen', 'Flags', 'M_ribbon'):
                uv = me.uv_layers.new(name='UVMap')
                U = Um.reshape(-1, 2).copy(); U[:, 1] = 1 - U[:, 1]      # exporter flips V back
                uv.data.foreach_set('uv', U.astype('f').ravel())
            me.update()
            me.normals_split_custom_set(zup(Nm).reshape(-1, 3).tolist())
            o = s.mats[m]
            mt = bpy.data.materials.new(m); mt.use_nodes = True
            b = mt.node_tree.nodes['Principled BSDF']
            b.inputs['Base Color'].default_value = (*fac, 1)
            b.inputs['Roughness'].default_value = o.get('rough', .8)
            b.inputs['Metallic'].default_value = o.get('metal', 0)
            if m in ('Lamps', 'Screen', 'LED'):
                b.inputs['Emission Color'].default_value = (1, 1, 1, 1) if m == 'Lamps' else (.02, .05, .12, 1)
                b.inputs['Emission Strength'].default_value = 1
            if 'glow' in o:                                # translucent cloth: a little light comes through
                b.inputs['Emission Color'].default_value = (*o['glow'], 1)
                b.inputs['Emission Strength'].default_value = 1
            mt.use_backface_culling = not o.get('two', False)
            me.materials.append(mt)
            bpy.context.scene.collection.objects.link(bpy.data.objects.new(m, me))
        for i, p in enumerate(s.rigs[:4]):
            e = bpy.data.objects.new(f'LightRig_{i}', None)
            e.location = (p[0], -p[2], p[1])
            bpy.context.scene.collection.objects.link(e)
        tmp = tempfile.mkdtemp()
        raw = os.path.join(tmp, 'raw.glb')
        bpy.ops.export_scene.gltf(filepath=raw, export_format='GLB', export_yup=True, export_vertex_color='ACTIVE',
                                  export_all_vertex_colors=False, export_animations=False, export_extras=False)
        dst = os.path.join(OUT, f'stadium_{s.name}.glb')
        gt = lambda *a: subprocess.run(['npx', '-y', '@gltf-transform/cli', *a], check=True, stdout=subprocess.DEVNULL)
        a, b, c = (os.path.join(tmp, f'{k}.glb') for k in 'abc')
        gt('dedup', raw, a)
        gt('quantize', a, b, '--quantize-position', '14', '--quantize-normal', '8')   # before weld: evens out split-normal noise
        gt('weld', b, c)
        gt('meshopt', c, dst, '--level', 'high', '--quantize-position', '14')
        S = np.concatenate(s.seats).astype('<f4')
        S = S[np.random.default_rng(7).permutation(len(S))][:14000]
        S.tofile(os.path.join(OUT, f'seats_{s.name}.bin'))
        print(f'{s.name}: {total} tris, {len(s.tri)} draws, {os.path.getsize(dst) / 1e3:.0f} kB, {len(S)} seats '
              f'(rmin {np.hypot(S[:, 0], S[:, 2]).min():.1f})', flush=True)
        for m, l in sorted(s.tri.items()):
            print(f'    {m:12s}{sum(len(x[0]) for x in l):7d}')


# ------------------------------------------------------------------ shared kit
def subtract(iv, cuts):
    out = [iv]
    for a, b in cuts:
        nx = []
        for x, y in out:
            if b <= x or a >= y: nx.append((x, y)); continue
            if a > x: nx.append((x, a))
            if b < y: nx.append((b, y))
        out = nx
    return [(x, y) for x, y in out if y - x > .05]


def deg(m, r):
    return math.degrees(m / r)


def tier(S, r0, y0, rows, d, h, arcs, seatcol, conc='#b9bec9', cmat='M_concrete', voms=(), cuts=(), sec=10.5, aisle=1.2,
         fine=(), nose='#ffd23f', rail='#e8edf5', dark='#1b2030', volcol='#ffffff', sub=2, crowd=1.0, rails=True):
    """Raked seating. voms: (theta, half width m, row a, row b); cuts: (theta0, theta1, row a, row b) left empty."""
    rm = r0 + rows * d / 2
    pr = lambda i: r0 + i * d
    py = lambda i: y0 + i * h
    vc = [(t - deg(w, rm), t + deg(w, rm), a, b) for t, w, a, b in voms]
    for a0, a1 in arcs:
        n = max(1, round(math.radians(a1 - a0) * rm / sec))
        bd = np.linspace(a0, a1, n + 1)
        ha = deg(aisle / 2, rm)
        full = a1 - a0 >= 359.9
        for i in range(rows):
            r, y = pr(i), py(i)
            om = [(p, q) for p, q, u, v in list(vc) + list(cuts) if u <= i < v]
            om += [(p + 360, q + 360) for p, q in om] + [(p - 360, q - 360) for p, q in om]
            for k in range(n):
                s0, s1 = bd[k], bd[k + 1]
                for p, q in subtract((s0, s1), om):       # treads + risers
                    S.arc(cmat, p, q, sub if q - p > (s1 - s0) * .6 else 1, [(r, y), (r + d, y), (r + d, y + h)], [hx(conc), hx(conc, .82)],
                          lambda c: TOFIELD(nrm(c)) + UP)
                e0 = s0 + (ha if (k or full) else .1 * ha)
                e1 = s1 - (ha if (k < n - 1 or full) else .1 * ha)
                for p, q in subtract((e0, e1), om):
                    mid = (p + q) / 2 % 360
                    fn = any(min(abs(mid - f), 360 - abs(mid - f)) < w for f, w in fine)
                    L = math.radians(q - p) * (r + .7)
                    if fn:
                        m_ = max(1, int(L / .56))
                        e = np.linspace(p, q, m_ + 1); g = (e[1] - e[0]) * .06
                        A, B = e[:-1] + g, e[1:] - g
                    else:
                        e = np.linspace(p, q, (sub if q - p > (s1 - s0) * .5 else 1) + 1); A, B = e[:-1], e[1:]
                    for x, z in zip(A, B):
                        c = hx(seatcol(((x + z) / 2) % 360, i))
                        if fn: c = c * rng.uniform(.88, 1.08)
                        S.arc('M_seats', x, z, 1, [(r + .38, y + .06), (r + .42, y + .44), (r + .86, y + .5 if fn else y + .84), (r + .92, y + .9)][:4 if fn else 3],
                              [np.clip(c * .7, 0, 1), np.clip(c, 0, 1), np.clip(c, 0, 1)], lambda c: TOFIELD(nrm(c)) + UP * 1.0)
                    m_ = int(L / .93)
                    if m_ and crowd:
                        tt = p + (np.arange(m_) + .5) / m_ * (q - p)
                        S.seats.append(P(tt, r + .68, y + .44))
            # aisle half steps
            for k in range(n + (0 if full else 1)):
                if (not full and k in (0, n)): continue
                b = bd[k]
                for p, q in subtract((b - ha, b + ha), om):
                    if q - p < ha: continue
                    S.arc(cmat, p, q, 1, [(r + d - .42, y), (r + d - .42, y + h / 2), (r + d, y + h / 2)], [hx(nose), hx(conc, 1.15)],
                          lambda c: TOFIELD(nrm(c)) + UP)
        if rails:
            for k in range(n + (0 if full else 1)):       # aisle hand rails
                if (not full and k in (0, n)): continue
                b = bd[k]
                segs = [(1, rows)]
                for p, q, u, v in list(vc) + list(cuts):
                    if any(p - .3 <= b + o <= q + .3 for o in (0, 360, -360)):
                        segs = [z for w in segs for z in subtract(w, [(u - .5, v + .5)])]
                for u, v in segs:
                    if v - u < 2: continue
                    S.beam('M_metal', P(b, pr(u), py(u) + .95), P(b, pr(v) - .2, py(v) + .95 - .2 * h), .07, rail)
                    for j in range(int(u), int(v) + 1, 3):
                        S.beam('M_metal', P(b, pr(j), py(j)), P(b, pr(j), py(j) + .95), .06, rail)
    for (p, q, u, v) in vc:                               # vomitory tunnels
        ya, rb = (0.03 if u == 0 else py(u)), pr(v)
        S.arc(cmat, p, q, 1, [(pr(u) if u else r0, ya), (rb, ya)], hx(conc, .8), UP)
        S.arc(cmat, p, q, 1, [(rb, ya), (rb, py(v) - .1)], hx(dark), TOFIELD)
        S.arc(cmat, p, q, 1, [(rb - .02, py(v) - .25), (rb - .1, py(v) + 1.0)], hx(volcol), TOFIELD)
        S.arc(cmat, p, q, 1, [(rb - .1, py(v) + 1.0), (rb + .15, py(v) + 1.0)], hx(volcol), UP)
        for t, sg in ((p, 1), (q, -1)):
            tt = tan_(t) * sg
            for j in range(u, v):
                a, b_ = P(t, pr(j), ya), P(t, pr(j + 1), ya)
                y1 = py(j) + .95
                S.quad(cmat, a, b_, b_ + UP * (y1 + h - ya), a + UP * (y1 - ya), hx(conc, .92), tt)
                a, b_ = P(t, pr(j), py(j)) - tt * .12, P(t, pr(j + 1), py(j)) - tt * .12
                S.quad(cmat, a, b_, b_ + UP * (.95 + h), a + UP * .95, hx(conc), -tt)
            S.beam('M_metal', P(t, pr(u), py(u) + .97) - tt * .06, P(t, rb, py(v) + .97) - tt * .06, .2, volcol, 4)


def balustrade(S, t0, t1, r, y, col='#eef3fb', glass=None, step=2.6, h=1.0):
    n = max(1, round((t1 - t0) / 5))
    S.arc('M_metal', t0, t1, n, [(r - .05, y + h - .05), (r - .05, y + h + .05), (r + .06, y + h + .05)], hx(col), lambda c: TOFIELD(nrm(c)) + UP)
    if glass:
        S.arc(glass[0], t0, t1, n, [(r, y + .05), (r, y + h - .06)], glass[1])
    else:
        for q in (.35, .65):
            S.arc('M_metal', t0, t1, n, [(r, y + h * q - .025), (r, y + h * q + .025)], hx(col))
    m = max(1, int(math.radians(t1 - t0) * r / step))
    for t in np.linspace(t0, t1, m + 1):
        S.beam('M_metal', P(t, r, y), P(t, r, y + h), .07, col)


def led_ring(S, back='#20242e'):
    n = 144
    th = np.linspace(0, 360, n + 1)
    u = np.stack([th / 360, 0 * th], -1); v = np.stack([th / 360, 0 * th + 1], -1)
    S.grid('LED', np.stack([P(th, 70, .06), P(th, 70.12, 1.0)]), '#ffffff', TOFIELD, True, np.stack([u, v]))
    S.arc('M_metal', 0, 360, 72, [(70, .06), (69.98, 0)], hx(back))
    S.arc('M_metal', 0, 360, 72, [(70.12, 1.0), (70.3, 1.0), (70.6, 0)], hx(back), lambda c: OUTWARD(nrm(c)) + UP)


def screen(S, fr, w, h, y, z=0, frame='#1a1e2b', trim='#ffffff', b=.55):
    S.grid('Screen', np.array([[fr.p(-w / 2, y, z), fr.p(w / 2, y, z)], [fr.p(-w / 2, y + h, z), fr.p(w / 2, y + h, z)]]), '#ffffff',
           -fr.o, False, np.array([[[0, 0], [1, 0]], [[0, 1], [1, 1]]]))
    W, H = w / 2, y + h
    for x0, x1, y0, y1 in ((-W - b, W + b, H, H + b), (-W - b, W + b, y - b, y), (-W - b, -W, y, H), (W, W + b, y, H)):
        S.box('M_metal', fr, x0, x1, y0, y1, z - .25, z + 1.2, frame)
    S.quad('M_metal', fr.p(-W - b, y - b, z + 1.2), fr.p(W + b, y - b, z + 1.2), fr.p(W + b, H + b, z + 1.2), fr.p(-W - b, H + b, z + 1.2), frame, fr.o)
    for yy in (y - b - .16, H + b):
        S.box('M_metal', fr, -W - b, W + b, yy, yy + .16, z - .32, z + 1.2, trim)


def sight_screen(S, th, r=71.6, col='#fbfcff', frame='#d9dee8'):
    fr = Frame(th, r)
    for i in range(6):                                    # louvred white panels, 9 x 5 m
        y0 = .45 + i * 5 / 6
        S.quad('M_metal', fr.p(-4.5, y0, .06), fr.p(4.5, y0, .06), fr.p(4.5, y0 + .8, 0), fr.p(-4.5, y0 + .8, 0), col, -fr.o)
    S.box('M_metal', fr, -4.5, 4.5, .4, 5.5, .08, .2, '#e4e8f0')
    for x in (-4.55, 4.55):
        S.box('M_metal', fr, x - .08, x + .08, .2, 5.55, -.06, .2, frame)
    for x in (-3.8, 0, 3.8):
        S.beam('M_metal', fr.p(x, 4.6, .2), fr.p(x, .25, 2.2), .12, frame)
        S.beam('M_metal', fr.p(x, .25, 0), fr.p(x, .25, 2.3), .12, frame)
        for z in (.1, 2.1):
            q = np.linspace(0, 2 * np.pi, 9)
            S.grid('M_metal', np.stack([fr.p(x + s_, .24 + .22 * np.cos(q), z + .22 * np.sin(q)) for s_ in (-.08, .08)]), '#2a2e38', lambda c: c - fr.p(x, .24, z), True)


def dugout(S, th, r, x, w, shell, seat, glass='#bfe4ff', mat='M_metal'):
    fr = Frame(th, r, 0, x)
    prof = [(1.55, .1), (1.6, 1.3), (1.35, 2.0), (.7, 2.35), (-.35, 2.42)]     # (z, y) back shell to canopy lip
    G = np.stack([np.stack([fr.p(sx * w / 2, y, z) for z, y in prof]) for sx in (-1, 1)])
    cen = fr.p(0, 1.0, 0)
    S.grid(mat, G, glass, lambda c: cen - c, True)
    S.grid(mat, G + (G - cen) * .04, shell, lambda c: c - cen, True)
    for k in np.linspace(-w / 2, w / 2, 5):
        for a, b in zip(prof[:-1], prof[1:]):
            S.beam(mat, fr.p(k, a[1], a[0]), fr.p(k, b[1], b[0]), .12, shell)
    for sx in (-1, 1):
        for sg in (1, -1):
            S.quad(mat, fr.p(sx * w / 2, .05, 1.55), fr.p(sx * w / 2, 2.0, 1.35), fr.p(sx * w / 2, 2.38, -.3), fr.p(sx * w / 2, .05, .2), glass if sg == 1 else shell, fr.t * sx * -sg)
    S.box(mat, fr, -w / 2, w / 2, .02, .16, -.5, 1.6, '#c9d1dd', 'yZ')
    S.box(mat, fr, -w / 2, w / 2, 2.36, 2.6, -.5, -.3, shell)
    n = int(w / .75)
    for i in range(n):
        x_ = -w / 2 + (i + .5) * w / n
        S.box('M_seats', fr, x_ - .28, x_ + .28, .45, .6, .5, 1.05, seat, 'yZ')
        S.quad('M_seats', fr.p(x_ - .28, .6, 1.05), fr.p(x_ + .28, .6, 1.05), fr.p(x_ + .28, 1.35, 1.2), fr.p(x_ - .28, 1.35, 1.2), seat, -fr.o)


def tvcam(S, p, th, s=1.0, col='#2b3040'):
    fr = Frame(0, 0); fr.c = np.asarray(p, float); fr.t, fr.o = tan_(th), rad_(th)
    for a in (0, 2.1, 4.2):
        S.beam('M_metal', fr.p(.45 * math.sin(a) * s, 0, .45 * math.cos(a) * s), fr.p(0, 1.3 * s, 0), .07, '#8a93a5')
    S.box('M_metal', fr, -.2 * s, .2 * s, 1.3 * s, 1.75 * s, -.45 * s, .45 * s, col)
    S.beam('M_metal', fr.p(0, 1.52 * s, -.45 * s), fr.p(0, 1.52 * s, -1.05 * s), .3 * s, '#596377', 6, .42 * s)


def gantry(S, th, r, y, w, col, rail='#eef3fb', cams=3, legs=0.0, dz=2.4):
    fr = Frame(th, r)
    S.box('M_metal', fr, -w / 2, w / 2, y - .35, y, 0, dz, col)
    for q in (.55, 1.05):
        S.beam('M_metal', fr.p(-w / 2, y + q, 0), fr.p(w / 2, y + q, 0), .07, rail)
        for sx in (-1, 1):
            S.beam('M_metal', fr.p(sx * w / 2, y + q, 0), fr.p(sx * w / 2, y + q, dz), .07, rail)
    for x in np.linspace(-w / 2, w / 2, 6):
        S.beam('M_metal', fr.p(x, y, 0), fr.p(x, y + 1.05, 0), .07, rail)
        S.beam('M_metal', fr.p(x, y - .3, .1), fr.p(x, y - 2.0, dz), .12, rail)
    for i in range(cams):
        tvcam(S, fr.p((i - (cams - 1) / 2) * w / (cams + .2), y, 1.1), th)


def flag(S, base, H, L, W, cols, d, pole='#f4f6fa', w=.12, taper=.0, ball='#ffd23f'):
    base = np.asarray(base, float); d = nrm(np.asarray(d, float))
    S.beam('M_metal', base, base + UP * H, w, pole)
    S.lathe('M_metal', base + UP * H, [(0, -.02), (w * 1.3, w), (0, w * 2.6)], 5, ball)
    nx, ny = 6, len(cols)
    for j in range(ny):
        u = np.linspace(0, 1, nx + 1)
        row = []
        for v in (j / ny, (j + 1) / ny):
            hh = W * (1 - taper * u)
            row.append(base + UP * H - UP * .15 + np.outer(u * L, d) - np.outer(W / 2 + (v - .5) * hh + .1 * u * u * L, UP))
        S.grid('Flags', np.stack(row), cols[j], np.cross(d, UP), True, np.stack([np.stack([u, 0 * u + 1 - v], -1) for v in (j / ny, (j + 1) / ny)]))


def lamp_head(S, c, th, tilt, w, h, nx, ny, housing='#39404f', rim='#cfd6e2', n=8):
    """Bank of round lamps at c facing the field, tilted down."""
    t = tan_(th); a = math.radians(tilt)
    f = -rad_(th) * math.cos(a) - UP * math.sin(a)                # facing
    u = nrm(np.cross(f, t)); u = u if u[1] > 0 else -u
    at = lambda x, y, z=0: c + t * x + u * y + f * z
    q = lambda x0, x1, y0, y1, z, col, o: S.quad('M_metal', at(x0, y0, z), at(x1, y0, z), at(x1, y1, z), at(x0, y1, z), col, o)
    W, H = w / 2, h / 2
    q(-W, W, -H, H, -.35, housing, -f); q(-W, W, -H, H, 0, housing, f)
    for sg in (-1, 1):
        S.quad('M_metal', at(-W, sg * H, 0), at(W, sg * H, 0), at(W, sg * H, -.35), at(-W, sg * H, -.35), rim, u * sg)
        S.quad('M_metal', at(sg * W, -H, 0), at(sg * W, H, 0), at(sg * W, H, -.35), at(sg * W, -H, -.35), rim, t * sg)
    R = min(w / nx, h / ny) * .42
    ang = np.linspace(0, 2 * np.pi, n + 1) + np.pi / n
    for i in range(nx):
        for j in range(ny):
            x, y = (i + .5) / nx * w - W, (j + .5) / ny * h - H
            ring = np.stack([at(x + R * math.cos(k), y + R * math.sin(k), .16) for k in ang])
            S.grid('Lamps', np.stack([np.repeat(at(x, y, .16)[None], n + 1, 0), ring]), '#ffffff', f, False)
            rb = np.stack([at(x + R * 1.1 * math.cos(k), y + R * 1.1 * math.sin(k), 0) for k in ang])
            S.grid('M_metal', np.stack([ring, rb]), rim, lambda c_: c_ - at(x, y, .1), True)


def lattice_tower(S, th, r, H, wb=4.2, wt=1.7, lv=9, col='#f2f5fa', col2=None, head=(11, 8, 6, 5), tilt=24):
    fr = Frame(th, r)
    ys = [H * (1 - (1 - i / lv) ** 1.25) for i in range(lv + 1)]
    wd = lambda y: wb + (wt - wb) * (y / H) ** .8
    cor = lambda y: [fr.p(sx * wd(y) / 2, y, sz * wd(y) / 2) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    S.box('M_metal', fr, -wb * .8, wb * .8, 0, .7, -wb * .8, wb * .8, '#b8bec9', 'y')
    for i in range(lv):
        A, B = cor(ys[i]), cor(ys[i + 1])
        c = col2 if (col2 and i % 2) else col
        for k in range(4):
            S.beam('M_metal', A[k], B[k], .34 - .02 * i, c)
            S.beam('M_metal', A[k], B[(k + 1) % 4], .15, c)
            S.beam('M_metal', A[(k + 1) % 4], B[k], .15, c)
            S.beam('M_metal', B[k], B[(k + 1) % 4], .15, c)
    w, h, nx, ny = head
    c = fr.p(0, H + h / 2 + .2, -wt / 2 - .4)
    S.box('M_metal', fr, -w / 2 - .3, w / 2 + .3, H - .25, H, -wt / 2 - 1.6, wt / 2 + .6, '#aab2c0')
    for x in (-w / 2, 0, w / 2):
        S.beam('M_metal', fr.p(x, H, -wt / 2 - 1.5), fr.p(x, H + 1, -wt / 2 - 1.5), .07, col)
        S.beam('M_metal', fr.p(x, H, wt / 2), fr.p(x, H + h, -wt / 2 + 1.0), .18, col)
    S.beam('M_metal', fr.p(-w / 2, H + 1, -wt / 2 - 1.5), fr.p(w / 2, H + 1, -wt / 2 - 1.5), .07, col)
    lamp_head(S, c, th, tilt, w, h, nx, ny)
    S.rigs.append(c)


def palm(S, p, H, lean, leaf='#3f9b3a', trunk='#9a7650', n=9, L=4.2):
    p = np.asarray(p, float); a = rng.uniform(0, 6.28); dirv = V(math.cos(a), 0, math.sin(a))
    pts = [p + UP * H * k + dirv * lean * k ** 2 for k in (0, .3, .65, 1)]
    for i in range(3):
        S.beam('M_foliage', pts[i], pts[i + 1], .55 - .1 * i, trunk, 5, .45 - .1 * i)
    top = pts[-1]
    base = hx(leaf) * rng.uniform(.85, 1.2)
    for i in range(n):
        b = a + i * 6.283 / n + rng.uniform(-.2, .2)
        el = rng.uniform(.25, .95) if i % 3 else 1.2
        d = V(math.cos(b), 0, math.sin(b)); side = V(-d[2], 0, d[0])
        l = L * rng.uniform(.85, 1.15)
        k = np.linspace(0, 1, 5)
        spine = top + np.outer(k * l * math.cos(el * .5), d) + np.outer(l * (math.sin(el) * k - 1.05 * k * k), UP)
        w = np.array([.12, .62, .7, .45, .02]) * (L / 4.2)
        drop = w[:, None] * UP * .55
        C = np.stack([base * f for f in (.75, .9, 1.05, 1.25, 1.4)])
        G = np.stack([spine + np.outer(w, side) - drop, spine, spine - np.outer(w, side) - drop])
        S.grid('M_foliage', G, np.clip(np.stack([C * 1.1, C * .8, C]), 0, 1), UP, True)


def tree(S, p, s, col):
    p = np.asarray(p, float); c = hx(col) * rng.uniform(.8, 1.2)
    S.beam('M_foliage', p, p + UP * s * .7, s * .12, '#7a5a3c')
    S.lathe('M_foliage', p + UP * s * .5, [(0, 0), (.42 * s, .12 * s), (.5 * s, .42 * s), (.32 * s, .75 * s), (0, .9 * s)], 7, [c * .5, c * .7, c, c * 1.2, c * 1.3], th=rng.uniform(0, 90))


def noise1(x, seed):
    r = np.random.default_rng(seed); y = np.zeros_like(x)
    for f, a in ((2, .4), (5, .3), (11, .18), (23, .08), (47, .05)):
        y += a * np.sin(np.radians(x) * f + r.uniform(0, 6.28))
    return y


def hills(S, t0, t1, r0, r1, H, lo, hi, seed, n=70, m=6, mat='M_ground'):
    th = np.linspace(t0, t1, n + 1)
    env = np.clip(np.sin(np.linspace(0, np.pi, n + 1)) * 2.2, 0, 1)
    h = H * env * (.62 + .6 * noise1(th, seed))
    G, C = [], []
    for j, k in enumerate(np.linspace(0, 1, m + 1)):
        w = math.sin(k * math.pi / 2) ** 1.3
        j_ = noise1(th * 3 + j * 40, seed + j) * (0 if j in (0, m) else 1)
        y = np.maximum(h * w + j_ * H * .09, 0) + .15
        G.append(P(th, r0 + (r1 - r0) * k + j_ * 9, y))
        C.append(np.clip(np.outer(1 + .35 * noise1(th * 5 + j * 77, seed + 9), mix(lo, hi, k)), 0, 1))
    S.grid(mat, np.stack(G), np.stack(C), lambda c: TOFIELD(nrm(c)) + UP, True)


BASE = dict(LED=dict(rough=.4), Screen=dict(rough=.3), Lamps=dict(rough=.3), Flags=dict(rough=.8, two=True),
            M_metal=dict(rough=.45, metal=.15), M_seats=dict(rough=.5))


# ------------------------------------------------------------------ 1. CROWN
def crown():
    S = Scene('crown', dict(BASE, M_concrete=dict(rough=.85), M_roof=dict(rough=.6, glow=(.10, .13, .20)), M_glass=dict(rough=.15, metal=.1),
                            M_ribbon=dict(rough=.4), M_ground=dict(rough=.95), M_accent=dict(rough=.35, metal=.25)))
    BL, CY, MG, GO, NV, WH = '#1557ff', '#12c8f4', '#f0267e', '#ffc21a', '#1d3186', '#f7f9ff'

    def seatcol(k):
        def f(th, i):
            w = (th * 1.0 + i * (1.1 if k % 2 else -1.1) + 400) % 30
            if w < 4: return MG
            if w < 6.5: return GO
            if w < 11: return CY
            return BL if k < 2 else '#1a49e0'
        return f
    ENDS = ((0, 13), (180, 13))
    led_ring(S)
    S.arc('M_ground', 0, 360, 72, [(70.6, .04), (76, .04)], hx('#3457b0'), UP)
    S.arc('M_ground', 0, 360, 72, [(74.6, .07), (75.1, .07)], hx(WH), UP)

    # lower bowl with player tunnels in both ends
    tun = [(172.2, 2.0, 0, 6), (352.2, 2.0, 0, 6)]
    vom = [(t, 1.5, 5, 10) for t in np.arange(22.5, 360, 22.5) if abs(t - 180) > 5]
    R0, Y0, N0, D, H0 = 76., 1.6, 11, 1.06, .5
    tier(S, R0, Y0, N0, D, H0, [(0, 360)], seatcol(0), '#c3cbe0', voms=tun + vom, fine=ENDS, nose=GO, volcol=CY, sec=11.25 / 360 * 2 * math.pi * 81.8 / 1.5, dark='#3a4c8c')
    tc = [(t - deg(2, 81.8), t + deg(2, 81.8)) for t, *_ in tun]
    for p, q in subtract((0, 360), tc):
        n = max(1, round((q - p) / 3.75))
        e = np.linspace(p, q, n + 1)
        for k in range(n):
            S.arc('M_accent', e[k], e[k + 1], 1, [(R0 - .02, 0), (R0 - .02, Y0 - .1)], hx([BL, WH, BL, MG][k % 4]))
        S.arc('M_accent', p, q, max(1, n // 2), [(R0 - .06, Y0 - .14), (R0 - .06, Y0 + .08), (R0 + .1, Y0 + .08)], hx(CY), lambda c: TOFIELD(nrm(c)) + UP)
        balustrade(S, p, q, R0, Y0 + .05, glass=('M_glass', hx('#5fb7ff')), step=4)
    for t, *_ in tun:                                      # tunnel canopy pushing out to the rope
        fr = Frame(t, 72.6)
        q = np.linspace(-1, 1, 9)
        for z0, z1, c in ((0, 1.1, MG), (1.1, 2.2, WH), (2.2, 3.5, MG)):
            G = np.stack([fr.p(2.1 * np.sin(q * 1.57), .2 + 2.7 * np.cos(q * 1.57) ** .6, z) for z in (z0, z1)])
            S.grid('M_accent', G, c, lambda c_: c_ - fr.p(0, .5, 1.7), True, both='#9fd8ff')
        G0 = fr.p(2.1 * np.sin(q * 1.57), .2 + 2.7 * np.cos(q * 1.57) ** .6, 0); G1 = fr.p(2.8 * np.sin(q * 1.57), .2 + 3.4 * np.cos(q * 1.57) ** .6, 0)
        S.grid('M_accent', np.stack([G0, G1]), GO, -fr.o, False)

    # club level: glass boxes, light strip, ribbon board
    r, y = R0 + N0 * D, Y0 + N0 * H0
    S.arc('M_concrete', 0, 360, 72, [(r, y), (r + 3.2, y)], hx('#8f9ab8'), UP)
    for k in range(144):                                   # lit lounges between blue glazing
        S.arc('M_glass', k * 2.5, k * 2.5 + 2.5, 1, [(r + 3.2, y), (r + 3.0, y + 3.3)], hx(['#3b7bea', '#ffc983', '#ffdca6', '#3b7bea', '#58a2f5'][(k * 7 + k // 5) % 5]))
    for t in np.arange(0, 360, 2.5):
        S.beam('M_metal', P(t, r + 3.05, y), P(t, r + 2.9, y + 3.3), .12, WH)
    for t in np.arange(0, 360, 7.5):
        fr = Frame(t, r + .4)
        S.box('M_accent', fr, -.12, .12, y, y + 3.3, 0, 2.8, NV, 'yYZ')
    S.arc('M_metal', 0, 360, 96, [(r + 2.95, y + 1.1), (r + 2.95, y + 1.22)], hx(WH))
    S.arc('Lamps', 0, 360, 96, [(r + .9, y + 3.29), (r + 1.3, y + 3.29)], hx('#ffffff'), DOWN)
    S.arc('M_concrete', 0, 360, 72, [(r - .6, y + 3.3), (r + 3.2, y + 3.3)], hx('#c3cbe0'), DOWN)
    # mid tier
    R1, Y1, N1, H1 = r - .5, y + 4.4, 5, .64
    S.arc('M_ribbon', 0, 360, 96, [(R1 - .12, y + 3.25), (R1 - .12, Y1 - .05)], hx('#0d49ff'), TOFIELD, True)
    S.arc('M_metal', 0, 360, 96, [(R1 - .2, y + 3.13), (R1 - .2, y + 3.25)], hx(WH))
    S.arc('M_metal', 0, 360, 96, [(R1 - .2, Y1 - .05), (R1 - .2, Y1 + .07), (R1 + .1, Y1 + .07)], hx(WH), lambda c: TOFIELD(nrm(c)) + UP)
    gcut = [(-2.9, 2.9, 0, 2), (177.1, 182.9, 0, 2)]
    tier(S, R1, Y1, N1, D, H1, [(0, 360)], seatcol(1), '#c3cbe0', cuts=gcut, nose=GO, volcol=MG, fine=ENDS, sec=11.8)
    balustrade(S, 0, 360, R1, Y1, glass=('M_glass', hx('#5fb7ff')), step=6)
    for t in (0, 180):
        gantry(S, t, R1 - 1.6, Y1 + .1, 8.4, NV, dz=3.6)
    r, y = R1 + N1 * D, Y1 + N1 * H1
    # upper tier
    R2, Y2, N2, H2 = r - .9, y + 2.7, 11, .78
    S.arc('M_accent', 0, 360, 72, [(r + .5, y), (r + .5, Y2 - .4)], hx('#2b47a8'))
    S.arc('M_concrete', 0, 360, 72, [(r, y), (r + .5, y)], hx('#8f9ab8'), UP)
    S.arc('Lamps', 0, 360, 96, [(r - .1, Y2 - .62), (r + .2, Y2 - .62)], hx('#ffffff'), DOWN)
    S.arc('M_concrete', 0, 360, 72, [(R2 - .1, Y2 - .6), (r + .5, Y2 - .6)], hx('#c3cbe0'), DOWN)
    for k in range(96):
        S.arc('M_accent', k * 3.75, k * 3.75 + 3.75, 1, [(R2 - .12, Y2 - .65), (R2 - .32, Y2 + .15)], hx([MG, MG, GO, CY][k // 2 % 4]))
    S.arc('M_metal', 0, 360, 96, [(R2 - .36, Y2 + .15), (R2 - .36, Y2 + .3), (R2 + .1, Y2 + .3)], hx(WH), lambda c: TOFIELD(nrm(c)) + UP)
    SC = 9.6
    uv = [(t, 1.5, 2, 6) for t in np.arange(22.5, 360, 22.5) if abs(t - 180) > 5]
    up = [(SC, 180 - SC), (180 + SC, 360 - SC)]
    tier(S, R2, Y2, N2, D, H2, up, seatcol(2), '#b4bdd6', nose=GO, volcol=CY, voms=uv, sec=12.2)
    balustrade(S, 0, 360, R2, Y2 + .2, glass=('M_glass', hx('#5fb7ff')), step=7)
    r, y = R2 + N2 * D, Y2 + N2 * H2
    # back wall + drum facade with fins
    S.arc('M_accent', 0, 360, 96, [(r, y - .8), (r, y + 2.4)], hx(NV))
    for k in range(48):
        S.arc('M_accent', k * 7.5 + 1.2, k * 7.5 + 6.3, 1, [(r - .06, y + .9), (r - .06, y + 1.9)], hx([MG, CY, GO, BL][k % 4]))
    S.arc('M_metal', 0, 360, 96, [(r - .1, y + 2.4), (r - .1, y + 2.6), (r + 1.6, y + 2.6)], hx(WH), lambda c: TOFIELD(nrm(c)) + UP)
    rf = r + 1.6
    S.arc('M_glass', 0, 360, 72, [(rf - 2.5, 0), (rf - 1, 9), (rf, y + 2.6)], [hx('#2456b8'), hx('#1a3f9a')], OUTWARD)
    for t in np.arange(0, 360, 3.75):
        S.beam('M_metal', P(t, rf - 1.6, 0), P(t, rf + 1.6, y + 3.4), .4, WH, 4)
    # screens in the two ends
    for t in (0, 180):
        fr = Frame(t, R2 + 2.2)
        W = R2 * math.sin(math.radians(SC)) + .3
        S.quad('M_accent', fr.p(-W, Y2 - .5, .9), fr.p(W, Y2 - .5, .9), fr.p(W, y + 2.2, .9), fr.p(-W, y + 2.2, .9), '#2546b8', -fr.o)
        S.box('M_accent', fr, -W, W, Y2 - .6, Y2, -2, .9, '#16246a', 'yzZ')
        for sx in (-1, 1):
            for z0, z1, y0, y1 in ((-1.7, .9, Y2, y + 2.2), (.9, N2 * D, Y2 + 2, y + 2.2)):
                S.quad('M_accent', fr.p(sx * W, y0, z0), fr.p(sx * W, y0, z1), fr.p(sx * W, y1, z1), fr.p(sx * W, y1 if z0 > 0 else y0 + 2.4, z0), NV, fr.t * sx)
                S.quad('M_accent', fr.p(sx * W, y0, z0), fr.p(sx * W, y0, z1), fr.p(sx * W, y1, z1), fr.p(sx * W, y1 if z0 > 0 else y0 + 2.4, z0), MG, -fr.t * sx)
        screen(S, fr, 25, 11.2, Y2 + 1.7, -.8, NV, CY, .6)
        for sx in (-1, 1):                                 # stepped colour fins beside the screen
            for j, c in enumerate((WH, CY, MG)):
                x = sx * (13.35 + j * .55)
                S.box('M_accent', fr, x - .2, x + .2, Y2 + .3, y + 2.2 - j * 1.6, -.9 + j * .3, .9, c, 'yZ')
        for x in np.linspace(-11, 11, 5):
            S.beam('M_metal', fr.p(x, Y2 + 13.6, 0), fr.p(x * 1.04, 33, 3), .22, WH)
        for x in np.linspace(-11, 7.4, 5):
            S.beam('M_metal', fr.p(x, Y2 + 13.6, 0), fr.p((x + 4.6) * 1.04, 33, 3), .14, WH)

    # tensile ring roof
    NB, ri, ro, yi, yo = 48, 84.5, 111., 31.2, 35.
    u, v = np.linspace(0, 1, 7), np.linspace(0, 1, 6)
    for k in range(NB):
        t0, dt = k * 360 / NB, 360 / NB
        G, C = [], []
        for a in v:
            sag = 4 * u * (1 - u)
            rr = ri + (ro - ri) * a + sag * (1.7 * (1 - a) ** 2)
            yy = yi + (yo - yi) * a + 1.5 * np.abs(2 * u - 1) ** 1.6 * (.45 + .55 * math.sin(math.pi * a)) - .6
            G.append(P(t0 + u * dt, rr, yy))
            C.append(np.broadcast_to(mix(['#ffffff', '#ffffff'][k % 2], [CY, '#8fb6ff'][k % 2], .75 if a > .99 else 0), (7, 3)))
        S.grid('M_roof', np.stack(G), np.stack(C), UP, True, both='#dfeaff')
        e = np.stack([G[0], G[0] - UP * .28 - nrm(TOFIELD(G[0])) * -.03])
        S.grid('M_accent', e, [CY, MG][k // 2 % 2], TOFIELD, True)
        # radial cable truss
        top = lambda a: P(t0, ri + (ro - ri) * a, yi + (yo - yi) * a - .75 + 1.5 * (.45 + .55 * math.sin(math.pi * a)) - .1)
        bot = lambda a: P(t0, ri + (ro - ri) * a, yi - .9 + (yo - yi - 2.2) * a - 1.6 * math.sin(math.pi * a))
        A = [0, .22, .44, .66, .88, 1]
        for a, b in zip(A[:-1], A[1:]):
            S.beam('M_metal', bot(a), bot(b), .22, WH)
            S.beam('M_metal', bot(b), top(b), .12, WH)
            S.beam('M_metal', top(a), bot(b), .09, WH)
        # V struts carrying the ring off the drum
        for q in (-1, 1):
            S.beam('M_metal', P(t0, rf - .4, y + 2.5), P(t0 + q * dt / 2, 107.5, 33.6), .3, WH)
    for rr, yy, w, n in ((ri, yi - .5, .5, 96), (ri, yi - 1.0, .3, 96), (ro + .2, yo - .3, 1.1, 96)):
        th = np.linspace(0, 360, n + 1); q = np.linspace(0, 2 * np.pi, 6)
        G = np.stack([P(th, rr + w / 2 * math.cos(a), yy + w / 2 * math.sin(a)) for a in q])
        S.grid('M_metal', G, WH, lambda c: c - nrm(c * V(1, 0, 1)) * rr - UP * yy, True)
    # integrated light ring
    for k in range(96):
        t = (k + .5) * 3.75
        c = P(t, ri - .3, yi - 1.55)
        f = nrm(-rad_(t) * .75 - UP * .66); tt = tan_(t); uu = np.cross(f, tt); uu *= np.sign(uu[1])
        at = lambda x, y_, z: c + tt * x + uu * y_ + f * z
        S.quad('M_metal', at(-2.1, -.6, -.35), at(2.1, -.6, -.35), at(2.1, .6, -.35), at(-2.1, .6, -.35), '#2a3350', -f)
        S.quad('M_metal', at(-2.1, -.6, .0), at(2.1, -.6, .0), at(2.1, .6, .0), at(-2.1, .6, .0), '#2a3350', f)
        for sg in (-1, 1):
            S.quad('M_metal', at(-2.1, sg * .6, 0), at(2.1, sg * .6, 0), at(2.1, sg * .6, -.35), at(-2.1, sg * .6, -.35), '#cfd8ee', uu * sg)
        for x in (-1.36, 0, 1.36):
            S.quad('Lamps', at(x - .58, -.48, .04), at(x + .58, -.48, .04), at(x + .58, .48, .04), at(x - .58, .48, .04), '#ffffff', f)
    S.rigs += [P(t, ri, yi - 1.5) for t in (45, 135, 225, 315)]
    # crown spires + flags
    for k in range(24):
        t = k * 15 + 7.5
        a, b = P(t, ro - .5, yo - 3), P(t, ro + 5.5, yo + 15)
        S.beam('M_metal', a, b, 1.0, WH, 5, .4)
        S.lathe('M_accent', b - UP * .3, [(.0, -.2), (.75, .5), (.3, 1.3), (0, 3.4)], 6, GO)
        for rr, yy in ((ri + 1, yi + .4), (ri + 13, yi + 3.3)):
            S.beam('M_metal', b, P(t, rr, yy), .11, WH)
        t += 7.5
        flag(S, P(t, ro, yo), 6.5, 4.2, 2.1, [[MG], [GO], [CY], [BL]][k % 4], tan_(t), taper=.55, w=.16)
    for t in (0, 180):
        dugout(S, t, 73.0, 10.5, 8, BL, MG)
        sight_screen(S, t)
        for sx in (-6.3, 6.0):
            tvcam(S, Frame(t, 72.2).p(sx, .05), t, 1.0)
    # plaza and city blocks for aerial shots
    S.arc('M_ground', 0, 360, 48, [(rf - 3, .05), (150, .05), (230, .05)], [hx('#8f9cc0'), hx('#46538a')], UP)
    for k in range(70):
        t, r = rng.uniform(0, 360), rng.uniform(150, 222)
        a, b, h = rng.uniform(5, 10), rng.uniform(5, 10), rng.uniform(6, 26)
        S.box('M_glass', Frame(t, r), -a, a, 0, h, -b, b, [hx('#2d4a94'), hx('#5b6db0'), hx('#3a2f7a')][k % 3], 'y')
    return S


# ------------------------------------------------------------------ 2. COAST
def coast():
    S = Scene('coast', dict(BASE, M_concrete=dict(rough=.9), M_sail=dict(rough=.7, glow=(.12, .10, .09)), M_paint=dict(rough=.6), M_ground=dict(rough=1.),
                            M_foliage=dict(rough=.8, two=True), M_water=dict(rough=.12, metal=.0)))
    TQ, CO, YE, WH, NV, OR = '#10c4c0', '#ff5a4d', '#ffcb2e', '#fffdf6', '#17476e', '#ff9130'
    led_ring(S, '#f2f2ea')
    S.arc('M_ground', 0, 360, 72, [(70.6, .04), (73.4, .04), (76.5, .05)], [hx('#5cc043'), hx('#e9d9ae')], UP)

    def seatcol(th, i):
        w = (th * .9 + (i * 1.3 if i < 9 else (18 - i) * 1.3) + 400) % 26
        return CO if w < 5 else YE if w < 8 else WH if w < 10 else TQ
    R0, Y0, N, D, H = 76., 1.3, 23, .9, .43
    arcs = [(-30, 30), (50, 89), (101, 141), (219, 259), (271, 310)]
    vom = [(t, 1.5, 6, 12) for t in (-20, -10, 10, 20, 63, 76, 114.3, 127.7, 232.3, 245.7, 284, 297)]
    tier(S, R0, Y0, N, D, H, arcs, seatcol, '#f1e7d3', voms=vom, fine=((0, 12),), nose=YE, volcol=CO, dark='#24465a', rail=WH, sec=10.8)
    RB, YB = R0 + N * D, Y0 + N * H
    tent = [CO, WH, TQ, WH, YE, WH]
    for ai, (a0, a1) in enumerate(arcs):
        n = round((a1 - a0) / 2.5)
        e = np.linspace(a0, a1, n + 1)
        for k in range(n):
            S.arc('M_paint', e[k], e[k + 1], 1, [(R0 - .02, 0), (R0 - .02, Y0)], hx([TQ, WH][k % 2]))
        S.arc('M_paint', a0, a1, n, [(R0 - .08, Y0), (R0 - .08, Y0 + .14), (R0 + .1, Y0 + .14)], hx(WH), lambda c: TOFIELD(nrm(c)) + UP)
        balustrade(S, a0, a1, R0, Y0 + .1, WH, step=2.4)
        # rear wall, promenade kiosks, undercroft
        S.arc('M_concrete', a0, a1, n, [(RB, YB - .3), (RB, YB + 1.1), (RB + .25, YB + 1.1)], [hx(WH), hx(WH)], lambda c: TOFIELD(nrm(c)) + UP)
        S.arc('M_concrete', a0, a1, n, [(RB + .25, YB + 1.1), (RB + .25, 0)], hx('#f6e6cc'), OUTWARD)
        for k in range(n):
            S.arc('M_paint', e[k] + .5, e[k + 1] - .5, 1, [(RB + .3, 4.0), (RB + .3, .1)], hx('#2b6f86'), OUTWARD)
            S.arc('M_sail', e[k] + .4, e[k + 1] - .4, 1, [(RB + .3, 4.6), (RB + 2.2, 3.7)], hx(tent[k % 6]), UP)
        for t, sg in ((a0, -1), (a1, 1)):                  # stepped gable ends
            for i in range(N):
                p0, p1 = P(t, R0 + i * D, 0), P(t, R0 + (i + 1) * D, 0)
                yy = Y0 + i * H + .55
                S.quad('M_paint', p0, p1, p1 + UP * (yy + H), p0 + UP * yy, mix(TQ, '#0a8f9a', i / N), tan_(t) * sg)
                S.quad('M_paint', p0 + UP * (yy - .55), p1 + UP * (yy - .55), p1 + UP * (yy + H), p0 + UP * yy, WH, -tan_(t) * sg)
            S.beam('M_paint', P(t, R0, Y0 + .6), P(t, RB, YB + .6), .22, WH, 4)
        # canopies
        L = math.radians(a1 - a0) * 88
        m = max(2, round(L / 10.2)); e = np.linspace(a0, a1, m + 1)
        rf, rb = 82.5, 97.2
        if ai == 0:                                        # main stand: peaked marquee tents
            for k in range(m):
                g = 9
                x, z = np.meshgrid(np.linspace(-1, 1, g), np.linspace(-1, 1, g), indexing='ij')
                q = np.clip(np.maximum(abs(x), abs(z)) * .55 + np.hypot(x, z) * .45, 0, 1.2)
                yy = 12.6 + 5.2 * np.clip(1 - q, 0, 1) ** 1.9 + .5 * (abs(x * z)) + (z + 1) * .5
                th = (e[k] + e[k + 1]) / 2 + x * (e[k + 1] - e[k]) / 2
                rr = (rf + rb) / 2 + z * (rb - rf) / 2 * (1 - .07 * (1 - x ** 2) * (abs(z) > .99))
                c0 = hx([CO, YE, TQ][k % 3])
                S.grid('M_sail', P(th, rr, yy), np.where((q > .92)[..., None], hx(WH), c0), UP, True, both=[ '#ffb3a8', '#ffe9a3', '#a9f0ea'][k % 3])
                tm = (e[k] + e[k + 1]) / 2
                S.beam('M_metal', P(tm, 89.85, YB - 2.6), P(tm, 89.85, 18.8), .22, WH, 5)
                flag(S, P(tm, 89.85, 18.2), 3.4, 2.4, 1.1, [[YE], [TQ], [CO]][k % 3], tan_(tm), taper=.7, w=.1)
            for t in e:
                S.beam('M_metal', P(t, rf, Y0 + 6.6 * H), P(t, rf, 13.1), .2, WH, 5)
                S.beam('M_metal', P(t, rb, YB - .6), P(t, rb, 14.1), .2, WH, 5)
                S.beam('M_metal', P(t, rf, 13.1), P(t, rb, 14.1), .12, WH)
        else:                                              # side stands: twisted hypar sails
            for k in range(m):
                g = np.linspace(0, 1, 7)
                x, z = np.meshgrid(g, g, indexing='ij')
                hi, lo = 16.8, 12.2
                c = [[hi, lo + .9], [lo, hi - 1]] if k % 2 == 0 else [[lo, hi - 1], [hi, lo + .9]]
                yy = c[0][0] * (1 - x) * (1 - z) + c[1][0] * x * (1 - z) + c[0][1] * (1 - x) * z + c[1][1] * x * z
                cx, cz = .1 * 4 * z * (1 - z), .1 * 4 * x * (1 - x)
                th = e[k] + (e[k + 1] - e[k]) * (cx + x * (1 - 2 * cx)); rr = rf - 1 + (rb - rf + 1) * (cz + z * (1 - 2 * cz))
                S.grid('M_sail', P(th, rr, yy), hx([CO, WH, TQ, YE, WH, OR][(k + ai) % 6]), UP, True,
                       both=['#ff9488', '#fffaf0', '#7fe8e2', '#ffdf70', '#fffaf0', '#ffb868'][(k + ai) % 6])
            for i, t in enumerate(e):
                S.beam('M_metal', P(t, rf - 1, Y0 + 5.6 * H), P(t, rf - 1, 17.2 if i % 2 == 0 else 13.6), .24, WH, 5)
                S.beam('M_metal', P(t, rb, YB), P(t, rb, 13.6 if i % 2 == 0 else 16.4), .24, WH, 5)
                S.beam('M_metal', P(t, rb, 13.6 if i % 2 == 0 else 16.4), P(t, rb + 5, 0), .08, WH)
                if i % 2 == 0: flag(S, P(t, rf - 1, 17), 3, 2.2, 1.0, [[CO], [YE], [TQ]][i // 2 % 3], tan_(t), taper=.7, w=.1)

    # grass banks with picnic crowd
    banks = [(30, 50), (89, 101), (141, 163.5), (196.5, 219), (259, 271), (310, 330)]
    prof = lambda k: 5.4 * (k * k * (3 - 2 * k))
    for bi, (a0, a1) in enumerate(banks):
        n = round((a1 - a0) / 1.6); th = np.linspace(a0, a1, n + 1); K = [0, .12, .28, .45, .62, .8, .95, 1.1, 1.35]
        G, C = [], []
        for j, k in enumerate(K):
            kk = k if k <= 1 else 1 - (k - 1) * 1.8
            y = prof(max(kk, 0)) + .25 * noise1(th * 7, bi + j) * (0 < j < 8) + .06
            G.append(P(th, 75.5 + 19 * k, y))
            C.append(np.clip(np.outer(1 + .3 * noise1(th * 13 + j * 50, j), mix('#4fae3a', '#86d04e', (j % 2) * .8 + .1)), 0, 1))
        S.grid('M_ground', np.stack(G), np.stack(C), UP, True)
        S.arc('M_paint', a0, a1, n // 2, [(75.4, 0), (75.4, .7), (75.55, .7), (75.55, 0)], hx(WH), lambda c: UP + TOFIELD(nrm(c)))
        for i in range(17):
            k = .08 + i * .05; r = 75.5 + 19 * k
            m = int(math.radians(a1 - a0 - 1.5) * r / 1.02)
            tt = a0 + .75 + (np.arange(m) + .5 + rng.uniform(-.06, .06, m)) / m * (a1 - a0 - 1.5)
            S.seats.append(P(tt, r, prof(k) + .28))
        for i in range(int((a1 - a0) / 2.2)):              # parasols and rugs
            t, k = a0 + 1.5 + rng.uniform(0, a1 - a0 - 3), rng.uniform(.2, .95)
            p = P(t, 75.5 + 19 * k, prof(k)); c = [CO, TQ, YE, OR][i % 4]
            S.beam('M_metal', p, p + UP * 2.6, .08, WH)
            for w in range(8):
                S.lathe('M_sail', p + UP * 2.1, [(1.55, 0), (.85, .42), (0, .62)], 1, c if w % 2 else WH, th=0, half=(w * math.pi / 4, (w + 1) * math.pi / 4))
            fr = Frame(t, 75.5 + 19 * k, prof(k) + .2, 1.8)
            S.quad('M_sail', fr.p(-.9, -.12, -.8), fr.p(.9, -.12, -.8), fr.p(.9, .3, .8), fr.p(-.9, .3, .8), [YE, CO, WH][i % 3], UP)

    # +Z end: colonial pavilion
    fr = Frame(180, 89.5)
    pcol = lambda th, i: [CO, WH, TQ][(int(th * 1.2) + i // 3) % 3]
    tier(S, R0, Y0, 11, 1.05, .47, [(164.2, 195.8)], pcol, '#f1e7d3', voms=[(172.0, 2.0, 0, 5), (188, 1.4, 4, 9)], fine=((180, 16),), nose=YE, volcol=TQ, dark='#24465a', rail=WH, sec=9)
    for a, b in subtract((163, 197), [(172 - 1.4, 172 + 1.4)]):
        S.arc('M_paint', a, b, 8, [(R0 - .02, 0), (R0 - .02, Y0 + .1), (R0 + .2, Y0 + .1)], hx('#1b8f93'), lambda c: TOFIELD(nrm(c)) + UP)
        balustrade(S, a, b, R0, Y0 + .1, WH, step=2.4)
    for sx in (-1, 1):
        S.quad('M_paint', P(180 + sx * 15.8, 76, 0), P(180 + sx * 15.8, 88, 0), P(180 + sx * 15.8, 88, 7.4), P(180 + sx * 15.8, 76, 2.2), WH, tan_(180) * sx)
    W, y0 = 23., 6.6
    B = lambda *a, **k: S.box('M_paint', fr, *a, **k)
    B(-W, W, 0, y0, -.8, 13, '#e9dcc0', skip='yZ')
    B(-W, W, y0, y0 + 8.2, 3, 13, '#fff6e2', skip='y')                      # body
    B(-W, W, y0 + 3.9, y0 + 4.25, -.6, 3, WH)                               # balcony slab
    n = 14
    for x in np.linspace(-W + .3, W - .3, n + 1):
        for a, b in ((y0, y0 + 3.9), (y0 + 4.25, y0 + 8.1)):
            B(x - .13, x + .13, a, b, -.4, -.14, WH, skip='yYZ')
            for sg in (-1, 1):
                S.beam('M_paint', fr.p(x, b - .9, -.27), fr.p(x + sg * .85, b - .05, -.27), .13, WH)
    for yy in (y0, y0 + 4.25):
        for q in (.45, 1.0): S.beam('M_paint', fr.p(-W, yy + q, -.27), fr.p(W, yy + q, -.27), .1, WH, 4)
        for x in np.arange(-W + .6, W, .62): S.beam('M_paint', fr.p(x, yy, -.27), fr.p(x, yy + 1.0, -.27), .07, WH)
        for x in np.linspace(-W + 1.8, W - 1.8, 13):
            door = abs(x) < .5 or yy == y0 and abs(abs(x) - 9.7) < 1
            a = 0 if door else .9
            B(x - .95, x + .95, yy + a, yy + 3.0, 2.86, 3, WH, skip='Z')
            S.quad('M_paint', fr.p(x - .78, yy + a + .15, 2.83), fr.p(x + .78, yy + a + .15, 2.83), fr.p(x + .78, yy + 2.85, 2.83), fr.p(x - .78, yy + 2.85, 2.83), '#2a7d98', -fr.o)
            for sx in (-1, 1):
                S.quad('M_paint', fr.p(x + sx * 1.0, yy + a, 2.84), fr.p(x + sx * 1.4, yy + a, 2.84), fr.p(x + sx * 1.4, yy + 3, 2.84), fr.p(x + sx * 1.0, yy + 3, 2.84), TQ, -fr.o)
    S.quad('M_paint', fr.p(-W, y0 + 3.88, -.4), fr.p(W, y0 + 3.88, -.4), fr.p(W, y0 + 3.88, 3), fr.p(-W, y0 + 3.88, 3), '#d8f0ee', DOWN)

    def hip(x0, x1, z0, z1, ya, yb, col, ins=None):
        zm = (z0 + z1) / 2; i = ins if ins is not None else (z1 - z0) / 2
        a, b, c, d = fr.p(x0, ya, z0), fr.p(x1, ya, z0), fr.p(x1, ya, z1), fr.p(x0, ya, z1)
        e, f = fr.p(x0 + i, yb, zm), fr.p(x1 - i, yb, zm)
        nn = 7                                               # tile courses as tint bands
        for p, q, u, v in ((a, b, e, f), (d, c, e, f), (a, d, e, e), (b, c, f, f)):
            k = np.linspace(0, 1, nn + 1)[:, None]
            L, R = p * (1 - k) + u * k, q * (1 - k) + v * k
            cc = np.clip(np.stack([hx(col) * (1.1 if j % 2 else .85) for j in range(nn + 1)]), 0, 1)
            o = (p + q) / 2 - (fr.p((x0 + x1) / 2, ya, zm)); o = o * V(1, 0, 1) + UP
            S.grid('M_paint', np.stack([L, R], 1), np.stack([cc, cc], 1), o, False)
        S.box('M_paint', fr, x0, x1, ya - .3, ya, z0, z1, WH, 'Y')
    yr = y0 + 8.4
    hip(-W - 1, W + 1, -1.3, 14, yr, yr + 4.6, CO)
    # central gable with clock, end turrets
    for sx in (-1, 0, 1):
        x, w, gh = sx * 17.5, (3.6 if sx else 4.8), (3.2 if sx else 4.4)
        zf = -1.6
        a, b, c = fr.p(x - w, yr - .2, zf), fr.p(x + w, yr - .2, zf), fr.p(x, yr + gh, zf)
        S.quad('M_paint', a, b, c, c, '#fff6e2', -fr.o)
        for p in (a, b):
            q = p + fr.o * 9; d = c + fr.o * 9
            S.quad('M_paint', p - UP * .25, q - UP * .25, d + UP * .1, c + UP * .1, '#ff6a58', UP)
            S.beam('M_paint', p - UP * .1 - fr.o * .05, c - UP * .02 - fr.o * .05, .34, WH, 4)
        B(x - w, x + w, yr - .55, yr - .2, zf - .05, zf + 1, WH)
        if sx == 0:
            q = np.linspace(0, 2 * np.pi, 21)
            for R, col, z in ((1.45, NV, .06), (1.25, WH, .1)):
                ring = np.stack([fr.p(R * math.sin(k), yr + 1.55 + R * math.cos(k), zf - z) for k in q])
                S.grid('M_paint', np.stack([np.repeat(fr.p(0, yr + 1.55, zf - z)[None], 21, 0), ring]), col, -fr.o, False)
            for ang, l in ((.9, .75), (-.55, 1.05)):
                S.beam('M_paint', fr.p(0, yr + 1.55, zf - .15), fr.p(l * math.sin(ang), yr + 1.55 + l * math.cos(ang), zf - .15), .13, NV)
            for k in range(12):
                a_ = k * math.pi / 6
                S.beam('M_paint', fr.p(1.0 * math.sin(a_), yr + 1.55 + 1.0 * math.cos(a_), zf - .13), fr.p(1.17 * math.sin(a_), yr + 1.55 + 1.17 * math.cos(a_), zf - .13), .1, NV)
            B(-1.5, 1.5, yr + 4.2, yr + 6.2, 5, 8, WH)
            for k in (-.7, .7): S.quad('M_paint', fr.p(k - .4, yr + 4.6, 4.97), fr.p(k + .4, yr + 4.6, 4.97), fr.p(k + .4, yr + 5.9, 4.97), fr.p(k - .4, yr + 5.9, 4.97), '#2a7d98', -fr.o)
            S.lathe('M_paint', fr.p(0, yr + 6.2, 6.5), [(2.5, 0), (1.2, .9), (.5, 2.1), (0, 3.2)], 4, TQ, False, th=45)
            flag(S, fr.p(0, yr + 9.2, 6.5), 5, 3.4, 1.8, [TQ, YE], fr.t, w=.13)
        else:
            q = np.linspace(0, 2 * np.pi, 11)
            ring = np.stack([fr.p(x + .7 * math.sin(k), yr + 1.2 + .7 * math.cos(k), zf - .05) for k in q])
            S.grid('M_paint', np.stack([np.repeat(fr.p(x, yr + 1.2, zf - .05)[None], 11, 0), ring]), '#2a7d98', -fr.o, False)
            flag(S, fr.p(x, yr + gh, zf + 2), 3.6, 2.4, 1.2, [YE], fr.t, taper=.6, w=.1)
    for x in (-8.5, 8.5):
        B(x - .5, x + .5, yr + 2, yr + 5.6, 8, 9, '#ff7a5c'); B(x - .65, x + .65, yr + 5.6, yr + 5.9, 7.85, 9.15, WH)

    # screens, gantry, sight screens, dugouts, floodlights
    f0 = Frame(0, 101)
    screen(S, f0, 19, 9.2, 19.6, 0, NV, YE, .5)
    for x in (-8.5, -3, 3, 8.5):
        S.beam('M_metal', f0.p(x, 0, 2.6), f0.p(x, 19.5, .7), .45, WH, 4); S.beam('M_metal', f0.p(x, 6, 2.2), f0.p(x + (4 if x < 0 else -4), 19, .8), .2, WH)
    for t in (145, 215):
        f1 = Frame(t, 97)
        screen(S, f1, 15, 7.5, 8, 0, NV, CO, .45)
        for x in (-5, 5): S.beam('M_metal', f1.p(x, 0, .6), f1.p(x, 8, .6), .6, WH, 4)
    for t in (0, 180):
        sight_screen(S, t)
        dugout(S, t, 73.0, 10.8, 8, CO if t else TQ, YE)
        if t == 0: dugout(S, t, 73.0, -11.2, 8, CO, YE)
        for sx in (-6.2, 6.0): tvcam(S, Frame(t, 72.2).p(sx, .05), t)
    gantry(S, 0, 94.8, 12.2, 8, NV, cams=3)
    for i, t in enumerate((41, 139, 221, 319)):
        lattice_tower(S, t, 103, 43, col=WH, col2='#ffffff')

    # surroundings: lawn, beach, sea, hills, palms, villas
    S.arc('M_ground', 0, 360, 60, [(76, .06), (112, .1), (128, .12)], [hx('#79c24a'), hx('#8fcf56')], UP)
    th = np.linspace(0, 360, 91)
    shore = 150 + 14 * noise1(th, 3); shore[-1] = shore[0]
    G = np.stack([P(th, 128, .14), P(th, shore - 9, .5), P(th, shore, .18), P(th, shore + 10, .05)])
    S.grid('M_ground', G, np.stack([np.broadcast_to(hx(c), (91, 3)) for c in ('#f3dfae', '#ffeec2', '#e8d09a', '#c9b98a')]), UP, True)
    rs = [0, 3, 14, 40, 110, 240, 420]
    G = np.stack([P(th, (shore - 1) * (1 - min(k / 240, 1)) + 400 * min(k / 240, 1) + max(0, k - 240) * 1.0 if k else shore - 1, .3) for k in rs])
    S.grid('M_water', G, np.stack([np.broadcast_to(hx(c), (91, 3)) for c in ('#ffffff', '#a8f5ea', '#4fe0d8', '#19bfd0', '#0e93c8', '#0b6fb8', '#1a63a8')]), UP, True)
    hills(S, -62, 40, 225, 330, 62, '#6db84a', '#3f8f4e', 5, 60)
    hills(S, -48, 66, 330, 420, 105, '#5c9f7a', '#6fa9a0', 11, 60, 4)
    hills(S, 148, 236, 220, 330, 58, '#76bf4c', '#4b9a52', 21, 56)
    hills(S, 170, 262, 335, 430, 92, '#5c9f7a', '#79b0ab', 31, 50, 4)
    for k in range(70):                                     # hillside villas
        side = k % 2
        t = (rng.uniform(-45, 25) if side else rng.uniform(162, 222)); q = rng.uniform(.02, .3)
        f = Frame(t, 225 + 100 * q); a, b, h = rng.uniform(3, 6), 3.5, rng.uniform(4, 8)
        y = 60 * math.sin(q * math.pi / 2) ** 1.3 * .55
        S.box('M_paint', f, -a, a, y - 6, y + h, -b, b, [WH, '#ffe3c0', '#ffd0c0', '#d6f3f0'][k % 4], 'yZY')
        S.lathe('M_paint', f.p(0, y + h, 0), [(a * 1.5, 0), (0, 2.6)], 4, '#f07a4a', False, th=45 + t, sq=.8)
    for k in range(9):                                      # sailing boats
        t, r = rng.choice([rng.uniform(58, 140), rng.uniform(250, 305)]), rng.uniform(190, 330)
        f = Frame(t, r, .3, turn=rng.uniform(0, 180))
        S.lathe('M_paint', f.p(0, .2, 0), [(.6, 0), (1.6, 1.0), (1.4, 1.1), (0, 1.1)], 8, WH, th=t)
        for sg in (1, -1):
            S.quad('M_sail', f.p(.2, 1.6, 0), f.p(4.6, 1.6, .4), f.p(.2, 11, 0), f.p(.2, 11, 0), [CO, WH, YE][k % 3], f.o * sg)
            S.quad('M_sail', f.p(-.2, 1.6, 0), f.p(-3.2, 1.6, .3), f.p(-.2, 9, 0), f.p(-.2, 9, 0), WH, f.o * sg)
    spots = [(-13, 101, 19), (-10.2, 105, 22), (-7.6, 103, 25), (13.2, 101, 18), (10.3, 105, 23), (7.6, 103, 25.5), (-17, 102, 21), (17, 103, 20),
             (165, 100, 15), (195, 100, 16), (161, 101, 13), (199, 102, 14), (168, 106, 20), (192, 106, 21)]
    for t0, t1 in banks: spots += [(t, rng.uniform(97, 106), rng.uniform(8, 13)) for t in np.linspace(t0 + 2, t1 - 2, 4)]
    spots += [(t + rng.uniform(-3, 3), rng.uniform(104, 128), rng.uniform(9, 17)) for t in np.linspace(24, 336, 22)]
    for t, r, h in spots: palm(S, P(t, r, 0), h, rng.uniform(.6, 2.2), n=8, L=4.6)
    return S


# ------------------------------------------------------------------ 3. ROYAL
ONION = [(.86, 0), (1.04, .22), (1.1, .5), (1.0, .84), (.74, 1.16), (.42, 1.4), (.16, 1.58), (0, 1.74)]


def arch(S, fr, mat, x, y0, w, h, ow, ys, ya, col, z=0, dep=1.0, k=8, back=None, reveal=None, bmat=None, rim=None):
    """Wall bay with a pointed (four-centred) arch opening; springing at ys, apex at ya (heights above y0)."""
    u = np.linspace(-1, 1, k + 1); t = np.sign(u) * (1 - (1 - abs(u)) ** 1.5)
    ax = x + t * ow / 2; ay = y0 + ys + (ya - ys) * (1 - abs(t)) ** .52
    top = np.full(k + 1, y0 + h)
    o = -fr.o
    S.grid(mat, np.stack([fr.p(ax, ay, z), fr.p(ax, top, z)]), col, o, False)
    for sg in (-1, 1):
        S.quad(mat, fr.p(x + sg * w / 2, y0, z), fr.p(x + sg * ow / 2, y0, z), fr.p(x + sg * ow / 2, y0 + h, z), fr.p(x + sg * w / 2, y0 + h, z), col, o)
    px = np.concatenate([[ax[0]], ax, [ax[-1]]]); py = np.concatenate([[y0], ay, [y0]])
    cen = fr.p(x, y0 + ys * .8, z + dep / 2)
    S.grid(mat, np.stack([fr.p(px, py, z), fr.p(px, py, z + dep)]), reveal if reveal is not None else col, lambda c: cen - c, False)
    if back is not None:
        S.quad(bmat or mat, fr.p(x - ow / 2, y0, z + dep), fr.p(x + ow / 2, y0, z + dep), fr.p(x + ow / 2, y0 + ya, z + dep), fr.p(x - ow / 2, y0 + ya, z + dep), back, o)
    if rim is not None:
        cx, cy = x, y0 + ys * .6
        S.grid('M_trim', np.stack([fr.p(ax, ay, z - .05), fr.p(cx + (ax - cx) * 1.13, cy + (ay - cy) * 1.1 + .05, z - .05)]), rim, o, False)


def chhatri(S, p, s, dome='#fff4dc', body='#f0b98a', th=0, nc=6, rib=None):
    p = np.asarray(p, float); L = lambda m, pr, n, c, sm=True: S.lathe(m, p, [(r * s, y * s) for r, y in pr], n, c, sm, th=th)
    L('M_trim', [(1.25, 0), (1.25, .22), (0, .22)], 8, '#ffe9c4', False)
    for i in range(nc):
        a = i * 2 * math.pi / nc + math.radians(th); q = V(math.sin(a), 0, -math.cos(a)) * s
        S.beam('M_sandstone', p + q + UP * .2 * s, p + q + UP * 1.75 * s, .2 * s, body, 3)
    L('M_sandstone', [(1.0, 1.65), (1.62, 1.62), (1.66, 1.72), (1.05, 2.0), (1.05, 2.2)], 8, body, False)
    pr = [(r * .98 * s, (2.18 + y) * s) for r, y in ONION]
    S.lathe('M_trim', p, pr, 10, [hx(dome)] * 6 + [hx('#ffcf5a')] * 2)
    S.lathe('M_gold', p + UP * 3.85 * s, [(0, 0), (.14 * s, .14 * s), (.05 * s, .3 * s), (0, .95 * s)], 4, '#ffc93c')


def jharokha(S, fr, x, y, s=1.0, body='#d9774a', dome='#1f9c97'):
    """Projecting half-octagon balcony with little dome, in front of the wall plane z=0."""
    o = fr.p(x, y, 0); HF = (math.pi / 2, 3 * math.pi / 2)
    L = lambda m, pr, n, c, sm=False: S.lathe(m, o, [(r * s, k * s) for r, k in pr], n, c, sm, th=fr.th, half=HF)
    L('M_sandstone', [(.1, -1.2), (.5, -.9), (.7, -.5), (1.35, -.15), (1.35, 0)], 4, [hx(body, k) for k in (.8, .9, 1, 1.1, 1.1)])
    L('M_trim', [(1.35, 0), (1.35, .75), (1.2, .75), (1.2, 0)], 4, '#ffe9c4')
    for a in np.linspace(*HF, 5):
        q = a + math.radians(fr.th); d = V(math.sin(q), 0, -math.cos(q)) * 1.22 * s
        S.beam('M_trim', o + d + UP * .7 * s, o + d + UP * 2.3 * s, .14 * s, '#ffe9c4')
    L('M_sandstone', [(.5, 0), (.5, 2.4)], 4, '#5a2030')
    L('M_sandstone', [(1.1, 2.15), (1.75, 2.1), (1.78, 2.2), (1.15, 2.55), (1.1, 2.65)], 4, body)
    S.lathe('M_trim', o, [(r * 1.05 * s, (2.62 + k * .8) * s) for r, k in ONION], 6, [hx(dome)] * 7 + [hx('#ffcf5a')], True, th=fr.th, half=HF)
    S.lathe('M_gold', fr.p(x, y + 3.95 * s, -.05), [(0, 0), (.1 * s, .12 * s), (0, .7 * s)], 4, '#ffc93c')


def royal():
    S = Scene('royal', dict(BASE, M_sandstone=dict(rough=.85), M_trim=dict(rough=.55), M_gold=dict(rough=.3, metal=.6), M_fabric=dict(rough=.75),
                            M_ground=dict(rough=.95), M_foliage=dict(rough=.8, two=True)))
    SS, SD, CR, MR, SF, PK, GD, IN = '#f2a06c', '#dd7a4c', '#ffeccb', '#a3123f', '#ff9a1f', '#12a19c', '#ffc93c', '#6a2a44'
    led_ring(S, '#5a2030')
    S.arc('M_ground', 0, 360, 72, [(70.6, .04), (76, .04)], hx('#d98a5c'), UP)
    S.arc('M_ground', 0, 360, 72, [(74.2, .07), (74.7, .07)], hx(CR), UP)

    def seatcol(k):
        def f(th, i):
            c = (th + 400) % 15 / 15; z = abs(c - .5) * 2             # repeating pointed-arch motif in the seats
            e = 11 * (1 - z) ** .55
            if abs(i - e) < 1.1: return GD
            return (MR if k else '#c2164b') if i < e else (PK if k == 0 else SF)
        return f
    R0, Y0, N0, D, H0 = 76., 1.6, 12, 1.05, .5
    PV = 17.5                                                  # half angle of the palace pavilion
    tun = [(7.9, 2.0, 0, 5), (187.9, 2.0, 0, 5)]
    vom = [(t, 1.5, 5, 10) for t in np.arange(22.5, 360, 22.5) if abs(t - 180) > 5]
    ENDS = ((0, 13), (180, 13))
    kw = dict(conc='#edc9a0', cmat='M_sandstone', nose=GD, volcol=CR, dark=IN, rail='#ffdf9a')
    sec = 2 * math.pi * 82.3 / 48
    tier(S, R0, Y0, N0, D, H0, [(PV, 360 - PV)], seatcol(0), voms=tun[1:] + vom, fine=ENDS, sec=sec, **kw)
    tier(S, R0, Y0, 8, D, H0, [(-PV, PV)], lambda th, i: [GD, '#c2164b', '#c2164b', CR][(int((th + 40) * .8) + i // 2) % 4], voms=tun[:1], fine=ENDS, sec=sec, **kw)
    for p, q in subtract((0, 360), [(t - deg(2, 82.3), t + deg(2, 82.3)) for t, *_ in tun]):
        n = max(1, round((q - p) / 3)); e = np.linspace(p, q, n + 1)
        S.arc('M_sandstone', p, q, n, [(R0 - .02, 0), (R0 - .02, Y0)], hx(SD))
        for a, b in zip(e[:-1], e[1:]):
            m = (b - a) * .14
            S.arc('M_trim', a + m, b - m, 1, [(R0 - .06, .3), (R0 - .06, Y0 - .3)], hx(PK if int(a) % 2 else MR))
        S.arc('M_trim', p, q, n, [(R0 - .12, Y0 - .12), (R0 - .12, Y0 + .1), (R0 + .12, Y0 + .1)], hx(CR), lambda c: TOFIELD(nrm(c)) + UP)
        balustrade(S, p, q, R0, Y0 + .08, GD, step=2.2)
    for t, *_ in tun:                                          # ceremonial tunnel arch
        f = Frame(t, 75.2)
        arch(S, f, 'M_sandstone', 0, 0, 5.4, 4.3, 3.3, 1.9, 3.1, SS, 0, .9, 10, None, CR, rim=CR)
        S.box('M_trim', f, -2.9, 2.9, 4.3, 4.6, -.25, 1.1, CR)
        for sx in (-1, 1):
            S.quad('M_sandstone', f.p(sx * 2.7, 0, 0), f.p(sx * 2.7, 0, .9), f.p(sx * 2.7, 4.3, .9), f.p(sx * 2.7, 4.3, 0), SS, f.t * sx)
            chhatri(S, f.p(sx * 2.2, 4.6, .4), .5, dome=GD)
        S.quad('M_sandstone', f.p(-2.7, 1.5, .9), f.p(2.7, 1.5, .9), f.p(2.7, 4.3, .9), f.p(-2.7, 4.3, .9), SD, f.o)

    # arcaded gallery under the upper tier
    r, y = R0 + N0 * D, Y0 + N0 * H0
    a0, a1 = PV + .4, 360 - PV - .4
    nb = 126; e = np.linspace(a0, a1, nb + 1)
    S.arc('M_sandstone', a0, a1, 72, [(r, y), (r + 2.2, y)], hx('#d9a878'), UP)
    for k in range(nb):
        t = (e[k] + e[k + 1]) / 2; f = Frame(t, r + 2.2, y); w = 2 * (r + 2.2) * math.tan(math.radians((e[k + 1] - e[k]) / 2)) + .02
        arch(S, f, 'M_sandstone', 0, 0, w, 4.3, w * .72, 1.9, 3.4, SS, 0, 1.0, 6, IN, '#f7b27c', rim=CR)
        S.arc('Lamps', t - .35, t + .35, 1, [(r + 1.2, y + 4.28), (r + 1.5, y + 4.28)], hx('#ffffff'), DOWN)
    R1, Y1, N1, H1 = r - 1.0, y + 5.4, 12, .7
    S.arc('M_sandstone', a0, a1, 72, [(R1, Y1 - 1.1), (r + 2.3, Y1 - 1.1)], hx('#f0c090'), DOWN)
    S.arc('M_fabric', a0, a1, 96, [(R1 - .06, Y1 - 1.05), (R1 - .06, Y1 - .05)], hx(MR))
    for t in np.arange(math.ceil(a0 / 1.5) * 1.5, a1, 1.5):     # scalloped swags on the balcony front
        S.grid('M_fabric', np.stack([P(np.linspace(t, t + 1.5, 6), R1 - .14, Y1 - .1), P(np.linspace(t, t + 1.5, 6), R1 - .14, Y1 - .2 - .62 * np.sin(np.linspace(0, np.pi, 6)) ** .7)]),
               GD if round(t / 1.5) % 2 else SF, TOFIELD, True)
    S.arc('M_trim', a0, a1, 96, [(R1 - .25, Y1 - .12), (R1 - .25, Y1 + .12), (R1 + .1, Y1 + .12)], hx(CR), lambda c: TOFIELD(nrm(c)) + UP)
    S.arc('M_trim', a0, a1, 96, [(R1 - .2, Y1 - 1.25), (R1 - .2, Y1 - 1.05)], hx(CR))
    SC = 9.5
    uv = [(t, 1.5, 2, 6) for t in np.arange(22.5, 360, 22.5) if abs(t - 180) > 5]
    tier(S, R1, Y1, N1, D, H1, [(a0, 180 - SC), (180 + SC, a1)], seatcol(1), voms=[v for v in uv if a0 + 3 < v[0] < a1 - 3], sec=11.6, **kw)
    balustrade(S, a0, a1, R1, Y1 + .1, GD, step=3.4)
    # rear arcade, crenellations, chhatris
    r, y = R1 + N1 * D, Y1 + N1 * H1
    for (b0, b1, m) in ((a0, 180 - SC, 58), (180 + SC, a1, 58)):
        e = np.linspace(b0, b1, m + 1)
        for k in range(m):
            t = (e[k] + e[k + 1]) / 2; f = Frame(t, r, y); w = 2 * r * math.tan(math.radians((e[k + 1] - e[k]) / 2)) + .02
            arch(S, f, 'M_sandstone', 0, 0, w, 5.0, w * .66, 2.2, 4.0, [SS, '#e89a66'][k % 2], 0, 1.3, 6, '#ffb45e' if k % 3 == 0 else '#7a2c34', '#ffc48c')
            for q in (-.25, .25):
                S.box('M_trim', f, q * w - .5, q * w + .5, 5.35, 6.1, -.1, .25, CR, 'y')
            if k % 5 == 2: chhatri(S, f.p(0, 5.35, 1.4), 1.25, dome=[CR, PK][(k // 5) % 2], body=SS, th=t)
            elif k % 5 == 0 and k: flag(S, f.p(0, 5.3, .8), 6, 3.2, 1.6, [[SF], [MR], [PK], [GD]][(k // 5) % 4], f.t, taper=.75, ball=GD, w=.14)
        S.arc('M_trim', b0, b1, 48, [(r - .35, y + 5.0), (r - .35, y + 5.35), (r + 2.6, y + 5.35)], hx(CR), lambda c: TOFIELD(nrm(c)) + UP)
        S.arc('M_sandstone', b0, b1, 48, [(r - .35, y + 5.0), (r + .1, y + 5.0)], hx(SD), DOWN)
    rf = r + 2.6
    S.arc('M_sandstone', a0, a1, 72, [(rf, y + 5.35), (rf, y - 4), (rf, 0)], [hx(SS), hx(SD)], OUTWARD)
    for t in np.arange(a0 + 2, a1, 4):
        f = Frame(t + 180, -rf - .03)
        arch(S, f, 'M_sandstone', 0, 1, 5.4, 9, 3.4, 4, 6.8, SS, -.4, .35, 6, IN, CR)

    # screen in a palace gate frame at +Z
    f = Frame(180, R1 + 2.4); W = R1 * math.sin(math.radians(SC)) + .6
    S.quad('M_sandstone', f.p(-W, Y1 - .5, .9), f.p(W, Y1 - .5, .9), f.p(W, y + 6, .9), f.p(-W, y + 6, .9), SD, -f.o)
    S.box('M_sandstone', f, -W, W, Y1 - .5, Y1 + .1, -2.2, .9, SD, 'yZz')
    S.box('M_sandstone', f, -W, W, y + 6, y + 6.6, .3, 4, CR)
    S.quad('M_sandstone', f.p(-W, 5, 4), f.p(W, 5, 4), f.p(W, y + 6, 4), f.p(-W, y + 6, 4), SS, f.o)
    for sx in (-1, 1): S.quad('M_sandstone', f.p(sx * W, Y1, .9), f.p(sx * W, Y1, 4 + 6), f.p(sx * W, y + 6, 4), f.p(sx * W, y + 6, .9), SS, f.t * sx)
    screen(S, f, 22, 10, Y1 + 2.0, -.6, IN, GD, .5)
    for sx in (-1, 1):
        x = sx * (W - 1.5)
        S.box('M_sandstone', f, x - 1.5, x + 1.5, Y1, y + 6.6, -1.2, 1, SS, 'yZ')
        for q in (0, 1): S.box('M_trim', f, x - 1.7, x + 1.7, Y1 + 5 + q * 5.2, Y1 + 5.35 + q * 5.2, -1.4, 1, CR, 'Z')
        jharokha(S, Frame(180, R1 + 1.2), x, Y1 + 6.8, .95, SS, PK)
        chhatri(S, f.p(x, y + 6.6, 1), 1.5, CR, SS)
    for x in np.linspace(-7.5, 7.5, 5):
        chhatri(S, f.p(x, y + 6.6, 1.6), 1.0 if x else 1.6, PK if x else GD, SS)

    # ---- palace pavilion at -Z
    f = Frame(0, 85.6); W = 25.; yb = Y0 + 8 * H0
    A = lambda *a, **k: arch(S, f, 'M_sandstone', *a, **k)
    T = lambda x0, x1, y0, y1, z0, z1, c=CR, skip='': S.box('M_trim', f, x0, x1, y0, y1, z0, z1, c, skip)
    S.box('M_sandstone', f, -W, W, 0, yb, -1.2, 12, '#edc9a0', 'yZ')
    # storeys: (y, height, z, bays)
    y1, y2, y3 = yb + 5.4, yb + 10.4, yb + 12.2
    GW = 6.2
    for sx in (-1, 1):
        nb_ = 5; w = (W - GW) / nb_
        for i in range(nb_):
            x = sx * (GW + (i + .5) * w)
            A(x, yb, w + .01, 5.1, w * .74, 2.5, 4.3, SS, z=1.5, dep=1.6, k=10, back='#ffb45e' if i % 2 else IN, reveal='#ffc48c', rim=CR)
            A(x, y1, w + .01, 5.0, w * .56, 2.1, 3.7, '#e89a66', z=2.6, dep=1.0, k=10, back=IN if i % 2 else '#ffb45e', reveal='#ffc48c', rim=CR)
            T(x - w / 2 - .16, x - w / 2 + .16, yb, y1 - .3, 1.3, 1.5, CR, 'Zy')
            # balcony balusters
            for q in np.linspace(-.42, .42, 6): S.beam('M_trim', f.p(x + q * w, y1 + .15, .95), f.p(x + q * w, y1 + 1.0, .95), .14, CR, 4)
            for q in (-.3, 0, .3):                                # merlons
                xm = x + q * w
                S.quad('M_trim', f.p(xm - .42, y3, 2.3), f.p(xm + .42, y3, 2.3), f.p(xm + .42, y3 + .7, 2.3), f.p(xm, y3 + 1.25, 2.3), CR, -f.o)
                S.quad('M_trim', f.p(xm - .42, y3, 2.3), f.p(xm - .42, y3 + .7, 2.3), f.p(xm, y3 + 1.25, 2.3), f.p(xm, y3 + 1.25, 2.3), CR, -f.o)
            if i in (1, 3): jharokha(S, Frame(0, 85.6 + 2.6), x, y1 + 1.3, 1.15, SD, PK)
        xa, xb = sorted((sx * GW, sx * W))
        T(xa, xb, y1 - .35, y1 + .15, .7, 3, CR)                   # balcony slab
        T(xa, xb, y1 + 1.0, y1 + 1.18, .82, 1.08, CR)
        T(xa, xb, y2 - .1, y2 + .2, 1.5, 3, CR)                    # chajja
        G = np.stack([f.p(np.linspace(xa, xb, 6), y2 - .05, 2.6), f.p(np.linspace(xa, xb, 6), y2 - .75, 1.3)])
        S.grid('M_sandstone', G, SD, UP - f.o * .2, False, both='#ffc48c')
        S.box('M_sandstone', f, xa, xb, y2 + .2, y3, 2.4, 12, SS, 'yZ')
        for x in np.linspace(xa + 1.4, xb - 1.4, 9): T(x - .55, x + .55, y2 + .55, y3 - .4, 2.33, 2.4, PK, 'Z')
        for i, x in enumerate(np.linspace(GW + 3.2, W - 4.6, 3)):
            chhatri(S, f.p(sx * x, y3, 5.2), 1.45 if i != 1 else 1.9, CR if i != 1 else PK, SS)
        # corner octagonal tower
        o = f.p(sx * (W + .3), 0, 1.6)
        oct_ = lambda m, pr, c, sm=False: S.lathe(m, o, pr, 8, c, sm, th=22.5)
        oct_('M_sandstone', [(2.9, 0), (2.7, y3 + 1.2)], SS)
        for yy in (yb + .3, y1 - .2, y2, y3 + 1.2): oct_('M_trim', [(2.75, yy - .02), (3.15, yy), (3.15, yy + .35), (2.6, yy + .36)], CR)
        for lv, yy in ((0, yb + 1.0), (1, y1 + .9)):
            for a in (-45, 0, 45):
                g = Frame(a, 0); g.c = o + UP * yy; r_ = 2.52
                arch(S, g, 'M_trim', 0, 0, 1.7, 3.5, 1.1, 1.8, 2.8, CR, -r_ - .16, .12, 6, IN, CR)
        chhatri(S, o + UP * (y3 + 1.5), 2.35, CR, SS, nc=8)
    # central gateway
    yg = y3 + 3.2
    A(0, yb, 2 * GW + .8, yg - yb, 6.6, 5.2, 9.6, SS, z=-.3, dep=2.6, k=16, reveal='#ffd2a0', rim=CR)
    A(0, yb, 6.8, 9.7, 3.0, 2.6, 4.4, '#e89a66', z=2.3, dep=1.0, k=10, back='#ffb45e', reveal=CR, rim=CR)
    for sx in (-1, 1):
        x = sx * (GW + .4)
        S.quad('M_sandstone', f.p(x, yb, -.3), f.p(x, yb, 6), f.p(x, yg, 6), f.p(x, yg, -.3), SD, f.t * sx)
        for lv in range(3):                                        # niche panels up the gate piers
            arch(S, Frame(0, 85.6), 'M_trim', sx * 4.95, yb + .9 + lv * 3.9, 1.9, 3.3, 1.2, 1.7, 2.7, [CR, '#ffdf9a', CR][lv], -.42, .1, 6, [PK, MR, PK][lv], CR)
        S.beam('M_trim', f.p(x, yb, -.35), f.p(x, yg + 1.6, -.35), .7, CR, 6)
        chhatri(S, f.p(x, yg + 1.0, .4), .95, GD, SS)
    jharokha(S, Frame(0, 85.6 + 2.3), 0, yb + 5.9, 1.05, SD, GD)
    T(-GW - .8, GW + .8, yg - 1.7, yg - 1.4, -.45, 0, GD, 'Z'); T(-GW - .9, GW + .9, yg, yg + .45, -.7, 7, CR)
    for x in np.linspace(-5, 5, 9): T(x - .4, x + .4, yg - 1.2, yg - .3, -.4, -.3, [PK, MR][int(round(x / 1.25)) % 2], 'Z')
    for x in np.linspace(-4.6, 4.6, 7): chhatri(S, f.p(x, yg + .45, .1), .5, CR, SS, nc=4)
    c = f.p(0, yg + .45, 7)
    S.lathe('M_sandstone', c, [(5.6, -4), (5.6, 1.2)], 12, SS, False)
    S.lathe('M_trim', c, [(5.9, 1.2), (5.9, 1.6), (4.9, 1.6)], 12, CR, False)
    S.lathe('M_sandstone', c, [(4.9, 1.6), (4.9, 3.9)], 16, '#ffc48c', False)
    for i in range(16):
        a = i * 22.5 + 11.25; g = Frame(a, 0); g.c = c + UP * 1.75; arch(S, g, 'M_trim', 0, 0, 1.7, 2.0, 1.0, 1.0, 1.7, CR, -4.98, .1, 4, PK, CR) if abs((a + 180) % 360 - 180) < 100 else None
    S.lathe('M_trim', c, [(5.0, 3.9), (5.7, 4.0), (5.7, 4.3), (4.6, 4.5)], 24, GD)
    n = 32; prof = np.array(ONION) * V(5.1, 6.4)
    q = np.linspace(0, 2 * np.pi, n + 1); rib = 1 + .035 * np.abs(np.cos(q * 8))
    G = np.stack([c + np.stack([np.sin(q) * r_ * rib, np.full(n + 1, 4.45 + yy), -np.cos(q) * r_ * rib], -1) for r_, yy in prof])
    cc = np.stack([np.stack([hx('#fff6e6') if j < 6 else hx(GD) for _ in q]) * (.93 + .07 * (rib[:, None] - 1) / .035) for j in range(len(prof))])
    cen = c + UP * 8; S.grid('M_trim', G, cc, lambda k: k - cen, True, wrap=True)
    S.lathe('M_gold', c + UP * 15.2, [(0, 0), (.55, .5), (.2, 1.0), (.42, 1.5), (.12, 2.0), (0, 4.0)], 8, GD)
    for sx in (-1, 1):
        flag(S, f.p(sx * (GW + 1.7), y3, 8), 13, 5, 2.6, [PK, GD], f.t, ball=GD, w=.18)
        flag(S, f.p(sx * 19, y3, 8), 9, 4, 1.9, [MR], f.t, taper=.75, ball=GD, w=.15)
    # hanging banners either side of the gate
    for sx in (-1, 1):
        for i in (0, 2, 4):
            x = sx * (GW + (i + .5) * (W - GW) / 5)
            S.quad('M_fabric', f.p(x - .55, y1 - .4, .62), f.p(x + .55, y1 - .4, .62), f.p(x + .55, y1 + 1.0, .62), f.p(x - .55, y1 + 1.0, .62), [MR, PK, MR][i // 2], -f.o)
            S.quad('M_fabric', f.p(x - .55, y1 - .4, .62), f.p(x + .55, y1 - .4, .62), f.p(x, y1 - 1.1, .62), f.p(x, y1 - 1.1, .62), GD, -f.o)
    # flanking screens
    for t in (-27, 27):
        fs = Frame(t, rf - 1)
        screen(S, fs, 15, 7.5, y + 7.5, 0, IN, GD, .45)
        for x in (-5, 5): S.beam('M_metal', fs.p(x, y + 5, .7), fs.p(x, y + 7.2, .7), .7, SS, 4)
    # field furniture
    for t in (0, 180):
        sight_screen(S, t)
        dugout(S, t, 73., -10.8, 8, MR, SF, '#ffe3b0')
        for sx in (-6.2, 6.0): tvcam(S, Frame(t, 72.2).p(sx, .05), t)
    gantry(S, 180, R1 - 1.7, Y1 + .1, 8, MR, GD, dz=2.2)
    for t in (39, 141, 219, 321):
        lattice_tower(S, t, 107, 47, 5, 2, 9, '#fff1d6', '#ffd9a0', (12, 8, 6, 5), 25)
    # surroundings
    S.arc('M_ground', 0, 360, 48, [(88, .05), (135, .05), (230, .05)], [hx('#e8b482'), hx('#a9b85a')], UP)
    hills(S, 0, 180, 190, 260, 30, '#b7b45a', '#c98a58', 41, 44, 4); hills(S, 180, 360, 190, 260, 34, '#b7b45a', '#c98a58', 43, 44, 4)
    for k in range(26):
        t = rng.uniform(0, 360); tree(S, P(t, rng.uniform(118, 170), 0), rng.uniform(7, 12), '#4f9a3c')
    for t in list(np.linspace(24, 336, 14)): palm(S, P(t, 112, 0), 12, 1, n=8)
    for x in (-35, 35, -38, 38): palm(S, f.p(x, 0, 6 + abs(x) % 3 * 2), 17 + abs(x) % 4, 1.2, n=9, L=5)
    return S


if __name__ == '__main__':
    a = sys.argv[1:]
    todo = [x for x in a if not x.startswith('-')] or ['crown', 'coast', 'royal']
    os.makedirs(OUT, exist_ok=True)
    for name in todo:
        rng = np.random.default_rng(16)
        sc = globals()[name]()
        if '--no-ao' not in a: sc.bake_ao(skip=('M_sail',))      # thin cloth stays bright underneath
        sc.export()
