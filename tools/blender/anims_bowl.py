"""Bowling actions beyond the two stock ones, and what bowlers do between balls. Right arm, travelling along +Z.
Arm angles: swing 180 is straight up, a negative abduction there takes the hand away from the head."""
from anims import *
def pace(name, ab=6, roll=8, side=-56, leap=.20, guide=176, tuck=30, fall=44, brace=0., fold=30, head=8, stiff=0.):
    """ab / roll: arm slot and lean at release. side: how side-on he lands. leap: height of the bound. guide: front arm. fold: how far he bends through."""
    keys_ = [
     (0, dict(P=[0, -.05, 0], PR=[0, 9, 0], S=[6, 6, 0], H=[0, 4], LF=[.09, .16, 4, 0, 10], RF=[-.09, -.50, -4, .25, 60], LA=[-30, 10, 80, 0], RA=[35, 10, 80, 0], C=[60, 70])),
     (.16, dict(P=[0, .02, .80], LF=[.09, .16, 4, 0, 52], RF=[-.09, .60, -8, .38, 10], LA=[70, 10, 90, 0], RA=[60, 8, 110, 0])),
     (.36, dict(P=[0, leap, 1.75], PR=[side * .68, -4, 0], S=[side * .46, -6, 0], H=[6, 2], LF=[.10, 1.35, -10, .22 + leap, 40], RF=[-.08, 1.90, -50, .04 + leap, 0], LA=[guide * .86, 12, 50, 0], RA=[70, 8, 120, 0])),
     (.52, dict(P=[-.02, -.04, 2.38], PR=[side, -10, 0], S=[side * .46, -12, 4], H=[8, 4], LF=[.12, 2.50, -8, .30 + leap * .8, 10], RF=[-.08, 2.42, -76, 0, 0], LA=[guide, 8, 12, 0], RA=[28, 14 - ab * .5, 90, 0])),
     (.64, dict(P=[0, -.08 + brace, 2.84], PR=[side * .82, -4, 0], S=[side * .32, -8, roll * .7], LF=[.08, 3.24, -4, .12, -16], RF=[-.08, 2.42, -64, 0, 26], LA=[guide * .8, 6, 10, 0], RA=[-58, 12 + ab * .4, 12, 0])),
     (.72, dict(P=[.02, -.09 + brace, 3.10], PR=[side * .25, 4, roll * .7], S=[-2, 4, roll], H=[4, head], LF=[.07, 3.44, 0, 0, 0], RF=[-.08, 2.46, -40, .02, 58], LA=[80, 8, tuck + 10, 0], RA=[-150, 4 + ab * .8, 6, 0])),
     (.80, dict(P=[.03, -.05 + brace, 3.36], PR=[22, 14, roll], S=[18, 16, roll * 1.2], H=[0, head], RF=[-.06, 2.66, -10, .16, 70], LA=[10, 16, 80, 0], RA=[-186, ab, 4, 0], C=[60, 62])),
     (.92, dict(P=[.03 + roll * .003, -.13, 3.72], PR=[fall, fold, roll * .5], S=[fall * .64, fold, 0], H=[0, -2], LF=[.07, 3.44, 6, 0, 30], RF=[-.04, 3.10, 10, .42, 70], LA=[-50, 18, 70, 0], RA=[-292, -14 - max(0, -ab) * .4, 14, 0], C=[50, 30])),
     (1.10, dict(P=[.0, -.17, 4.20], PR=[fall * .68, fold - 2, 0], S=[fall * .4, fold - 4, 0], H=[0, -8], LF=[.10, 3.62, 6, .12, 70], RF=[-.10, 4.32, 4, 0, 0], LA=[-20, 16, 70, 0], RA=[-330, -20, 40, 0])),
     (1.38, dict(P=[.0, -.10, 4.95], PR=[-4, 18, 0], S=[-4, 12, 0], H=[0, 0], LF=[.12, 5.10, 6, 0, 0], RF=[-.10, 4.42, -2, .04, 56], LA=[-10, 12, 70, 0], RA=[-330, 10, 74, 0])),
     (1.56, dict(LF=[.14, 5.34, 7, .07, 14], RF=[-.12, 4.92, -5, .08, 30])),
     (1.75, dict(P=[0, -.07, 5.40], PR=[0, 12, 0], S=[0, 10, 0], H=[0, 2], LF=[.16, 5.55, 8, 0, 0], RF=[-.14, 5.45, -8, 0, 0], LA=[20, 14, 60, 0], RA=[-340, 14, 60, 0]))]
    if stiff:   # both arms stay long: the ball goes up and round on a straight arm
        for t, d in keys_:
            if .3 < t < .75: d['LA'] = [d['LA'][0], d['LA'][1], d['LA'][2] * (1 - .92 * stiff), 0]; d['RA'] = [d['RA'][0] + {.36: 48, .52: 26}.get(t, 0) * stiff, d['RA'][1] + 6 * stiff, d['RA'][2] * (1 - .93 * stiff), 0]
    clip(name, 1.75, keys_, marks=dict(release=.80, foot=3.44, end=5.4))
