# Pesident Evil

A third-person survival horror game set on the **PES University Ring Road campus** (100 Feet Ring Road, BSK III Stage,
Bengaluru), in the browser. A free energy drink has frozen a few thousand people in their strongest habit, and what is left of
the night is five chapters long. Play it alone with a squad of three (Rahul, Ananya and Manjunath the security guard), or
peer to peer with up to 10 friends. Built with three.js.

Play: https://nischal1729.github.io/pesident-evil/

## Run it

```bash
npm install
```

```bash
npm run dev
```

Open http://127.0.0.1:5173. For a production build:

```bash
npm run build
```

## Two ways to play

- **The Last Bus** (campaign): five chapters across the whole campus, from the gate at sunset to the bus at sunrise, with
  cutscenes, choices that change who gets out, and a grade sheet at the end. It takes about two hours. Progress is
  saved at every chapter and in the middle of the long ones.
- **Night Shift** (endless): hold the campus against waves that grow, with a second front at the back gate from wave 4 and a
  pop quiz that changes the rules every third wave.

## Controls

| Key | Action |
| --- | --- |
| W A S D / mouse | Move / look |
| Shift | Sprint |
| Space | Jump, climb; with A, S or D: dodge |
| Left / right mouse | Fire / aim |
| R | Reload; press it again inside the marked band for a faster one |
| V or Q | Bat shove |
| G / B | Throw / swap grenade, Molotov, drink can |
| H | Heal with what you carry |
| E | Use, search, revive, repair |
| F | Torch |
| T | Shout "Attendance!" |
| 1–4 / wheel | Weapons |
| X | Squad: hold / follow (solo) |
| C / Z | Swap shoulder / camera distance |
| At the wheel or on a bike | W / S throttle and brake, A / D steer, Space rear brake or handbrake (slide), J horn, X companions in or out, E get out (when it is slow) |
| N | Start the next wave (Night Shift) |
| Esc | Menu (in co-op the game keeps running) |

## How it plays

- **They are stuck in a routine.** They still go to class when the bell rings, still put a hand up at roll call, still want one
  more can. Every one of those can be used against them. [docs/STORY.md](docs/STORY.md) has the rule and spoils everything.
- **Quiet works.** Most of them have not noticed you. Gunfire, sprinting and car alarms change that.
- **Each special breaks a habit of yours**: the Screamer calls a crowd, the Bloater bursts, the riot guard wears a helmet, the
  Spitter punishes standing still, and the Proctor has rules.
- **Points** come from damage, kills, revives and repairs and pay for doors, ammo, guns, perks, a security vest and gear for the squad; **scrap** upgrades guns.
- **Vehicles can be driven.** The rows of parked ones are dead (no key, seized, steering locked). In Night Shift an auto and two bikes
  by the main gate start at once. Others look as if somebody had cared for them: the Chameli scooter, the Sarathi 350, the
  Toofan 650 and a red hatchback. They want petrol, a spark plug, a key or a cable; hold E to look one over and the list says what
  is missing and where it lies. Auto and car take three passengers.
- The campus has real levels: walk up the ramp to the Quad, climb onto cars and walls, fall and get hurt. They follow.

The design is in [docs/DESIGN.md](docs/DESIGN.md).

## Co-op

- One player hosts (**Co-op → Host a room**) and shares the 5-letter room code; up to 9 others join with it. The host's
  browser runs the game, so it should be the steadiest machine and connection. It works peer to peer: the public
  PeerJS broker only introduces the browsers (and its TURN relay steps in when a network blocks direct links).
- There is no AI squad in co-op. A wave's total zombie health scales with players / 4 (more zombies and tougher
  ones). Downed players can be revived by teammates; a player who dies sits out (watching a teammate) and comes back
  when the wave is cleared. The game ends when everyone is dead.
- **If a friend can't get in**: mobile data, Jio / Airtel fibre, campus Wi-Fi, VPNs and company security programs often don't let two
  browsers reach each other directly. The co-op screen says which kind of network you are on. Without any relay server the game
  tries ten fresh connections side by side; gets through a strict router with many sockets and guessed ports (`src/net/punch.ts`);
  and lets a player who is already in pass the data on for one who can't reach the host ("via a friend" in the lobby), so the
  order matters: let those with open networks join first. Two strict networks on their own are the one case that stays hard.
  An optional relay (TURN) covers that too: repository secrets `TURN_URLS`, `TURN_USERNAME`, `TURN_CREDENTIAL`, or `TURN_ENDPOINT`
  (a URL returning `{"iceServers": [...]}`); for local testing the same values in `.env.local` with `VITE_` in front.
