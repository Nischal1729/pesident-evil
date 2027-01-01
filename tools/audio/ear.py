"""
What a recording sounds like, in numbers, without playing it. Models with open licences only, no code from a model repository is run:
  words        faster-whisper small.en (MIT); letter times from facebook/wav2vec2-base-960h (Apache-2.0)
  melody       Praat through parselmouth (a tool, not shipped)
  feeling      laion/BUD-E-Whisper with the heads of laion/Empathic-Insight-Voice-Small (CC BY 4.0): 0..4 per feeling, arousal 0..4, valence -3..3
  direction    laion/voiceclap-commercial (CC BY 4.0): how well a sentence like "a young woman, whispering through tears" fits the sound
  naturalness  Distill-MOS (MIT), 1..5
  who          microsoft/wavlm-base-plus-sv (speaker likeness), dima806/english_accents_classification (Apache-2.0)
"""
import collections, glob, json, math, os, re, sys, warnings
warnings.filterwarnings('ignore')
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); T = f'{ROOT}/media/tts'
os.environ['HF_HOME'] = f'{T}/hf'; os.environ['HF_HUB_OFFLINE'] = '1'
import numpy as np, soundfile as sf, torch
import torch.nn as nn, torch.nn.functional as F
from scipy import signal
DEV = os.environ.get('EAR_DEV') or ('mps' if torch.backends.mps.is_available() else 'cpu')
SER = ['Arousal', 'Valence', 'Fear', 'Sadness', 'Amusement', 'Elation', 'Distress', 'Shame', 'Anger', 'Warm_vs._Cold']

def snap(repo): return glob.glob(f"{T}/hf/hub/models--{repo.replace('/', '--')}/snapshots/*/")[0]
def load(p, sr=16000):
    x, r = sf.read(p, dtype='float32') if isinstance(p, str) else p
    if x.ndim > 1: x = x.mean(1)
    if r != sr: g = math.gcd(r, sr); x = signal.resample_poly(x, sr // g, r // g)
    return np.asarray(x, np.float32)

NUM = dict(zip('0 1 2 3 4 5 6 7 8 9 10 11 20 22 30 40 41 42 45 50 52 85 90 94 99 100 141 802 830 90.4 5:41 8:02 8:30 8:00 11'.split(),
  'zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twenty|twenty two|thirty|forty|forty one|forty two|forty five|fifty|fifty two|eighty five|ninety|ninety four|ninety nine|one hundred|one four one|eight oh two|eight thirty|ninety point four|five forty one|eight oh two|eight thirty|eight oclock|eleven'.split('|')))
def words(s):
    s = re.sub(r'\[[^]]*\]|\([^)]*\)|<[^>]*>', ' ', s.lower()).replace('s.o.s', 's o s')
    s = ' '.join(NUM.get(w.strip('.,!?%'), w) for w in s.split())
    return re.sub(r'[^a-z ]', '', re.sub(r"[-–.]", ' ', s).replace("'", '').replace('’', '')).split()
def wer(a, b):
    a, b = ''.join(a), ''.join(b)  # by letter: names are spelled a dozen ways
    d = np.arange(len(b) + 1)
    for i, x in enumerate(a, 1):
        p, d = d, np.zeros(len(b) + 1, int); d[0] = i
        for j, y in enumerate(b, 1): d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (x != y))
    return float(d[-1] / max(1, len(a)))

