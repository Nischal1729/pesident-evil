# Every kind of object in the game, and what it is made of

The working list of the sweep "no simple cuboids" (owner, 1 January 2027). Where the numbers come from:
`node tools/test/run.mjs tools/test/inventory.mjs --size 320x180` loads the game with the box, beam and cylinder builders
counted: 5362 places in the code, 69222 plain shapes, each with its sizes and a point to go and look at. The placed items come
from `PUTS` in `src/world/dressing/kit.ts`. Run it again after a part is done: what is still plain shows up by file and function.

- **State**: `done` made anew · `todo` · `after version 2.0` still plain, left for later · `fine` looked at, or plain in reality too · `waits` another helper is in that room, swap
  after their branch is merged · `edges` a part of the building that really is a box: it only needs edges that read right
- **Number** is counted for placed items; for builders it is plain shapes (▫), not objects.
- **Pr** (priority): 1 in the player's path and seen from an arm's length … 3 seldom or only from afar.
- Not every `todo` has been photographed yet; builders were read, and the survey pictures cover BE, GJB and MRD.

Kit = `src/world/furniture/` (models in code: bevelled, worn, one material, a simple version far away).

## Everywhere

| Object | Where | Number | Made of | Pr | State |
|---|---|---|---|---|---|
| Edges of every building part, frame, rail, step, counter | `buildings.ts` box / beam, `surfaces/rim.ts` | 66575 | rounded, worn arris in the shader, no triangles | 1 | done |
| Plastic shell chair, orange chair, stool | by name, all buildings | 662 + 37 + 40 | kit `chair`, `chair_orange`, `stool` | 1 | done |
| Screen, keyboard, mouse | BE, MRD | 227 | kit `computer` | 1 | done |
| Screen with tower (`pc`, `pc_on`) | GJB exam halls | 117 | model | 2 | fine |
| Ceiling fan | BE | 101 | kit `fan_ceiling` | 2 | done |
| Ceiling fans of GJB | `gjb/foodkit.ts` darkFan, `gjb/rooms.ts` fan, `gjb/examhalls.ts` | 40 ▫ | kit `fan_ceiling`, dark grey in the food hall, white elsewhere | 2 | done |
| Flat ceiling light, LED line | every builder, `flight`, `light` | 700 ▫ | boxes | 3 | edges |
| Split-AC outdoor unit | `facadeDetail.ts` condenser, `mrdShell.ts` ac, `oat.ts`, `gjb/eastupper.ts` | 150 ▫ | kit `ac_outdoor` on façades and MRD; towers in `oat.ts`, rows on `gjb/eastupper.ts` boxes | 2 | done; the last two edges |
| Split-AC indoor unit | `gjb/examhalls.ts` hall (MRD and BE have none of boxes) | 16 ▫ | kit `ac_indoor` | 2 | done |
| Meter boxes | `backGate.ts` road, `mrdShell.ts` northYard, `southBlocks.ts` | 10 ▫ | kit `box_meter` (road, MRD yard); southBlocks boxes | 2 | done; `southBlocks.ts` waits (second helper) |
| Water tanks on roofs, solar heaters | `Campus.ts`, `city/nearHouses.ts` | instanced | cylinders | 3 | fine (only from afar) |
| Street lamps | `Campus.ts` buildLamps | 502 ▫ | `lampPost`, `lampHead`: round tapering pole on a foot plate, curved arms, cast heads | 2 | done |
| Potted palm | `shapes.ts` pottedPlant; `hostel.ts` areca; `hostelGarden.ts` pot | 92 + 44 + 75 ▫ | kit `palm_pot`, `pot_clay` | 1 | done |
| Cube planter with cycad | `landscape.ts` planterCube | 46 ▫ | kit `planter_cube`, plants as they were | 1 | done |
| Doors, leaves, handles | BE, its 12th and 13th floor, MRD; GJB | ~900 ▫ | kit `leaf_gear` (hinges, beaded pane, pull, bolt, padlock, lever, kick plate) | 1 | BE, MRD, GJB rooms, food hall and exam centre done; other GJB doors have handles of their own |
| Window frames, mullions | `gjb/faceKit.ts`, `openings.ts`, `bayfacade.ts` | ~3300 ▫ | boxes | 2 | edges |
| Railings, hand rails | every builder | ~2500 ▫ | beams | 1 | edges |
| Stair nosings, skirtings, copings | every builder | ~1500 ▫ | boxes | 2 | edges |

