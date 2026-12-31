"""
Downloads the base models of the firearms (Creative Commons Attribution, via the Objaverse mirror on Hugging Face) to
media/_downloads/obja (gitignored). Credits: public/models/weapons/CREDITS.md. The bat, crossbow, arc gun, Molotov, bolt and
every upgrade part are modelled from scratch in guns.py / crafted.py / thrown.py / attach.py.
"""
import os, urllib.request
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media', '_downloads', 'obja')
MODELS = {                                      # weapon: (Objaverse shard, uid = Sketchfab id)
    'pistol': (82, '5f6ec54257de449cacc8c872660b40d3'),
    'smg': (121, 'd334c362b6534bfeaf21c0dd9dce7392'),
    'rifle': (94, '1fb2407403fd4681a9f047d64304e619'),
    'shotgun': (20, '567b79c2367e4b0d8090a1bafd7cafcc'),
    'revolver': (118, '360c6276282e48109fcca66f31004d81'),
    'lmg': (129, '8c24d7374ea64bdab1c30f49c69d5ed8'),
    'grenade': (37, '0d3ae94a74b747c7b725479acdd4fea2'),
}
os.makedirs(OUT, exist_ok=True)
for name, (shard, uid) in MODELS.items():
    dst = os.path.join(OUT, uid[:8] + '.glb')
    if not os.path.exists(dst):
        with urllib.request.urlopen(f'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-{shard:03d}/{uid}.glb', timeout=300) as r, open(dst, 'wb') as f:
            f.write(r.read())
    print(name, uid, os.path.getsize(dst) // 1024, 'KB')
