# Sound for "The War Australia Lost to Birds": voice (gain only) + an original comic march score (ducked under the
# speech) + synthesized SFX, mixed to -15 LUFS / <= -1 dBTP, 48 kHz stereo 24-bit, exactly the picture length.
# Reuses the synthesis building blocks of the bridge short (claude-animated-shorts/templates/audio: dsp, instruments,
# sfx_gen). Every time below is a picture frame / 30 (see src/videos/emu/story.ts + cast.ts).
import json
import os
import sys
import numpy as np
from scipy import signal

TPL = "/home/user/claude-animated-shorts/templates/audio"
sys.path.insert(0, TPL)
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, peq, colored, smooth_noise, fades, pan, st, place, widen, make_ir,  # noqa: E402
                 convolve_st, integrated, momentary_max, true_peak, read_wav, write_wav, phase, modal)
from instruments import m2f, brass, glock, vibes, pluck, snare, cymbal, timpani, fife, snare_roll  # noqa: E402
from sfx_gen import breeze, bird_chirps, crickets, clink, rattle, whoosh, hammer_hit, creak  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FPS = 30
TOTAL = 2054
DUR = TOTAL / FPS
N = ns(DUR)
F = lambda f: f / FPS  # noqa: E731


def log(*a):
    print(*a, flush=True)


# ================================================================ voice
def load_voice():
    x, sr = read_wav(os.path.join(ROOT, "voice", "voice.wav"))
    v = x.mean(0)
    if sr != SR:
        v = signal.resample_poly(v, SR, sr)
    out = np.zeros(N)
    out[: min(N, len(v))] = v[:N]
    return st(out)


WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json")))


def speech_spans(merge=0.3):
    sp = []
    for w in WORDS:
        s, e = w["start"], w["end"]
        if sp and s - sp[-1][1] < merge:
            sp[-1][1] = max(sp[-1][1], e)
        else:
            sp.append([s, e])
    return sp


