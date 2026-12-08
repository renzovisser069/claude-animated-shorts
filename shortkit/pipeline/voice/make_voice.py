"""Emotional voice-over for a short: python make_voice.py <short dir> [line,line,...]  (only those lines)
Voice: cloned from script.json voice_ref (default: ref_narrator.wav, our own narrator). Two engines: Chatterbox Turbo (emotion tags [angry] [fear] [happy]
[surprised] [crying] [dramatic] [sarcastic] [whispering] + non-verbal [laugh] [gasp] [sigh] [chuckle] [sniff] [groan])
and the original Chatterbox (exaggeration knob up to 2.0). Every line gets several takes; each take is checked by
Whisper (must say the scripted words) and scored for the line's emotion (superb/hubert emotion classifier + pitch and
loudness swing). The best take per line is kept; the lines are joined with acted pauses into voice.wav, and Whisper
word timings of the final file go to words.json."""
import json, os, re, sys, time
import numpy as np, soundfile as sf, torch, librosa
from chatterbox.tts_turbo import ChatterboxTurboTTS
from chatterbox.tts import ChatterboxTTS
from faster_whisper import WhisperModel
from transformers import pipeline

SHORT = os.path.abspath(sys.argv[1])
SCRIPT = json.load(open(os.path.join(SHORT, "script.json")))
OUT = os.path.join(SHORT, "build", "voice"); os.makedirs(OUT, exist_ok=True)
TAKES = os.path.join(OUT, "takes"); os.makedirs(TAKES, exist_ok=True)
REF = os.path.normpath(os.path.join(SHORT, SCRIPT.get("voice_ref", os.path.join(os.path.dirname(os.path.abspath(__file__)), "ref_narrator.wav"))))
if not os.path.exists(REF): REF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ref_narrator.wav")
# script.json lines: {text, emotion (surprise|fear|ang|hap|sad|calm), tagged (Turbo text with [tags]), pause (s after), orig (also try the original engine)}
LINES = [(l["text"], l["emotion"], l.get("tagged", l["text"]), l.get("pause", 0.35), l.get("orig", True)) for l in SCRIPT["lines"]]
# peak lines: "seeds" = more Turbo takes, "explore" = minimum takes before the early stop may end the line
PEAK = [(l.get("seeds"), l.get("explore", 1)) for l in SCRIPT["lines"]]
SEEDS_T, SEEDS_O = int(os.environ.get("SEEDS_T", 3)), int(os.environ.get("SEEDS_O", 2))
# early stop: a correct take scoring at least this ends the line (saves ~half the generation time, same pick quality)
GOOD = {"surprise": 1.35, "fear": 1.35, "ang": 1.2, "hap": 1.25, "sad": 0.75, "calm": -0.05}
ORIG_EX = {"surprise": (1.8, 0.25), "fear": (1.6, 0.25), "ang": (2.0, 0.2), "hap": (1.8, 0.25), "sad": (0.6, 0.5), "calm": (0.35, 0.5)}

