"""Which Rocketbox avatars become which game bodies, and what to do to each (read by build_bodies.py).

kind     survivor (fingers kept, three 1024 px maps) | infected (no finger bones, 512 px normal / mask maps)
skin     body zones where skin may show (a colour test decides per texel): hand forearm arm torso upleg leg foot neck
long     hands only: the forearm's non-skin texels belong to the sleeve (default); False = short sleeves
kurta    the shirt continues into printed panels to the knee (cloth.py)
drop     materials left out (weapons, stethoscopes)
"""

S = 'survivor'
I = 'infected'
WEAPONS = ['pistol', 'shotgun', 'machinegun']

BODIES = {
    # ---- survivors
    's_m1': dict(src='Male_Adult_06', kind=S, skin=['hand', 'forearm'], cut='side', nape=True, clean=[]),
    's_m2': dict(src='Male_Adult_20', kind=S, skin=['hand', 'forearm'], cut='thick'),
    's_m3': dict(src='Male_Adult_17', kind=S, skin=['hand'], hat=True),
    's_m4': dict(src='Male_Adult_07', kind=S, skin=['hand', 'forearm'], cut='crop'),
    's_guard': dict(src='Police_Male_01', kind=S, skin=['hand'], drop=WEAPONS, hat=True, clean=[], acc=()),
    's_f1': dict(src='Female_Adult_08', kind=S, skin=['hand', 'forearm', 'arm'], long=False),
    's_f2': dict(src='Female_Adult_01', kind=S, skin=['hand', 'forearm', 'neck'], kurta=dict(top=0.985, hem=0.50), hairline=[68, 66, 55, 34, 6, 4, -500, -500, -500]),
    's_f3': dict(src='Female_Adult_17', kind=S, skin=['hand', 'forearm', 'arm', 'neck'], long=False, kurta=dict(top=0.985, hem=0.60, accent='#d9cdb8', print='')),
    's_f4': dict(src='Female_Adult_15', kind=S, skin=['hand', 'neck'], kurta=dict(skirt=True, accent='#cdb98a', gap=0.075, dot=0.0068), hairline=[68, 66, 55, 34, 6, 4, -500, -500, -500]),
    's_f5': dict(src='Female_Adult_07', kind=S, skin=['hand', 'neck']),
    # ---- people with a job: the driver, the nurse, the aunty from the canteen, a lecturer
    's_driver': dict(src='Male_Adult_14', kind=S, skin=['hand'], acc=()),
    's_nurse': dict(src='Medical_Female_02', kind=S, skin=['hand'], drop=['stetoskop']),
    's_aunty': dict(src='Female_Adult_02', kind=S, skin=['hand', 'foot'], kurta=dict(skirt=True, accent='#b9a06a', print=''), acc=()),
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
    'z_blouse': dict(src='Female_Adult_01', kind=I, skin=['hand', 'forearm', 'neck'], kurta=dict(top=0.985, hem=0.52, accent='#c8b78c', gap=0.036, dot=0.0036), hairline=[68, 66, 55, 34, 6, 4, -500, -500, -500]),
    'z_top': dict(src='Female_Adult_17', kind=I, skin=['hand', 'forearm', 'arm', 'neck'], long=False),
    'z_teacher': dict(src='Female_Adult_02', kind=I, skin=['hand', 'foot'], kurta=dict(skirt=True, accent='#b9a06a', print='')),
    'z_lab_f': dict(src='Medical_Female_02', kind=I, skin=['hand'], drop=['stetoskop']),
    'z_cook': dict(src='Chef_Female_01', kind=I, skin=['hand', 'forearm'], hat=True, acc=()),
    # ---- specials (deform.py)
    'z_spitter': dict(src='Chef_Female_01', kind=I, skin=['hand', 'forearm'], hat=True, deform='spitter'),
    'z_screamer': dict(src='Female_Adult_12', kind=I, skin=['hand', 'leg', 'upleg'], deform='screamer', strands=True),
    'z_bloater': dict(src='Male_Adult_02', kind=I, skin=['hand', 'forearm', 'arm'], long=False, deform='bloater', cut='crop', dens=dict(torso=1.5)),
    'z_riot': dict(src='Police_Female_01', kind=I, skin=[], drop=WEAPONS, deform='riot', clean=[]),
    'z_brute': dict(src='Sports_Male_04', kind=I, skin=['hand', 'forearm', 'arm', 'torso', 'neck', 'upleg', 'leg'], long=False, deform='brute', dens=dict(arm=1.3, forearm=1.3)),
    'z_crawler': dict(src='Male_Adult_16', kind=I, skin=['hand', 'forearm', 'arm'], long=False, deform='crawler'),
    'z_proctor': dict(src='Medical_Male_03', kind=I, skin=['hand'], drop=['stetoskop'], deform='proctor', acc=('lanyard',)),
}
