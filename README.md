# EMBERWING — Dawn Patrol

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/jonjet155/emberwing-flight-game/rank.svg)](https://make.fun/c/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/jonjet155/emberwing-flight-game/reward.svg)](https://make.fun/c/best-flight-game-20261126-0057)

A 2D canvas seaplane courier game: fly dawn patrol over the Ember Isles, a lagoon
archipelago at sunrise. Deliver cargo, rescue a stranded sailor, race the rival
courier Kite through golden dawn rings, photograph landmarks, cross the squall
line, and stick a precision lagoon landing — all before your fuel runs out.

## How to play

- **Fly low** over the lagoon glitter path: golden dawn rings give boost and chain
  score (CHAIN x2/x3/x4). Fly too high above the haze and you lose thermal lift
  and burn fuel faster. Low is fast and scored; high is safe but wasteful.
- **Fuel only refills at lit lagoon docks.** The short route through the squall
  is faster but thirstier than the long safe route around it.
- **Land soft** on the water runway: scored Pilotwings-style — accuracy 50,
  time 20, angle 20, centreline 10. Hard landings damage the hull (3 hearts);
  crash and the hull is breached.

## Controls

- **Up / W** — climb · **Down / S** — descend
- **Left / Right** or **A / D** — throttle down / up
- **Space** — flare / airbrake
- **Mouse** — click menus and mission pins
- **M** — mute · **Enter** — continue · **R** — fly again

## Structure

- **6 missions**, each a different goal: Parcel Run, Rescue, Dawn Race,
  Photo Survey, Storm Run, Dawn Landing
- **8 cargo types**: medicine, letters, dawn bread, film rolls, spare floats,
  charts, tea, rescue kit
- **12 upgrades**: bigger tank, reinforced floats, storm sails, compass, radio,
  landing lights, reinforced hull, fast propeller, cargo net, polarized goggles,
  spare fuel bladder, rescue winch
- **3 storm cells** with crosswind gusts, rain and lightning
- **3 planes**: Kancil Skiff (light/fast/small tank), Bangau Biplane (balanced),
  Garuda Flying Boat (slow/big tank/tough)

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in a browser. No build step, no external assets:
all art is drawn in code and all sound is synthesized with WebAudio.

## Entry point

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into `MAKEFUN_OUTPUT_DIR` and writes `dossier.json`.
