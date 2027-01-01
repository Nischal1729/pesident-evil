"""
Two voices models on the local GPU, several takes of a line at once (the same prompt in a batch with different dice): Maya 2 Native
(Apache-2.0: twenty Indian-English personas, tags) and VoxCPM2 (Apache-2.0: takes a persona's recording and a description of the acting).
"""
import glob, math, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')); T = f'{ROOT}/media/tts'
os.environ['HF_HOME'] = f'{T}/hf'; os.environ['HF_HUB_OFFLINE'] = '1'
import numpy as np, mlx.core as mx

class Maya:
    sr = 24000
    def __init__(s):
        from mlx_audio.tts.utils import load
        from mlx_audio.tts.models.maya2 import maya2 as M
        s.M, s.m, s.ref = M, load('maya-research/maya2-native'), {}
    def takes(s, text, voice, n=6, seed=0, temp=.9, plain=None, guide=0., ref=None, ref_text=None, max_s=20.):
        """plain + guide: what the tags change against the plain reading is exaggerated by `guide`. ref: a take of the same persona whose mood the line goes on with."""
        m, M = s.m, s.M; mx.random.seed(seed)
        from mlx_audio.lm.models.cache import make_prompt_cache
        codes = refs = None
        if ref:
            if ref not in s.ref: s.ref[ref] = m._reference(ref, 'icl_spk')
            codes, refs = s.ref[ref]
        def start(t):
            p = M.pack_prompt(m._tokenizer, M.normalise_text(t, 'en'), 'en', None if ref else voice, ref_text, codes, None); e = m.compose_inputs(p, refs); c = make_prompt_cache(m.backbone.lm)
            h, l = m(mx.repeat(e, n, axis=0), c); mx.eval(h, l); return c, h, l
        A = start(text); B = start(plain) if guide and plain else None
        mem = m.depth.speaker_memory(refs); eos = m.config.codebook_size; done = np.zeros(n, int); hazard = np.zeros(n); out = []; top = int(max_s * m.config.frame_rate)
        for k in range(top):
            c, h, l = A; lg = l[:, -1].astype(mx.float32)
            if B: q = B[2][:, -1].astype(mx.float32); lg = lg - mx.logsumexp(lg, axis=-1, keepdims=True); q = q - mx.logsumexp(q, axis=-1, keepdims=True); lg = lg + guide * (lg - q)
            sc = lg / temp
            if out:
                pen = np.zeros((n, sc.shape[-1]), np.float32); H = np.stack([np.array(o[:, 0]) for o in out[-12:]], 1)
                for r in range(n): pen[r, H[r]] = .8
                sc = sc - mx.array(pen)
            th = mx.sort(sc, axis=-1)[:, -64:-63]; sc = mx.where(sc < th, -mx.inf, sc); pr = np.array(mx.softmax(sc, axis=-1)); pe = pr[:, eos]
            if k >= 2:
                hazard = 1 - (1 - hazard) * (1 - pe); stop = (pr.argmax(-1) == eos) | (pe >= .35) | (hazard >= .6); done = np.where((done == 0) & stop, k, done)
                if done.all(): break
            sc = sc.at[:, eos].add(-mx.inf); ok = mx.any(mx.isfinite(sc), axis=-1, keepdims=True); sc = mx.where(ok, sc, l[:, -1].astype(mx.float32).at[:, eos].add(-mx.inf))
            cb = mx.random.categorical(sc); cd = m.depth.generate(h[:, -1], cb, mem, .7, 64); mx.eval(cd); out.append(cd)
            f = m.audio_in.frames(cd)[:, None]; A = (c, *m(f, c)); mx.eval(A[1], A[2])
            if B: B = (B[0], *m(f, B[0])); mx.eval(B[2])
        K = mx.stack(out, axis=2); codec = m._load_codec(); res = []
        for r in range(n):
            e = int(done[r]) or K.shape[2]; res.append(np.asarray(codec.decode(K[r:r + 1, :, :e]).reshape(-1).astype(mx.float32)))
        mx.clear_cache(); return res

