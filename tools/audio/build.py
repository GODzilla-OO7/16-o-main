#!/usr/bin/env python3
"""
Synthesises every music track and sound effect of the 3D match. No samples.

    python3 tools/audio/build.py              # everything
    python3 tools/audio/build.py menu coin    # a subset (manifest is merged)

Needs numpy, scipy, numba and ffmpeg. Uncompressed masters go to $AUDIO_WAV
(default /tmp/match-audio-wav), encoded files to public/audio/.

Loops: every loop is rendered on a circular buffer (tails wrap round), then
exported as  [last PAD s] + loop + [first PAD s].  The signal is periodic, so any
window of exactly one period loops without a seam, whatever encoder delay a
browser leaves in. Beat lengths are multiples of 147 samples, so one period is a
whole number of samples at both 44.1 and 48 kHz.
"""
import json, math, os, subprocess, sys, time
from functools import lru_cache
os.environ.setdefault('NUMBA_CACHE_DIR', '/tmp/numba-cache')
import numpy as np
from numba import njit
from scipy import signal
from scipy.io import wavfile

SR = 44100
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'audio')
WAV = os.environ.get('AUDIO_WAV', '/tmp/match-audio-wav')
PAD = 0.15                      # periodic padding either side of a loop, seconds
CEIL = 10 ** (-1.6 / 20)        # limiter ceiling; AAC overshoots a little
TAU = 2 * np.pi
MATCH_BEAT = 147 * 145          # 124.14 bpm
MENU_BEAT = 147 * 173           # 104.05 bpm


# ───────────────────────────── DSP core ─────────────────────────────

@njit(cache=True, fastmath=True)
def svf(x, fc, q, mode):
    """Zero-delay state variable filter, per-sample cutoff. 0 low, 1 band, 2 high."""
    y = np.empty_like(x); a = 0.0; b = 0.0; k = 1.0 / q
    for i in range(len(x)):
        g = math.tan(math.pi * min(max(fc[i], 10.0), 20000.0) / 44100.0)
        h = 1.0 / (1.0 + g * (g + k))
        v3 = x[i] - b
        v1 = h * a + g * h * v3
        v2 = b + g * v1
        a = 2 * v1 - a; b = 2 * v2 - b
        y[i] = v2 if mode == 0 else (v1 * k if mode == 1 else x[i] - k * v1 - v2)
    return y


@njit(cache=True, fastmath=True)
def blep_saw(f, ph):
    y = np.empty(len(f))
    for i in range(len(f)):
        d = f[i] / 44100.0
        ph += d
        if ph >= 1.0: ph -= 1.0
        v = 2 * ph - 1
        if ph < d:
            t = ph / d; v -= t + t - t * t - 1
        elif ph > 1 - d:
            t = (ph - 1) / d; v -= t * t + t + t + 1
        y[i] = v
    return y


@njit(cache=True, fastmath=True)
def voice_core(f0, F, B, A, breath, tilt, seed):
    """Glottal source -> 4 parallel formant resonators. F is (4, n/64+2)."""
    np.random.seed(seed)
    n = len(f0); y = np.zeros(n)
    ph = np.random.random(); lp = 0.0; lp2 = 0.0; jit = 0.0
    y1 = np.zeros(4); y2 = np.zeros(4); a1 = np.zeros(4); a2 = np.zeros(4); g = np.zeros(4)
    c = 1 - math.exp(-TAU * tilt / 44100.0)
    for i in range(n):
        if i % 64 == 0:
            j = i // 64
            jit = 0.9 * jit + 0.1 * np.random.normal() * 0.05
            for k in range(4):
                r = math.exp(-math.pi * B[k] / 44100.0)
                a1[k] = 2 * r * math.cos(TAU * F[k, j] / 44100.0); a2[k] = -r * r
                g[k] = A[k] * (1 - r)
        d = f0[i] * (1 + jit) / 44100.0
        ph += d
        if ph >= 1: ph -= 1
        v = 2 * ph - 1
        if ph < d:
            t = ph / d; v -= t + t - t * t - 1
        elif ph > 1 - d:
            t = (ph - 1) / d; v -= t * t + t + t + 1
        v += breath * np.random.normal()
        lp += c * (v - lp); lp2 += c * (lp - lp2)
        s = 0.0
        for k in range(4):
            o = g[k] * lp2 + a1[k] * y1[k] + a2[k] * y2[k]
            y2[k] = y1[k]; y1[k] = o; s += o if k % 2 == 0 else -o
        y[i] = s
    return y


@njit(cache=True, fastmath=True)
def follow(x, att, rel):
    y = np.empty_like(x); e = 0.0
    a = math.exp(-1 / (att * 44100)); r = math.exp(-1 / (rel * 44100))
    for i in range(len(x)):
        c = a if x[i] > e else r
        e = c * e + (1 - c) * x[i]; y[i] = e
    return y


@njit(cache=True, fastmath=True)
def release(g, rel):
    """Gain reduction: instant down, exponential up."""
    y = np.empty_like(g); s = 1.0; r = math.exp(-1 / (rel * 44100))
    for i in range(len(g)):
        s = g[i] if g[i] < s else 1 - (1 - s) * r
        if s > g[i]: s = g[i]
        y[i] = s
    return y


def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def db(x): return 10 ** (x / 20)
def N(sec): return int(round(sec * SR))
def T(n): return np.arange(n) / SR
def const(n, v): return np.full(n, float(v))
def st(x): return x if x.ndim == 2 else np.stack([x, x], 1)
def fade(x, a=0.0, r=0.0):
    x = x.copy(); na, nr = N(a), N(r)
    w = lambda n: 0.5 - 0.5 * np.cos(np.pi * (np.arange(n) + 0.5) / n)
    e = np.ones(len(x))
    if na: e[:na] *= w(na)
    if nr: e[-nr:] *= w(nr)[::-1]
    return (x.T * e).T


def filt(x, kind, f, order=2):
    return signal.sosfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x, axis=0)


def lpf(x, f, o=2): return filt(x, 'low', f, o)
def hpf(x, f, o=2): return filt(x, 'high', f, o)
def bpf(x, a, b, o=1): return filt(x, 'band', (a, b), o)


def modes(freqs, amps, decays, dur, rng=None, bend=0.0, bt=0.02):
    t = T(N(dur)); y = np.zeros(len(t))
    for f, a, d in zip(freqs, amps, decays):
        if f > 19000: continue
        p = rng.uniform(0, TAU) if rng is not None else 0
        warp = t + bend * bt * (1 - np.exp(-t / bt))
        y += a * np.exp(-t / d) * np.sin(TAU * f * warp + p)
    return fade(y, 0.0004, min(0.01, dur / 4))


def nz(rng, dur): return rng.standard_normal(N(dur))
def dec(n, d): return np.exp(-T(n) / d)


class Bus:
    """Stereo mix buffer. Loops wrap events and tails."""
    def __init__(s, n, loop=False):
        s.b = np.zeros((n, 2)); s.n = n; s.loop = loop

    def add(s, x, at, gain=1.0, pan=0.0):
        at = int(round(at)); x = st(x)
        th = (pan + 1) * np.pi / 4
        x = x * (gain * np.array([np.cos(th), np.sin(th)]) * 1.41421356)
        if s.loop:
            at %= s.n
            while len(x):
                k = min(len(x), s.n - at)
                s.b[at:at + k] += x[:k]; x = x[k:]; at = 0
        else:
            if at < 0: x = x[-at:]; at = 0
            k = min(len(x), s.n - at)
            if k > 0: s.b[at:at + k] += x[:k]
        return s


