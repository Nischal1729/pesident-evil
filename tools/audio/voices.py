"""
Speaks every line of the campaign with Kokoro (Apache-2.0 weights, run locally) and writes public/audio/vo/<id>.mp3 and
public/audio/vo.json (seconds per line). Nothing is ever played: check.py listens to the files with a speech recogniser.

  node tools/audio/dump.mjs > media/tts/lines.json
  media/tts/venv/bin/python tools/audio/voices.py [id ...]
"""
import hashlib, json, os, re, subprocess, sys
import numpy as np
import soundfile as sf
from scipy import signal
from kokoro_onnx import Kokoro

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
T = f'{ROOT}/media/tts'
OUT = f'{ROOT}/public/audio/vo'
SR = 24000

# who → voice blend, speed, semitones (formants move along, a little of it makes another person), effect
CAST = {
    'meera': dict(v={'hf_alpha': .55, 'af_heart': .45}, speed=1.04, st=0, fx='radio'),
    'kamath': dict(v={'hm_omega': .6, 'bm_george': .4}, speed=.98, st=0, fx='phone'),
    'basavaraj': dict(v={'hm_psi': .65, 'am_onyx': .35}, speed=1.0, st=-1.6, fx='dry'),
    'rahul': dict(v={'hm_psi': .5, 'am_puck': .5}, speed=1.1, st=.4, fx='dry'),
    'ananya': dict(v={'hf_beta': .55, 'af_bella': .45}, speed=1.08, st=0, fx='dry'),
    'manjunath': dict(v={'hm_omega': .7, 'am_fenrir': .3}, speed=.98, st=-1.3, fx='dry'),
    'leela': dict(v={'hf_alpha': .5, 'bf_emma': .5}, speed=1.05, st=-.7, fx='dry'),
    'shanthamma': dict(v={'hf_beta': .7, 'bf_isabella': .3}, speed=.95, st=-1.8, fx='dry'),
    'zoya': dict(v={'hf_beta': .45, 'af_kore': .55}, speed=1.12, st=.3, fx='dry'),
    'kiran': dict(v={'hm_psi': .4, 'am_liam': .6}, speed=1.14, st=1.2, fx='dry'),
    'divya': dict(v={'hf_alpha': .5, 'af_sarah': .5}, speed=1.04, st=.9, fx='dry'),
    'arjun': dict(v={'hm_omega': .4, 'am_echo': .6}, speed=.9, st=.3, fx='dry'),
    'invigilator': dict(v={'hm_omega': .5, 'bm_lewis': .5}, speed=.92, st=-1, fx='hall'),
    'proctor': dict(v={'hm_omega': .5, 'bm_lewis': .5}, speed=.76, st=-3, fx='proctor'),
    'student': dict(v={'hm_psi': .3, 'am_michael': .7}, speed=1.0, st=0, fx='dry'),
    'news': dict(v={'hf_alpha': .3, 'bf_alice': .7}, speed=1.06, st=0, fx='tv'),
    'pa': dict(v={'hf_beta': .3, 'af_sky': .7}, speed=1.0, st=.6, fx='horn'),
    'infected': dict(v={'hm_psi': .5, 'am_michael': .5}, speed=.82, st=-.6, fx='whisper'),
}
# who is there in person after all, or speaks through something
FX = {'booth_who': 'dry', 'booth_show': 'dry', 'booth_back': 'dry', 'yes_meera': 'dry', 'in_exam': 'hall', 'end_sent': 'dry',
      'bus_hello': 'door', 'bus_door': 'door', 'c4_kamath': 'dry', 'leela_hi': 'door', 'shanta_hi': 'door', 'zoya_hi': 'door', 'kiran_hi': 'door'}
SPEED = {'in_late': 1.0, 'dv_srn': 1.16, 'c1_fall': 1.14, 'c5_gate': 1.12, 'in_lock': 1.1, 'c1_run': 1.12, 'in_ten': 1.14, 'dv_lost': .84, 'c4_hard': .9,
         'c4_show': .96, 'booth_show': .9, 'end_reg': .9, 'yes_divya': .88, 'dv_new': .92, 'booth_who': .9, 'ar_name': .84}
FEMALE = {'mu_seat', 'mu_notes', 'mu_dosa', 'mu_here'}


# names the American phonemiser gets wrong
SAY = {'Smriti': 'smɹˈɪtiː', 'Chhatri': 'tʃˈʌtɹiː', 'Meera': 'mˈiːɹaː', 'Kamath': 'kˈaːmət', 'Basavaraj': 'bˈʌsəʋəɹˌaːdʒ', 'Shanthamma': 'ʃˈaːntəmmaː', 'Manjunath': 'mˈʌndʒuːnˌaːt',
       'Divya': 'dˈɪʋjaː', 'Arjun': 'ˈʌɹdʒun', 'Ananya': 'ənˈʌnjaː', 'Rahul': 'ɹˈaːhul', 'Zoya': 'zˈɔjaː', 'Kiran': 'kˈɪɹən', 'Leela': 'lˈiːlaː', 'dosa': 'dˈoːsaː'}


