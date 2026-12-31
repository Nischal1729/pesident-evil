"""
Pesident Evil -- weapon builder entry point (Blender 5.2, headless).

    python3 tools/weapons/fetch.py                                     # source models -> media/_downloads/obja (gitignored)
    blender -b --factory-startup -P tools/weapons/build.py -- all      # or: -- rifle crossbow ...
    node tools/weapons/pack.mjs                                        # raw GLBs -> public/models/weapons (WebP + meshopt)

See wlib.py for the pipeline and docs/ARCHITECTURE.md ("Weapons") for the node contract.
"""
import os, sys, importlib, traceback
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wlib as W                                                      # noqa: E402

REG = {}
for mod in ('guns', 'crafted', 'thrown'):
    try:
        REG.update({k: (mod, k) for k in importlib.import_module(mod).WEAPONS})
    except ModuleNotFoundError as e:
        if e.name != mod:
            raise
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
names = list(REG) if not argv or argv == ['all'] else argv
for n in names:
    W.L.reset()
    W.MATINFO.clear()
    try:
        importlib.import_module(REG[n][0]).WEAPONS[n]().finish()
    except Exception:
        traceback.print_exc()
        print('[weapons] FAILED', n)
