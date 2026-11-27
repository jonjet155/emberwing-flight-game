// Scene drawing: dawn sky, sun, far islands, lagoon, islands with docks,
// water runway, rings, and the seaplane drawn built from shapes.
import { CFG, PALETTE } from './config.js';
import { clamp, lerp } from './random.js';
import { onRunway } from './terrain.js';
import { drawParticles } from './particles.js';

// World metres -> screen x. The plane sits at CFG.planeScreenX.
export function worldToScreen(x, camX) { return CFG.planeScreenX + (x - camX); }
// Altitude metres -> screen y (0 m = water line).
export function altToScreen(alt) { return CFG.groundY - alt * 0.55; }

export function drawScene(ctx, g, timeMs) {
  const p = g.plane;
  const camX = p.x;
  const W = CFG.W, H = CFG.H;
  const inStorm = !!g.stormCell;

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

  // Rising sun disc low on the horizon, with glow.
  const sunX = 930, sunY = CFG.horizonY - 58;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 190, 100, 0.85)');
  glow.addColorStop(1, 'rgba(255, 158, 87, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 158, 87, 0.55)';
  ctx.beginPath(); ctx.arc(sunX, sunY, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath(); ctx.arc(sunX, sunY, 44, 0, Math.PI * 2); ctx.fill();

  // Distant volcanic island silhouettes (parallax 0.25).
  ctx.fillStyle = PALETTE.farIsle;
  for (let i = 0; i < 5; i++) {
    const bx = ((i * 430 - camX * 0.25) % 1500 + 1500) % 1500 - 120;
    ctx.beginPath();
    ctx.moveTo(bx, CFG.horizonY);
    ctx.lineTo(bx + 90, CFG.horizonY - 120);
    ctx.lineTo(bx + 150, CFG.horizonY - 150);
    ctx.lineTo(bx + 210, CFG.horizonY - 120);
    ctx.lineTo(bx + 300, CFG.horizonY);
    ctx.closePath(); ctx.fill();
  }

  // --- Lagoon water ---
  const wat = ctx.createLinearGradient(0, CFG.horizonY, 0, H);
  wat.addColorStop(0, PALETTE.waterShallow);
  wat.addColorStop(1, PALETTE.waterDeep);
  ctx.fillStyle = wat;
  ctx.fillRect(0, CFG.horizonY, W, H - CFG.horizonY);
  // Sun glitter path on the water.
  const glit = ctx.createLinearGradient(sunX - 160, 0, sunX + 160, 0);
  glit.addColorStop(0, 'rgba(255, 215, 106, 0)');
  glit.addColorStop(0.5, 'rgba(255, 215, 106, 0.5)');
  glit.addColorStop(1, 'rgba(255, 215, 106, 0)');
  ctx.fillStyle = glit;
  ctx.beginPath();
  ctx.moveTo(sunX - 130, CFG.horizonY + 4);
  ctx.lineTo(sunX + 130, CFG.horizonY + 4);
  ctx.lineTo(sunX + 320, H);
  ctx.lineTo(sunX - 320, H);
  ctx.closePath(); ctx.fill();
  // Water ripple lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const ry = CFG.horizonY + 24 + i * 42;
    const off = ((timeMs * 0.02 + i * 173) % 260) - 130;
    ctx.beginPath(); ctx.moveTo(60 + off, ry); ctx.lineTo(300 + off, ry); ctx.stroke();
  }

  // --- Near islands with docks and palms (parallax 1.0) ---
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
      // Fuel sign.
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fdf6e3';
      ctx.fillText('FUEL', dx, CFG.horizonY + 58);
      ctx.textAlign = 'left';
    }
    // Island name.
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(253, 246, 227, 0.9)';
    ctx.fillText(isl.name, sx, CFG.horizonY - h * 0.62 - 8);
    ctx.textAlign = 'left';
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

  // --- Dawn rings (gold) and photo rings (cyan) ---
  for (const ring of g.rings) {
    if (ring.taken) continue;
    const sx = worldToScreen(ring.x, camX);
    if (sx < -120 || sx > W + 120) continue;
    const sy = altToScreen(ring.alt);
    const gold = ring.kind === 'dawn';
    ctx.save();
    ctx.translate(sx, sy);
    ctx.strokeStyle = gold ? PALETTE.ringGold : '#7fe3e0';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(0, 0, CFG.ringRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = gold ? PALETTE.ringGlow : 'rgba(127,227,224,0.3)';
    ctx.lineWidth = 16;
    ctx.beginPath(); ctx.arc(0, 0, CFG.ringRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = gold ? PALETTE.ringGold : '#7fe3e0';
    ctx.fillText(gold ? '+100' : 'CAM', 0, 6);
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

  // Twin floats with spray rails.
  ctx.fillStyle = '#b8452e';
  for (const fy of [52, 78]) {
    ctx.beginPath();
    ctx.roundRect(-58, fy - 8, 116, 16, 8);
    ctx.fill();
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
  // Nose + "EMBERWING" cheatline.
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.fillRect(-92, -12, 150, 5);
  ctx.fillStyle = '#fdf6e3';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('EMBERWING', -52, -2);

  // Cockpit windows.
  ctx.fillStyle = '#17394d';
  ctx.beginPath(); ctx.ellipse(28, -24, 20, 10, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(58, -20, 14, 8, -0.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(180, 230, 240, 0.5)';
  ctx.beginPath(); ctx.ellipse(26, -26, 12, 4, -0.15, 0, Math.PI * 2); ctx.fill();

  // High wing.
  ctx.fillStyle = PALETTE.planeWing;
  ctx.beginPath();
  ctx.moveTo(-58, -34);
  ctx.lineTo(58, -34);
  ctx.lineTo(44, -52);
  ctx.lineTo(-44, -52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.fillRect(-58, -38, 116, 4);

  // Tail.
  ctx.fillStyle = PALETTE.planeBelly;
  ctx.beginPath();
  ctx.moveTo(-95, -8);
  ctx.lineTo(-128, -52);
  ctx.lineTo(-112, -52);
  ctx.lineTo(-84, -20);
  ctx.closePath(); ctx.fill();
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
