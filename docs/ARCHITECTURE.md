# Pesident Evil — architecture & asset contracts

Third-person (over-the-shoulder) zombie-survival shooter set on PES University, Ring Road campus (100 Feet Ring Rd, BSK III Stage, Bengaluru).
Single-player first, with NPC allies; designed so co-op can be added later.

Stack: Vite + TypeScript + three.js (r186). Blender 5.2 (headless Python) generates character,
weapon and prop GLBs. Everything else (campus buildings, ground, trees) is procedural in three.js.

## Folder layout

```
index.html
src/
  main.ts            entry
  core/              engine loop, input, events, settings, asset loader
  world/             campus layout data + procedural builders (buildings, ground, trees, props placement)
  sim/               gameplay simulation: entities, player, zombies, npcs, weapons, waves, flow field, collision
  render/            post-processing, character views, fx (muzzle flash, blood, decals, tracers)
  audio/             AudioManager (recorded effects, ambience, music and speech over WebAudio)
  story/             cutscene player, sets built only for a scene (booth, bus), lip movement
  ui/                HUD, menus (HTML/CSS overlay)
  net/               co-op: PeerJS transport (Net), wire format (protocol, snapshot), session logic (Coop)
public/
  models/characters/ GLBs from tools/characters
  models/weapons/    GLBs from tools/weapons (Blender, headless)
  models/props/      GLBs from tools/props/build.py (baked atlases, `_lod` variants)
  textures/          CC0 PBR sets from Poly Haven (1k jpg: diff.jpg, nor.jpg (OpenGL), arm.jpg (AO/Rough/Metal))
tools/blender/       Blender Python generators (run headless), each writes GLBs + preview PNGs
reference/           tour-video frames, CAMPUS_NOTES.md (layout + look reference)
```

## World conventions

* Units: metres. Y up. three.js right-handed: **+X = east, −Z = north, +Z = south**.
* Origin: centroid of the OpenStreetMap outline of the Golden Jubilee Block (lat 12.933977, lon 77.534549).
  Campus buildings are hand-authored in `src/world/layout.ts` from OSM outlines (© OpenStreetMap contributors, ODbL).
* The neighbourhood (`src/world/city/`) is packed from OSM by `tools/city/build.mjs` → `src/world/data/city.json`: houses,
  streets, open land and trees within about 1 km, gaps filled with invented houses. It is built at its final height and
  only seen: a player gets out to two closed pockets, the street in front of the main gate and the lane at the back gate.
  `city/plan.ts` holds their ends (`POCKET_T`, `LANE`, `BLOCK_VEHICLES`), `city/pocket.ts` what closes them.