def accent(p: str, old: bool) -> str:
    """espeak's American phonemes nudged towards the way English is spoken in Bengaluru (more so by the older people)."""
    for a, b in (('oʊ', 'oː'), ('eɪ', 'eː'), ('ɾ', 't'), ('ɚ', 'əɹ'), ('ɜː', 'əː')) + ((('t', 'ʈ'), ('d', 'ɖ'), ('ʈʃ', 'tʃ'), ('ɖʒ', 'dʒ'), ('sʈ', 'st')) if old else ()):
        p = p.replace(a, b)
    return p


def phon(k, q: str) -> str:
    parts = re.split(r'\b(' + '|'.join(SAY) + r')\b', q)
    out = ''
    for n, s in enumerate(parts):
        if n % 2: out += (' ' if out and out[-1] not in ' ' else '') + SAY[s]
        elif re.search(r'\w', s): out += (' ' if out and s[0] == ' ' else '') + k.tokenizer.phonemize(s, 'en-us') + (' ' if s[-1] == ' ' else '')
        else: out += s
    return re.sub(r'\s+', ' ', out).strip()


def shift(x, st):
    """Pitch and formants together, length kept: resample, then stretch back with a phase-locked overlap-add (WSOLA)."""
    if abs(st) < .05: return x
    r = 2 ** (st / 12)
    y = signal.resample(x, max(8, int(len(x) / r)))
    return wsola(y, r)


def wsola(x, r):
    """Time-stretch by r (output is r times as long)."""
    N, H, S = 1024, 256, 256
    w = np.hanning(N)
    n = int(len(x) * r)
    out, norm = np.zeros(n + N), np.zeros(n + N)
    x = np.pad(x, (S, N + S + H))
    prev = 0
    for k in range(0, n, H):
        want = int(k / r)
        if k:
            ref = x[prev + H + S: prev + H + S + N]
            a = max(0, want)
            seg = x[a: a + N + 2 * S]
            if len(seg) < N + 2 * S or len(ref) < N: break
            c = signal.fftconvolve(seg, ref[::-1], 'valid')
            pos = a + int(np.argmax(c)) - S
        else: pos = 0
        out[k:k + N] += x[pos + S: pos + S + N] * w
        norm[k:k + N] += w
        prev = pos
    return (out / np.maximum(norm, 1e-3))[:n]


