// Storm cells: squall line with crosswind gusts, rain and lightning.
import { mulberry32, range, clamp } from './random.js';

export function buildWeather(seed) {
  const rng = mulberry32(seed ^ 0x51ab);
  const cells = [];
  for (let i = 0; i < 3; i++) {
    cells.push({
      x0: 5200 + i * 2100 + range(rng, -150, 150),
      x1: 0, // filled below
      strength: range(rng, 0.7, 1.3),
    });
  }
  for (const c of cells) c.x1 = c.x0 + range(rng, 700, 1000);
  return { cells, gust: 0, gustT: 0, flash: 0, flashT: 0, boltX: 0, boltSeed: 1 };
}

export function cellAt(weather, x) {
  for (const c of weather.cells) if (x >= c.x0 && x <= c.x1) return c;
  return null;
}

export function updateWeather(weather, planeX, dt, rng) {
  const cell = cellAt(weather, planeX);
  if (cell) {
    weather.gustT -= dt;
    if (weather.gustT <= 0) {
      weather.gustT = range(rng, 0.7, 1.8);
      weather.gust = range(rng, -1, 1) * cell.strength;
    }
    weather.flashT -= dt;
    if (weather.flashT <= 0) {
      weather.flashT = range(rng, 2.5, 7);
      weather.flash = 0.55; // seconds of bright sky
      weather.boltX = planeX + range(rng, 150, 700);
      weather.boltSeed = Math.floor(rng() * 1e9);
    }
  } else {
    weather.gust += (0 - weather.gust) * Math.min(1, dt * 2);
  }
  if (weather.flash > 0) weather.flash -= dt;
  weather.flash = Math.max(0, weather.flash);
}
