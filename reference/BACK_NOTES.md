# The back of the campus: back gate, road, ground behind GJB (plan written before building)

Frame: metres, +X east, +Z south, origin = GJBC OSM centroid (12.93397673, 77.5345492), as in `src/world/layout.ts`.
Check used: OSM way 199316438 (Prof. MRD Block) starts at (2.0, −179.8), the same as the layout.
**Do not use `osm_campus_local.json` for positions**: it has an older origin, about 259 m further west and 89 m further north.

## Sources (newest first)

| Source | Date | What it shows here |
|---|---|---|
| Google tiles `frames/campus/gsat_{west,nw,south}.jpg` | tiles fetched 2026-09-25; the imagery date itself is not known, but it is later than `sat_campus.jpg` (finished library roof, solar panels) | the road, the cleared grey yard, dirt track and rubble behind GJB, the drain with its service road. Coverage ends at x = −139 |
| `gjbx_cFQAKKwyeWY.mp4` | March 2026 per our notes (month not verifiable from the file) | GJB / BE gap and upper skybridge from the L1 plaza (8:14–8:46). **Nothing of the back gate or the road to it** |
| `mrdbe_SmHnHHxbpaE.mp4` | September 2025 per our notes | GJB's road face, BE's south-east corner, the skybridge, the road going on west with parked buses, rubble on its south side (19:27–20:05) |
| `tour.mp4` (= `uxqjCJBCP_g`) | **April 2025 or older**: this file was encoded on 2025-04-05, although its title says 2026 | no back gate |
| `gjbx_ZyeLAVjgiYk.mp4` | file encoded 2024-03-30 | **the only walk through the back gate**: bank corner 23:30, road and white wall 23:40, court 23:44, portal 23:49, public road 23:51, cricket ground 23:52, portal seen from outside 24:03–24:06, library rear 24:10–24:18, granite wall and transformer yard 24:21–24:30 |
| OpenStreetMap (`osm_1300m_*.json`, `osm_pes.json`) | database of 2026-12-31 / 2026-09-22 | road centreline, cross road, lab complex, houses, cricket ground, toll road. The court is tagged "former football ground", landuse=construction |

## What was wrong

The gate stood at x = −72, against the library's rear wall. The real one is on M Srinivas Road, about 113 m further west.
The road in between, its walls, the yard and everything beyond the gate were missing (open brown ground).

## Plan

| Element | Position | Shape | Confidence |
|---|---|---|---|
| Road | centreline (−75, −103.2) (−92, −101.9) (−103, −102.6) (−120, −104) (−135, −104.9) (−155, −106) (−182, −107.4) (−191, −107.8), 7.6 m wide | worn concrete/asphalt, no centre line. OSM draws it 1–3 m further north near the library; the edges on the newest tiles were used | H |
| Portal gate | x −184.6 … −181.6; gate line x −182, opening z −111.2 … −103.6 (7.6 m), widening to 11 m at the public road | white plaster: flat beam 0.8 m deep, top 5.2 m, on two solid legs splayed 1.75 m; guard window and OUT on the south leg; dark slatted leaves, white post on the inside | position M, shape H |
| North wall | (−88.5, −107.9) (−97, −108.2) coursed pale granite 3 m with barbed wire; then smooth white plaster 2.8 m (−103, −108.7) (−120, −109.7) (−135, −110.4) (−181.5, −112.6), mesh fence on top west of x −121 | raised slab footpath 0.3 m high in front | H |
| Steps, transformer yard | steps x −88.5 … −84.6; whitewashed slab with the cage x −84.4 … −76.2, z −118.3 … −109.9; open lane from there to the bank | seen in the walk at 24:14–24:30 and on the newest tiles | H / M |
| Houses north of it | OSM footprints, but OSM 348866013 stands about 11 m further west (x −95 … −85) than OSM draws it: nothing is built beside the bank | 3–5 storeys, right behind the wall | H |
| Lab complex | OSM L-shape (−184, −88) … (−134, −19) | pale green, two storeys, ≈7 m, grey metal roof with a deep fascia rising to the road; white annexe on the road side | H footprint, M height |
| Yard behind GJB | x −139 … −76, z −97 … −42 | cleared grey pad, dirt track on its east side, rubble, sheds and trees along x −75 … −64 | H (tiles) |
| Ground x −157 … −139 | former football court | built as part of the yard, court fence posts kept along the road | **L: no source after 2024** |
| Cross road | M Srinivas Road, x = −191 at z −108, runs north–south | public road, 8 m | H (OSM) |
| Opposite | x −198: grey compound wall 2.05 m, opening z −109.2 … −104.2 (5 m), dark slatted leaves 1.75 m behind it | cricket ground x −316 … −208, z −112 … 8; palms, white sight screen, floodlight masts, tall fence | H / M |
| Beyond | toll road ("NICE Road") at x ≈ −323 … −342 | low embankment, tree line, apartment towers | H (OSM) |

Levels: in the 2024 walk the road seems to fall towards the gate. No source gives a figure, so it stays level (y = 0).

## Camera fit (24:05.8, 1280 px still)

Horizon at y 434. Ratio of library top to portal top against their distances (library west wall 124 m behind the portal,
library about 45 m high in the layout) gives: camera 25 m in front of the portal, vertical field of view about 31°,
portal 5.2 m high and 11 m wide, opposite wall 11 m in front of the camera. The fit depends on the library height, so the
portal height is good to about ±0.4 m. **All pairs from this video should use about 31° vertical, not 60–70°.**

House storeys north of the road (4–5) are counted from the same frame; the OSM footprints carry no heights there.
The fence and shade net along the road's south side follow the 2024 walk; behind them is the 2026 yard.

## Not known

* What the yard, the former court and the road wall look like today at ground level (last seen from the ground: March 2024
  for the court, September 2025 for the first 40 m of the road).
* Whether the portal has changed since March 2024.