def bp(x, lo, hi, order=4):
    return signal.sosfilt(signal.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def comp(x, thr=.12, ratio=3.0):
    e = np.sqrt(signal.sosfilt(signal.butter(1, 14, fs=SR, output='sos'), x * x).clip(1e-9))
    g = np.where(e > thr, (e / thr) ** (1 / ratio - 1), 1)
    return x * g


def reverb(x, rt, wet, lo=250, hi=4200, seed=3, pre=.018):
    n = int(SR * rt)
    ir = np.random.default_rng(seed).normal(size=n) * np.exp(-6.9 * np.arange(n) / n)
    ir = bp(ir, lo, hi, 2); ir[:int(.004 * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum())
    w = np.convolve(np.pad(x, (int(pre * SR), 0)), ir)
    return np.pad(x, (0, len(w) - len(x))) + wet * w


def whisper(x):
    """Speech with the voice taken out: the vocal tract filter of each frame driven by noise."""
    N, H, P = 600, 150, 22
    w = np.hanning(N); rng = np.random.default_rng(5)
    x = np.append(x[0], x[1:] - .92 * x[:-1])
    out = np.zeros(len(x) + N)
    for k in range(0, len(x) - N, H):
        f = x[k:k + N] * w; e = (f * f).sum()
        if e < 1e-6: continue
        r = signal.fftconvolve(f, f[::-1])[N - 1: N + P]; r[0] *= 1.0005
        R = r[np.abs(np.subtract.outer(np.arange(P), np.arange(P)))]
        a = np.linalg.solve(R, r[1:])
        g = np.sqrt(max(1e-12, r[0] - a @ r[1:]) / N)
        out[k:k + N] += signal.lfilter([1], np.append(1, -a), rng.normal(size=N) * g) * w
    return bp(out, 350, 7000, 2)


def norm(x, rms=.11):
    """Same loudness for everybody: RMS of the loud parts, soft peaks."""
    f = np.sqrt(np.convolve(x * x, np.ones(1200) / 1200, 'same'))
    lvl = np.sqrt(np.mean(f[f > f.max() * .25] ** 2)) + 1e-9
    y = x * rms / lvl
    return np.tanh(y * 1.05) / 1.05


def effect(x, fx):
    n = np.random.default_rng(len(x)).normal(size=len(x) + SR)
    if fx == 'radio':
        y = comp(norm(bp(x, 190, 5200, 2), .16), .1, 4)
        y = np.tanh(2.1 * y) / 2.1 + bp(n[:len(y)], 900, 6000, 1) * .0011
        return y
    if fx == 'phone':
        y = comp(norm(bp(x, 330, 3300), .16), .1, 4); return np.tanh(2.4 * y) / 2.4 + bp(n[:len(y)], 500, 3300, 1) * .0009
    if fx == 'tv': return reverb(comp(norm(bp(x, 160, 6500, 2), .15), .1, 3), .22, .18)
    if fx == 'horn':
        y = norm(bp(x, 420, 3600), .17); y = np.tanh(3 * y) / 3
        d = np.zeros(len(y) + int(.62 * SR))
        for t, g in ((0, 1), (.17, .34), (.31, .2), (.52, .11)): d[int(t * SR): int(t * SR) + len(y)] += g * y
        return reverb(d, .9, .3)
    if fx == 'hall': return reverb(norm(x), 1.5, .38)
    if fx == 'door': return reverb(signal.sosfilt(signal.butter(2, 1700, fs=SR, output='sos'), norm(x)) * 1.2, .3, .3, hi=1800)
    if fx == 'proctor':
        y = norm(x)
        t = np.arange(len(y)) / SR
        low = shift(y, -5); m = min(len(y), len(low)); y = y[:m] + low[:m] * .32 + whisper(np.pad(y, (0, 700)))[:m] * .4
        return reverb(np.tanh(1.5 * y * (1 + .08 * np.sin(2 * np.pi * 27 * t[:m]))) / 1.5, 1.9, .34, hi=3000)
    if fx == 'whisper':
        w = whisper(np.pad(x, (0, 700)))[:len(x)]; return reverb(w / (np.abs(w).max() + 1e-6) + .5 * x / (np.abs(x).max() + 1e-6), .3, .12)
    return reverb(norm(x), .16, .07)


def main():
    os.makedirs(OUT, exist_ok=True); os.makedirs(f'{T}/raw', exist_ok=True)
    lines = json.load(open(f'{T}/lines.json'))
    only = set(sys.argv[1:])
    k = Kokoro(f'{T}/models/kokoro-v1.0.onnx', f'{T}/models/voices-v1.0.bin')
    man_path = f'{ROOT}/public/audio/vo.json'
    man = json.load(open(man_path)) if os.path.exists(man_path) else {}
    man = {l['id']: man[l['id']] for l in lines if l['id'] in man}
    for l in lines:
        i, c = l['id'], CAST[l['who']]
        if only and i not in only: continue
        blend = {'hf_beta': .5, 'af_river': .5} if i in FEMALE else c['v']
        style = sum(k.get_voice_style(v) * w for v, w in blend.items())
        speed = SPEED.get(i, c['speed'])
        text = l['text'].replace('I D', 'I-D').replace('C S', 'C-S').replace('G J B', 'G-J-B').replace('M R D', 'M-R-D').replace('B E', 'B-E')
        key = hashlib.sha1(json.dumps([text, blend, speed, l['who'] != 'news', 5]).encode()).hexdigest()[:12]
        raw = f'{T}/raw/{i}_{key}.wav'
        if not os.path.exists(raw):
            parts = []
            for q in re.split(r'\s*\.\.\.\s*', text):
                if not re.search(r'\w', q): parts.append(np.zeros(int(.32 * SR))); continue
                p = phon(k, q)
                if l['who'] != 'news': p = accent(p, l['who'] in ('manjunath', 'basavaraj', 'shanthamma', 'kamath', 'proctor', 'invigilator'))
                p = ''.join(ch for ch in p if ch in k.tokenizer.vocab)
                x, _ = k.create(p, voice=style, speed=speed, is_phonemes=True, trim=True)
                if parts: parts.append(np.zeros(int((.42 if l['who'] != 'proctor' else .3) * SR)))
                parts.append(x)
            sf.write(raw, np.concatenate(parts), SR)
        x, _ = sf.read(raw)
        y = effect(shift(x, c['st']), FX.get(i, c['fx']))
        y = norm(y, .055 if c['fx'] == 'whisper' else .11)
        # trim the silence, soften the ends
        a = np.nonzero(np.abs(y) > .004)[0]; y = y[max(0, a[0] - 400): a[-1] + 1600]
        f = min(240, len(y) // 4); y[:f] *= np.linspace(0, 1, f); y[-f * 4:] *= np.linspace(1, 0, f * 4)
        if i == 'in_news2': y = y[:-1200]  # the broadcast is cut off
        wav = f'{T}/raw/{i}.fx.wav'; sf.write(wav, y, SR)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '48k', '-ac', '1', f'{OUT}/{i}.mp3'], check=True)
        man[i] = round(len(y) / SR, 2)
        print(i, man[i], flush=True)
    order = {l['id']: n for n, l in enumerate(lines)}
    json.dump(dict(sorted(man.items(), key=lambda e: order[e[0]])), open(man_path, 'w'), separators=(',', ':'))
    gone = [f for f in os.listdir(OUT) if f[:-4] not in order]
    if gone: print('no longer in the script:', gone)


main()
