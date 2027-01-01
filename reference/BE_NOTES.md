# BE block (= B-Block) — reference notes (2026)

Frame: metres, +X east, +Z south, origin = GJBC OSM centroid (same as `CAMPUS_NOTES.md`). Confidence: H / M / L.
Code: `src/world/bblock.ts`. Layout ids: `bblock` (notched footprint), `bblock_tower` (shaft with the recess, 10.65–42 m),
`bblock_tower_head` (42–57 m), `bblock_core` (over the enterable core, 10.65–50.15 m). BE frame helpers in
`layout.ts`: `BE_FRAME`, `bePt(s, d)` (s runs south along the east facade, d runs west into the block, (0, 0) = the
entrance axis on the facade line, world (−10.455, −159.5)), `BE_LEVELS` (floor tops G 0.45, 1st 3.95, 2nd 7.45; solid
block above 10.65).

## What "BE block" is — H

"BE block" is the building the code calls **B-Block** (OSM way 424687846 "B-Block", 14 levels, x −55…−8,
z −197…−111, north-west of GJBC across PES University Rd). Evidence:
* The 2021 campus tour (`mrdbe_cWKYL-ruQ_E.mp4`) labels it "Block BE" and "BE-BLOCK" and goes on to "The 13th Floor".
* The 2023 "PES UNIVERSITY BE BLOCK TOUR" (`mrdbe_rYvZomXiFkI.mp4`) shows the entrance, the "be BLOCK" logo on the glass
  and the Department of Computer Science and Engineering floors.
* Google Maps labels the building "BE Block PES University" (Department of Computer Science and Engineering) and has a
  "BE Block 13th floor Canteen" pin.

## The "two centres" (fixed 2026-09-25) — H

The east face read as two centres: the crest tower stood at z −124…−139 (the old CAMPUS_NOTES guess was marked L,
"towards the south end") while the entrance was 30 m further north under `bblock_portico`, a 14×13 m block that
bridged the link road from 14 m to 49 m and projected like a second tower. Evidence that the tower stands **over the
entrance**:
* Satellite (`reference/tiles/`, `reference/sat_campus.jpg`): the buff-stone roof block sits at z ≈ −168…−150 on the east
  face, i.e. on the entrance axis; a lower weathered roof continues east of it over the link road (the portico).
* 2026 tour key 1406: about nine window bays between the SE corner and the tower (old layout: three).
* Key 1928 / 0002 (from the east): the tower is in the middle of the facade.
* 2021 tour be21_0186: looking up from just south of the entrance, the tower is right above / north of the camera.
Now: one centre — tower, recess, glass entrance and portico on one axis; the portico is a low deck (14–16.2 m) on four
columns, not a full-height block; the 10th-floor balcony band and the top cornice stop at the tower's sides.

## Sources

| Video (reference/video/) | Date | What it shows |
|---|---|---|
| `mrdbe_cWKYL-ruQ_E.mp4` | 2021-09 | 2:50–3:30 east face, walkway, drive under the portico, entrance, food point; 3:30–6:00 lobby, atrium with floating timber stairs, CSE classrooms, design floors, 11th-floor map (4:58), mechanical horse, 13th floor |
| `mrdbe_rYvZomXiFkI.mp4` ("PES UNIVERSITY BE BLOCK TOUR") | 2023-08 | 0:41–2:40 entrance crowd, glass wall + logo, food point; lobby (frieze, orange wall, lifts + TV); CSE corridors (orange room plates, red department sign, TVs), lift lobbies (granite), atrium stairs, wave relief wall, hanging TVs, Formula-student cars |
| `tour.mp4` | April 2025 or older (encoded 2025-04-05) | tower + skybridges from GJBC (1332–1406), skyline from the east (0002, 1928) |
| `mrdbe_SmHnHHxbpaE.mp4` | 2025 | GJBC tour (no BE block content) |
| `be_UOVuw2QUp6g.mp4` ("ECE Branch Tour", Vaibhaw Siddharth) | 2023-06 | 0:52–5:40 food point, portico, entrance, lobby (frieze, lifts + TV), the ECE department sign, a gallery with a "Carpe Diem" quote wall |
| `gjbx_ZyeLAVjgiYk.mp4` ("PES University 2024 full campus tour") | 2024-03 | 8:08–8:44 lobby lift bank under the frieze, entrance at dusk, stalls under the portico; 11:44–11:48 both skybridges |
| `gjbx_cFQAKKwyeWY.mp4` ("PES University Bangalore Campus Tour") | 2026-03 | 3:36–4:52 entrance from the drive (paved), glass wall, CSE sign on a gallery parapet, atrium from a gallery |
| `be_uxqjCJBCP_g.mp4` (duplicate of `gjbx_uxqjCJBCP_g.mp4`), `campus_5bxHqmfj7bE.mp4`, `campus_soQwdkL9G0w.mp4`, `campus_9sKwG8IcfE0.mp4` | 2021–26 | scanned: no BE block content |

