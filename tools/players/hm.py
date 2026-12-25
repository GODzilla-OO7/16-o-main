"""Shared: base human, morph mixing, helpers."""
import sys, os; sys.path.insert(0, '/home/claude/16-o-main/tools/blender'); os.environ.setdefault('MH_SRC', '/home/claude/makehumancommunity')
import numpy as np, json
import human as HU
from human import Human, grp
def ss(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
_c = {}
def tgt(name):
    if name not in _c:
        d = np.zeros((19158, 3))
        for l in open(HU.MH + 'targets/' + name + '.target'):
            if l[0] == '#' or not l.strip(): continue
            a = l.split(); d[int(a[0])] += [float(a[1]), float(a[2]), float(a[3])]
        _c[name] = d
    return _c[name]
def both(n, w): return [(n.replace('L-', 'l-'), w), (n.replace('L-', 'r-'), w)]
def style(V, items, k):
    V = V.copy()
    for n, w in items: V[:] += tgt(n)[:len(V)] * w * k
    return V
