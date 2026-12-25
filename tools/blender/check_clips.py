"""Numeric look at every clip: bat through body, planted feet that move, feet under the grass, joints that spin too fast.
python3 check_clips.py [name ...]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from anims import *
def quat(q): return Ro.from_quat(q).as_matrix()
def fk(c):
    o = c.out; n = c.n; Q = np.zeros((n, len(ORDER), 4)); Q[:, o['an']] = o['Q'] / 32767; Q[:, o['st']] = o['QS'] / 32767; P = {}; D = {}
    for k, m in enumerate(ORDER):
        L = quat(Q[:, k]); p = PAR[m]
        if p is None: D[m] = L; P[m] = o['root'] / 5000.
        else: D[m] = D[p] @ L; P[m] = P[p] + np.einsum('nij,j->ni', D[p], J[m] - J[p])
    return Q, D, P
def seg(a, b, p): d = b - a; t = np.clip(((p - a) * d).sum(-1) / (d * d).sum(-1), 0, 1)[..., None]; return np.linalg.norm(a + d * t - p, axis=-1), t[..., 0]
if __name__ == '__main__':
    solve_all(CL); pick = sys.argv[1:]
    for c in CL:
        if pick and c.name not in pick: continue
        Q, D, P = fk(c); dt = c.dur / (c.n - 1); w = []; T = np.linspace(0, c.dur, c.n)
        ang = 2 * np.arccos(np.clip(np.abs((Q[1:] * Q[:-1]).sum(-1)), 0, 1)) / dt; k = np.unravel_index(ang.argmax(), ang.shape)
        if ang.max() > 32: w.append(f'fast {ORDER[k[1]]} {ang.max():.0f} rad/s at {T[k[0]]:.2f}')
        for s in 'lr':
            b = P['ball_' + s]; low = b[:, 1] < J['ball_' + s][1] + .012; v = np.linalg.norm(np.diff(b[:, [0, 2]], axis=0), axis=1) / dt; pl = low[1:] & low[:-1]
            # a foot may pivot on its ball, so the ball is what must stay
            if pl.any() and not c.loop: sl = (v * pl * dt).sum(); (sl > .04) and w.append(f'slide {s} {sl:.2f} m, top {(v*pl).max():.1f} m/s at {T[(v*pl).argmax()]:.2f}')
            if b[:, 1].min() < J['ball_' + s][1] - .012: w.append(f'sunk {s} {J["ball_"+s][1]-b[:,1].min():.3f}')
        for nm, r in (('head', .0), ('calf_l', .0), ('calf_r', .0), ('hand_l', 0), ('hand_r', 0), ('lowerarm_l', 0), ('lowerarm_r', 0)):
            y = P[nm][:, 1].min(); y < .015 and w.append(f'{nm} under ground {y:.2f}')
        if c.out['bat'] is not None:
            B = c.out['bat'] / np.array([5000] * 3 + [32767] * 4); R_ = quat(B[:, 3:]); a = B[:, :3] - R_[:, :, 1] * .16; b = B[:, :3] - R_[:, :, 1] * .74
            hd = P['head'] + D['head'] @ np.array([0, .10, .02]); d, _ = seg(a, b, hd); d.min() < .145 and w.append(f'bat-head {d.min():.2f} at {T[d.argmin()]:.2f}')
            for nm, up_, r in (('spine_02', .05, .165), ('pelvis', 0, .15), ('spine_03', .05, .165)): d, _ = seg(a, b, P[nm] + D[nm] @ np.array([0, up_, .02])); d.min() < r and w.append(f'bat-{nm} {d.min():.2f} at {T[d.argmin()]:.2f}')
            for s in 'lr':
                for u, v_ in (('thigh_', 'calf_'), ('calf_', 'foot_')):
                    m = np.array([min(seg(a[i], b[i], P[u + s][i] + (P[v_ + s][i] - P[u + s][i]) * k)[0] for k in np.linspace(.15, 1, 6)) for i in range(c.n)]); m.min() < .075 and w.append(f'bat-{u}{s} {m.min():.2f} at {T[m.argmin()]:.2f}')
            tip = B[:, 1] - R_[:, 1, 1] * .745; tip.min() < -.03 and w.append(f'bat under ground {tip.min():.2f} at {T[tip.argmin()]:.2f}')
        if w or pick: print(f'{c.name:14}', '; '.join(w) or 'clean')
