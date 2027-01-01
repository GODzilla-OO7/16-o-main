"""Real human movement for the fielders, umpires and bowlers.
Takes walks, jogs, runs and waiting about from the Carnegie Mellon motion capture database (free for commercial use,
no restrictions: see the README next to this file), fits them to our skeleton and puts them in public/3d/cricketer.bin.
Run it after tools/blender/clips.py:   python3 -I retarget.py <folder of the BVH release> [bin]"""
import sys, os, json, gzip, struct
import numpy as np
from scipy.spatial.transform import Rotation as R
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); BIN = sys.argv[2] if len(sys.argv) > 2 else HERE + '/../../public/3d/cricketer.bin'
# name: (file, kind, from second, to second). gait: one clean stride is found and made to loop. wait: a stretch of standing about.
JOBS = {'run': ('143_01', 'gait', 0, 9, .5), 'jog': ('35_17', 'gait', 0, 9, .6), 'walk': ('07_01', 'gait', 0, 9, .9),
        'm_wait': ('137_28', 'wait', 3, 30, 5), 'm_stand': ('77_02', 'wait', .2, 7.6, 5), 'm_loose': ('42_01', 'wait', .3, 9.3, 6)}
MAP = {'pelvis': 'Hips', 'thigh_l': 'LeftUpLeg', 'calf_l': 'LeftLeg', 'foot_l': 'LeftFoot', 'ball_l': 'LeftToeBase', 'thigh_r': 'RightUpLeg', 'calf_r': 'RightLeg', 'foot_r': 'RightFoot', 'ball_r': 'RightToeBase',
       'spine_01': 'LowerBack', 'spine_02': 'Spine', 'spine_03': 'Spine1', 'clavicle_l': 'LeftShoulder', 'clavicle_r': 'RightShoulder', 'upperarm_l': 'LeftArm', 'lowerarm_l': 'LeftForeArm', 'hand_l': 'LeftHand',
       'upperarm_r': 'RightArm', 'lowerarm_r': 'RightForeArm', 'hand_r': 'RightHand', 'neck_01': 'Neck', 'head': 'Head'}
NEXT = {'thigh_l': 'calf_l', 'calf_l': 'foot_l', 'thigh_r': 'calf_r', 'calf_r': 'foot_r', 'upperarm_l': 'lowerarm_l', 'lowerarm_l': 'hand_l', 'upperarm_r': 'lowerarm_r', 'lowerarm_r': 'hand_r', 'hand_l': 'middle_01_l', 'hand_r': 'middle_01_r'}
SRCNEXT = {'LeftUpLeg': 'LeftLeg', 'LeftLeg': 'LeftFoot', 'RightUpLeg': 'RightLeg', 'RightLeg': 'RightFoot', 'LeftArm': 'LeftForeArm', 'LeftForeArm': 'LeftHand', 'RightArm': 'RightForeArm', 'RightForeArm': 'RightHand', 'LeftHand': 'LeftHandIndex1', 'RightHand': 'RightHandIndex1'}

def bvh(path):
    J, stack, ch = [], [], []; L = open(path, encoding='latin1').read().split('\n'); i = 0
    while 'MOTION' not in L[i]:
        w = L[i].split()
        if w and w[0] in ('ROOT', 'JOINT'): J.append([w[1], stack[-1] if stack else -1, None]); stack.append(len(J) - 1)
        elif w and w[0] == 'End': stack.append(-9)
        elif w and w[0] == 'OFFSET' and stack[-1] != -9: J[stack[-1]][2] = [float(x) for x in w[1:4]]
        elif w and w[0] == '}': stack.pop()
        i += 1
    dt = float(L[i + 2].split()[-1]); D = np.array([[float(x) for x in l.split()] for l in L[i + 3:] if l.strip()]); n = len(D); pos = D[:, :3]; G, P = {}, {}
    for k, (name, p, o) in enumerate(J):
        r = R.from_euler('ZYX', D[:, 3 + 3 * k:6 + 3 * k], degrees=True)   # channels are Z Y X, applied in that order
        G[name] = r if p < 0 else G[J[p][0]] * r; P[name] = pos if p < 0 else P[J[p][0]] + G[J[p][0]].apply(np.tile(o, (n, 1)))
    return G, P, dt

def arc(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); return R.from_rotvec(v / max(np.linalg.norm(v), 1e-9) * np.arctan2(np.linalg.norm(v), a @ b))

u = gzip.decompress(open(BIN, 'rb').read()); n = struct.unpack('<I', u[:4])[0]; H = json.loads(u[4:4 + n]); body = u[4 + n:]
N = [j[0] for j in H['joints']]; PAR = [j[1] for j in H['joints']]; OFF = np.array([j[2:5] for j in H['joints']]); REST = np.zeros_like(OFF)
for i in range(len(N)): REST[i] = OFF[i] + (REST[PAR[i]] if PAR[i] >= 0 else 0)
at = {k: REST[N.index(k)] for k in N}

