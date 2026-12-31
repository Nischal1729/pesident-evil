"""Which Rocketbox avatars become which game bodies, and what to do to each (read by build_bodies.py).

kind     survivor (fingers kept, three 1024 px maps) | infected (no finger bones, 512 px normal / mask maps)
skin     body zones where skin may show (a colour test decides per texel): hand forearm arm torso upleg leg foot neck
long     hands only: the forearm's non-skin texels belong to the sleeve (default); False = short sleeves
drop     materials left out (weapons, stethoscopes)
"""

S = 'survivor'
I = 'infected'
WEAPONS = ['pistol', 'shotgun', 'machinegun']

BODIES = {
    # ---- survivors
    's_m1': dict(src='Male_Adult_06', kind=S, skin=['hand', 'forearm']),
    's_m2': dict(src='Male_Adult_08', kind=S, skin=['hand', 'forearm']),
    's_m3': dict(src='Male_Adult_17', kind=S, skin=['hand'], hat=True),
    's_guard': dict(src='Police_Male_01', kind=S, skin=['hand'], drop=WEAPONS, hat=True, clean=True),
    's_f1': dict(src='Female_Adult_08', kind=S, skin=['hand', 'forearm', 'arm'], long=False),
    's_f2': dict(src='Female_Adult_03', kind=S, skin=['hand', 'forearm', 'arm', 'torso', 'neck', 'foot'], long=False),
    # ---- the crowd
    'z_polo': dict(src='Male_Adult_01', kind=I, skin=['hand', 'forearm', 'arm', 'leg', 'upleg', 'foot'], long=False),
    'z_tee': dict(src='Male_Adult_09', kind=I, skin=['hand', 'forearm', 'arm'], long=False),
    'z_track': dict(src='Male_Adult_10', kind=I, skin=['hand']),
    'z_shirt': dict(src='Male_Adult_11', kind=I, skin=['hand', 'forearm', 'arm'], long=False),
    'z_denim': dict(src='Male_Adult_12', kind=I, skin=['hand']),
    'z_staff': dict(src='Male_Adult_14', kind=I, skin=['hand']),
    'z_office': dict(src='Business_Male_06', kind=I, skin=['hand']),
    'z_lab_m': dict(src='Medical_Male_01', kind=I, skin=['hand']),
    'z_garden': dict(src='Gardener_Male_01', kind=I, skin=[], face_ref=True),
    'z_cardi': dict(src='Female_Adult_09', kind=I, skin=['hand', 'foot', 'neck']),
    'z_sport': dict(src='Sports_Female_02', kind=I, skin=['hand', 'forearm', 'arm', 'torso', 'neck'], long=False),
    'z_teacher': dict(src='Female_Adult_02', kind=I, skin=['hand', 'leg', 'upleg', 'foot']),
    'z_lab_f': dict(src='Medical_Female_02', kind=I, skin=['hand'], drop=['stetoskop']),
    'z_cook': dict(src='Chef_Female_01', kind=I, skin=['hand', 'forearm'], hat=True),
    # ---- specials (deform.py)
    'z_spitter': dict(src='Chef_Female_01', kind=I, skin=['hand', 'forearm'], hat=True, deform='spitter', atlas_of=None),
    'z_screamer': dict(src='Female_Adult_12', kind=I, skin=['hand', 'leg', 'upleg'], deform='screamer'),
    'z_bloater': dict(src='Sports_Male_01', kind=I, skin=['hand', 'forearm', 'arm', 'torso', 'neck', 'upleg', 'leg', 'foot'], long=False, deform='bloater'),
    'z_riot': dict(src='Police_Female_01', kind=I, skin=[], drop=WEAPONS, deform='riot', clean=True),
    'z_brute': dict(src='Sports_Male_04', kind=I, skin=['hand', 'forearm', 'arm', 'torso', 'neck', 'upleg', 'leg'], long=False, deform='brute'),
    'z_crawler': dict(src='Male_Adult_16', kind=I, skin=['hand', 'forearm', 'arm'], long=False, deform='crawler'),
    'z_proctor': dict(src='Medical_Male_03', kind=I, skin=['hand'], drop=['stetoskop'], deform='proctor'),
}