## Props and the dresser's items (models already)

| Object | Number | Made of | State |
|---|---|---|---|
| Cars, autos, buses, motorbikes, bicycles | `Props.ts` | models with two simpler versions | fine; buses waits (edges helper) |
| Covered car | 3 | model, coarse cloth | done: kit `car_cover`, draped cloth |
| Sandbags, stacked bags, tyres, barrels, pallets, crates, cartons | 200 | models | fine |
| Folding barricade, metro barrier, police barrier, cones, concrete barrier | 75 | models | fine |
| Shoes, slippers, bags, books, papers, cans, bottles, helmets, clothes | 1500 | models | fine |
| Bodies under sheets, blankets, bags | 71 | models | fine |
| Beds, mattresses, mats, cots, stretchers, wheelchairs, IV stands | 60 | models | fine |
| Flight cases, truss, loudspeakers, floodlights, spot lamps | 40 | models | fine |
| Racks, lockers, almirah, trolley, hand truck, cart | 40 | models | fine |
| Stoves, vessels, LPG, jugs, plates, lanterns, water cans | 110 | models | fine |
| Whiteboard, exam board, notice, standee, banner, bunting | 60 | models | fine |
| Folding table `table`, `desk`, `desk_exam` | 85 | kit `table` (folding legs, bound edge), `desk`, `desk_exam` (answer sheets, pen) | 2, done |
| Medical post, biobin, fire cabinet, hose box, extinguisher | 30 | models | fine |
| Campus bins (`bin`, `bin_wet`), bench, café set, water cooler | `Props.ts` | models | fine |
| Supply stations: armoury, perks, workbench, prize box, stores | 9 | models | fine |
| Gun stands, ammunition crate, medkit | `Props.ts`, `render/dropProps.ts` | models, rounded boxes | fine |
| Objective things, weak ones: battery, centrifuge, sample case, ID card, weight on the note, siren, relief crate with its parachute | `objectiveProps.ts`, models in `furniture/goals.ts` | 7 | own models (lettering, lamps and pivots from `kit_obj.glb`) | 1 | done |
| Objective things, the other 25: generator, fuel can, breaker, AV desk, radio, bell, medkit, tool box, workbench, stalls, doors … | `objectiveProps.ts` | 25 | models | 1 | fine (photographed one by one) |
| Remote for the slides on the Opera House lectern (was not there to be seen) | `objectiveProps.ts`, `furniture/goals.ts` | 1 | own model, green light when it can be pressed | 1 | done |
| Lift car and doors | `lift.ts` | boxes | done |
| Announcer's booth (title): mixing desk, microphone on its arm, lamp, screen, door, shelf | `story/booth.ts`, models in `furniture/studio.ts` | 7 | own models; room, table, notes stay | 2, done |
| Inside of the bus (last scene): 38 seats, grab handles, radio, luggage on the racks | `story/busride.ts`, models in `furniture/busparts.ts` | own models; shell, rails, dash from the file | done |

## Gate, forecourt, outside

