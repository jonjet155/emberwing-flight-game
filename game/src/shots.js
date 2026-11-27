// Screenshot staging: reads ?shot= from the URL and flies the plane into the
// staged state with a fixed seed — a scripted flight, not a hand pose.
// Sets window.__shotReady = true once the scene is staged and rendered.
import { CFG } from './config.js';
import { makePlane } from './flight.js';
import { makeMissionState, MISSIONS, PLANES } from './missions.js';
import { spawnSpray, spawnGlitter, spawnRain, spawnEmbers, addPopup } from './particles.js';

export function shotFromURL() {
  const q = new URLSearchParams(window.location.search);
  return q.get('shot') || '';
}

function readySoon() {
  // Let a few frames render, then flag ready for the capturer.
  let frames = 0;
  const tick = () => {
    frames += 1;
    if (frames >= 24) { window.__shotReady = true; return; }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function stageShot(g, shot) {
  const planeDef = PLANES[1]; // Bangau Biplane, balanced
  g.staged = true;
  if (shot === 'start') {
    g.state = 'map';
    g.plane = makePlane(planeDef);
    g.missionState = makeMissionState(MISSIONS[0]);
    g.restage = null;
    readySoon();
    return;
  }
  if (shot === 'play') {
    g.state = 'play';
    g.plane = makePlane(planeDef);
    g.plane.x = 2350; // ring ~2550 sits clear ahead of the nose, not on it
    g.plane.alt = 62;
    g.plane.throttle = 0.8;
    g.plane.speed = 58;
    g.plane.fuel = 82;
    g.missionState = makeMissionState(MISSIONS[0]);
    g.missionState.elapsed = 41;
    g.score = 1250;
    g.chain.count = 3;
    g.chain.lastMs = performance.now();
    g.plane.bank = -0.27; // BANK -8° on the gauge
    g.target = { x: 2550, alt: 60 };
    // The HUD chain badge is the ONE "CHAIN x3" on this shot — no popup
    // repeating it (v7.1 showed it twice).
    spawnGlitter(g.particles, 930, CFG.groundY + 60, 40);
    spawnEmbers(g.particles, 640, 120, 24);
    g.restage = (gg) => {
      if (Math.random() < 0.2) spawnGlitter(gg.particles, 930, CFG.groundY + 60, 2);
    };
    readySoon();
    return;
  }
  if (shot === 'end') {
    g.state = 'landed';
    g.plane = makePlane(planeDef);
    g.plane.x = 11020; // ISLE 8's label now sits left of the tail, clear of
    // it (v7.2 at 10900: the label crowded the tail fin); the floats stay
    // clear of the centred "▼ DAWN RUNWAY ▼" label (runway centre 560).
    g.plane.alt = 0;
    g.plane.speed = 18;
    g.plane.throttle = 0.1;
    g.plane.fuel = 34;
    g.plane.landed = true;
    g.missionState = makeMissionState(MISSIONS[5]);
    g.missionState.elapsed = 132;
    g.score = 2890;
    g.landing = { total: 97, label: 'PERFECT LANDING', bonus: 250,
      parts: { accuracy: 48, time: 19, angle: 20, centre: 10 } };
    spawnSpray(g.particles, CFG.planeScreenX, CFG.groundY + 6, 90, 260);
    spawnGlitter(g.particles, 930, CFG.groundY + 60, 30);
    // Keep spray bursting so the landing reads as a touchdown at any shutter time.
    g._sprayT = 0;
    g.restage = (gg, dt) => {
      gg._sprayT += dt;
      if (gg._sprayT > 0.35) {
        gg._sprayT = 0;
        spawnSpray(gg.particles, CFG.planeScreenX, CFG.groundY + 6, 24, 260);
      }
    };
    readySoon();
    return;
  }
  if (shot === 'storm') {
    g.state = 'play';
    g.plane = makePlane(planeDef);
    g.plane.x = 5400; // inside storm cell 1, left of ISLE 5 so its label
    // clears the fuselage (v7.1 read "SLE 5" — the "I" hid behind the plane)
    g.plane.alt = 120;
    g.plane.throttle = 0.9;
    g.plane.speed = 61;
    g.plane.fuel = 47;
    g.plane.bank = 0.3; // BANK +9° on the gauge
    g.missionState = makeMissionState(MISSIONS[4]);
    g.missionState.elapsed = 88;
    g.score = 1740;
    g.weather.flash = 0.55;
    g.weather.boltX = 6250;
    g.weather.boltSeed = 42;
    // Staged mode never runs the weather update that sets stormCell, so
    // set it here — otherwise the storm clouds/rain/sun-hiding never fire.
    g.stormCell = { x0: 5050, x1: 6200, strength: 1 };
    // The seeded photo ring ahead (x 6342) sits off-screen right at this
    // camera, so no CAM ring read in v7.2 — pull it into frame dead ahead
    // of the plane at flight altitude.
    const cam = g.rings.find((r) => r.kind === 'photo' && r.x > g.plane.x);
    if (cam) { cam.x = 5900; cam.alt = 130; }
    g.target = { x: 5900, alt: 130 };
    addPopup(g.particles, CFG.planeScreenX + 220, 240, 'SQUALL AHEAD', '#7fe3e0');
    // Rain is already falling on the first frame — dense, not a slow trickle.
    spawnRain(g.particles, CFG.planeScreenX, 0, 120);
    // Lightning stays lit and rain keeps falling: the flash never decays in staged mode.
    g.restage = (gg) => {
      gg.weather.flash = 0.55;
      if (Math.random() < 0.85) spawnRain(gg.particles, CFG.planeScreenX, 0, 10);
      const alive = gg.particles.popups.some((pp) => pp.text.indexOf('SQUALL') === 0);
      if (!alive) addPopup(gg.particles, CFG.planeScreenX + 220, 240, 'SQUALL AHEAD', '#7fe3e0');
    };
    readySoon();
    return;
  }
  // No shot param: normal title screen.
  g.state = 'title';
}
