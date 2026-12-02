# Burned-in captions for the dancing-plague short: 1-3 words per card, upper case, Inter ExtraBold, white with a thick
# ink outline; the word being spoken turns yellow (exact Whisper word timings), small pop-in per card.
import json, re
W = json.load(open("/home/user/plague-short/voice/words.json"))
L = json.load(open("/home/user/plague-short/voice/lines.json"))
line_of = lambda t: next((l["line"] for l in L if l["start"] - 0.2 <= t <= l["end"] + 0.2), -1)
clean = lambda w: re.sub(r"[^\w'’-]", "", w).upper()
chunks, cur = [], []
for w in W:
    if not clean(w["word"]):
        continue
    if cur and (line_of(w["start"]) != line_of(cur[0]["start"]) or len(cur) == 3 or len(" ".join(clean(x["word"]) for x in cur + [w])) > 16
                or re.search(r"[.,!?]$", cur[-1]["word"])):
        chunks.append(cur); cur = []
    cur.append(w)
if cur: chunks.append(cur)
ts = lambda t: f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{max(0, t) % 60:05.2f}"
ev = []
for i, c in enumerate(chunks):
    end = c[-1]["end"] + 0.15
    if i + 1 < len(chunks): end = min(end + 0.3, chunks[i + 1][0]["start"])
    for k, w in enumerate(c):
        a = max(0.0, w["start"] if k else w["start"] - 0.04)
        b = c[k + 1]["start"] if k + 1 < len(c) else end
        txt = " ".join(("{\\c&H3EDCFF&}" + clean(x["word"]) + "{\\c&HFFFFFF&}") if j == k else clean(x["word"]) for j, x in enumerate(c))
        popin = "{\\fscx78\\fscy78\\t(0,80,\\fscx100\\fscy100)}" if k == 0 else ""
        ev.append(f"Dialogue: 0,{ts(a)},{ts(b)},Cap,,0,0,0,,{popin}{txt}")
head = """[Script Info]
ScriptType: v4.00+
PlayResX: 1440
PlayResY: 2560
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter ExtraBold,112,&H00FFFFFF,&H00FFFFFF,&H00261724,&H80000000,-1,0,0,0,100,100,2,0,1,12,4,2,110,110,500,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
open("/home/user/plague-short/captions/captions.ass", "w").write(head + "\n".join(ev) + "\n")
print(len(chunks), "cards,", len(ev), "events")
