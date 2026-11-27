// Dawn rings on the glitter path: fly low through gold rings for boost + chain score.
import { CFG } from './config.js';
import { mulberry32, range } from './random.js';

export function buildRings(seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const rings = [];
  // 8 race rings low over the glitter path, plus 5 camera rings higher up.
  for (let i = 0; i < 8; i++) {
    rings.push({
      x: 1400 + i * 1150 + range(rng, -80, 80),
      alt: range(rng, 38, 95),
      kind: 'dawn',
      taken: false,
    });
  }
  for (let i = 0; i < 5; i++) {
    rings.push({
      x: 2600 + i * 1900 + range(rng, -100, 100),
      alt: range(rng, 150, 260),
      kind: 'photo',
      taken: false,
    });
  }
  return rings;
}

// Returns { hit, chain, score } — chain multiplies while rings are taken in a row.
export function checkRings(rings, plane, chain, nowMs) {
  let gained = 0;
  let hitKind = null;
  for (const r of rings) {
    if (r.taken) continue;
    const dx = Math.abs(plane.x - r.x);
    const dy = Math.abs(plane.alt - r.alt);
    if (dx < 55 && dy < CFG.ringRadius) {
      r.taken = true;
      hitKind = r.kind;
      chain.count += 1;
      chain.lastMs = nowMs;
      const mult = Math.min(4, chain.count);
      gained = CFG.ringScore * mult;
      plane.boosting = 2.2;
    }
  }
  // Chain decays if 6 s pass without a ring.
  if (chain.count > 0 && nowMs - chain.lastMs > 6000) chain.count = 0;
  return { hit: hitKind, chainMult: Math.min(4, Math.max(1, chain.count)), score: gained };
}

export function nextRing(rings, x) {
  let best = null;
  for (const r of rings) {
    if (!r.taken && r.x > x && (!best || r.x < best.x)) best = r;
  }
  return best;
}
