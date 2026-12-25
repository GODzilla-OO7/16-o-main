from skin import *
vv = np.full((len(H.V), 2), np.nan)
for f, ft in zip(H.F, H.FT):
    if max(f) < 13380:
        for a_, b_ in zip(f, ft): vv[a_] = H.VT[b_]
def vmask(name):
    im = np.asarray(Image.open(HU.MP + f'textures/mpfb_{name}.jpg').convert('L')) / 255.; h, w = im.shape; q = np.nan_to_num(vv); return im[np.clip(((1 - q[:, 1]) * h).astype(int), 0, h - 1), np.clip((q[:, 0] * w).astype(int), 0, w - 1)]
el = V[grp('helper-l-eye')]; er = V[grp('helper-r-eye')]
if __name__ == '__main__':
    lips, lids = vmask('lips')[:13380], vmask('eyelids')[:13380]; print('lips', lips.mean(), 'lids', lids.mean())
    if lips.mean() > .5: lips = 1 - lips; lids = 1 - lids
    P = V[:13380]; hd = P[:, 1] > 1.5
    L = P[(lips > .6) & hd]; print('lips box', L.min(0), L.max(0), len(L)); E = P[(lids > .5) & hd & (P[:, 0] > 0)]; print('lids', E.min(0), E.max(0), len(E))
    print('eye', el.mean(0), np.ptp(el, 0) / 2); fr = P[hd & (abs(P[:, 0]) < .004)]; i = fr[:, 2].argmax(); print('nosetip', fr[i]); 
    for y in np.arange(1.56, 1.83, .01): q = fr[abs(fr[:, 1] - y) < .006]; print(round(y, 3), q[:, 2].max().round(4) if len(q) else None, end=' | ')
