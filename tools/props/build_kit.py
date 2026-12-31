"""blender -b --factory-startup -P tools/props/build_kit.py -- <kit> [<kit>...] [--only item,item]  (kits: dress room obja objb)"""
import os, sys, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib, kit
argv = sys.argv[sys.argv.index('--') + 1:]
only = None
if '--only' in argv:
    i = argv.index('--only')
    only = set(argv[i + 1].split(','))
    del argv[i:i + 2]
for name in argv:
    lib.reset()
    lib.MATINFO.clear()
    kit._plain.clear()
    mod = importlib.import_module(f'kit_{name}')
    mod.build(only)
