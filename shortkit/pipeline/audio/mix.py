# python mix.py <short dir>
# Sound for any short: emotional voice (with a leveling rider) + an original score + synthesized SFX, all placed on the
# picture's cues. Reads <short>/sound.json, <short>/build/voice/{voice.wav,words.json,lines.json} and
# <short>/build/shots.json (from render/dump_shots.sh). Writes <short>/build/audio/mix.wav (+ stems).
# Mix rule ("+3 dB music, -6 dB sfx" house standard): music 10 LU under the voice, SFX 13 LU under, master -15 LUFS,
# true peak <= -1.2 dBTP, 48 kHz stereo 24-bit, exactly the picture length.
#
# sound.json:
#   "palette": "jig" (fife, lute, tabor; 6/8 medieval) | "march" (glock, tuba, snare; 2/4 comic march) | "pastoral" (lute + glock, soft)
#              | "island" (marimba, log drums, ukulele, shaker, pad, sub; builds up per section, see build_island)
#   "music":   [{"from": REF, "to": REF, "style": "frantic"|"full"|"light"|"tense"|"sad" (+ island: "epic"|"mystic")}]   (gaps = no music)
#   "stings":  [{"at": REF, "kind": "cymbal"|"timpani"|"ding"|"stab"|"sad_trombone"|"swell" (ends on REF)}]
#   "sfx":     [{"at": REF, "kind": KIND, "gain": 1}] or [{"from": REF, "to": REF, "kind": "crowd"|"feet"|"applause"|"laughs"|"hammering"|"engine"|"stampede"}]
#              KIND = pop|whoosh|thump|scratch|chime|clink|hammer|gunshot|splash|boing
#              REF  = "line:N" (line start) | "lineend:N" | "word:WORD[:n]" (n-th occurrence) | "t:SECONDS" | "end" | "shots:whip" | "shots:punch" (every such shot)
#   "ambience": "countryside" (breeze + birds) | "town" | "night" (crickets) | "none"
#   "levels": {"music_lu": -10, "sfx_lu": -13}
import json, os, re, sys
import numpy as np
from scipy import signal

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, fades, pan, st, place, widen, make_ir, convolve_st, kfilt,  # noqa: E402
                 integrated, true_peak, read_wav, write_wav, phase, modal, smooth_noise)
from instruments import m2f, glock, pluck, snare, cymbal, timpani, fife, brass, snare_roll, marimba, log_drum, ukulele, shaker, pad, sub  # noqa: E402
from sfx_gen import breeze, bird_chirps, crickets, clink, whoosh, hammer_hit, applause, babble, rattle, splash_big, bolt_snap, timber_tear, creak, water_bed  # noqa: E402

SHORT = os.path.abspath(sys.argv[1]); B = os.path.join(SHORT, "build"); V = os.path.join(B, "voice"); OUT = os.path.join(B, "audio"); os.makedirs(OUT, exist_ok=True)
SOUND = json.load(open(os.path.join(SHORT, "sound.json")))
WORDS = json.load(open(os.path.join(V, "words.json"))); LINES = json.load(open(os.path.join(V, "lines.json")))
SHOTS = json.load(open(os.path.join(B, "shots.json"))) if os.path.exists(os.path.join(B, "shots.json")) else []
FPS = 30
TOTAL = round(LINES[-1]["end"] * FPS) + 24
DUR = TOTAL / FPS; N = ns(DUR)
key = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
log = lambda *a: print(*a, flush=True)

def when(ref):
    """REF -> seconds (lists for shots:*)"""
    if ref == "end": return DUR
    kind, _, arg = ref.partition(":")
    if kind == "t": return float(arg)
    if kind == "line": return LINES[int(arg)]["start"]
    if kind == "lineend": return LINES[int(arg)]["end"]
    if kind == "word":
        w, _, n = arg.partition(":"); n = int(n or 0); k = key(w)
        hits = [x for x in WORDS if key(x["word"]) == k] or [x for x in WORDS if key(x["word"]).startswith(k[:4])]
        if not hits: raise SystemExit(f"sound.json: word not spoken: {w}")
        return max(0.0, hits[min(n, len(hits) - 1)]["start"] - 2 / FPS)
    if kind == "shots": return [s["a"] / FPS for s in SHOTS if s.get({"whip": "whipIn", "punch": "punch"}[arg])]
    raise SystemExit(f"sound.json: bad time ref {ref}")

