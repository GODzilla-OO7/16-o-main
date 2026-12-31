#!/usr/bin/env python3
"""
Synthesises the crowd and every sound effect of the 3D match. No samples. The music is in tools/music.

    python3 tools/audio/build.py              # everything
    python3 tools/audio/build.py whistle coin    # a subset (manifest is merged)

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


# ───────────────────────────── music ─────────────────────────────


# Match music: D minor pentatonic colour (D F G A C) over an 8-bar cycle, so the
# 8-bar fever layer lines up with either half of the 16-bar stems.
M_CH = [(62, 65, 69), (60, 65, 69), (62, 65, 70), (60, 64, 67), (62, 65, 69), (60, 65, 69), (62, 67, 70), (60, 64, 67)]
M_LEN = 16 * 4 * MATCH_BEAT
M_INFO = {'bpm': 60 * SR / MATCH_BEAT, 'bars': 16, 'key': 'D minor'}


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


def glitter(w, t0, t1, k, seed, notes=(86, 88, 90, 93, 98, 100, 102, 105), g=.07):
    r = np.random.default_rng(seed)
    for i in range(k):
        u = i / k
        w.add(bell(notes[min(len(notes) - 1, int(u * len(notes) * .7 + r.integers(0, 3)))], .7), (t0 + (t1 - t0) * u + r.uniform(0, .02)) * SR, g * r.uniform(.5, 1), r.uniform(-.9, .9))


# Stingers use D F G A C + open fifths, so they sit on any bar of the match loop.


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


# ───────────────────────────── export ─────────────────────────────

LOOPS = {'crowd_loop': (crowd_loop, 96), 'crowd_chant': (crowd_chant, 88)}
STEREO = {f.__name__: (f, 104) for f in (crowd_roar, crowd_cheer, crowd_ooh, crowd_groan, coins_burst, slot_win, firework, stumps)}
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
    man = json.load(open(mf)) if os.path.exists(mf) else {}     # the music in it comes from tools/music
    for name in want:
        t0 = time.time(); fn, kb, loop, mono = jobs[name]
        x, info = fn()
        assert np.isfinite(x).all(), name
        man[name] = export(name, x, kb, loop, mono, info)
        print(f'{name:15s} {len(x) / SR:6.2f}s  peak {man[name]["peak"]:6.2f} dB  {time.time() - t0:5.1f}s', flush=True)
    json.dump(man, open(mf, 'w'), indent=1)
    print('total %.2f MB' % (sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1e6))


if __name__ == '__main__':
    main()
