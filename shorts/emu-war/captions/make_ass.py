# Burned-in captions for the emu short: 1-3 words per card, upper case, Inter ExtraBold, white with a thick ink
# outline, small pop-in. Timed from voice/words.json (chunk starts on its first word, ends at the next chunk).
import json, re
W = json.load(open("/home/user/emu-short/voice/words.json"))
LINES = {}
for w in W: LINES.setdefault(w["line"], []).append(w)
chunks = []
for li, ws in sorted(LINES.items()):
    cur = []
    for w in ws:
        raw = w["word"]
        cur.append(w)
        n = len(cur)
        if n == 3 or (n >= 2 and len(" ".join(x["word"] for x in cur)) > 14):
            chunks.append(cur); cur = []
    if cur:
        if len(cur) == 1 and chunks and chunks[-1][0]["line"] == li and len(chunks[-1]) < 3: chunks[-1] += cur
        else: chunks.append(cur)
def ts(t):
    t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"
ev = []
for i, c in enumerate(chunks):
    a = c[0]["start"] - 0.05
    b = chunks[i + 1][0]["start"] - 0.05 if i + 1 < len(chunks) and chunks[i + 1][0]["line"] == c[0]["line"] else c[-1]["end"] + 0.25
    if i + 1 < len(chunks): b = min(b, chunks[i + 1][0]["start"] - 0.05)
    txt = " ".join(re.sub(r"[^\w'’]", "", x["word"]) for x in c).upper()
    ev.append(f"Dialogue: 0,{ts(a)},{ts(b)},Cap,,0,0,0,,{{\\fscx80\\fscy80\\t(0,90,\\fscx100\\fscy100)}}{txt}")
head = """[Script Info]
ScriptType: v4.00+
PlayResX: 1440
PlayResY: 2560
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter ExtraBold,108,&H00FFFFFF,&H00FFFFFF,&H00261724,&H80000000,-1,0,0,0,100,100,2,0,1,11,4,2,120,120,500,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
open("/home/user/emu-short/captions/captions.ass", "w").write(head + "\n".join(ev) + "\n")
print(len(ev), "cards")