- The bottom-left leaderboard ranks players by score, the points they earned (spending doesn't lower it), then kills.
  Names float over teammates' heads. Players can join a game in progress and leave at any time.

## Architecture

See `docs/ARCHITECTURE.md` for the full contracts. In short:

- `src/sim/` is the authoritative simulation. It is fixed-timestep (60 Hz), driven only by `PlayerInput`
  snapshots, and emits plain-data events. In co-op the host runs it and feeds it remote inputs (`src/net/`).
  - Horde pathfinding uses Dial's-algorithm flow fields on a layered 1 m navigation graph (one node per walkable
    surface: terrain, podiums, decks, ramps, stairs), computed in a Web Worker (`LayeredNav.ts`, `navWorker.ts`).
  - Collision is a stacked 2.5D prism/ramp/cylinder grid (walkable tops, ceilings, sloped ramps), also used for
    bullets and line of sight.
- `src/world/` builds the procedural campus from **OpenStreetMap** footprints (`tools/osm/extract.py`) plus
  hand-authored campus data (`layout.ts`) and the 2026 tour-video reference (`reference/CAMPUS_NOTES.md`).
  Geometry is merged and chunked for culling. Facades come from a procedural window/band shader. Trees are procedural
  species models (rain tree, gulmohar, copperpod, ficus, Polyalthia, Terminalia, frangipani, areca palms, saplings) with
  two mesh LODs and runtime-baked impostors in 3 batched draw calls (`src/world/vegetation/`).
- `src/world/Sky.ts` is a physically based atmosphere (transmittance / multiple-scattering / sky-view LUTs) with a
  half-resolution raymarched cumulus layer, cirrus, stars, a phased moon and city skyglow; it also drives cloud shadows.
- `src/render/` holds the post chain (N8AO, bloom, ACES, SMAA), the third-person camera rig, characters (`chars/`:
  instanced bodies posed from one texture, IK hands, ragdolls) and FX.
- `src/story/` plays the cutscenes (shots, actors, sets, lights, lip movement from the recorded lines); `src/sim/campaign/`
  holds the script, the chapters as generators, and the scenes.
- `src/audio/` mixes real recordings (WebAudio): guns, the infected, Bengaluru by the hour and the music, and plays the
  spoken lines, which are generated speech (see Credits). `tools/audio/` builds the sound packs from the sources in
  `docs/AUDIO_CREDITS.md`, and the speech from the script.
- `src/ui/` holds the HUD, minimap and menus.

Quality presets (low → ultra) scale resolution, shadows, AO, view distance, zombie cap and animation LOD.
The first start picks one from the graphics chip, and again when the chip changes; your own choice in the settings always wins. The internal
resolution drops by itself when 60 frames a second cannot be held.

**Slow on a Windows laptop with two graphics chips?** The browser often runs on the one inside the processor. Windows Settings → System → Display →
Graphics → add your browser → High performance, then start the browser again. The game's settings page says so when it notices.

## Asset pipeline

- `tools/weapons/` builds `public/models/weapons/*` headless (fetch.py, build.py in Blender, pack.mjs).
- `tools/props/build.py` (Blender 5.2, `blender -b --factory-startup -P tools/props/build.py -- all [--preview]`) builds
  the realistic props in `public/models/props/`: vehicles, street furniture and pickups are modelled in code, textured
  with projected elevation drawings (ImageMagick; shaped Kannada text via `tools/props/render_text.swift`) and procedural
  materials, then baked by Cycles into one WebP atlas per prop (albedo + paint mask, AO/roughness/metalness) with
  `_lod` variants for dense props. It needs ImageMagick and cwebp (Homebrew) and the Poly Haven sources below in
  `tools/blender/_downloads/polyhaven/`. The old flat-colour `tools/blender/props.py` is kept for reference only.
- `tools/characters/` builds `public/models/characters/*` headless: Blender dumps the source avatars and motion, numpy scripts
  rebuild bodies, clothes, wounds and clips, `pack.mjs` writes the GLBs (docs/ARCHITECTURE.md, "Characters"). The old
  `tools/blender/characters.py` is kept for reference only.
