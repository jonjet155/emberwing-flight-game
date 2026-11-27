// Scene drawing: dawn sky, sun, far islands, lagoon, islands with docks,
// water runway, rings, and the seaplane drawn built from shapes.
import { CFG, PALETTE } from './config.js';
import { clamp, lerp } from './random.js';
import { onRunway } from './terrain.js';
import { drawParticles } from './particles.js';

// One coherent smoke column: puffs stacked so each touches the next,
// shrinking as they rise, warm and dark at the base where the sun hits
// them, pale at the top — a plume, not loose bubbles (v7.2 defect).
function drawSmokePlume(ctx, cx, baseY, timeMs) {
  const sway = Math.sin(timeMs * 0.0006) * 5;
  const shades = [
    'rgba(150, 118, 96, 0.85)',
    'rgba(170, 158, 148, 0.75)',
    'rgba(190, 182, 176, 0.65)',
    'rgba(208, 202, 198, 0.55)',
    'rgba(222, 216, 212, 0.45)',
  ];
  for (let s = 0; s < 5; s++) {
    const r = 15 - s * 1.8;
    ctx.fillStyle = shades[s];
    ctx.beginPath();
    ctx.arc(cx + sway + s * 4, baseY - 12 - s * 13, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// World metres -> screen x. The plane sits at CFG.planeScreenX.
export function worldToScreen(x, camX) { return CFG.planeScreenX + (x - camX); }
// Altitude metres -> screen y (0 m = water line).
export function altToScreen(alt) { return CFG.groundY - alt * 0.55; }

export function drawScene(ctx, g, timeMs) {
  const p = g.plane;
  const camX = p.x;
  const W = CFG.W, H = CFG.H;
  const inStorm = !!g.stormCell;
  const sunX = 930, sunY = CFG.horizonY - 58;

  // --- Dawn sky ---
  const sky = ctx.createLinearGradient(0, 0, 0, CFG.horizonY);
  sky.addColorStop(0, inStorm ? '#2c3247' : PALETTE.skyTop);
  sky.addColorStop(0.55, inStorm ? '#5a4a52' : PALETTE.skyMid);
  sky.addColorStop(1, inStorm ? '#8a6a58' : PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, CFG.horizonY + 2);
  if (g.weather.flash > 0) {
    ctx.fillStyle = `rgba(255, 243, 176, ${g.weather.flash * 0.5})`;
    ctx.fillRect(0, 0, W, CFG.horizonY);
  }

  // Distant island silhouettes (parallax 0.25) — three DISTINCT shapes so
  // the archipelago reads as places, not identical triangles: a volcano
  // with a smoke plume, a lighthouse isle, and a twin-peak ridge.
  // SUN GATE zone: the fixed screen span where the dawn sun sits between
  // twin peaks (ridge drawn below, after this loop). A far silhouette that
  // would poke through the gate is skipped, so the gate reads clean — the
  // ridge itself fills the gap. Storms hide the sun, so no gate there.
  const gateX0 = sunX - 260, gateX1 = sunX + 260;
  ctx.fillStyle = PALETTE.farIsle;
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 430 - camX * 0.25) % 1500 + 1500) % 1500 - 120;
    const kind = i % 3;
    if (!inStorm) {
      const spanEnd = bx + (kind === 1 ? 330 : 300);
      const overlap = Math.min(spanEnd, gateX1) - Math.max(bx, gateX0);
      if (overlap > 40) continue;
    }
    if (kind === 0) {
      // Volcano cone with a crater notch and drifting smoke.
      ctx.beginPath();
      ctx.moveTo(bx, CFG.horizonY);
      ctx.lineTo(bx + 110, CFG.horizonY - 168);
      ctx.lineTo(bx + 140, CFG.horizonY - 150);
      ctx.lineTo(bx + 170, CFG.horizonY - 168);
      ctx.lineTo(bx + 280, CFG.horizonY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff8a4d';
      ctx.beginPath(); ctx.arc(bx + 140, CFG.horizonY - 152, 10, 0, Math.PI * 2); ctx.fill();
      drawSmokePlume(ctx, bx + 140, CFG.horizonY - 168, timeMs);
      ctx.fillStyle = PALETTE.farIsle;
    } else if (kind === 1) {
      // Lighthouse isle: low mound + tower + sweeping light beam.
      ctx.beginPath();
      ctx.moveTo(bx, CFG.horizonY);
      ctx.lineTo(bx + 60, CFG.horizonY - 70);
      ctx.lineTo(bx + 240, CFG.horizonY - 70);
      ctx.lineTo(bx + 300, CFG.horizonY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8e3d3';
      ctx.fillRect(bx + 132, CFG.horizonY - 150, 26, 82);
      ctx.fillStyle = '#c8452c';
      ctx.fillRect(bx + 132, CFG.horizonY - 150, 26, 12);
      ctx.fillRect(bx + 132, CFG.horizonY - 108, 26, 10);
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(bx + 145, CFG.horizonY - 156, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 220, 120, 0.22)';
      ctx.beginPath();
      ctx.moveTo(bx + 145, CFG.horizonY - 156);
      ctx.lineTo(bx + 330, CFG.horizonY - 190);
      ctx.lineTo(bx + 330, CFG.horizonY - 110);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = PALETTE.farIsle;
    } else {
      // Twin peaks.
      ctx.beginPath();
      ctx.moveTo(bx, CFG.horizonY);
      ctx.lineTo(bx + 70, CFG.horizonY - 130);
      ctx.lineTo(bx + 130, CFG.horizonY - 70);
      ctx.lineTo(bx + 190, CFG.horizonY - 150);
      ctx.lineTo(bx + 260, CFG.horizonY - 70);
      ctx.lineTo(bx + 300, CFG.horizonY);
      ctx.closePath(); ctx.fill();
    }
  }

  // SUN GATE — the dawn identity: the sun rises in the notch of a twin-peak
  // ridge, so the cover reads as sunrise-through-the-gate at a glance.
  // The disc is drawn just below, nested in the notch; the ridge's inner
  // slopes catch a sunlit rim. Storms hide the sun, so no gate there.
  if (!inStorm) {
    ctx.fillStyle = '#54405f';
    ctx.beginPath();
    ctx.moveTo(gateX0, CFG.horizonY);
    ctx.lineTo(sunX - 150, CFG.horizonY - 150);
    ctx.lineTo(sunX, CFG.horizonY - 55);
    ctx.lineTo(sunX + 150, CFG.horizonY - 150);
    ctx.lineTo(gateX1, CFG.horizonY);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 190, 100, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sunX - 150, CFG.horizonY - 150);
    ctx.lineTo(sunX, CFG.horizonY - 55);
    ctx.lineTo(sunX + 150, CFG.horizonY - 150);
    ctx.stroke();
  }

  // BIG low sun disc with rays — drawn AFTER the far islands so no peak
  // can hide it (v7.1 had no visible sun disc on the cover). Storms hide it.
  if (!inStorm) {
    const sunX2 = sunX, sunY2 = sunY;
    const glow = ctx.createRadialGradient(sunX2, sunY2, 10, sunX2, sunY2, 230);
    glow.addColorStop(0, 'rgba(255, 190, 100, 0.9)');
    glow.addColorStop(1, 'rgba(255, 158, 87, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX2 - 240, sunY2 - 240, 480, 480);
    // God rays fanning up out of the gate notch.
    ctx.fillStyle = 'rgba(255, 205, 110, 0.13)';
    for (let r = 0; r < 7; r++) {
      const a = -Math.PI / 2 + (r - 3) * 0.28;
      const len = 300 - Math.abs(r - 3) * 22;
      const px2 = Math.cos(a + Math.PI / 2) * 15, py2 = Math.sin(a + Math.PI / 2) * 15;
      ctx.beginPath();
      ctx.moveTo(sunX2, sunY2);
      ctx.lineTo(sunX2 + Math.cos(a) * len + px2, sunY2 + Math.sin(a) * len + py2);
      ctx.lineTo(sunX2 + Math.cos(a) * len - px2, sunY2 + Math.sin(a) * len - py2);
      ctx.closePath(); ctx.fill();
    }
    // Rays.
    ctx.strokeStyle = 'rgba(255, 200, 110, 0.6)';
    ctx.lineWidth = 6;
    for (let r = 0; r < 12; r++) {
      const a = (r / 12) * Math.PI * 2 + timeMs * 0.00003;
      ctx.beginPath();
      ctx.moveTo(sunX2 + Math.cos(a) * 78, sunY2 + Math.sin(a) * 78);
      ctx.lineTo(sunX2 + Math.cos(a) * 112, sunY2 + Math.sin(a) * 112);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 158, 87, 0.55)';
    ctx.beginPath(); ctx.arc(sunX2, sunY2, 76, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(sunX2, sunY2, 64, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(sunX2, sunY2, 48, 0, Math.PI * 2); ctx.fill();
  }

  // --- Lagoon water ---
  const wat = ctx.createLinearGradient(0, CFG.horizonY, 0, H);
  wat.addColorStop(0, PALETTE.waterShallow);
  wat.addColorStop(1, PALETTE.waterDeep);
  ctx.fillStyle = wat;
  ctx.fillRect(0, CFG.horizonY, W, H - CFG.horizonY);
  // Sun glitter path on the water — strong, so the dawn reads at a glance.
  const glit = ctx.createLinearGradient(sunX - 160, 0, sunX + 160, 0);
  glit.addColorStop(0, 'rgba(255, 215, 106, 0)');
  glit.addColorStop(0.5, inStorm ? 'rgba(255, 215, 106, 0.25)' : 'rgba(255, 215, 106, 0.8)');
  glit.addColorStop(1, 'rgba(255, 215, 106, 0)');
  ctx.fillStyle = glit;
  ctx.beginPath();
  ctx.moveTo(sunX - 130, CFG.horizonY + 4);
  ctx.lineTo(sunX + 130, CFG.horizonY + 4);
  ctx.lineTo(sunX + 320, H);
  ctx.lineTo(sunX - 320, H);
  ctx.closePath(); ctx.fill();
  // Glitter sparkles inside the path.
  if (!inStorm) {
    ctx.fillStyle = 'rgba(255, 240, 180, 0.9)';
    for (let i = 0; i < 26; i++) {
      const gx = sunX + ((i * 97 + Math.floor(timeMs / 90) * 13) % 420) - 210;
      const gy = CFG.horizonY + 30 + ((i * 53) % 260);
      const gw = 10 + (i % 3) * 8;
      ctx.fillRect(gx, gy, gw, 2.5);
    }
  }
  // Thin morning mist over the lagoon below the gate.
  if (!inStorm) {
    ctx.fillStyle = 'rgba(255, 240, 210, 0.10)';
    for (const [mx, my, mr] of [[sunX, CFG.horizonY + 30, 280], [sunX - 120, CFG.horizonY + 52, 220], [sunX + 140, CFG.horizonY + 68, 240]]) {
      ctx.beginPath(); ctx.ellipse(mx, my, mr, 11, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Water ripple lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const ry = CFG.horizonY + 24 + i * 42;
    const off = ((timeMs * 0.02 + i * 173) % 260) - 130;
    ctx.beginPath(); ctx.moveTo(60 + off, ry); ctx.lineTo(300 + off, ry); ctx.stroke();
  }

  // --- Near islands with docks and palms (parallax 1.0) ---
  // Labels are collected here and drawn AFTER the plane, on dark pills,
  // so no label can ever hide behind the fuselage (v7.1: "SLE 5").
  const islandLabels = [];
  for (const isl of g.terrain.islands) {
    const sx = worldToScreen(isl.x, camX);
    if (sx < -400 || sx > W + 400) continue;
    const w = isl.w * 0.55, h = isl.h;
    // Sand beach + green top.
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.ellipse(sx, CFG.horizonY + 26, w / 2 + 26, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.nearIsle;
    ctx.beginPath();
    ctx.ellipse(sx, CFG.horizonY + 6, w / 2, h * 0.62, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    if (isl.volcano) {
      ctx.fillStyle = PALETTE.farIsle;
      ctx.beginPath();
      ctx.moveTo(sx - 70, CFG.horizonY + 6);
      ctx.lineTo(sx, CFG.horizonY - 96);
      ctx.lineTo(sx + 70, CFG.horizonY + 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff8a4d';
      ctx.beginPath(); ctx.arc(sx, CFG.horizonY - 92, 12, 0, Math.PI * 2); ctx.fill();
      // Smoke plume rising off the crater — one coherent column.
      drawSmokePlume(ctx, sx, CFG.horizonY - 100, timeMs);
    }
    // Palms.
    for (let k = 0; k < isl.palms; k++) {
      const px = sx - w / 2 + 30 + k * (w / Math.max(1, isl.palms));
      const py = CFG.horizonY - 4 - (k % 2) * 14;
      ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(px, py + 26); ctx.lineTo(px + 6, py); ctx.stroke();
      ctx.fillStyle = PALETTE.palm;
      for (let f = 0; f < 5; f++) {
        const a = -Math.PI / 2 + (f - 2) * 0.55;
        ctx.beginPath();
        ctx.ellipse(px + 6 + Math.cos(a) * 16, py + Math.sin(a) * 10, 18, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Lit dock with lantern posts.
    if (isl.dock) {
      const dx = worldToScreen(isl.dockX, camX);
      ctx.fillStyle = PALETTE.dockWood;
      ctx.fillRect(dx - 70, CFG.horizonY + 18, 140, 12);
      ctx.fillRect(dx - 70, CFG.horizonY + 18, 10, 44);
      ctx.fillRect(dx + 60, CFG.horizonY + 18, 10, 44);
      for (const lx of [dx - 58, dx + 58]) {
        ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(lx, CFG.horizonY + 18); ctx.lineTo(lx, CFG.horizonY - 26); ctx.stroke();
        ctx.fillStyle = PALETTE.dockLamp;
        ctx.beginPath(); ctx.arc(lx, CFG.horizonY - 30, 8, 0, Math.PI * 2); ctx.fill();
        const lg = ctx.createRadialGradient(lx, CFG.horizonY - 30, 2, lx, CFG.horizonY - 30, 34);
        lg.addColorStop(0, 'rgba(255, 179, 71, 0.6)');
        lg.addColorStop(1, 'rgba(255, 179, 71, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(lx, CFG.horizonY - 30, 34, 0, Math.PI * 2); ctx.fill();
      }
      // Fuel sign — clamped inside the frame with padding from the edge
      // (v7.2: it crowded the right edge of the cover) and on a dark pill
      // so it reads over the bright sand.
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const fuelW = ctx.measureText('FUEL').width;
      const fx = Math.min(Math.max(dx, 40 + fuelW / 2), W - 56 - fuelW / 2);
      ctx.fillStyle = 'rgba(12, 24, 34, 0.75)';
      ctx.beginPath();
      ctx.roundRect(fx - fuelW / 2 - 8, CFG.horizonY + 38, fuelW + 16, 26, 7);
      ctx.fill();
      ctx.fillStyle = '#fdf6e3';
      ctx.fillText('FUEL', fx, CFG.horizonY + 58);
      ctx.textAlign = 'left';
    }
    // Island name — deferred: drawn after the plane on a dark pill.
    islandLabels.push({ text: isl.name, x: sx, y: CFG.horizonY - h * 0.62 - 8 });
  }

  // --- Water runway markers ---
  const r0 = worldToScreen(g.terrain.runway.x0, camX);
  const r1 = worldToScreen(g.terrain.runway.x1, camX);
  if (r1 > -50 && r0 < W + 50) {
    ctx.strokeStyle = 'rgba(255, 210, 74, 0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 18]);
    ctx.beginPath(); ctx.moveTo(Math.max(0, r0), CFG.horizonY + 90); ctx.lineTo(Math.min(W, r1), CFG.horizonY + 90); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ringGold;
    ctx.fillText('▼ DAWN RUNWAY ▼', (r0 + r1) / 2, CFG.horizonY + 66);
    ctx.textAlign = 'left';
    // Buoys.
    for (let bx = r0; bx <= r1; bx += 120) {
      ctx.fillStyle = '#ff7a45';
      ctx.beginPath(); ctx.arc(bx, CFG.horizonY + 90, 7, 0, Math.PI * 2); ctx.fill();
    }
  }

  // --- Dawn rings (gold) and photo rings (cyan) — vivid: dark outline,
  // then glow, then a thick solid core, so gold reads against bright sky
  // (v7.1's pale ring washed out in the storm shot).
  for (const ring of g.rings) {
    if (ring.taken) continue;
    const sx = worldToScreen(ring.x, camX);
    if (sx < -120 || sx > W + 120) continue;
    const sy = altToScreen(ring.alt);
    const gold = ring.kind === 'dawn';
    const core = gold ? '#ffbf1f' : '#7fe3e0';
    ctx.save();
    ctx.translate(sx, sy);
    // Dark disc behind the ring so it separates from the sky — darker for
    // photo rings, which must read through storm murk (v7.2: no CAM ring).
    ctx.fillStyle = gold ? 'rgba(16, 24, 34, 0.35)' : 'rgba(16, 24, 34, 0.5)';
    ctx.beginPath(); ctx.arc(0, 0, CFG.ringRadius + 16, 0, Math.PI * 2); ctx.fill();
    // Outer halo on photo rings so the cyan reads at a glance.
    if (!gold) {
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(127, 227, 224, 0.35)';
      ctx.beginPath(); ctx.arc(0, 0, CFG.ringRadius + 24, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.lineWidth = 15;
    ctx.strokeStyle = 'rgba(20, 20, 30, 0.65)';
    ctx.beginPath(); ctx.arc(0, 0, CFG.ringRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = gold ? 18 : 26;
    ctx.strokeStyle = gold ? 'rgba(255, 180, 40, 0.55)' : 'rgba(127, 227, 224, 0.5)';
    ctx.beginPath(); ctx.arc(0, 0, CFG.ringRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 10;
    ctx.strokeStyle = core;
    ctx.beginPath(); ctx.arc(0, 0, CFG.ringRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20, 20, 30, 0.85)';
    ctx.strokeText(gold ? '+100' : 'CAM', 0, 7);
    ctx.fillStyle = core;
    ctx.fillText(gold ? '+100' : 'CAM', 0, 7);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // --- Stranded sailor on the reef (Rescue mission) ---
  const sail = g.terrain.sailor;
  const sailX = worldToScreen(sail.x, camX);
  if (sailX > -60 && sailX < W + 60) {
    ctx.fillStyle = '#e8c98f';
    ctx.beginPath(); ctx.ellipse(sailX, CFG.horizonY + 20, 46, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8452c';
    ctx.beginPath(); ctx.arc(sailX, CFG.horizonY - 2, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath(); ctx.arc(sailX, CFG.horizonY - 22, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#12303f';
    ctx.textAlign = 'center';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('!', sailX, CFG.horizonY - 15);
    ctx.fillStyle = '#fdf6e3';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('SAILOR', sailX, CFG.horizonY - 42);
    ctx.textAlign = 'left';
  }

  // --- Storm clouds, rain handled by particles; lightning bolt ---
  if (g.weather.flash > 0) {
    const bx = worldToScreen(g.weather.boltX, camX);
    ctx.strokeStyle = PALETTE.lightning;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(bx, 60);
    ctx.lineTo(bx - 26, 180); ctx.lineTo(bx + 8, 260);
    ctx.lineTo(bx - 18, 360); ctx.lineTo(bx + 4, CFG.horizonY);
    ctx.stroke();
  }
  if (inStorm) {
    ctx.fillStyle = 'rgba(58, 63, 85, 0.85)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 340 - camX * 0.4) % 1400 + 1400) % 1400 - 100;
      ctx.beginPath(); ctx.ellipse(cx, 90 + (i % 2) * 50, 190, 52, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Dense slanted rain, drawn directly every frame — clearly visible
    // against the sky (v7.1 showed no rain at all in the storm shot).
    ctx.strokeStyle = 'rgba(215, 232, 245, 0.85)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 130; i++) {
      const rx = ((i * 97 + timeMs * 0.55) % 1400) - 60;
      const ry = ((i * 173 + timeMs * 1.15) % 520);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 12, ry + 38);
      ctx.stroke();
    }
  }

  // --- Speed lines at boost ---
  if (p.boosting > 0) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const ly = 120 + i * 78;
      const lx = ((timeMs * 1.4 + i * 211) % 1300) - 40;
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 90, ly); ctx.stroke();
    }
  }

  // --- The seaplane, drawn built ---
  drawPlane(ctx, g, timeMs);

  // Island labels, on top of everything scene-side, on dark pills.
  // A label that would sit under the plane is lifted clear of it, so the
  // name always reads in full (v7.2: "ISLE 8" crowded by the tail).
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const planeBox = { x0: CFG.planeScreenX - 160, x1: CFG.planeScreenX + 150,
    y0: altToScreen(p.alt) - 60, y1: altToScreen(p.alt) + 100 };
  for (const lb of islandLabels) {
    const tw = ctx.measureText(lb.text).width;
    let lx = lb.x, ly = lb.y;
    let pill = { x0: lx - tw / 2 - 8, x1: lx + tw / 2 + 8, y0: ly - 20, y1: ly + 5 };
    if (pill.x1 > planeBox.x0 && pill.x0 < planeBox.x1 && pill.y1 > planeBox.y0 && pill.y0 < planeBox.y1) {
      ly -= (pill.y1 - planeBox.y0) + 8;
      pill = { x0: lx - tw / 2 - 8, x1: lx + tw / 2 + 8, y0: ly - 20, y1: ly + 5 };
    }
    ctx.fillStyle = 'rgba(12, 24, 34, 0.88)';
    ctx.beginPath();
    ctx.roundRect(pill.x0, pill.y0, pill.x1 - pill.x0, pill.y1 - pill.y0, 7);
    ctx.fill();
    ctx.fillStyle = '#fdf6e3';
    ctx.fillText(lb.text, lx, ly);
  }
  ctx.textAlign = 'left';

  // --- Particles (spray, glitter, rain, embers, popups) ---
  drawParticles(ctx, g.particles);
}

export function drawPlane(ctx, g, timeMs) {
  const p = g.plane;
  const px = CFG.planeScreenX;
  const py = altToScreen(p.alt);
  const H = CFG.planeDrawH;
  const scale = H / 190;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(p.bank * 0.22);
  ctx.scale(scale, scale);
  if (p.crashed) ctx.rotate(0.5);

  // Twin floats with spray rails and a gold stripe.
  ctx.fillStyle = '#b8452e';
  for (const fy of [52, 78]) {
    ctx.beginPath();
    ctx.roundRect(-58, fy - 8, 116, 16, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd24a';
    ctx.fillRect(-58, fy - 8, 116, 3);
    ctx.fillStyle = '#8a5a34';
    ctx.fillRect(-58, fy + 8, 116, 4);
    ctx.fillStyle = '#b8452e';
  }
  // Struts.
  ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-30, 44); ctx.lineTo(-30, 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(28, 44); ctx.lineTo(28, 12); ctx.stroke();

  // Fuselage: cream body, red belly.
  ctx.fillStyle = PALETTE.planeBody;
  ctx.beginPath();
  ctx.moveTo(-95, -6);
  ctx.quadraticCurveTo(-70, -34, 10, -30);
  ctx.quadraticCurveTo(72, -26, 92, -8);
  ctx.quadraticCurveTo(70, 12, 0, 14);
  ctx.quadraticCurveTo(-70, 14, -95, -6);
  ctx.fill();
  ctx.fillStyle = PALETTE.planeBelly;
  ctx.beginPath();
  ctx.moveTo(-88, 4);
  ctx.quadraticCurveTo(0, 16, 88, -4);
  ctx.quadraticCurveTo(60, 14, 0, 14);
  ctx.quadraticCurveTo(-66, 14, -88, 4);
  ctx.fill();
  // Nose + "EMBERWING" cheatline: teal band, gold band, gold nose cap.
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.fillRect(-92, -12, 150, 5);
  ctx.fillStyle = '#ffd24a';
  ctx.fillRect(-92, -7, 150, 4);
  ctx.fillRect(66, -16, 26, 10);
  ctx.fillStyle = '#fdf6e3';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('EMBERWING', -52, -2);

  // Cockpit windows.
  ctx.fillStyle = '#17394d';
  ctx.beginPath(); ctx.ellipse(28, -24, 20, 10, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(58, -20, 14, 8, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(180, 230, 240, 0.5)';
  ctx.beginPath(); ctx.ellipse(26, -26, 12, 4, -0.15, 0, Math.PI * 2); ctx.fill();

  // High wing with a bold gold band and teal edge.
  ctx.fillStyle = PALETTE.planeWing;
  ctx.beginPath();
  ctx.moveTo(-58, -34);
  ctx.lineTo(58, -34);
  ctx.lineTo(44, -52);
  ctx.lineTo(-44, -52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.fillRect(-58, -42, 116, 7);
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.fillRect(-58, -35, 116, 2);

  // Tail with a gold sunburst emblem — the livery's signature mark.
  ctx.fillStyle = PALETTE.planeBelly;
  ctx.beginPath();
  ctx.moveTo(-95, -8);
  ctx.lineTo(-128, -52);
  ctx.lineTo(-112, -52);
  ctx.lineTo(-84, -20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath(); ctx.arc(-106, -36, 10, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.5;
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(-106 + Math.cos(a) * 12, -36 + Math.sin(a) * 12);
    ctx.lineTo(-106 + Math.cos(a) * 17, -36 + Math.sin(a) * 17);
    ctx.stroke();
  }
  ctx.fillStyle = '#c8452c';
  ctx.beginPath(); ctx.arc(-106, -36, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.planeWing;
  ctx.beginPath();
  ctx.moveTo(-96, -2);
  ctx.lineTo(-132, -18);
  ctx.lineTo(-126, -6);
  ctx.lineTo(-92, 6);
  ctx.closePath(); ctx.fill();

  // Spinning propeller.
  const propA = (timeMs * 0.045) % (Math.PI * 2);
  ctx.save();
  ctx.translate(96, -8);
  ctx.rotate(propA);
  ctx.fillStyle = 'rgba(40, 30, 25, 0.75)';
  ctx.beginPath(); ctx.ellipse(0, -26, 5, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 26, 5, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath(); ctx.arc(96, -8, 8, 0, Math.PI * 2); ctx.fill();

  // Nav lights: red left, green right, blinking white tail.
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(-58, -44, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#35e08a';
  ctx.beginPath(); ctx.arc(58, -44, 4, 0, Math.PI * 2); ctx.fill();
  if (Math.floor(timeMs / 500) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-128, -52, 4, 0, Math.PI * 2); ctx.fill();
  }

  // Damage smoke.
  if (p.damage > 0) {
    ctx.fillStyle = 'rgba(90, 90, 90, 0.5)';
    for (let i = 0; i < p.damage * 3; i++) {
      const sx = -40 - i * 14 - ((timeMs * 0.05 + i * 40) % 60);
      ctx.beginPath(); ctx.arc(sx, -44 - i * 6, 7 + i, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
