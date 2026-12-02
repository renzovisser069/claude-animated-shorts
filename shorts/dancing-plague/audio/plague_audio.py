# Sound for "The City That Couldn't Stop Dancing": emotional voice (gain only) + an original medieval dance score
# (fife, tabor drum, plucked lute, bagpipe-ish drone; energy per scene) ducked under the speech + synthesized SFX on the
# picture's cues (cue words from voice/words.json, same rule as story.ts: word start - 2 frames).
# Mix: music 10 LU under the voice ("+3 dB" standard), SFX 13 LU under, master -15 LUFS / <= -1.2 dBTP, 48 kHz.
import json, os, re, sys
import numpy as np
from scipy import signal

sys.path.insert(0, "/home/user/claude-animated-shorts/templates/audio")
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, fades, pan, st, place, widen, make_ir, convolve_st,  # noqa: E402
                 integrated, true_peak, read_wav, write_wav, phase, modal, smooth_noise)
from instruments import m2f, glock, pluck, snare, cymbal, timpani, fife, brass, snare_roll  # noqa: E402
from sfx_gen import breeze, bird_chirps, clink, whoosh, hammer_hit, applause, babble  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
V = os.path.join(os.path.dirname(HERE), "voice")
FPS = 30
WORDS = json.load(open(os.path.join(V, "words.json")))
LINES = json.load(open(os.path.join(V, "lines.json")))
TOTAL = round(LINES[-1]["end"] * FPS) + 24
DUR = TOTAL / FPS
N = ns(DUR)
key = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
def cue(word, n=0):
    k = key(word); hits = [w for w in WORDS if key(w["word"]) == k]
    if len(hits) <= n: hits = [w for w in WORDS if key(w["word"]).startswith(k[:4])]
    return max(0.0, hits[min(n, len(hits) - 1)]["start"] - 2 / FPS)
Ls = lambda i: LINES[i]["start"]
Le = lambda i: LINES[i]["end"]
log = lambda *a: print(*a, flush=True)