- `tools/osm/extract.py` converts raw OSM data into `src/world/data/osm.json`.
- `tools/trees/build_leaves.py` (helpers in `build_atlas.py`, sources by `download.sh`) builds the leaf and bark atlases
  in `public/textures/foliage/`; `tools/surfaces/build_*.py` pack the ground, wall, granite and stain textures in
  `public/textures/surf/`, all from CC0 Poly Haven / ambientCG sources.

## Credits and licences

- Map data © OpenStreetMap contributors, licensed under ODbL.
- Firearm base models: bumstrum, timothyhsu, frankestudios71, gluma, Artem.Goyko (Sketchfab, CC BY 4.0), modified; full list in `public/models/weapons/CREDITS.md`.
- PBR textures from Poly Haven (CC0, https://polyhaven.com): aerial_asphalt_01, leafy_grass, red_dirt_mud_01,
  stone_wall_05 (Charlotte Baglioni; recoloured by `tools/surfaces/build_stonewall.py`), painted_plaster_wall, white_stucco, concrete_floor_02, concrete_wall_008 (1K JPG).
- Skies (`public/textures/sky/`, prepared by `tools/assets/sky.mjs`): Poly Haven "puresky" HDRIs (CC0,
  https://polyhaven.com): farm_field (Dimitrios Savva, Jarod Guest), kloppenheim_06 (Greg Zaal, Jarod Guest),
  belfast_sunset (Greg Zaal, Dimitrios Savva, Jarod Guest), qwantani_dusk_2 (Greg Zaal, Jarod Guest), overcast_soil
  (Jarod Guest, Sergej Majboroda), drackenstein_quarry (Andreas Mischok, Jarod Guest) and
  kloofendal_48d_partly_cloudy (Greg Zaal, Jarod Guest).
- The low preset's upscaler follows AMD FidelityFX Super Resolution 1 (EASU, MIT, https://github.com/GPUOpen-Effects/FidelityFX-FSR).
- Weathered surfaces (`public/textures/surf/`, packed by `tools/surfaces/build_*.py`): ambientCG by Lennart Demes (CC0,
  https://ambientcg.com) Asphalt031, Asphalt026C, Concrete034, Grass004, Leaking003 / 004 / 007 / 009 and
  SurfaceImperfections017, WoodFloor040, Wood058, WoodFloor051 (`wood.jpg`), Granite002A and Marble012 (`chips.jpg`);
  Poly Haven concrete_floor_02 and aerial_asphalt_01. `stains.webp` is generated; `around.webp` is photographed in the game
  itself (`tools/surfaces/capture_around.mjs`, then `build_around.py`).
- Vegetation textures (`public/textures/foliage/`, composited by `tools/trees/build_leaves.py`), all CC0: ambientCG
  LeafSet001 / 002 / 004 / 013 / 018 / 020 / 022 / 023 / 024, Foliage006 / 008 and Bark001 / 006 / 007; Poly Haven
  leaf / blade textures from the jacaranda_tree, pachira_aquatica_01, grass_medium_02 and fern_02 models and the
  palm_tree_bark set.
- The tree generator's branching model is inspired by EZ-Tree by Dan Greenheck (MIT, https://github.com/dgreenheck/ez-tree);
  no EZ-Tree code or textures are shipped.
- The Thinker in the garden: our own sculpture after photographs of Rodin's (public domain), posed and carved from a Rocketbox body
  (MIT, see below) by `tools/props/thinker`;
- Characters: Microsoft Rocketbox avatars and motion capture (MIT, https://github.com/microsoft/Microsoft-Rocketbox), rebuilt by
  `tools/characters`; more motion from Quaternius, Universal Animation Library 1 & 2 (CC0). Licence text and the list of avatars:
  `public/models/characters/CREDITS.md`.
- Props from Poly Haven models (CC0, https://polyhaven.com), recoloured / decimated / re-baked by `tools/props`:
  Plastic Monobloc Chair 01 by Kuutti Siitonen (`plastic_chair.glb`, the chairs of `cafe_table_set.glb`) and
  Old Military Crate by Jack Mava (`ammo_crate.glb`). The granite bench and the stone of the globe plinth are procedural.
- Set dressing kits (`kit_obj.glb`, `kit_dress.glb`, `kit_room.glb`): about forty of their 150 items start from Poly Haven
  models (CC0): Barrel_01, barrel_03, Drill_01, Lantern_01, Megaphone_01, SchoolDesk_01, WetFloorSign_01, ammo_box,
  bench_vice_01, brass_pot_01, cardboard_box_01, circuit_board, clipboard, concrete_road_barrier (+ _02), covered_car,
  hand_truck, industrial_microscope, industrial_storage_cart, korean_fire_extinguisher_01, medical_box, metal_jerrycan,
  metal_office_desk, metal_tool_chest, metal_toolbox, metal_trash_can, old_tyre, plastic_bottle_gallon, plastic_crate_02,
  portable_generator, pot_enamel_01, small_lpg_tank, trashbag, vintage_crutches_01, vintage_electric_kettle,
  vintage_radio_transceiver, vintage_suitcase, wheelchair_01, wooden_military_crate, worn_metal_rack. The rest, the labels
  and the decals are modelled, drawn or generated by `tools/props`. Every brand on them is made up.
- Sound: recordings from Freesound and iNaturalist, CC0 or CC BY, cut and mixed; each with author, page and licence in
  [`docs/AUDIO_CREDITS.md`](docs/AUDIO_CREDITS.md).
<!-- sound credits, written by tools/audio/build.py -->
  CC BY recordings by 13GPanska_Tatar_Filip, AderuMoro, Ajay, anez, Ashwin, Ashwin A, avakas, Benboncan,
  BiblicalBricksProductions, bmlake, C L Dheeraj, Carmelomike, cmusounddesign, csengeri, D W, Daimon-zero,
  digifishmusic, dobroide, dwightsabeast, eardeer, EmmaB19, Erdie, ermfilm, Firos AK, FreqMan, ginko14, GregorQuendel,
  InspectorJ, J.Zazvurek, Jay_You, JN Prasad, Joao_de_Deus, Jono, jorickhoofd, jppi_Stu, juliabosque, kalhan,
  LukeSharples, marionagm90, MattRuthSound, mikaelfernstrom, mmiron, newagesoup, NoiseCollector, P Jeganathan,
  Pjkasinski3, Pooleside, psubhashish, qubodup, Ram Dayal Vaishnav, rambler52, Ramston, reinsamba, RICHERlandTV,
  Ronith Urs, sjturia, suonho, Taira Komori, Tdude9000, themfish, theuncertainman, Tiger_v15, tim.kahn, timlaroche,
  volivieri, xserra, ycbcr.
- Music: excerpts, levelled, some looped; each with its page and why it was chosen in [`docs/AUDIO_CREDITS.md`](docs/AUDIO_CREDITS.md#music).
  Scott Buckley ([scottbuckley.com.au](https://www.scottbuckley.com.au), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)): "Nightfall", "I Walk With Ghosts", "Hour of the Witch", "Juggernaut", "In This Moment", "Race the Sun", "Snowfall".
  Abhishek Chaudhary ([abhishekchaudhary.com](https://abhishekchaudhary.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)): "Chal", "Aaj Se", "Tu", "Main Kabhi Bhi", "3AM // Hai Koi Nahin", "Beparvah", "Deewanapan Hai".
  Kevin MacLeod ([incompetech.com](https://incompetech.com), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)): "Echoes of Time v2", "Gathering Darkness", "Volatile Reaction", "Exit the Premises", "Stay the Course", "The Hive".
  Josh Woodward ([freemusicarchive.org](https://freemusicarchive.org), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)): "Once Tomorrow".
  Broke For Free ([freemusicarchive.org](https://freemusicarchive.org), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)): "Night Owl".
<!-- /sound credits -->
- Voices: every spoken line is synthetic speech, made on a local machine with
  [Maya 2 Native](https://huggingface.co/maya-research/maya2-native) and [VoxCPM2](https://huggingface.co/openbmb/VoxCPM2)
  (both Apache-2.0) and the made-up personas that ship with Maya; its sound comes from Kyutai's
  [Mimi codec](https://huggingface.co/kyutai/moshiko-pytorch-bf16) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
  No real person's voice was cloned. More in [`docs/AUDIO_CREDITS.md`](docs/AUDIO_CREDITS.md#voices).
- Everything else (the other weapons, the other props, code) was made for this project.
- The campus is a best-effort, non-official recreation made for fun. PES University names and signage belong to
  their owners.