def solve(job):
    f, kind, a, b, span = job; G, P, dt = bvh(f'{SRC}/data/{int(f.split("_")[0]):03d}/{f}.bvh'); hip = 'Hips'
    scale = (at['thigh_l'][1] - at['foot_l'][1]) / (P['LeftUpLeg'][0][1] - P['LeftFoot'][0][1]); step = 1 / 30 / dt; lo = 1 + a / dt; hi = min(len(P[hip]) - 1, 1 + b / dt); T = np.arange(lo, hi, step)
    ix = np.clip(np.round(T).astype(int), 1, len(P[hip]) - 1); root = P[hip][ix] * scale; W = {}
    for k, s in MAP.items():
        w = G[s][ix] * G[s][0].inv()   # how far the bone has turned since the T-pose
        if k in NEXT: w = w * arc(at[NEXT[k]] - at[k], P[SRCNEXT[s]][0] - P[s][0])
        W[k] = w
    # Face +z: along the way he travels, or the way his hips point when he stands.
    if kind == 'gait': d = root[-1] - root[0]; yaw = np.arctan2(d[0], d[2])
    else: z = W['pelvis'].apply([0, 0, 1]).mean(0); yaw = np.arctan2(z[0], z[2])
    turn = R.from_euler('y', -yaw); root = turn.apply(root); W = {k: turn * w for k, w in W.items()}; Q = {}
    # Markers sat on the forehead, so everyone looks at the sky: level the gaze, half in the neck and half in the head.
    g = W['head'].apply([0, 0, 1]).mean(0); tip = np.arctan2(g[1], np.hypot(g[0], g[2])) + .06; W['neck_01'] = W['neck_01'] * R.from_euler('x', tip * .45); W['head'] = W['head'] * R.from_euler('x', tip)
    for k in MAP:
        p = PAR[N.index(k)]
        q = W[k] if p < 0 else W[N[p]].inv() * W[k]
        if k.startswith('hand'): q = R.from_rotvec(q.as_rotvec() * .45)   # wrists were barely tracked: keep them quiet
        Q[k] = q.as_quat()
    X = np.stack([Q[k] for k in MAP], 1)
    for j in range(X.shape[1]):
        for i in range(1, len(X)):
            if X[i, j] @ X[i - 1, j] < 0: X[i, j] *= -1
    # The loop: the two moments that look most alike, in pose and in the way the pose is moving.
    V = np.gradient(X, axis=0) * 5; best = None; m = len(X); w0 = max(4, int(span * 30)); w1 = int(span * 30 * (1.9 if kind == 'gait' else 1.35)); fade = 5 if kind == 'gait' else 18
    for s in range(0, m - w0 - 1):
        for e in range(s + w0, min(m - 1, s + w1)):
            c = np.abs(X[s] - X[e]).mean() + np.abs(V[s] - V[e]).mean() + abs(root[s, 1] - root[e, 1]) * 2
            if best is None or c < best[0]: best = (c, s, e)
    c, s, e = best; L = e - s; X, root = X[s:e + 1].copy(), root[s:e + 1].copy(); drift = root[-1] - root[0]; k = np.linspace(0, 1, L + 1)[:, None]
    speed = np.hypot(drift[0], drift[2]) / (L / 30); root = root - k * drift; root[:, [0, 2]] -= root[:, [0, 2]].mean(0)
    for i in range(fade):   # ease the last frames into the first
        g = (i + 1) / fade; g = g * g * (3 - 2 * g); j = L - fade + 1 + i; t = X[0] * 1.; t[np.sum(t * X[j], 1) < 0] *= -1; X[j] = X[j] * (1 - g) + t * g; root[j] = root[j] * (1 - g) + root[0] * g
    X /= np.linalg.norm(X, axis=2, keepdims=True)
    # Put the lower foot on the ground.
    GW = {}; PW = {}
    for j, k in enumerate(MAP):
        p = PAR[N.index(k)]; q = R.from_quat(X[:, j]); GW[k] = q if p < 0 else GW[N[p]] * q; PW[k] = root if p < 0 else PW[N[p]] + GW[N[p]].apply(np.tile(OFF[N.index(k)], (L + 1, 1)))
    sole = np.min([PW[k][:, 1] - at[k][1] for k in ('foot_l', 'foot_r', 'ball_l', 'ball_r')], 0); root[:, 1] -= np.percentile(sole, 12) if kind == 'gait' else sole
    return X, root, L / 30, speed, c

from_clip = H['clips']['f_ready' if 'f_ready' in H['clips'] else 'idle']; out = {}
for name, job in JOBS.items():
    X, root, dur, speed, c = solve(job); old = H['clips'].get(name) or H['clips']['idle']; raw = lambda o, t: np.frombuffer(body, t, o[1], o[0])
    st = [j for j in range(len(N)) if N[j] not in MAP]; full = np.zeros((len(N), 4)); full[:, 3] = 1; full[old['st']] = raw(old['qs'], '<i2').reshape(-1, 4) / 32767; full[old['an']] = raw(old['q'], '<i2').reshape(old['n'], -1, 4)[0] / 32767
    out[name] = dict(n=len(X), dur=round(dur, 4), loop=True, marks=dict(speed=round(float(speed), 3)) if job[1] == 'gait' else {}, an=[N.index(k) for k in MAP], st=st, _q=np.round(X * 32767).astype('<i2'), _qs=np.round(full[st] * 32767).astype('<i2'), _root=np.round(root * 5000).astype('<i2')); print(f'{name:8} {job[0]:7} {dur:.2f}s {speed:.2f} m/s seam {c:.3f} hip {root[:, 1].min():.3f}-{root[:, 1].max():.3f}')
buf = bytearray(body[:min(c[k][0] for c in H['clips'].values() for k in ('q', 'qs', 'root', 'bat') if c.get(k))])
def put(a):
    while len(buf) % 4: buf.append(0)
    o = len(buf); buf.extend(a.tobytes()); return [o, int(a.size)]
for name, c in list(H['clips'].items()):
    if name in out: continue
    for k in ('q', 'qs', 'root', 'bat'):
        if c.get(k): c[k] = put(np.frombuffer(body, '<i2', c[k][1], c[k][0]))
for name, c in out.items(): c['q'] = put(c.pop('_q')); c['qs'] = put(c.pop('_qs')); c['root'] = put(c.pop('_root')); H['clips'][name] = c
h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); g = gzip.compress(struct.pack('<I', len(h)) + h + bytes(buf), 9, mtime=0); open(BIN, 'wb').write(g); print('gz', len(g), 'clips', len(H['clips']))
