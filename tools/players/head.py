from hm import *
import pickle
H = Human(); K = .1 * 1.82 / 1.82
E = 'expression/units/caucasian/'
STYLE = [('head/head-square', .25), ('head/head-oval', .25), ('head/head-age-incr', .18), ('head/head-fat-decr', .25), ('head/head-scale-horiz-incr', .10), ('neck/neck-scale-horiz-incr', .5), ('neck/neck-scale-depth-incr', .3),
  *both('cheek/L-cheek-bones-incr', .35), *both('cheek/L-cheek-inner-decr', .2), ('chin/chin-width-incr', .3), ('chin/chin-bones-incr', .25), ('chin/chin-prominent-incr', .15), ('chin/chin-cleft-incr', .2),
  *both('eyes/L-eye-height2-decr', .08), *both('eyes/L-eye-eyefold-convex', .35), *both('eyes/L-eye-bag-incr', .15), *both('eyes/L-eye-scale-incr', .1),
  ('eyebrows/eyebrows-trans-forward', .35), ('eyebrows/eyebrows-trans-down', .30),
  ('nose/nose-hump-incr', .25), ('nose/nose-width2-incr', .2), ('nose/nose-point-down', .15), ('nose/nose-flaring-incr', .1),
  ('mouth/mouth-lowerlip-volume-incr', .30), ('mouth/mouth-upperlip-volume-incr', .25), ('mouth/mouth-scale-horiz-incr', .15), ('mouth/mouth-philtrum-volume-incr', .3),
  (E + 'mouth-corner-puller', .16), (E + 'eye-left-slit', .02), (E + 'eye-right-slit', .08), (E + 'eyebrows-left-inner-up', .1),
  ('forehead/forehead-temple-decr', .15), ('forehead/forehead-trans-backward', .15)]
def tryadd(L):
    out = []
    for n, w in L:
        if os.path.exists(HU.MH + 'targets/' + n + '.target'): out.append((n, w))
        else: print('missing', n)
    return out
STYLE = tryadd(STYLE)
def build(extra=[]):
    V = style(H.V, STYLE + extra, K); return V
if __name__ == '__main__':
    V = build(); hw = H.wof('head', 'neck_01', 'spine_03')
    F = [f for f in H.F if max(f) < 13380 and V[f].mean(0)[1] > 1.40 and abs(V[f].mean(0)[0]) < .2]
    eyes = [f for f in H.F if set(f) <= set(grp('helper-l-eye').tolist()) or set(f) <= set(grp('helper-r-eye').tolist())]
    print(len(F), 'faces', 'eye', len(eyes))
    pickle.dump(dict(V=V, F=F, eyes=eyes), open('head.pkl', 'wb'))
    # clay for the viewer
    out = {}
    for k, fs in (('head', F), ('eyes', eyes)):
        u = np.unique(np.concatenate(fs)); m = -np.ones(len(V), int); m[u] = np.arange(len(u)); idx = []
        for f in fs: g = m[f]; idx += [int(g[0]), int(g[1]), int(g[2])] + ([int(g[0]), int(g[2]), int(g[3])] if len(g) > 3 else [])
        out[k] = dict(p=V[u].round(5).ravel().tolist(), i=idx)
    json.dump(out, open('clay.json', 'w'))