def load_voice():
    x, sr = read_wav(os.path.join(V, "voice.wav"))
    v = x.mean(0)
    if sr != SR: v = signal.resample_poly(v, SR, sr)
    out = np.zeros(N); out[: min(N, len(v))] = v[:N]
    # voice rider: halve the loudness swings between shouted and whispered lines (max +-6 dB), keep the contrast
    from dsp import kfilt
    hop, win = int(0.1 * SR), int(0.4 * SR)
    kf = kfilt(out)
    cs = np.concatenate([[0.0], np.cumsum(kf ** 2)])
    idx = np.arange(0, len(kf), hop); lo = np.clip(idx - win // 2, 0, len(kf)); hi = np.clip(idx + win // 2, 0, len(kf))
    pw = (cs[hi] - cs[lo]) / np.maximum(1, hi - lo)
    Lm = -0.691 + 10 * np.log10(pw + 1e-12)
    act = Lm > -50
    tgt = np.median(Lm[act]) if act.any() else -23
    g = np.where(act, np.clip((tgt - Lm) * 0.5, -6, 6), 0.0)
    g = np.convolve(g, np.ones(5) / 5, mode="same")
    gain = dbg(np.interp(np.arange(N), np.arange(len(g)) * hop, g))
    return st(out * gain)


def duck(depth=-3.0, pre=0.08, post=0.15, att=0.05, rel=0.35):
    ctrl = 1000; nc = int(DUR * ctrl) + 2; va = np.zeros(nc)
    for w in WORDS: va[max(0, int((w["start"] - pre) * ctrl)): int((w["end"] + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    env, e = np.zeros(nc), 0.0
    for i in range(nc): e += (ka if va[i] > e else kr) * (va[i] - e); env[i] = e
    return np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, dbg(depth * env))


# ================================================================ music: a 6/8 jig in D dorian
BPM = 132                 # dotted-quarter beats per minute (fast and bouncy)
BEAT = 60 / BPM           # one dotted quarter = 3 eighths
E8 = BEAT / 3
BAR = 2 * BEAT
TUNE = [  # eighths (midi or None), 8 bars, our own tune
    [74, 72, 69, 74, 72, 69], [74, 76, 77, 76, 74, 72], [72, 70, 67, 72, 70, 67], [69, 70, 72, 74, None, None],
    [77, 76, 74, 76, 74, 72], [74, 72, 69, 72, 70, 69], [67, 69, 70, 72, 70, 69], [62, None, None, 62, None, None],
]
ROOTS = [50, 50, 48, 48, 50, 45, 48, 50]                      # D D C C D A C D
# (start s, end s, style): full jig / light (lute + soft fife) / tense (drone + heartbeat drum) / sad / off
SEGS = []

class Band:
    def __init__(self): self.tr = {}
    def add(self, name, x, t, g=1.0):
        b = self.tr.setdefault(name, np.zeros(N + SR)); i = ns(t)
        if i < 0: x, i = x[-i:], 0
        j = min(len(b), i + len(x))
        if j > i: b[i:j] += g * x[: j - i]

def drone(f, dur, r, vel=0.4):
    t = tt(dur); ph = phase(f * (1 + 0.002 * smooth_noise(len(t), r, 2)))
    y = sum((1 / k) * np.sin(k * ph) for k in range(1, 12)) * (0.8 + 0.2 * np.sin(TAU * 5.5 * t))
    return fades(bp(y, 120, 3000, 1) * vel, 0.08, 0.2)

def tabor(vel, r):
    t = tt(0.35); y = np.sin(TAU * (120 + 60 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.09) + 0.5 * bp(r.standard_normal(len(t)), 300, 3000) * np.exp(-t / 0.03)
    return y * vel

def style_at(t):
    for a, b, s in SEGS:
        if a <= t < b: return s
    return None

def build_music():
    B, r = Band(), rng(5)
    t, k = 0.05, 0
    while t < DUR:
        s = style_at(t + 0.01); bar = k % 8; root = ROOTS[bar]
        if s in ("full", "light", "frantic"):
            vel = {"full": 0.75, "light": 0.45, "frantic": 0.85}[s]
            for i, m in enumerate(TUNE[bar]):
                if m is None: continue
                tm = t + i * E8
                B.add("fife", fife(m2f(m + 12), E8 * 0.9, 0.65 * vel / 0.75, r), tm)
                if s != "light" or i % 3 == 0: B.add("lute", pluck(m2f(m - 12), 0.6 * vel, r, 0.5), tm)
            for b2 in (0, 1):
                B.add("lute", pluck(m2f(root), 0.7 * vel, r, 0.8), t + b2 * BEAT)
                B.add("lute", pluck(m2f(root + 7), 0.5 * vel, r, 0.5), t + b2 * BEAT + 2 * E8)
            if s != "light":
                for i, v in enumerate([1.0, 0, 0.5, 0.8, 0, 0.5]):
                    if v: B.add("tabor", tabor(v * vel * (1.15 if s == "frantic" else 1), r), t + i * E8 + r.normal(0, 0.003))
                if s == "frantic" and bar % 2: B.add("tamb", bp(r.standard_normal(ns(0.15)), 4000, 11000) * np.exp(-tt(0.15) / 0.04) * 0.5, t + BEAT)
            if bar == 0: B.add("drone", drone(m2f(38), BAR * 8, r, 0.35 * vel), t)
        elif s == "tense":
            if bar % 2 == 0: B.add("drone", drone(m2f(38), BAR * 2, r, 0.3), t)
            for b2 in (0, 1): B.add("tabor", tabor(0.45, r) * 0.8, t + b2 * BEAT); B.add("tabor", tabor(0.3, r) * 0.6, t + b2 * BEAT + 0.16)
        elif s == "sad":
            for i, m in enumerate([62, 65, 69, 67]):
                B.add("lute", pluck(m2f(m), 0.4, r, 1.4), t + i * BEAT / 2)
            if bar % 4 == 0: B.add("drone", drone(m2f(38), BAR * 4, r, 0.18), t)
        t += BAR; k += 1
    return B

LEVEL = {"fife": -3.0, "lute": -4.0, "tabor": -5.0, "drone": -9.0, "tamb": -14.0, "stings": -2.0}

def mix_music(B):
    hall = make_ir(1.2, 9, pre=0.014, hf=1.5); dry = np.zeros((2, N)); wet = np.zeros(N)
    pans = {"fife": 0.25, "lute": -0.3, "tabor": 0.0, "drone": -0.1, "tamb": 0.35, "stings": 0.0}
    for k2, x in B.tr.items():
        x = x[:N]
        if not np.any(x): continue
        x = x * dbg(-20 + LEVEL.get(k2, -6) - integrated(x))
        dry += pan(x, pans.get(k2, 0)); wet += 0.2 * x
    return hp(dry + 0.8 * convolve_st(wet, hall)[:, :N], 40, 2)


# ================================================================ sfx
def feet(dur, r, rate, bright=1.0):
    n = ns(dur); y = np.zeros(n); tm = 0.0
    while tm < dur:
        L = ns(0.06); tl = np.arange(L) / SR
        thud = (np.sin(TAU * r.uniform(80, 140) * tl) * 0.6 + lp(r.standard_normal(L), 2500 * bright) * 0.6) * np.exp(-tl / 0.014)
        i = ns(tm); j = min(n, i + L); y[i:j] += thud[: j - i] * r.uniform(0.3, 1.0); tm += r.exponential(1 / rate)
    return y

def popfx(r, f0=900):
    t = tt(0.12); return np.sin(phase(f0 * (1 + 1.5 * np.exp(-t / 0.02)))) * np.exp(-t / 0.035) * 0.8

def scratch(r):
    t = tt(0.55); f = 300 + 1600 * np.abs(np.sin(TAU * 2.6 * t)) * (1 - t / 0.55)
    return bp(r.standard_normal(len(t)), 200, 5000) * 0.5 * np.sin(phase(f)) * (1 - t / 0.55) + 0.3 * np.sin(phase(f * 0.5)) * (1 - t / 0.55)

def build_sfx():
    r = rng(31); S = np.zeros((2, N))
    S += 0.25 * breeze(DUR, r, level=1.0, gust=0.15, bright=900)[:, :N]
    S += 0.05 * pan(bird_chirps(DUR, r, density=0.3)[:N], 0.3)
    # crowd + feet wherever the dancing crowd is on screen
    crowd = [(0, Ls(2), 1.0), (Ls(6), Ls(8), 0.8), (Ls(9), Ls(13), 1.0), (Ls(13), Ls(15), 0.6), (Ls(19), DUR, 1.0)]
    for a, b, g in crowd:
        place(S, widen(feet(b - a, r, 60 * g), r) * 0.9 * g, a)
        place(S, widen(babble(b - a, r, 170, 1.0, rate=4.5, active=0.6)[: ns(b - a)], r) * 0.35 * g, a)
    # a lone pair of feet on the cobbles (Troffea alone)
    place(S, pan(feet(Ls(6) - cue("dance", 0), r, 5, 0.8) * 0.9, -0.1), cue("dance", 0))
    # cheers / laughter / applause on the joyful beats
    for tm, d in [(cue("More", 0), 2.0), (Ls(9), 2.4), (cue("band", 0), 2.0), (Ls(12), 2.2), (Ls(19), DUR - Ls(19))]:
        place(S, st(applause(d, r, people=40))[:, : ns(d)] * 0.45, tm)
    place(S, widen(babble(1.6, r, 220, 1.4, rate=6.0, active=0.9)[: ns(1.6)], r) * 0.5, cue("Some", 0))  # neighbours laughing
    # whooshes on every whip pan, pops on the "!" moments, kicks on the punches
    for tm in WHIPS: place(S, widen(whoosh(0.32, r, peak=0.5, f_lo=500, f_hi=4000) * 0.9, r), tm - 0.16)
    for tm in [cue("stop"), cue("More", 0), cue("hot", 0), cue("panicked", 0), cue("Some", 0)]: place(S, pan(popfx(r, 1100) * 0.6, 0.2), tm)
    for tm in PUNCHES: place(S, st(modal(0.3, [(70, 1.0, 0.12), (140, 0.4, 0.06)], r) * 0.7), tm)
    # hammering the stage together; the stage thump; the decree board slammed up; the record-scratch ban
    t0, t1 = cue("stage", 0), cue("band", 0); tm = t0
    while tm < t1: place(S, pan(hammer_hit(r, 0.8) * 0.5, -0.2 if int(tm * 10) % 2 else 0.25), tm); tm += 0.36
    place(S, st(scratch(r) * 0.8), cue("banned", 0))
    place(S, st(modal(0.4, [(110, 1.0, 0.1), (260, 0.5, 0.05)], r) * 0.8), cue("banned", 0) + 0.12)
    # gulp of exhaustion: heavy breathing under "worse"; a body thump when the dancers drop
    for k in range(3): place(S, st(modal(0.3, [(85, 1.0, 0.1)], r) * 0.6), Ls(13) + 0.4 + 0.7 * k)
    # the red shoes: a soft chime; the final stop: a lute twang + one tabor hit
    place(S, st(glock(m2f(86), 0.5, r, 2.0) * 0.6), cue("shoes", 0))
    return S

WHIPS, PUNCHES = [], []

def main():
    global SEGS, WHIPS, PUNCHES
    shots = json.load(open(os.path.join(HERE, "shots.json")))
    WHIPS = [s["a"] / FPS for s in shots if s.get("whipIn")]
    PUNCHES = [s["a"] / FPS for s in shots if s.get("punch")]
    # score sections follow the story: frantic hook, eerie lane, building jig, sad stretch, joyful finale
    SEGS = [(0.0, Ls(2) - 0.05, "frantic"), (Ls(3), Ls(5), "tense"), (Ls(5), Ls(6), "light"), (Ls(6), Ls(8), "full"), (Ls(8), Ls(9), "tense"),
            (Ls(9), Ls(13), "frantic"), (Ls(13), Ls(14), "sad"), (Ls(14), cue("banned", 0), "full"), (Ls(15), Ls(19) - 0.3, "sad"), (Ls(19), DUR, "frantic")]
    v = load_voice(); Lv = integrated(v); log("voice LUFS", round(Lv, 2), "dur", DUR)
    B = build_music()
    r = rng(77)
    B.add("stings", cymbal(0.8, r), Ls(2) - 0.05)               # the flash after the hook
    B.add("stings", timpani(m2f(38), 0.9, r), cue("hot", 0))
    B.add("stings", timpani(m2f(38), 1.0, r), cue("banned", 0))
    for m in [50, 57, 62]: B.add("stings", brass(m2f(m), 0.5, 0.9, r, "stab"), TOTAL / FPS - 0.75)
    B.add("stings", cymbal(0.9, r, 2.5), TOTAL / FPS - 0.75)
    music = mix_music(B)
    act = np.abs(music).max(0) > 1e-4
    music *= dbg(Lv - 10.0 - integrated(music[:, act])); music *= duck()
    sfx = build_sfx(); sfx *= dbg(Lv - 13.0 - integrated(sfx))
    mix = v + music + sfx
    mix *= dbg(-15.0 - integrated(mix))
    c = dbg(-1.2); w = ns(0.005)
    env = np.abs(signal.resample_poly(mix, 4, 1, axis=-1)).max(0).reshape(-1, 4).max(1)[: mix.shape[1]]
    win = np.lib.stride_tricks.sliding_window_view(np.pad(env, (0, w)), w + 1).max(1)[: mix.shape[1]]
    g = np.minimum(1.0, c / np.maximum(win, 1e-9)); kr = 1 - np.exp(-1 / (0.08 * SR)); out = np.empty_like(g); e = 1.0
    for i in range(len(g)): e = g[i] if g[i] < e else e + kr * (g[i] - e); out[i] = e
    mix = fades(mix * out, 0.005, 0.3)
    write_wav(os.path.join(HERE, "mix.wav"), mix); write_wav(os.path.join(HERE, "stem_music.wav"), music); write_wav(os.path.join(HERE, "stem_sfx.wav"), sfx)
    log("mix LUFS", round(integrated(mix), 2), "TP", round(true_peak(mix), 2), "dur", mix.shape[1] / SR)

if __name__ == "__main__":
    main()
