// ui.js — everything drawn over the pitch: the scoreboard and clock, the
// stamina and shot-power bars, the start / goal / full-time overlays, and
// the confetti that rains down when the ball crosses the line.

import { PITCH, HOME, AWAY } from './config.js';

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, homeScore, awayScore, secondsLeft, halfLabel) {
  const w = 430;
  const h = 52;
  const x = (PITCH.width - w) / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(8, 20, 12, 0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.fillStyle = HOME.shirt;
  ctx.fillText(HOME.short, x + 52, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText(`${homeScore}  –  ${awayScore}`, x + w / 2 - 28, y + h / 2 + 1);
  ctx.fillStyle = AWAY.shirt;
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.fillText(AWAY.short, x + w - 118, y + h / 2);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText(formatClock(secondsLeft), x + w - 42, y + h / 2 + 1);
}

export function drawStaminaBar(ctx, player, x, y) {
  const w = 190;
  const h = 12;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  const frac = Math.max(0, player.stamina / 100);
  ctx.fillStyle = frac > 0.45 ? '#7be0a3' : frac > 0.2 ? '#ffd23e' : '#ff5a5a';
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * frac, h - 4, 4);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA  (Shift = sprint)', x + w + 10, y + h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillText(`#${player.number} ${player.role}`, x, y - 10);
}

export function drawShotPower(ctx, power) {
  if (power <= 0.01) return;
  const w = 260;
  const h = 16;
  const x = (PITCH.width - w) / 2;
  const y = PITCH.height - 52;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = power < 0.5 ? '#ffd23e' : power < 0.8 ? '#ff9a3d' : '#ff3b30';
  roundRect(ctx, x + 2, y + 2, (w - 4) * power, h - 4, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT POWER — release K to shoot!', x + w / 2, y + h / 2);
}

export function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, 12, PITCH.bottom - 30, 560, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#eafff0';
  ctx.font = '12px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD / arrows move · J / Space pass · hold K shoot · Shift sprint · click pitch to pass', 22, PITCH.bottom - 18);
}

export function drawMenuOverlay(ctx, time) {
  dimPitch(ctx, 0.62);
  panel(ctx, PITCH.width / 2 - 330, 120, 660, 420);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 54px Verdana, sans-serif';
  ctx.fillText('GOLDEN BOOT', PITCH.width / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Verdana, sans-serif';
  ctx.fillText('DERBY', PITCH.width / 2, 248);
  ctx.fillStyle = '#7be0a3';
  ctx.font = 'bold 18px Verdana, sans-serif';
  ctx.fillText('Crimson Comets  vs  Azure Arrows  ·  2-minute match', PITCH.width / 2, 300);
  ctx.fillStyle = '#eafff0';
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillText('You are the Comets (red). Control switches to the Comet', PITCH.width / 2, 344);
  ctx.fillText('nearest the ball. Pass, sprint and shoot your way to glory.', PITCH.width / 2, 368);
  ctx.fillStyle = '#c8f0d2';
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillText('WASD / arrows — move & dribble      J / Space — pass', PITCH.width / 2, 408);
  ctx.fillText('Hold K — charge shot, release to shoot      Shift — sprint', PITCH.width / 2, 432);
  ctx.fillText('Click the pitch — pass toward that spot', PITCH.width / 2, 456);
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.fillStyle = `rgba(255,210,62,${pulse.toFixed(2)})`;
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText('—  Press ENTER or click to kick off  —', PITCH.width / 2, 506);
}

export function drawGoalOverlay(ctx, scorerName, homeScore, awayScore) {
  dimPitch(ctx, 0.25);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 72px Verdana, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText('GOAL!', PITCH.width / 2, 240);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText(`${scorerName} scores!`, PITCH.width / 2, 320);
  ctx.font = 'bold 34px Verdana, sans-serif';
  ctx.fillText(`${HOME.short} ${homeScore} – ${awayScore} ${AWAY.short}`, PITCH.width / 2, 372);
  ctx.fillStyle = '#c8f0d2';
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillText('The crowd goes wild — kick-off resumes in a moment', PITCH.width / 2, 420);
}

export function drawFullTimeOverlay(ctx, homeScore, awayScore) {
  dimPitch(ctx, 0.68);
  panel(ctx, PITCH.width / 2 - 330, 130, 660, 400);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText('FULL TIME', PITCH.width / 2, 180);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 60px Verdana, sans-serif';
  ctx.fillText(`${homeScore} – ${awayScore}`, PITCH.width / 2, 250);
  ctx.fillStyle = '#eafff0';
  ctx.font = 'bold 20px Verdana, sans-serif';
  const verdict = homeScore > awayScore
    ? 'Crimson Comets win the derby!'
    : homeScore < awayScore
      ? 'Azure Arrows take the derby.'
      : 'Honours even — a derby draw!';
  ctx.fillText(verdict, PITCH.width / 2, 310);
  ctx.fillStyle = '#c8f0d2';
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillText('Golden Boot Derby · 2-minute match · thanks for playing', PITCH.width / 2, 352);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px Verdana, sans-serif';
  ctx.fillText('Press ENTER or click to play again', PITCH.width / 2, 420);
  ctx.fillStyle = '#9fd8ae';
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText('WASD move · J pass · hold K shoot · Shift sprint', PITCH.width / 2, 470);
}

function dimPitch(ctx, alpha) {
  ctx.fillStyle = `rgba(4, 16, 9, ${alpha})`;
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6, 26, 14, 0.92)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.7)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- confetti -------------------------------------------------------------
export function createConfetti(count = 260) {
  const pieces = [];
  const colours = ['#ffd23e', '#ff5a5a', '#7be0a3', '#ffffff', '#1f6fe0', '#ff8fb3'];
  for (let i = 0; i < count; i += 1) {
    pieces.push({
      x: Math.random() * PITCH.width,
      y: -20 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90,
      vy: 120 + Math.random() * 160,
      size: 4 + Math.random() * 6,
      colour: colours[i % colours.length],
      spin: Math.random() * Math.PI * 2,
      spinV: (Math.random() - 0.5) * 12,
    });
  }
  return pieces;
}

export function updateConfetti(pieces, dt) {
  for (const p of pieces) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.spin += p.spinV * dt;
  }
  return pieces.filter((p) => p.y < PITCH.height + 30);
}

export function drawConfetti(ctx, pieces) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.fillStyle = p.colour;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
}
