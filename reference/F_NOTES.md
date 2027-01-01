# F-Block (Panini Block) and its court

Sources, newest first (looked at only, never shipped): 2026 walk cFQAKKwyeWY 10:30–10:57 (south tower, ramp wall, from the
GJB terrace); 2025 campus tour 15:05–15:37 (podium, north tower, wings, roof, from the Law terrace); March 2024 walk
ZyeLAVjgiYk 19:16–19:58 (court, steps, landing, west wing from the lower yard); newest aerial tile
`frames/campus/gsat_south.jpg`. The 2011 Wikimedia photo is outdated (other podium, roof sign). No recent source shows
the south and east faces from the ground: their window rows and panels are read from the tile only.

## How the plan was measured
* One plan with free wing lengths, columns, angle and window lines was fitted to two 2024 frames together (0.8 px), and the
  2025 tour frame (1.0 px) and the 2026 frame (0.95 px) were then fitted to that plan with only the camera free.
* Scale: the frames give everything in storeys. The aerial's roof corners give 3.9 m per storey (wings 1.12–1.14 times longer
  than with the old 3.5 m); a person on the court and the height of the parapets agree.
* Roof lean on that tile: (-0.98, -2.0) m per storey here, checked on two visible base corners.
* The old outline (OSM way 199315793) followed a leaning roof: the inside corner was 6 m, the west end 6 m off.

## Dimensions (metres; storey lines start at y0 = 0.5, floors 0.48 above them)
* Wings meet at 108.4°. West wing 41.4 along the court (tower 16.3), south wing 39.8 (tower 13.75), 13.2–15 deep.
* Per storey: parapet top 1.34, beam underside 3.26 above the line; columns 1.0 wide. Windows 1.72 wide, 1.4–2.6 high,
  every 3.05. Pale string course at 3 storeys + 1.1…1.4; roof edge 33.4; set-back storey's eaves 35.3–36.7; stair head 42.4.
* Podium: three storeys, 6.3 m in front of the north tower, flush with it on the court side, 11.6 wide.
* Way in: open bay at the inside corner, six steps, landing on the 2nd floor 2.75 m out and 9 m wide without a support.
* Court: parapet from the Law terrace's corner (96.7, 22.2) to (99.6, 47.4), then along the ramp.

## Cameras (game coordinates; y above the court; vertical field of view)
| frame | position | field of view |
|---|---|---|
| ZyeL 19:18 | (103.7, 1.4, 12.7) | 39.7° |
| ZyeL 19:54 | (60.3, -3.4, 62.8) | 33.4° |
| tour 15:35.5 | (94.0, 6.8, 5.0) | 59.7° |
| tour 15:34 | (93.1, 9.4, 4.5), looser fit (2 px) | 59.7° |
| cFQA 10:30 | (71.9, 8.55, 40.5), looking at (63.9, 7.55, 69.4): the upper floor of GJB's rear block | 57.4° |
| cFQA 10:53.6 | (71.5, 8.55, 40.5), axis 43.4° west of south (fixed by the two ends of the hostel's galleries) | 46° |

## Known differences
* **Ground level.** In reality the ground falls: about 1 m along the court towards the inside corner, and 4.2 m down a ramp
  beside the south tower to the hostel yard, where one more row of windows shows. The hostel, food court, tech park and
  G-Block's lane all stand on that lower level. The game has one level south of the entry corridor, so the parapet only
  separates two yards at the same height and the ramp is flat.
* The Law terrace's parapet in the game stands about 1.5 m higher than the 2025 camera allows, so the pair for 15:35.5 is
  taken from (95.9, 8.6, 5.0).
* **East side** (built in `src/world/gjb/eastGarden.ts`, plan `EAST_YARD` in `layout.ts`). The satellite shows a low red-roofed
  annexe against the north tower's east wall, a lane of about 3 m to the parking, sheds across the parking's end and a
  blue-roofed shed in the yard behind. No film shows them from the ground, so walls, windows and doors are ordinary guesses. The
  palms under the north wall are from the 2025 tour (15:11–15:13).
