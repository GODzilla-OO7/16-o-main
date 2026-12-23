"""Pose solver: keyed channels -> two-bone IK -> joint rotations. Space: X left, Y up, Z forward.
Every bone's bind rotation is identity, so a bone's world rotation is simply its delta from bind."""
import numpy as np, pickle, os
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
    G=[0, .8, .3], B=[0], E1=[1, 0, 0], E2=[0, -1, 0], LH=[.2, 1, .3], RH=[-.2, 1, .3], LD=[0, 0, 1], RD=[0, 0, 1], LN=[0, 1, 0], RN=[0, 1, 0], EL=[.5, -1, -.3], ER=[-.5, -1, -.3], KN=[0, 0])
L1 = {s: np.linalg.norm(J['lowerarm_' + s] - J['upperarm_' + s]) for s in 'lr'}; L2 = {s: np.linalg.norm(J['hand_' + s] - J['lowerarm_' + s]) for s in 'lr'}
T1 = {s: np.linalg.norm(J['calf_' + s] - J['thigh_' + s]) for s in 'lr'}; T2 = {s: np.linalg.norm(J['foot_' + s] - J['calf_' + s]) for s in 'lr'}
def ik(a, t, l1, l2, pole):
    d = t - a; L = np.linalg.norm(d); Lc = np.clip(L, abs(l1 - l2) + .01, (l1 + l2) * .9985); u = d / (L + 1e-9); x = (l1 ** 2 - l2 ** 2 + Lc ** 2) / (2 * Lc); h = np.sqrt(max(l1 ** 2 - x ** 2, 0)); p = pole - u * (pole @ u)
    return a + u * x + nrm(p) * h, a + u * Lc, max(0, L - Lc)
def handrest(s):
    w, k = J['hand_' + s], J['middle_01_' + s]; i = nrm(J['index_01_' + s] - J['pinky_01_' + s]); h = nrm(k - w); i = nrm(i - h * (i @ h)); p = np.cross(h, i) * (1 if s == 'l' else -1); c = J['middle_03_' + s] - k
    return h, i, (p if p @ c > 0 else -p)
