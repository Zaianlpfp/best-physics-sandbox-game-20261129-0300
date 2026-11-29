// TUMBLEWORKS — rendering. One job: draw the world on the canvas so it
// reads at a glance: textured materials, weight in the shadows, dust and
// sparks where force lands, and a scene that looks built, not dumped.

import { WORLD, MATERIALS, COLORS } from './config.js';

function drawSky(ctx, world, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  grad.addColorStop(0, COLORS.skyTop);
  grad.addColorStop(0.62, COLORS.skyBottom);
  grad.addColorStop(0.63, '#e8f6e0');
  grad.addColorStop(1, '#cfe8c0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);

  // Sun with a soft glow.
  const sg = ctx.createRadialGradient(1120, 84, 8, 1120, 84, 90);
  sg.addColorStop(0, 'rgba(255, 217, 77, 0.95)');
  sg.addColorStop(0.35, 'rgba(255, 217, 77, 0.45)');
  sg.addColorStop(1, 'rgba(255, 217, 77, 0)');
  ctx.fillStyle = sg;
  ctx.fillRect(1010, -10, 220, 200);
  ctx.fillStyle = COLORS.sun;
  ctx.beginPath();
  ctx.arc(1120, 84, 34, 0, Math.PI * 2);
  ctx.fill();

  // Clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  for (const c of world.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 34 * c.s, c.y + 6 * c.s, 30 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 36 * c.s, c.y + 7 * c.s, 32 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Birds.
  ctx.strokeStyle = 'rgba(40, 50, 60, 0.75)';
  ctx.lineWidth = 2;
  for (const b of world.birds) {
    const flap = Math.sin(t * 6 + b.ph) * 4;
    ctx.beginPath();
    ctx.moveTo(b.x - 9, b.y);
    ctx.quadraticCurveTo(b.x - 3, b.y - 5 - flap, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 3, b.y - 5 - flap, b.x + 9, b.y);
    ctx.stroke();
  }

  // Layered hills.
  ctx.fillStyle = COLORS.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 560);
  for (let x = 0; x <= WORLD.width; x += 40) ctx.lineTo(x, 545 + Math.sin(x * 0.006 + 2) * 26);
  ctx.lineTo(WORLD.width, WORLD.height);
  ctx.lineTo(0, WORLD.height);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 590);
  for (let x = 0; x <= WORLD.width; x += 40) ctx.lineTo(x, 582 + Math.sin(x * 0.009 + 5) * 18);
  ctx.lineTo(WORLD.width, WORLD.height);
  ctx.lineTo(0, WORLD.height);
  ctx.closePath();
  ctx.fill();
}

function drawTerrain(ctx, world) {
  const e = world.engine;
  // Dirt body.
  ctx.fillStyle = COLORS.dirt;
  ctx.beginPath();
  ctx.moveTo(0, WORLD.height);
  for (const g of e.ground) {
    ctx.lineTo(g.x1, g.y1);
    ctx.lineTo(g.x2, g.y2);
  }
  ctx.lineTo(WORLD.width, WORLD.height);
  ctx.closePath();
  ctx.fill();
  // Dirt speckles.
  ctx.fillStyle = COLORS.dirtDark;
  for (let i = 0; i < 130; i++) {
    const x = (i * 97) % WORLD.width;
    const y = 628 + ((i * 53) % 80);
    if (x > 505 && x < 775 && y < 700) continue; // keep the chasm clean
    ctx.fillRect(x, y, 3, 2);
  }
  // Grass caps on the two flat banks.
  for (const [x1, x2] of [[0, 500], [780, 1280]]) {
    ctx.fillStyle = COLORS.grass;
    ctx.fillRect(x1, 614, x2 - x1, 10);
    ctx.fillStyle = COLORS.grassLight;
    ctx.fillRect(x1, 614, x2 - x1, 4);
  }
  // Chasm: dark pit + warning stripes on the lips.
  ctx.fillStyle = COLORS.gap;
  ctx.beginPath();
  ctx.moveTo(500, 620);
  ctx.lineTo(520, 700);
  ctx.lineTo(760, 700);
  ctx.lineTo(780, 620);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.rect(492, 610, 16, 10);
  ctx.rect(772, 610, 16, 10);
  ctx.clip();
  ctx.fillStyle = '#ffd94d';
  for (let i = -2; i < 6; i++) {
    ctx.fillRect(492 + i * 8, 610, 4, 10);
    ctx.fillRect(772 + i * 8, 610, 4, 10);
  }
  ctx.restore();
}

