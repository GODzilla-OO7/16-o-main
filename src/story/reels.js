// The films inside the stories. Each one has a place, the people in it, and shots. A shot starts its
// people moving (`go`) and says, for any second, where the camera is and where the ball is.
const S = (clip, to, yaw = 0, x = {}) => ({ t0: 0, clip, to, yaw, noLook: true, ...x }), PI = Math.PI, ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) }
const move = (clip, from, to, t1, yaw, x = {}) => ({ t0: 0, clip, from, to, t1, yaw, noLook: true, ...x }), along = (a, b, t, t1) => a + (b - a) * Math.max(0, Math.min(1, t / t1))
const cam = (P, Q, wide, tall = wide * 1.32) => ({ P, Q, f: [wide, tall] })
const B = o => [-.44 * o, 8.98]                                      // the batter's place on the big ground
const BL = o => [-.44 * o, 3.55]                                     // and on the dirt lot
const LOT = 3.4                                                      // one ball on the lot, thrown, hit and gone
const lob = (t, o) => { const k = t % LOT, h = 1.62, u = (k - .75) / (h - .75), v = k - h; return k < .75 ? null : v < 0 ? [.35 * (1 - u), 1.9 * (1 - u) + .85 * u + 1.1 * Math.sin(u * PI), -4.4 + 7.5 * u] : [-v * 4.5 * o, .85 + 9 * v - 4 * v * v, 3.1 - v * 13] }
const lotBat = (id, o, clip = 'loft') => ({ [id]: [S('b_idle', BL(o), o * PI / 2), S(clip, BL(o), o * PI / 2, { t0: 1.32, fade: .12 }), S('b_idle', BL(o), o * PI / 2, { t0: 2.57, fade: .4 })] })
const lotThrow = id => ({ [id]: [S('idle', [.35, -4.6]), S('throw', [.35, -4.6], 0, { t0: .15, fade: .2 }), S('idle', [.35, -4.6], 0, { t0: 1.5, fade: .4 })] })
const lotWide = (t, o) => cam([2.5 + Math.sin(t * .22) * .35, 1.55, 10.4 - Math.min(1.4, t * .1)], [-.35, 1.75, 0], 40, 60)
const near = (x, z, side, d, t, y = 1.44, f = 28) => cam([x + side * (d * .42) + Math.sin(t * .25) * .06, y + .05, z + d - Math.min(.35, t * .05)], [x, y, z], f, f * 1.42)
/** Running towards a camera that keeps its distance. */
const chase = (x, z, d, side, f = 34) => cam([x + side, 1.35, z + d], [x, 1.25, z], f)
const D = [24, -34]
export const REELS = {
  lot: { set: 'lot', who: { dad: 'field', me: 'bat', dev: 'field' }, shots: {
    wide: { loop: LOT, go: o => ({ ...lotThrow('dad'), ...lotBat('me', o), dev: [S('idle', [2.7, 1], -.9), S('clap', [2.7, 1], -.9, { t0: 1.72, fade: .3 }), S('idle', [2.7, 1], -.9, { t0: 3.1, fade: .3 })] }), ball: lob, at: lotWide },
    dad: { go: o => ({ dad: [S('idle', [.35, -4.6])], me: [S('b_idle', BL(o), o * PI / 2)], dev: [S('idle', [2.7, 1], -.9)] }), at: t => near(.35, -4.6, -1, 2.5, t) },
    you: { loop: LOT, go: o => ({ ...lotThrow('dad'), ...lotBat('me', o), dev: [S('idle', [2.7, 1], -.9)] }), ball: lob, at: (t, o) => cam([-.44 * o + o * 1.75, 1.4, 1.75 + Math.sin(t * .22) * .15], [-.40 * o, 1.36, 3.55], 30, 42) },
    dev: { go: o => ({ dad: [S('idle', [.35, -4.6])], me: [S('b_idle', BL(o), o * PI / 2)], dev: [S('idle', [2.7, 1], -.7)] }), at: () => cam([1.25, 1.5, 2.75], [2.7, 1.42, 1], 28, 40) } } },
  tunnel: { set: 'royal', crowd: 1, who: { me: 'bat' }, shots: {
    run: { go: () => ({ me: [move('b_run', [1, 14], [1, 62], 9, 0)] }), at: t => chase(1, along(14, 62, t, 9), 4.6, 1.5) },
    crowd: { go: () => ({ me: [move('b_run', [1, 20], [1, 64], 8, 0)] }), at: t => { const z = along(20, 64, t, 8); return cam([-13, 6.5, z - 13], [1, 1.5, z + 4], 36, 50) } },
    close: { go: () => ({ me: [move('b_walk', [1, 50], [1, 58], 7, 0)] }), at: t => near(1, along(50, 58, t, 7), 1, 1.9, t, 1.58, 26) } } },
  catch: { set: 'royal', crowd: 1, who: { dev: 'field', me: 'field', foe: 'bat' }, shots: {
    up: { go: o => ({ foe: [S('loft', B(o), o * PI / 2, { sp: .8 })], me: [S('idle', [.6, -7.4])], dev: [S('f_ready', D, -2.5)] }), ball: t => { const k = ease((t - .5) / 6); return t < .5 ? null : [D[0] * k * .55, 1 + 34 * Math.sin(k * 1.7), 8.4 + (D[1] - 8.4) * k * .55] }, at: t => cam([-2.3, .75, 13.2], [-.1 + Math.min(1.4, t * .1), 1.6 + ease(t / 4) * 1.9, 8], 46, 60) },
    under: { go: () => ({ dev: [S('shuffle', D, -2.5, { sp: .55 })] }), big: 1, ball: t => { const k = Math.min(1, t / 7); return [D[0] + 1.2 * (1 - k), 27 - 13 * k, D[1] + 3 * (1 - k)] }, at: t => cam([D[0] - 1.9, .75, D[1] + 3.6 - Math.min(1, t / 7) * .5], [D[0] + .1, 2.1, D[1]], 48, 60) },
    look: { go: () => ({ dev: [S('idle', D, 0)] }), head: t => -.75 * Math.sin(ease((t - .8) / .7) * PI / 2), at: t => cam([D[0] - .55 + t * .02, 1.7, D[1] + 1.75], [D[0], 1.6, D[1]], 24, 36) },
    drop: { go: () => ({ dev: [S('f_ready', D, 0), S('catch_high', D, 0, { t0: .9, sp: .8, fade: .2 }), S('despair', D, 0, { t0: 1.62, fade: .35 })] }), ball: t => { const f = Math.max(0, t - 1.42), k = Math.min(1, t / 1.42); return f ? [D[0] - .1 - f * .5, Math.max(.05, 1.75 - 4.2 * f * f), D[1] + .34 + f * .55] : [D[0], 7.5 - 5.7 * k * k, D[1] + .3] }, at: () => cam([D[0] - 2.1, 1.1, D[1] + 4.3], [D[0], 1.35, D[1]], 34, 48) } } },
  docks: { set: 'lot', dim: 1, who: { me: 'field', dev: 'field', sami: 'field' }, shots: {
    wide: { go: () => ({ me: [move('walk', [-.6, 7.4], [-.6, .6], 7, PI)], dev: [move('walk', [.7, 8], [.7, 1.2], 7, PI)], sami: [S('knees', [-2, -4.6])] }), at: t => cam([1.9, 1.9, 11.6 - Math.min(2.6, t * .38)], [0, 1.1, 0], 38, 54) },
    dev: { go: () => ({ dev: [S('idle', [.9, 1.2], -.35)], me: [S('idle', [-.7, .4], 1.1)], sami: [S('knees', [-2, -4.6])] }), at: t => near(.9, 1.2, -1, 1.9, t, 1.52) },
    sami: { go: () => ({ sami: [S('knees', [-2, -4.6], .3)], me: [move('jog', [.8, 3], [-1, -2.6], 4, 3.5)], dev: [S('idle', [1.6, 2], PI)] }), at: t => cam([-.75, .95, -2.35 - Math.min(.3, t * .05)], [-2, .82, -4.6], 32, 44) },
    you: { go: () => ({ me: [S('idle', [-.2, -.6], .15)], dev: [S('idle', [1.5, -1.6], -.4)], sami: [move('walk', [-1.4, -3], [-2.4, 4], 6, -.1)] }), at: t => near(-.2, -.6, 1, 2.1, t, 1.5) } } },
  fall: { set: 'crown', crowd: 0, who: { veer: 'bat', me: 'field' }, shots: {
    wide: { go: o => ({ veer: [S('b_guard', B(o), o * PI / 2)], me: [S('w_ball', [.6, -4])] }), at: t => cam([1.2, 1.9, 17 - t * .12], [-.1, 1.1, 0], 30, 46) },
    veer: { go: o => ({ veer: [S('b_helmet', B(o), o * PI / 2)], me: [S('w_ball', [.6, -4])] }), at: (t, o) => cam([-.44 * o + o * 1.5, 1.5, 7.1], [-.44 * o, 1.48, 8.98], 28, 40) },
    you: { go: o => ({ me: [S('w_ball', [.6, -4])], veer: [S('b_idle', B(o), o * PI / 2)] }), at: t => near(.6, -4, 1, 2.1, t, 1.5) },
    down: { go: o => ({ veer: [S('b_idle', B(o), o * PI / 2), S('knees', B(o), o * PI / 2 - .5, { t0: .7, fade: .7 })], me: [S('idle', [.6, -4]), move('run', [.6, -4], [.4, 6.8], 4.2, 0, { t0: 1.6, t1: 4.6, fade: .2 })] }), at: (t, o) => cam([o * 1.7, .85, 5.9], [-.4 * o, .82, 8.98], 34, 46) } } },
  walk: { set: 'crown', crowd: 1, who: { me: 'bat' }, shots: {
    wide: { go: () => ({ me: [move('b_walk', [1.5, -58], [1.5, -44], 11, 0)] }), at: t => { const z = along(-58, -44, t, 11); return cam([5.4, 1.1, z + 8.4], [1.2, 2, z], 38, 52) } },
    you: { go: () => ({ me: [move('b_walk', [1.5, -40], [1.5, -28], 9, 0)] }), at: t => near(1.5, along(-40, -28, t, 9), 1, 2.1, t, 1.56) } } },
  last: { set: 'crown', crowd: 0, who: { veer: 'bat', me: 'field', naina: 'field', amma: 'field' }, shots: {
    wide: { go: o => ({ veer: [S('b_tap', B(o), o * PI / 2)], me: [S('w_ball', [.6, -7])], naina: [S('idle', [3.1, 6.6], -1.2)], amma: [S('idle', [3.9, 7.5], -1.4)] }), at: t => cam([.5, 1.9, 19 - t * .1], [1.9, 1.1, 7], 34, 60) },
    veer: { go: o => ({ veer: [S('b_guard', B(o), o * PI / 2)], me: [S('w_ball', [.6, -7])], naina: [S('idle', [3.1, 6.6], -1.2)], amma: [S('idle', [3.9, 7.5], -1.4)] }), at: (t, o) => cam([-.44 * o + o * 1.4, 1.5, 7.2], [-.44 * o, 1.48, 8.98], 27, 39) },
    you: { go: o => ({ me: [move('runup', [.6, -32], [.6, -12], 3.4, 0), S('bowl_pace', [.6, -12], 0, { t0: 3.4, fade: .1 })], veer: [S('b_ready', B(o), o * PI / 2)] }), at: t => chase(.6, along(-32, -12, t, 3.4) + 5.4 * along(0, 1, t - 3.4, 1.2), 5, 1.7) },
    hit: { go: o => ({ veer: [S('b_idle', B(o), o * PI / 2), S('loft', B(o), o * PI / 2, { t0: .3, sp: .6, fade: .12 }), S('b_raise', B(o), o * PI / 2, { t0: 2.6, fade: .4 })], naina: [S('clap', [3.1, 6.6], -1.2)], amma: [S('clap', [3.9, 7.5], -1.4)] }), ball: (t, o) => { const v = (t - .82) * .8; return v < 0 ? [0, .9 - v * .5, 8.4 + v * 9] : [-v * 3 * o, .9 + 11 * v - 2 * v * v, 8.3 - v * 15] }, at: (t, o) => cam([o * 1.9, .8, 5.9], [-.3 * o, 1.35, 8.98], 38, 52) } } },
  inside: { set: 'crown', crowd: 1, who: { me: 'field' }, shots: {
    you: { go: () => ({ me: [S('idle', [0, 6])] }), at: t => near(0, 6, 1, 2.2, t, 1.52) },
    crowd: { go: () => ({ me: [S('idle', [0, 6])] }), at: t => cam([Math.sin(t * .08) * 9, 5.4, 24 - t * .3], [0, 4.4, -10], 40, 56) },
    wide: { go: () => ({ me: [S('idle', [0, 6], PI)] }), at: t => cam([.8, .9, 9.4 + t * .1], [0, 2.3, 0], 46, 62) } } },
  delivery: { set: 'coast', crowd: 1, who: { me: 'field', dez: 'field', rohan: 'bat' }, helmet: 'rohan', shots: {
    mark: { go: o => ({ me: [move('walk', [.6, -14], [.6, -27], 9, PI)], rohan: [S('b_tap', B(o), o * PI / 2)], dez: [S('f_ready', [4, -2])] }), at: t => { const z = along(-14, -27, t, 9); return cam([1.5, 1.5, z - 3.6], [.6, 1.4, z], 32, 46) } },
    dez: { go: o => ({ dez: [S('f_point', [4, -2], -.3), S('idle', [4, -2], -.3, { t0: 1.8, fade: .4 })], rohan: [S('b_tap', B(o), o * PI / 2)] }), at: t => near(4, -2, -1, 2.2, t, 1.58) },
    run: { go: o => ({ me: [move('runup', [.6, -32], [.6, -12], 3.2, 0), S('bowl_pace', [.6, -12], 0, { t0: 3.2, fade: .1 })], rohan: [S('b_ready', B(o), o * PI / 2)] }), at: t => chase(.6, along(-32, -12, t, 3.2) + 5.4 * along(0, 1, t - 3.2, 1.2), 4.8, 1.5) },
    down: { go: o => ({ rohan: [S('duck', B(o), o * PI / 2), S('knees', B(o), o * PI / 2 - .4, { t0: .8, fade: .5 })], me: [S('idle', [.4, -3]), move('run', [.4, -3], [.3, 6.6], 4, 0, { t0: 1.2, t1: 4.2, fade: .2 })], dez: [S('despair', [4, -2], .3)] }), at: (t, o) => cam([o * 2.3, .95, 5.2], [-.3 * o, .85, 8.98], 38, 52) } } },
  again: { set: 'lot', who: { me: 'field', rohan: 'bat', isha: 'field' }, shots: {
    wide: { go: o => ({ me: [S('w_ball', [.35, -4.6])], rohan: [S('b_guard', BL(o), o * PI / 2)], isha: [S('u_idle', [1.7, -4.2])] }), at: lotWide },
    isha: { go: () => ({ isha: [S('u_idle', [1.7, -4.2], .1)], me: [S('w_ball', [.1, -5])] }), at: t => near(1.7, -4.2, 1, 2.2, t, 1.52) },
    run: { loop: 1.9, go: o => ({ me: [S('idle', [.35, -8]), S('bowl_pace', [.35, -8], 0, { t0: .3, fade: .2 })], rohan: [S('b_ready', BL(o), o * PI / 2)], isha: [S('u_watch', [1.7, -5.2])] }), at: t => cam([-1.9, 1.25, .9], [.3, 1.3, -4.2], 34, 50) },
    hit: { go: o => ({ rohan: [S('b_idle', BL(o), o * PI / 2), S('loft', BL(o), o * PI / 2, { t0: .3, sp: .6, fade: .12 }), S('b_raise', BL(o), o * PI / 2, { t0: 2.5, fade: .4 })], isha: [S('u_watch', [1.7, -4.2])] }), ball: (t, o) => { const v = (t - .82) * .8; return v < 0 ? [0, .9 - v * .5, 3 + v * 8] : [-v * 3 * o, .9 + 10 * v - 2 * v * v, 2.9 - v * 12] }, at: (t, o) => cam([o * 2.1, .95, 1], [-.4 * o, 1.3, 3.55], 38, 52) },
    rohan: { go: o => ({ rohan: [S('b_idle', BL(o), o * PI / 2)], isha: [S('u_idle', [1.7, -4.2])] }), at: (t, o) => cam([-.44 * o + o * 1.4, 1.5, 1.85], [-.44 * o, 1.48, 3.55], 28, 40) } } },
}
const boy = foe => ({ set: 'lot', who: { jai: 'field', [foe]: foe === 'me' ? 'field' : 'bat' }, shots: {
  run: { loop: 2.2, go: o => ({ jai: [S('w_ball', [.35, -8]), S('bowl_pace', [.35, -8], 0, { t0: .3, fade: .2 })], [foe]: [S(foe === 'me' ? 'idle' : 'b_ready', BL(o), foe === 'me' ? PI : o * PI / 2)] }), at: () => cam([-1.9, 1.25, 1], [.3, 1.3, -4.2], 34, 50) },
  jai: { go: o => ({ jai: [S('w_ball', [.35, -4.6])], [foe]: [S(foe === 'me' ? 'idle' : 'b_idle', BL(o), foe === 'me' ? PI : o * PI / 2)] }), at: t => near(.35, -4.6, 1, 2, t, 1.55) },
  kid: { go: o => ({ [foe]: [S(foe === 'me' ? 'idle' : 'b_idle', BL(o), foe === 'me' ? 0 : o * PI / 2)], jai: [S('idle', foe === 'me' ? [.35, -4.6] : [.56 * o, 3.62], foe === 'me' ? 0 : -o * PI / 2)] }), at: (t, o) => foe === 'me' ? cam([1.1, 1.5, 5.8], [-.44 * o, 1.45, 3.55], 30, 42) : cam([.06 * o, 1.5, .6], [.06 * o, 1.4, 3.55], 32, 56) } } })
REELS.jai = boy('kid'); REELS.eye = boy('me')
