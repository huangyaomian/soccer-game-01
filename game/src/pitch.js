// drawPitch — everything static about the stadium: stands, crowd, striped
// grass, chalk lines, goals and corner flags. Called every frame so the
// crowd can wave and the grass stays crisp under the players.

import { PITCH } from './config.js';

const STRIPES = 12;

// A fixed crowd: each fan is a dot with a home/away/neutral colour and a
// phase, so the stands shimmer when the crowd jumps after a goal.
const CROWD = [];
{
  let seed = 20261207;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 520; i += 1) {
    const top = rnd() < 0.5;
    CROWD.push({
      x: 14 + rnd() * (PITCH.width - 28),
      y: top ? 12 + rnd() * 38 : PITCH.standBottom + 4 + rnd() * 38,
      c: rnd() < 0.42 ? '#d92632' : rnd() < 0.8 ? '#1f6fe0' : ['#ffd23e', '#ffffff', '#ff8fb3', '#7be0a3'][Math.floor(rnd() * 4)],
      phase: rnd() * Math.PI * 2,
    });
  }
}

export function drawStands(ctx, time, excitement) {
  ctx.fillStyle = '#12351f';
  ctx.fillRect(0, 0, PITCH.width, PITCH.standTop + 46);
  ctx.fillRect(0, PITCH.standBottom, PITCH.width, PITCH.height - PITCH.standBottom);
  // Advertising boards between stands and grass.
  ctx.fillStyle = '#f4f4f4';
  ctx.fillRect(0, PITCH.standTop + 46, PITCH.width, 6);
  ctx.fillRect(0, PITCH.standBottom - 6, PITCH.width, 6);
  ctx.fillStyle = '#0b2e1a';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOLDEN BOOT DERBY  •  CRIMSON COMETS vs AZURE ARROWS', PITCH.width / 2, PITCH.standTop + 49);
  // Crowd dots; excitement (0..1) makes them bounce after a goal.
  for (const fan of CROWD) {
    const bounce = excitement * Math.abs(Math.sin(time * 9 + fan.phase)) * 7;
    ctx.fillStyle = fan.c;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - bounce, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawGrass(ctx) {
  const { left, top, right, bottom } = PITCH;
  const w = right - left;
  for (let i = 0; i < STRIPES; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#35a745' : '#2c9440';
    ctx.fillRect(left + (w / STRIPES) * i, top, w / STRIPES + 1, bottom - top);
  }
  // Subtle mowing sheen.
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(left, top, w, (bottom - top) / 2);
}

export function drawLines(ctx) {
  const { left, top, right, bottom, goalHalf } = PITCH;
  const midX = (left + right) / 2;
  const midY = (top + bottom) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  // Boundary.
  ctx.strokeRect(left, top, right - left, bottom - top);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(midX, top);
  ctx.lineTo(midX, bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? left : right;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(side === 1 ? left : right - 150, midY - 132, 150, 264);
    ctx.strokeRect(side === 1 ? left : right - 62, midY - 78, 62, 156);
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, midY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 104, midY, 62, side === 1 ? -0.93 : Math.PI - 0.93, side === 1 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [top, bottom]) {
      ctx.beginPath();
      ctx.arc(side === 1 ? left : right, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function drawGoals(ctx) {
  const { left, top, right, bottom, goalHalf, goalDepth } = PITCH;
  const midY = (top + bottom) / 2;
  for (const [gx, dir] of [[left, -1], [right, 1]]) {
    const x0 = gx + (dir === -1 ? -goalDepth : 0);
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x0, midY - goalHalf, goalDepth, goalHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x0 + (goalDepth / 4) * i, midY - goalHalf);
      ctx.lineTo(x0 + (goalDepth / 4) * i, midY + goalHalf);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x0, midY - goalHalf + (goalHalf * 2 / 6) * i);
      ctx.lineTo(x0 + goalDepth, midY - goalHalf + (goalHalf * 2 / 6) * i);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 3, midY - goalHalf - 3, 6, 6);
    ctx.fillRect(gx - 3, midY + goalHalf - 3, 6, 6);
    ctx.fillRect(gx - 3, midY - goalHalf - 3, 6, goalHalf * 2 + 6);
  }
  // Corner flags.
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  for (const [fx, fy] of [[left, top], [right, top], [left, bottom], [right, bottom]]) {
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy + (fy === top ? -16 : 16));
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(fx, fy + (fy === top ? -16 : 16));
    ctx.lineTo(fx + 12, fy + (fy === top ? -12 : 12));
    ctx.lineTo(fx, fy + (fy === top ? -8 : 8));
    ctx.fill();
  }
}

export function drawPitch(ctx, time, excitement) {
  drawStands(ctx, time, excitement);
  drawGrass(ctx);
  drawLines(ctx);
  drawGoals(ctx);
}
