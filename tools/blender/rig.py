"""Pose solver: keyed channels -> two-bone IK -> joint rotations. Space: X left, Y up, Z forward.
Every bone's bind rotation is identity, so a bone's world rotation is simply its delta from bind."""
import numpy as np, pickle, os, hashlib
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.spatial.transform import Rotation as Ro
WORK = os.environ.get('WORK', '/home/claude/work'); _D = pickle.load(open(WORK + '/parts.pkl', 'rb')); BN = _D['bones']; J = {k: np.array(v['head']) for k, v in BN.items()}
ORDER = []
def _o(n):
    if n and n in BN and n not in ORDER: _o(BN[n]['parent']); ORDER.append(n)
for n in BN: _o(n)
PAR = {n: BN[n]['parent'] if BN[n]['parent'] in BN else None for n in ORDER}; FPS = 30
nrm = lambda v: v / (np.linalg.norm(v) + 1e-12)
def frame(a, b): a = nrm(a); c = nrm(np.cross(a, b)); return np.stack([a, np.cross(c, a), c], 1)
def R(y=0, p=0, r=0): return Ro.from_euler('YXZ', [y, p, r], degrees=True).as_matrix()
def Rx(a): return Ro.from_euler('X', a, degrees=True).as_matrix()
def Ry(a): return Ro.from_euler('Y', a, degrees=True).as_matrix()
def Rz(a): return Ro.from_euler('Z', a, degrees=True).as_matrix()
def Rax(ax, a): return Ro.from_rotvec(nrm(ax) * np.radians(a)).as_matrix()
DEF = dict(P=[0, 0, 0], PR=[0, 0, 0], S=[0, 0, 0], H=[0, 0], LF=[.13, .13, 6, 0, 0], RF=[-.13, .13, -6, 0, 0], LA=[4, 9, 14, 0], RA=[4, 9, 14, 0], C=[35, 35],
    G=[0, .8, .3], B=[0], E1=[1, 0, 0], E2=[0, -1, 0], LH=[.2, 1, .3], RH=[-.2, 1, .3], LD=[0, 0, 1], RD=[0, 0, 1], LN=[0, 1, 0], RN=[0, 1, 0], EL=[.5, -1, -.3], ER=[-.5, -1, -.3], KN=[0, 0],
    IX=[0, 0],   # 1 = that hand points with its first finger
    LO=[0], RO=[0])   # LO / RO: 1 = that hand has come off the bat and goes to LH / RH instead
L1 = {s: np.linalg.norm(J['lowerarm_' + s] - J['upperarm_' + s]) for s in 'lr'}; L2 = {s: np.linalg.norm(J['hand_' + s] - J['lowerarm_' + s]) for s in 'lr'}
T1 = {s: np.linalg.norm(J['calf_' + s] - J['thigh_' + s]) for s in 'lr'}; T2 = {s: np.linalg.norm(J['foot_' + s] - J['calf_' + s]) for s in 'lr'}
def ik(a, t, l1, l2, pole):
    d = t - a; L = np.linalg.norm(d); Lc = np.clip(L, abs(l1 - l2) + .01, (l1 + l2) * .9985); u = d / (L + 1e-9); x = (l1 ** 2 - l2 ** 2 + Lc ** 2) / (2 * Lc); h = np.sqrt(max(l1 ** 2 - x ** 2, 0)); p = pole - u * (pole @ u)
    return a + u * x + nrm(p) * h, a + u * Lc, max(0, L - Lc)
CL_, SL_ = np.cos(np.radians(42)), np.sin(np.radians(42)); CT, ST = np.cos(np.radians(30)), np.sin(np.radians(30)); FI = np.linspace(-2.1, 2.1, 22)   # the handle lies diagonally across the fingers
def handrest(s):
    w, k = J['hand_' + s], J['middle_01_' + s]; i = nrm(J['index_01_' + s] - J['pinky_01_' + s]); h = nrm(k - w); i = nrm(i - h * (i @ h)); p = np.cross(h, i) * (1 if s == 'l' else -1); c = J['middle_03_' + s] - k
    return h, i, (p if p @ c > 0 else -p)
