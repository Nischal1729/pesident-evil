# Pesident Evil: game design

Why this exists: until now the whole game was one job (stand at the gate, shoot, repair, restock, repeat until dead).
This document is the target for the redesign: a run with a goal, a story and an ending, spread over the whole campus,
with threats that need different answers and choices that matter. Endless survival stays as a second mode.

## Pillars

1. **Go somewhere.** Every goal is in another part of the campus. The gate is the first ten minutes, not the game.
2. **Pressure and release.** An AI director builds tension, spends it on a peak, then lets the team breathe, search and
   upgrade. A lit, sealed safe room anchors the night.
3. **Different threats, different answers.** Each special infected breaks one lazy habit (camping, spraying, bunching up,
   running past everything).
4. **Your choices show.** Which objective first, which survivor to rescue, which door to pay for, which perk to drink.
5. **It is PES.** Real places, exam-season jokes, tulsi instead of green herbs. Horror played straight, humour in the
   writing. Everything about the outbreak is fictional; the university is never to blame.

## Story

End-semester exam week. **Chhatri Life Sciences**, a (fictional) sponsor, hands out free cans of **Smriti+**, a "memory
drink", at the campus fest. *Never forget again.* By the last bell the first drinkers can't remember anything except
hunger. The Ring Road is cut off. The squad has one night to get the campus's survivors out on the last college bus.

| Who | Role |
|---|---|
| You | A student (named in the character screen) |
| Rahul (CSE), Ananya (ECE), Manjunath (campus security) | The squad in solo play |
| **Meera** | Student radio host, barricaded in the MRD AV room. The voice in your ear |
| **Dr. Kamath** | Biotech faculty, locked in the BE block lab. Knows what Smriti+ does |
| **Basavaraj** | College bus driver, trapped in the food court store |
| **Sister Leela** (nurse), **Shanthamma** (canteen cook), **Zoya** (NCC cadet), **Kiran** (robotics club) | Optional rescues; each opens a service in the safe room |
| **The Proctor** | An exam invigilator who drank a whole crate. Enormous, patient, still enforcing silence. Hunts you from chapter 3 |

## Campaign: "The Last Bus" (about 45 minutes)

Time of day follows the story: golden hour → dusk → a powerless night → lit night → rain at midnight → blue hour → dawn.

1. **Last Bell** (gate, golden hour). Hold the main gate for two short waves; learn to shoot, repair, buy. A brute breaks
   the gate for good. Fall back through the entry road to the GJB lobby.
2. **Load Shedding** (dusk, no power). The campus is dark; flashlights on. Find two fuel cans (random spots among several),
   start the generator on the parking's -1 floor, hold the dark basement for 75 s. Power returns: lights, the safe room,
   shops, electric doors.
3. **Open Electives** (night). Three objectives in any order; each finished one raises the danger, and the Proctor starts
   to hunt after the first.
   - **Bio Lab** (BE block): an ID card, three culture samples over three floors, then hold while the centrifuge runs.
     Reward: the antiserum (hurts the Proctor; one self-revive each).
   - **On Air** (MRD): three breakers around the atrium in the right order, then broadcast from the auditorium while the
     horde comes to the sound. Reward: the decoy siren.
   - **Bus Pass** (south campus): free Basavaraj from the food court, find the battery at the HPC block / F-Block yard.
     Reward: the driver, the bus parts, the south shortcut.
4. **Re-evaluation** (midnight, rain, the Quad). The Proctor boss fight among the colonnades.
5. **Last Bus** (blue hour → dawn). Fit the parts under pressure, then escort the bus from the bay up the entry road and
   out of the main gate. It only rolls while someone is near it and the road is clear.

Ending: the bus on the Ring Road at sunrise, then a **grade sheet** (S, A, B, C…) for combat, survival, teamwork and
exploration, an SGPA, and the leaderboard in co-op.

Solo runs checkpoint at each chapter ("Continue").

### Safe room
The GJB L2 lounge. Zombies never enter; its own music. Upgrade bench, perk counter, ammo, med point and Lost & Found
appear as power returns and survivors are rescued.

## Endless: "Night Shift"
Waves as before, plus specials, perks, upgrades, the Lost & Found box, and a **pop quiz** every third wave: a mutator
(power cut, fog, only runners, headshots only pay, "no talking": noise draws hordes) or a mini objective (supply drop,
rescue) with a reward.

## Threats

| Type | Habit it breaks | Behaviour | Answer |
|---|---|---|---|
| Walker, runner, crawler, brute | – | As today | – |
| **Spitter** (canteen cook) | Camping | Stands off at 9–16 m, lobs acid that leaves a pool | Move, kill it first |
| **Screamer** (fresher) | Ignoring the quiet one | Sits and sobs; startled or shot badly it screams and calls a horde | One clean headshot, or walk around |
| **Bloater** (Smriti+ taster) | Hosing whatever is close | Slow, bursts into gas; the burst hurts zombies too | Pop it among them, from range |
| **Riot guard** | Body shots | Helmet and vest: front hits barely count until the helmet comes off | Headshots knock the helmet off, blasts, or from behind |
| **Proctor** | Feeling safe | Stalks between areas, can be staggered and driven off, not killed before chapter 4 | Run, serum, arc gun, lure him with the siren |

