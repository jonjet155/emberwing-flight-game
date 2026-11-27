// HUD: max 6 groups, big numbers, dark backing, lit amber/cyan instruments.
import { CFG, PALETTE } from './config.js';
import { knots, headingDeg } from './flight.js';
import { clamp } from './random.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudBg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127, 227, 224, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, color) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = color || PALETTE.hudCyan;
  ctx.fillText(text, x, y);
}

function bigNum(ctx, text, x, y, color, size) {
  ctx.font = `bold ${size || 44}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillStyle = color || PALETTE.hudAmber;
  ctx.fillText(text, x, y);
}

export function drawHUD(ctx, g) {
  const p = g.plane;
  const W = CFG.W, H = CFG.H;

  // Objective, top-left.
  const ms = g.missionState;
  const obj = ms ? `${ms.mission.name.toUpperCase()} — ${ms.mission.goal}` : 'FREE FLIGHT';
  const dist = ms ? Math.max(0, Math.round(ms.mission.targetX - p.x)) : 0;
  panel(ctx, 16, 14, 560, 64);
  label(ctx, 'OBJECTIVE', 30, 36);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(ms ? `${ms.mission.name}  ·  TARGET ${dist} m` : 'FREE FLIGHT', 30, 62);
  // Target arrow pointing at the next dock/ring.
  const tgt = g.target;
  if (tgt) {
    const dir = tgt.x > p.x ? 1 : -1;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.textAlign = 'left';
    ctx.fillText(dir > 0 ? 'TARGET →' : '← TARGET', 420, 62);
  }

  // Heading strip, top-centre.
  const hdg = headingDeg(p);
  panel(ctx, W / 2 - 170, 14, 340, 64);
  label(ctx, 'HEADING', W / 2 - 156, 36);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, W / 2, 64);
  ctx.textAlign = 'left';
  // Compass ticks.
  ctx.fillStyle = PALETTE.hudCyan;
  for (let i = -3; i <= 3; i++) {
    const tx = W / 2 + i * 42;
    ctx.fillRect(tx, 46, 2, i === 0 ? 14 : 8);
  }

  // Mission timer + score, top-right.
  panel(ctx, W - 300, 14, 284, 64);
  label(ctx, 'SCORE', W - 286, 36);
  bigNum(ctx, String(g.score), W - 286, 66, PALETTE.hudAmber, 30);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.textAlign = 'right';
  const tLeft = ms ? Math.max(0, Math.ceil(ms.mission.timeLimit - ms.elapsed)) : 0;
  ctx.fillText(ms ? `TIME ${Math.floor(tLeft / 60)}:${String(tLeft % 60).padStart(2, '0')}` : '', W - 30, 62);
  ctx.textAlign = 'left';

  // Speed, bottom-left, big.
  panel(ctx, 16, H - 96, 210, 80);
  label(ctx, 'SPEED', 30, H - 72);
  bigNum(ctx, `${knots(p)}`, 30, H - 30);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.fillText('kt', 150, H - 30);

  // Fuel bar + throttle %, bottom-centre.
  panel(ctx, W / 2 - 210, H - 96, 420, 80);
  label(ctx, 'FUEL', W / 2 - 196, H - 72);
  const fw = 300 * clamp(p.fuel / CFG.fuelMax, 0, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(W / 2 - 196, H - 58, 300, 20);
  ctx.fillStyle = p.fuel < 25 ? PALETTE.hudBad : PALETTE.hudAmber;
  ctx.fillRect(W / 2 - 196, H - 58, fw, 20);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`${Math.round(p.fuel)}%`, W / 2 + 116, H - 40);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.fillText(`THR ${Math.round(p.throttle * 100)}%`, W / 2 - 196, H - 22);
  if (p.alt > CFG.liftCeiling) {
    ctx.fillStyle = PALETTE.hudBad;
    ctx.fillText('HIGH — BURNING FUEL FAST', W / 2 + 30, H - 22);
  }

  // Altitude, bottom-right, big.
  panel(ctx, W - 226, H - 96, 210, 80);
  label(ctx, 'ALTITUDE', W - 212, H - 72);
  bigNum(ctx, `${Math.round(p.alt)}`, W - 212, H - 30);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.hudCyan;
  ctx.fillText('m', W - 96, H - 30);

  // Damage hearts, above fuel.
  for (let i = 0; i < CFG.damageMax; i++) {
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillStyle = i < CFG.damageMax - p.damage ? '#ff5d73' : 'rgba(255,255,255,0.25)';
    ctx.fillText('♥', W / 2 - 40 + i * 34, H - 112);
  }

  // Chain badge.
  if (g.chain && g.chain.count > 1) {
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.ringGold;
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,20,30,0.8)';
    const cx = W / 2, cy = 150;
    ctx.strokeText(`CHAIN x${Math.min(4, g.chain.count)}`, cx, cy);
    ctx.fillText(`CHAIN x${Math.min(4, g.chain.count)}`, cx, cy);
    ctx.textAlign = 'left';
  }
}

// Bank indicator near the plane: small wings-level gauge.
export function drawBank(ctx, px, py, bank) {
  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = PALETTE.hudBg;
  ctx.beginPath(); ctx.roundRect(-52, -86, 104, 26, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.hudCyan; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-40, -73); ctx.lineTo(40, -73); ctx.stroke();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.beginPath(); ctx.arc(clamp(bank, -1, 1) * 36, -73, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