def duck(spans, depth=-3.0, pre=0.08, post=0.15, att=0.06, rel=0.4):
    ctrl = 1000
    nc = int(DUR * ctrl) + 2
    va = np.zeros(nc)
    for s, e in spans:
        va[max(0, int((s - pre) * ctrl)): int((e + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    env, e = np.zeros(nc), 0.0
    for i in range(nc):
        e += (ka if va[i] > e else kr) * (va[i] - e)
        env[i] = e
    g = dbg(depth * env)
    return np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, g)


# ================================================================ music
BPM = 116
BEAT = 60 / BPM
BAR = 2 * BEAT
T0 = 0.15
THEME = [[72, 69, 65, 69], [72, 74, 72, None], [70, 67, 64, 67], [70, 72, 70, None],
         [69, 65, 69, 72], [77, 76, 74, 72], [70, 69, 67, 64], [65, None, None, None]]
ROOTS = [41, 41, 36, 36, 41, 46, 36, 41]                      # F F C C F Bb C F (tuba)
FIFTHS = [48, 48, 43, 43, 48, 41, 43, 48]
PAH = {41: [57, 60, 65], 36: [55, 58, 64], 46: [58, 62, 65]}
# (start s, end s, style)
SEGS = [(0.15, 6.2, "full"), (6.27, 10.9, "light"), (10.9, 14.2, "susp"), (14.2, 18.8, "full"), (18.8, 22.1, "susp"),
        (22.1, 26.0, "fife"), (26.0, 29.9, "susp"), (31.2, 37.3, "fife"), (41.1, 45.3, "pizz"), (45.4, 53.0, "light"),
        (53.0, 56.4, "pizz"), (56.5, 62.2, "full")]


class Band:
    def __init__(self):
        self.tr = {}

    def add(self, name, x, t, g=1.0):
        b = self.tr.setdefault(name, np.zeros(N + SR))
        i = ns(t)
        if i < 0:
            x, i = x[-i:], 0
        j = min(len(b), i + len(x))
        if j > i:
            b[i:j] += g * x[: j - i]


def style_at(t):
    for a, b, s in SEGS:
        if a <= t < b:
            return s
    return None


def build_music():
    B, r = Band(), rng(11)
    k = 0
    t = T0
    while t < DUR:
        s = style_at(t + 0.01)
        bar = k % 8
        if s:
            # fade the last bar of a segment into the next one so cuts don't chop notes
            root, fifth = ROOTS[bar], FIFTHS[bar]
            if s in ("full", "fife", "light"):
                vel = 0.75 if s != "light" else 0.45
                B.add("tuba", brass(m2f(root), BEAT * 0.8, vel, r, "tuba"), t)
                B.add("tuba", brass(m2f(fifth - 12 if fifth > 45 else fifth), BEAT * 0.8, vel * 0.9, r, "tuba"), t + BEAT)
                if s != "light":
                    for h in (0.5, 1.5):
                        for m in PAH[root]:
                            B.add("pah", brass(m2f(m), BEAT * 0.35, 0.45, r, "stab"), t + h * BEAT, 0.6)
                    for i, v in enumerate([0.9, 0.0, 0.5, 0.45]):
                        if v:
                            B.add("snare", snare(v * r.uniform(0.9, 1.05), r), t + i * BEAT / 2 + r.normal(0, 0.003))
                for i, m in enumerate(THEME[bar]):
                    if m is None:
                        continue
                    B.add("glock", glock(m2f(m + 12 if s == "light" else m), 0.7, r, 1.2), t + i * BEAT / 2)
                    if s == "fife":
                        B.add("fife", fife(m2f(m + 12), BEAT * 0.45, 0.6, r), t + i * BEAT / 2)
                    if s == "light":
                        B.add("pluck", pluck(m2f(m - 12), 0.55, r, 0.6), t + i * BEAT / 2)
            elif s == "susp":
                creep = [41, 40, 39, 40][k % 4]
                B.add("tuba", brass(m2f(creep), BEAT * 0.6, 0.55, r, "soft"), t)
                B.add("snare", snare(0.25, r, buzz=True), t + BEAT)
                B.add("pluck", pluck(m2f(creep + 24), 0.4, r, 0.4), t + 1.5 * BEAT)
            elif s == "pizz":
                for i, m in enumerate(THEME[bar]):
                    if m is not None and i % 2 == 0:
                        B.add("pluck", pluck(m2f(m - 12), 0.7, r, 0.5), t + i * BEAT / 2)
                B.add("pluck", pluck(m2f(root + 12), 0.6, r, 0.5), t)
        t += BAR
        k += 1
    # snare roll building into "So the army sent..." (12.8 -> 14.2) and into the chase
    for a, b in [(12.8, 14.18), (30.4, 31.18)]:
        for tm, v in snare_roll(a, b, 0.15, 0.8, r):
            B.add("snare", snare(v, r, buzz=True), tm)
    # stings + hits
    B.add("cymbal", cymbal(0.8, r), F(188))                                     # flash after the hook
    B.add("cymbal", cymbal(0.6, r), F(427))                                     # "army"
    B.add("timpani", timpani(m2f(41), 0.9, r), F(664))                          # "fired"
    B.add("cymbal", cymbal(0.5, r), F(688))
    B.add("cymbal", cymbal(0.7, r), F(1797))                                    # the pile
    B.add("glock", glock(m2f(84), 0.9, r, 2.0), F(1904))                        # "...per emu" ding
    # going home (golden): soft vibes chords, then a sad trombone on "went home"
    for i, ch in enumerate([[53, 57, 60], [50, 53, 57], [46, 50, 53], [48, 52, 55]]):
        for m in ch:
            B.add("vibes", vibes(m2f(m), 0.45, r, 2.4), 37.45 + i * 0.75)
    for i, (m, d) in enumerate([(58, 0.32), (57, 0.32), (56, 0.32), (55, 1.1)]):
        B.add("trombone", brass(m2f(m - 12), d, 0.6, r, "horn", scoop=-40, fall=-1.5 if i == 3 else 0), 39.15 + i * 0.36)
    # grand finale on the crest, sting on "not"
    for m in [41, 53, 57, 60, 65]:
        B.add("finale", brass(m2f(m), 3.0, 0.55, r, "soft" if m < 50 else "horn"), F(1935))
    for tm, v in snare_roll(F(1935), F(2026), 0.1, 0.55, r, rate=22):
        B.add("timpani", timpani(m2f(41), v * 0.5, r, 0.6), tm)
    for m in [41, 48, 53]:
        B.add("finale", brass(m2f(m), 0.5, 0.9, r, "stab"), F(2027))
    B.add("snare", snare(1.0, r), F(2027))
    B.add("cymbal", cymbal(0.9, r, 3.0), F(2027))
    return B


LEVEL = {"tuba": -2.5, "pah": -8.0, "snare": -6.0, "glock": -4.0, "fife": -5.0, "pluck": -4.0, "cymbal": -11.0,
         "timpani": -6.0, "vibes": -4.0, "trombone": -1.0, "finale": -1.0}


def mix_music(B):
    hall = make_ir(1.4, 7, pre=0.016, hf=1.4)
    dry = np.zeros((2, N))
    wet = np.zeros(N)
    pans = {"tuba": -0.1, "pah": 0.25, "snare": 0.1, "glock": 0.35, "fife": -0.3, "pluck": -0.25, "cymbal": 0.2,
            "timpani": -0.2, "vibes": 0.0, "trombone": 0.0, "finale": 0.0}
    for k, x in B.tr.items():
        x = x[:N]
        if not np.any(x):
            continue
        L = integrated(x)
        x = x * dbg(-20 + LEVEL.get(k, -6) - L)
        dry += pan(x, pans.get(k, 0))
        wet += 0.18 * x
    out = dry + 0.8 * convolve_st(wet, hall)[:, :N]
    return hp(out, 35, 2)


# ================================================================ sfx
def gun_shot(r, big=1.0):
    n = ns(0.35)
    t = np.arange(n) / SR
    crack = bp(r.standard_normal(n), 500, 7000, 2) * np.exp(-t / 0.018) * (1 - np.exp(-t / 0.0004))
    boom = np.sin(TAU * (70 + 50 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.07)
    clack = hp(r.standard_normal(n), 2500) * np.exp(-np.maximum(t - 0.045, 0) / 0.004) * (t > 0.045) * 0.4
    return fades((0.9 * crack + 0.8 * boom + clack) * big, 0.0002, 0.05)


def thrum(r, dur=0.9, f0=62):
    """emu 'drumming': a low hollow boom with a soft flutter"""
    t = tt(dur)
    am = 0.6 + 0.4 * np.sin(TAU * 7.5 * t)
    y = (np.sin(phase(f0 * (1 + 0.04 * np.sin(TAU * 1.3 * t)))) + 0.35 * np.sin(phase(2 * f0))) * am
    y += 0.2 * lp(r.standard_normal(len(t)), 300) * am
    return fades(y * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.6, 0.02, 0.15)


def patter(dur, r, rate, heavy=0.6):
    """running emu feet: many soft thuds"""
    n = ns(dur)
    y = np.zeros(n)
    tm = 0.0
    while tm < dur:
        L = ns(0.05)
        tl = np.arange(L) / SR
        thud = (np.sin(TAU * r.uniform(90, 160) * tl) * heavy + lp(r.standard_normal(L), 1800) * 0.5) * np.exp(-tl / 0.012)
        i = ns(tm)
        j = min(n, i + L)
        y[i:j] += thud[: j - i] * r.uniform(0.3, 1.0)
        tm += r.exponential(1 / rate)
    return y


def engine(dur, r, rpm_pts, level_pts):
    t = tt(dur)
    rpm = np.interp(t, [p[0] for p in rpm_pts], [p[1] for p in rpm_pts])
    lev = np.interp(t, [p[0] for p in level_pts], [p[1] for p in level_pts])
    f0 = rpm / 60 * 2
    ph = phase(f0)
    y = sum((0.9 / k) * np.sin(k * ph + k) for k in range(1, 9))
    y = lp(y, 900, 2) + 0.25 * bp(r.standard_normal(len(t)), 200, 1500, 1) * (0.5 + 0.5 * np.sin(ph))
    y += 0.12 * rattle(dur, r, density=14)[: len(t)]
    return y * lev


def buzz(dur, r):
    t = tt(dur)
    f = 210 + 25 * smooth_noise(len(t), r, 3.0)
    y = signal.sawtooth(phase(f)) * (0.6 + 0.4 * smooth_noise(len(t), r, 6.0))
    return bp(y, 300, 4000, 1)


def build_sfx():
    r = rng(23)
    S = np.zeros((2, N))
    golden = (F(1122), F(1232))
    # ambience: breeze all through, birds by day, crickets in the golden hour
    S += 0.35 * breeze(DUR, r, level=1.0, gust=0.15, bright=800)[:, :N]
    birds = bird_chirps(DUR, r, density=0.35, kind="sparrow")[:N]
    m = np.ones(N)
    a, b = ns(golden[0]), ns(golden[1])
    m[a:b] = 0.1
    S += 0.06 * pan(birds * m, 0.3)
    place(S, 0.08 * crickets(golden[1] - golden[0], r, 3), golden[0])
    # emu drumming on emu-heavy beats
    for f, g, p in [(150, 0.9, 0.0), (330, 0.6, -0.2), (1300, 0.7, 0.2), (1600, 0.6, 0.0), (1904, 0.8, 0.0), (1990, 0.5, -0.3)]:
        place(S, pan(thrum(r) * g, p), F(f))
    # stampedes
    place(S, widen(patter(F(378 - 322), r, 70), r) * 0.8, F(322))
    place(S, widen(patter(F(783 - 690), r, 90), r) * 0.9, F(690))
    place(S, widen(patter(F(1122 - 1006), r, 40), r) * 0.6, F(1006))
    place(S, widen(patter(F(888 - 783), r, 18, 0.4), r) * 0.35, F(783))
    # pecking ticks (eating, lookout flock, smug chewing)
    for a0, b0, rate in [(378, 412, 9), (1292, 1362, 5), (1590, 1694, 6)]:
        tm = F(a0)
        while tm < F(b0):
            place(S, pan(clink(r, r.uniform(900, 1500), 0.05, 0.4) * 0.25, r.uniform(-0.5, 0.5)), tm)
            tm += r.exponential(1 / rate)
    # gunfire (every firing frame), casings tinkling down a moment later; gun 2 in the chase is further away
    for a0, b0, g in [(664, 687, 1.0), (888, 898, 1.0), (1040, 1060, 0.75), (1700, 1789, 0.85)]:
        for f in range(a0, b0 + 1, 3):
            place(S, pan(gun_shot(r, g * r.uniform(0.85, 1.0)), r.uniform(-0.15, 0.15)), F(f))
            if r.uniform() < 0.6:
                place(S, pan(clink(r, r.uniform(2400, 3600), 0.12, 1.0) * 0.18, r.uniform(-0.6, 0.6)), F(f) + r.uniform(0.25, 0.5))
    # the jam: a dead clunk, a click, and a hiss of smoke
    jam = F(898)
    place(S, st(modal(0.4, [(180, 1.0, 0.08), (410, 0.6, 0.05), (950, 0.3, 0.03)], r) * 0.9), jam)
    place(S, st(clink(r, 2600, 0.05, 1.2) * 0.5), jam + 0.25)
    place(S, st(clink(r, 2200, 0.05, 1.2) * 0.5), jam + 0.55)
    hiss = bp(r.standard_normal(ns(1.2)), 2500, 9000, 2) * np.exp(-tt(1.2) / 0.4)
    place(S, widen(hiss * 0.25, r), jam + 0.05)
    # the flock splits: a burst of flapping / scatter
    place(S, widen(whoosh(0.9, r, peak=0.3, f_lo=300, f_hi=2600) * 0.8, r), F(686))
    place(S, widen(whoosh(0.5, r, peak=0.4) * 0.6, r), F(186))
    # truck: arrives and idles (shot 7), idles (13, 16), roars (14), drives away (15)
    place(S, pan(engine(F(565 - 412), r, [(0, 1700), (1.1, 900), (5.1, 800)], [(0, 0.5), (1.2, 0.35), (5.1, 0.18)]), 0.2), F(412))
    place(S, pan(engine(F(1006 - 936), r, [(0, 750), (2.4, 760)], [(0, 0.2), (2.3, 0.2)]), 0.2), F(936))
    place(S, pan(engine(F(1122 - 1006), r, [(0, 2100), (3.9, 2300)], [(0, 0.55), (3.9, 0.55)]), 0.0), F(1006))
    place(S, pan(engine(F(1232 - 1122), r, [(0, 1600), (3.7, 1500)], [(0, 0.3), (3.7, 0.08)]), -0.2), F(1122))
    place(S, pan(engine(F(1292 - 1232), r, [(0, 750), (2.0, 750)], [(0, 0.12), (2.0, 0.12)]), 0.2), F(1232))
    for f in (1079, 1092, 1030, 1112):                                  # bumps on the bush track
        place(S, st(modal(0.35, [(95, 1.0, 0.09), (240, 0.5, 0.05)], r) * 0.6 + 0.3 * rattle(0.35, r, 60)[: ns(0.35)]), F(f))
    # the major bolting the gun on
    for f in (952, 966):
        place(S, pan(hammer_hit(r, 1.0) * 0.9, 0.15), F(f))
    # windmill creak at the dam
    place(S, pan(creak(2.2, r) * 0.15, 0.5), F(800))
    # fly buzz until the swing, the whoosh of the pan, buzz again, then it lands on his hat
    place(S, pan(buzz(F(1532 - 1456), r) * 0.1, 0.25), F(1456))
    place(S, widen(whoosh(0.35, r, peak=0.6, f_lo=500, f_hi=3500) * 0.9, r), F(1532) - 0.18)
    place(S, pan(buzz(F(1563 - 1540), r) * 0.08, -0.3), F(1540))
    # the pile of spent cartridges, the ten bullets set down one by one
    place(S, widen(rattle(1.6, r, density=120, heavy=False) * 0.6, r), F(1795))
    for i in range(10):
        place(S, pan(clink(r, 3000 + 120 * i, 0.08, 1.0) * 0.35, -0.3 + 0.06 * i), F(1880 + 2 * i))
    # the soldier strolling in with the gun (crest)
    for k in range(5):
        place(S, pan(lp(r.standard_normal(ns(0.06)), 1500) * np.exp(-tt(0.06) / 0.015) * 0.3, -0.5), F(2005) + k * 0.31)
    return S


# ================================================================ master
def limiter(x, ceil_db=-1.2, look=0.005, rel=0.08):
    c = dbg(ceil_db)
    w = ns(look)
    env = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0).reshape(-1, 4).max(1)[: x.shape[1]]
    env = np.pad(env, (0, w))
    win = np.lib.stride_tricks.sliding_window_view(env, w + 1).max(1)[: x.shape[1]]
    g = np.minimum(1.0, c / np.maximum(win, 1e-9))
    kr = 1 - np.exp(-1 / (rel * SR))
    out = np.empty_like(g)
    e = 1.0
    for i in range(len(g)):
        e = g[i] if g[i] < e else e + kr * (g[i] - e)
        out[i] = e
    return x * out


def main():
    v = load_voice()
    Lv = integrated(v)
    log("voice LUFS", round(Lv, 2))
    log("music...")
    music = mix_music(build_music())
    act = np.abs(music).max(0) > 1e-4
    Lm = integrated(music[:, act]) if act.any() else -70
    music *= dbg(Lv - 10.0 - Lm)                     # "+3 dB" music bed: 10 LU under the voice
    music *= duck(speech_spans())
    log("sfx...")
    sfx = build_sfx()
    sfx *= dbg(Lv - 14.0 - integrated(sfx))         # "-6 dB" effects
    mix = v + music + sfx
    mix *= dbg(-15.0 - integrated(mix))
    mix = limiter(mix)
    mix = fades(mix, 0.005, 0.25)
    write_wav(os.path.join(HERE, "mix.wav"), mix)
    write_wav(os.path.join(HERE, "stem_music.wav"), music)
    write_wav(os.path.join(HERE, "stem_sfx.wav"), sfx)
    log("mix LUFS", round(integrated(mix), 2), "TP", round(true_peak(mix), 2), "dur", mix.shape[1] / SR)


if __name__ == "__main__":
    main()