pace('bowl_high', ab=9, roll=3, side=-84, leap=.17, guide=184, tuck=14, fall=54, fold=34, head=4, brace=.03)     # classic: side-on, front arm to the sky, arm past the ear
pace('bowl_sling', ab=-34, roll=-3, side=-70, leap=.12, guide=128, tuck=60, fall=60, fold=26, head=2)             # low, round arm that comes from behind the back
pace('bowl_leap', ab=2, roll=14, side=-64, leap=.33, guide=168, tuck=30, fall=38, fold=42, head=12, brace=.02)    # big bound, falls away over a braced leg
pace('bowl_stiff', ab=4, roll=5, side=-46, leap=.10, guide=150, tuck=10, fall=36, fold=26, head=4, stiff=1.)     # short run, long straight arms, ball from beside the ear
def spin(name, ab=8, roll=7, side=-56, hop=0., t=1., pivot=52, bend=18, wrist=8, step=0., guide=172, follow=-16):
    """pivot: how far the hips turn through. wrist: bend of the elbow and wrist at release. step: extra stride."""
    q = lambda d: dict(d); k = [
     (0, dict(P=[0, -.04, 0], PR=[0, 5, 0], S=[4, 4, 0], H=[0, 4], LF=[.09, .20, 4, 0, 6], RF=[-.09, -.30, -4, .10, 46], LA=[10, 10, 70, 0], RA=[30, 10, 95, 0], C=[60, 70])),
     (.30, dict(P=[0, hop, .62], PR=[side * .43, 0, 0], S=[-14, -2, 0], LF=[.09, .22, -6, 0, 50], RF=[-.08, .84, -56, .10 + hop, 0], LA=[guide * .64, 10, 60, 0], RA=[60, 10, 110 + wrist, 0])),
     (.50, dict(P=[-.02, -.04, 1.02], PR=[side, -6, 0], S=[side * .43, -8, 4], H=[8, 4], LF=[.12, 1.05, -8, .30 + hop, 10], RF=[-.08, .96, -78, 0, 0], LA=[guide, 8, 16, 0], RA=[10, 14 - ab * .5, 80 + wrist, 0])),
     (.68, dict(P=[0, -.08, 1.42], PR=[side * .71, -1, 0], S=[side * .29, -5, 5], LF=[.07, 1.72 + step * .6, -4, .05, -12], RF=[-.08, .96, -62, 0, 20], LA=[guide * .76, 6, 14, 0], RA=[-66, 12 + ab * .3, 14 + wrist, 0])),
     (.80, dict(P=[.02, -.06, 1.68], PR=[side * .11, 6, roll * .7], S=[2, 5, roll], H=[2, 8], LF=[.06, 1.84 + step, 0, 0, 0], RF=[-.08, 1.00, -34, 0, 50], LA=[60, 10, 50, 0], RA=[-142, 4 + ab * .8, 8 + wrist, 0])),
     (.90, dict(P=[.03, -.04 + hop * .3, 1.84 + step * .5], PR=[20, 11, roll], S=[16, 12, roll * 1.15], H=[0, 8], LF=[.06, 1.84 + step, 6, 0, 8], RF=[-.06, 1.20, -8, .10, 62], LA=[6, 18, 80, 0], RA=[-184, ab, 8 + wrist, 0], C=[60, 60])),
     (1.06, dict(P=[.02, -.07, 2.04 + step * .7], PR=[pivot, bend, 2], S=[pivot * .46, bend, 0], H=[0, 0], LF=[.06, 1.84 + step, 14, 0, 22], RF=[-.06, 1.80 + step * .4, 14, .22, 40], LA=[-30, 22, 80, 0], RA=[-282, follow, 26, 0], C=[50, 30])),
     (1.30, dict(P=[-.02, -.08, 2.22], PR=[pivot * .3, bend * .8, 0], S=[pivot * .15, 12, 0], LF=[.08, 1.86 + step, 14, 0, 26], RF=[-.16, 2.36, -4, 0, 0], LA=[10, 16, 70, 0], RA=[-326, 6, 60, 0])),
     (1.45, dict(LF=[.14, 2.18, 9, .07, 14])),
     (1.60, dict(P=[0, -.07, 2.34], PR=[0, 12, 0], S=[0, 10, 0], LF=[.18, 2.46, 8, 0, 0], RF=[-.16, 2.38, -8, 0, 0], LA=[24, 14, 60, 0], RA=[-338, 14, 60, 0]))]
    clip(name, 1.6 * t, [(a * t, d) for a, d in k], marks=dict(release=round(.90 * t, 4), foot=1.84 + step, end=2.34))