HR = {s: handrest(s) for s in 'lr'}
def slerp(a, b, w): return a @ Ro.from_rotvec(Ro.from_matrix(a.T @ b).as_rotvec() * w).as_matrix()
def freehand(s, at, d, n):
    h0, i0, p0 = HR[s]; h = nrm(np.array(d, float)); pn = np.array(n, float); pn = nrm(pn - h * (pn @ h)); return np.array(at, float), np.stack([h, pn, np.cross(h, pn)], 1) @ np.stack([h0, p0, np.cross(h0, p0)], 1).T
def solve(c, arms, carry=False):
    """c: channel values. arms: 'bat' | 'fk' | 'ik'. Returns joint world rotations, root position, bat matrix, errors."""
    D = {}; P = J['pelvis'] + np.array(c['P']); Rp = R(*c['PR']); feet = {}
    for s, k in (('l', 'LF'), ('r', 'RF')):
        x, z, yaw, lift, heel = c[k]; q = R(yaw, heel); off = J['foot_' + s] - J['ball_' + s]; feet[s] = (np.array([x, J['ball_' + s][1] + lift, z]) + q @ off, q, yaw)
    for _ in range(8):   # sink the hips until both planted feet are reachable
        worst = 0
        for s in 'lr':
            hip = P + Rp @ (J['thigh_' + s] - J['pelvis']); d = feet[s][0] - hip; m = (T1[s] + T2[s]) * .997
            if np.linalg.norm(d) > m: hz = np.hypot(d[0], d[2]); worst = max(worst, hip[1] - (feet[s][0][1] + np.sqrt(max(m * m - hz * hz, 0))))
        if worst < 1e-4: break
        P = P - [0, worst, 0]
    D['pelvis'] = Rp; pos = {'pelvis': P}
    y, p, r = c['S']; q = Rp
    for i, n in enumerate(('spine_01', 'spine_02', 'spine_03')): q = q @ R(y / 3, p / 3, r / 3); D[n] = q
    def place(n): par = PAR[n]; pos[n] = pos[par] + D[par] @ (J[n] - J[par]); return pos[n]
    for n in ('spine_01', 'spine_02', 'spine_03', 'neck_01'): place(n)
    H = R(c['H'][0], c['H'][1]); ch = D['spine_03']; hh = Ro.from_matrix([ch, H]); from scipy.spatial.transform import Slerp
    D['neck_01'] = Slerp([0, 1], hh)([.5]).as_matrix()[0]; D['head'] = H; place('head')
    for s, kk in (('l', 0), ('r', 1)):
        hip = place('thigh_' + s); t, fq, yaw = feet[s]; sg = 1 if s == 'l' else -1; pole = Ry(yaw * .8 + c['PR'][0] * .2 + c['KN'][kk] * sg) @ np.array([.10 * sg, .05, 1.]); knee, ank, e = ik(hip, t, T1[s], T2[s], pole)
        rp = np.array([0, 0, 1.]); hinge = np.cross(ank - hip, pole)   # one axis for both bones, or a kneeling shin turns inside out
        D['thigh_' + s] = frame(knee - hip, np.cross(hinge, knee - hip)) @ frame(J['calf_' + s] - J['thigh_' + s], rp).T; D['calf_' + s] = frame(ank - knee, np.cross(hinge, ank - knee)) @ frame(J['foot_' + s] - J['calf_' + s], rp).T
        D['foot_' + s] = fq; D['ball_' + s] = Ry(yaw) if c['LF' if s == 'l' else 'RF'][3] < .03 else fq; place('calf_' + s); place('foot_' + s); place('ball_' + s)
    err = 0; bat = None; tgt = {}; el = {'l': np.array(c['EL'], float), 'r': np.array(c['ER'], float)}
    if arms == 'bat':
        e2 = nrm(np.array(c['E2'], float)); e1 = np.array(c['E1'], float); e1 = nrm(e1 - e2 * (e1 @ e2)); a = np.radians(c['B'][0]); bd = np.cos(a) * e2 + np.sin(a) * e1; bf = np.cos(a) * e1 - np.sin(a) * e2; G = np.array(c['G'], float)
        sh0 = {s: pos['spine_03'] + ch @ (J['upperarm_' + s] - J['spine_03']) for s in 'lr'}
        off = {'l': float(np.clip(c['LO'][0], 0, 1)), 'r': float(np.clip(c['RO'][0], 0, 1))}
        def hands(G):
            o = {}
            for s, k, pn in (('l', -.050, -bf), ('r', .050, bf)):
                h0, i0, p0 = HR[s]; g0 = i0 * CT + h0 * ST; g0 = i0 * CL_ + h0 * SL_ if s == 'l' else g0; m = np.stack([g0, p0, np.cross(g0, p0)], 1); of = np.cross(bd, bf); q0 = nrm(bf * .32 - of * .95) if s == 'l' else nrm(pn * .86 - of * .5); w0 = np.cross(bd, q0); sh = pos['spine_03'] + ch @ (J['upperarm_' + s] - J['spine_03']); pole = ch @ np.array(c['EL' if s == 'l' else 'ER'], float); res = []
                for f in FI:   # turn the hand round the handle until the wrist sits straight behind it
                    q = np.cos(f) * q0 + np.sin(f) * w0; D_ = np.stack([bd, q, np.cross(bd, q)], 1) @ m.T; w = G + bd * k - D_ @ h0 * .084 - q * .031; e, w2, _ = ik(sh, w, L1[s], L2[s], pole); v = D_.T @ nrm(w2 - e); bend = np.arctan2(abs(v @ p0), v @ h0); dev = np.arctan2(abs(v @ i0), v @ h0); res.append(bend ** 2 + .8 * dev ** 2 + (1.1 if s == 'l' else .10) * f * f + 90 * max(0, np.linalg.norm(w - sh) - (L1[s] + L2[s]) * .965))
                res = np.array(res); u = np.exp(-(res - res.min()) / .06); f = float((u * FI).sum() / u.sum()); q = np.cos(f) * q0 + np.sin(f) * w0; D_ = np.stack([bd, q, np.cross(bd, q)], 1) @ m.T; o[s] = (G + bd * k - D_ @ h0 * .084 - q * .031, D_)
            return o
        for _ in range(12):
            o = hands(G); mv = np.zeros(3)
            for s in 'lr':
                if off[s] > .5: continue
                d = o[s][0] - sh0[s]; L = np.linalg.norm(d); m = (L1[s] + L2[s]) * .985 + .02
                if L > m: mv -= d / L * (L - m) * .6
            G = G + mv
            if np.linalg.norm(mv) < 1e-4: break
        err = np.linalg.norm(G - np.array(c['G'])); tgt = hands(G); bat = (G, bd, bf)
        if off['l'] < .5:   # the front elbow lifts or drops so that the forearm runs into the back of the top glove
            w, D_ = tgt['l']; sh = sh0['l']; ax_ = nrm(w - sh); pole = ch @ el['l']; PS = np.linspace(-1.6, 1.6, 17); res = []
            for a_ in PS: e, w2, _ = ik(sh, w, L1['l'], L2['l'], Rax(ax_, np.degrees(a_)) @ pole); res.append(np.arccos(np.clip(nrm(w2 - e) @ (D_ @ HR['l'][0]), -1, 1)) ** 2 + .20 * a_ * a_ + 45 * max(0, .235 - (ch.T @ (e - pos['spine_03']))[0]) * float(np.clip((.30 - (ch.T @ (e - pos['spine_03']))[2]) / .12, 0, 1)))
            res = np.array(res); u = np.exp(-(res - res.min()) / .06); el['l'] = ch.T @ (Rax(ax_, np.degrees(float((u * PS).sum() / u.sum()))) @ pole)
        for s, a, b, n in (('l', 'LH', 'LD', 'LN'), ('r', 'RH', 'RD', 'RN')):
            if off[s] > 0: w = off[s]; t2 = freehand(s, c[a], c[b], c[n]); tgt[s] = (tgt[s][0] * (1 - w) + t2[0] * w, slerp(tgt[s][1], t2[1], w))
    elif arms == 'ik':
        for s, a, b, n in (('l', 'LH', 'LD', 'LN'), ('r', 'RH', 'RD', 'RN')): tgt[s] = freehand(s, c[a], c[b], c[n])
    for s in 'lr':
        sg = 1 if s == 'l' else -1; cl = 'clavicle_' + s; place(cl); ua, la, ha = 'upperarm_' + s, 'lowerarm_' + s, 'hand_' + s; D[cl] = ch
        fa = nrm(J[la] - J[ua]); fb = nrm(J[ha] - J[la]); flex = nrm(np.cross(fa, fb))
        if tgt:
            sh = pos[cl] + D[cl] @ (J[ua] - J[cl]); d = nrm(tgt[s][0] - sh); base = nrm(ch @ (J[ua] - J[cl])); ax = np.cross(base, d); k = np.linalg.norm(ax)
            if k > 1e-3: D[cl] = Rax(ax, min(22, np.degrees(np.arcsin(min(k, 1))) * .22 + (30 * max(0, np.linalg.norm(tgt[s][0] - sh) - .50)))) @ ch
            sh = place(ua); e, w, _ = ik(sh, tgt[s][0], L1[s], L2[s], ch @ el[s]); fx = np.cross(e - sh, w - e); fx = nrm(fx) if np.linalg.norm(fx) > 1e-4 else nrm(np.cross(e - sh, -(ch @ el[s])))
            D[ua] = frame(e - sh, fx) @ frame(fa, flex).T; dl = frame(w - e, fx) @ frame(fb, flex).T
            hd = tgt[s][1]; rel = dl.T @ hd; ax = fb; tw = Ro.from_matrix(rel).as_quat(); t_ = 2 * np.arctan2(tw[:3] @ ax, tw[3]); t_ -= round(t_ / (2 * np.pi)) * 2 * np.pi; k = abs(t_)
            t_ = np.sign(t_) * (k * .5 if k < 1.75 else .875 * (np.pi - k) / (np.pi - 1.75))   # the forearm shares the twist, and gives it back near half a turn so the sleeve never flips over
            D[la] = dl @ Ro.from_rotvec(ax * t_).as_matrix(); D[ha] = hd; place(la); place(ha)
        else:
            sw, ab, eb, tw = c['LA' if s == 'l' else 'RA']; sh = place(ua); up = min(20, max(0, sw - 70) * .25 if sw < 290 else 0); D[cl] = ch @ Rz(sg * up); place(ua)
            q = ch @ Rz(sg * ab) @ Rx(-sw) @ Ry(sg * tw); B = np.stack([[0, -1, 0], [-1, 0, 0]], 1).astype(float); f1 = frame(q @ B[:, 0], q @ B[:, 1]); D[ua] = f1 @ frame(fa, flex).T; q2 = q @ Rx(-eb); D[la] = frame(q2 @ B[:, 0], q2 @ B[:, 1]) @ frame(fb, flex).T; D[ha] = D[la];
            if carry and s == 'r': D[ha] = D[la] @ Rax(np.cross(HR['r'][1], HR['r'][0]), 30)   # cock the wrist so the bat runs on from the arm
            place(la); place(ha)
        cu = 90 if (arms == 'bat' or (carry and s == 'r')) else c['C'][0 if s == 'l' else 1]; h0, i0, p0 = HR[s]; ax = np.cross(h0, p0)
        for f in ('index', 'middle', 'ring', 'pinky'):
            q = D[ha]; pt = float(np.clip(c['IX'][0 if s == 'l' else 1], 0, 1)) if f == 'index' else 0
            for i, k in ((1, .85 * (1 - pt)), (2, 1.0 * (1 - pt)), (3, .7 * (1 - pt))): n = f'{f}_0{i}_{s}'; q = q @ Rax(ax, cu * k); D[n] = q
        if arms == 'bat' or (carry and s == 'r'):   # the thumb closes round the handle against the fingers
            tg = [p0 * .80 + i0 * .45 + h0 * .40, p0 * .55 + i0 * .15 + h0 * .85, h0 * .95 + p0 * .05 - i0 * .05]; w_ = 1 - float(np.clip(c['LO' if s == 'l' else 'RO'][0], 0, 1)) if arms == 'bat' else 1
            for i in (1, 2, 3):
                a_ = nrm(J[f'thumb_0{min(i + 1, 3)}_{s}'] - J[f'thumb_0{min(i, 2)}_{s}']); b_ = nrm(tg[i - 1]); x_ = np.cross(a_, b_); D[f'thumb_0{i}_{s}'] = D[ha] @ Rax(x_, np.degrees(np.arctan2(np.linalg.norm(x_), a_ @ b_)) * w_)
        else:
            q = D[ha]; ta = np.cross(nrm(J['thumb_03_' + s] - J['thumb_01_' + s]), p0)
            for i in (1, 2, 3): q = q @ Rax(ta, cu * .32); D[f'thumb_0{i}_{s}'] = q
    if carry: h0, i0, p0 = HR['r']; q = D['hand_r']; bat = (pos['hand_r'] + q @ (h0 * .084 + p0 * .031), q @ (i0 * CT + h0 * ST), q @ p0)
    return D, P, bat, err, pos
