// Particles: spray on touchdown, sun glitter, rain in storms, embers, score popups.
import { clamp } from './random.js';

export function makeParticles() {
  return { list: [], popups: [] };
}

export function spawnSpray(ps, sx, sy, n, spread) {
  for (let i = 0; i < n; i++) {
    ps.list.push({
      kind: 'spray', x: sx + (Math.random() - 0.5) * spread, y: sy,
      vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 260 - 40,
      life: 0.7 + Math.random() * 0.5, t: 0, size: 2 + Math.random() * 4,
    });
  }
}

export function spawnGlitter(ps, sx, sy, n) {
  for (let i = 0; i < n; i++) {
    ps.list.push({
      kind: 'glitter', x: sx + (Math.random() - 0.5) * 500, y: sy + (Math.random() - 0.5) * 26,
      vx: 0, vy: 0, life: 1.2 + Math.random(), t: 0, size: 1.5 + Math.random() * 2.5,
    });
  }
}

export function spawnEmbers(ps, sx, sy, n) {
  for (let i = 0; i < n; i++) {
    ps.list.push({
      kind: 'ember', x: sx + (Math.random() - 0.5) * 900, y: sy + Math.random() * 260,
      vx: (Math.random() - 0.5) * 12, vy: -8 - Math.random() * 18,
      life: 2 + Math.random() * 2, t: 0, size: 1 + Math.random() * 2,
    });
  }
}

export function spawnRain(ps, sx, sy, n) {
  for (let i = 0; i < n; i++) {
    ps.list.push({
      kind: 'rain', x: sx + (Math.random() - 0.5) * 1280, y: sy - Math.random() * 120,
      vx: -60, vy: 520 + Math.random() * 160, life: 0.9, t: 0, size: 1.5,
    });
  }
}

export function addPopup(ps, x, y, text, color) {
  ps.popups.push({ x, y, text, color: color || '#ffd24a', t: 0, life: 1.6 });
}

export function updateParticles(ps, dt) {
  for (const p of ps.list) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spray') p.vy += 420 * dt;
    if (p.kind === 'ember') p.x += Math.sin(p.t * 3 + p.size * 9) * 14 * dt;
  }
  ps.list = ps.list.filter((p) => p.t < p.life);
  for (const p of ps.popups) { p.t += dt; p.y -= 34 * dt; }
  ps.popups = ps.popups.filter((p) => p.t < p.life);
}

export function drawParticles(ctx, ps) {
  for (const p of ps.list) {
    const a = clamp(1 - p.t / p.life, 0, 1);
    if (p.kind === 'spray') {
      ctx.fillStyle = `rgba(230, 245, 250, ${0.85 * a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'glitter') {
      ctx.fillStyle = `rgba(255, 215, 106, ${0.9 * a})`;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    } else if (p.kind === 'ember') {
      ctx.fillStyle = `rgba(255, 150, 80, ${0.8 * a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'rain') {
      ctx.strokeStyle = `rgba(180, 210, 230, ${0.6 * a})`;
      ctx.lineWidth = p.size;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 8, p.y + 26); ctx.stroke();
    }
  }
  for (const p of ps.popups) {
    const a = clamp(1 - p.t / p.life, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20, 20, 30, 0.8)';
    ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
    ctx.globalAlpha = 1;
  }
}