class Clap(nn.Module):
    """VoiceCLAP (small): a Whisper-small encoder and MiniLM with a projection each; written here so that no code from the model's page runs."""
    class Block(nn.Module):
        def __init__(s, d, h):
            super().__init__(); s.h = h; s.attn = nn.ModuleDict(dict(query=nn.Linear(d, d), key=nn.Linear(d, d, bias=False), value=nn.Linear(d, d), out=nn.Linear(d, d)))
            s.attn_ln = nn.LayerNorm(d); s.mlp = nn.Sequential(nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d)); s.mlp_ln = nn.LayerNorm(d)
        def forward(s, x):
            y = s.attn_ln(x); b, n, d = y.shape; q, k, v = (s.attn[c](y).view(b, n, s.h, -1).transpose(1, 2) for c in ('query', 'key', 'value'))
            x = x + s.attn['out'](F.scaled_dot_product_attention(q, k, v).transpose(1, 2).reshape(b, n, d)); return x + s.mlp(s.mlp_ln(x))
    def __init__(s):
        super().__init__()
        from safetensors.torch import load_file
        from transformers import BertConfig, BertModel, PreTrainedTokenizerFast
        p = snap('laion/voiceclap-commercial'); c = json.load(open(p + 'config.json')); d = c['n_state']
        a = s.audio_encoder = nn.Module(); a.conv1 = nn.Conv1d(c['n_mels'], d, 3, padding=1); a.conv2 = nn.Conv1d(d, d, 3, stride=2, padding=1); a.register_buffer('positional_embedding', torch.zeros(c['n_ctx'], d))
        a.blocks = nn.ModuleList([Clap.Block(d, c['n_head']) for _ in range(c['n_layer'])]); a.ln_post = nn.LayerNorm(d); a.proj = nn.Linear(d, c['embed_dim']); e = c['embed_dim']
        s.audio_proj = nn.Sequential(nn.Linear(e, e), nn.GELU(), nn.Linear(e, e)); t = c['text_hidden_dim']
        s.text_encoder = BertModel(BertConfig(vocab_size=c['text_vocab_size'], hidden_size=t, num_hidden_layers=c['text_num_layers'], num_attention_heads=c['text_num_heads'], intermediate_size=c['text_intermediate_size'], max_position_embeddings=c['text_max_position_embeddings'], layer_norm_eps=c['text_layer_norm_eps']), add_pooling_layer=False)
        s.text_proj = nn.Sequential(nn.Linear(t, c['text_proj_hidden'], bias=False), nn.GELU(), nn.Linear(c['text_proj_hidden'], e, bias=False)); s.register_buffer('mel_filters', torch.zeros(c['n_mels'], 201))
        w = load_file(p + 'model.safetensors'); miss, extra = s.load_state_dict(w, strict=False)
        bad = [k for k in miss if 'position_ids' not in k] + [k for k in extra if 'logit' not in k and 'position_ids' not in k]
        if bad: raise SystemExit(f'voiceclap weights do not fit: {bad[:6]}')
        s.tok = PreTrainedTokenizerFast(tokenizer_file=p + 'tokenizer.json', pad_token='[PAD]'); s.eval()
    @torch.inference_mode()
    def audio(s, x):
        x = F.pad(torch.from_numpy(x[:480000]), (0, max(0, 480000 - len(x)))).to(s.mel_filters.device)
        m = torch.stft(x[None], 400, 160, window=torch.hann_window(400, device=x.device), return_complex=True)[..., :-1].abs() ** 2
        m = (s.mel_filters @ m).clamp(min=1e-10).log10(); m = (torch.maximum(m, m.amax() - 8) + 4) / 4; a = s.audio_encoder
        h = F.gelu(a.conv2(F.gelu(a.conv1(m)))).permute(0, 2, 1); h = h + a.positional_embedding[:h.shape[1]]
        for b in a.blocks: h = b(h)
        h = a.proj(a.ln_post(F.avg_pool1d(h.permute(0, 2, 1), 2, 2).permute(0, 2, 1))).mean(1)
        return F.normalize(s.audio_proj(h), dim=-1)[0].cpu().numpy()
    @torch.inference_mode()
    def text(s, ts):
        t = s.tok(ts, padding=True, truncation=True, max_length=256, return_tensors='pt').to(s.mel_filters.device); h = s.text_encoder(input_ids=t['input_ids'], attention_mask=t['attention_mask']).last_hidden_state; m = t['attention_mask'][..., None].float()
        return F.normalize(s.text_proj((h * m).sum(1) / m.sum(1)), dim=-1).cpu().numpy()

