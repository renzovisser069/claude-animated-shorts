"""python assemble_voice.py <short dir> [tempo, e.g. 1.07]\nPick the best take per line from takes.json (re-scored with apostrophe-blind word matching), join the lines with the
acted pauses into voice.wav (24 kHz), and write words.json from Whisper word timings of the final file."""
import json, os, re, sys
import numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
SHORT = os.path.abspath(sys.argv[1])
TEMPO = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
sys.argv = [sys.argv[0], SHORT]
from make_voice import LINES, score, NUM, OUT  # noqa: E402
words = lambda s: re.findall(r"[a-z0-9]+", s.lower().replace("’", "").replace("'", ""))
SAME = {"neighbors": "neighbours", "strasburg": "strasbourg", "trofea": "troffea", "trafea": "troffea", "trofia": "troffea", "troffia": "troffea",
        "guildhalls": "guild halls", "fifes": "pipers"}
INTERJ = {"uh", "um", "ha", "haha", "hahaha", "ah", "oh", "hm", "hmm", "huh", "mm"}
def norm(ws):
    out = []
    for w in ws:
        w = SAME.get(w, w)
        out += NUM.get(w, w.split())
    return [w for w in out if w not in INTERJ]
def wer(ref, hyp):
    r, h = norm(words(ref)), norm(words(hyp))
    d = np.arange(len(h) + 1, dtype=float)
    for i in range(1, len(r) + 1):
        prev, d[0] = d.copy(), i
        for j in range(1, len(h) + 1):
            d[j] = min(prev[j] + 1, d[j - 1] + 1, prev[j - 1] + (r[i - 1] != h[j - 1]))
    return d[-1] / max(1, len(r))

def squeeze(y, sr, thr=0.015, keep=0.28):
    """shorten every silent run inside a take to `keep` seconds (breaths, sighs and laughs are not silent, so they stay)"""
    fr = int(0.01 * sr); n = len(y) // fr
    env = np.array([np.abs(y[i * fr:(i + 1) * fr]).max() for i in range(n)])
    out, i = [], 0
    while i < n:
        j = i
        while j < n and env[j] < thr: j += 1
        if j > i:
            run = y[i * fr:j * fr]; k = int(keep * sr)
            out.append(run if len(run) <= k else np.concatenate([run[: k // 2], run[-(k - k // 2):]]))
            i = j
        else:
            out.append(y[i * fr:(i + 1) * fr]); i += 1
    out.append(y[n * fr:])
    return np.concatenate(out)

PAUSE_K = 0.7
rep = json.load(open(os.path.join(OUT, "takes.json")))
# <short>/voice_override.json: {"<line index>": "Lxx_turbo1.wav"} to force a take (bad pronunciation, extra words...)
ovp = os.path.join(SHORT, "voice_override.json")
override = json.load(open(ovp)) if os.path.exists(ovp) else {}
sr0, parts, chosen, spans, tcur = None, [], {}, [], 0.15
for li, (ref, target, _t, pause, _o) in enumerate(LINES):
    rows = rep[str(li)]["takes"]
    for r in rows:
        r["wer2"] = wer(ref, r["hyp"])
        rate = len(words(ref)) / r["dur"]
        r["score2"] = score(target, r["probs"], r["pitch_st"], r["loud_db"]) - (5 if r["wer2"] > 0.12 else 0) - (2 if rate < 1.6 or rate > 4.6 else 0)
    best = next((r for r in rows if os.path.basename(r["file"]) == override.get(str(li))), None) or max(rows, key=lambda r: r["score2"])
    y, sr = sf.read(best["file"])
    y = squeeze(y, sr)
    sr0 = sr0 or sr
    assert sr == sr0
    parts += [y.astype(np.float32), np.zeros(int(pause * PAUSE_K * sr), np.float32)]
    spans.append({"line": li, "start": round(tcur, 3), "end": round(tcur + len(y) / sr, 3), "emotion": target}); tcur += len(y) / sr + int(pause * PAUSE_K * sr) / sr
    chosen[li] = {"take": os.path.basename(best["file"]), "target": target, "score": round(best["score2"], 3), "wer": round(best["wer2"], 3), "probs": best["probs"], "hyp": best["hyp"]}
    print(f"L{li:02d} {target:8s} {chosen[li]['take']:14s} score={best['score2']:.2f} wer={best['wer2']:.2f} {best['probs']} | {best['hyp']}")
lead = np.zeros(int(0.15 * sr0), np.float32)
y = np.concatenate([lead] + parts)
peak = np.abs(y).max(); y = y / peak * 0.89
sf.write(os.path.join(OUT, "voice_raw.wav"), y, sr0)
import subprocess
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(OUT, "voice_raw.wav"), "-af", f"atempo={TEMPO}", os.path.join(OUT, "voice.wav")], check=True)
for sp in spans: sp["start"] = round(sp["start"] / TEMPO, 3); sp["end"] = round(sp["end"] / TEMPO, 3)
y, _ = sf.read(os.path.join(OUT, "voice.wav"))
json.dump(chosen, open(os.path.join(OUT, "chosen.json"), "w"), indent=1)
json.dump(spans, open(os.path.join(OUT, "lines.json"), "w"), indent=1)
print("voice.wav", round(len(y) / sr0, 2), "s")
# word timings of the final file
from faster_whisper import WhisperModel  # noqa: E402
asr = WhisperModel("small.en", device="cpu", compute_type="int8")
segs, _ = asr.transcribe(os.path.join(OUT, "voice.wav"), word_timestamps=True, beam_size=5)
W = [{"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segs for w in s.words]
json.dump(W, open(os.path.join(OUT, "words.json"), "w"), indent=0)
import shutil  # noqa: E402
for fn in ("words.json", "lines.json"): shutil.copy(os.path.join(OUT, fn), os.path.join(SHORT, fn))
print(len(W), "words; words.json + lines.json copied into the short")