HR = {s: handrest(s) for s in 'lr'}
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
        rp = np.array([0, 0, 1.]); D['thigh_' + s] = frame(knee - hip, pole) @ frame(J['calf_' + s] - J['thigh_' + s], rp).T; D['calf_' + s] = frame(ank - knee, pole) @ frame(J['foot_' + s] - J['calf_' + s], rp).T
        D['foot_' + s] = fq; D['ball_' + s] = Ry(yaw) if c['LF' if s == 'l' else 'RF'][3] < .03 else fq; place('calf_' + s); place('foot_' + s); place('ball_' + s)
    err = 0; bat = None; tgt = {}; el = {'l': np.array(c['EL'], float), 'r': np.array(c['ER'], float)}
    if arms == 'bat':
        e2 = nrm(np.array(c['E2'], float)); e1 = np.array(c['E1'], float); e1 = nrm(e1 - e2 * (e1 @ e2)); a = np.radians(c['B'][0]); bd = np.cos(a) * e2 + np.sin(a) * e1; bf = np.cos(a) * e1 - np.sin(a) * e2; G = np.array(c['G'], float)
        sh0 = {s: pos['spine_03'] + ch @ (J['upperarm_' + s] - J['spine_03']) for s in 'lr'}
        def hands(G):
            o = {}
            for s, k, pn in (('l', -.052, -bf), ('r', .052, bf)):
                h0, i0, p0 = HR[s]; m = np.stack([i0, p0, np.cross(i0, p0)], 1); q = nrm(pn * .86 + np.cross(bd, bf) * (-.5 if s == 'l' else -.5)); q = nrm(q - bd * (q @ bd)); i = nrm(bd + 0 * q); D_ = np.stack([i, q, np.cross(i, q)], 1) @ m.T; o[s] = (G + bd * k - D_ @ h0 * .088 - q * .026, D_)
            return o
        for _ in range(12):
            o = hands(G); mv = np.zeros(3)
            for s in 'lr':
                d = o[s][0] - sh0[s]; L = np.linalg.norm(d); m = (L1[s] + L2[s]) * .985 + .02
                if L > m: mv -= d / L * (L - m) * .6
            G = G + mv
            if np.linalg.norm(mv) < 1e-4: break
        err = np.linalg.norm(G - np.array(c['G'])); tgt = hands(G); bat = (G, bd, bf)
    elif arms == 'ik':
        for s, a, b, n in (('l', 'LH', 'LD', 'LN'), ('r', 'RH', 'RD', 'RN')):
            h0, i0, p0 = HR[s]; h = nrm(np.array(c[b], float)); pn = np.array(c[n], float); pn = nrm(pn - h * (pn @ h)); tgt[s] = (np.array(c[a], float), np.stack([h, pn, np.cross(h, pn)], 1) @ np.stack([h0, p0, np.cross(h0, p0)], 1).T)
    for s in 'lr':
        sg = 1 if s == 'l' else -1; cl = 'clavicle_' + s; place(cl); ua, la, ha = 'upperarm_' + s, 'lowerarm_' + s, 'hand_' + s; D[cl] = ch
        fa = nrm(J[la] - J[ua]); fb = nrm(J[ha] - J[la]); flex = nrm(np.cross(fa, fb))
        if tgt:
            sh = pos[cl] + D[cl] @ (J[ua] - J[cl]); d = nrm(tgt[s][0] - sh); base = nrm(ch @ (J[ua] - J[cl])); ax = np.cross(base, d); k = np.linalg.norm(ax)
            if k > 1e-3: D[cl] = Rax(ax, min(22, np.degrees(np.arcsin(min(k, 1))) * .22 + (30 * max(0, np.linalg.norm(tgt[s][0] - sh) - .50)))) @ ch
            sh = place(ua); e, w, _ = ik(sh, tgt[s][0], L1[s], L2[s], ch @ el[s]); fx = np.cross(e - sh, w - e); fx = nrm(fx) if np.linalg.norm(fx) > 1e-4 else nrm(np.cross(e - sh, -(ch @ el[s])))
            D[ua] = frame(e - sh, fx) @ frame(fa, flex).T; dl = frame(w - e, fx) @ frame(fb, flex).T
            hd = tgt[s][1]; rel = dl.T @ hd; ax = fb; tw = Ro.from_matrix(rel).as_quat(); v = tw[:3] @ ax; tw = Ro.from_quat(np.append(ax * v, tw[3]) if abs(v) + abs(tw[3]) > 1e-6 else [0, 0, 0, 1]); D[la] = dl @ Ro.from_rotvec(tw.as_rotvec() * .5).as_matrix(); D[ha] = hd; place(la); place(ha)
        else:
            sw, ab, eb, tw = c['LA' if s == 'l' else 'RA']; sh = place(ua); up = min(20, max(0, sw - 70) * .25 if sw < 290 else 0); D[cl] = ch @ Rz(sg * up); place(ua)
            q = ch @ Rz(sg * ab) @ Rx(-sw) @ Ry(sg * tw); B = np.stack([[0, -1, 0], [-1, 0, 0]], 1).astype(float); f1 = frame(q @ B[:, 0], q @ B[:, 1]); D[ua] = f1 @ frame(fa, flex).T; q2 = q @ Rx(-eb); D[la] = frame(q2 @ B[:, 0], q2 @ B[:, 1]) @ frame(fb, flex).T; D[ha] = D[la];
            if carry and s == 'r': D[ha] = D[la] @ Rax(np.cross(HR['r'][1], HR['r'][0]), 52)   # cock the wrist so the bat runs on from the arm
            place(la); place(ha)
        cu = 78 if (arms == 'bat' or (carry and s == 'r')) else c['C'][0 if s == 'l' else 1]; h0, i0, p0 = HR[s]; ax = np.cross(h0, p0)
        for f in ('index', 'middle', 'ring', 'pinky'):
            q = D[ha]
            for i, k in ((1, .85), (2, 1.0), (3, .7)): n = f'{f}_0{i}_{s}'; q = q @ Rax(ax, cu * k); D[n] = q
        q = D[ha]; ta = np.cross(nrm(J['thumb_03_' + s] - J['thumb_01_' + s]), p0)
        for i in (1, 2, 3): q = q @ Rax(ta, cu * .32); D[f'thumb_0{i}_{s}'] = q
    if carry: h0, i0, p0 = HR['r']; q = D['hand_r']; bat = (pos['hand_r'] + q @ (h0 * .088 + p0 * .026), q @ i0, q @ p0)
    return D, P, bat, err, pos
class Clip:
    def __init__(s, name, dur, keys, arms='fk', loop=False, carry=False, marks=None, fn=None):
        s.name, s.dur, s.arms, s.loop, s.carry, s.marks = name, dur, arms, loop, carry, marks or {}; n = max(2, int(round(dur * FPS)) + 1); T = np.linspace(0, dur, n); s.n = n; ch = {}
        for k, v in DEF.items():
            pts = [(t, d[k]) for t, d in keys if k in d]
            if not pts: ch[k] = np.tile(np.array(v, float), (n, 1)); continue
            if loop and pts[-1][0] < dur - 1e-6: pts.append((dur, pts[0][1]))
            t = np.array([p[0] for p in pts], float); y = np.array([p[1] for p in pts], float)
            if len(pts) == 1: ch[k] = np.tile(y[0], (n, 1)); continue
            ch[k] = (CubicSpline(t, y, bc_type='periodic') if loop and len(pts) > 2 and t[0] == 0 else PchipInterpolator(t, y))(np.clip(T, t[0], t[-1]))
        s.D, s.root, s.bat, s.err = [], [], [], 0
        for i in range(n):
            c = {k: v[i] for k, v in ch.items()}
            if fn: c.update(fn(T[i] / dur))
            D, P, b, e, pos = solve(c, arms, carry); s.D.append(D); s.root.append(P); s.bat.append(b); s.err = max(s.err, e)
            for m, t in s.marks.items():
                if isinstance(t, float) and abs(T[i] - t) < .5 / FPS: s.marks[m] = dict(t=t, sweet=None if b is None else (b[0] + b[1] * .50).round(3).tolist(), hand=(pos['hand_r'] + D['hand_r'] @ HR['r'][0] * .13).round(3).tolist(), hands=((pos['hand_l'] + pos['hand_r']) / 2).round(3).tolist())