class Ear:
    def __init__(s, asr=True):
        from transformers import AutoModelForAudioClassification, AutoFeatureExtractor, WavLMForXVector, Wav2Vec2ForCTC, WhisperModel, WhisperFeatureExtractor
        from safetensors.torch import load_file
        if asr:
            from faster_whisper import WhisperModel as W; s.w = W('small.en', device=DEV, compute_type='float16' if DEV == 'mps' else 'int8', download_root=f'{T}/hf', cpu_threads=6)  # the same words on the GPU in a third of the time
        p = snap('facebook/wav2vec2-base-960h'); s.ctc = Wav2Vec2ForCTC.from_pretrained(p).eval().to(DEV); s.voc = json.load(open(p + 'vocab.json'))
        p = snap('dima806/english_accents_classification'); s.acc = AutoModelForAudioClassification.from_pretrained(p).eval().to(DEV); s.af = AutoFeatureExtractor.from_pretrained(p); s.ind = [k for k, v in s.acc.config.id2label.items() if v == 'indian'][0]
        p = snap('microsoft/wavlm-base-plus-sv'); s.spk = WavLMForXVector.from_pretrained(p).eval().to(DEV); s.sf = AutoFeatureExtractor.from_pretrained(p)
        s.clap = Clap().to(DEV)
        p = snap('laion/BUD-E-Whisper'); s.bud = WhisperModel.from_pretrained(p).encoder.eval().to(DEV); s.bf = WhisperFeatureExtractor(feature_size=80); s.heads = {h: {k: v.float().to(DEV) for k, v in load_file(f'{T}/ser/{h}.safetensors').items()} for h in SER if os.path.exists(f'{T}/ser/{h}.safetensors')}
        import distillmos; s.mos = distillmos.ConvTransformerSQAModel(); s.mos.eval()

    @torch.inference_mode()
    def ser(s, x):
        e = s.bud(s.bf(x[:480000], sampling_rate=16000, return_tensors='pt').input_features.to(DEV)).last_hidden_state.flatten(1); out = {}
        for h, w in s.heads.items():
            y = F.linear(e, w['proj.weight'], w['proj.bias'])
            for i in sorted({int(k.split('.')[1]) for k in w if k.startswith('mlp')}): y = F.linear(F.relu(y), w[f'mlp.{i}.weight'], w[f'mlp.{i}.bias'])
            out[h] = round(float(y), 3)
        return out

    @torch.inference_mode()
    def align(s, x, ws):
        """(word, start, end) for every word of the script, by the letters heard."""
        v = s.voc; lp = torch.log_softmax(s.ctc(torch.from_numpy((x - x.mean()) / (x.std() + 1e-6))[None].to(DEV)).logits[0], -1).cpu().numpy(); N = len(lp)
        ids, own = [], []
        for k, w in enumerate(ws):
            if k: ids.append(v['|']); own.append(-1)
            for c in w.upper(): ids.append(v[c]); own.append(k)
        L = 2 * len(ids) + 1; lab = np.zeros(L, int); lab[1::2] = ids
        if N < len(ids): return [(w, 0., 0.) for w in ws]
        dp = np.full(L, -np.inf); dp[0] = lp[0, 0]; dp[1] = lp[0, lab[1]]; bt = np.zeros((N, L), np.int8); em = lp[:, lab]
        skip = np.zeros(L, bool); skip[2:] = (lab[2:] != 0) & (lab[2:] != lab[:-2])
        for t in range(1, N):
            a = np.stack([dp, np.concatenate([[-np.inf], dp[:-1]]), np.where(skip, np.concatenate([[-np.inf] * 2, dp[:-2]]), -np.inf)]); b = a.argmax(0); bt[t] = b; dp = a[b, np.arange(L)] + em[t]
        j = L - 1 if dp[-1] > dp[-2] else L - 2; path = np.zeros(N, int)
        for t in range(N - 1, -1, -1): path[t] = j; j -= int(bt[t, j])
        h = len(x) / 16000 / N; out = []
        for k, w in enumerate(ws):
            q = [t for t in range(N) if path[t] % 2 and own[path[t] // 2] == k]; out.append((w, round(q[0] * h, 3), round((q[-1] + 1) * h, 3)) if q else (w, 0., 0.))
        return out

    def melody(s, x):
        import parselmouth
        snd = parselmouth.Sound(x.astype(np.float64), 16000); p = snd.to_pitch_ac(0.01, 60, very_accurate=False, silence_threshold=.03, voicing_threshold=.45, octave_cost=.02, octave_jump_cost=.6, voiced_unvoiced_cost=.14, pitch_ceiling=650)
        f = p.selected_array['frequency']; t = p.xs(); e = np.sqrt(np.convolve(x * x, np.ones(400) / 400, 'same')); db = 20 * np.log10(np.interp(t, np.arange(len(x)) / 16000, e) + 1e-6)
        return t, f, db

    @torch.inference_mode()
    def __call__(s, p, text, light=False):
        """text: what should be said (no tags)."""
        x = load(p); r = {}; pk = np.abs(x).max() + 1e-9; x = x / pk * .7
        e = np.sqrt(np.convolve(x * x, np.ones(320) / 320, 'same')); on = np.nonzero(e > max(.0025, e.max() * .018))[0]; a, b = (on[0], on[-1]) if len(on) else (0, len(x) - 1)
        r['dur'] = round((b - a) / 16000, 2); r['tail'] = round(float(e[-400:].max() / (e.max() + 1e-9)), 3)
        want = words(text)
        seg = list(s.w.transcribe(x, beam_size=4, condition_on_previous_text=False, language='en')[0]); r['h'] = ' '.join(q.text.strip() for q in seg); r['wer'] = round(min(wer(want, words(r['h'])), wer(want, words(re.sub(r'\d', lambda m: f' {m[0]} ', re.sub(r'\b[Jj]eans\b|\b[Gg]enes\b', 'jeans', r['h']))))), 3)  # 141 may be one-four-one
        al = s.align(x, want); t, f, db = s.melody(x); v = f > 0; r['al'] = al
        sp = np.zeros(len(t), bool)
        for w, q0, q1 in al: sp |= (t >= q0) & (t <= q1)
        r['voiced'] = round(float((v & sp).sum() / max(1, sp.sum())), 3)  # a whisper has next to none
        speech = sum(q1 - q0 for _, q0, q1 in al); gaps = [(round(al[k + 1][1] - al[k][2], 2), k) for k in range(len(al) - 1)]
        inner = sum(g for g, _ in gaps if g < .18); r['rate'] = round(len(want) / max(.2, speech + inner), 2); r['pauses'] = [(g, al[k][0]) for g, k in gaps if g >= .18]
        if (v & sp).sum() > 8:
            st = np.where(v, 12 * np.log2(np.maximum(f, 1) / 100), np.nan); q = st[v & sp]; m = np.median(q); r['f0'] = round(float(100 * 2 ** (m / 12)), 1)
            lo, hi = np.percentile(q, [5, 95]); r['range'] = round(float(hi - lo), 1); r['move'] = round(float(np.std(q)), 2)
            wp = []
            for w, q0, q1 in al:
                k = (t >= q0 - .01) & (t <= q1 + .01); kv = k & v; wp.append((float(np.nanpercentile(st[kv], 90) - m) if kv.sum() > 2 else np.nan, float(db[k].max()) if k.any() else -60, (q1 - q0) / max(2, len(w)) ** .7))
            P = np.array(wp); P[:, 0] = np.where(np.isnan(P[:, 0]), np.nanmedian(P[:, 0]) if np.isfinite(P[:, 0]).any() else 0, P[:, 0])
            z = (P - P.mean(0)) / (P.std(0) + [1.0, 1.5, .02]); r['prom'] = [round(float(c), 2) for c in z @ [.45, .3, .25]]
            # the tune of the last voiced third of a second against the level of the line
            k = np.nonzero(v & sp)[0]; last = k[t[k] > t[k[-1]] - .14]; before = k[(t[k] <= t[k[-1]] - .14) & (t[k] > t[k[-1]] - .6)]; r['end'] = round(float(np.median(st[last]) - m), 1); r['slope'] = round(float(np.median(st[last]) - np.median(st[before])), 1) if len(before) > 3 else 0.
            # first and last third: does the line go anywhere
            n = len(q) // 3; r['arc'] = round(float(np.median(q[-n:]) - np.median(q[:n])), 1) if n else 0
        else: r.update(f0=0, range=0, move=0, prom=[0] * len(want), end=0, slope=0, arc=0)
        loud = db[sp] if sp.any() else db; r['dyn'] = round(float(np.percentile(loud, 95) - np.percentile(loud, 20)), 1)
        X = np.abs(signal.stft(x, 16000, nperseg=512, noverlap=352)[2]) ** 2; fr = np.fft.rfftfreq(512, 1 / 16000); g = np.interp(np.arange(X.shape[1]) * .01, t, (v & sp).astype(float)) > .5
        if g.sum() < 8: g[:] = True
        M = X[:, g].mean(1); r['effort'] = round(float(10 * np.log10(M[(fr > 1000) & (fr < 5000)].sum() / M[(fr > 50) & (fr <= 1000)].sum())), 1)  # a shout carries its energy high up
        y = s.af(x, sampling_rate=16000, return_tensors='pt'); r['ind'] = round(float(torch.softmax(s.acc(y.input_values.to(DEV)).logits[0].cpu(), -1)[s.ind]), 2)
        y = s.sf(x, sampling_rate=16000, return_tensors='pt'); q = s.spk(y.input_values.to(DEV)).embeddings[0].cpu().numpy(); r['emb'] = [round(float(c), 4) for c in q / np.linalg.norm(q)]
        q = s.clap.audio(x[a:b + 1]); r['clap'] = [round(float(c), 4) for c in q]; r['ser'] = s.ser(x[a:b + 1])
        y = x if len(x) > 16000 else np.pad(x, (0, 16000 - len(x))); r['mos'] = round(float(s.mos(torch.from_numpy(y)[None]).flatten()[0]), 2)
        return r