* The campus falls from the main gate towards GJB (`src/world/terrain.ts`, layout.ts `TERRAIN`): the entry
  corridor, the gate forecourt, the PES Lawn and the Ring Road near the gate stand 3.2 m up; the entry road slopes
  down to GJB level between x 118 and 92. The world is authored flat and lifted once after it is built (geometry per
  vertex with edge subdivision, instances and collision by position, trees and props through hooks), then the raised
  ground is added as solid 'terrain' prisms with retaining faces and parapets. The sim reads `terrainY` for spawns and
  stations. The campus is also multi-level: podiums, decks, ramps, stairs and tiers are walkable (see "Multi-level
  movement" below). Several buildings have explorable interiors (GJB, MRD, BE block, the 2-wheeler parking's labs).
* Outer Ring Road runs diagonally (WNW→ESE) along the north-east edge; the main gate opens onto its service road.
  Zombie hordes spawn out on the ring road and come in through the main gate (later waves: other breaches).

### World materials and lighting (`src/world/materials.ts`, `kit.ts`)

* Facades: `facadeMaterial(style)` draws windows, bands and joints in the shader from the `aFacade` attribute. Glass is
  a dielectric that reflects the PMREM sky with Fresnel; the room behind it is interior-mapped (ceiling, floor,
  walls, desks, blinds / curtains) and emissive (daylight by day, room lights at night). Punched windows have a
  parallax reveal (`reveal`, metres). Walls get rain streaks, splash-back grime and ground-contact darkening
  (`dirt`). `QualityProfile.materialDetail` (0/1/2) turns off the reveal / rooms / furniture on low / medium.
* Kit detail keys (`WorldKit.material(key)`, `DetailKey`): vertex colour is the albedo for every key; textures are ratios
  around 1 and only add grain (`surfaces/detail.ts`, shared inputs in `surfaces/common.ts`). `stone`, `clad`, `plaster`,
  `white`, `paint` (white_stucco), `concrete` (concrete_wall_008), `metal`, `glass`, `dark` (untextured); `surf/chips.jpg`
  (R coarse granite, G fine granite, B marble veins) feeds `granite`, `flamed`, `terrazzo`, `pebble`, `polished` and `marble`;
  `surf/wood.jpg` (R knotty pine boards, G veneer, B strip floor) feeds `boards` (laminate panels with joints), `wood` and
  `parquet`; `roof` is bare screed on flat roofs (`surfaces/roof.ts`). Boxes built with uv scale 0 get a world-space projection in `flush()`.
* Timber: a `GeoBuffer` made with `grain` writes UVs in metres, v along the grain (the longer side of each face), and gives
  every piece its own cut of the sheet; `uvScale` is ignored there.
* `aFT` per vertex says how a wall ages: 1 + metres below its top edge (rain runs down from there), 0 = unknown, and indoors
  (`dry` buffers) −1 − metres above its foot, −51 = none: even paint, scuffed at the skirting, touched at hand height. `GeoBuffer.footless`
  switches that off while walls along a flight of stairs are built.
* Coated glass (`coated(colour)` on the `glass` key), car enamel and vehicle windows mirror the campus: `surfaces/around.ts`
  looks up `surf/around.webp`, six panoramas taken in the game (radiance over the sky's ambient light, alpha = open sky). After
  large changes outdoors run `tools/surfaces/capture_around.mjs` and `build_around.py` again.
* `surfaces/close.ts` adds grain to props at arm's length (and the weave of sandbags), `surfaces/sheet.ts` draws the hoarding.
* Judging surfaces: `tools/test/surfaces.mjs` takes 52 fixed pictures at player height, `tools/test/pick.mjs` says which mesh,
  key and colour stands at a place of one of them.
* Street lamps (`setLampLights` / `addLampLights`) light the world through the light grid (next section).
  `injectWorldLighting(shader)` adds the campus lighting (and the wet look, `worldUniforms.uWet`,
  or `?wet=1` in the URL) inside an `onBeforeCompile` hook. It is the default hook of every MeshStandardMaterial;
  a material with its own hook must call it at the end of that hook.

## Light, sky and image (`src/render/`, `src/world/Sky.ts`)

`Sky` turns the story clock (0 late afternoon, 0.3 sunset, 0.6 dusk, 1 night, 1.25 blue hour, 1.5 sunrise) into light:
`render/sky/keys.ts` is the colour script (key, fill, bounce, fog, grade), `render/sky/SkyPhotos.ts` cross-fades the
photographed skies. `sky.setEnvironment({ power, fog, rain }, dt)` drives mains power, mist, rain, wet ground and
lightning (`sky.onLightning(delay, strength)` for the thunder). `sky.setLook('morning' | null)` is a fixed look for
cutscenes; `post.setDof(metres | null, amount)` adds depth of field (costs nothing when off).

- **Indirect light**: `LightGrid` computes, on the GPU at load, a 1 m grid of sky visibility (with direction) and of all
  lamps and ceiling lights with their shadows. Nothing is baked to disk, so it follows any change of the map. It sees the
  root groups `campus`, `city*` and any with `userData.staticWorld`. A mesh whose name ends in `lights` / `:lamp` or
  starts with `emissive` is a light. Ceiling lights scale to the height of the room; lights without a visible panel are
  listed in `Sky.ts` (`ROOM_LIGHTS`).
- **Sun and moon**: a sharp map around the action (`wlNearShadow`: the penumbra grows with distance, the bias follows the
  surface) and `FarShadow`, one map of the whole campus, redrawn in slices when the light has moved.
- **Short-lived lights**: `lightPool.request(pos, color, candela, radius, priority?, dir?, angle?, haze?)` every frame for
  as long as the light burns (fires, explosions, a boss). The number of shader slots never changes, so nothing recompiles.
- **Torches**: `Flashlights.update(world, camera, dt)`: a shadowed spot light for the local player, cones from the pool for
  the others, plus the light that bounces off whatever the beam hits.
- **Mains power**: a material that must go dark in a power cut is wrapped in `mainsPowered()` or multiplies `uPower`.
- **Frame**: scene → half-res depth → ambient occlusion and light shafts → floor reflections → combine → temporal
  anti-aliasing and upscaling → (depth of field) → bloom → lens and film (sharpening, AgX, grade, damage, grain).
  The alpha of the scene target is a message to these passes: 0.5 … 1 = how polished a level floor is, 0 = a moving
  body, above 1 = additive effects. A new opaque material must leave it at 1.

## Rendering performance

Presets are in `core/Settings.ts`. Throughput at 1920×1080, 40 zombies on screen, M4 Pro: Low 1.7 ms, Medium 3.7 ms, High 5.5 ms.

- **First run** (`core/autoQuality.ts`): GPU name (integrated parts start at Medium at most, Intel HD/UHD at Low), a 0.1 s
  benchmark and the number of pixels choose the preset. A choice made in the menu always wins. If the frame rate can't be
  held at the smallest render scale, the next start uses one preset less.
- **Dynamic resolution** (`render/DynamicResolution.ts`): GPU timer queries (frame intervals where they are missing) move
  the internal scale through 1 … 0.6. The upscaler is temporal, or EASU on Low. `?drs=0` turns it off.
- **Direct3D compile time** (Chrome on Windows turns GLSL into HLSL, and its compiler is slow): the environment map exists
  before the warm-up, otherwise every material compiles twice; all programs go to the driver at once and the page waits
  without blocking (`compileAsync`). In shaders use constant loop bounds, no texture reads that need gradients inside
  dynamic branches (`textureLod`), and at most 16 samplers per program (now 14).
- **No program changes in play**: rain, torch, lightning and depth of field are compiled at load; lights change intensity,
  never their number.
- **Spread work**: the light grid bakes a few lamps per frame, nearest first; the far shadow map is drawn in 6 slices;
  reflections of the sky are refiltered only when its brightness has changed by a sixth.
- **Light grid**: baked while one plays, at a pace that follows the frame time (`Sky.gridPace`); measure only after `grid.done`. It covers x -75 … 205;
  a lamp west of it needs `poleLight` (`dressing/warm.ts`), a real light while the camera is near.
- **Measuring**: `node tools/test/run.mjs tools/test/perf.mjs` waits for the GPU after every frame, which adds latency:
  good for A/B, too high as an absolute number. For throughput, draw many frames per wait. Repeat when other programs use
  the GPU.

## Simulation and co-op

* Fixed-timestep simulation (60 Hz) in `sim/`, rendering interpolates. Sim never reads DOM input directly.
* Each player is driven by a `PlayerInput` struct (move x/z, yaw, pitch, fire, aim, reload, interact, jump,
  sprint, weaponSlot, …). Entities have numeric ids. Gameplay emits plain-data events (`shot`, `hit`, `death`,
  `waveStart`, …) on an event bus; audio/fx/UI subscribe.
* `World.role`: `solo` and `host` run everything; a co-op `client` World is a mirror. It builds no nav graph and runs
  no director or damage; it only moves its own player (`predictLocal` → `movePlayer`, zero-lag movement) and predicts
  its own shot FX (`predictShot`).

### Vehicles one can drive (`src/sim/ride/`)

* `tuning.ts` holds every number: `SPECS` (one block per machine: top speed, pull, gears, turning, grip, tank), `RIDE` (what they
  share: brakes, lean, slides, crashes, what a collision with infected costs), `GARAGE` (where machines and parts lie, per mode
  and chapter, what each one lacks, and the reasons the parked rows give).
* `machine.ts` is the vehicle alone: plain numbers in, plain numbers out, no reference to the world. It moves in sub-steps of
  11 cm, follows the collision's ground with both wheels, and returns a `Knock` when the rider cannot stay on.
* Auto and car: the same code with `SPECS[kind].body` (circles of its outline, track, seats [right, ahead], how well it covers, where
  the camera goes). With a body a machine steers by its front wheels, rolls out of the bend, never falls and never throws anybody off:
  a knock wears it and hurts everybody in it (`Rides.jolt`, said by the host). Pushed against something for 2 s, or shunting in
  a corner for 6 s, it goes back to where it last stood free (`RIDE.car.stuck`, `pen`). `Ride.seats` has one number per seat, the driver first;
  never assume two. A college bus with the same code does not get round (`ride.mjs --part loop --bus 1`): gate, first bend and PES road are too tight.
* `rides.ts` is everything around it: getting on and off, kick-start, fuel, wear, infected run over, falls, light things knocked
  aside (`world/topple.ts`), who sits where, companions. `garage.ts`: machines that lack something, parts in the bag
  (`shared.garage`), the checklist (an objective `ride_todo`), and the answer of a parked one. That answer comes from a hash of
  its place and `shared.garage.seed`: the same all game, another in the next.
* Parked ones are instances of the props (`world/parked.ts` only remembers where they stand); a live one is an instance in
  `render/RideView.ts`, which also draws tyre marks, dust, spray and sparks (`render/rideFx.ts`). Head lamps: `render/Flashlights.ts`.
* Models: `tools/props/two_wheelers.py` (the parked kinds), `heroes.py` (the three worth finding). Sound: `public/audio/ride.bin`,
  made by `tools/audio/ride.mjs`, played by `audio/rides.ts`.
* Tests: `tools/test/ride.mjs --part <name>` (drill, loop, jumps, wall, hits, speed, states, mates, lamps, cost …), `ridestory.mjs`
  for the chapters, `coopride.mjs` and `coopcars.mjs` for two players. Auto and car: `--kind auto|car --part cars|seats|wedge|mates|loop`.
* Co-op (`src/sim/ride/net.ts`): the host says who sits where, what a machine lacks, its petrol and wear, and hurts the infected it
  meets. Whoever holds the bars moves the machine on their own computer: its state goes along in their input packets (33 bytes), the
  host follows it (`RideNet.pose`). Starter, knocks and falls go to the host as reliable `ride` messages; a fall carries place and speed, so
  that it slides the same way everywhere. Everybody else sees machines from the snapshots. Seats change only with `Survivor.rideSeq`, so
  that an old snapshot cannot put somebody back on. `World.shared.rides` lists the machines, `World.shared.felled` what they have
  knocked over (both also for whoever joins late).

### Co-op (`src/net/`)

* Transport (`Net.ts`): PeerJS. The host registers the peer id `pesident-evil-v1-<ROOM>`; the public broker only
  introduces browsers. Each link has the reliable PeerJS data connection (raw: JSON control messages, batched events)
  and a pre-negotiated unordered, no-retransmit `RTCDataChannel` (id 100) for binary snapshots and inputs.
  An open room keeps its registration: a worker-driven tick (`core/wakeTimer.ts`, not throttled in background tabs)
  sends a broker heartbeat every 4 s and re-registers the same code when the broker link drops; broker errors after
  the room opens are never fatal. Joining retries twice before reporting 'Room not found'.
* ICE servers (`ice.ts`): Google + Cloudflare STUN, plus an optional TURN relay from build-time settings
  (`VITE_TURN_URLS` / `_USERNAME` / `_CREDENTIAL`, or `VITE_TURN_ENDPOINT` returning `{iceServers}`), fed from
  repository secrets by the Pages workflow. PeerJS's own relays no longer answer. Without a relay, players whose
  networks allow no direct path can't join; the client retries (direct paths between some NATs open only sometimes),
  then says why, and the host's lobby counts failed attempts. The lobby tags each link 'direct' or 'via relay'.
* Host (`CoopHost`): holds the room and roster; on start it adds a `Survivor` per member (no AI squad) and sends each
  client `start` (its survivor id + everyone's name/look). Every host tick `fillInputs` turns each client's latest
  input packet into a `PlayerInput` (one-shot actions are wrapping press counters, so a lost packet loses nothing);
  every 3rd tick (20 Hz) `writeSnapshot` goes to all clients with the tick's events (`EventBus.tap`).
* Some things only the host counts (headshots, times down, the run's length over several evenings): the `ending` event carries them, so
  that every guest's grade sheet is right.
* Remote players move on their own machine: the input carries their pose, and `World.applyPose` takes it as given,
  except when it predates the host's last teleport of that player (`Survivor.teleportSeq`: spawn, respawn), so a
  stale pose can't undo a respawn.
* Client (`CoopClient`): buffers snapshots and writes the host state at (newest − 100 ms) into its mirror World
  (`applySnapshot`: positions interpolated into both `pos` and `prev`; the local player keeps its own pose and
  locomotion), replays events into the mirror's bus, sends its input at 30 Hz, and pushes its player out of the
  zombies it draws. Gate collision follows the host's broken flag (`clientGateChanged`).
* Scaling (`coopDifficulty`): with f = players / 4, wave size × f^0.6, zombie health and gate damage × f^0.4.
  Snapshots are ~2.2 KB for 80 zombies, ~1.3 KB deflated. Each tick's snapshot and event batch (field names in a
  per-batch shape table, not per event) are compressed once and shared by every client: about 26 KB/s per client,
  plus ~1.4 KB/s per player firing. Reliable sends/receives are queued so compressed batches keep their order.
* A hidden host tab keeps simulating through a Worker timer (rAF stops in hidden tabs) and skips drawing.

## Asset contracts (Blender → three.js)

All GLBs: glTF binary, Y-up (Blender exporter default `export_yup=True`), metres, apply transforms/modifiers,
no embedded cameras/lights. Keep them small: prefer flat colours / vertex colours over textures.
Materials: Principled BSDF with base colour, roughness, metallic only (maps allowed but optional and ≤ 512 px).

### Characters — `public/models/characters/`

Thirteen survivors (`s_*`; three of them are the bus driver, the nurse and the canteen aunty), the crowd and the specials (`z_*`), one `clips.bin`; sources and licences in `CREDITS.md` next to them. About 10 MB.

**Pipeline** (`tools/characters/`, raw files in the gitignored `_downloads/`, intermediates in `_build/`):

1. `dump_bodies.py`, `dump_anims.py` (Blender, `-b`): avatars and motion → plain arrays.
2. `build_bodies.py [id]` (numpy): `bodies.py` says which avatar becomes which body and what happens to it: `hair.py` (cuts), `cloth.py`
   (kurtas: panels slit at the sides that move with the legs), `accessory.py` (backpack, lanyard, ID card), `paint.py` (skin, dirt, wounds),
   `deform.py` (the specials' shapes). Out comes one 1024 px atlas per body: detail + tint, normal + roughness, and a mask.
   Survivors: `facemap.py [id]` next (numpy, scipy, Pillow): `public/models/characters/face_<id>.webp`, the front of the head at the full resolution of the
   photograph (see "Skin of a face"), the shared `face_lines.webp`, and `facemap.json`, where the atlas lies in that map. `pack.mjs` needs both.
3. `pack.mjs [id]` → GLB, meshopt + WebP, 270–420 KB: nodes `lod0..2`: survivors about 9000 / 3600 / 1300 triangles, infected 6500 / 2600 / 900.
   No glTF skin: `JOINTS_0` indexes the shared bone list of `rig.py` / `src/render/chars/rig.ts`. It calls `finish.mjs` first, which takes
   the avatars' own hair off, closes the holes that leaves and presses heads modelled as a bell of hair back to a skull.
   It also lays bag straps and lanyard ribbons on the cloth of each body (a cross-section every centimetre or so, found by rays, moving with the
   cloth underneath; the ribbon stays under hoods and collars): straps that came from one shape for everybody sank into thicker tops.
   The folds of the normal map are shaded into the colour map (`relief.py`; numpy, scipy and Pillow: `PYTHON=…`), and every point of the clothes
   carries how much hood, collar and arms shade it (`_REGION.z`) and how much bag and straps do (`.w`, counted when a bag is worn).
   `relief.py` also works on the faces, in millimetres from the eyes: brows, moustaches and beards go into the mask as hair (they were pale paint and
   came out light brown), lips, lids, jaw shadow, moles (different for every body) and where skin is oily (roughness, blue of the normal map).
   `EMBLEMS` in it takes prints off that must not be in the game (an arcade character, a foreign flag and police seal, a lettered tattoo).
   Pictures to check people with: `tools/test/people.mjs` (rows of bodies, any side, any hour), `tools/test/hands.mjs` (hands on every weapon).
   Grips: `tools/test/grips.mjs` finds, on the real triangles of every weapon, where each hand lies and how its joints bend (palm on the wood, fingers round it, first finger at the
   trigger, nothing through the metal) and writes `src/render/chars/grips.ts` (r right hand, l fore-end, m magazine; man and woman). A new or changed weapon needs a line in its `SPEC`
   and `GUNS=<id> node tools/test/run.mjs tools/test/grips.mjs` (one to three minutes; `PART=m` only the magazine hand).
   Worktrees that link to one `node_modules` set `VITE_TEST_CACHE` to a folder of their own, or their runs break each other while loading.
4. `clips.py` (with `author.py` for the story clips) → `clips.bin`. After a rebuild raise `VER` in `chars/bodies.ts` or `?v=` in `GlbCharacters.ts`.

**At run time** (`src/render/GlbCharacters.ts`, `src/render/chars/`):

* Rotations are relative to the bind pose, in the body's own axes (Y up, facing +Z, its left is +X). 23 bones, and 18 finger bones on
  survivors. Any clip plays on any body; `Pose.grip` closes the hands.
* `PosePool` holds all poses in one float texture, a row per character; `Crowd` draws one instanced mesh per (body, level of detail). Nothing is
  allocated per frame.
* `survivor.ts`: gait from the distance covered, aim, hands on the weapon as `grips.ts` says by two-bone IK (the left shoulder comes forward for a long reach), throw, heal, dodge, down, revive.
  Reload follows the simulation's cues (magazine out 0.3, in 0.7): the hand takes the magazine, carries it to the belt and back, works the slide or bolt; shotgun shells, revolver rounds
  and crossbow bolts are carried between thumb and first finger (`makeRound`, made of the weapon's own parts and material: no new shader).
  `zombie.ts`: a style per type and variant, blows, and an act for every `ZombieAct` (+ `kneel`: beaten down on one knee, lasts as long as it is
  set). `ragdoll.ts`: sixteen points and sticks, asleep after about two seconds.
* Clothes (`material.ts`): where bones pull a point two ways the blended matrix shrinks; that is how the shader knows a bent elbow, knee or
  waist, and puts folds there. The weave shows from close by only, and not where the atlas is stretched.
* Faces (`material.ts`): iris, pupil, whites and the shade of the lids are drawn round the axis of the eyeball (`Body.eye`); the texture has six
  texels for an iris. Pores and an oily sheen on skin, light that goes a little way round into the shade, and no reflections in painted hollows
  (line of the mouth, nostrils). Survivors have lashes (`lashes` in `hair.ts`, first level of detail only).
* **Living faces** (`chars/face.ts`, `faces.ts`; survivors only): 36 shapes per head (lids, brows, cheeks, mouth, speech) from the avatars' facial files,
  written by `dump_faces.py` (Blender) and `faces.py` into `faces.bin` (313 KB for all thirteen; after `pack.mjs` run `faces.py` again and raise its `?v=`).
  They move the vertices of the first level of detail in the vertex shader (`CH_FACE`); weights and gaze stand in the character's row of the pose
  texture, nothing is added to the draw calls, and nobody beyond that level is worked out. Blinking, small jumps of the eyes, breath and restless brows come by themselves.
  `view.face` (null on the infected): `look(point | null, head = 0.6)` eyes, and the head by that share (the vector is kept: move it and they follow);
  `set(mood, weight = 1, seconds = 0.5, add = false)`, `close(0..1, seconds)`, `blink()`, `say(mouth shapes | null, loudness)` (fed by `lips.ts`), and the numbers `tears`, `effort`
  (out of breath), `free` (how much the head may turn). Teeth, tongue and cheeks are the avatar's own, shaded in the fragment shader (`aFace.y`).
  The lips follow the recording: `audio/visemes.ts` turns the words of a line into sounds and lays them on its loudness and hiss when it starts (3 to 30 ms,
  once per line), `voices.ts` hands the mouth of this moment to `story/lips.ts`, which also gives the squad its looks and moods in play. `view.eyesAt(out)`: the point between somebody's eyes. In a scene: `CastDef.mood` and `CastDef.eyes`.
  Pictures: `tools/test/faces.mjs` (any cast, lens, light, expression).
* **Skin of a face** (`chars/facemap.ts`, `tools/characters/facemap.py`): 1024 x 2048 per survivor, 80 to 430 KB, fetched when somebody with this face is near or
  plays in a scene, seven at most in memory. Pores, creases, lids and lips come from the avatar's photograph without its light, make-up and hair; brows, lashes,
  moustaches, beards and sideburns are drawn hair by hair; `WHO` in `facemap.py` says who has which. `relief.py` copies the same face, small, into the body's
  atlas for people further away, and evens the tone of ears and neck. All thirteen heads share one layout, so a place in the map is the same place on every
  face. `face_lines.webp` holds the folds (forehead, frown, smile, age): they deepen with the expression and with `Skin.age`. `Look.marks` gives a person
  `age`, `bindi`, `glasses` (bodies in `glasses.ts` only: a frame folded away unless worn) and a fixed haircut (`cut`).
  The bodies of Rahul and Ananya belong to them alone (`SQUAD`), and everybody with a name has one face, in scenes and in play.
* The infected: body and shirt colour are taken in turn by `z.id` (no twins in a row), the rest comes from `z.variant`. `Skin.pattern` weaves plaid,
  checks or stripes into a shirt. Blood follows a baked field, opened up per person by large patches of noise and streaked along gravity; where the
  field peaks a wound is cut in, with a torn rim and a dark hole (relief from the same height as folds and pores).
* `lib.bodyForLook(look, name, taken)` picks a survivor's body (`CAST` fixes the people with a name); `bodyForZombie` the infected's.
  Colours, hair, bag and lanyard are per instance (`Skin`).
* **Hair** (`chars/hair.ts`) is grown on the bare scalps when the bodies load (about half a second for all): `CUTS` describes a cut (parting, length and lift
  by zone, curl, clipped sides, tie and tail), `WEAR` says which cuts a body carries, `Skin.cut` / `Skin.trim` pick one and shorten it. Locks are
  strand cards appended to the body's own mesh at every level of detail, so they cost triangles but no draw call; the vertex shader folds away the
  cuts that are not worn. `Barber.seams` adds thin rows along the hairline and both sides of the parting
  (`Seam`: a great circle on the skull; not under a cap) and a few stray hairs. `material.ts`: strands from one atlas (`uChHair`, 13 columns, its own mip
  levels that keep the coverage, so thin hair stays strands), two highlights across the strands, edges almost hard (the temporal filter keeps little
  history on people, a wide dither would stay as dots). The scalp under the locks is painted as combed hair with the same highlights, with the line of
  skin at the parting (`comb()` → `uChSkull`, `uChPartA/B`) and stubble where it is clipped (`aRegion.zw` on region 3: how far above the hairline).
  `CharView.trailHair` lets long hair and tails lag behind the head (parameter texel 10). For cards `aRegion` = 3, cut + 1 (+ 128: stray
  hair, throws no shadow), random, light that gets down to it; `aTan` = strand direction, sway.
* Colour regions: shirt, pants, shoes, hair, hat, eye, fixed, armour (hidden when shot off), backpack, lanyard, ID card.

**Clips for scenes** (seconds; `loop` unless noted): `talkM` 9.0, `talkF` 10.6, `listen` 11.0, `phone` 9.8, `drink` 8.8 (can at the mouth 2.5–7),
`kneel` 4.0, `sitChair` 12.0 (at a desk: writes, looks up at 7.2–10); once: `collapse` 6.4 (ends in the first pose of `rise`), `rise` 5.0,
`sitDown` 9.0 (onto a 40 cm step behind it, then stays seated), `wave` 2.8, `deathBack` 2.4.

### Weapons — `public/models/weapons/`

`pistol, smg, rifle, shotgun, revolver, lmg, cricket_bat (id bat), crossbow, arcgun` + `grenade, molotov, bolt`.
Built headless by `tools/weapons/` (`fetch.py` → `build.py` in Blender → `pack.mjs`, WebP + meshopt); credits in `CREDITS.md` next to the models.
* Origin at the grip (where the right hand holds), barrel pointing **−Z** (three.js forward), Y up, real scale. Throwables: origin at
  the centre of mass, long axis +Y; the bolt points −Z with its tip 0.19 m ahead of the origin.
* Named nodes (empties or pivots; meshes hang below them): `muzzle`, `lefthand` (= `leftHandGrip`, support hand), `eject`,
  moving parts `slide` (pistol, shotgun pump) / `bolt` (smg, rifle, lmg) / `cylinder` (revolver) / `magazine` / `string`, `arrow` (crossbow), `tip` (bat).
* Workbench looks: nodes whose names start with `mk2` show from tier 2, `mk3` at tier 3 (`setWeaponTier(object, tier)` in
  `src/render/weaponTiers.ts`). They are visible in the raw file; `WeaponModels.create(id, tier = 1)` hides them.
* One baked atlas per weapon (albedo + normal 1024, ORM 512: R = AO, G = roughness, B = metal); self-lit parts are separate `glow_*` materials.
* Base look 6–11 k triangles, everything on 6–16 k.

### Props — `public/models/props/`

Generated by `tools/props/build.py` (Blender 5.2 headless: `blender -b --factory-startup -P tools/props/build.py -- all
[--preview]`); pipeline in `tools/props/lib.py`. Models: `bike.glb` (Activa-class scooter), `motorbike.glb`
(Splendor-class commuter bike), `car_hatchback.glb` (Swift-class), `auto_rickshaw.glb` (Bengaluru green/yellow Bajaj RE),
`college_bus.glb` (PES University bus in its livery of March 2026: amber, one broad navy band, white name band; also
`college_bus_hero.glb`, the same bus in pieces, and `college_bus_ride.glb`, only its inside), `bmtc_bus.glb` (city bus), `bench.glb` (granite block),
`cafe_table_set.glb` (table + 4 red monobloc chairs), `plastic_chair.glb`, `folding_barricade.glb`, `metro_barrier.glb`,
`water_cooler.glb`, `ammo_crate.glb`, `medkit.glb`, `pes_globe.glb`, `street_lamp.glb`.
Sandbags, bins, the weapon cupboards, first-aid tables and the frag crate come from the kits below.
* Origin at the base centre, facing +Z (Blender −Y), real scale. Autos ≤ 16k tris, cars and buses ≤ 26k (inside included);
  that model is only drawn within 10–19 m (`MID_DIST` in Props.ts), then `<name>_mid.glb` (4–10k, geometry only on the same
  texture, `finish(mid=…)`), then `<name>_lod.glb` (≈ 0.5k).
* ONE mesh and ONE material per file: a baked atlas (WebP via `EXT_texture_webp`). Base colour RGBA: **alpha = paint
  mask** (1 where a per-instance colour may multiply, e.g. car / scooter paint; 1 everywhere on untinted props, which
  ignore it). ORM texture: R = baked AO (glTF occlusion), G = roughness, B = metalness. Shading detail (AO, grime,
  livery, lamps, number plates) is in the atlas; no normal maps. Faces are one-sided: what can be seen from inside has a
  lining of its own (`vlib.panel(thick, lining, rim)`), so paint and lettering never show mirrored.
* Vehicles with windows you can look through carry a second mesh, `<name>_glass` (`Baker.glass(pane, alpha)`): material
  name `glass…`, uv.x = how dark the pane is. The game draws all of them with one tinted, reflecting material
  (`src/world/vehicleParts.ts`), which also has the soft shade on the road under every vehicle. Burnt variants drop it.
- **Vehicle lamps and reflectors** (`lampShader` in `vehicleParts.ts`): the shader of the vehicle texture knows a lens by its look
  (unpainted, glossy, pure red or amber) and a head lamp by its place (`LAMPS`), at every distance level, without extra meshes.
  Every lens and number plate throws the player's torch back. `place(..., { lights: { head, hazard, cabin } })` leaves lamps on;
  `leftOn(x, z)` picks them from the position for traffic. The light they throw on the road is asked for by `vehicleLight`
  (`dressing/warm.ts`). Keep a winker's light faint: next to a strong one the whole picture pulses (measure with a copy of
  `tools/test/steady.mjs`). New lens colours have to stay inside the limits in `lampShader`. Lamps built from kit boxes that
  must not go out in a power cut use the key `battery`.
* `car_open` and `car_burnt` are poses of the hatchback (`variants` in `car.py`): geometry only, `like: 'car'` in
  `PROP_DEFS` gives them its texture. `burntMaterial()` turns any vehicle texture into soot, bare rust and ash.
* `tools/props/lib.py` helpers: `solid()` swatches for rails and small parts (one patch of the atlas, no AO), face groups
  (`Baker.add(ob, grp=…)`, `take_groups`, `export_nodes`) to take a baked model apart into a second GLB on the same atlas,
  `finish(pose=…)` to bake AO with doors and flaps open. `vlib.py`: curved sheets with real holes, panes, seals, wheels.
* Dense props ship `<name>_lod.glb` (a few hundred tris, own 128–512 px atlas, same origin/facing): `bike`,
  `motorbike`, `car_hatchback`, `auto_rickshaw`, `college_bus`, `bmtc_bus` (1024 px), `folding_barricade`.
* Runtime (`src/world/Props.ts`): each prop type is one `InstancedProp` with per-instance distance bands (full model
  with shadows → without → `_lod` → culled), re-sorted when the camera moves; one draw call per band. Other modules
  can instance the same models with `createPropInstancer(assets, name, quality)` (e.g. the GJB two-wheeler parking).
  Viewer: `props-viewer.html` (in the campus) or `props-viewer.html?showroom=1` (all models + LODs in a row).

### Set dressing — `src/world/dressing/`, `src/world/objectiveProps.ts`

* Three kits (`kit_obj`, `kit_dress`, `kit_room`.glb), one atlas each, about 150 items, built by `tools/props/build_kit.py --
  obj|dress|room [--only a,b]` (a run with `--only` writes a kit with just those items: finish with a full one). Labels:
  `tools/props/labels.mjs`; blood, papers, glass, scorch marks and so on: `tools/props/decals.py`. A fourth, `kit_more`, holds
  items made again later (`kit_more.py`, needs no downloads); the dresser looks there first, so its version of a name wins.
  A full build of `dress`, `room` or `obj` needs the Poly Haven sources (`tools/props/fetch.py`).
* `dress.ts` runs the zones (`outside`, `gjb`, `halls`, `south`), each a list of `Stage` calls: `put(name, x, z, yaw, {y, solid,
  roll, …})`, `belongings`, `body`, `trail`, `papers`, `veh`, `lantern`, `candles`, `beacon`. Everything is authored flat and
  lifted by the terrain like the rest; `solid` items join the collision before the nav grid is built. `clear.ts` refuses
  things that would stand on a campaign spot or the bus route.
* All items of a 26 m (small things) or 44 m (big things) cell and storey merge into one mesh per material; indoor cells are
  culled at 24/40 m. `warm.ts` lends lanterns, candles and stoves a pooled light while the camera is near.
* `furniture.ts`: interiors only note where a chair, computer or supply station stands; the dresser places the model.
* **Furniture kit** (`src/world/furniture/`): models built in code, no files. `mesh.ts` is the modeller (`mat(kind, colour)`, `box`, `bar`,
  `tube`, `sweep`, `lathe`, `plate`, `sheet`, `cushion`; every edge can be rounded), `parts.ts` small parts (glides, screws, lofts),
  `material.ts` the one material for all of them (kind, wear and grain sit in vertex attributes; kinds: paint chrome steel wood lam plastic
  cloth hide rubber ply leaf perf clay soil gloss keys stone glass mirror veneer brass concrete net). Models by file: `things.ts` chairs, desks, cupboards;
  `street.ts` lamps, meters, pumps; `fixtures.ts` lights, fans, wash rooms; `halls.ts` halls, the BE floor seats; `sac.ts` the rest of BE's 13th floor; `yard.ts` folding tables and building-site things; `dining.ts` the GJB food hall (shell chairs, loop tables, chafers, cake cases); `cafe.ts` the red café (counter, reeded bar, settees, loungers, pale tables, print panels); `school.ts` class rooms, staff room and exam centre (boards, cubicles, bag racks, bookcase); `lobby.ts` admission halls, founders' bench, stone reader, desks, notice walls; `figures.ts` statues; `doors.ts` hinges, panes, handles,
  bolts, padlocks; `goals.ts` campaign things; `labThings.ts`; `study.ts` the yellow-column hall, library and museum (info stand, book alarm, old pillars, tower, folding gate); `messThings.ts` hostel mess and canteen (linked chairs, tables with hung stools, flap gates, serving counters, stall front); `busparts.ts`; `studio.ts` the title's radio booth; all names in `models.ts`.
  - Place one with `pieceAt('name~size~size', x, y, z, yaw, colour?, shadow?)` or `leafGear(...)` (door leaves), both in `dressing/furniture.ts`; collision
    stays with whoever places it. The dresser merges them per cell like its other items: near version up to 12 m, far version
    (`lod` 1, few triangles) beyond it, and only the far one at Low. So a new model costs triangles, hardly any draw call. Halls longer than the
    indoor culling distance have a `Room` instead (`p52.ts`, `dressing/foodhall.ts`, `dressing/hostelRooms.ts`, `dressing/canteen.ts`): drawn whole whenever the camera stands in one of its boxes.
  - Elsewhere (cutscene sets, the halls' instanced seats): `furnitureGeometry(name or function, lod)` with `furnitureMaterial()`.
  - Front is +z at yaw 0. Parts thinner than 4 mm on another surface vanish into it at a distance.
  - What is done and what is still plain: `reference/OBJECTS.md`, counted by `tools/test/inventory.mjs`. Pictures at arm's length, in place:
    `AT="name:x,y,z,size;…" D=1.2 node tools/test/run.mjs tools/test/closeups.mjs --size 800x600 --out dir`; models in a row: `tools/test/showroom.mjs`.
* **Worn edges** of building parts: `src/world/surfaces/rim.ts` marks the free edges of every box and beam, the shader rounds and wears them (not at Low).
* `objectiveProps.ts`: `createObjectiveProp(kind)` for everything the campaign lets you use (see docs/DESIGN.md).
  `heroBus.ts`: the last bus, parked in the bay with flap and door open; `drive()` moves it and drops its parked collision,
  `setRoll()` turns the wheels and shuts the door, `park()` puts it back. `src/story/busride.ts` is its inside for the last
  scene (`college_bus_ride.glb`; seat rows = `ROWS` = `RIDE_ROWS` in `tools/props/bus.py`).
* `anchors.ts`: `DRESSING_ANCHORS` (places for campaign props) and `DOOR_ANCHORS` (openings that can be closed).
  Checks: `tools/test/anchors.mjs` (nothing reachable was lost, anchors stand free) and `tools/test/spots.mjs` (campaign
  spots). `?nodress` in a dev build leaves the dressing out.
- **Open edges**: kit meshes are drawn from one side only, so a missing end, side or underside is a hole one looks through.
  `node tools/test/run.mjs tools/test/edges.mjs --quality low --box x0,z0,x1,z1 --out media/shots/ed` stands on a grid of
  walkable points at eye and ankle height, draws every surface with its back marked, and lists the places where a back (or
  nothing at all) is seen: size in the picture, area, position, from where, which meshes; with `SHOTS=20` two pictures of
  each. A fifth of the campus takes about 20 s. Backs of heaps, louvre blades and things seen by an eye inside a step are
  harmless. Two rules that came out of it: a face within a centimetre of a border of the raised ground or of an `EXCLUDE`
  rectangle (terrain.ts) may be lifted in two halves, so keep walls clear of those lines; and `buildEdges` draws no
  retaining face where either side is excluded: whoever builds there has to close the step.
- **Hanging things**: `tools/test/islands.mjs --quality low` fills the static scene into 25 cm cells and lists every group that is not
  connected to the ground, and large undersides low over open ground (that is how a second copy of a room in the yard was
  found). A lamp, pole or sign whose parts stand over ground of different height is lifted in pieces: check `liftY` first
  (`level` in `Campus.buildLamps`).
- **Eased edges**: `WorldKit.box` and `segBox` give masonry (`MASONRY` in kit.ts) a 2 cm arris that is shaded round
  (`GeoBuffer.softBox`): the two long upper edges of walls, kerbs and copings up to 2 m, all four uprights of piers and blocks.
  `GeoBuffer.rakedBox` does the same for walls with a sloping top. `GeoBuffer.cylinder` takes a second radius `r1` for pots
  and trunks. It costs about 1 % more triangles; other keys (metal, wood, paint) stay sharp.
- **Loose ground**: an area with `loose: true` in `AREAS` (grass or earth nobody edged) is drawn with a frayed outline
  (`frayed` in geom.ts); walls, parapets and building feet within 0.4 m hold the line.

## Cutscenes — `src/story/Cutscenes.ts`, `src/sim/campaign/scenes.ts`

A scene is data: shots (camera path, lens, length), `cast` (who stands where, which clip, what they wear, `need`: only if rescued),
props, lights and a built set (`booth`, `bus`). The script runs in the simulation (`Ctx.cutscene`), so a co-op client sees the same scene
through `shared.scene`; `Ctx.cue(id)` cuts to the shot of that name when the script reaches a line. `lips.ts` moves the speaker's lips with
the words of the recording. `mood: [[0, 'worried', 0.6], [4.2, 'smile', 0.5, 1.2]]` and `eyes: [[0, 'nasreen'], [3, 'camera', 0], [5, null]]` give the cast
expressions and somebody to look at (seconds of the shot; see "Living faces"). Solo: hold E to skip; co-op: everybody has to.

- **Acting**: `acts: [[second, clip, offset]]` strings gestures together (`models/characters/acting.bin`, loaded only for scenes), `holds: { R: 'label' }`
  puts a thing into a hand (`src/story/things.ts` makes them, `HOLDS` in `acting.ts` poses the arm), `at`/`to`/`speed` walks somebody,
  `float: true` takes the height as written (stands on slabs `terrainY` does not know: the Quad, the lounge).
- **Camera**: `along: id` makes the points relative to a person (x left, y up, z ahead), `on: [id, x, y]` keeps them at that place in the picture,
  `thing: id` looks at what they hold, in focus and the right way up, `sharp: [[second, id]]` pulls the focus.
- Whatever a line quotes has to be on screen or be announced ("It says: ..."): many players hear the line before they read it.
- **Sets** (`booth`, `bus`) are built ahead (`Cutscenes.preload`, `prepare`), not at the cut.
- **Film of a scene**: `tools/test/film.mjs` renders it frame by frame with everything the screen shows, and once more in real time for the sound
  (nothing is played aloud). Header of the file: how to call it.
- `MORNING_AFTER` in `chapters.ts` switches the short scene after the bus ending.

## Sound — `src/audio/`, `src/core/AudioBridge.ts`

Effects, ambience and music are recordings; nothing of them is synthesised at run time. Sources, authors and licences:
`docs/AUDIO_CREDITS.md`. The spoken lines are generated speech, rendered once and shipped as files.

* **Packs.** `tools/audio/recipe.py` says which part of which recording becomes which sound (cuts, layers, loudness, takes);
  `media/_tools/venv/bin/python -I tools/audio/build.py [--only a,b --wav dir]` renders it to `public/audio/core.bin` (what a
  fight needs, decoded before play), `world.bin` (beds, birds, traffic, rain, thunder; loaded while playing, 60 MB of decoded
  audio at most), and rewrites the credits. Every clip is levelled to the same loudness, so the table
  `src/audio/sounds.ts` alone decides how loud a sound is, how far it carries, how many may overlap.
* **Mixer.** `AudioManager.play(name, {position, volume, pitch, delay, loop})` returns a handle for loops. Takes come from a
  shuffled deck: none repeats before all were heard. At most 40 voices; the quietest gives way. `space.ts` probes walls and
  ceiling around the listener and sets the three reverbs (open campus, room, hall), so rooms that move keep the right sound.
* **`AudioBridge`** maps events to sounds. A new gameplay event needs one line there, and a line in `tools/test/sounds.mjs`.
* **`sustain.ts`**: sounds that last (generator, siren, alarm, gas, fire) are asked for again every quarter second from the
  state of the world and fade when nobody asks; no event can leave one running.
* **`crowd.ts`**: steps of the infected nearby and of the Proctor; `underfoot()` picks grass, smooth stone or concrete from
  `AREAS` in `layout.ts` and from the ceiling.
* **`place.ts`**: Bangalore by the hour: beds, single birds, horns from the Ring Road, dogs, thunder (`Sky.onLightning`).
* **Music.** `tools/audio/music.py` is the casting table (source, artist, licence, how well liked, why, cut, loop and bar
  lines) and cuts `public/audio/music/*.mp3` (24 pieces, 25 MB, each fetched when it is first wanted or likely to be next).
  `stream.ts` plays a piece in windows of six seconds laid end to end on the audio clock, so loops and changes fall on a bar
  line and a piece takes 5 MB decoded. `situation.ts` turns moods, scenes and objectives into situations; `score.ts` says
  which piece each one gets, how loud, how it enters and leaves: calm moods must last 7 s before the music follows, urgent
  ones enter on the next bar line, an interrupted piece resumes, walking about is mostly silent. The boss fight climbs to its
  second loop below 60 % health and plays its own ending when he falls. Speech lowers all music by 11 dB.
* **`radio.ts`**: the campus radio, one broadcast that runs whether heard or not, on small loudspeakers (lounge, food counter,
  an auto inside the gate, Meera's booth) and the fest stage. Silent in fights, scenes and while the score plays an urgent
  piece; mains sets are silent in a power cut.
* **Making the lines.** `tools/audio/cast.py` gives each role a voice persona; `direction.txt` says how each line is meant (loudness,
  energy, mood, pace, the words that carry the weight, the end of the melody, a description), `acts.txt` holds the text marked up
  for the actor. `voices.py` records takes three ways: Maya 2 Native with the acted text (`act`) or one tag (`tag`), and VoxCPM2
  with the persona as the example and the description as the direction (`vox`). All local, nobody's voice cloned. `tempo.py` sets the
  pauses, `ear.py` and `measure.py` measure every take, `fit.py` compares it with the direction (0 is best), and `pick.py` masters
  the best into `public/audio/vo`; the file in the game stays unless a take is better by `--margin`. A new line needs a row in
  `script.ts` or `barks.ts` (squad calls: also `calls.txt`), `direction.txt` and `acts.txt`.
* **Speech.** `voices.ts` plays `public/audio/vo/<id>.mp3` listed in `vo.json`: one story line at a time (`line`), squad calls
  and roll-call answers beside it (`call`). `speakers.ts` says who speaks from where and through what; `barks.ts` holds the
  squad's lines. No recording means silence.
* **Tests** (muted, headless): `sounds.mjs` fires every event, `soundscape.mjs` and `voices.mjs` record the mix for measuring (`--solo 1`: the
  music alone). `music.mjs` checks seams, loops, every situation and the radios.

## Multi-level movement (default on; `?flat` in the URL falls back to the old flat sim)

* **Collision is the source of truth** (`src/sim/Collision.ts`). A prism is a solid from `base` to `base + height`.
  Its top is walkable ground, its underside a ceiling. Register raised geometry the way it physically is:
  * podiums / raised floors: `addPolygon(poly, topY, surface, tag)`;
  * decks / slabs you can walk under: `addPolygon(poly, thickness, surface, tag, baseY)`;
  * ramps AND stair flights: `addRamp(poly, from, to, y0, y1, surface?, tag?, thickness?)` — a sloped top; draw the
    steps visually;
  * walls: prisms from their floor to the ceiling (`base` argument); props: `addCircle(..., base)`.
* **Walking** (`World.moveBody`): bodies collide with solids that occupy `[y + STEP_UP, y + AGENT_HEIGHT]`
  (`resolveBody`), so anything ≤ 0.45 m (kerbs, tiers, low planters) is stepped onto. Ground follows `groundAt()`
  (seam-tolerant), with gravity off ledges, head bumps under ceilings and fall damage above 4 m for survivors.
* **Climbing** (`ledgeAt`, `World.startClimb` / `stepClimb`): a timed climb onto a top more than STEP_UP and at most
  `CLIMB_MAX` (1.3 m) above the feet, on a solid whose tag passes `climbableTag` (props, planters, stair and tier
  sides, gate leaves, `'boundary'` compound walls). The player climbs on jump (0.45 s; a plain hop peaks at 0.74 m).
  Zombies (0.55-1.4 s by type) and NPCs (0.6 s) climb when their next nav node, or a chase target in sight, is a
  climb up ahead. Zombie reach is also 1.3 m, so no single climb leaves reach. Gate (2.4 m) and wall tops (2.62 /
  2.72 m) are reached by the sandbag `STEP_STACKS` in two climbs plus a step. NPCs stop on the tier below a gate or
  wall top.
* **Boundary lips** (`setLip`, `clampLip`): compound walls, gate leaves and the main-gate median carry an outward
  normal. They are climbable only from the inside, and a survivor on one is held back at its outer face, so nobody
  leaves the campus over the top.
* **Navigation** (`src/sim/LayeredNav.ts`): a 1 m grid where each cell holds one node per walkable surface with
  head-room. Neighbours link across steps ≤ STEP_UP, continuous slopes, or straight climbs ≤ CLIMB_MAX onto a
  climbable top (the `ledgeAt` rule, cost +30, never starting on a gate node). Wall, gate and scooter tops narrower
  than a cell get nodes on their centreline. Flow fields (Dial's algorithm) spread along reversed edges in the nav
  worker. The graph is built once per collision world (~200 ms for the campus with props, ~184k nodes).
* Sight lines, zombie reach, melee, interactions, pickups and NPC aim all use actor heights; separation only pushes
  bodies on the same level. `StationDef.y` gives a station's floor height.
* Doorways need ≥ 1.8 m and corridors ≥ 2.2 m so the 1 m nav grid (agent radius 0.38) routes through them.
* **Enterable interiors** (`InteriorKit` / `PlanFrame` in `src/world/buildings.ts`): the shell above is a BuildingDef
  with `base` = the ceiling, or a walls-only `shell`. The rooms are one distance-culled LOD per building (shared kit
  materials, no lights), and walls and slabs cast shadows so sunlight doesn't leak in. Floors, slabs and walls are
  prisms with a `base`, stairs are `addRamp`. Examples: `mrdInterior.ts`, `admissionHall.ts`, `gjb/interiors.ts`.
  The hostel's ground floor (`hostelRooms.ts`) works without them: walls that stand at an angle are `RoomLine`s (`roomLine.ts`, things on
  them by metres along and into the room), shell in the shared buffers, the rest in two `GroupKit`s drawn from where one can look in,
  signs on a sheet of their own (`signsHostel.ts`), which is drawn with the room.
  The canteen of the food court block (`canteen.ts`, openings in `CANTEEN_IN`, which `southBlocks.ts` cuts into the facade) is made the same way.

## Combat effects (`src/render/Fx.ts`, `src/render/fx/`)

Everything is spawned into preallocated ring buffers and moves in vertex shaders; `Fx.update` uploads only new slots. At most
7 draw calls, each hidden while empty:

| layer | what |
|---|---|
| `DecalLayer` | bullet marks, blood, scorch (relief and drying in the shader) |
| `AreaLayer` | floor patches: acid, burning fuel, shock and heal rings |
| `LightLayer` | light of flashes, fires and blasts, drawn as volumes over the depth buffer. No THREE lights are used, so idle effects cost nothing |
| `ParticleLayer` x3 | long-lived volumes, lit particles, glowing particles; one shader, soft against the scene depth (`DepthGrab`) |
| `ChunkLayer` | solid bits: cases, chips, glass, gore, bolts; bounces solved on the GPU |

- Flipbooks (explosion, fire, smoke, blood) are simulated by `tools/fx/sim.py` and `blood.py` (numpy / scipy) and packed by
  `tools/fx/atlas.py` into `public/textures/fx/flip.webp` (`flip_low.webp` on low and medium).
- `fx.probe = world.collision` lets blood, cases and drops find the real floor and the wall behind a target. Without it heights
  are estimated from the hit point.
- `fire`, `gas`, `acidPool`, `embers` and `smokeColumn(id, pos, height)` run until `clearArea(id)`.
- Check: `node tools/test/run.mjs tools/test/fx.mjs --size 1600x900 --out media/shots/fx [--tod 1] [--only fire,gas] [--perf 1]`,
  or `fx-test.html` by hand.