class Vox:
    sr = 48000
    def __init__(s):
        from mlx_audio.tts.utils import load
        s.m, s.ref = load(f'{T}/vox'), {}
    def takes(s, text, ref, how=None, n=4, seed=0, cfg=2.0, steps=10, prompt=None, prompt_text=None, max_s=20.):
        """ref: a recording of the persona. how: the acting in words. prompt: a recording the line goes on from."""
        m = s.m; mx.random.seed(seed); P, D = m.patch_size, m.audio_vae.latent_dim
        def enc(f, side):
            if (f, side) not in s.ref: s.ref[f, side] = m._encode_wav(f, padding_mode=side); mx.eval(s.ref[f, side])
            return s.ref[f, side]
        ids = m._tokenize((prompt_text or '') + (f'({how})' if how else '') + text); tok = mx.array(ids + [m.audio_start_token], dtype=mx.int32); L = len(ids) + 1
        rt, rf, tm, am = m._make_ref_prefix(enc(ref, 'right')); tok = mx.concatenate([rt, tok]); ft = mx.concatenate([rf, mx.zeros((L, P, D))], axis=0); tm = mx.concatenate([tm, mx.ones(L)]); am = mx.concatenate([am, mx.zeros(L)]); tail = None
        if prompt: tail = enc(prompt, 'left'); q = tail.shape[0]; tok = mx.concatenate([tok, mx.zeros(q, dtype=mx.int32)]); ft = mx.concatenate([ft, tail], axis=0); tm = mx.concatenate([tm, mx.zeros(q)]); am = mx.concatenate([am, mx.ones(q)])
        rep = lambda a: mx.repeat(a[None], n, axis=0)
        te = m.base_lm.embed_tokens(tok[None]) * (m.args.lm_config.scale_emb if m.args.lm_config.use_mup else 1.); dt = te.dtype; tm, am = tm[None].astype(dt), am[None].astype(dt)
        fe = m.enc_to_lm_proj(m.feat_encoder(ft[None].astype(dt))); x = rep((tm[..., None] * te + am[..., None] * fe)[0]); eo, c1 = m.base_lm(x); eo = m.fsq_layer(eo) * am[..., None] + eo * tm[..., None]; h = eo[:, -1]
        ro, c2 = m.residual_lm(m.fusion_concat_proj(mx.concatenate([eo, rep((am[..., None] * fe)[0])], axis=-1))); rh = ro[:, -1]; cond = rep(ft[-1]); seq = [rep(t) for t in (tail[-3:] if tail is not None else [])]; lead = len(seq); done = np.zeros(n, int)
        for k in range(int(max_s * m._encode_sample_rate / (P * m.audio_vae.chunk_size)) if hasattr(m.audio_vae, 'chunk_size') else int(max_s * 6.25)):
            f = m.feat_decoder.sample(mu=mx.concatenate([m.lm_to_dit_proj(h), m.res_to_dit_proj(rh)], axis=-1), n_timesteps=steps, patch_size=P, cond=cond.transpose(0, 2, 1), cfg_value=cfg).transpose(0, 2, 1); seq.append(f)
            ce = m.enc_to_lm_proj(m.feat_encoder(f[:, None].astype(dt))); sp = m.stop_proj(h); st = np.array(mx.argmax(m.stop_head(mx.sigmoid(sp) * sp), axis=-1)).reshape(-1); done = np.where((done == 0) & (k > 2) & (st == 1), k + 1, done)
            if done.all(): break
            o, c1 = m.base_lm(inputs_embeds=ce, cache=c1); h = m.fsq_layer(o[:, -1]); o, c2 = m.residual_lm(inputs_embeds=m.fusion_concat_proj(mx.concatenate([h[:, None], ce], axis=-1)), cache=c2); rh = o[:, -1]; cond = f; mx.eval(h, rh, cond)
        Z = mx.stack(seq, axis=1); res = []; cut = P * m.audio_vae.decode_chunk_size * lead
        for r in range(n): e = lead + (int(done[r]) or Z.shape[1] - lead); res.append(np.asarray(m.audio_vae.decode(Z[r:r + 1, :e].reshape(1, -1, m.feat_dim)).flatten().astype(mx.float32))[cut:])
        mx.clear_cache(); return res
