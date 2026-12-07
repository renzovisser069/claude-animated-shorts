// Word cues: every cut, reaction and camera punch is tied to a spoken word. words.json = Whisper word timings of the
// final voice ({word,start,end}); lines.json = each script line's span ({line,start,end,emotion}).
export const FPS = 30;
export type Word = { word: string; start: number; end: number };
export type Line = { line: number; start: number; end: number; emotion?: string };
export type Cues = { cue: (word: string, n?: number) => number; lineStart: (i: number) => number; lineEnd: (i: number) => number; total: number };
const LEAD = 2; // reactions land 0-3 frames before the word onset
export const makeCues = (words: Word[], lines: Line[], tail = 24): Cues => {
  const ws = words.map((w) => ({ ...w, key: w.word.toLowerCase().replace(/[^a-z0-9]/g, "") }));
  const cue = (word: string, n = 0) => {
    const k = word.toLowerCase().replace(/[^a-z0-9]/g, "");
    let hits = ws.filter((w) => w.key === k);
    if (hits.length <= n) hits = ws.filter((w) => w.key.startsWith(k.slice(0, 4)) || (k.startsWith(w.key.slice(0, 4)) && w.key.length > 3));
    const h = hits[Math.min(n, hits.length - 1)];
    if (!h) throw new Error(`cue word not found: ${word}`);
    return Math.max(0, Math.round(h.start * FPS) - LEAD);
  };
  const lineStart = (i: number) => Math.round(lines[i].start * FPS), lineEnd = (i: number) => Math.round(lines[i].end * FPS);
  return { cue, lineStart, lineEnd, total: lineEnd(lines.length - 1) + tail };
};
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 3;
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