function drawStick(ctx, s) {
  const mat = MATERIALS[s.mat] ?? MATERIALS.wood;
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const nx = -dy / len;
  const ny = dx / len;
  const w = s.w / 2;
  ctx.save();
  // Body.
  ctx.fillStyle = mat.color;
  ctx.beginPath();
  ctx.moveTo(s.a.x + nx * w, s.a.y + ny * w);
  ctx.lineTo(s.b.x + nx * w, s.b.y + ny * w);
  ctx.lineTo(s.b.x - nx * w, s.b.y - ny * w);
  ctx.lineTo(s.a.x - nx * w, s.a.y - ny * w);
  ctx.closePath();
  ctx.fill();
  // Edge + grain, so wood reads as wood and steel as steel.
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = mat.grain;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(s.a.x + nx * w * 0.3, s.a.y + ny * w * 0.3);
  ctx.lineTo(s.b.x + nx * w * 0.3, s.b.y + ny * w * 0.3);
  ctx.stroke();
  ctx.strokeStyle = mat.light;
  ctx.beginPath();
  ctx.moveTo(s.a.x - nx * w * 0.55, s.a.y - ny * w * 0.55);
  ctx.lineTo(s.b.x - nx * w * 0.55, s.b.y - ny * w * 0.55);
  ctx.stroke();
  // Joint bolts.
  ctx.fillStyle = mat.dark;
  for (const p of [s.a, s.b]) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCircle(ctx, c) {
  const mat = MATERIALS[c.mat] ?? MATERIALS.steel;
  const p = c.p;
  if (c.mat === 'rubber') {
    // Wheel: tyre, hub, spokes — it has to look like it rolls.
    ctx.fillStyle = mat.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = mat.light;
    ctx.beginPath();
    ctx.arc(p.x, p.y, c.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, c.r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c8ccd0';
    ctx.lineWidth = 2.5;
    const rot = Math.atan2(p.y - p.py, p.x - p.px) * 2;
    for (let i = 0; i < 3; i++) {
      const a = rot + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * c.r * 0.85, p.y + Math.sin(a) * c.r * 0.85);
      ctx.stroke();
    }
  } else {
    // Steel ball: shaded sphere with a highlight.
    const g = ctx.createRadialGradient(p.x - c.r * 0.35, p.y - c.r * 0.4, c.r * 0.1, p.x, p.y, c.r);
    g.addColorStop(0, mat.light);
    g.addColorStop(0.55, mat.color);
    g.addColorStop(1, mat.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x - c.r * 0.38, p.y - c.r * 0.42, c.r * 0.28, c.r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStar(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawChallengeMarks(ctx, world) {
  // Bridge: START + FINISH signs on the two banks.
  if (world.challengeId === 'bridge' || world.challengeId === 'free') {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#20262b';
    ctx.fillText('START', 150, 596);
    ctx.fillText('FINISH', 1050, 596);
    ctx.strokeStyle = '#20262b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(150, 602, 150, 620);
    ctx.moveTo(1050, 602, 1050, 620);
    ctx.stroke();
  }
  // Tower: the flag line the tower must reach.
  if (world.challengeId === 'tower') {
    ctx.save();
    ctx.strokeStyle = '#e14b4b';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(650, world.flagY);
    ctx.lineTo(1150, world.flagY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e14b4b';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▲ FLAG LINE — build up to here and hold 3 s', 658, world.flagY - 10);
    ctx.restore();
  }
  // Star: the golden star rides on its ball.
  if (world.challengeId === 'star' && world.star) {
    const p = world.star.point;
    drawStar(ctx, p.x, p.y, 20, COLORS.star);
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a;
    if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function renderWorld(ctx, world, t) {
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawSky(ctx, world, t);
  drawTerrain(ctx, world);
  drawChallengeMarks(ctx, world);

  const e = world.engine;
  // Soft shadows under the heavy circles, so weight reads.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const c of e.circles) {
    const gy = groundHeightAtLocal(c.p.x);
    if (c.p.y + c.r < gy - 4) continue;
    ctx.beginPath();
    ctx.ellipse(c.p.x, gy + 4, c.r * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of e.sticks) {
    if (!s.broken) drawStick(ctx, s);
  }
  for (const c of e.circles) drawCircle(ctx, c);
  // Pinned joints: little gold pins.
  ctx.fillStyle = '#ffd94d';
  ctx.strokeStyle = '#8a6a1f';
  ctx.lineWidth = 1.5;
  for (const p of e.points) {
    if (p.invMass === 0) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  drawParticles(ctx, world);
  ctx.restore();
}

function groundHeightAtLocal(x) {
  if (x >= 500 && x <= 780) return 700;
  return 620;
}