| Object | Where | Number | Made of | Pr | State |
|---|---|---|---|---|---|
| Entrance portal with its screen | `gate.ts` portal | 73 ▫ | boxes | 1 | edges |
| Guard room, gate house: desk, window bars, plates, camera | `gate.ts` gateHouse, guardRoom | 98 ▫ | desk, door handle, camera, floodlight from the kit; windows, plates boxes | 1 | done; rest edges |
| Students' gate, chain and padlock, card reader, bench | `gate.ts` studentWalk | 38 ▫ | kit `chain_lock`, `reader_post`; leaves bars | 1 | done; leaves edges |
| Boom barriers and their posts, plastic chain | `gate.ts` booms | 137 ▫ | kit `boom`, `sign_board`, `sign_post`, `chain`, `hump` | 1 | done |
| Folding lattice barriers | `gate.ts` lattices | 168 ▫ | feet kit `foot_lattice`, lattice beams | 1 | done |
| Gate leaves in sheet steel, back gate's slats | `gate.ts` sheetLeaf, barLeaf | 162 ▫ | boxes | 2 | edges |
| Steel birds, relief cubes of the mural | `gate.ts` buildMurals | 67 ▫ | boxes (really cubes) | 2 | fine |
| Gate planters, forecourt planters, beds | `gate.ts`, `landscape.ts` | 200 ▫ | boxes | 1 | edges |
| Bus shelters | `landscape.ts` shelters | 27 ▫ | boxes | 2 | edges |
| Lorry, tarpaulin, things on the road | `city/lorry.ts`, `city/pocket.ts` | 31 sites | the lorry is a real model already; rods | 2 | fine (a tiffin stall is not in the game, only its sign) |
| Razor wire | `city/pocket.ts` razor | 1179 ▫ | beams | 3 | fine |
| Houses across the road: balconies, grilles, tanks | `city/nearHouses.ts` | 9131 ▫ | boxes | 3 | fine (from afar) |
| Metro viaduct, road furniture | `city/ground.ts` | 1106 ▫ | boxes | 3 | fine (from afar) |
| Back gate: guard window, board, post; shuttered shops; stacks of slabs; pipes; scaffold | `backGate.ts` | 1250 ▫ | kit `window_slide`, `box_meter`, `slabs` (hooks, battens between), `pipes`; rest boxes | 2 | done; rest edges |

## Quad, plaza, open-air theatre, gardens

| Object | Where | Number | Made of | Pr | State |
|---|---|---|---|---|---|
| Quad wall lamps, columns' bases | `gjbc.ts` quad | 248 ▫ | boxes | 1 | edges |
| Wall of the missing (pin board on legs) | `gjbc.ts` coveredPlaza | 9 ▫ | kit `wall_notice`: cloth boards in a timber frame, steel legs with braces | 1 | done |
| Founders on their bench, sitting figure | `gjb/eastplaza.ts` | 27 ▫ | kit `founder`, `founder~1` (no likeness) | 2 | done |
| Long black beds, soil pits, palm beds | `gjb/eastGarden.ts` | 393 ▫ | boxes | 2 | edges |
| Theatre: globe lamps, kiosk with shutters, board, hose, pots, stone planters | `oat.ts` | 376 ▫ | kit `shutter`, `ac_tower`, `pot_bag`, `pot_clay`, `hose_garden`; lamps cylinders | 1 | done; lamps and board edges |
| Gandhi with staff, shawl and dhoti (it was taken for a soldier; the films of 2021, 2024 and 2026 show Gandhi, the owner says so too), plaque below it | `oat.ts` | 1 | kit `statue_gandhi`, `plaque_wall` | 2 | done |
| Yoga figure | `gjb/eastGarden.ts` | 1 | kit `reader_stone`: somebody reading, cross-legged | 2 | done |
| Fountain | `landmarks.ts` | 45 ▫ | boxes | 2 | edges |
| Broken stones, heaps | `heaps.ts`, `shapes.ts` rubbleWall | 1060 ▫ | split stones with uneven fronts, broken bricks | 3 | done |

## GJB

