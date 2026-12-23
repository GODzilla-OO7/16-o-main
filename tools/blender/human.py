"""Loads the CC0 MakeHuman base mesh (makehumancommunity.org) and morphs it into an athlete.
Everything here is in glTF space: X = character's left, Y = up, Z = forward, metres."""
import json, os
import numpy as np
SRC = os.environ.get('MH_SRC', '/home/claude/assets')
MH = SRC + '/makehuman/makehuman/data/'
MP = SRC + '/mpfb2/src/mpfb/data/'

def load_obj(path):
    V, VT, F, FT = [], [], [], []
    for l in open(path):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): VT.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('f '):
            a = [p.split('/') for p in l.split()[1:]]
            F.append([int(p[0]) - 1 for p in a]); FT.append([int(p[1]) - 1 for p in a])
    return np.array(V), np.array(VT), F, FT

def target(name, V, w):
    for l in open(MH + 'targets/' + name + '.target'):
        if l[0] == '#' or not l.strip(): continue
        a = l.split(); V[int(a[0])] += w * np.array([float(a[1]), float(a[2]), float(a[3])])

GROUPS = json.load(open(MP + 'mesh_metadata/basemesh_vertex_groups.json'))
def grp(n): return np.concatenate([np.arange(a, b + 1) for a, b in GROUPS[n]])

class Human:
    def __init__(s, height=1.82):
        s.V, s.VT, s.F, s.FT = load_obj(MH + '3dobjs/base.obj')
        V = s.V; m = 'macrodetails/'
        for r, w in (('african', .3), ('asian', .2), ('caucasian', .5)): target(m + r + '-male-young', V, w)
        U = m + 'universal-male-young-'
        target(U + 'maxmuscle-averageweight', V, .62); target(U + 'averagemuscle-averageweight', V, .38)
        P = m + 'proportions/male-young-'
        target(P + 'maxmuscle-averageweight-idealproportions', V, .55)
        target('head/head-oval', V, .35); target('chin/chin-width-incr', V, .25); target('chin/chin-prominent-incr', V, .2)
        body = V[:13380]
        sc = height / (body[:, 1].max() - body[:, 1].min())
        V *= sc; V[:, 1] -= V[:13380, 1].min()
        rig = json.load(open(MP + 'rigs/standard/rig.game_engine.json'))
        def pt(d):
            if d['strategy'] == 'CUBE': return V[grp(d['cube_name'])].mean(0)
            return V[d['vertex_indices']].mean(0)
        s.bones = {k: dict(head=pt(v['head']), tail=pt(v['tail']), parent=v['parent']) for k, v in rig.items() if k != 'Root'}
        W = json.load(open(MP + 'rigs/standard/weights.game_engine.json'))['weights']
        s.names = [k for k in W if k != 'Root']
        s.W = np.zeros((len(V), len(s.names)))
        for j, k in enumerate(s.names):
            for i, w in W[k]: s.W[i, j] = w
        s.W /= np.maximum(s.W.sum(1, keepdims=True), 1e-6)
        s.dom = s.W.argmax(1)
    def wof(s, *names): return s.W[:, [s.names.index(n) for n in names]].sum(1)

if __name__ == '__main__':
    h = Human()
    for k in ['pelvis','spine_01','spine_02','spine_03','neck_01','head','clavicle_l','upperarm_l','lowerarm_l','hand_l','middle_01_l','middle_03_l','thumb_01_l','thigh_l','calf_l','foot_l','ball_l']: print(k, h.bones[k]['head'].round(3), h.bones[k]['tail'].round(3))
    for g in ['helper-tights','helper-hair','helper-l-eye']: print(g, h.V[grp(g)].min(0).round(3), h.V[grp(g)].max(0).round(3))
