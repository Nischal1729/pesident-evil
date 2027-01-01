# Layout truth (read before any map work)

What the owner says beats everything else; they studied here. Then: the walk videos (newest wins), then the filmed plan board, then the
satellite (it leans, see below). Our own older notes, OpenStreetMap outlines and the game's current state are the weakest sources: where
they disagree with this file, they are wrong.

## The owner's words (never contradict)

1. "2 wheeler parking is supposed to run along the entire lawn across GJB and has 2 floors." (2026-09-24)
2. "the ramp in the front should take you to GJB 1st floor, which is actually where quadrangle is" (2026-09-24)
3. "2 wheeler parking lot orientation is … north-south, right opposite GJB with the lawn in between" (2026-09-24)
4. "it's a -1 floor and ground level floor, since there is a slope in campus from main gate going towards gjb. the -1 floor is gjb level
   and road level at the point where road is next to two wheeler parking. terrace is just an empty roof. 2 wheelers can either go straight
   into ground floor parking parallel to the main road, or take a left before entering ground floor parking, which goes towards a downward
   slope to the middle of 2 wheeler parking, to enter -1 floor. towards the southern edge of 2 wheeler parking is PES innovation lab. they
   have a separate room in southern edge of 2wheeler parking building ground floor, with a door towards the east to enter it (so you can
   take a square in southern edge and split it to 2 parts western edge and eastern edge, eastern rectangle is a lobby which opens to 2
   wheeler parking, western one has a door on east end to enter PIL, and there is also Huawei innovation lab to the south of the lobby, so
   one more door there." (2026-09-25)
5. "walking straight down the stairs, there is an exit towards west from the building to the front (below PIL)" (2026-09-25)
6. "BE block has 2 centers instead of 1"; "BE block generally has 3 columns" (of benches in a classroom) (2026-09-25)
7. "why is exam being held in mrd auditorium … GJB and BE block have exam halls" (2026-12-31)
8. "GJB lobby is actually in the northeast corner rather than east middle of GJB." (2027-01-01)
9. "BE block building itself is also a bit wrong (outer). it's supposed to be symmetric about the middle. seems wider than it should be."
   "be block [inside] is completely wrong." (2027-01-01)
10. "would also be good to have BE block 13th floor (access through one working lift, won't open on other middle floors)" (2027-01-01)
11. "exam halls not where it is here, it's on the north-middle-west side" (of GJB) (2027-01-01)
12. "2 wheeler parking lot is off, it's supposed to go till F block and no other BS in between. PIL is like right beside the end of F block."
    (2027-01-01)
13. "autos look a bit off / not natural." "good work on back side of campus." (2027-01-01)
14. "there is supposed to be no stairs inside mrd audi ground floor. there are balconies with seats in 1st and 2nd floor." The MRD
    auditorium was upgraded (2027-01-01)
15. "the opera house is GJB not mrd"; "it's right behind the open quadrangle in GJB 2nd floor (towards hostel/F block)" (2027-01-01)
16. "the one with red/orange seats are smaller auditoriums in GJB ground floor" (2027-01-01)
17. "near entrance front gate, when you enter there should be small road to 2 wheeler parking." (2027-01-01; built: ROADS scooter_rd)
18. "from front gate, there is also a student entrance to the right side of gate through footpath, apart from the one through left."
    (2027-01-01; built: gate.ts studentWalk, behind the curved planter)

## Reading the satellite

`reference/frames/campus/gsat_*.jpg` (+ .json extents, world metres). The picture leans: a point `h` metres above the ground is drawn about
`0.17 h` m too far west and `0.43 h` m too far north (measured on BE's edges; check on another building before relying on it to a metre).
So the roof of a 46 m block sits about 8 m west and 20 m north of its base; a 6 m roof only 1 m and 2.6 m.
Tools (run from the main checkout): `python3 media/scratch/satgrid.py <gsat name> x0 z0 x1 z1 zoom out.jpg [step]` (crop with a metre grid),
`media/scratch/ortho.mjs` (our map from straight above; env R="name:x0,z0,x1,z1;…"), `media/scratch/satcmp.py` (the two side by side).

## BE block: plan of a typical floor, in metres

Digitised from the 11th-floor plan board (2021 tour, mrdbe_cWKYL-ruQ_E.mp4 at 4:58; picture `media/r2/be_plan_board.jpg`), scale 0.0536 m per
pixel from the satellite length (81 m) and depth (49 m south half, 35 m north half), which agree with each other. Frame: BE_FRAME in
layout.ts (s runs south along the east facade, d runs west into the block, (0, 0) = the entrance axis). Accuracy about 0.5 m.

Outline (s, d): (42.0, 0.0) (42.0, 48.8) (30.0, 48.8) (30.0, 46.1) (-9.8, 46.1) (-9.8, 34.7) (-39.0, 34.7) (-39.0, 0.0)
The owner says the block is symmetric about the middle: use s = −40 … +40 for the east face, mirrored about the entrance axis, and
fit the rest to it. (The game had s −40 … +44.5 until now; that is the "wider than it should be".)

| What | s | d |
|---|---|---|
| 1102 (small room, south of the entrance) | 2.8 … 9.2 | -1.3 … 1.9 |
| lift bank south: 3 lifts, doors face north into the lobby | 6.3 … 9.2 | 1.9 … 10.6 |
| 1101 (small room, north of the entrance) | -9.1 … -2.8 | -1.3 … 1.9 |
| lift bank north: 3 lifts, doors face south into the lobby | -9.1 … -6.3 | 1.9 … 10.6 |
| 1103 | 13.3 … 17.6 | 1.1 … 10.6 |
| stair A (two flights side by side) | 9.2 … 13.3 | 2.9 … 6.2 |
| 1104 | 17.6 … 26.5 | 1.1 … 10.6 |
| stair B + fire hose point in front | 26.5 … 31.0 | 2.9 … 6.2 |
| 1105 (big L-shaped room, south end) | 26.5 … 41.1 | 4.6 … 21.3 |
| 1106 | 33.7 … 41.1 | 32.9 … 42.5 |
| 1107 | 31.0 … 41.1 | 42.5 … 48.0 |
| service lift | 30.9 … 33.7 | 27.5 … 30.6 |
| stair C | 26.5 … 31.0 | 36.9 … 39.9 |
| 1108 (the largest hall) | 8.9 … 26.5 | 24.0 … 45.2 |
| toilets | 3.8 … 8.9 | 37.0 … 45.2 |
| stair D | -0.4 … 3.8 | 39.3 … 42.5 |
| accessible WC and stores | -8.8 … -0.4 | 37.0 … 45.2 |
| 1109 (stands against the void) | -6.3 … 6.7 | 21.0 … 34.7 |
| 1110 | -25.5 … -8.4 | 24.0 … 33.8 |
| stair E | -29.6 … -25.5 | 27.8 … 30.8 |
| 1111 | -37.9 … -29.6 | 21.0 … 33.8 |
| 1112 | -37.9 … -25.3 | 13.0 … 21.0 |
| 1113 | -37.9 … -29.6 | 4.6 … 13.0 |
| stair F + fire hose point in front | -29.6 … -25.5 | 2.9 … 6.2 |
| 1114 | -25.5 … -9.1 | 1.1 … 10.6 |
| atrium void (floor openings) | -23.2 … 21.8 | 13.1 … 21.0 |
| open terrace SE corner | 31.0 … 41.1 | 1.1 … 4.6 |
| open terrace NE corner | -37.9 … -29.6 | 1.1 … 4.6 |

* Entrance lobby: s −6.3 … 6.3, d 0 … 10.6, between the two lift banks. Three lifts on each side, 2.9 m each, centres at d 9.0 / 6.2 / 3.4.
* Behind it a gallery (d 10.6 … 13.1), then the long **atrium**: void s −23 … 21.8 (to 24 on its east half), d 13.1 … 21, **not a small square
  well**. Galleries all round; west of it a corridor (d 21 … 24) in front of 1108 / 1110.
* On the ground floor the whole middle (d 10.6 … 24, s −25 … 26) is one long polished hall under the void, with the floating timber stairs
  crossing it (2021 tour 4:55–4:57, 2023 and 2026 walks).
* Left on the board = south, right = north (the north half is the shallower one on the satellite too).

## Owner, 2027-01-01
* **BE block, ground floor:** no big opening in front of the orange wall. The railing stands close to the orange wall; the gap behind it is only as wide
  as the **stairways going down to −1**. (Film of 2021, `mrdbe_cWKYL` 3:34–3:38, shows the same: wide grey floor, grey kerb, black rail right at the wall.)
* **The Thinker:** a statue of the Thinker stands in the garden on the right when you come in through the front gate.
* Lighting is "great now": work on textures, corners and edges, physics.

## Owner, 2027-01-01, GJB floors seen from the side entrance (his screenshot: north wall under the covered road, x ≈ 20…45, z ≈ −111)
His words: "GJB supposed to have a large side entrance here, which opens to G floor, overlooking basketball on G-2, gym is on G-1, G+1 has cafeteria towards
2 wheeler parking, and exam hall towards west. stairs go on left and right to those respectively from this side entrance. […] and right above you when you walk
through this side entrance and go front a bit is PESU 52 hackathon room, which lies between the meetings rooms lobby before cafeteria on left and exam halls
on the right."
| Level | What |
|---|---|
| G | the **large side entrance** from the covered road; you look down on the basketball courts |
| G−1 | gym |
| G−2 | basketball courts |
| G+1 | east (towards the two-wheeler parking): lobby with **meeting rooms**, then the **cafeteria**; middle, right above the side entrance and a little further in: **PESU 52 hackathon room**; west: **exam halls** |
| stairs | from the side entrance: **left (east) up to the cafeteria side, right (west) up to the exam halls** |
| (G+2) | the open quadrangle, and behind it the Opera House (his earlier word "2nd floor") |

Owner, a little later, on our first version of that entrance (one narrow door at road level, picture media/r2/side.jpg): "the side entrance in that new screenshot
is small and not quite right, it comes at a height and there's some plants and stuff in between that and road." So: a WIDE entrance, its floor (G) stands ABOVE
the road, and between the road's edge and the entrance there is planting (and "stuff": steps, low walls; exact form still to be found in the films).
And: "on the left when you enter through side entrance is the admissions counters." (Entering you face south, so left = east: our eight counters at the admission
hall's east end are on the correct side. Keep them there, visible from the entrance.)
And: "on the right there's a cafe coffee day." (Right of the side entrance = west. In the game a coffee counter of the same kind, with an INVENTED name: no real brands.)

Owner, on the tour film at 6:15 to 6:35: "in that vid you clearly see him standing on the meeting rooms/lobby side of stairs looking at exam hall side of
stairs. btw the lobby in front is connected to these stairs and meeting rooms for which you have to take right when you come from stairs, go straight from
stairs for the front lobby (lobby is hence in G+1 relative to the side entrance if we take that as G). floors with GJB bit confusing as it's on a slope.
when you continue through the meeting rooms area, there's a door on the right from pesu 52, and door to the front to cafeteria."
How the rooms join (compass added by us: entering the side entrance you face south):
| From | Go | To |
|---|---|---|
| side entrance (G) | left (east), up the stairs | G+1, the lobby side |
| top of those stairs, facing east | straight | **front lobby** (the north-east lobby) |
| top of those stairs, facing east | right (south) | **meeting rooms** area |
| meeting rooms area, going on south | door on the right (west) | **PESU 52** |
| meeting rooms area, going on south | door in front (south) | **cafeteria** |
| side entrance (G) | right (west), up the stairs | G+1, **exam halls** |
And: "basketball courts is also visible from caferia." (From the cafeteria on G+1 one looks down on the courts as well. In the film SmHn 17:05 the cafeteria's west side is a white parapet with a rail, behind it dark panes between grey columns: that is the glass over the courts.)

So the lobby, meeting rooms, PESU 52, cafeteria and exam halls share one level, G+1. In the film the rise is only about 9 steps (our estimate ≈ 1.4 m), not a storey:
the building stands on a slope.

### Correction by the owner, 2027-01-01 (this one counts): G lies ONE FULL FLOOR under G+1
"side entrance should be one full flow below the lobby/cafeteria/exam hall floor. side entrance floor has admissions stuff, ccd and that artwork which leads down. and
down there is the floor with gym and some rooms and art. and even one floor down is sports, the 3 basketball coarts in middle, and on the corridoors there's
different sports(you can ignore these or if you find proper reference videos/images you can add)."
| Level | What |
|---|---|
| G+1 | lobby, meeting rooms, cafeteria, PESU 52, exam halls: one level |
| G | side entrance, admission counters, coffee counter, the artwork with the stairs down. A full storey (about 3.5 m) under G+1 |
| G−1 | gym, some rooms, art |
| G−2 | sports: three basketball courts in the middle, other sports along the corridors round them (only after real footage) |
In the game until now: G 0.3, lobby and cafeteria 0.9, exam centre 1.65, PESU 52 3.15 (our estimate "9 steps, no storey" was wrong). The real road falls about 2.5 m along this front.

### Owner, 2027-01-01, meeting rooms and PESU 52's two doors
"btw that meeting rooms part doesn't have so many, it's only like 3 meeting rooms. and entrance to pesu 52 is at the end, right next to entrance to cafteria." – "I meant 6 meeting rooms 2 on each side, whereas here there's 12 totally"
"one entrance to pesu 52 is those meeting rooms, the opposite one goes right to the exam halls, with the exam hall map and all. stairs from right GJB side entrance also are near there, without many weird turns/corridors in betweens."
| From | Go | To |
|---|---|---|
| PESU 52, east end | door at the end of the meeting rooms' aisle, beside the cafeteria's | six meeting rooms, lobby, cafeteria |
| PESU 52, west end | door | straight into the exam centre's foyer with the plan board |
| side entrance's right (west) stairs | at their head | the same foyer: one open room, no corridor between |

## Owner, 2027-01-01, BE block's 13th floor
"13th floor actually doesn't have lift, it only goes upto 12th floor. so we need to walk up stairs from 12 to 13. 13 layout is pretty good but not fully
accurate. the throne faces the entrance from stairs not to the right. and few other inaccuracies."
| What | True |
|---|---|
| Lift | ground to the **12th** floor only |
| 12 → 13 | on foot, by the stairs; they are the entrance to the 13th floor |
| Throne | **faces** whoever comes in from the stairs (ours stood turned to the right) |
| Rest | "pretty good", a few more things are off: he did not say which, so compare with the films again |
