// Plane physics: throttle, climb, bank, fuel burn, damage.
// Altitude is metres above the lagoon (0 = water). x is metres along the route.
import { CFG } from './config.js';
import { clamp } from './random.js';

export function makePlane(planeDef) {
  return {
    x: 0, alt: 90, vy: 0, speed: 0,
    throttle: 0.55,
    fuel: CFG.fuelMax,
    damage: 0,
    bank: 0,           // -1..1, visual roll
    boosting: 0,       // seconds of ring boost left
    name: planeDef.name,
    tankMul: planeDef.tankMul,
    speedMul: planeDef.speedMul,
    toughMul: planeDef.toughMul,
    landed: false,
    crashed: false,
  };
}

export function updateFlight(p, input, dt, weather) {
  if (p.crashed || p.landed) return;
  // Throttle: Left/Right nudge it, it holds where you leave it.
  p.throttle = clamp(p.throttle + input.throttle * dt * 0.55, 0, 1);
  if (input.brake) p.throttle = clamp(p.throttle - dt * 0.9, 0, 1);

  // Forward speed follows throttle; ring boost adds a surge.
  const target = CFG.cruiseSpeed * p.speedMul * (0.35 + 0.65 * p.throttle);
  const boost = p.boosting > 0 ? 1.45 : 1;
  p.speed += (target * boost - p.speed) * Math.min(1, dt * 1.4);
  if (p.boosting > 0) p.boosting -= dt;
  p.x += p.speed * dt;

  // Climb: Up climbs, Down descends; lift is weaker above the ceiling.
  const lift = p.alt > CFG.liftCeiling ? 0.55 : 1;
  const climbTarget = input.climb * CFG.climbRate * lift;
  p.vy += (climbTarget - p.vy) * Math.min(1, dt * 3.2);
  p.alt += p.vy * dt;

  // Storm gusts push the plane around inside a cell.
  if (weather && weather.gust !== 0) {
    p.alt += weather.gust * dt * 6;
    p.vy += weather.gust * dt * 2;
  }

  // Bank follows the vertical speed so the plane visibly rolls into climbs/dives.
  p.bank += (clamp(p.vy / CFG.climbRate, -1, 1) * 0.9 - p.bank) * Math.min(1, dt * 4);

  // Water contact: soft = landing, hard = damage, very hard = crash.
  if (p.alt <= 0) {
    p.alt = 0;
    const impact = Math.abs(p.vy);
    if (p.speed < 26 && impact < 9) {
      p.landed = true; p.vy = 0; p.speed *= 0.6;
    } else if (impact < 16 && p.speed < 48) {
      p.damage += 1; p.vy = Math.abs(p.vy) * 0.35 + 6; p.alt = 2;
      if (p.damage >= CFG.damageMax) { p.crashed = true; }
    } else {
      p.crashed = true;
    }
  }
  if (p.alt > CFG.maxAlt) { p.alt = CFG.maxAlt; p.vy = Math.min(p.vy, 0); }

  // Fuel: burns with throttle; faster above the haze ceiling, faster while boosting.
  let burn = CFG.fuelBurnBase * (0.4 + p.throttle);
  if (p.alt > CFG.liftCeiling) burn += CFG.fuelBurnHigh * ((p.alt - CFG.liftCeiling) / CFG.liftCeiling);
  if (p.boosting > 0) burn += CFG.fuelBurnBoost;
  p.fuel -= burn * dt / p.tankMul;
  if (p.fuel <= 0) { p.fuel = 0; p.throttle = Math.max(p.throttle - dt, 0); }
}

export function refuel(p, dt) {
  p.fuel = clamp(p.fuel + 34 * dt, 0, CFG.fuelMax);
}

export function knots(p) { return Math.round(p.speed * 1.94384); }
export function headingDeg(p) {
  // Heading strip: east is 090, climbs tilt it toward 060, dives toward 120.
  return Math.round(90 - clamp(p.vy / CFG.climbRate, -1, 1) * 28);
}