_SRC = hashlib.sha1(open(os.path.abspath(__file__), 'rb').read() + b''.join(J[n].tobytes() for n in ORDER)).digest(); CACHE = WORK + '/clipcache'; GRID = 8   # rotations are rounded to 8 / 32767, under half a millimetre at arm's length, which halves the packed size
class Clip:
    """Keys are read at once; solving waits for solve_all, which runs in parallel and remembers clips that did not change."""
    def __init__(s, name, dur, keys, arms='fk', loop=False, carry=False, marks=None, fn=None, fps=FPS, tag=None):
        s.name, s.dur, s.arms, s.loop, s.carry, s.marks, s.fps, s.tag = name, dur, arms, loop, carry, dict(marks or {}), fps, tag; n = max(2, int(round(dur * fps)) + 1); T = np.linspace(0, dur, n); s.n = n; ch = {}; keys = sorted(keys, key=lambda q: q[0])
        for k, v in DEF.items():
            pts = [(t, d[k]) for t, d in keys if k in d]
            if not pts: ch[k] = np.tile(np.array(v, float), (n, 1)); continue
            if loop and pts[-1][0] < dur - 1e-6: pts.append((dur, pts[0][1]))
            t = np.array([p[0] for p in pts], float); y = np.array([p[1] for p in pts], float)
            if len(pts) == 1: ch[k] = np.tile(y[0], (n, 1)); continue
            ch[k] = (CubicSpline(t, y, bc_type='periodic') if loop and len(pts) > 2 and t[0] == 0 else PchipInterpolator(t, y))(np.clip(T, t[0], t[-1]))
        s.C = [{k: v[i] for k, v in ch.items()} for i in range(n)]
        if fn:
            for i in range(n): s.C[i].update({k: np.array(v, float) for k, v in fn(T[i] / dur).items()})
        if arms == 'bat' and (name.startswith('b_idle') or name == 'b_ready'):   # at rest the arms hang and the bat slopes back towards the stumps, so the top hand sits straight behind the handle
            for i, c in enumerate(s.C):
                w = float(np.clip((c['B'][0] + 85) / 45, 0, 1)); w = w * w * (3 - 2 * w); c['B'] = c['B'] - 20 * w; c['G'] = c['G'] + (np.array([.13, -.11, .12]) if name == 'b_idle_low' else np.array([.09, -.055, .07])) * w
        h = hashlib.sha1(_SRC + repr((dur, arms, loop, carry, sorted(s.marks.items()), n, fps, GRID)).encode())
        for c in s.C: h.update(b''.join(np.asarray(c[k], float).round(6).tobytes() for k in DEF))
        s.key = h.hexdigest(); s.out = None
    def solve(s):
        """-> dict(marks, err, an, st, Q, QS, root, bat) in packed integers."""
        n = s.n; T = np.linspace(0, s.dur, n); marks = dict(s.marks); err = 0; Q = np.zeros((n, len(ORDER), 4)); root = []; B = []
        for i, c in enumerate(s.C):
            D, P, b, e, pos = solve(c, s.arms, s.carry); root.append(P); err = max(err, e)
            for k, m in enumerate(ORDER): Q[i, k] = Ro.from_matrix(D[m] if PAR[m] is None else D[PAR[m]].T @ D[m]).as_quat()
            if b is not None: y = -b[1]; z = nrm(b[2] - b[1] * (b[2] @ b[1])); B.append([*(np.array(b[0]) * 5000), *(Ro.from_matrix(np.stack([np.cross(y, z), y, z], 1)).as_quat() * 32767)])
            for m, t in s.marks.items():
                if isinstance(t, float) and m not in ('speed', 'foot', 'end') and i == int(np.abs(T - t).argmin()): marks[m] = dict(t=t, sweet=None if b is None else (b[0] + b[1] * .50).round(3).tolist(), hand=(pos['hand_r'] + D['hand_r'] @ HR['r'][0] * .13).round(3).tolist(), hands=((pos['hand_l'] + pos['hand_r']) / 2).round(3).tolist(), left=(pos['hand_l'] + D['hand_l'] @ HR['l'][0] * .13).round(3).tolist())
        for i in range(1, n): f = np.sign((Q[i] * Q[i - 1]).sum(-1)); f[f == 0] = 1; Q[i] *= f[:, None]
        B = np.array(B)
        for i in range(1, len(B)):
            if B[i, 3:] @ B[i - 1, 3:] < 0: B[i, 3:] *= -1
        st = [k for k in range(len(ORDER)) if np.abs(Q[:, k] - Q[0, k]).max() < 6e-4]; an = [k for k in range(len(ORDER)) if k not in st]; R_ = lambda a: ((a * 32767 / GRID).round() * GRID).clip(-32767, 32767).astype('<i2')
        return dict(marks=marks, err=float(err), an=an, st=st, Q=R_(Q[:, an]), QS=R_(Q[0, st]), root=(np.array(root) * 5000).round().astype('<i2'), bat=B.round().astype('<i2') if len(B) else None)
def _go(c): return c.solve()
def solve_all(CL, jobs=3):
    os.makedirs(CACHE, exist_ok=True); todo = []
    for c in CL:
        f = f'{CACHE}/{c.key}.pkl'
        if os.path.exists(f): c.out = pickle.load(open(f, 'rb'))
        else: todo.append(c)
    if todo:
        import multiprocessing as mp
        with mp.get_context('fork').Pool(jobs) as p:
            for c, o in zip(todo, p.map(_go, todo, chunksize=1)): c.out = o; pickle.dump(o, open(f'{CACHE}/{c.key}.pkl', 'wb'))
    return len(todo)
def write_clips(CL, put):
    """put(array) -> [offset, count]. Returns the clip table for the file header."""
    solve_all(CL); H = {}
    for c in CL:
        o = c.out; H[c.name] = dict(n=c.n, dur=c.dur, loop=c.loop, marks=o['marks'], an=o['an'], q=put(o['Q']), st=o['st'], qs=put(o['QS']), root=put(o['root']))
        if o['bat'] is not None: H[c.name]['bat'] = put(o['bat'])
    return H
