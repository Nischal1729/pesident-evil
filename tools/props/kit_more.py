"""Kit "more": items made again after the big kits were baked, in an atlas of their own. The game looks here first
(src/world/dressing/dress.ts), so an item below replaces the one of the same name in kit_dress / kit_room. They stay
written down in their own kit's module: once the Poly Haven sources (fetch.py) are at hand, a full build of that kit takes
them in and the name can go from this list. See kit.py."""
import kit_dress
from kit import Kit

AGAIN = {'body_sheet': kit_dress, 'body_blanket': kit_dress}


def build(only=None):
    K = Kit('more', tex=1024, orm=512, nrm=1024)
    for name, mod in AGAIN.items():
        if not only or name in only:
            fn, w = mod.ITEMS[name]
            fn(K.item(name, w))
    K.finish()
