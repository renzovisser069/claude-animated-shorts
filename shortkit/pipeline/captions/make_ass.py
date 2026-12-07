# python make_ass.py <short dir> [word|karaoke|chunk]  ->  <short>/build/captions.ass (1440 x 2560, burned in by render/finish.sh)
#   word     the reference look: ONE word at a time (two when the first is tiny: "a tree", "the road"), big white
#            Inter ExtraBold with a thick black outline, centred a little below the middle, small pop-in per word
#   karaoke  1-3 words per card, the word being spoken turns yellow (dancing-plague short)
#   chunk    1-3 words per card, plain white, low in frame (emu short)
# Timings: <short>/build/voice/words.json (Whisper word timings of the final voice: exact).
import json, os, re, sys

SHORT = os.path.abspath(sys.argv[1]); STYLE = sys.argv[2] if len(sys.argv) > 2 else "word"
V = os.path.join(SHORT, "build", "voice")
W = json.load(open(os.path.join(V, "words.json"))); L = json.load(open(os.path.join(V, "lines.json")))
line_of = lambda t: next((l["line"] for l in L if l["start"] - 0.2 <= t <= l["end"] + 0.2), -1)
clean = lambda w: re.sub(r"[^\w'’-]", "", w).upper()
ts = lambda t: f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{max(0.0, t) % 60:05.2f}"
W = [w for w in W if clean(w["word"])]
SMALL = {"A", "AN", "THE", "TO", "OF", "IN", "ON", "AT", "IS", "IT", "AND", "BUT", "OR", "HE", "SHE", "WE", "I", "MY", "HIS", "HER"}

def chunks(maxw, maxc):
    out, cur = [], []
    for w in W:
        if cur and (line_of(w["start"]) != line_of(cur[0]["start"]) or len(cur) == maxw or len(" ".join(clean(x["word"]) for x in cur + [w])) > maxc
                    or re.search(r"[.,!?]$", cur[-1]["word"]) or (maxw <= 2 and clean(cur[-1]["word"]) not in SMALL)):
            out.append(cur); cur = []
        cur.append(w)
    if cur: out.append(cur)
    return out

POP = "{\\fscx72\\fscy72\\t(0,90,\\fscx100\\fscy100)}"
ev = []
if STYLE == "word":
    cs = chunks(2, 12)
    for i, c in enumerate(cs):
        a = max(0.0, c[0]["start"] - 0.03); b = cs[i + 1][0]["start"] - 0.03 if i + 1 < len(cs) else c[-1]["end"] + 0.4
        b = min(b, c[-1]["end"] + 0.6)
        ev.append(f"Dialogue: 0,{ts(a)},{ts(b)},Cap,,0,0,0,,{POP}{' '.join(clean(x['word']) for x in c)}")
    style = "Style: Cap,Inter ExtraBold,150,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,-1,0,0,0,100,100,1,0,1,14,3,5,90,90,0,1"
    pos = "{\\pos(720,1600)}"
    ev = [e.replace(",,{", ",," + pos + "{", 1) for e in ev]
else:
    cs = chunks(3, 16)
    for i, c in enumerate(cs):
        end = c[-1]["end"] + 0.15
        if i + 1 < len(cs): end = min(end + 0.3, cs[i + 1][0]["start"])
        if STYLE == "chunk":
            ev.append(f"Dialogue: 0,{ts(max(0, c[0]['start'] - 0.04))},{ts(end)},Cap,,0,0,0,,{POP}{' '.join(clean(x['word']) for x in c)}")
            continue
        for k, w in enumerate(c):
            a = max(0.0, w["start"] if k else w["start"] - 0.04); b = c[k + 1]["start"] if k + 1 < len(c) else end
            txt = " ".join(("{\\c&H3EDCFF&}" + clean(x["word"]) + "{\\c&HFFFFFF&}") if j == k else clean(x["word"]) for j, x in enumerate(c))
            ev.append(f"Dialogue: 0,{ts(a)},{ts(b)},Cap,,0,0,0,,{POP if k == 0 else ''}{txt}")
    style = "Style: Cap,Inter ExtraBold,112,&H00FFFFFF,&H00FFFFFF,&H00261724,&H80000000,-1,0,0,0,100,100,2,0,1,12,4,2,110,110,500,1"
head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1440
PlayResY: 2560
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
{style}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
os.makedirs(os.path.join(SHORT, "build"), exist_ok=True)
open(os.path.join(SHORT, "build", "captions.ass"), "w").write(head + "\n".join(ev) + "\n")
print(STYLE, len(ev), "events ->", os.path.join(SHORT, "build", "captions.ass"))