# ================================================================ voice (+ rider: halve loudness swings, max +-6 dB)
def load_voice():
    x, sr = read_wav(os.path.join(V, "voice.wav")); v = x.mean(0)
    if sr != SR: v = signal.resample_poly(v, SR, sr)
    out = np.zeros(N); out[: min(N, len(v))] = v[:N]
    hop, win = int(0.1 * SR), int(0.4 * SR); kf = kfilt(out)
    cs = np.concatenate([[0.0], np.cumsum(kf ** 2)]); idx = np.arange(0, len(kf), hop)
    lo, hi = np.clip(idx - win // 2, 0, len(kf)), np.clip(idx + win // 2, 0, len(kf))
    Lm = -0.691 + 10 * np.log10((cs[hi] - cs[lo]) / np.maximum(1, hi - lo) + 1e-12); act = Lm > -50
    tgt = np.median(Lm[act]) if act.any() else -23
    g = np.convolve(np.where(act, np.clip((tgt - Lm) * 0.5, -6, 6), 0.0), np.ones(5) / 5, mode="same")
    return st(out * dbg(np.interp(np.arange(N), np.arange(len(g)) * hop, g)))

def duck(depth=-3.0, pre=0.08, post=0.15, att=0.05, rel=0.35):
    ctrl = 1000; nc = int(DUR * ctrl) + 2; va = np.zeros(nc)
    for w in WORDS: va[max(0, int((w["start"] - pre) * ctrl)): int((w["end"] + post) * ctrl)] = 1.0
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl)); env, e = np.zeros(nc), 0.0
    for i in range(nc): e += (ka if va[i] > e else kr) * (va[i] - e); env[i] = e
    return np.interp(np.arange(N) / SR, np.arange(nc) / ctrl, dbg(depth * env))

# ================================================================ music
class Band:
    def __init__(self): self.tr = {}
    def add(self, name, x, t, g=1.0):
        b = self.tr.setdefault(name, np.zeros(N + SR)); i = ns(t)
        if i < 0: x, i = x[-i:], 0
        j = min(len(b), i + len(x))
        if j > i: b[i:j] += g * x[: j - i]
def drone(f, dur, r, vel=0.4):
    t = tt(dur); ph = phase(f * (1 + 0.002 * smooth_noise(len(t), r, 2)))
    return fades(bp(sum((1 / k) * np.sin(k * ph) for k in range(1, 12)) * (0.8 + 0.2 * np.sin(TAU * 5.5 * t)), 120, 3000, 1) * vel, 0.08, 0.2)
