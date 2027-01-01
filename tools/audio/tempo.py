"""
The one thing that is edited in a take: the silences between words. The voices hold a pause twice or half as long as the script wants;
taking a piece out of silence (or putting one in) leaves no trace, unlike any change of pitch or speed. Breaths, sighs and laughs are not silence and stay.
"""
import re
import numpy as np
from ear import load, words
FULL = dict(slow=.85, easy=.5, quick=.32, rush=.2); HELD = dict(slow=.55, easy=.4, quick=.28, rush=.18); COMMA = dict(slow=.32, easy=.22, quick=.14, rush=.1)

def plan(acted, pace):
    """Silence wanted after each word (numbered as ear.words gives them): (seconds, exact). exact: a [pause 0.7s] of the script."""
    out = []
    for t in re.findall(r'\[pause ([\d.]+)s?\]|\[[^]]*\]|(\S+)', acted):
        if t[0] and out: out[-1] = (float(t[0]), True); continue
        if not t[1]: continue
        n = len(words(t[1])); c = t[1].rstrip('"”’)\'')
        if not n: continue
        out += [(.12, False)] * (n - 1); out.append((HELD[pace], False) if c.endswith('...') else (FULL[pace], False) if c[-1:] in '.!?:;' else (COMMA[pace], False) if c[-1:] == ',' else (.12, False))
    return out

def quiet(x, sr):
    """Silent stretches [a, b) in samples."""
    w = int(.02 * sr); e = np.sqrt(np.convolve(x * x, np.ones(w) / w, 'same')); off = e < max(.0016, e.max() * .012); d = np.diff(np.concatenate([[0], off.astype(int), [0]])); return [(a, b) for a, b in zip(np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]) if b - a > .05 * sr]

def tempo(ear, x, sr, acted, pace):
    """x with its pauses as directed."""
    want = plan(acted, pace); ws = words(re.sub(r'\[[^]]*\]', ' ', acted))
    if len(ws) != len(want) or len(ws) < 2: return x
    al = ear.align(load((x / (np.abs(x).max() + 1e-9) * .7, sr)), ws); mid = [(al[k][2] + al[k + 1][1]) / 2 for k in range(len(al) - 1)]; q = quiet(x, sr); out, at = [], 0
    gaps = {}
    for a, b in q:
        if a < .02 * sr or b > len(x) - .02 * sr: continue
        t = (a + b) / 2 / sr; k = int(np.argmin([0 if al[n][2] - .08 <= t <= al[n + 1][1] + .08 else abs(m - t) for n, m in enumerate(mid)]))
        if al[k][1] < t < al[k + 1][2]: gaps.setdefault(k, []).append((a, b))
    for k in sorted(gaps):
        g = sorted(gaps[k], key=lambda r: r[0] - r[1]); total = sum(b - a for a, b in g); sec, exact = want[k]; lim = int(sec * sr)
        if total <= lim * (1 if exact else 1.15) and not (exact and total < lim * .8): continue
        a, b = g[0]; n = b - a; new = max(int(.05 * sr), n - (total - lim)) if total > lim else n + lim - total; 
        if a < at: continue
        half = min(new, n) // 2; out.append(x[at:a + half]); at = b - half
        if new > n: room = x[a + n // 5: b - n // 5]; room = np.concatenate([room, room[::-1]]); out.append(np.tile(room, (new - n) // len(room) + 1)[:new - n])  # more of the same quiet, not nothing
    out.append(x[at:]); return np.concatenate(out)