Frames: `reference/frames/be/` — `be21_*`, `be23_*`, `sheets23/` (2023, incl. `s23b_*` for 6:24–17:36),
`sheetsS/` (SmHnHHxbpaE), `v21/` (2021 exterior at 1 s steps `ext_*`, the 11th-floor map `map11_297/299`),
`scan/` (frames and 4 s contact sheets from the other tours: `UOVu_*`, `ZyeL_*`, `cFQA_*`). Satellite zoom-19 tiles:
`reference/tiles/`.

## 1. Massing and levels

(Older readings. Where §7 and §11 below give other numbers, those are newer and are what the game uses.)

* 14 storeys × 3.5 m ≈ 49 m slab, projecting 10th-floor balcony band (35 m) with railing, top cornice, 2-storey
  pink-grey stone base (7 m). Beige stone cladding panels, pilaster fins every bay, near-square dark-framed windows,
  louvre vents. (H)
* **Crest tower** (H): 18 m wide (s −9…9) on the entrance axis, projecting 0.8 m from the slab face, buff stone panels
  with small **paired** windows in a grid (≈ 5 bays of 3.6 m), 57 m high with the white box sign (orange PES logo + red
  Kannada) on its roof. Its east face has a **deep portal-like recess** ≈ 5 m wide (≈ 28 % of the face, centred) with
  glazing at its back, from above the portico up to a **solid stone head about two floors above the balcony band**
  (≈ 42 m) — not a slot open to the roof (keys 0002, 1406, 1928).
* The satellite's dark rectangle behind the tower's roof edge is more likely a roof light over the atrium than the
  recess. (L)
* North of the tower, key 1928 shows a lower roof line with a glass balustrade, but it lies on the bearing of MRD's
  east block (nearer, ≈ 20 m tall), so it may not be the BE block at all. The 2021 tour's "13th floor" is a rooftop
  cafeteria under a steel diamond-lattice canopy with open terraces and railings (v21/int_01): now modelled, see §11.

## 2. Entrance and east face — H

* **Walkway**: along the whole east face a 0.3 m raised granite walkway (≈ 2.4 m) with potted palms against the wall,
  low white ventilation boxes and a red hose cabinet; no trees against the facade (be21_0180 / 0190 / 0194).
* **Plinth + steps**: granite plinth 0.45 m with 3 steps along the drive, potted palms on its edge.
* **Glass wall**: double-height (≈ 7 m) frameless spider glass ≈ 11 m wide with auto sliding doors in the middle and the
  white "be BLOCK" logo high on the glass, between beige stone piers with tall white louvre panels; a stone lintel and
  recessed louvred glazing above, up to the tower.
* **Portico**: a deep slab at ≈ 14 m (fascia ≈ 2 m) on four columns (pink granite to ≈ 6 m, beige above), north-biased:
  the southern near column stands in front of the glass's middle; the far pair against the rough granite retaining wall
  of the OAT / MRD side.
* **Drive surface**: asphalt with white lane lines in 2021; grey interlocking pavers in front of the entrance and under
  the portico by 2024–26 (cFQA_0232, ZyeL_0504), where event stalls are set up. The link road itself is campus-wide
  (`ROADS` in layout.ts), not changed here.
* **Food point opposite**: the PES FOOD POINT shop row (red plate, yellow fascias, rolling shutters, "Campus Book Mart")
  in MRD's west face across the drive (`mrd.ts`, MRD agent).

## 3. Interior (ground, 1st and 2nd floor, `src/world/be/`) — layout M-H, content M-H