def tabor(vel, r):
    t = tt(0.35); return (np.sin(TAU * (120 + 60 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.09) + 0.5 * bp(r.standard_normal(len(t)), 300, 3000) * np.exp(-t / 0.03)) * vel
PAL = {  # tune (8 bars of eighths / 16ths), roots, metre
    "jig": dict(bpm=132, sub=3, tune=[[74, 72, 69, 74, 72, 69], [74, 76, 77, 76, 74, 72], [72, 70, 67, 72, 70, 67], [69, 70, 72, 74, None, None],
                                      [77, 76, 74, 76, 74, 72], [74, 72, 69, 72, 70, 69], [67, 69, 70, 72, 70, 69], [62, None, None, 62, None, None]], roots=[50, 50, 48, 48, 50, 45, 48, 50]),
    "march": dict(bpm=116, sub=2, tune=[[72, 69, 65, 69], [72, 74, 72, None], [70, 67, 64, 67], [70, 72, 70, None], [69, 65, 69, 72], [77, 76, 74, 72], [70, 69, 67, 64], [65, None, None, None]],
                  roots=[41, 41, 36, 36, 41, 46, 36, 41]),
    "pastoral": dict(bpm=92, sub=2, tune=[[67, None, 71, 74], [72, None, 71, 69], [67, None, 64, 67], [69, None, None, None], [71, None, 74, 76], [74, 72, 71, 69], [67, 69, 71, 67], [67, None, None, None]],
                     roots=[43, 43, 48, 50, 43, 47, 48, 43]),
}
# island: F - C - Dm - Bb (2 bars each), marimba hook on F major pentatonic, syncopated log drums
ISL = dict(bpm=104, chords=[[53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53]],
           hook=[[72, None, 69, 72, None, 74, 72, None], [69, None, 67, None, 65, 67, None, None], [74, None, 72, 74, 77, None, 74, None], [72, 69, None, 67, None, 65, None, None]])
def build_island(sections):
    beat = 60 / ISL["bpm"]; e = beat / 2; bar = 4 * beat; B_, r = Band(), rng(11)
    style_at = lambda t: next((s for a, b, s in sections if a <= t < b), None)
    t, k, prev = 0.05, 0, None
    while t < DUR:
        s = style_at(t + 0.01); ch = ISL["chords"][(k // 2) % 4]; hook = ISL["hook"][k % 4]
        if s != prev and s in ("full", "frantic", "epic") and t > 1: B_.add("perc", cymbal(0.35, r, 2.0), t)  # lift into a big section
        if s == "mystic":                                                              # wonder: soft pad + high marimba bells
            if k % 2 == 0: B_.add("pad", pad([m2f(m + 12) for m in ch], 2 * bar, 0.4, r), t)
            for i, m in enumerate([ch[2] + 24, ch[1] + 24, ch[0] + 24, ch[1] + 24]): B_.add("lead", marimba(m2f(m), 0.3, r, 1.6), t + i * beat + 0.5 * beat * (i % 2))
            B_.add("bass", sub(m2f(ch[0] - 24), 3.5 * beat, 0.35), t)
        if s == "epic":                                                                # the big moments: everything + pad + octaves + double drums
            B_.add("pad", pad([m2f(m) for m in ch] + [m2f(ch[0] + 12)], bar, 0.55, r), t)
            for i, m in enumerate(hook):
                if m is None: continue
                B_.add("lead", marimba(m2f(m), 0.85, r), t + i * e); B_.add("lead", marimba(m2f(m + 12), 0.45, r), t + i * e + 0.01)
            for i in range(8): B_.add("pluck", marimba(m2f(ch[i % 3] - 12 + (12 if i % 2 else 0)), 0.45, r, 0.6), t + i * e)
            for b2, down in ((1, True), (1.5, False), (2.5, True), (3, True), (3.5, False)):
                B_.add("strum", ukulele([m2f(m + 12) for m in ch] + [m2f(ch[0] + 24)], 0.6, r, 0.5, down=down), t + b2 * beat)
            for q in range(8): B_.add("drum", log_drum(92 if q % 4 == 0 else 138 if q % 2 else 110, 1.0 if q % 4 == 0 else 0.6, r), t + q * e + r.normal(0, 0.003))
            for q in range(16): B_.add("perc", shaker(0.4 * (1.0 if q % 2 else 0.6), r), t + q * e / 2)
            B_.add("bass", sub(m2f(ch[0] - 24), 2 * beat, 1.0), t); B_.add("bass", sub(m2f(ch[0] - 24), 2 * beat, 0.8), t + 2 * beat)
            if k % 2 == 0: B_.add("perc", cymbal(0.3, r, 2.5), t)
        if s in ("full", "light", "frantic"):
            vel = {"full": 0.8, "light": 0.5, "frantic": 0.9}[s]
            for i, m in enumerate(hook):                                              # marimba hook (light: half the notes, an octave down)
                if m is None or (s == "light" and i % 2): continue
                B_.add("lead", marimba(m2f(m - (12 if s == "light" else 0)), 0.75 * vel, r), t + i * e + r.normal(0, 0.004))
            for i in range(8):                                                       # marimba arpeggio of the chord
                B_.add("pluck", marimba(m2f(ch[i % 3] + (12 if i % 4 == 3 else 0)), 0.35 * vel, r, 0.7), t + i * e + r.normal(0, 0.004))
            for q in range(8):                                                       # shaker on eighths, accent off-beats
                B_.add("perc", shaker(0.35 * vel * (1.0 if q % 2 else 0.6), r), t + q * e + r.normal(0, 0.003))
            B_.add("bass", sub(m2f(ch[0] - 24), 1.5 * beat, 0.8 * vel), t); B_.add("bass", sub(m2f(ch[0] - 24 + 7), beat, 0.6 * vel), t + 2.5 * beat)
            if s != "light":
                for b2, down in ((1, True), (1.5, False), (3, True), (3.5, False)):     # island strum: chk ..chk-a
                    B_.add("strum", ukulele([m2f(m + 12) for m in ch] + [m2f(ch[0] + 24)], 0.5 * vel, r, 0.5, down=down), t + b2 * beat)
                for pos, f0, v in ((0, 92, 1.0), (1.5, 138, 0.7), (2.5, 92, 0.8), (3.25, 123, 0.6), (3.5, 138, 0.7)):  # log drums
                    B_.add("drum", log_drum(f0, v * vel, r), t + pos * beat + r.normal(0, 0.003))
                if s == "frantic":
                    for q in range(8): B_.add("drum", log_drum(184, 0.35, r, 0.3), t + q * e + e / 2)
        elif s == "tense":                                                              # heartbeat log drum + low pad
            if k % 2 == 0: B_.add("pad", pad([m2f(m - 12) for m in ch], 2 * bar, 0.5, r), t)
            for b2 in (0, 0.35, 2, 2.35): B_.add("drum", log_drum(74, 0.55 if b2 in (0, 2) else 0.35, r), t + b2 * beat)
            B_.add("pluck", marimba(m2f(ch[2] + 12), 0.25, r, 1.0), t + 3.5 * beat)
        elif s == "sad":
            if k % 2 == 0: B_.add("pad", pad([m2f(m) for m in ch], 2 * bar, 0.45, r), t)
            for i, m in enumerate([ch[2] + 12, ch[1] + 12, ch[0] + 12]): B_.add("lead", marimba(m2f(m), 0.35, r, 1.4), t + i * 1.2 * beat)
        prev = s; t += bar; k += 1
    return B_
def build_music(pal, sections):
    if pal == "island": return build_island(sections)
    P = PAL[pal]; beat = 60 / P["bpm"]; sub = beat / P["sub"]; bar = 2 * beat; B_, r = Band(), rng(5)
    style_at = lambda t: next((s for a, b, s in sections if a <= t < b), None)
    t, k = 0.05, 0
    while t < DUR:
        s = style_at(t + 0.01); bi = k % 8; root = P["roots"][bi]
        if s in ("full", "light", "frantic"):
            vel = {"full": 0.75, "light": 0.45, "frantic": 0.85}[s]
            for i, m in enumerate(P["tune"][bi]):
                if m is None: continue
                tm = t + i * sub
                if pal == "march": B_.add("lead", glock(m2f(m), 0.7 * vel / 0.75, r, 1.2), tm)
                elif pal == "jig": B_.add("lead", fife(m2f(m + 12), sub * 0.9, 0.65 * vel / 0.75, r), tm)
                else: B_.add("lead", glock(m2f(m + 12), 0.45, r, 1.6), tm)
                if s != "light" or i % P["sub"] == 0: B_.add("pluck", pluck(m2f(m - 12), 0.6 * vel, r, 0.5), tm)
            for b2 in (0, 1):
                if pal == "march": B_.add("bass", brass(m2f(root if b2 == 0 else root + 7), beat * 0.8, vel, r, "tuba"), t + b2 * beat)
                else: B_.add("bass", pluck(m2f(root), 0.7 * vel, r, 0.8), t + b2 * beat); B_.add("bass", pluck(m2f(root + 7), 0.5 * vel, r, 0.5), t + b2 * beat + (P["sub"] - 1) * sub)
            if s != "light" and pal != "pastoral":
                pat = [1.0, 0, 0.5, 0.8, 0, 0.5] if P["sub"] == 3 else [0.9, 0, 0.5, 0.45]
                for i, v in enumerate(pat):
                    if v: B_.add("perc", (tabor(v * vel, r) if pal == "jig" else snare(v * vel, r)), t + i * sub + r.normal(0, 0.003))
            if bi == 0 and pal == "jig": B_.add("drone", drone(m2f(38), bar * 8, r, 0.35 * vel), t)
        elif s == "tense":
            if bi % 2 == 0: B_.add("drone", drone(m2f(root - 12), bar * 2, r, 0.3), t)
            for b2 in (0, 1): B_.add("perc", tabor(0.45, r) * 0.8, t + b2 * beat); B_.add("perc", tabor(0.3, r) * 0.6, t + b2 * beat + 0.16)
        elif s == "sad":
            for i, m in enumerate([62, 65, 69, 67]): B_.add("pluck", pluck(m2f(m), 0.4, r, 1.4), t + i * beat / 2)
        t += bar; k += 1
    return B_
def swell(r, dur=1.6):
    """reversed cymbal + rising noise sweep, peaks at its end (placed so the end lands on the cue)"""
    c = cymbal(0.9, r, dur)[: ns(dur)][::-1]; t = tt(len(c) / SR)
    sweep = bp(r.standard_normal(len(t)), 800, 6000) * (t / t[-1]) ** 2.5 * 0.35
    return (c + sweep) * np.linspace(0.2, 1, len(t)) ** 1.5
STING = {
    "swell": swell,
    "cymbal": lambda r: cymbal(0.8, r, 2.4), "timpani": lambda r: timpani(m2f(38), 0.95, r), "ding": lambda r: glock(m2f(86), 0.8, r, 2.0),
    "stab": lambda r: sum(brass(m2f(m), 0.5, 0.9, r, "stab") for m in (50, 57, 62)),
    "sad_trombone": lambda r: np.concatenate([brass(m2f(m - 12), d, 0.6, r, "horn", scoop=-40, fall=-1.5 if i == 3 else 0)[: ns(0.36 if i < 3 else 1.3)] for i, (m, d) in enumerate([(58, 0.32), (57, 0.32), (56, 0.32), (55, 1.1)])]),
}
LEVEL = {"lead": -3.0, "pluck": -4.0, "bass": -3.5, "perc": -5.5, "drone": -9.0, "stings": -2.0, "strum": -6.0, "drum": -4.5, "pad": -7.5}
def mix_music(B_):
    hall = make_ir(1.2, 9, pre=0.014, hf=1.5); dry = np.zeros((2, N)); wet = np.zeros(N)
    pans = {"lead": 0.25, "pluck": -0.3, "bass": -0.1, "perc": 0.35, "drone": -0.1, "stings": 0.0, "strum": -0.4, "drum": 0.1, "pad": 0.0}
    for k2, x in B_.tr.items():
        x = x[:N]
        if not np.any(x): continue
        x = x * dbg(-20 + LEVEL.get(k2, -6) - integrated(x)); dry += pan(x, pans.get(k2, 0)); wet += 0.2 * x
    return hp(dry + 0.8 * convolve_st(wet, hall)[:, :N], 40, 2)

# ================================================================ sfx
def feet(dur, r, rate, bright=1.0):
    n = ns(dur); y = np.zeros(n); tm = 0.0
    while tm < dur:
        L = ns(0.06); tl = np.arange(L) / SR
        thud = (np.sin(TAU * r.uniform(80, 140) * tl) * 0.6 + lp(r.standard_normal(L), 2500 * bright) * 0.6) * np.exp(-tl / 0.014)
        i = ns(tm); j = min(n, i + L); y[i:j] += thud[: j - i] * r.uniform(0.3, 1.0); tm += r.exponential(1 / rate)
    return y
def popfx(r, f0=1100): t = tt(0.12); return np.sin(phase(f0 * (1 + 1.5 * np.exp(-t / 0.02)))) * np.exp(-t / 0.035) * 0.8
def boing(r): t = tt(0.5); return np.sin(phase(180 * (1 + 0.6 * np.sin(TAU * 9 * t) * np.exp(-t / 0.2)))) * np.exp(-t / 0.18)
def scratch(r):
    t = tt(0.55); f = 300 + 1600 * np.abs(np.sin(TAU * 2.6 * t)) * (1 - t / 0.55)
    return bp(r.standard_normal(len(t)), 200, 5000) * 0.5 * np.sin(phase(f)) * (1 - t / 0.55) + 0.3 * np.sin(phase(f * 0.5)) * (1 - t / 0.55)
def gun(r):
    t = tt(0.35); return fades(bp(r.standard_normal(len(t)), 500, 7000, 2) * np.exp(-t / 0.018) * 0.9 + np.sin(TAU * (70 + 50 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.07) * 0.8, 0.0002, 0.05)
def engine(dur, r, rpm=1800, level=0.5):
    t = tt(dur); ph = phase(np.full(len(t), rpm / 30.0)); y = sum((0.9 / k) * np.sin(k * ph + k) for k in range(1, 9))
    return (lp(y, 900, 2) + 0.25 * bp(r.standard_normal(len(t)), 200, 1500, 1)) * level
ONE = {
    "pop": lambda r: pan(popfx(r) * 0.6, 0.2), "whoosh": lambda r: widen(whoosh(0.32, r, peak=0.5, f_lo=500, f_hi=4000) * 0.9, r),
    "thump": lambda r: st(modal(0.3, [(70, 1.0, 0.12), (140, 0.4, 0.06)], r) * 0.7), "scratch": lambda r: st(scratch(r) * 0.8),
    "chime": lambda r: st(glock(m2f(86), 0.5, r, 2.0) * 0.6), "clink": lambda r: pan(clink(r, 2800, 0.1, 1.0) * 0.4, 0.2),
    "hammer": lambda r: pan(hammer_hit(r, 1.0) * 0.8, 0.15), "gunshot": lambda r: st(gun(r)), "boing": lambda r: st(boing(r) * 0.6),
    "splash": lambda r: widen(splash_big(r) * 0.7, r),
    "steel": lambda r: steel(r), "rivets": lambda r: rivets(r), "crack": lambda r: widen(timber_tear(r) * 0.8, r),
}
# disaster kit (molasses short): a liquid roar, a steel snap, rivets popping like gunfire, slow drips
def roar(d, r):
    n = ns(d); x = lp(np.cumsum(r.normal(0, 1, n)) * 0.002, 900, 2); x = x - lp(x, 25, 2)
    rum = np.sin(phase(np.full(n, 42.0) + 6 * np.sin(TAU * 0.7 * np.arange(n) / SR))) * 0.5
    env = np.minimum(1, np.arange(n) / (0.25 * SR)) * np.minimum(1, (n - np.arange(n)) / (0.5 * SR))
    y = (x / (np.abs(x).max() + 1e-9) + rum * 0.6) * env
    return widen(y * 0.9, r)
def steel(r):
    t = tt(2.2); y = np.zeros_like(t)
    for f0, a, tau in ((233, 1.0, 0.9), (377, 0.7, 0.7), (611, 0.5, 0.5), (987, 0.35, 0.35), (1597, 0.25, 0.2)):
        y += a * np.sin(phase(np.full(len(t), f0 * (1 + 0.01 * r.normal())))) * np.exp(-t / tau)
    y = y / np.abs(y).max() * 0.6 + np.pad(bolt_snap(r), (0, max(0, len(t) - len(bolt_snap(r)))))[: len(t)] * 0.8
    return st(y)
def rivets(r):
    out = np.zeros(ns(1.2))
    for k in range(14):
        x = bolt_snap(r) * (0.5 + 0.5 * r.random()); i = int((k * 0.07 + r.normal(0, 0.012)) * SR); i = max(0, i)
        out[i:i + len(x)] += x[: len(out) - i]
    return widen(out * 0.6, r)
def drips(d, r):
    out = np.zeros(ns(d)); tm = 0.2
    while tm < d - 0.2:
        x = clink(r, 900 + 400 * r.random(), 0.08, 0.6) * 0.5; i = int(tm * SR); out[i:i + len(x)] += x[: len(out) - i]; tm += 0.35 + 0.5 * r.random()
    return st(lp(out, 2500) * 0.8)
def span_sfx(kind, d, r):
    if kind == "roar": return roar(d, r)
    if kind == "drips": return drips(d, r)
    if kind == "water":
        w = water_bed(d, r); return (w[:, : ns(d)] if w.ndim == 2 else widen(w[: ns(d)], r)) * 0.7
    if kind == "crowd": return widen(feet(d, r, 60), r) * 0.9 + widen(babble(d, r, 170, 1.0, rate=4.5, active=0.6)[: ns(d)], r) * 0.35
    if kind == "feet": return pan(feet(d, r, 5, 0.8) * 0.9, -0.1)
    if kind == "stampede": return widen(feet(d, r, 80), r)
    if kind == "applause": return st(applause(d, r, people=40))[:, : ns(d)] * 0.45
    if kind == "laughs": return widen(babble(d, r, 220, 1.4, rate=6.0, active=0.9)[: ns(d)], r) * 0.5
    if kind == "hammering":
        y = np.zeros((2, ns(d))); tm = 0.0
        while tm < d: place(y, pan(hammer_hit(r, 0.8) * 0.5, -0.2 if int(tm * 10) % 2 else 0.25), tm); tm += 0.36
        return y
    if kind == "engine": return pan(engine(d, r), 0.1)
    raise SystemExit(f"sound.json: unknown sfx span kind {kind}")
def build_sfx():
    r = rng(31); S = np.zeros((2, N)); amb = SOUND.get("ambience", "countryside")
    if amb in ("countryside", "town"): S += (0.25 if amb == "town" else 0.35) * breeze(DUR, r, level=1.0, gust=0.15, bright=900)[:, :N]; S += 0.06 * pan(bird_chirps(DUR, r, density=0.35)[:N], 0.3)
    if amb == "night": S += 0.08 * pan(crickets(DUR, r, 3)[:N], 0.1)
    for e in SOUND.get("sfx", []):
        g = e.get("gain", 1.0)
        if "from" in e:
            a, b = when(e["from"]), when(e["to"]); place(S, span_sfx(e["kind"], max(0.1, b - a), r) * g, a)
        else:
            ts = when(e["at"]); ts = ts if isinstance(ts, list) else [ts]
            for tm in ts: place(S, ONE[e["kind"]](r) * g, tm - (0.16 if e["kind"] == "whoosh" else 0))
    return S

def main():
    lv = SOUND.get("levels", {}); v = load_voice(); Lv = integrated(v); log("voice LUFS", round(Lv, 2), "dur", round(DUR, 2))
    secs = [(when(s["from"]), when(s["to"]), s["style"]) for s in SOUND.get("music", [])]
    B_ = build_music(SOUND.get("palette", "jig"), secs); r = rng(77)
    for s in SOUND.get("stings", []):
        ts = when(s["at"]); ts = ts if isinstance(ts, list) else [ts]
        for tm in ts:
            x = STING[s["kind"]](r); B_.add("stings", x, tm - (len(x) / SR if s["kind"] == "swell" else 0))
    music = mix_music(B_); act = np.abs(music).max(0) > 1e-4
    if act.any(): music *= dbg(Lv + lv.get("music_lu", -10.0) - integrated(music[:, act]))
    music *= duck()
    sfx = build_sfx(); sfx *= dbg(Lv + lv.get("sfx_lu", -13.0) - integrated(sfx))
    mix = v + music + sfx; mix *= dbg(-15.0 - integrated(mix))
    c = dbg(-1.2); w = ns(0.005)
    env = np.abs(signal.resample_poly(mix, 4, 1, axis=-1)).max(0).reshape(-1, 4).max(1)[: mix.shape[1]]
    win = np.lib.stride_tricks.sliding_window_view(np.pad(env, (0, w)), w + 1).max(1)[: mix.shape[1]]
    g = np.minimum(1.0, c / np.maximum(win, 1e-9)); kr = 1 - np.exp(-1 / (0.08 * SR)); out = np.empty_like(g); e = 1.0
    for i in range(len(g)): e = g[i] if g[i] < e else e + kr * (g[i] - e); out[i] = e
    mix = fades(mix * out, 0.005, 0.3)
    write_wav(os.path.join(OUT, "mix.wav"), mix); write_wav(os.path.join(OUT, "stem_music.wav"), music); write_wav(os.path.join(OUT, "stem_sfx.wav"), sfx)
    log("mix LUFS", round(integrated(mix), 2), "TP", round(true_peak(mix), 2), "dur", round(mix.shape[1] / SR, 3))

if __name__ == "__main__":
    main()
