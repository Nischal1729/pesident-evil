#!/usr/bin/env python3
"""Fetch the Poly Haven (CC0) models used by kit_dress.py / kit_obj.py into tools/props/_downloads (gitignored)."""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '_downloads')
UA = {'User-Agent': 'Mozilla/5.0 asset-fetch'}
MODELS = '''bench_vice_01 metal_tool_chest metal_toolbox industrial_storage_cart tool_cart Drill_01 cross_pein_hammer adjustable_wrench
combination_wrench bolt_cutters_01 metal_jerrycan power_box_01 utility_box_01 vintage_radio_transceiver medical_box ammo_box wooden_military_crate
potted_plant_01 Megaphone_01 clipboard plastic_crate_02 circuit_board vintage_electric_kettle brass_pot_01 brass_pot_02 pot_enamel_01 small_lpg_tank
SchoolChair_01 SchoolDesk_01 cardboard_box_01 trashbag vintage_suitcase wheelchair_01 concrete_road_barrier concrete_road_barrier_02 WetFloorSign_01
old_tyre flood_lights Lantern_01 throw_pillows_01 industrial_microscope chemistry_set metal_trash_can Barrel_01 barrel_03 metal_office_desk
steel_frame_shelves_01 worn_metal_rack projector_screen hand_truck covered_car portable_generator korean_fire_extinguisher_01 vintage_crutches_01
plastic_bottle_gallon binder_notebook industrial_pastic_container Television_01 rusted_wheel_rim_01 crowbar_01'''.split()


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()


def fetch(mid):
    d = os.path.join(OUT, mid)
    if os.path.exists(os.path.join(d, 'done')):
        return mid, 0
    f = json.loads(get(f'https://api.polyhaven.com/files/{mid}'))['gltf']['1k']['gltf']
    n = 0
    items = {f'{mid}.gltf': f['url'], **{k: v['url'] for k, v in f['include'].items()}}
    for rel, url in items.items():
        p = os.path.normpath(os.path.join(d, rel))
        assert p.startswith(d)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        b = get(url)
        n += len(b)
        open(p, 'wb').write(b)
    open(os.path.join(d, 'done'), 'w').write('')
    return mid, n


if __name__ == '__main__':
    with ThreadPoolExecutor(6) as ex:
        tot = 0
        for mid, n in ex.map(fetch, sys.argv[1:] or MODELS):
            tot += n
        print(f'{tot / 1e6:.1f} MB')