| Object | Where | Number | Made of | Pr | State |
|---|---|---|---|---|---|
| Opera House: speakers' chairs, lectern, sofas | `gjb/operaThings.ts` | new | kit `chair_gold`, `sofa`; lectern own model | 1 | done |
| Opera House: foyer desk, seats along boards, green room, wings | `gjb/operaFoyer.ts` | 1448 ▫ | kit: counter, benches, lamp mirrors, clothes rail, shelves, switch cabinet, stand lamps | 1 | done; wall frames edges |
| Opera House: seats | `gjb/operaSeats.ts` | instanced | kit `hallSeat`, near and far | 1 | done |
| Opera House: control room (consoles, screens) | `gjb/opera.ts` controlRoom | 236 ▫ | kit: consoles, screens, racks, chairs, cupboards | 2 | done |
| Coffee stall: machine, grinder, cakes, cups, bin, shelves, high tables | `gjb/coffee.ts` | 297 ▫ | kit | 1 | done |
| PESU 52: tables, chairs, boards, shelves | `gjb/pesu52.ts` | 366 ▫ | kit: chairs, bean bags, lockers, printers, lamps, boards, loudspeakers, coolers | 1 | done; long desks edges |
| Admission hall: counters, linked chairs, standees | `gjb/admission.ts` | 220 ▫ | kit `waiting`, `rack_forms`, `board_cert`, `bin_dome`; counters: eased oak, joints (built in the wall) | 1 | done |
| Admission hall: gold letter tree, elephant | `gjb/admission.ts` | 1498 ▫ | made of letters, petals and tubes by the GJB helper | 2 | fine |
| North-east lobby: reception, linked chairs, glass case, lounge | `gjb/nelobby.ts` | 1133 ▫ | kit `waiting`, `computer`, `counter_oak`, `cupboard`; reception: real slabs | 1 | done |
| Entrance hall: oak chairs in rows, glass cases | `gjb/entrancehall.ts` | 150 ▫ | boxes | 1 | after version 2.0 |
| Café: counter, bar, settees, loungers, tables and chairs, end wall, ceiling | `gjb/redcafe.ts` | 393 ▫ | kit `counter_red`, `bar_reeded`, `settee_plank`, `lounger`, `table_low`, `table_pale`, `column_clad`, `screen_rods` (`furniture/cafe.ts`), `chair_oak`, `chair_tub`; embroidery crosses as raised studs | 1 | done |
| Food hall: tables, benches, chairs, counters, buffet, cake cases, coolers, bins, screens, hoses, fountains, basins, posts, trolleys, steel doors | `gjb/foodhall.ts`, `gjb/foodkit.ts` | 700 placed | kit: `chair_net`, `table_loop`, `bench_slat`, `chafer`, `plates_pile`, `case_cakes`, `bin_sort`, `fountain_wall`, `tv_hung`, `easel_board`, `screen_stand`, `trolley_trays`, `switch_panel`, `basin_slab`, `post_belt`, `jug_steel`, `trays_pile` (`furniture/dining.ts`), `cab_hose`, `stove_gas`, `pot_cook`, `visicooler`, `fridge`, `leaf_gear` | 1 | done; ribbed counters, hoods, light rings, trellis rails: bars as in the film |
| Exam centre: cubicles, oak doors, racks, task chairs, lift front | `gjb/examhalls.ts` | 1728 ▫ | kit `cubicle`, `chair_task`, `pc`, `rack_bags`, `boards_class`, `board_cork`, `lift_front`, `leaf_gear`, `ac_indoor`, `fan_ceiling` | 1 | done |
| Class room, staff room, lounge | `gjb/rooms.ts` | 1313 ▫ | kit `bench_oak`, `boards_class`, `board_cork`, `desk_teacher`, `desk_staff`, `partition`, `table_meet`, `table_square`, `cupboard`, `chair_oak`, `leaf_gear` (`furniture/school.ts`); the lab builders that nobody called are gone | 1 | done |
| Parking: labs (PIL, lobby, Robotics) | `gjb/labs.ts` | 251 placed | kit `desk_lab`, `chair_lab`, `counter_lab`, `pc_tower`, `screen`, `keyboard`, `drives`, `carton`, `printer`, `projector_mount`, `lamp_bay`, `cabinet_lab`, `curtain`, `board_black`, `panel_back`, `arm_robot`, `drone` (`furniture/labThings.ts`) | 1 | done |
| Parking: storeys, lane, store | `gjb/parking.ts`, `gjb/labParts.ts` | ▫ | beams, fins, walls with real openings, round pipes, plates from one sheet | 1 | done; edges |
| Cafeteria at the lawn: tables, chairs, ring lamps | `gjb/interiors.ts` | 155 ▫ | boxes | 1 | waits (second helper, rooms from footage) |
| Gym G-1, sports hall: stands, hoops, mats | `gjb/gym.ts`, `gjb/sportshall.ts` | 1116 ▫ | gym: machines of its own, curved (`gjb/gymkit.ts`), kit `bookcase_low`; stands of the sports hall boxes | 2 | gym done; stands: granite steps, plain in reality too |
| Small halls 2A and 2B front: desk, benches | `gjb/southhall.ts` | 301 ▫ | rack with outdoor units (kit); the rest is masonry | 2 | fine |
| Auditorium foyer, road deck, porches | `gjb/audi.ts`, `roaddeck.ts`, `eastface.ts` | 1163 ▫ | kit `desk_ask`, `seat_beam`, `cab_hose`, `lectern`, `speaker_hung`, `stage_block`, `ac_tower`; round pipes and pulls | 2 | done |
| Yellow-column hall, library front, museum lobby: columns, coffers, rails, grey doors, desk, shelves, portal, pillars, tower | `gjb/timberhall.ts` | new | columns, beams, shelves and books in code (one buffer a material); kit `gate_fold`, `stand_hours`, `alarm_books`, `pillar_old`, `tower_deck` (`furniture/study.ts`), `settee_plank`, `lounger`, `table_read`, `chair_net`, `cab_hose`, `lift_front` | 1 | done; books are single boards behind glass, grey doors flat leaves |
| Library's walk: air units, hydrant post, leads, rear doors and louvres | `gjb/library.ts` | 13 ▫ | kit `unit_air`, `leads`, `standpipe`, `door_lever`; frames and blades in code | 2 | done |
| Food hall's north end: screens, panel with prints, door bars, traces of day two | `gjb/foodhall.ts`, `dressing/foodhall.ts` | empty corner | kit `tv_hung`, `panel_art` | 2 | done |