def periodic(fn, x, loop):
    """Run a stateful process so that a loop stays a loop."""
    if not loop: return fn(x)
    n = len(x); p = min(n, 6 * SR)
    return fn(np.concatenate([x[-p:], x, x[:SR // 2]]))[p:p + n]


@lru_cache(None)
def ir(dur, seed, bright, pre):
    rng = np.random.default_rng(seed); n = N(dur); t = T(n)
    out = np.zeros((n, 2))
    edges = [120, 300, 700, 1500, 3200, 6500, 11000]
    for i in range(6):
        d = dur / 6.9 * [1.0, 1.1, 1.0, .8, .55 * bright, .32 * bright][i]
        b = signal.butter(2, (edges[i], edges[i + 1]), 'band', fs=SR, output='sos')
        out += signal.sosfilt(b, rng.standard_normal((n, 2)), axis=0) * np.exp(-t / d)[:, None]
    out[:N(0.012)] *= np.linspace(0, 1, N(0.012))[:, None]
    p = N(pre); out = np.concatenate([np.zeros((p, 2)), out])
    for _ in range(9):
        out[rng.integers(p // 2 + 1, p + N(0.07)), rng.integers(0, 2)] += rng.choice([-1, 1]) * 6
    return out / np.sqrt((out ** 2).sum(0).mean())


def verb(x, loop, dur=1.8, seed=1, bright=1.0, pre=0.018):
    h = ir(dur, seed, bright, pre)
    if loop:
        n = len(x); hh = np.zeros((n, 2))
        for i in range(0, len(h), n): hh[:len(h[i:i + n])] += h[i:i + n]
        return np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(hh, axis=0), n, axis=0)
    return signal.fftconvolve(x, h, axes=0)[:len(x)]


def delay(x, d, fb, loop, taps=5, damp=4500):
    """Ping-pong echo."""
    y = np.zeros_like(x); src = periodic(lambda v: hpf(lpf(v, damp), 250), x, loop)
    for i in range(1, taps + 1):
        s = np.roll(src, d * i, 0)
        if not loop: s[:min(d * i, len(s))] = 0
        if i % 2: s = s[:, ::-1]
        y += s * fb ** i
    return y


def limiter(x, ceil=CEIL, rel=0.09, look=0.004):
    pk = np.abs(signal.resample_poly(x, 2, 1, axis=0)).reshape(-1, 2, 2).max(axis=(1, 2))[:len(x)]
    g = np.minimum(1, ceil / np.maximum(pk, 1e-9))
    w = N(look)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = release(minimum_filter1d(g, 2 * w + 1), rel)
    return x * uniform_filter1d(g, w)[:, None]


def comp(x, thr=-20, ratio=2.0, att=0.02, rel=0.2):
    sc = hpf(x, 90, 1)
    e = 10 * np.log10(follow((sc ** 2).mean(1), att, rel) + 1e-10)
    return x * db(np.minimum(0, (thr - e) * (1 - 1 / ratio)))[:, None]


def kweight(x):
    x = signal.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285],
                       [1, -1.69065929318241, .73248077421585], x, axis=0)
    return signal.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], x, axis=0)


def lufs(x):
    """BS.1770 integrated loudness (48 kHz coefficients; close enough to steer by)."""
    k = kweight(st(x)); w, h = N(.4), N(.1)
    if len(k) < w: k = np.concatenate([k, np.zeros((w - len(k), 2))])
    p = np.array([(k[i:i + w] ** 2).mean(0).sum() for i in range(0, len(k) - w + 1, h)])
    L = -0.691 + 10 * np.log10(p + 1e-12)
    p2 = p[L > -70]
    if not len(p2): return -99.0
    r = -0.691 + 10 * np.log10(p2.mean()) - 10
    return -0.691 + 10 * np.log10(p[L > r].mean())


def master(x, loop, target, glue=True, low=-4.0):
    """Rumble filter, low shelf (keeps the subs from eating the headroom), glue, limit to LUFS."""
    x = periodic(lambda v: hpf(v, 28), x, loop)
    x = periodic(lambda v: v - (1 - db(low)) * lpf(v, 120, 1), x, loop)
    if glue:
        x = x * db(-17 - lufs(x))
        x = periodic(lambda v: comp(v, -19, 1.8), x, loop)
    for _ in range(4):
        y = periodic(limiter, x * db(target - lufs(x)), loop)
        e = target - lufs(y)
        if abs(e) < .15: break
        x = y * db(e)
    return y - y.mean(0)


# ───────────────────────────── instruments ─────────────────────────────

@lru_cache(None)
def sitar(m, dur, bend=(), bright=1.0, seed=0):
    """Plucked string with a delayed harmonic bloom (buzzing bridge) and pitch bends.
    bend: ((time s, semitone offset), ...) interpolated smoothly."""
    n = N(dur); t = T(n); rng = np.random.default_rng(seed + m)
    b = np.zeros(n)
    if bend:
        bt, bv = zip(*bend); b = np.interp(t, bt, bv)
        w = N(.03); b = np.convolve(np.pad(b, w, 'edge'), np.hanning(w) / np.hanning(w).sum(), 'same')[w:-w]
    out = np.zeros((n, 2)); f = hz(m)
    for ch, det in ((0, -2.5), (1, 2.5)):
        ph = TAU * np.cumsum(f * 2 ** ((b + det / 100) / 12)) / SR
        for h in range(1, min(26, int(15000 / f)) + 1):
            a = abs(np.sin(np.pi * h * .17)) / h ** (1.05 / bright) + .03 / h
            d = 1.1 / (1 + .16 * h)
            e = np.exp(-t / d)
            if h > 3: e = e * (.45 + 1.3 * np.exp(-((t - .012 * h) / (.05 + .006 * h)) ** 2))
            out[:, ch] += a * e * np.sin(h * (1 + .00004 * h * h) * ph + rng.uniform(0, TAU))
    pick = bpf(nz(rng, .02), 1800, 7000) * dec(N(.02), .004)
    out[:len(pick)] += pick[:, None] * .5
    return fade(out, .0015, min(.08, dur / 3))


@lru_cache(None)
def flute(m, dur, prev=None, vib=.18, seed=0):
    """Bamboo-flute lead: glide in from the previous note, breath, late vibrato."""
    n = N(dur); t = T(n); rng = np.random.default_rng(seed + m)
    p = const(n, m) + vib * np.sin(TAU * 5.2 * t) * np.clip((t - .18) / .3, 0, 1)
    p += ((prev - m) if prev is not None else -.7) * np.exp(-t / .028)
    ph = TAU * np.cumsum(hz(p)) / SR
    y = sum(a * np.sin(h * ph) for h, a in ((1, 1), (2, .42), (3, .2), (4, .07), (5, .03)))
    br = svf(rng.standard_normal(n), hz(p) * 2, 2.5, 1) * .35 + hpf(rng.standard_normal(n), 3500) * .025
    y = y * (1 + .1 * np.sin(TAU * 5.2 * t + 1)) + br * (.35 + .8 * np.exp(-t / .05))
    return fade(y, .035, min(.09, dur / 3)) * .6


def saws(fr, n, cents, rng, scoop=None):
    """Detuned stack, alternate voices left/right."""
    o = np.zeros((n, 2)); s = np.ones(n) if scoop is None else scoop
    k = len(cents)
    for i, c in enumerate(cents):
        v = blep_saw(fr * 2 ** (c / 1200) * s, rng.random())
        pan = 0 if k == 1 else (i / (k - 1) * 2 - 1) * (.9 if i % 2 else -.9)
        o[:, 0] += v * np.sqrt(.5 - .5 * pan); o[:, 1] += v * np.sqrt(.5 + .5 * pan)
    return o / np.sqrt(k)


def fsvf(x, fc, q=.7, mode=0): return np.stack([svf(x[:, c].copy(), fc, q, mode) for c in (0, 1)], 1)


@lru_cache(None)
def brass(m, dur, vel=1.0, seed=0, swell=False):
    n = N(dur + .12); t = T(n); rng = np.random.default_rng(seed + m)
    sc = 2 ** ((-.8 * np.exp(-t / .022) + .07 * np.sin(TAU * 5 * t) * np.clip((t - .25) / .3, 0, 1)) / 12)
    x = saws(hz(m), n, (-9, -4, 0, 5, 10), rng, sc)
    if swell: e = np.clip(t / dur, 0, 1) ** 1.6
    else: e = (1 - np.exp(-t / .018)) * (.62 + .38 * np.exp(-t / .16))
    rel = np.where(t > dur, np.exp(-(t - dur) / .035), 1)
    fc = 260 + hz(m) * 1.2 + (1500 + 4200 * vel) * e * rel
    x = fsvf(fsvf(x, fc, .6), fc * 1.3, .9)
    x = x + bpf(x, 900, 1700) * .5
    return fade(np.tanh(x * 1.5 * e[:, None]) * rel[:, None], .002, .02) * (.35 + .65 * vel)


@lru_cache(None)
def string(m, dur, vel=1.0, seed=0):
    """Short bowed note for the ostinato."""
    n = N(dur + .1); t = T(n); rng = np.random.default_rng(seed + m * 7)
    x = saws(hz(m), n, (-13, -6, 1, 7, 12), rng)
    x += (bpf(rng.standard_normal(n), 1500, 5000) * np.exp(-t / .03) * .35)[:, None]
    e = (1 - np.exp(-t / .009)) * np.exp(-t / (dur * .75))
    x = fsvf(x, 900 + 3600 * vel * np.exp(-t / .07) + hz(m), .8)
    x = x + bpf(x, 380, 620) * .3 + bpf(x, 2200, 3200) * .35
    return fade(hpf(x, 130) * e[:, None], .001, .03) * vel


@lru_cache(None)
def pad(m, dur, lo=700, hi=1500, seed=0, att=.35, rel=.7):
    n = N(dur + rel); t = T(n); rng = np.random.default_rng(seed + m * 3)
    x = saws(hz(m), n, (-14, -8, -3, 3, 8, 13), rng)
    fc = lo + (hi - lo) * (.5 - .5 * np.cos(TAU * t / (dur * 2 + .01)))
    x = fsvf(x, fc, .6) + (.25 * np.sin(TAU * hz(m) * t))[:, None]
    return fade(x, att, rel)


@lru_cache(None)
def pluck(m, dur=.35, bright=1.0, seed=0):
    n = N(dur); t = T(n); rng = np.random.default_rng(seed + m)
    x = saws(hz(m), n, (-7, 0, 7), rng)
    x = fsvf(x, hz(m) + 5200 * bright * np.exp(-t / .045) + 250, 1.4)
    return fade(x * np.exp(-t / (dur * .35))[:, None], .001, .02)


@lru_cache(None)
def bass(m, dur, vel=1.0, drive=1.0, slide=0.0):
    """Sub sine with enough grit in the 150-600 Hz range to survive phone speakers."""
    n = N(dur + .03); t = T(n)
    f = hz(m + slide * np.exp(-t / .05))
    ph = TAU * np.cumsum(f) / SR
    sub = np.sin(ph)
    s = svf(blep_saw(f, .5), 180 + 1300 * vel * np.exp(-t / .1), 1.1, 0)
    x = np.tanh((sub * 1.0 + s * .55 * drive) * 1.5) * .75
    return fade(x * (.75 + .25 * np.exp(-t / .12)), .004, .03) * vel


@lru_cache(None)
def bell(m, dur=1.2, seed=0):
    n = N(dur); t = T(n); f = hz(m)
    y = sum(a * np.exp(-t / d) * np.sin(TAU * f * r * t)
            for r, a, d in ((1, 1, .5), (2.0, .5, .35), (3.01, .28, .18), (4.2, .2, .1), (6.8, .12, .05), (9.1, .06, .03))
            if f * r < 18000)
    return fade(y, .001, .05) * .5


# percussion: v = variation index, so repeated strokes never match exactly

def _r(k, v): return np.random.default_rng(1000 * k + v)


@lru_cache(None)
def dhol_bass(v=0, vel=1.0):
    r = _r(1, v); n = N(.5); t = T(n); u = r.uniform(.99, 1.01)
    ph = TAU * np.cumsum(u * (73.4 + 22 * np.exp(-t / .06) + 90 * np.exp(-t / .009))) / SR
    y = np.sin(ph) * np.exp(-t / .17) + .4 * np.sin(1.5 * ph + 1) * np.exp(-t / .07) + .22 * np.sin(2.3 * ph) * np.exp(-t / .04)
    y += bpf(r.standard_normal(n), 500, 2200) * np.exp(-t / .007) * 1.1
    return fade(np.tanh(y * 1.7 * (.6 + .4 * vel)), .0006, .06) * vel


@lru_cache(None)
def dhol_treb(v=0, vel=1.0):
    r = _r(2, v); u = r.uniform(.993, 1.007)
    y = modes([u * f for f in (295, 589, 884, 1172, 1755, 2390)], (.8, .7, .5, .45, .3, .2), (.05, .045, .034, .026, .018, .012), .2, r, .1)
    n = len(y)
    y += bpf(r.standard_normal(n), 1700, 6500) * dec(n, .012) * 1.0 + hpf(r.standard_normal(n), 5000) * dec(n, .003) * .7
    return np.tanh(y * 1.3 * (.5 + .5 * vel)) * vel


@lru_cache(None)
def tabla_na(v=0, vel=1.0, m=62):
    r = _r(3, v); f = hz(m) * r.uniform(.998, 1.002)
    y = modes([f, 2 * f, 3 * f, 4.02 * f, 5.05 * f, 7.1 * f], (.25, 1, .75, .35, .3, .15), (.16, .2, .15, .09, .05, .02), .5, r)
    n = len(y)
    return fade(y + bpf(r.standard_normal(n), 2500, 8000) * dec(n, .005) * .9, 0, .05) * .6 * vel


@lru_cache(None)
def tabla_ge(v=0, vel=1.0):
    r = _r(4, v); n = N(.5); t = T(n)
    f = 73.4 + 34 * (1 - np.exp(-t / .07)) * np.exp(-t / .25) + 60 * np.exp(-t / .006)
    ph = TAU * np.cumsum(f) / SR
    y = np.sin(ph) + .35 * np.sin(2 * ph) + .12 * np.sin(3 * ph)
    y = y * np.exp(-t / .19) + lpf(r.standard_normal(n), 900) * np.exp(-t / .01)
    return fade(np.tanh(y * 1.3), .001, .08) * .8 * vel


@lru_cache(None)
def tabla_ke(v=0, vel=1.0):
    r = _r(5, v); n = N(.09)
    return fade(bpf(r.standard_normal(n), 500, 3200) * dec(n, .013), .0008, .02) * 1.2 * vel


@lru_cache(None)
def kick(v=0, vel=1.0, soft=False):
    r = _r(6, v); n = N(.42); t = T(n)
    ph = TAU * np.cumsum(55 + 55 * np.exp(-t / .03) + (0 if soft else 220) * np.exp(-t / .006)) / SR
    y = np.sin(ph) * np.exp(-t / .15)
    y = np.tanh(y * (1.1 if soft else 2.2))
    if not soft: y += bpf(r.standard_normal(n), 1500, 5000) * np.exp(-t / .004) * .35
    return fade(y, .001, .06) * vel


@lru_cache(None)
def clap(v=0, vel=1.0):
    """A handful of people, not a drum machine."""
    r = _r(7, v); o = Bus(N(.32))
    for _ in range(9):
        n = N(.09); f = r.uniform(950, 2100)
        y = bpf(r.standard_normal(n), f * .7, f * 1.6) * dec(n, r.uniform(.008, .02)) + hpf(r.standard_normal(n), 4000) * dec(n, .003) * .3
        o.add(fade(y, .0005, .02), abs(r.normal(0, .009)) * SR, r.uniform(.4, 1), r.uniform(-.8, .8))
    n = o.n
    o.b += bpf(r.standard_normal((n, 2)), 900, 3500) * dec(n, .05)[:, None] * .3
    return fade(o.b, 0, .05) * .6 * vel


@lru_cache(None)
def shaker(v=0, vel=1.0, long=False):
    r = _r(8, v); d = .1 if long else .055; n = N(d)
    e = np.sin(np.pi * np.linspace(0, 1, n) ** .55) ** 2
    return bpf(r.standard_normal(n), 4800, 12000) * e * .55 * vel


@lru_cache(None)
def manjira(v=0, vel=1.0, open=True):
    """Tiny hand cymbals."""
    r = _r(9, v); d = .32 if open else .05
    fs = np.array([2930, 4270, 5310, 6480, 7930, 9350, 11200]) * r.uniform(.997, 1.003)
    y = modes(list(fs) + list(fs * 1.0035), [.6, 1, .7, .7, .5, .4, .3] * 2, [d, d * .8, d * .7, d * .55, d * .4, d * .3, d * .2] * 2, d * 3, r)
    return y * .22 * vel


@lru_cache(None)
def crash(v=0, dur=2.2, vel=1.0):
    r = _r(10, v); n = N(dur); t = T(n)
    y = np.stack([sum(bpf(r.standard_normal(n), a, b) * np.exp(-t / (d * dur / 2)) * g
                      for a, b, d, g in ((900, 2500, .25, .5), (2500, 6000, .5, .8), (6000, 14000, .4, .8))) for _ in (0, 1)], 1)
    return fade(y, .001, dur * .3) * .6 * vel


@lru_cache(None)
def boom(v=0, dur=1.6, vel=1.0):
    """Cinematic low hit."""
    r = _r(11, v); n = N(dur); t = T(n)
    ph = TAU * np.cumsum(36.7 + 55 * np.exp(-t / .07) + 90 * np.exp(-t / .012)) / SR
    y = np.sin(ph) * np.exp(-t / (dur * .27)) * 1.4 + .4 * np.sin(2.1 * ph) * np.exp(-t / .12)
    y += lpf(r.standard_normal(n), 500) * np.exp(-t / .12) * 2.4 + bpf(r.standard_normal(n), 800, 4000) * np.exp(-t / .02) * .8
    return fade(np.tanh(y * 1.4), .001, dur * .3) * vel


@lru_cache(None)
def riser(dur, v=0, lo=300, hi=7000, tone=0):
    """Ends exactly at dur."""
    r = _r(12, v); n = N(dur); u = np.linspace(0, 1, n)
    fc = lo * (hi / lo) ** (u ** 1.3)
    x = np.stack([svf(r.standard_normal(n), fc, 1.6, 1) for _ in (0, 1)], 1)
    if tone:
        x += saws(hz(tone), n, (-15, -5, 5, 15), r, 2 ** (u ** 1.5)) @ np.eye(2) * .22
    trem = 1 - .4 * u * (.5 + .5 * np.sin(TAU * np.cumsum(5 + 13 * u) / SR))
    return fade(x * (u ** 2.2 * trem)[:, None], .01, .006)


def pump(n, beat, depth, loop_beats=1, rel=.16):
    """Sidechain curve: dips on each beat."""
    p = np.arange(n) % (beat * loop_beats)
    return (1 - depth * np.exp(-p / (rel * SR)) * (1 - np.exp(-p / 90)))[:, None]


def grid(beat, swing=.0):
    """Sample position of a 16th, with swing on the off 16ths."""
    return lambda bar, s: (bar * 4 + (s // 2) * .5 + (s % 2) * (.25 + swing * .25)) * beat


def hits(pat):
    """'X' accent, 'x' normal, 'o' ghost."""
    return [(i, {'X': 1., 'x': .72, 'o': .4}[c]) for i, c in enumerate(pat.replace(' ', '')) if c in 'Xxo']


def human(rng, ms=3.0): return rng.normal(0, ms / 1000 * SR)


# ───────────────────────────── music ─────────────────────────────

D_CH = {'D': (50, 57, 62, 66, 69), 'D/F#': (54, 57, 62, 66, 69), 'G': (43, 59, 62, 67, 69), 'A': (45, 57, 61, 64, 69),
        'Bm': (47, 59, 62, 66, 69), 'F#m': (42, 57, 61, 66, 69), 'D/A': (45, 57, 62, 66, 69), 'Asus': (45, 57, 62, 64, 69)}


def menu():
    """16 bars, D major, melody on the five notes D E F# A C# (a Hamsadhwani colour)."""
    B = MENU_BEAT; bars = 16; n = bars * 4 * B; g = grid(B, .14)
    r = np.random.default_rng(7)
    drum, perc, low, pads, lead, br = (Bus(n, True) for _ in range(6))
    ch = 'D D/F# G A Bm G D/A A G A F#m Bm G A D Asus'.split()

    A5 = [  # (bar, beat, length, note)
        (0, 0, .75, 69), (0, .75, .75, 74), (0, 1.5, .5, 76), (0, 2, 1.5, 78), (0, 3.5, .5, 76),
        (1, 0, .75, 74), (1, .75, .75, 76), (1, 1.5, .5, 73), (1, 2, 1.5, 69), (1, 3.5, .5, 69),
        (2, 0, .75, 74), (2, .75, .25, 76), (2, 1, 1, 78), (2, 2, 1, 81), (2, 3, .5, 78), (2, 3.5, .5, 76),
        (3, 0, 1.5, 76), (3, 1.5, .5, 73), (3, 2, 2, 76),
        (4, 0, .75, 78), (4, .75, .75, 81), (4, 1.5, .5, 78), (4, 2, .5, 76), (4, 2.5, 1, 74), (4, 3.5, .5, 69),
        (5, 0, 1, 74), (5, 1, .5, 76), (5, 1.5, .5, 74), (5, 2, 1, 69), (5, 3, .5, 74), (5, 3.5, .5, 76),
        (6, 0, 1.5, 78), (6, 1.5, .5, 76), (6, 2, 1, 74), (6, 3, 1, 76),
        (7, 0, .5, 73), (7, .5, .5, 76), (7, 1, 3, 81)]
    B5 = [
        (8, 0, 1.5, 74), (8, 1.5, .5, 78), (8, 2, 2, 81),
        (9, 0, .75, 85), (9, .75, .75, 81), (9, 1.5, .5, 76), (9, 2, 1, 76), (9, 3, .5, 78), (9, 3.5, .5, 76),
        (10, 0, 1.5, 73), (10, 1.5, .5, 76), (10, 2, 1.5, 78), (10, 3.5, .5, 81),
        (11, 0, 1, 78), (11, 1, .5, 76), (11, 1.5, 2, 74), (11, 3.5, .5, 78),
        (12, 0, .75, 81), (12, .75, .75, 81), (12, 1.5, .5, 78), (12, 2, 1, 74), (12, 3, .5, 76), (12, 3.5, .5, 78),
        (13, 0, .75, 76), (13, .75, .75, 81), (13, 1.5, .5, 85), (13, 2, 1, 85), (13, 3, 1, 81),
        (14, 0, 2, 86), (14, 2, .5, 81), (14, 2.5, .5, 78), (14, 3, .5, 76), (14, 3.5, .5, 78),
        (15, 0, 1.5, 74), (15, 1.5, .5, 73), (15, 2, 1, 76), (15, 3, .5, 69), (15, 3.5, .5, 73)]
    prev = 73
    for i, (b, t, l, m) in enumerate(A5 + B5):
        d = l * B / SR; at = (b * 4 + t) * B
        # slide up into long notes, small upper turn when they ring on
        bend = ((0, 0),)
        if l >= 1: bend = ((0, -2), (.05, -2), (.11, 0), (d * .55, 0), (d * .6, .5), (d * .68, 0))
        lead.add(sitar(m, max(d * 1.25, .45), bend, 1.0 + .1 * (i % 3)), at + human(r, 2), .30 if b < 8 else .22, -.12)
        if l <= .75 or b >= 8: lead.add(sitar(m - 12, max(d, .4), (), .9, 5), at + human(r, 4), .13, .3)
        if b >= 8: lead.add(flute(m, d * .98, prev), at, .20, .12)
        elif b in (3, 7) and l >= 2: lead.add(flute(m, d * .98, prev), at, .12, .2)
        prev = m
    # santoor-like sparkle answering the melody
    for b in range(16):
        tones = [x + 12 for x in D_CH[ch[b]][1:]]
        for s in (2, 5, 8, 11, 14) if b < 8 else range(0, 16, 2):
            lead.add(pluck(tones[(s * 3 + b) % 4], .4, .55), g(b, s), .07, .7 * (-1) ** s)

    for b, c in enumerate(ch):
        v = D_CH[c]; L = 4 * B / SR
        for i, m in enumerate(v[1:]): pads.add(pad(m, L, 600, 1500 + 60 * b), b * 4 * B, .085, (i - 1.5) * .35)
        root = v[0] if v[0] <= 47 else v[0] - 12
        for s, l, o in ((0, 1.4, 0), (6, .5, 0), (8, .9, 0), (12, .45, 7 if b % 2 else 12), (14, .45, 0)):
            low.add(bass(root + o if root + o < 55 else root, l * B / SR, .95 if s == 0 else .75, 1.0, -5 if s == 0 and b % 4 == 0 else 0), g(b, s), .36)
        # brass: short proud answers in A, sustained harmony in B
        top = v[2:]
        if b < 8:
            pat = ((0, .3), (3, .3), (6, .45)) if b % 2 == 0 else ((10, .22), (12, .22), (14, .4))
            for s, l in pat:
                for i, m in enumerate(top): br.add(brass(m, l * B / SR * 1.3, .75, i), g(b, s), .085, (i - 1) * .5)
        else:
            for s, l in ((0, 1.3), (6, .35), (8, 1.6)) + (((14, .4),) if b % 2 else ()):
                for i, m in enumerate(top): br.add(brass(m, l * B / SR, .9, i), g(b, s), .085, (i - 1) * .5)
        br.add(brass(root + 12, 1.2 * B / SR, .7, 9), g(b, 0), .10)
    for m in (57, 64, 69): br.add(brass(m, 2 * B / SR, .95, 3, True), (15 * 4 + 2) * B, .08)

    for b in range(16):
        big = b >= 8; fill = b % 4 == 3
        bp = 'X..x..X...x.x...' if not fill else 'X..x..X.x.x.xxX.'
        tp = 'o.x.x.xoo.x.x.xo' if not fill else 'o.x.x.xox.xxxxXx'
        for s, v in hits(bp): drum.add(dhol_bass((b * 5 + s) % 6, v), g(b, s) + human(r), .42, -.12)
        for s, v in hits(tp): drum.add(dhol_treb((b * 3 + s) % 7, v), g(b, s) + human(r), .23 if big else .18, .22)
        for s, v in hits('X...X...X...X...' if big else 'X.......X.......'): drum.add(kick(s % 3, v), g(b, s), .40)
        for s, v in hits('....X.......X...'): drum.add(clap((b * 2 + s) % 5, v), g(b, s) + human(r, 2), .38 if big else .28)
        for s, v in hits('x.oox.o.x.oox.oo'):
            perc.add((tabla_na if s % 4 == 0 or s == 6 else tabla_ke)((b + s) % 6, v), g(b, s) + human(r), .15, .45)
        for s, v in hits('X..o..x...x.....'): perc.add(tabla_ge((b + s) % 4, v), g(b, s) + human(r), .13, .35)
        for s in range(16): perc.add(shaker((b * 16 + s) % 9, (.9, .4, .65, .4)[s % 4], s % 4 == 0), g(b, s) + human(r), .12, -.5)
        for s, v in hits('....x.......x...' if not big else 'x...X...x...X...'): perc.add(manjira((b + s) % 4, v, s % 8 == 4), g(b, s), .16, -.35)
    for b, v in ((0, 1), (8, 1), (12, .7)): drum.add(crash(b % 3, 2.4, v), b * 4 * B, .22)
    drum.add(boom(0, 1.8), 0, .3); drum.add(boom(1, 1.8), 8 * 4 * B, .3)
    ri = riser(2 * 4 * B / SR, 1, 350, 7000); pads.add(ri, 8 * 4 * B - len(ri), .12); pads.add(ri, 16 * 4 * B - len(ri), .14)

    sc = pump(n, B, .35, 2)
    dr = periodic(lambda v: np.tanh(v * 1.25) * .85 + comp(v, -28, 5, .004, .1) * .5, drum.b, True)
    mix = (dr + perc.b + low.b * sc + pads.b * sc + lead.b + br.b
           + verb(drum.b * .14 + perc.b * .25, True, 1.5, 2) * .55
           + verb(lead.b * .32 + br.b * .5 + pads.b * .3, True, 2.6, 3, .9, .03) * .8
           + delay(lead.b, int(.75 * B), .38, True) * .5)
    return master(mix, True, -16), {'bpm': 60 * SR / B, 'bars': 16, 'key': 'D major'}


# Match music: D minor pentatonic colour (D F G A C) over an 8-bar cycle, so the
# 8-bar fever layer lines up with either half of the 16-bar stems.
M_ROOT = [38, 41, 34, 36, 38, 41, 43, 36]
M_CH = [(62, 65, 69), (60, 65, 69), (62, 65, 70), (60, 64, 67), (62, 65, 69), (60, 65, 69), (62, 67, 70), (60, 64, 67)]
M_LEN = 16 * 4 * MATCH_BEAT
M_INFO = {'bpm': 60 * SR / MATCH_BEAT, 'bars': 16, 'key': 'D minor'}


def match_base():
    B = MATCH_BEAT; n = M_LEN; g = grid(B, .1); r = np.random.default_rng(21)
    perc, low, at = Bus(n, True), Bus(n, True), Bus(n, True)
    for b in range(16):
        R = M_ROOT[b % 8]
        for s, l, o, v in ((0, .7, 0, 1), (3, .35, 0, .7), (6, .6, 0, .9), (10, .3, 12, .6), (11, .3, 0, .7), (14, .45, 7 if b % 2 else 10 if R in (38, 43) else 7, .75)):
            low.add(bass(R + o, l * B / SR, v, 1.1), g(b, s), .42)
        fill = b % 8 == 7
        for s, v in hits('X..x..x...x.x.o.'): perc.add(tabla_ge((b + s) % 5, v), g(b, s) + human(r), .26, -.2)
        for s, v in hits('o.x.x.xox.x.xoxo' if not fill else 'xoxxxoxxXxxxXxXx'):
            perc.add((tabla_na if s % 4 == 0 or s in (6, 10) else tabla_ke)((b * 3 + s) % 7, v), g(b, s) + human(r), .27, .25)
        for s in range(16): perc.add(shaker((b * 7 + s) % 9, (.9, .4, .7, .45)[s % 4], s % 4 == 2), g(b, s) + human(r, 2), .20, -.45)
        for s, v in hits('X.......x.......'): perc.add(kick(s % 3, v, True), g(b, s), .5)
        for s, v in hits('....x.......x...'): perc.add(manjira((b + s) % 4, v), g(b, s), .13, .5)
        # sparse plucked calls, one per two bars
        if b % 2 == 0:
            for s, m in (((4, 69), (6, 72), (8, 74)), ((4, 74), (7, 72), (8, 69)), ((4, 69), (6, 67), (8, 65)), ((4, 67), (6, 69), (8, 74)))[(b // 2 + b // 8) % 4]:
                at.add(sitar(m, .9, ((0, -2), (.03, -2), (.09, 0)) if s == 8 else (), .85, 3), g(b, s), .13, .1)
        for i, m in enumerate(M_CH[b % 8]): at.add(pad(m, 4 * B / SR, 380, 800, 4), b * 4 * B, .038, (i - 1) * .6)
    mix = (perc.b + low.b * pump(n, B, .25, 2) + at.b + verb(perc.b * .16 + at.b * .6, True, 1.7, 5) * .6
           + delay(at.b, int(.75 * B), .4, True) * .4)
    return master(mix, True, -19.5), M_INFO


def match_drive():
    B = MATCH_BEAT; n = M_LEN; g = grid(B, .1); r = np.random.default_rng(22)
    drum, syn, br = Bus(n, True), Bus(n, True), Bus(n, True)
    for b in range(16):
        c = M_CH[b % 8]; fill = b % 4 == 3; big = b % 8 == 7
        bp = 'X..x..X.x..x..x.' if not fill else ('X..x..X.x.x.X.X.' if not big else 'X.x.X.x.XxXxXXXX')
        tp = 'x.xxo.xxx.xxo.xx' if not fill else 'x.xxo.xxxxXxxxXx'
        for s, v in hits(bp): drum.add(dhol_bass((b * 5 + s) % 6, v), g(b, s) + human(r, 2), .44, -.15)
        for s, v in hits(tp): drum.add(dhol_treb((b * 3 + s) % 7, v), g(b, s) + human(r, 2), .24, .25)
        for s, v in hits('X...X...X...X...'): drum.add(kick(s % 3, v), g(b, s), .34)
        for s, v in hits('....X.......X...' if not fill else '....X.......X.xx'): drum.add(clap((b * 2 + s) % 5, v), g(b, s) + human(r, 2), .44)
        for s, v in hits('..x...x...x...x.'): drum.add(manjira((b + s) % 4, v, False), g(b, s), .3, -.4)
        arp = [c[0], c[1], c[2], c[0] + 12, c[2], c[1] + 12, c[0] + 12, c[2]]
        for s in range(16):
            u = (s + b * 16) / (16 * 8) % 1
            syn.add(pluck(arp[(s * 3 if b >= 8 else s) % 8] + 12 * (b >= 8 and s % 4 == 3), .3, .45 + .5 * u), g(b, s), .21 * (1 if s % 3 == 0 else .7), .65 * (-1) ** s)
        for s, l in ((0, .28), (3, .28), (6, .5)) if b % 2 == 0 else ((8, .25), (11, .25), (14, .4)):
            for i, m in enumerate(c): br.add(brass(m, l * B / SR * 1.2, .8, i), g(b, s), .10, (i - 1) * .6)
    drum.add(crash(0, 2.2), 0, .22); drum.add(crash(1, 2.0), 8 * 4 * B, .18)
    dr = periodic(lambda v: np.tanh(v * 1.3) * .8 + comp(v, -28, 5, .004, .1) * .5, drum.b, True)
    sc = pump(n, B, .5)
    mix = (dr + (syn.b + delay(syn.b, int(.75 * B), .35, True) * .5) * sc + br.b
           + verb(drum.b * .1 + syn.b * .25 * sc + br.b * .5, True, 1.6, 6) * .7)
    return master(mix, True, -18), M_INFO


def match_tension():
    B = MATCH_BEAT; n = M_LEN; g = grid(B); r = np.random.default_rng(23)
    low, s_, fx = Bus(n, True), Bus(n, True), Bus(n, True)
    for b in range(16):
        c = M_CH[b % 8]; R = M_ROOT[b % 8]; u = (b % 8) / 7
        for t, v in ((0, 1), (.36, .62), (2, 1), (2.36, .62)): low.add(kick(int(t * 9) % 3, v, True), (b * 4 + t) * B, .58)
        cell = (c[0], c[0], c[1], c[0], c[2], c[0], c[1], c[0]) if b < 8 else (c[0], c[2], c[1], c[2], c[0] + 12, c[2], c[1], c[2])
        for s in range(16):
            acc = 1. if s in (0, 3, 6, 8, 11, 14) else .55
            s_.add(string(cell[s % 8], .15, acc * (.7 + .3 * u), s % 3), g(b, s) + human(r, 3), .26, -.45)
            if s in (0, 3, 6, 8, 11, 14): s_.add(string(cell[s % 8] - 12, .18, acc, s % 3 + 5), g(b, s) + human(r, 3), .25, .45)
        # high pedal: the tonic, dead still, growing
        s_.add(pad(74, 4 * B / SR, 1200, 2600, 8, .6, .8), b * 4 * B, .018 + .02 * u, .3)
        s_.add(pad(R if R > 36 else R + 12, 4 * B / SR, 180, 420, 9), b * 4 * B, .07)
        if b % 2: 
            for k in range(8): fx.add(tabla_ke(k, .5 + .06 * k), (b * 4 + 3 + k / 8) * B, .2, .4 - k * .1)
    for half in (0, 8):
        end = (half + 8) * 4 * B
        x = riser(3 * 4 * B / SR, half, 250, 6000, 62); fx.add(x, end - len(x), .22)
        fx.add(boom(half // 8, 1.8), half * 4 * B, .4)
        x = riser(4 * B / SR, 3, 500, 5000); fx.add(x, (half + 4) * 4 * B - len(x), .16)
    mix = low.b + s_.b * pump(n, B, .2, 2) + fx.b + verb(low.b * .06 + s_.b * .55 + fx.b * .4, True, 2.2, 7, .8) * .7
    return master(mix, True, -19), M_INFO


def match_last():
    """The last over: a heartbeat, the crowd clapping in time and faster, low brass that climbs, and a drum roll into the turn."""
    B = MATCH_BEAT; n = M_LEN // 2; g = grid(B); r = np.random.default_rng(31)
    low, hi, cr = Bus(n, True), Bus(n, True), Bus(n, True)
    for b in range(8):
        c = M_CH[b]; R = M_ROOT[b]; u = b / 7
        for t, v in ((0, 1.), (.32, .7), (2, 1.), (2.32, .7)): low.add(kick(int(t * 9) % 3, v, True), (b * 4 + t) * B, .74)
        for t in ((0, 1, 2, 3) if b < 4 else (0, .5, 1, 1.5, 2, 2.5, 3, 3.5)): handclaps(cr, r, 16, lambda i, t=t: (b * 4 + t) * B / SR, .017, .05 + .035 * u)
        for s in range(16):
            if s % 4 == 0 or (b > 3 and s % 2 == 0): low.add(dhol_bass(s % 6, .55 + .3 * u), g(b, s) + human(r, 2), .3, -.12)
            hi.add(string(c[2] + 12 if s % 2 else c[0] + 12, .13, (.5 if s % 4 else .95) * (.55 + .45 * u), s % 3), g(b, s) + human(r, 2), .13, .4 * (-1) ** s)
        if b % 2 == 0: hi.add(brass(R + 12, 7.4 * B / SR, .8, b, True), b * 4 * B, .2, -.2); hi.add(brass(R + 19, 7.4 * B / SR, .7, b + 1, True), b * 4 * B, .13, .25)
    for i in range(16): low.add(dhol_treb(i % 7, .35 + .04 * i), g(7, 0) + i * B / 4, .24, .5 - i * .06)
    x = riser(4 * B / SR, 5, 300, 6500, 62); hi.add(x, n - len(x), .24); low.add(boom(1, 1.8), 0, .5)
    mix = low.b + hi.b * pump(n, B, .25, 2) + cr.b + verb(low.b * .06 + hi.b * .4 + cr.b * .5, True, 2.2, 7, .8) * .7
    return master(mix, True, -18.5), dict(M_INFO, bars=8)


def fever():
    B = MATCH_BEAT; n = M_LEN // 2; g = grid(B, .1); r = np.random.default_rng(24)
    syn, lead, dr = Bus(n, True), Bus(n, True), Bus(n, True)
    mel = [(0, 0, .75, 81), (0, .75, .75, 84), (0, 1.5, .5, 86), (0, 2, 1.25, 84), (0, 3.25, .75, 81),
           (1, 0, 1.5, 84), (1, 1.5, .5, 81), (1, 2, .75, 79), (1, 2.75, 1.25, 77),
           (2, 0, .75, 77), (2, .75, .75, 79), (2, 1.5, .5, 81), (2, 2, 1, 86), (2, 3, 1, 81),
           (3, 0, 2.5, 79), (3, 2.5, .5, 81), (3, 3, .5, 84), (3, 3.5, .5, 79),
           (4, 0, .75, 81), (4, .75, .75, 84), (4, 1.5, .5, 86), (4, 2, .75, 89), (4, 2.75, 1.25, 86),
           (5, 0, .75, 84), (5, .75, .75, 86), (5, 1.5, .5, 84), (5, 2, 2, 81),
           (6, 0, .75, 82), (6, .75, .75, 81), (6, 1.5, .5, 79), (6, 2, 1, 86), (6, 3, 1, 82),
           (7, 0, 1, 84), (7, 1, .5, 79), (7, 1.5, .5, 84), (7, 2, .5, 86), (7, 2.5, .5, 84), (7, 3, .5, 79), (7, 3.5, .5, 84)]
    prev = 79
    for i, (b, t, l, m) in enumerate(mel):
        d = l * B / SR; at = (b * 4 + t) * B
        lead.add(sitar(m, max(.5, d * 1.2), (), 1.05, 11), at, .15, -.15)
        lead.add(flute(m, d * .97, prev, .2, 3), at, .13, .15)
        lead.add(brass(m - 12, d * .92, .95, 4), at, .12)
        prev = m
    for b in range(8):
        c = M_CH[b]
        for s, l in ((0, .65), (3, .65), (6, .4), (8, .65), (11, .65), (14, .4)):
            for i, m in enumerate(c + (c[0] + 12, c[1] + 12)): 
                syn.add(pad(m, l * B / SR, 2800, 5200, 12, .006, .09), g(b, s), .062, (i - 2) * .3)
        sp = [x + 24 for x in c] + [c[0] + 36]
        for s in range(16): syn.add(bell(sp[(s * 3) % 4], .5), g(b, s), .042 * (1.3 if s % 4 == 2 else .8), .8 * (-1) ** s)
        for s, v in hits('..X...X...X...X.'): dr.add(crash(5, .22, v), g(b, s), .22, .2)
        for s, v in hits('....X.......X...'): dr.add(clap((b + s) % 5, v), g(b, s), .4)
    dr.add(crash(2, 2.4), 0, .3)
    for i, s in enumerate(range(8, 16)): dr.add(dhol_treb(i % 7, .5 + i * .07), g(7, s), .25, .5 - i * .13)
    sc = pump(n, B, .55)
    mix = syn.b * sc + lead.b + dr.b + verb(syn.b * .3 * sc + lead.b * .4 + dr.b * .1, True, 2.2, 8) * .7 + delay(lead.b, int(.75 * B), .35, True) * .4
    return master(mix, True, -18), dict(M_INFO, bars=8)


# ───────────────────────────── stingers ─────────────────────────────

def sting(fn, dur, target, wet=.35, room=2.2):
    b = Bus(N(dur)); w = Bus(N(dur)); fn(b, w)
    x = b.b + w.b + verb(w.b, False, room, 9) * wet
    return master(fade(x, 0, min(1.0, dur * .4)), False, target, False), {}


def chord(w, ms, at, dur, g=.12, vel=1., swell=False):
    for i, m in enumerate(ms): w.add(brass(m, dur, vel, i, swell), at * SR, g, (i / max(1, len(ms) - 1) - .5) * 1.2)


def glitter(w, t0, t1, k, seed, notes=(86, 88, 90, 93, 98, 100, 102, 105), g=.07):
    r = np.random.default_rng(seed)
    for i in range(k):
        u = i / k
        w.add(bell(notes[min(len(notes) - 1, int(u * len(notes) * .7 + r.integers(0, 3)))], .7), (t0 + (t1 - t0) * u + r.uniform(0, .02)) * SR, g * r.uniform(.5, 1), r.uniform(-.9, .9))


# Stingers use D F G A C + open fifths, so they sit on any bar of the match loop.
def sting_four():
    def f(b, w):
        for i, m in enumerate((69, 72, 74, 77, 79, 81)):
            w.add(sitar(m, .8, (), 1.1, 2), i * .07 * SR, .26, -.3 + i * .12); w.add(bell(m + 12, .8), i * .07 * SR, .12, .4 - i * .15)
        b.add(kick(0), 0, .6); b.add(dhol_bass(1), 0, .4)
        chord(w, (57, 62, 69, 74), .42, .9, .15); w.add(sitar(86, 1.4, ((0, -2), (.05, -2), (.12, 0)), 1.1), .42 * SR, .3)
        b.add(dhol_bass(2), .42 * SR, .6); b.add(boom(1, 1.2), .42 * SR, .4); w.add(crash(1, 1.5), .42 * SR, .28); b.add(clap(1), .42 * SR, .5)
        for i in range(4): b.add(dhol_treb(i, .8), (.14 + i * .07) * SR, .25, .3)
        glitter(w, .5, 1.3, 14, 4, (81, 84, 86, 89, 91, 93, 96, 98))
    return sting(f, 2.0, -14)


def sting_six():
    def f(b, w):
        x = riser(.55, 5, 400, 9000, 62); w.add(x, 0, .55)
        for i in range(8): b.add(dhol_treb(i % 7, .4 + .07 * i), i * .069 * SR, .3, -.5 + i * .14)
        h = .56
        b.add(boom(2, 2.6), h * SR, .95); b.add(kick(1), h * SR, .6); w.add(crash(0, 3.0), h * SR, .5); b.add(clap(2), h * SR, .6)
        chord(w, (50, 57, 62, 65, 69), h, .34, .17)
        chord(w, (48, 55, 60, 64, 72), h + .4, .34, .17)
        chord(w, (50, 57, 62, 69, 74, 81), h + .8, 1.5, .17)
        b.add(boom(3, 1.8), (h + .8) * SR, .7); w.add(crash(1, 2.4), (h + .8) * SR, .35)
        for t in (0, .2, .4, .6, .8, 1.2, 1.4, 1.6): b.add(dhol_bass(int(t * 10) % 6), (h + t) * SR, .42)
        for t in (.1, .3, .5, .7, 1.0, 1.1, 1.3, 1.5): b.add(dhol_treb(int(t * 10) % 7), (h + t) * SR, .25, .3)
        glitter(w, h + .05, h + 1.0, 26, 5, (74, 77, 79, 81, 84, 86, 89, 91, 93, 96), .10)
        glitter(w, h + 1.0, h + 2.4, 30, 6, (86, 89, 91, 93, 96, 98, 101, 103), .08)
        w.add(flute(86, 1.4, 84, .3), (h + .8) * SR, .16)
    return sting(f, 3.8, -13, .4, 2.8)


def sting_wicket():
    def f(b, w):
        b.add(boom(4, 2.4), 0, 1.0); b.add(dhol_bass(3), 0, .5); w.add(crash(2, 1.6), 0, .25)
        chord(w, (38, 45, 50, 51, 57), 0, .5, .17)
        chord(w, (37, 44, 49, 52), .55, .4, .15); chord(w, (36, 43, 48, 51), .95, 1.2, .17)
        b.add(boom(5, 1.8), .95 * SR, .7)
        n = N(1.6); t = T(n)
        w.add(fade(np.stack([svf(blep_saw(hz(62 - 14 * (t / 1.6) ** .7 + d), .1), 2200 * np.exp(-t / .8) + 200, 1, 0) for d in (-.1, .1)], 1), .01, .5), 0, .16)
        for i in range(6): b.add(tabla_ke(i, 1 - i * .12), (.55 + i * .09 + i * i * .006) * SR, .3, .3)
    return sting(f, 2.6, -14, .4, 2.6)


def sting_fifty():
    def f(b, w):
        for t, l, c in ((0, .16, (57, 62, 66, 69)), (.2, .16, (57, 62, 66, 69)), (.4, .42, (59, 62, 67, 74)), (.9, .3, (57, 61, 64, 76)), (1.25, 1.4, (50, 57, 62, 66, 69, 78))):
            chord(w, c, t, l, .16); b.add(dhol_bass(int(t * 7) % 6), t * SR, .55)
        for i, (t, m) in enumerate(((0, 69), (.2, 69), (.4, 74), (.65, 73), (.9, 76), (1.25, 78), (1.5, 81), (1.65, 86))):
            w.add(sitar(m, .9, (), 1.1), t * SR, .26); w.add(bell(m + 12, 1.0), t * SR, .1)
        for i in range(16): b.add(dhol_treb(i % 7, .5 + (i % 4 == 0) * .4), i * .1 * SR, .2, .3)
        b.add(boom(1, 2), 1.25 * SR, .7); w.add(crash(0, 2.2), 1.25 * SR, .4); b.add(clap(0), 1.25 * SR, .5)
        glitter(w, 1.3, 2.5, 26, 8)
    return sting(f, 3.3, -14, .38, 2.6)


def sting_open():
    """The broadcast opens: two calls, an answer, and the lights come up."""
    def f(b, w):
        q = .242
        w.add(riser(.5, 4, 500, 6000), 0, .2)
        for t, l, c in ((2, .8, (50, 57, 62, 65)), (3, .8, (50, 57, 62, 67)), (4, 1.8, (53, 60, 65, 69)), (6, .8, (55, 62, 67, 70)), (7, 4.4, (50, 57, 62, 69, 74))): chord(w, c, t * q, l * q, .13); b.add(boom(int(t), 1.1), t * q * SR, .42)
        for i in range(12): b.add(dhol_bass(i % 6), (2 + i / 2) * q * SR, .42, -.1); b.add(dhol_treb(i % 7, .7), (2.25 + i / 2) * q * SR, .18, .3)
        w.add(crash(1, 2.6), 7 * q * SR, .4); glitter(w, 7 * q, 7 * q + 1, 18, 12, g=.05)
    return sting(f, 3.4, -15, .4, 2.6)


def sting_win():
    def f(b, w):
        q = .29
        w.add(riser(q, 6, 600, 6000), 0, .2)
        seq = ((0, .9, (50, 57, 62, 66, 69)), (1, .9, (52, 57, 61, 64, 73)), (2, 1.8, (55, 59, 62, 67, 74)), (4, .9, (54, 57, 62, 66, 78)), (5, .9, (57, 61, 64, 69, 76)), (6, 4.5, (50, 57, 62, 66, 69, 74, 81)))
        for t, l, c in seq: chord(w, c, t * q, l * q, .14); b.add(boom(int(t), 1.2), t * q * SR, .45)
        for t, l, m in ((0, 1, 74), (1, 1, 76), (2, 1.5, 78), (3.5, .5, 74), (4, 1, 81), (5, .5, 78), (5.5, .5, 76), (6, 4, 86)):
            w.add(sitar(m, max(.6, l * q * 1.3), (), 1.1), t * q * SR, .25); w.add(flute(m, l * q, m - 2), t * q * SR, .16)
        for i in range(22):
            t = i * q / 2
            if i in (0, 3, 4, 6, 8, 10, 11, 12, 14, 15, 17, 18, 20): b.add(dhol_bass(i % 6), t * SR, .5, -.1)
            if i % 4 != 0: b.add(dhol_treb(i % 7, .8), t * SR, .24, .3)
            if i % 4 == 2: b.add(clap(i % 5), t * SR, .45)
        w.add(crash(0, 2.4), 0, .3); w.add(crash(1, 3), 6 * q * SR, .45); glitter(w, 6 * q, 6 * q + 1.7, 40, 9)
    return sting(f, 4.0, -13.5, .4, 2.8)


def sting_lose():
    def f(b, w):
        for t, l, c in ((0, .75, (50, 57, 62, 65)), (.8, .75, (48, 55, 60, 64)), (1.6, 1.8, (46, 53, 58, 62))):
            for i, m in enumerate(c): w.add(brass(m, l, .3, i), t * SR, .24, (i - 1.5) * .4); w.add(pad(m, l, 500, 900, 3, .05, .5), t * SR, .1)
            b.add(tabla_ge(1, .9), t * SR, .5); b.add(kick(0, .8, True), t * SR, .5)
        for t, l, m in ((0, .8, 77), (.4, .4, 76), (.8, .8, 72), (1.2, .4, 74), (1.6, 1.6, 70)): w.add(flute(m, l, m + 1, .3), t * SR, .26)
    return sting(f, 3.6, -17, .5, 2.8)


def sting_over():
    def f(b, w):
        # tihai: the same phrase three times, landing on the last stroke
        for k in range(3):
            for j, (fn, v) in enumerate(((tabla_na, .8), (tabla_ke, .7), (tabla_ge, 1))): b.add(fn(j + k, v), (k * .24 + j * .08) * SR, .55, -.3 + k * .3)
        b.add(dhol_bass(0, .8), .72 * SR, .5)
        for i, m in enumerate((74, 81, 86)): w.add(bell(m, 1.1), (.72 + i * .035) * SR, .3); w.add(sitar(m - 12, .8), (.72 + i * .035) * SR, .15)
    return sting(f, 1.8, -17, .3, 1.6)


# ───────────────────────────── crowd ─────────────────────────────

VOW = {'a': (780, 1180, 2550, 3500), 'A': (900, 1350, 2700, 3650), 'o': (520, 880, 2500, 3400), 'u': (360, 780, 2300, 3300),
       'e': (540, 1800, 2550, 3500), 'i': (320, 2200, 2950, 3600), 'v': (620, 1200, 2450, 3400)}


def voice(r, path, dur, f0, effort=.5, fem=None):
    """One person. path: ((u 0..1, vowel), ...), f0: ((u, multiplier), ...)."""
    n = N(dur); u = np.linspace(0, 1, n); j = np.linspace(0, 1, n // 64 + 2)
    fem = r.random() < .3 if fem is None else fem
    sc = r.normal(1.17 if fem else 1.0, .05); base = r.normal(225, 28) if fem else r.normal(135, 22)
    k = np.array([VOW[v] for _, v in path], float); ku = [a for a, _ in path]
    F = np.stack([np.interp(j, ku, k[:, i]) for i in range(4)]) * sc * r.normal(1, .04, (4, 1))
    wob = np.interp(u, np.linspace(0, 1, int(dur * 9) + 3), r.normal(1, .025, int(dur * 9) + 3))
    f = np.maximum(60, base * np.interp(u, *zip(*f0)) * wob)
    B = np.array([90, 110, 170, 260.]) * (1 + effort)
    A = np.array([1, .55 + .5 * effort, .25 + .45 * effort, .12 + .3 * effort])
    y = voice_core(f, F, B, A, .08 + .5 * effort * r.random(), 500 + 2600 * effort, int(r.integers(1 << 30)))
    return y / (np.sqrt((y ** 2).mean()) + 1e-9)


def babble(r):
    """Several mumbled syllables."""
    k = int(r.integers(3, 9)); d = k * r.uniform(.15, .24); vs = [r.choice(list('aoueiv')) for _ in range(k + 1)]
    y = voice(r, [(i / k, v) for i, v in enumerate(vs)], d, ((0, r.uniform(1, 1.35)), (.3, r.uniform(1, 1.5)), (1, r.uniform(.8, .95))), r.uniform(.1, .55))
    u = np.linspace(0, k, len(y)); lv = np.repeat(r.uniform(.4, 1, k + 1), 1)
    return fade(y * (np.sin(np.pi * (u % 1)) ** .7 * .85 + .15) * lv[np.minimum(u.astype(int), k)], .02, .05)


def handclaps(o, r, k, at, sig, g):
    bank = []
    for _ in range(24):
        n = N(.07); f = np.exp(r.uniform(np.log(700), np.log(2400)))
        bank.append(fade(bpf(r.standard_normal(n), f * .7, f * 1.5) * dec(n, r.uniform(.006, .018)), .0006, .02))
    for i in range(k): o.add(bank[r.integers(24)], (at(i) + r.normal(0, sig)) * SR, g * r.lognormal(0, .5), r.uniform(-1, 1))


def far_whistle(r, d=.6):
    n = N(d); t = T(n); f = r.uniform(1700, 2600) * (1 + .25 * np.sin(np.pi * t / d) * r.choice([1, -1])) 
    return fade(np.sin(TAU * np.cumsum(f) / SR) + bpf(r.standard_normal(n), 1800, 3000) * .1, .04, .15)


def noise_bed(n, r, loop, lo=140, hi=5200, bands=22, rate=(.4, 5), tilt=-5):
    """Speech-weighted noise in many narrow bands, each breathing by itself."""
    edges = np.geomspace(lo, hi, bands + 1); out = np.zeros((n, 2)); fr = np.fft.rfftfreq(n, 1 / SR)
    for i in range(bands):
        c = np.sqrt(edges[i] * edges[i + 1]); w = np.exp(-.5 * (np.log2(np.maximum(fr, 1) / c) / .16) ** 2)
        for ch in (0, 1):
            x = np.fft.irfft(w * (r.standard_normal(len(fr)) + 1j * r.standard_normal(len(fr))), n)
            rt = r.uniform(*rate); k = max(4, int(n / SR * rt)); p = np.exp(r.normal(0, .55, k))
            m = np.interp(np.arange(n) * k / n, np.arange(k + 1), np.append(p, p[0] if loop else p[-1]))
            oct_ = np.log2(c / 500); out[:, ch] += x / x.std() * m * db(tilt * abs(oct_) if oct_ > 0 else 2.5 * oct_)
    return out / out.std()


def space(x, loop, wet=.6, lp=5500, dur=2.4):
    """Big bowl: dull direct sound plus a long diffuse tail."""
    f = periodic(lambda v: hpf(lpf(v, lp, 1), 170), x, loop)
    f = f + periodic(lambda v: bpf(v, 1000, 3200), f, loop) * .9      # presence
    return f + verb(f, loop, dur, 12, .7, .045) * wet


def crowd_loop():
    n = 147 * 300 * 14; r = np.random.default_rng(31); o = Bus(n, True)
    bank = [babble(r) for _ in range(230)]
    for i in range(1500):
        near = r.random() < .07
        o.add(bank[i % 230], r.integers(n), (.42 if near else .1) * r.lognormal(0, .4), r.uniform(-1, 1))
    for i in range(26):   # single shouts, far off
        y = voice(r, ((0, r.choice(['e', 'a'])), (1, r.choice(['a', 'o']))), r.uniform(.3, .8), ((0, 1.5), (.3, 2.1), (1, 1.5)), .8)
        o.add(fade(y, .03, .1), r.integers(n), .22 * r.uniform(.5, 1), r.uniform(-1, 1))
    handclaps(o, r, 420, lambda i: r.uniform(0, n / SR), 0, .45)
    for i in range(3): o.add(far_whistle(r), r.integers(n), .07, r.uniform(-1, 1))
    for i in range(2):    # stadium horn, far off
        d = r.uniform(.7, 1.1); m = N(d); t = T(m); h = sum(np.sin(TAU * 226 * k * t + k) / k ** .8 for k in range(1, 9))
        o.add(fade(h, .06, .2), r.integers(n), .07, r.uniform(-.9, .9))
    x = space(o.b / o.b.std() * .1, True, .6, 6500) + space(noise_bed(n, r, True) * .026, True, .4)
    k = np.arange(n) / n * TAU      # slow swells, periodic over the loop
    x = x * (1 + .13 * np.sin(2 * k + 1) + .09 * np.sin(5 * k) + .06 * np.sin(9 * k + 2))[:, None]
    return master(x, True, -20, low=0), {}


def crowd_burst(seed, dur, k, shapes, f0s, att, hold, effort, noise, claps=0, whist=0, target=-15):
    r = np.random.default_rng(seed); n = N(dur); o = Bus(n)
    for i in range(k):
        t0 = max(0, r.gamma(2, att / 2)); d = min(dur - t0, r.uniform(*hold))
        if d < .25: continue
        y = voice(r, shapes[r.integers(len(shapes))], d, f0s[r.integers(len(f0s))], np.clip(r.normal(effort, .15), .1, 1))
        e = np.clip(np.linspace(0, d / .09, len(y)), 0, 1) * np.linspace(1, 0, len(y)) ** .55
        o.add(y * e, t0 * SR, r.lognormal(0, .45) * .06, r.uniform(-1, 1))
    t = T(n); e = (1 - np.exp(-t / att)) * np.exp(-np.maximum(0, t - dur * .35) / (dur * .25))
    x = o.b + noise_bed(n, r, False, 200, 6500, 20, (1, 9), -3.5) * e[:, None] * noise
    c = Bus(n)
    if claps: handclaps(c, r, claps, lambda i: .3 + (dur - .5) * r.beta(1.5, 1.6), 0, .16)
    for i in range(whist): c.add(far_whistle(r, r.uniform(.3, .7)), r.uniform(.2, dur - .9) * SR, .05, r.uniform(-.9, .9))
    x = space(x + c.b, False, .55, 6500, 2.2)
    return master(fade(x, .004, dur * .3), False, target, False), {}


def crowd_roar():
    return crowd_burst(41, 4.2, 330, [((0, 'e'), (.2, 'A'), (1, 'a')), ((0, 'A'), (1, 'A')), ((0, 'o'), (.3, 'A'), (1, 'o'))],
                       [((0, 1.4), (.15, 2.3), (.6, 2.1), (1, 1.5)), ((0, 1.6), (.2, 1.9), (1, 1.4))], .16, (1.4, 3.8), .85, .33, 260, 5, -13.5)


def crowd_cheer():
    return crowd_burst(42, 3.0, 170, [((0, 'e'), (.3, 'a'), (1, 'a')), ((0, 'u'), (1, 'u')), ((0, 'A'), (1, 'a'))],
                       [((0, 1.3), (.2, 1.9), (1, 1.4)), ((0, 1.6), (.4, 2.6), (1, 1.8))], .2, (.6, 2.2), .65, .2, 520, 4, -15)


def crowd_ooh():
    return crowd_burst(43, 2.2, 230, [((0, 'u'), (.35, 'o'), (1, 'u')), ((0, 'o'), (1, 'u'))],
                       [((0, 1.2), (.25, 1.75), (1, 1.1)), ((0, 1.35), (.2, 1.6), (1, 1.0))], .1, (.9, 1.8), .4, .08, 0, 0, -15.5)


def crowd_groan():
    return crowd_burst(44, 2.4, 230, [((0, 'a'), (.35, 'o'), (1, 'u')), ((0, 'o'), (1, 'o'))],
                       [((0, 1.45), (.2, 1.35), (1, .75)), ((0, 1.25), (1, .7))], .12, (1.1, 2.0), .35, .09, 0, 0, -16)


def crowd_chant():
    """4 bars at the match tempo: stamp-stamp-clap figure answered by a shout."""
    B = MATCH_BEAT; n = 16 * B; r = np.random.default_rng(45); o = Bus(n, True); v = Bus(n, True)
    for bar in range(4):
        for t, g in ((0, 1), (.75, .8), (1.5, 1), (2.5, .9), (3, 1)):
            handclaps(o, r, 90, lambda i: (bar * 4 + t) * B / SR, .014, .16 * g)
        for t in (0, 1.5): 
            for _ in range(14): o.add(lpf(dhol_bass(int(r.integers(6)), .8), 300), (bar * 4 + t) * B + r.normal(0, .012) * SR, .05, r.uniform(-.8, .8))
        if bar % 2:
            for _ in range(110):
                y = voice(r, ((0, 'e'), (.25, 'a'), (1, 'a')), r.uniform(.28, .4), ((0, 1.5), (.2, 1.9), (1, 1.4)), .75)
                v.add(fade(y, .015, .12), (bar * 4 + 3.5) * B + r.normal(0, .022) * SR, .03 * r.lognormal(0, .4), r.uniform(-1, 1))
    return master(space(o.b + v.b, True, .4, 7000, 1.5), True, -17, False), {}


# ───────────────────────────── one-shots ─────────────────────────────

def shot(x, rms=-13, rev=0.0, room=.9, ceil=CEIL):
    """Level by loudest 50 ms, limited by peak, tail faded to silence."""
    x = st(x); x = hpf(x, 35)
    if rev: x = x + verb(x, False, room, 14, .9, .012) * rev
    x = fade(x, .0003, min(.05, len(x) / SR * .25))
    p = np.convolve((x ** 2).mean(1), np.ones(N(.05)) / N(.05)).max() ** .5
    x = x * min(db(rms) / p, ceil * 1.6 / np.abs(x).max())
    return limiter(np.concatenate([x, np.zeros((N(.01), 2))]), ceil, .04, .0015), {}


def pads_(x, d): return np.concatenate([x, np.zeros(N(d))])


def bat(seed, f, a, d, click, hp, body, lp=None, dur=.5, rev=.12, rms=-8):
    r = np.random.default_rng(seed); n = N(dur)
    y = pads_(modes(f, a, d, .2, r, .15, .004), dur - .2)[:n]
    y += hpf(r.standard_normal(n), hp) * dec(n, .0022) * click
    y += bpf(r.standard_normal(n), 900, 3200) * dec(n, .006) * click * .7
    t = T(n); y += np.sin(TAU * (118 * t + .9 * (1 - np.exp(-t / .008)))) * dec(n, .03) * body
    if lp: y = lpf(y, lp)
    return shot(np.tanh(y * 1.4), rms, rev, .8)


def bat_sweet(): return bat(1, (447, 1010, 1730, 2650, 3900, 5400), (.8, 1, .95, .7, .5, .3), (.032, .024, .018, .012, .008, .005), 1.7, 3000, .9)
def bat_good(): return bat(2, (410, 900, 1520, 2300, 3300), (.9, .9, .6, .35, .2), (.034, .022, .014, .009, .006), 1.0, 2500, .9, None, .5, .11, -9.5)
def bat_edge(): return bat(3, (1480, 2720, 4350, 6100), (.4, .8, .7, .4), (.012, .010, .007, .004), .9, 4000, .06, None, .3, .1, -15)
def bat_thick(): return bat(4, (205, 390, 620, 930), (1, .8, .4, .2), (.045, .03, .02, .012), .5, 1500, 1.1, 1500, .4, .07, -11)


def ball_bounce():
    r = np.random.default_rng(5); n = N(.28); t = T(n)
    y = np.sin(TAU * (92 * t + 1.0 * (1 - np.exp(-t / .01)))) * dec(n, .028) + bpf(r.standard_normal(n), 250, 1300) * dec(n, .014) * .9
    y += hpf(r.standard_normal(n), 3000) * dec(n, .03) * .07    # turf grit
    return shot(y, -15, .05)


def stumps():
    r = np.random.default_rng(6); o = Bus(N(1.1))
    def wood(f, g, at, pan): 
        y = modes([f, f * 2.71, f * 5.2, f * 7.9], (1, .8, .5, .25), (.045, .028, .014, .007), .25, r, .1, .004)
        y += pads_(bpf(nz(r, .02), 1500, 7000) * dec(N(.02), .004), .23)[:len(y)] * .9
        o.add(y, at * SR, g, pan)
    wood(520, 1.3, 0, 0); wood(610, 1, .012, -.3); wood(465, .9, .027, .3)
    for i in range(11): wood(r.uniform(430, 900), .55 * .82 ** i, .07 + .055 * i + r.uniform(-.02, .02), r.uniform(-.6, .6))
    for at, m, g in ((.004, 1, .5), (.05, 1.12, .3), (.34, 1.05, .16), (.47, 1.18, .1)):  # bails
        o.add(modes([2350 * m, 3780 * m, 6120 * m, 8900 * m], (1, .7, .45, .2), (.16, .1, .05, .02), .6, r), at * SR, g, .3 - at)
    return shot(o.b, -13, .18)


def keeper_glove():
    r = np.random.default_rng(7); n = N(.3)
    y = bpf(r.standard_normal(n), 180, 900) * dec(n, .022) * 1.6 + bpf(r.standard_normal(n), 1200, 3800) * dec(n, .006) + np.sin(TAU * 105 * T(n)) * dec(n, .03) * .7
    return shot(y, -14.5, .1)


def catch():
    r = np.random.default_rng(8); n = N(.34); y = np.zeros(n)
    for at, g in ((0, 1), (.016, .55)):
        k = n - N(at); y[N(at):] += g * (bpf(r.standard_normal(k), 700, 2600) * dec(k, .011) + bpf(r.standard_normal(k), 150, 600) * dec(k, .025))
    return shot(y, -14, .16)


def rope():
    r = np.random.default_rng(9); n = N(.55); t = T(n)
    skid = bpf(r.standard_normal(n), 1200, 5000) * np.exp(-((t - .03) / .05) ** 2) * .5
    y = skid + modes((140, 233, 410), (1, .6, .3), (.09, .05, .03), .55, r) + bpf(r.standard_normal(n), 250, 1100) * dec(n, .03)
    return shot(y, -15, .15)


def whoosh(seed, dur, f, q, peak, rms):
    r = np.random.default_rng(seed); n = N(dur); u = np.linspace(0, 1, n)
    e = np.where(u < peak, (u / peak) ** 2.2, ((1 - u) / (1 - peak)) ** 1.8)
    fc = f[0] + (f[1] - f[0]) * e
    x = np.stack([svf(r.standard_normal(n), fc, q, 1) for _ in (0, 1)], 1)
    p = np.stack([1 - .6 * u, .4 + .6 * u], 1)
    return shot(x * e[:, None] * p, rms, .05)


def throw_whoosh(): return whoosh(10, .5, (350, 1900), 1.8, .35, -18)
def swing_whoosh(): return whoosh(11, .32, (250, 2600), 1.3, .6, -16)


def footstep():
    r = np.random.default_rng(12); n = N(.2)
    y = bpf(r.standard_normal(n), 90, 420) * dec(n, .018) * 1.4
    for at in (0, .022, .035): k = n - N(at); y[N(at):] += bpf(r.standard_normal(k), 1500, 6000) * dec(k, .008) * .22
    return shot(y, -21)


def _coin(r, m=1.0, g=1.0, dur=.7):
    f = np.array([3140, 5230, 6890, 8720, 11400]) * m
    return modes(list(f) + list(f * 1.004), (.9, 1, .6, .5, .3) * 2, (.2, .16, .1, .07, .04) * 2, dur, r) * g


def coin():
    r = np.random.default_rng(13); o = Bus(N(.8))
    o.add(_coin(r), 0, .5); o.add(_coin(r, 1.335), .07 * SR, .6)
    o.add(bell(86, .6), 0, .35); o.add(bell(91, .7), .07 * SR, .5)
    return shot(o.b, -17, .1)


def coins_burst():
    r = np.random.default_rng(14); o = Bus(N(1.9)); P = (86, 89, 91, 93, 96, 98)
    for i in range(46):
        u = i / 46; t = 1.25 * u ** .8 + r.uniform(0, .02)
        o.add(_coin(r, r.uniform(.8, 1.3), 1, .45), t * SR, .22 * r.uniform(.4, 1) * (1 - .4 * u), r.uniform(-.9, .9))
        if i % 3 == 0: o.add(bell(P[int(u * 5.9)], .6), t * SR, .22, r.uniform(-.6, .6))
    return shot(o.b, -17.5, .2, 1.4)


def combo(i):
    P = (74, 77, 79, 81, 84, 86, 89, 91); o = Bus(N(.6 + i * .06))
    for j, m in enumerate((P[i - 1], P[i], P[i - 1] + 12)):
        o.add(bell(m, .6), j * .05 * SR, .5, (j - 1) * .3); o.add(pluck(m, .3, .5 + i * .08), j * .05 * SR, .22)
    o.add(kick(0, .7), 0, .35)
    if i >= 3: o.add(pluck(P[i - 1] - 12, .4, 1), 0, .3)
    if i >= 4: glitter(o, .1, .4, 4 * (i - 2), i, (86, 89, 91, 93, 96, 98, 101), .12)
    if i == 6: o.add(crash(1, .9), .1 * SR, .3); o.add(brass(74, .3, .9), .1 * SR, .25); o.add(brass(69, .3, .9), .1 * SR, .22)
    return shot(o.b, -15.5 + i * .3, .15)


def ui_tap():
    r = np.random.default_rng(15); y = modes((880, 1760, 2990), (1, .4, .15), (.02, .012, .006), .09, r, .25, .006)
    y[:N(.004)] += hpf(nz(r, .01), 3000)[:N(.004)] * .12
    return shot(y, -21)


def ui_confirm():
    o = Bus(N(.55))
    for t, m in ((0, 81), (.075, 86)): o.add(bell(m, .45), t * SR, .5); o.add(pluck(m - 12, .25, .6), t * SR, .25)
    return shot(o.b, -18, .1)


def ui_swipe(): return whoosh(16, .2, (900, 4200), 1.6, .5, -23)


def slot_tick():
    r = np.random.default_rng(17); y = modes((1320, 2480, 4100), (1, .7, .4), (.012, .008, .005), .06, r)
    y[:N(.02)] += (bpf(nz(r, .02), 2000, 8000) * dec(N(.02), .002)) * .8
    return shot(y, -21)


def slot_win():
    o = Bus(N(2.0)); P = (74, 78, 81, 86, 90, 93)
    for i in range(18): m = P[i % 6] + (12 if i >= 12 else 0); o.add(bell(m, .5), i * .065 * SR, .4, .5 * (-1) ** i); o.add(pluck(m - 12, .2, .8), i * .065 * SR, .16)
    for m in (62, 69, 74, 78): o.add(brass(m, .6, .8), 1.17 * SR, .14)
    r = np.random.default_rng(18); o.add(crash(0, .8), 1.17 * SR, .25)
    for i in range(14): o.add(_coin(r, r.uniform(.8, 1.3), 1, .4), r.uniform(.3, 1.5) * SR, .12, r.uniform(-.8, .8))
    return shot(o.b, -16.5, .2, 1.3)


def firework():
    r = np.random.default_rng(19); o = Bus(N(2.4)); h = .5
    n = N(h); u = np.linspace(0, 1, n)
    o.add(fade(np.sin(TAU * np.cumsum(900 + 1500 * u) / SR) * .12 + svf(r.standard_normal(n), 1500 + 2500 * u, 2, 1) * .3, .1, .05), 0, .35)
    o.add(hpf(lpf(boom(6, 1.5), 3000), 70, 1), h * SR, .6)
    for i in range(110):
        t = h + .12 + r.gamma(2.2, .24); k = N(.03)
        o.add(bpf(r.standard_normal(k), 2200, 9000) * dec(k, r.uniform(.002, .006)), t * SR, 1.6 * r.uniform(.2, 1) * np.exp(-(t - h) / .8), r.uniform(-1, 1))
    return shot(o.b, -14, .4, 2.2)


def whistle():
    r = np.random.default_rng(20); o = Bus(N(1.0))
    for at, d in ((0, .16), (.24, .55)):
        n = N(d); t = T(n); trill = np.sin(TAU * 34 * t)
        f = 2870 + 95 * trill; ph = TAU * np.cumsum(f) / SR
        y = (np.sin(ph) + .5 * np.sin(1.075 * ph) + .12 * np.sin(2 * ph)) * (1 - .4 * (.5 + .5 * trill)) + bpf(r.standard_normal(n), 2200, 4200) * .3
        o.add(fade(y, .012, .05), at * SR, .5)
    return shot(o.b, -17, .15)


# ───────────────────────────── cut scenes ─────────────────────────────

@lru_cache(None)
def piano(m, dur, vel=1.0):
    """Felt piano: inharmonic partials, two detuned strings, a soft hammer."""
    n = N(dur + .4); t = T(n); f = hz(m); y = np.zeros((n, 2)); rng = np.random.default_rng(m)
    for k in range(1, 13):
        fk = f * k * math.sqrt(1 + 4e-4 * k * k)
        if fk > 9000: break
        a = vel * (1 / k ** 1.45) * (.55 + .45 * vel) ** (k - 1); d = 2.6 * (60 / max(30, m)) ** 1.6 / (1 + .32 * k)
        for c, dt in ((0, -.35), (1, .35)): y[:, c] += a * np.exp(-t / d) * np.sin(TAU * (fk * 2 ** (dt * 2 / 1200)) * t + rng.uniform(0, 6))
    y += (lpf(rng.standard_normal(n), 900) * np.exp(-t / .012) * .10 * vel)[:, None]
    return fade(lpf(y, 3800 + 2500 * vel) * .42, .003, .4)


SB = 147 * 260   # 69 bpm


def score(chords, tune, roots, pads, arp, kind, target):
    n = SB * 4 * len(chords); pn, sg, lo = Bus(n, True), Bus(n, True), Bus(n, True); r = np.random.default_rng(5); q = SB / SR
    for b, c in enumerate(chords):
        at = b * 4 * SB
        for m in c: sg.add(pad(m, 4 * q, pads[0], pads[1], m % 5, 1.0, 1.4), at, .050, ((m * 7) % 5 - 2) * .22)
        lo.add(pad(roots[b], 4 * q, 160, 380, 3, .8, 1.2), at, .16)
        for i, (k, v) in enumerate(arp):
            if k is None: continue
            pn.add(piano(c[k % len(c)] + 12 * (k // len(c)), 1.8, v), at + i * SB / 2 + human(r, 9), .42, -.15 + .1 * (i % 4))
    for t, m, d, v in tune: pn.add(piano(m, d * q + .8, v), t * SB + human(r, 8), .62, .12)
    if kind == 'dark':
        for b in range(len(chords)):
            for t, v in ((0, 1), (.32, .6), (2, 1), (2.32, .6)): lo.add(kick(b % 3, v, True), (b * 4 + t) * SB, .42)
        for b in (3, 7): x = riser(3 * q, b, 200, 2600, 50); lo.add(x, (b * 4 + 4) * SB - len(x), .10)
        lo.add(boom(1, 2.6), 0, .30)
    if kind == 'glory':
        for b, c in enumerate(chords):
            for m in c[:3]: sg.add(brass(m, 3.6 * q, .8, m % 3, True), b * 4 * SB, .075, ((m * 5) % 5 - 2) * .25)
            for t, v in ((0, 1), (2.5, .5), (3, .7)): lo.add(boom(int(t), 1.4, v), (b * 4 + t) * SB, .30)
            for i in range(8): sg.add(string(c[(i * 2) % len(c)] + 12, .26, .75 if i % 2 else 1), b * 4 * SB + i * SB / 2 + human(r, 4), .11, .4 - .1 * i)
    mix = pn.b + sg.b + lo.b + verb(pn.b * .5 + sg.b * .5 + lo.b * .06, True, 2.8, 11, .7) * .8
    return master(mix, True, target), {'bpm': 60 * SR / SB, 'bars': len(chords), 'key': 'D'}


def scene_warm():
    ch = [(62, 66, 69), (59, 62, 66, 69), (55, 59, 62, 66), (57, 62, 64), (62, 66, 69), (54, 57, 61, 66), (55, 59, 62), (57, 61, 64)]
    tune = [(0, 78, 2, .55), (2, 76, 1, .45), (3, 74, 3, .5), (6, 73, .5, .4), (6.5, 74, 1.5, .5), (8, 71, 3, .5), (11, 69, 1, .4), (12, 74, 2, .5), (14, 76, 2, .5), (16, 78, 2, .6), (18, 81, 2, .62), (20, 78, 1, .5), (21, 76, 3, .5), (24, 74, 2, .5), (26, 71, 2, .45), (28, 73, 3, .45)]
    return score(ch, tune, [38, 35, 43, 45, 38, 42, 43, 45], (420, 900), [(0, .3), (1, .22), (2, .26), (1, .2), (3, .28), (2, .2), (1, .24), (2, .18)], 'warm', -19)


def scene_dark():
    ch = [(50, 53, 57), (50, 53, 58), (50, 55, 58), (49, 52, 57), (50, 53, 57), (46, 50, 53), (43, 50, 58), (45, 49, 52)]
    tune = [(1, 65, 3, .4), (5, 64, 1, .35), (6, 62, 2, .4), (10, 70, 2, .42), (13, 69, 3, .4), (17, 65, 1, .4), (18, 64, 3, .38), (22, 58, 2, .4), (25, 62, 1, .35), (26, 61, 4, .42)]
    return score(ch, tune, [38, 38, 31, 33, 38, 34, 31, 33], (260, 620), [(None, 0), (None, 0), (0, .16), (None, 0), (None, 0), (None, 0), (1, .14), (None, 0)], 'dark', -20)


def scene_glory():
    ch = [(62, 66, 69), (59, 66, 71), (55, 62, 67), (57, 64, 69), (62, 66, 69), (58, 62, 65), (60, 64, 67), (57, 61, 69)]
    tune = [(0, 81, 1.5, .8), (1.5, 78, .5, .7), (2, 74, 2, .8), (4, 78, 1, .75), (5, 79, 1, .75), (6, 81, 2, .85), (8, 83, 2, .85), (10, 81, 1, .8), (11, 79, 1, .75), (12, 81, 4, .85), (16, 86, 2, .95), (18, 85, 1, .8), (19, 81, 1, .8), (20, 82, 2, .9), (22, 81, 1, .8), (23, 77, 1, .8), (24, 79, 2, .85), (26, 76, 2, .8), (28, 81, 4, .9)]
    return score(ch, tune, [38, 35, 31, 33, 38, 34, 36, 33], (700, 1700), [(0, .4), (2, .3), (1, .35), (2, .3), (3, .4), (2, .3), (1, .35), (2, .3)], 'glory', -16)


# ───────────────────────────── export ─────────────────────────────

LOOPS = {'menu': (menu, 116), 'match_base': (match_base, 104), 'match_drive': (match_drive, 112), 'match_tension': (match_tension, 104), 'match_last': (match_last, 104),
         'fever': (fever, 112), 'crowd_loop': (crowd_loop, 96), 'crowd_chant': (crowd_chant, 88),
         'scene_warm': (scene_warm, 88), 'scene_dark': (scene_dark, 80), 'scene_glory': (scene_glory, 104)}
STEREO = {f.__name__: (f, 104) for f in (sting_four, sting_six, sting_wicket, sting_fifty, sting_win, sting_lose, sting_over, sting_open,
          crowd_roar, crowd_cheer, crowd_ooh, crowd_groan, coins_burst, slot_win, firework, stumps)}
MONO = {f.__name__: (f, 72) for f in (bat_sweet, bat_good, bat_edge, bat_thick, ball_bounce, keeper_glove, catch, rope, throw_whoosh,
        swing_whoosh, footstep, coin, ui_tap, ui_confirm, ui_swipe, slot_tick, whistle)}
MONO.update({k: (MONO[k][0], 128) for k in ('bat_sweet', 'bat_good', 'bat_edge', 'stumps') if k in MONO})
MONO.update({f'combo_{i}': ((lambda i=i: combo(i)), 72) for i in range(1, 7)})


def decode(path, ch):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch).astype(float)


def true_peak(path, ch):
    x = signal.resample_poly(decode(path, ch), 4, 1, axis=0)
    return 20 * np.log10(np.abs(x).max() + 1e-9)


def best_seam(path, n):
    """Any window of one period loops, so wrap where the two decoded copies agree in value and slope."""
    x = decode(path, 2); p = N(PAD); lo, hi = p - N(.09), p + N(.09)
    e = x[lo - 2:hi + 2] - x[lo - 2 + n:hi + 2 + n]
    return lo + int(np.argmin(sum(np.abs(e[2 + k:len(e) - 2 + k]).max(1) for k in (-2, -1, 0, 1))))


def export(name, x, kbps, loop, mono, info):
    n = len(x); meta = {'file': name + '.m4a', 'duration': round(n / SR, 6)}
    if loop:
        p = N(PAD); x = np.concatenate([x[-p:], x, x[:p]])
    meta.update({k: (round(v, 3) if isinstance(v, float) else v) for k, v in info.items()})
    if mono: x = x.mean(1)
    tp = np.abs(signal.resample_poly(x, 4, 1, axis=0)).max()
    if tp > db(-1.2): x = x * db(-1.2) / tp
    path = os.path.join(OUT, name + '.m4a'); wav = os.path.join(WAV, name + '.wav')
    best = None
    for attempt in range(9):    # AAC overshoots transients: settle just under -1 dBFS true peak *after* decoding
        wavfile.write(wav, SR, x.astype(np.float32))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-c:a', 'aac', '-b:a', f'{kbps}k', '-aac_pns', '0', '-aac_is', '0',
                        '-movflags', '+faststart', '-map_metadata', '-1', '-fflags', '+bitexact', path], check=True)
        pk = true_peak(path, 1 if mono else 2)
        if pk <= -1.0 and (best is None or pk > best[0]): best = (pk, open(path, 'rb').read())
        if pk <= -1.0 and (pk > -1.6 or attempt == 0): break
        x = x * db((-1.25 - pk) * .8)
    pk = best[0]
    with open(path, 'wb') as f: f.write(best[1])
    if loop:    # `start` is the musical downbeat; the wrap points sit wherever the seam is quietest
        a = best_seam(path, n)
        meta.update(loop=True, start=PAD, loopStart=a / SR, loopEnd=(a + n) / SR)
    meta['peak'] = round(float(pk), 2)
    return meta


def main():
    os.makedirs(OUT, exist_ok=True); os.makedirs(WAV, exist_ok=True)
    jobs = {**{k: (*v, True, False) for k, v in LOOPS.items()}, **{k: (*v, False, False) for k, v in STEREO.items()}, **{k: (*v, False, True) for k, v in MONO.items()}}
    want = sys.argv[1:] or list(jobs)
    mf = os.path.join(OUT, 'manifest.json')
    man = json.load(open(mf)) if os.path.exists(mf) and sys.argv[1:] else {}
    for name in want:
        t0 = time.time(); fn, kb, loop, mono = jobs[name]
        x, info = fn()
        assert np.isfinite(x).all(), name
        man[name] = export(name, x, kb, loop, mono, info)
        print(f'{name:15s} {len(x) / SR:6.2f}s  peak {man[name]["peak"]:6.2f} dB  {time.time() - t0:5.1f}s', flush=True)
    json.dump({k: man[k] for k in jobs if k in man}, open(mf, 'w'), indent=1)
    print('total %.2f MB' % (sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1e6))


if __name__ == '__main__':
    main()
