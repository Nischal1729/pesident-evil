"""Kit "more": items made again after the big kits were baked, in an atlas of their own. The game looks here first
(src/world/dressing/dress.ts), so an item below replaces the one of the same name in kit_dress / kit_room. They stay
written down in their own kit's module: once the Poly Haven sources (fetch.py) are at hand, a full build of that kit takes
them in and the name can go from this list. After building it, run trim_kits.py: it takes the replaced items out of the two
big kits' files. See kit.py."""
import kit_dress
import kit_room
from kit import Kit

AGAIN = {n: kit_dress for n in ('body_sheet', 'body_blanket', 'body_bag', 'banner', 'banner_torn', 'helmet', 'shoe', 'speaker', 'bottle', 'duffel', 'tyre', 'wetfloor', 'lpg', 'wheelchair', 'small_gen', 'handtruck', 'extinguisher')}
AGAIN |= {n: kit_room for n in ('fridge', 'visicooler', 'clipboard', 'megaphone', 'microscope', 'pc', 'pc_on', 'laptop', 'hosebox', 'extbox', 'be_bench', 'lantern', 'jug', 'plates', 'vessel', 'vessel_tipped', 'stove', 'parcan', 'balloons')}


def build(only=None):
    K = Kit('more', tex=2048, orm=1024, nrm=1024)
    for name, mod in AGAIN.items():
        if not only or name in only:
            fn, w = mod.ITEMS[name]
            fn(K.item(name, w))
    K.finish()