spin('bowl_off', ab=10, roll=3, side=-78, hop=.05, pivot=78, bend=12, wrist=2, guide=182, follow=-28)        # finger spin: up on the toes, big pivot
spin('bowl_leg', ab=-20, roll=2, side=-72, hop=.02, pivot=66, bend=24, wrist=16, guide=150, follow=-34, t=32/30)     # wrist spin: rounder arm, unhurried
spin('bowl_flat', ab=-10, roll=2, side=-34, hop=0., pivot=36, bend=14, wrist=4, step=-.10, guide=120, follow=-10, t=26/30)   # chest-on and quick through the crease
# ── Between balls ────────────────────────────────────────────────────────
WT = up(ID, LF=[.14, .15, 12, 0, 0], RF=[-.14, .11, -12, 0, 0])
BALLIN = dict(EL=[1, -.7, -.1], ER=[-1, -.7, -.1], LH=[.05, 1.13, .30], RH=[-.05, 1.15, .30], LD=[-.6, .4, .6], RD=[.6, .4, .6], LN=[-.6, .2, -.6], RN=[.6, .2, -.6])
clip('w_ball', 3.6, [(0, up(WT, H=[0, 20], **BALLIN)), (.6, dict(RH=[-.045, 1.19, .31], RD=[.5, .6, .5])), (1.1, dict(RH=[-.05, 1.12, .29], RD=[.7, .1, .7], P=[.015, -.012, 0])), (1.7, dict(RH=[-.045, 1.18, .31], RD=[.5, .6, .5], H=[8, 4])), (2.4, dict(RH=[-.05, 1.13, .30], RD=[.6, .3, .6], H=[4, 0])), (3.0, dict(H=[-4, 16], P=[-.01, -.012, 0]))], 'ik', loop=True, fps=15)   # working on the ball at the top of the mark
HIP = dict(EL=[1, .0, -.35], ER=[-1, .0, -.35], LH=[.20, 1.02, .02], RH=[-.20, 1.02, .02], LD=[-.35, -.35, .85], RD=[.35, -.35, .85], LN=[-1, 0, -.2], RN=[1, 0, -.2], C=[30, 30])
clip('w_hips', 3.0, [(0, up(WT, H=[0, 4], S=[0, 4, 0], **HIP)), (.9, dict(P=[.02, -.012, 0], H=[-8, 10])), (1.9, dict(P=[-.02, -.012, 0], H=[6, 2]))], 'ik', loop=True, fps=15)   # hands on hips, staring
clip('w_head', 2.2, [(0, up(WT, **H2(0, 1.2, .3, .2))), (.35, dict(P=[0, -.05, 0], S=[0, -8, 0], H=[0, -14], EL=[1, .3, 0], ER=[-1, .3, 0], LH=[.12, 1.80, -.02], RH=[-.12, 1.80, -.02], LD=[-.8, .5, 0], RD=[.8, .5, 0], LN=[-.3, -.9, 0], RN=[.3, -.9, 0])), (.9, dict(S=[0, -12, 0], H=[0, -22], P=[0, -.03, -.02])), (1.5, dict(S=[0, 8, 0], H=[0, 14], P=[0, -.06, 0])), (2.2, dict(S=[0, 14, 0], H=[0, 24], LH=[.12, 1.68, .10], RH=[-.12, 1.68, .10]))], 'ik', fps=20)   # so close
clip('w_clap', 1.9, [(0, up(WT, EL=[1, -.6, 0], ER=[-1, -.6, 0], LD=[-.2, .7, .7], RD=[.2, .7, .7], LN=[-1, 0, 0], RN=[1, 0, 0], LH=[.22, 1.40, .30], RH=[-.22, 1.40, .30], C=[10, 10]))] + [(.18 + i * .30, dict(LH=[.035, 1.46, .34], RH=[-.035, 1.46, .34])) for i in range(4)] + [(.32 + i * .30, dict(LH=[.17, 1.44, .32], RH=[-.17, 1.44, .32])) for i in range(4)] + [(1.9, dict(LH=[.24, 1.0, .20], RH=[-.24, 1.0, .20], LD=[0, -.6, .6], RD=[0, -.6, .6]))], 'ik', fps=20)
clip('w_kick', 2.0, [(0, up(WT, H=[0, 6])), (.35, dict(P=[.05, -.05, -.02], PR=[-6, 4, 0], RF=[-.14, -.20, -10, .12, 40], LA=[20, 20, 30, 0], RA=[-12, 20, 30, 0])), (.55, dict(P=[.06, -.05, .02], PR=[8, -2, 0], RF=[-.08, .52, -4, .10, -10], H=[0, 22], LA=[-14, 24, 30, 0], RA=[30, 18, 30, 0])), (.85, dict(P=[.0, -.03, 0], PR=[0, 3, 0], RF=[-.14, .13, -12, 0, 0], S=[0, 10, 0], H=[0, 26])), (1.3, dict(H=[-14, 22], LA=[8, 14, 20, 0], RA=[8, 14, 20, 0])), (2.0, dict(H=[0, 6], S=[0, 4, 0]))], fps=20)   # boots the turf