Built new in January 2027 after the owner called the old inside wrong. Sources: the plan board at the 11th floor (ring of rooms
round a long void, lifts on the east side), the walk of March 2026 (cFQA 3:56–4:44), the 2021 tour (cWKYL 3:28–6:10), the 2023
walks (rYvZ 0:41–17:36, stair 15:32–15:47) and the 2024 one. Coordinates are the block's own (s south, d west from the entrance).
Files: `plan.ts` rooms, stairs, openings, columns · `interior.ts` walls, floors, stairs, lamps, meshes · `furnish.ts` furniture ·
`decals.ts` everything printed · floors `BE_LEVELS` 0.45 / 4.25 / 8.05, ceiling 11.55.

**Seen in the walks**
* **Lobby**: three storeys high, so the lifts have no landing on 1 and 2. Two banks of three lifts in speckled granite under a dark band
  with a television. The frieze on the first gallery's edge: map, marchers in line drawing, wheel on a tricolour ribbon, "150 /
  MAHATMA GANDHI". One lift works (`BE_LIFT`, south bank, middle): G and 12 only.
* **Hall and void**: a long hall with an opening to the basement behind a grey kerb with black rails; an orange wall stands in the
  opening and goes up past the galleries. Over the void a closed ceiling on deep beams with fans (no glass roof at this height).
* **South end**: wall with television, barred office window with upright blinds, full notice board; a long orange-backed bench; the red sign of the
  department on the gallery's edge; the yellow roll-up banner by the column; otherwise empty (2026). A class room bench by the
  columns (2023).
* **Walls**: white, black skirting 0.3 m, thin black rail at 1 m, flat pillars between the windows with both running round
  them. Windows to class rooms with level black bars. Orange upright plates beside the doors: number in
  the top slat, name in the second, the rest plain ("G01 Research Laboratory", 2023 walk 3:48); rubber mats; pale switch boards.
  Small round lamps under halls and galleries, tubes in rooms and stairs.
* **Class rooms**: plum paint under a timber line, green–white–green board, white desk, timber benches in **three columns**
  (user, 2026-09-25), fans.
* **Stairs**: dark steps, white parapet with a black steel rail, dark skirting climbing with the steps, drain pipe on the landing.

**Ours, because no source shows it**
* Which room lies where on G–2, its use and number (pattern 01–14 per floor as on the plan board), the six stairs' exact places (A–F), toilets,
  service lift, office and laboratory furniture, blinds colour, club posters, switch boards, the television pictures.
* The basement is only seen from above; its gates are shut. The gates to the third floor are shut too.

**Left out on purpose**: sculptures, models on tables, the wave relief, the horse, the timber flights across the void and the racing
car. The walks show them on the design, architecture and mechanical floors higher up ("Floor of design", 2021 4:01), not on G–2.

**For whoever changes this**
* Light: the hall's lamps are small discs; the light itself comes from a plate hidden just above the ceiling, because the light grid goes
  by lamp area. Pictures are right only after `game.sky.grid.done`.
* Daylight comes through the shell's own windows (`SHELL_WINDOWS` in `bayfacade.ts`); the outer walls are cut exactly there.
* Meshes are `be:<zone>:<material>`: `c` lobby and void (always), `w` the rest (inside, or from outside when one looks in at a slant),
  `f0`…`f2` the rooms' furniture of the floor the eye is on.
* Checks: `tools/test/bestairs.mjs` (stairs by nav and on foot, doors, every room reachable), then spots, anchors, posters.

## 4. Skybridges — M-H

Two dark steel Warren-truss bridges (3 m wide, 3.5 m tall, glazed) to the GJBC library at **the same x ≈ −42**, one at
+14 m (≈ 4th floor) and one at +32 m (just under the balcony band): in keys 1352 / 1406 and sheet_1320 both have the
same apparent span and position, so they are stacked (they were at x −40 and −22 before).

## 5. Open questions

* The lower roof north of the tower (terrace with glass balustrade — BE or MRD?). A frame showing the whole east face from
  the north would settle it.
* A 2025 scan claimed "ordinary floors ride on the portico" (cFQA_0232), but that frame is cut at the soffit; the
  window bands in it belong to the facade behind.
* The exact floor plan behind the lobby (the 11th-floor map shows a ring of rooms round an elongated central void with
  lift banks on the east side; the lower floors are modelled on that pattern).