Dormant infected stand, sway, feed or wander in every area and wake to gunfire, sprinting nearby or sight. Quiet play is
possible; loud play is exciting.

## Director
Tracks *intensity* per player (damage taken, zombies close, kills, low ammo). States: **build** (trickle), **peak** (horde
from out-of-sight points on real paths to the players), **relax** (nothing new for 25–45 s). Objectives can force a peak.
Spawns are never visible, never in the safe room, 25–60 m of walking away.

## Player verbs
- **Stamina** for sprint, dodge and shove. No infinite kiting.
- **Dodge**: Space while moving sideways or backwards (brief invulnerability).
- **Shove** (V): the quick bat swing, also frees a grabbed friend.
- **Flashlight** (F). **Heal** (H): tulsi or a medkit you carry. **Throwable** (G), swap grenade / Molotov (B).
- **Squad order** moves to X.

## Economy
- **Points** pay for doors, ammo, weapons, perks. Lifetime points are still the leaderboard score.
- **Scrap** (searching, specials) pays for weapon upgrades: three tiers per weapon.
- Ammo crates refill the weapon in your hands, priced per weapon; wall lockers give a full load of their own gun cheaper.
- **Kill chain**: kills within 4 s of each other raise a multiplier up to ×3.
- **Perks** (max 3): Filter Coffee (reload ×1.5 speed), Masala Dosa (+50 health), Cutting Chai (stamina ×1.6), Midnight
  Noodles (faster revive and regeneration), Mirchi Bajji (melee and shove damage ×2, sets fire).
- **Lost & Found**: 950 points for a random weapon, including ones sold nowhere (LMG, crossbow, the arc gun).

## Exploration
- **Search spots** (desks, lockers, bikes, vending machines): ammo, scrap, tulsi, grenades.
- **Files**: 14 short notes that tell what happened and hint at codes and shortcuts.
- **Rescues**: four optional survivors, each a small encounter, each a permanent service.

---

# Contracts between the simulation, rendering and audio

These names are fixed so work can proceed in parallel. Simulation state is plain data; rendering never changes it.

## Environment (read by Sky / Post / materials)
- `world.timeOfDay` in 0…1.5: 0 late afternoon, 0.3 sunset, 0.6 dusk, 1.0 deep night, 1.25 blue hour, 1.5 sunrise.
- `world.env = { power: 0|1, fog: 0…1, rain: 0…1 }`; `Game` calls `sky.setEnvironment(env, dt)` every frame. With `power` 0,
  street lamps, building windows, ceiling panels and signs are dark. Sky smooths changes itself.
- `Survivor.flashlight: boolean`.

## Actors (read by the character views)
- `ZombieType`: `walker runner crawler brute spitter screamer bloater riot proctor`.
- `AnimHints.act`: what a zombie is doing besides moving: `none idle wander eat sit rise scream spit slam charge stagger`;
  `actP` 0…1 progress (−1 none). `anim.gib`: 0 intact, 1 head gone. `anim.armor`: 0 none, 1 helmet on.
- `AnimHints.dodgeP` (−1 none), `dodgeX`, `dodgeZ` (relative to facing), `healP` (−1 none).

## FX methods (`src/render/Fx.ts`)
`muzzleFlash tracer impact blood bloodPool melee gateHit shellEject explosion` (existing) plus
`gib(point, dir)`, `acidSpit(from, to, dur)`, `acidPool(id, pos, radius)`, `gas(id, pos, radius)`, `fire(id, pos, radius)`,
`clearArea(id)`, `arc(points)`, `sparks(point, dir)`. Everything takes real world heights (the ground is not at y = 0).

## Objective props (`src/world/objectiveProps.ts`)
`createObjectiveProp(kind): ObjectiveProp` where `ObjectiveProp = { object: THREE.Object3D; setState?(s: 'off'|'ready'|'busy'|'done', p: number): void; update?(dt): void }`.
Origin at the floor, front towards +Z, real size. Kinds: `generator fuel_can battery breaker centrifuge sample_case id_card
av_desk radio workbench perk_coffee perk_dosa perk_chai perk_noodles perk_bajji lost_found note scrap_box ammo_box tulsi
medkit door_metal door_barricade door_chained bus_toolbox siren supply_drop`.

## Voice and music
- Lines live in `src/sim/campaign/script.ts` (`id → { who, text }`). Audio files: `public/audio/vo/<id>.mp3`. The event
  `voice { id }` plays one and shows its subtitle. Missing files fall back to the subtitle alone.
- `world.shared.music`: `menu explore tension horde boss safe finale none`.