## MRD

| Object | Where | Number | Made of | Pr | State |
|---|---|---|---|---|---|
| Canteen sets, waiting benches, desks, desk benches, almirahs, counters, coolers, bins, pin boards, stacked chairs | `mrdInterior.ts` | 80 | kit | 1 | done |
| Auditorium seats (331), stage lectern, cups, draped table | `mrdHall.ts` | 72 rows | kit | 1 | done |
| Wall fans | `mrdParts.ts` wallFan | 5 | kit `fan_wall` | 1 | done |
| Brass lamp with marigolds, blue letters on the lectern, hung loudspeakers | `mrdHall.ts` | 4 | kit `lamp_brass`, `letters_pesu`, `speaker_hung` | 1 | done |
| Basketball boards, air duct | `mrdHall.ts` | 20 ▫ | boxes; the duct round | 1 | fine |
| Doors with long handles, glazing | `mrdInterior.ts`, `mrdParts.ts`, `mrdHall.ts` | 600 ▫ | kit `leaf_gear` | 1 | done |
| Theatre side: condensers, canopy, fire exit, meter board | `mrdShell.ts` | 1227 ▫ | kit coolers, window, `box_meter`, door levers; canopy, fire exit boxes | 2 | done; rest edges |

## B / BE

| Object | Where | Number | Made of | Pr | State |
|---|---|---|---|---|---|
| Class benches, teacher's desks, lab desks, almirahs, tables, gallery benches, lectern | `be/furnish.ts` | 480 | kit | 1 | done |
| Biology lab islands, fume hood, wall bench | `be/furnish.ts` | 80 ▫ | kit `lab_island`, `lab_bench`, `cab_wall`, `fume_hood` | 1 | done |
| Wash rooms: cubicles, basins, mirror | `be/furnish.ts` | 81 ▫ | kit `wc_row`, `wash_row`, `mirror_wall` | 2 | done |
| Notice stands, security desk, table with water, lift fronts | `be/furnish.ts` furnishHall | 87 ▫ | kit `stand_castor`, `counter`, `lift_front`, `screen_wall`, `board_pvc` | 1 | done |
| Fire points, collapsible gates, padlocks | `be/interior.ts` | 1170 ▫ | kit `cab_hose`, `gong`; gates bars | 1 | fire points done; gates edges |
| 13th floor: seats without legs and low tables under the gallery, entrance doors | `beTop.ts` | 62 | kit `seat_floor`, `table_floor`, `leaf_gear` | 1 | done |
| 13th floor: red canteen chairs, padded study chairs, woven armchairs, swivel stools | `beTop.ts` | 208 | kit `chair_tub`, `chair_pad`, `chair_woven`, `stool_swivel` | 1 | done |
| 13th floor: canteen tables (one turned over), glass study tables, reading tables with bar lamps, high and terrace tables, booths | `beTop.ts` | 42 | kit `table_canteen`, `table_glass`, `table_read`, `lamp_bar`, `table_high`, `table_picnic`, `booth_bench`, `booth_table` | 1 | done |
| 13th floor: jars, planters and urns (the plants are others' work), busts, shelf goods, gas stoves, pots, throne of pens | `beTop.ts` | 49 | kit `jar_belly`, `planter_box`, `urn_tall`, `bust`, `goods`, `stove_gas`, `pot_cook`, `throne_pens` | 1–2 | done |
| Front: pots, vent boxes, bins, louvres | `bblock.ts` | 180 ▫ | kit `vent_box`, `bin_wheels`, palms; louvres boxes | 1 | done; louvres edges |
| Hydrant cabinet, ATM sign, transformer yard | `beShell.ts` | 180 ▫ | dresser `hosebox`, kit `standpipe`; rest boxes | 1 | hydrants done; rest edges |
| North side: barricade, planks, drain covers | `beNorth.ts` | 134 ▫ | kit `barrier_site`, `planks`, `lid_drain` | 3 | done |

## Hostel, south blocks, F, G, seating hall

| Object | Where | Number | Made of | Pr | State |
|---|---|---|---|---|---|
| Seating hall: seat units, drum, wash trough, lamps | `seatingHall.ts` | 180 ▫ | kit `seat_unit`, `drum`, `trough`; lamps boxes | 1 | done; lamps edges |
| Food court: counters, racks of stores, sink, pots, lean-to | `southBlocks.ts` foodCourt | 460 ▫ | kit counter, sink, pot, shelves with stores, milk cans; lean-to boxes | 1 | done; lean-to edges |
| IT block entrance: table, almirah, chair, planter | `southBlocks.ts` itEntrance | 143 ▫ | kit `table_oak`, `cupboard`, `chair_mono` | 2 | done |
| Generator set with silencer | `southBlocks.ts` generator | 106 ▫ | boxes, louvres | 1 | fine: canopy with louvre doors, edges |
| Pump, slab stacks, kerbs, gates, service doors | `southBlocks.ts` | 900 ▫ | kit `pump`; rest boxes | 2 | pump done; rest edges |
| Hostel: shutters, window boxes, mess canopy, garden pots, drums, pump house | `hostel.ts`, `hostelGarden.ts` | 2869 ▫ | boxes | 2 | pots done; rest edges |
| Hostel rooms: linked chairs, flap gates, long tables, boards, stall, mess tables, counters, kitchen, basins | `hostelRooms.ts`, `furniture/messThings.ts` | 150 placed | kit: `linked`, `gate_flap`, `table_mess`, `counter_serve`, `kiosk`, `gate_fold`, `seat_unit`, `wash_row`, `pot_stock`, doors `door_panel`, `door_pair` | 1 | done; timber window frames and the mess door's leaves bars |
| Canteen in the food court: tables, counter, lamps, door leaves, barred windows, fridge, basins, racks | `canteen.ts`, `furniture/messThings.ts` | 90 placed | kit: `seat_row`, `counter_granite`, `lamp_louvre`, `leaf_steel`, `window_bars`, `fridge_steel`, `shelf_steel` with `goods`; piers, beams and hatches boxes | 1 | done |
| π R cube, lattice ring, blocks | `pieRCube.ts` | 768 ▫ | boxes | 2 | edges |
| F lobby: table, bins, name plates, cameras, notices, dish | `fblock.ts` | 420 ▫ | table, bins, handle, cameras from the kit; plates, notices, dish boxes | 1 | done; rest edges |
| G lobby: class benches, partition, doors; workshop lean-to | `gblock.ts` | 528 ▫ | kit `bench_dark`, camera; partition and doors bars | 1 | done; rest edges |
| Admission hall at the road: counters, monitors, gold tree, benches | `admissionHall.ts` | 134 ▫ | kit `counter_oak`, `computer`, `waiting`, `tree_gold`, `cooler`; glass leaves | 1 | done |
