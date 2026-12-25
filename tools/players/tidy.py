"""tidy.py FILE : gives the painted beard a groomed edge. Hairs stay inside a smooth outline instead of thinning into dots, and none grow behind the jaw. Run after pack.py."""
import sys, numpy as np; from PIL import Image, ImageFilter
f = sys.argv[1]; im = Image.open(f).convert('RGB'); a = np.asarray(im).astype(float) / 255; r = a[..., 0]; n = r.shape[0]; k = n / 1000
B = lambda x, s: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype('u1')).filter(ImageFilter.GaussianBlur(s * k))).astype(float) / 255
ss = lambda x, p, q: (lambda t: t * t * (3 - 2 * t))(np.clip((x - p) / (q - p), 0, 1)); m = B(r, 9); y, x = np.mgrid[0:n, 0:n] / k; d = np.abs(x - 500)
lim = np.interp(y, [140, 270, 330, 420, 480, 560, 640, 720], [350, 338, 332, 326, 318, 292, 230, 160]); m = m * (1 - ss(d, lim - 12, lim + 8)) * (1 - ss(y, 655 - (d / 9), 690 - (d / 9)))
g = ss(m, .13, .27); full = B(g, 2.2); hairs = np.clip(r / np.maximum(B(r, 5), .12) * .5, 0, 1); a[..., 0] = np.clip(full * (.42 + .62 * hairs), 0, 1)
Image.fromarray((a * 255).round().astype('u1')).save(f, quality=88, method=6)
