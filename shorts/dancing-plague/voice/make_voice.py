"""Emotional voice-over for "The City That Couldn't Stop Dancing".
Voice: the emu-short narrator, cloned from ref.wav. Two engines: Chatterbox Turbo (emotion tags [angry] [fear] [happy]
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

OUT = os.path.dirname(os.path.abspath(__file__))
TAKES = os.path.join(OUT, "takes"); os.makedirs(TAKES, exist_ok=True)
REF = os.path.join(OUT, "ref.wav")
# (scripted words, emotion target, turbo text with tags, pause after s, use the original engine too)
# targets: hap / ang / sad / calm / fear / surprise (fear + surprise = maximum arousal: loud, wide pitch swings)
LINES = [
    ("In 1518, an entire city started dancing, and couldn't stop.", "surprise", "[surprised] In 1518, an entire city started dancing... and couldn't stop!", 0.35, True),
    ("The doctors' cure? More dancing.", "hap", "[sarcastic] The doctors' cure? [chuckle] More dancing!", 0.55, True),
    ("It's July in Strasbourg. A woman named Frau Troffea steps into the street and starts to dance.", "calm", "[whispering] It's July, in Strasbourg. A woman named Frau Troffea steps into the street... and starts to dance.", 0.35, True),
    ("No music. No reason. She just keeps going.", "fear", "[fear] No music. No reason. She just... keeps... going.", 0.35, True),
    ("Her neighbours stare. Some of them laugh.", "hap", "Her neighbours stare. [laugh] Some of them laugh!", 0.2, False),
    ("She dances for days.", "surprise", "[surprised] She dances for days!", 0.4, True),
    ("Within a week, thirty-four people have joined her.", "surprise", "[gasp] Within a week, thirty-four people have joined her!", 0.25, True),
    ("Within a month, it's around four hundred.", "fear", "[fear] Within a month, it's around four hundred!", 0.5, True),
    ("So the city's doctors make their diagnosis: hot blood.", "ang", "[dramatic] So the city's doctors make their diagnosis... hot blood!", 0.3, True),
    ("And the only cure for hot blood is to dance it out.", "hap", "[happy] And the only cure for hot blood is to dance it out!", 0.4, True),
    ("The council clears two guild halls, builds a wooden stage, and hires a band.", "hap", "[happy] The council clears two guild halls, builds a wooden stage, and hires a band!", 0.2, True),
    ("Pipers, drummers, even professional dancers, to keep everyone moving.", "hap", "[happy] Pipers! Drummers! Even professional dancers, to keep everyone moving!", 0.45, True),
    ("Luckily, the music was free.", "hap", "[happy] Luckily, the music was free! [laugh]", 0.35, False),
    ("Unluckily, it made everything worse.", "sad", "[sigh] Unluckily... it made everything worse.", 0.45, False),
    ("More people joined in, until the city panicked and banned music and public dancing completely.", "ang", "[angry] More people joined in, until the city panicked, and banned music and public dancing completely!", 0.5, True),
    ("Historians think it was stress. A year of famine, disease and fear,", "sad", "[sigh] Historians think it was stress. A year of famine, disease and fear,", 0.1, False),
    ("spreading from person to person, like a yawn across a room.", "calm", "[whispering] spreading from person to person... like a yawn across a room.", 0.45, True),
    ("In the end, the dancers were taken to a shrine in the hills, given little red shoes,", "sad", "[crying] In the end, the dancers were taken to a shrine in the hills, given little red shoes,", 0.1, False),
    ("and slowly, the dancing stopped.", "sad", "and slowly... the dancing stopped. [sniff]", 0.55, False),
    ("Which makes it the only plague in history that came with its own live band.", "hap", "[chuckle] Which makes it the only plague in history that came with its own live band!", 0.8, True),
]
SEEDS_T, SEEDS_O = 3, 2
ORIG_EX = {"surprise": (1.8, 0.25), "fear": (1.6, 0.25), "ang": (2.0, 0.2), "hap": (1.8, 0.25), "sad": (0.6, 0.5), "calm": (0.35, 0.5)}

words = lambda s: re.findall(r"[a-z0-9']+", s.lower().replace("’", "'"))
NUM = {"1518": ["fifteen", "eighteen"], "400": ["four", "hundred"], "34": ["thirty", "four"]}
def norm(ws):
    out = []
    for w in ws:
        out += NUM.get(w, [w.replace("thirtyfour", "thirty four")])
    return [w for w in out if w not in ("uh", "um")]
def wer(ref, hyp):
    r, h = norm(words(ref)), norm(words(hyp))
    d = np.arange(len(h) + 1, dtype=float)
    for i in range(1, len(r) + 1):
        prev, d[0] = d.copy(), i
        for j in range(1, len(h) + 1):
            d[j] = min(prev[j] + 1, d[j - 1] + 1, prev[j - 1] + (r[i - 1] != h[j - 1]))
    return d[-1] / max(1, len(r))

def swing(y, sr):
    f0, vf, _ = librosa.pyin(y, fmin=60, fmax=500, sr=sr, frame_length=1024)
    f0 = f0[vf & np.isfinite(f0)]
    st = float(np.std(12 * np.log2(f0 / np.median(f0)))) if len(f0) > 10 else 0.0
    rms = librosa.feature.rms(y=y)[0]; rms = rms[rms > 0.02 * rms.max()]
    loud = float(np.std(20 * np.log10(rms + 1e-6))) if len(rms) else 0.0
    return st, loud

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
    only = set(map(int, sys.argv[1].split(","))) if len(sys.argv) > 1 else None
    turbo = ChatterboxTurboTTS.from_pretrained(device="cpu")
    orig = ChatterboxTTS.from_pretrained(device="cpu")
    asr = WhisperModel("small.en", device="cpu", compute_type="int8")
    emo = pipeline("audio-classification", model="superb/hubert-large-superb-er", device="cpu")
    report = json.load(open(os.path.join(OUT, "takes.json"))) if os.path.exists(os.path.join(OUT, "takes.json")) else {}
    for li, (ref_txt, target, ttxt, _p, use_orig) in enumerate(LINES):
        if only is not None and li not in only:
            continue
        cands = [("turbo", s) for s in range(SEEDS_T)] + ([("orig", s) for s in range(SEEDS_O)] if use_orig else [])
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
        best = max(rows, key=lambda r: r["score"])
        report[str(li)] = {"target": target, "best": best, "takes": rows}
        json.dump(report, open(os.path.join(OUT, "takes.json"), "w"), indent=1)
        print(f"L{li:02d} BEST {best['eng']}{best['seed']} score={best['score']}", flush=True)
    print("DONE")

if __name__ == "__main__":
    main()