* Whether the portico carries anything above its slab (the satellite shows a lower weathered roof, modelled as a deck).

## Street faces against the 2024 and 2025 walks (this pass)

Pairs: `media/pairs/be/` (not in git). Cameras were fitted to window edges, not guessed.

* **South-east corner**, `mrdbe_SmHnHHxbpaE.mp4` 19:40.5 (September 2025): camera (14.8, 1.7, −109.7), heading 292.8°, vertical
  field of view 39°, fit error 4 px on 908 px. Nine recesses stand between the corner and the lower skybridge, so it lands
  at x ≈ −41 (the layout's −42 is right). The bridge is navy with chain-link sides, about 7.5–12 m above the road.
* Recesses hold a plain rendered panel between the windows, well in front of the glass, with a thin light lip over each
  window. There are no projecting ledges.
* Base stone: courses of random length; tone and hue drift from slab to slab (mauve grey, pink, buff). From close by (2026)
  the courses are about 0.76 m high and the joints are hairlines.
* **Bank corner**, `gjbx_ZyeLAVjgiYk.mp4` 24:30 (March 2024; older notes said 23:30): fascia 3.4–4.85 m high over nearly the whole wing; glass door in
  a black surround 1–3 m from the corner; roller shutter between yellow-white panels 8–12 m from it; hose cabinet and
  hydrant on the pavement. West face beyond: separate deep window openings, not continuous strips.
* Kerbs and pavements round the block are bare concrete; the painted black and white kerb is on GJB's side only.

## Main entrance and link road against the March 2026 walk (this pass)

Source: `gjbx_cFQAKKwyeWY.mp4` 3:38–3:56 (March 2026). Four frames (227.2, 228.8, 230.2, 231.6 s) were fitted together
(column edges, recess corner, glass edges): 0.8 px RMS at 1280 wide, vertical field of view 57.7°. The scale comes from
the tower's half-width (10.35 m) and gives a camera height of 1.58 m, which is what a hand-held phone should give.

* Portico, measured again from the theatre plaza (216.0 s) and the road (229.0 s) together, 62 edges, 1.25 px: a thin flat
  slab with its underside at 12.5 m, s −10.5 … 10.7, reaching out to d = −15.1; columns at (−7.3, −2.5) (7.55, −2.5)
  (−7.5, −12.8) (7.8, −12.9), 1.24 × 1.12 m, pink granite to 4.6 m, white above, a groove 0.58 m under the slab. Balustrade
  1.5 m high in a basket weave of thin bars, posts every 4.3 m. (The first fit used road frames only and had the deck at
  10.8 m and the north side at the columns.) The plaza camera stands 4.2 m above the road: the plaza is about 2.6 m higher
  than the drive.
* Entrance wall: glass s ±6.9 up to 7.75 m; high window band 9.0–11.65 m with louvres at both ends (|s| 5.3–6.9); louvre
  panels beside it 0.65–3.72, 4.65–7.75 and 9.0–11.65 m.
* The entrance wall stands 1.3–1.6 m behind the facade line. Glass to 7.7 m, stone band, then one dark window band up to the
  deck with louvres at both ends. White louvre panels 2.2 m wide: 0.65–3.8 m and 4.7–8.0 m.
* Three steps between the columns only, black matting at their foot, dark handrail at the north end, a few potted palms.
* Paving under the deck: grey interlocking concrete blocks, z −166 … −151. Road south of it with two worn dashed lines.
* Theatre side: small coursed stone wall about 2.8–3.2 m high from (3.5, −146.5) to (2.65, −160.5), then plaster.
* Head of the link road: the retaining wall behind the block with glazed stalls in front (measured in the next section).
* No trees stand against the east face; one large tree leans over the road north of the portico.
* College buses stand along the east side in the September 2025 frame and at the head of the road in the 2026 one.

## North-east corner and the drive behind the block (January 2027)

Source: `gjbx_cFQAKKwyeWY.mp4` 5:35–5:55 (March 2026). Six frames of one pan were fitted together to BE's windows, piers and
corner (1.2 px RMS; lens 57.4° vertical), ground points checked against the west aerial with its offset (−2.2, +2.6). Plan
errors about ± 1 m. Code: `src/world/beNorth.ts`, numbers in `BE_NORTH` (layout.ts).

* East face, north half, as measured (**the game now mirrors the south half instead**, see §7): strips centred 2.9 and 7.4 m from the
  corner, vents 9.4–14.6 m, then strips at 16.5, 20.2, 24.0 and 27.7 m. Recess depth 0.6 m. The cheeks of the recesses are
  rendered like the panels, only the piers have stone. Windows: two sliding panes in broad white frames, no transom.
* North face: first recess 1.13 m from the corner, 1.2 m wide, pitch about 2.6 m (13 recesses).
* Footpath of small pinkish pavers, 0.2 m high, 2.8 m wide on the east side and 1.55 m on the north, with a white drain ledge
  0.8 m wide along the road; grey concrete covers at the corner; red hose box on two legs near it.
* Drive: about 7 m between the ledge and a concrete strip at the wall's foot. Retaining wall (x, z, top): (−37.5, −205.9, 2.0)
  (−17, −209.4, 4.7) (6, −211.7, 6.4) (21.4, −213.4, 6.5) (44, −203.5, 6.0). Bare shuttered concrete west of x −17, yellow-green
  paint to about 5, pale grey with black run-off further east. Dark glazed stalls 3.9 m high stand along x −15.5 … 26.5.
* East of the link road a sandy concrete ramp with rust-red washes climbs about 2.5 m to the MRD side (**flat in the game**),
  along its south side a white drain ledge with an open end, planks and a yellow barricade.
* Link road 8.6 m wide; white footway in front of the terraces. A bus stands against the ledge, one on the drive facing east,
  two on the ramp facing west. No cars.
* Not in the game: worn "NO PARKING" letters on the drive, the camera on the corner pier, the apartment towers behind the wall.

## 7. Outline, symmetry and west face (January 2027)

Code: `BE_SHELL` (layout.ts), `beShell.ts`. Sources: plan board of the 11th floor (TRUTH.md), 2026 satellite picture,
`tour.mp4` 13:37 / 13:43 / 19:28 (2025), `gjbx_ZyeLAVjgiYk.mp4` 24:28–24:34 (March 2024).

* Owner: "symmetric about the middle", "wider than it should be". East face is 80 m (s −40 … 40, it ran to +44.5), an exact
  mirror about the entrance axis. Strips centred 2.7, 6.85, 15.2, 19.3 and 23.4 m from each corner, vent bays 8.75–13.3 m and
  from 25.3 m to the tower: a camera fit of the south half at 13:37, scaled to the satellite's width.
* **Deviation**: the north half measured on the 2026 walk has slightly other spacing (previous section). The mirror wins.
* Depths: north part 34.7 m, middle 46.1 m (s −9.8 … 28.6), bank wing 48.8 m.
* Storeys are 3.8 m in the game. The fit of the 13:37 frame gives nearer 3.4 m. Kept at 3.8, because floors G to 2 and both
  stops of the lift hang on it: the block is somewhat taller than the real one. (M)
* West face from north to south: toilet wall with stepped vents, one loggia, two window columns, two loggias side by side,
  then the wing over the bank. The loggias read almost black: deep shade, railings, slim black frames up to the beam.
* Colours, measured against GJB's white wall in the same frames: render #e9d6c7, tower stone #c8b3a2, base spandrels a little
  greyer than the base stone.

## 11. The 13th floor (January 2027)

Code: `beTop.ts` (building), `beTopArt.ts` (everything painted or printed), `dressing/beTop.ts` (props), `BE_TOP` and `BE_LIFT`
(layout.ts). Floor at y 46.05. The 12th below it: `beTwelve.ts`, `BE_TWELVE`, floor at y 42.25. Main source: `mrdbe_cWKYL-ruQ_E.mp4` 5:08–6:58 (2021); also its lit plan board "SOL SAC" at 5:08.

Plan in s / d, after the board, scaled to the 80 m outline:

| Room | s | d | Source |
| --- | --- | --- | --- |
| 1408 House of SAC: both lift banks, gallery, study tables | −9.2 … 9.2 | −2.4 … 24 | 5:58–6:05, H |
| 1409 reading room "silent reflections" | −6.2 … 6.2 | 24.3 … 34.7 | 6:08–6:32, H |
| 1407 canteen: kiosk, letters, lattice, city mural | 9.5 … 25.2 | 24.2 … 46 | 5:20–5:55, H |
| glazed courts round a walled skylight, throne in the south one | ±9.5 … ±25.2 | 11 … 24.2 | 5:15, H (north one from the board, M) |
| 1401–1406 gazebos | 9.5 … 25.2 | 0 … 11 | 6:50–6:56, H |
| 1410 faculty zone, world mural | −25.2 … −9.5 | 24.2 … 34.7 | 6:35–6:41, H |
| 1411 SOL Stand: picnic tables behind louvres | −25.2 … −9.5 | 0 … 11 | 6:44, H |
| corridors with the stair heads | ±25.2 … ±29.35 | 5 … 36 | board, M |
| kitchen, wash room, passage | −9.2 … 9.2 | 35 … 45.9 | place from the board, inside **guessed**, L |

* Lattice: 2.2 m diamonds with half-size ones inside. Letters 8.2 × 2.05 m from 1.2 m up, a louvre beside each end.
* **Changed for play**: gallery 3.1 m up and its stair 2.6 m wide (a narrow one is no path for the nav grid); railings and parapets close every edge; three of the four
  stairs down are locked behind grilles, the south-east one is open to the 12th floor.
* **Own art, not copies**: throne of pens, murals, letters, door signs and the canteen's name. Mural names are general places.
* Light: the 1 m light grid ends at y 24.5. Its layers at y 12.5–24.5 inside the solid block carry this floor instead
  (`gridHi` in `post/shaders.ts`, `LightGrid.ts`); four of them, y 21.5–24.5, carry the 12th floor (`gridMid`). A new lit room in BE between those heights would clash with it.
* Cost: `near` is drawn only while the camera is above y 38 and within 130 m.

### Corrected by the owner (2027-01-01): lift to 12, stairs to 13, the throne faces the stairs

* **12th floor** (2021 walk 7:01, the look out of the lift; 2023 walk 15:18–15:51; plan from the floors below): both lift landings round
  the open lobby, gallery along the void, hall at the south-east stair. Two lanes of a dog-leg, 2.1 m each, up to 13; one flight down to a
  shut half landing. The rest is behind folding grilles. **Guessed**: room numbers, side of the red hose cabinet, everything no film shows.
* **Arrival** in the south-east corner, before the lit plan board (2023 walk 15:45). Which stair people normally use is not settled; that
  one is the only one a film walks up.
* **Throne**: stands at the south end of the walled skylight box in the south court and looks at the corridor (+s), so one meets it face on through the
  wide court opening. It is not in line with the stairs themselves: they lie 10 m further east, round the plan board.
* Also changed after the films: walled skylight boxes in both courts instead of open glass; the wide court opening with one pillar; carved
  screens (jali) in the corridor's south wall; the stack of red chairs by the throne; darker throne; House of SAC with the lower gallery
  (2.55 m), white stair at the mirror, red booths, dark study corner, mathematics wall redrawn; scaffold in the north court.
* **Two ways in** (owner, second word of 2027-01-01): the middle bar is entered from the canteen and, opposite, from the faculty zone, both under
  the last windows (d 21.3–23.4; the south one stands open at 5:58). Closed since: a second door beside the faculty one (d 25, it was invented)
  with the passage behind it, now solid; lobby ↔ canteen (d 35); kitchen ↔ lobby. The kitchen keeps its own door to the canteen. Under the second windows (d 14)
  the 2021 film has glass doors that are shut, a card reader beside the south one: drawn shut and locked. The opening beside the portal
  (s 6.6–8.9) leads only to the wash room, the lobby and the reading room's back door; in 2021 it is a shut brown door.
* **Seats under the gallery have no legs** (owner): seat and back stand on the floor, at low tables (0.42 m). Their shape is **guessed** from the
  dark spindle backs of 2021; everything that is not under the gallery keeps its legs.
* **Open**: is the study corner on the hall's level or some steps down · is the upper south wall still a mirror · is the mural of 2021 still
  there (the 2023 film shows it painted over) · exact size of the skylight boxes · is there a way past the plan board on its right side.
* **Play**: the infected come up the same stairs (`BE_TOP.below`, seven in ten), the others out of the locked heads; in endless the whole campus
  climbs, not only what is within 140 m. Tests: `tools/test/lift.mjs` (walk, errand, `MODE=endless`).
