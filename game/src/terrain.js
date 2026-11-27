// The Ember Isles: seeded islands, lit lagoon docks, and the water runway.
// World coordinates are metres along the route; the camera maps them to screen x.
import { CFG } from './config.js';
import { mulberry32, range } from './random.js';

export function buildTerrain(seed) {
  const rng = mulberry32(seed);
  const islands = [];
  // 9 islands across the route, every ~1200 m, each with a dock on some.
  for (let i = 0; i < 9; i++) {
    const x = 700 + i * 1250 + range(rng, -120, 120);
    islands.push({
      x,
      w: range(rng, 320, 520),
      h: range(rng, 46, 110),
      palms: Math.floor(range(rng, 2, 6)),
      dock: i % 2 === 0,          // every other island has a lit fuel dock
      dockX: x + range(rng, -60, 60),
      name: ['ISLE 1', 'ISLE 2', 'ISLE 3', 'ISLE 4', 'ISLE 5', 'ISLE 6', 'REEF', 'ISLE 7', 'ISLE 8'][i],
      volcano: i === 4,
    });
  }
  // Water runway: a marked lagoon stretch for the precision landing.
  const runway = { x0: 10800, x1: 11600, name: 'DAWN RUNWAY' };
  // Stranded sailor on the reef for the Rescue mission.
  const sailor = { x: 7900, alt: 0 };
  return { islands, runway, sailor, seed };
}

export function islandAt(terrain, x) {
  for (const isl of terrain.islands) {
    if (Math.abs(x - isl.x) < isl.w / 2) return isl;
  }
  return null;
}

export function dockNear(terrain, x, radius) {
  for (const isl of terrain.islands) {
    if (isl.dock && Math.abs(x - isl.dockX) < radius) return isl;
  }
  return null;
}

export function onRunway(terrain, x) {
  return x >= terrain.runway.x0 && x <= terrain.runway.x1;
}

export function runwayCentre(terrain) {
  return (terrain.runway.x0 + terrain.runway.x1) / 2;
}
