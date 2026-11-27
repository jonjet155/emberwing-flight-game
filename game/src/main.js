// EMBERWING — Dawn Patrol: game loop and states (title / map / play / landed / crashed).
import { CFG, PALETTE, COUNTS } from './config.js';
import { mulberry32, clamp } from './random.js';
import { initInput, axis, consumeClick } from './input.js';
import { makePlane, updateFlight, refuel, knots } from './flight.js';
import { buildTerrain, dockNear, onRunway, runwayCentre } from './terrain.js';
import { buildRings, checkRings, nextRing } from './rings.js';
import { MISSIONS, PLANES, CARGO, UPGRADES, makeMissionState, scoreLanding } from './missions.js';
import { buildWeather, updateWeather, cellAt } from './weather.js';
import { makeParticles, updateParticles, spawnSpray, spawnGlitter, spawnEmbers, spawnRain, addPopup } from './particles.js';
import { initAudio, updateAudio, chime, bell, thud, thunder } from './audio.js';
import { drawHUD, drawBank } from './hud.js';
import { drawScene, altToScreen } from './render.js';
import { shotFromURL, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CFG.W;
canvas.height = CFG.H;

const SEED = 20261127;

const g = {
  state: 'title',
  plane: makePlane(PLANES[1]),
  terrain: buildTerrain(SEED),
  rings: buildRings(SEED),
  weather: buildWeather(SEED),
  particles: makeParticles(),
  chain: { count: 0, lastMs: 0 },
  score: 0,
  missionState: null,
  missionIdx: 0,
  planeIdx: 1,
  target: null,
  stormCell: null,
  landing: null,
  crashMsg: '',
  timeMs: 0,
  rng: mulberry32(SEED ^ 0x77),
  shake: 0,
  flashPlayed: false,
};

function startMission(idx) {
  g.missionIdx = idx;
  g.missionState = makeMissionState(MISSIONS[idx]);
  g.plane = makePlane(PLANES[g.planeIdx]);
  g.rings = buildRings(SEED);
  g.chain = { count: 0, lastMs: 0 };
  g.score = 0;
  g.landing = null;
  g.state = 'play';
  initAudio();
}

function update(dt) {
  const p = g.plane;
  g.timeMs += dt * 1000;
  // Staged screenshot shots are frozen: the scripted state is re-applied every
  // frame so the capture looks identical no matter when the shutter fires.
  if (g.staged) {
    if (g.restage) g.restage(g, dt);
    updateParticles(g.particles, dt);
    return;
  }
  if (g.state === 'play') {
    const input = axis();
    updateWeather(g.weather, p.x, dt, g.rng);
    g.stormCell = cellAt(g.weather, p.x);
    updateFlight(p, input, dt, g.weather);
    if (g.weather.flash > 0 && !g.flashPlayed) { thunder(); g.flashPlayed = true; }
    if (g.weather.flash <= 0) g.flashPlayed = false;

    // Rings + chain.
    const res = checkRings(g.rings, p, g.chain, g.timeMs);
    if (res.hit) {
      g.score += res.score;
      chime();
      addPopup(g.particles, CFG.planeScreenX + 120, altToScreen(p.alt) - 90,
        res.hit === 'photo' ? `PHOTO +${res.score}` : `RING +${res.score}  x${res.chainMult}`, '#ffd24a');
      if (res.hit === 'photo' && g.missionState) g.missionState.photos += 1;
    }
    g.target = nextRing(g.rings, p.x) || { x: g.missionState.mission.targetX, alt: 60 };

    // Dock refuel.
    const dock = dockNear(g.terrain, p.x, 90);
    if (dock && p.alt < 12) refuel(p, dt);

    // Ambient particles.
    if (Math.random() < dt * 6) spawnGlitter(g.particles, 930, CFG.groundY + 60, 2);
    if (Math.random() < dt * 4) spawnEmbers(g.particles, 640, 120, 1);
    if (g.stormCell && Math.random() < dt * 30) spawnRain(g.particles, CFG.planeScreenX, 0, 3);
    if (p.alt <= 1 && p.speed > 20 && Math.random() < dt * 20) {
      spawnSpray(g.particles, CFG.planeScreenX - 60, CFG.groundY + 4, 2, 60);
    }

    // Mission timer.
    if (g.missionState) {
      g.missionState.elapsed += dt;
      const m = g.missionState.mission;
      if (m.kind === 'deliver' && p.x >= m.targetX && p.alt < 15) {
        g.missionState.done = true;
        g.missionState.result = 'DELIVERED';
        g.score += 500;
        bell();
        g.state = 'landed';
      }
      if (m.kind === 'rescue' && p.x >= 7900 && p.alt < 8 && !g.missionState.pickedUp) {
        g.missionState.pickedUp = true;
        g.score += 300;
        bell();
        addPopup(g.particles, CFG.planeScreenX, 300, 'SAILOR ABOARD +300', '#7fe3e0');
      }
      if (m.kind === 'landing' && p.landed) {
        const land = scoreLanding(p, runwayCentre(g.terrain), g.missionState.elapsed, m.timeLimit);
        g.landing = { total: land.total, label: land.label, bonus: CFG.landingPerfect, parts: land.parts };
        g.score += land.total + CFG.landingPerfect;
        spawnSpray(g.particles, CFG.planeScreenX, CFG.groundY + 6, 80, 240);
        thud();
        g.state = 'landed';
      }
      if (g.missionState.elapsed > m.timeLimit && !g.missionState.done) {
        g.missionState.result = 'OUT OF TIME';
        g.state = 'landed';
      }
    }

    // Landing / crash transitions.
    if (p.landed && g.state === 'play') {
      const m = g.missionState ? g.missionState.mission : MISSIONS[5];
      const land = scoreLanding(p, runwayCentre(g.terrain), g.missionState ? g.missionState.elapsed : 0, m.timeLimit);
      g.landing = { total: land.total, label: land.label, bonus: CFG.landingPerfect, parts: land.parts };
      g.score += land.total + CFG.landingPerfect;
      spawnSpray(g.particles, CFG.planeScreenX, CFG.groundY + 6, 80, 240);
      thud();
      g.state = 'landed';
    }
    if (p.crashed) {
      g.crashMsg = 'CRASHED — hull breached';
      g.shake = 0.5;
      thud();
      g.state = 'crashed';
    }
    if (p.fuel <= 0 && p.alt <= 1) { g.state = 'crashed'; g.crashMsg = 'OUT OF FUEL — ditched in the lagoon'; }

    updateAudio(p.throttle, p.speed, !!g.stormCell);
  }
  if (g.shake > 0) g.shake -= dt;
  updateParticles(g.particles, dt);
}

function drawTitle() {
  drawScene(ctx, g, g.timeMs);
  ctx.fillStyle = 'rgba(10, 20, 30, 0.45)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,20,30,0.85)';
  ctx.strokeText('EMBERWING', CFG.W / 2, 250);
  ctx.fillText('EMBERWING', CFG.W / 2, 250);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText('— DAWN PATROL —', CFG.W / 2, 305);
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('A seaplane courier over the Ember Isles at sunrise', CFG.W / 2, 350);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#7fe3e0';
  ctx.fillText('PRESS ENTER  ·  6 MISSIONS  ·  3 PLANES  ·  12 UPGRADES', CFG.W / 2, 430);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText('Up/W climb  ·  Down/S descend  ·  Left/Right throttle  ·  Space flare  ·  M mute', CFG.W / 2, 480);
  ctx.textAlign = 'left';
}

function drawMap() {
  // Mission-select map: archipelago chart with 6 missions, 3 planes, upgrades.
  ctx.fillStyle = '#123a4d';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  const grad = ctx.createLinearGradient(0, 0, 0, CFG.H);
  grad.addColorStop(0, '#e8956d');
  grad.addColorStop(0.5, '#2e5f7a');
  grad.addColorStop(1, '#0f6f7d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('EMBER ISLES — DAWN PATROL', CFG.W / 2, 82);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText('Choose a mission — click a number, or press 1–6', CFG.W / 2, 118);

  // Chart panel: islands + mission pins.
  ctx.fillStyle = 'rgba(12, 24, 34, 0.55)';
  ctx.beginPath(); ctx.roundRect(60, 150, 760, 480, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(127,227,224,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const ix = 120 + i * 78, iy = 300 + Math.sin(i * 1.3) * 90;
    ctx.fillStyle = '#e8c98f';
    ctx.beginPath(); ctx.ellipse(ix, iy, 34, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f7a4e';
    ctx.beginPath(); ctx.ellipse(ix, iy - 6, 26, 12, 0, Math.PI, Math.PI * 2); ctx.fill();
  }
  // SUN GATE landmark — the dawn gate between twin peaks, charted as a
  // named landmark on the map (v7.3 identity push).
  const gx = 440, gy = 588;
  ctx.fillStyle = '#54405f';
  ctx.beginPath();
  ctx.moveTo(gx - 44, gy);
  ctx.lineTo(gx - 22, gy - 34);
  ctx.lineTo(gx, gy - 12);
  ctx.lineTo(gx + 22, gy - 34);
  ctx.lineTo(gx + 44, gy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(gx, gy - 14, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(gx, gy - 14, 8, 0, Math.PI * 2); ctx.fill();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#ffd24a';
  ctx.fillText('SUN GATE', gx, gy + 26);
  // Mission pins 1..6.
  MISSIONS.forEach((m, i) => {
    const mx = 150 + i * 120, my = 220 + (i % 2) * 260;
    ctx.fillStyle = i === g.missionIdx ? '#ffd24a' : '#ff7a45';
    ctx.beginPath(); ctx.arc(mx, my, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#12303f';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(String(m.id), mx, my + 8);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText(m.name.toUpperCase(), mx, my + 46);
  });
  // Dashed route line.
  ctx.strokeStyle = 'rgba(255, 210, 74, 0.8)';
  ctx.setLineDash([10, 10]); ctx.lineWidth = 3;
  ctx.beginPath();
  MISSIONS.forEach((m, i) => {
    const mx = 150 + i * 120, my = 220 + (i % 2) * 260;
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  });
  ctx.stroke(); ctx.setLineDash([]);

  // Right column: selected mission, planes, upgrades.
  const rx = 860;
  ctx.fillStyle = 'rgba(12, 24, 34, 0.72)';
  ctx.beginPath(); ctx.roundRect(rx, 150, 360, 490, 16); ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffc857';
  const sel = MISSIONS[g.missionIdx];
  ctx.fillText(`${sel.id}. ${sel.name.toUpperCase()}`, rx + 20, 195);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  wrapText(ctx, sel.goal, rx + 20, 224, 320, 24);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#7fe3e0';
  ctx.fillText(`CARGO: ${sel.cargo.toUpperCase()}`, rx + 20, 300);
  ctx.fillText(`TIME LIMIT: ${Math.floor(sel.timeLimit / 60)}:${String(sel.timeLimit % 60).padStart(2, '0')}`, rx + 20, 328);
  ctx.fillStyle = '#ffc857';
  ctx.fillText('PLANES — 3', rx + 20, 372);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  PLANES.forEach((pl, i) => {
    ctx.fillText(`${i === g.planeIdx ? '▶ ' : '   '}${pl.name} — ${pl.desc}`, rx + 20, 398 + i * 24);
  });
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffc857';
  ctx.fillText('UPGRADES — 12', rx + 20, 486);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  // Wrap the full list inside the panel and put the footer lines after it —
  // two fixed half-lines ran off the right edge of the canvas.
  const upEnd = wrapText(ctx, UPGRADES.join(' · '), rx + 20, 510, 320, 19);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#7fe3e0';
  ctx.fillText('CARGO — 8 TYPES · STORMS — 3', rx + 20, upEnd + 28);
  ctx.fillText('CLICK A PIN, THEN PRESS ENTER', rx + 20, upEnd + 54);
  ctx.textAlign = 'left';

  // Bottom strip: all 6 missions listed.
  ctx.fillStyle = 'rgba(12, 24, 34, 0.72)';
  ctx.beginPath(); ctx.roundRect(60, 650, 1160, 90, 12); ctx.fill();
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  ctx.textAlign = 'center';
  ctx.fillText('1 Parcel Run   ·   2 Rescue   ·   3 Dawn Race   ·   4 Photo Survey   ·   5 Storm Run   ·   6 Dawn Landing', CFG.W / 2, 690);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#7fe3e0';
  ctx.fillText('Fly low through golden rings for boost + chain score  ·  Fuel only refills at lit lagoon docks', CFG.W / 2, 722);
  ctx.textAlign = 'left';
}

function wrapText(c, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (c.measureText(test).width > maxW && line) { c.fillText(line, x, yy); line = w; yy += lh; }
    else line = test;
  }
  if (line) c.fillText(line, x, yy);
  return yy; // y of the last line drawn, so callers can place what follows
}

function drawCelebration(ctx, timeMs) {
  // Golden celebration confetti over the landed scene — bright, drawn AFTER
  // the end banner's dim so it reads as a touchdown celebration, spread
  // around the touchdown and kept out of the title band (v7.3, vs
  // LANTERN's confetti/firework finish).
  const colors = ['#ffd24a', '#ffd24a', '#ff9e57', '#fff3b0', '#7fe3e0'];
  for (let i = 0; i < 70; i++) {
    const x = 140 + ((i * 173) % 1020) + Math.sin(timeMs * 0.001 + i * 1.7) * 10;
    const y = 390 + ((i * 67 + timeMs * 0.03) % 240);
    const s = 4 + (i % 3) * 2.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(((i * 47) % 180) * Math.PI / 180);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(-s / 2, -s / 2, s, s * 0.7);
    ctx.restore();
  }
  // Star sparkles near the touchdown.
  ctx.fillStyle = '#fff6d8';
  for (let i = 0; i < 10; i++) {
    const sx = 260 + ((i * 173) % 640);
    const sy = 430 + ((i * 97) % 180);
    const tw = 3 + ((timeMs * 0.004 + i * 0.37) % 1) * 6;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(sx - tw, sy - 1.5, tw * 2, 3);
    ctx.fillRect(sx - 1.5, sy - tw, 3, tw * 2);
  }
  ctx.globalAlpha = 1;
}

function drawEndBanner(title, sub, sub2, color) {
  ctx.fillStyle = 'rgba(10, 20, 30, 0.55)';
  ctx.fillRect(0, 0, CFG.W, CFG.H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillStyle = color;
  ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(20,20,30,0.85)';
  ctx.strokeText(title, CFG.W / 2, 300);
  ctx.fillText(title, CFG.W / 2, 300);
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText(sub, CFG.W / 2, 360);
  if (sub2) {
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(sub2, CFG.W / 2, 398);
  }
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillStyle = '#fdf6e3';
  ctx.fillText('PRESS ENTER FOR THE MAP  ·  R TO FLY AGAIN', CFG.W / 2, 448);
  ctx.textAlign = 'left';
}

function draw() {
  ctx.save();
  if (g.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * g.shake, (Math.random() - 0.5) * 14 * g.shake);
  if (g.state === 'title') { drawTitle(); ctx.restore(); return; }
  if (g.state === 'map') { drawMap(); ctx.restore(); return; }
  drawScene(ctx, g, g.timeMs);
  // After touchdown the centred bank pill crowds the landing-score line,
  // so it slides left clear of it (v7.2); ISLE 8's label sits left of the
  // plane, clear of the shifted pill.
  drawBank(ctx, CFG.planeScreenX, altToScreen(g.plane.alt), g.plane.bank,
    g.state === 'landed' ? -130 : 0);
  drawHUD(ctx, g);
  if (g.state === 'landed') {
    const land = g.landing || { total: 0, label: 'LANDED', bonus: 0, parts: { accuracy: 0, time: 0, angle: 0, centre: 0 } };
    const pt = land.parts || { accuracy: 0, time: 0, angle: 0, centre: 0 };
    const breakdown = `accuracy ${pt.accuracy}/50 · time ${pt.time}/20 · angle ${pt.angle}/20 · centreline ${pt.centre}/10`;
    drawEndBanner(`${land.label} +${land.bonus}`, breakdown,
      `Landing score ${land.total}/100  ·  Total score ${g.score}`, '#ffd24a');
    drawCelebration(ctx, g.timeMs);
  } else if (g.state === 'crashed') {
    drawEndBanner(g.crashMsg, `Score ${g.score}  ·  Hull damage ${g.plane.damage}/${CFG.damageMax}`, '', '#ff6b57');
  }
  ctx.restore();
}

function handleKeys() {
  const click = consumeClick();
  if (g.state === 'title') {
    if (pressed('Enter') || click) { g.state = 'map'; initAudio(); }
    return;
  }
  if (g.state === 'map') {
    for (let i = 0; i < 6; i++) {
      if (pressed('Digit' + (i + 1)) || pressed('Numpad' + (i + 1))) g.missionIdx = i;
    }
    if (click) {
      // Mission pins live in the chart panel.
      for (let i = 0; i < 6; i++) {
        const mx = 150 + i * 120, my = 220 + (i % 2) * 260;
        if (Math.hypot(click.x - mx, click.y - my) < 34) g.missionIdx = i;
      }
      if (click.x > 860 && click.y > 150 && click.y < 630) startMission(g.missionIdx);
    }
    if (pressed('Enter')) startMission(g.missionIdx);
    if (pressed('ArrowLeft')) g.planeIdx = (g.planeIdx + 2) % 3;
    if (pressed('ArrowRight')) g.planeIdx = (g.planeIdx + 1) % 3;
    return;
  }
  if (g.state === 'landed' || g.state === 'crashed') {
    if (pressed('Enter')) g.state = 'map';
    if (pressed('KeyR')) startMission(g.missionIdx);
  }
}
function pressed(code) {
  // One-shot edge detection via a tiny latch on window.
  const latch = window.__emberLatch || (window.__emberLatch = {});
  const down = !!window.__emberKeysDown && window.__emberKeysDown[code];
  if (down && !latch[code]) { latch[code] = true; return true; }
  if (!down) latch[code] = false;
  return false;
}

// Track raw key state for edge detection (input.js keeps its own map too).
window.__emberKeysDown = {};
window.addEventListener('keydown', (e) => { window.__emberKeysDown[e.code] = true; });
window.addEventListener('keyup', (e) => { window.__emberKeysDown[e.code] = false; });

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initInput(canvas);
const shot = shotFromURL();
if (shot) {
  stageShot(g, shot);
  // Staged shots still run the loop so particles animate and __shotReady fires.
} else {
  g.state = 'title';
  g.missionState = makeMissionState(MISSIONS[0]);
  g.target = { x: 2550, alt: 60 };
}
requestAnimationFrame(loop);