words = lambda s: re.findall(r"[a-z0-9]+", s.lower().replace("’", "").replace("'", ""))
_ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
def _say(n):
    """integer -> spoken words; 4-digit years 1100-2099 as pairs ("fifteen eighteen", "twenty twelve")"""
    if n < 20: return [_ONES[n]]
    if n < 100: return [_TENS[n // 10]] + ([_ONES[n % 10]] if n % 10 else [])
    if 1100 <= n < 2100 and n % 100 and not (2000 <= n < 2010): return _say(n // 100) + (_say(n % 100) if n % 100 >= 10 else ["oh"] + _say(n % 100))
    if n < 1000: return _say(n // 100) + ["hundred"] + (_say(n % 100) if n % 100 else [])
    return _say(n // 1000) + ["thousand"] + (_say(n % 1000) if n % 1000 else [])
class _Num(dict):  # digits Whisper writes ("900") == the words the script says ("nine hundred")
    def get(self, k, d=None): return _say(int(k)) if k.isdigit() and len(k) < 7 else d
NUM = _Num()
# Whisper spelling variants are not errors; interjections come from [laugh] / [gasp] tags
SAME = {"neighbors": "neighbours", "strasburg": "strasbourg", "trofea": "troffea", "trafea": "troffea", "trofia": "troffea", "troffia": "troffea",
        "guildhalls": "guild halls", "color": "colour", "favorite": "favourite", "gray": "grey"}
INTERJ = {"uh", "um", "ha", "haha", "hahaha", "ah", "oh", "hm", "hmm", "huh", "mm"}
def norm(ws):
    out = []
    for w in ws:
        w = SAME.get(w, w); out += NUM.get(w, w.split())
    out = ["one" if w == "a" and i + 1 < len(out) and out[i + 1] in ("hundred", "thousand") else w for i, w in enumerate(out)]
    return [w for w in out if w not in INTERJ]
def wer(ref, hyp):
    r, h = norm(words(ref)), norm(words(hyp))
    d = np.arange(len(h) + 1, dtype=float)
    for i in range(1, len(r) + 1):
        prev, d[0] = d.copy(), i
        for j in range(1, len(h) + 1):
            d[j] = min(prev[j] + 1, d[j - 1] + 1, prev[j - 1] + (r[i - 1] != h[j - 1]))
    return d[-1] / max(1, len(r))

def swing(y, sr):
    """pitch swing (semitones std over voiced frames) + loudness swing (dB std): yin + an energy gate (fast)"""
    rms = librosa.feature.rms(y=y, frame_length=1024, hop_length=256)[0]
    f0 = librosa.yin(y, fmin=60, fmax=500, sr=sr, frame_length=1024, hop_length=256)
    n = min(len(f0), len(rms)); f0, rr = f0[:n], rms[:n]
    voiced = (rr > 0.08 * rr.max()) & np.isfinite(f0) & (f0 > 65) & (f0 < 480)
    from scipy.signal import medfilt
    f = medfilt(f0, 7)[voiced]                        # yin jitters; a median filter keeps the melody, drops octave blips
    if len(f) > 10:
        s12 = 12 * np.log2(f / np.median(f))
        st = float((np.percentile(s12, 90) - np.percentile(s12, 10)) / 2.56)   # robust std (10-90 % range)
    else:
        st = 0.0
    r2 = rr[rr > 0.02 * rr.max()]
    loud = float(np.std(20 * np.log10(r2 + 1e-6))) if len(r2) else 0.0
    return min(st, 6.0), loud

def score(target, probs, st, loud):
    p = {k: probs.get(k, 0.0) for k in ("ang", "hap", "sad", "neu")}
    arousal = p["ang"] + p["hap"]
    if target in ("ang", "hap", "sad"):
        base = p[target]
    elif target == "calm":
        base = p["neu"] + 0.5 * p["sad"]
        return base - 0.05 * st
    else:
        base = arousal
    return base + 0.08 * st + 0.02 * loud

def main():
    only = set(map(int, sys.argv[2].split(","))) if len(sys.argv) > 2 else None
    turbo = ChatterboxTurboTTS.from_pretrained(device="cpu")
    orig = ChatterboxTTS.from_pretrained(device="cpu")
    asr = WhisperModel("small.en", device="cpu", compute_type="int8")
    emo = pipeline("audio-classification", model="superb/hubert-large-superb-er", device="cpu")
    report = json.load(open(os.path.join(OUT, "takes.json"))) if os.path.exists(os.path.join(OUT, "takes.json")) else {}
    for li, (ref_txt, target, ttxt, _p, use_orig) in enumerate(LINES):
        if only is not None and li not in only:
            continue
        cands = [("turbo", s) for s in range(PEAK[li][0] or SEEDS_T)] + ([("orig", s) for s in range(SEEDS_O)] if use_orig else [])
        rows = []
        for eng, seed in cands:
            torch.manual_seed(1000 * li + seed + (500 if eng == "orig" else 0))
            t0 = time.time()
            if eng == "turbo":
                w = turbo.generate(ttxt, audio_prompt_path=REF, temperature=0.85); sr = turbo.sr
            else:
                ex, cfg = ORIG_EX[target]
                txt = re.sub(r"\[[a-z ]+\]\s*", "", ttxt)
                w = orig.generate(txt, audio_prompt_path=REF, exaggeration=ex, cfg_weight=cfg, temperature=0.8); sr = orig.sr
            y = w.squeeze(0).numpy().astype(np.float32)
            idx = np.where(np.abs(y) > 0.01)[0]
            y = y[max(0, idx[0] - int(0.02 * sr)): idx[-1] + int(0.06 * sr)] if len(idx) else y
            f = os.path.join(TAKES, f"L{li:02d}_{eng}{seed}.wav"); sf.write(f, y, sr)
            segs, _ = asr.transcribe(f, beam_size=5)
            hyp = " ".join(s.text.strip() for s in segs)
            e = wer(ref_txt, hyp)
            probs = {d["label"]: d["score"] for d in emo(f, top_k=4)}
            st, loud = swing(y, sr)
            sc = score(target, probs, st, loud) - (5 if e > 0.12 else 0)
            dur = len(y) / sr
            rate = len(words(ref_txt)) / dur
            if rate < 1.6 or rate > 4.6:
                sc -= 2
            rows.append({"file": f, "eng": eng, "seed": seed, "wer": round(e, 3), "hyp": hyp, "probs": {k: round(v, 3) for k, v in probs.items()},
                         "pitch_st": round(st, 2), "loud_db": round(loud, 2), "dur": round(dur, 2), "score": round(sc, 3), "secs": round(time.time() - t0)})
            print(f"L{li:02d} {eng}{seed} wer={e:.2f} {target} score={sc:.2f} {rows[-1]['probs']} st={st:.1f} | {hyp}", flush=True)
            if e <= 0.05 and sc >= GOOD.get(target, 9) and len(rows) >= max(PEAK[li][1], 2 if target in ("calm", "sad") else 1):
                break
        best = max(rows, key=lambda r: r["score"])
        report[str(li)] = {"target": target, "best": best, "takes": rows}
        json.dump(report, open(os.path.join(OUT, "takes.json"), "w"), indent=1)
        print(f"L{li:02d} BEST {best['eng']}{best['seed']} score={best['score']}", flush=True)
    print("DONE")

if __name__ == "__main__":
    main()
