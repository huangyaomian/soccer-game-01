// ball.js — the match ball: free physics, dribbling glue, trail and spin.
// The ball is free (velocity + friction) unless glued to a dribbler's feet.

import { PITCH, MATCH, clamp } from './config.js';

export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    vx: 0,
    vy: 0,
    spin: 0,
    owner: null, // player object currently dribbling, or null
    lastTouch: null, // 'home' | 'away' | null
    trail: [], // recent positions, drawn as a fading tail
    height: 0, // visual lift on shots (0 = on the grass)
    heightV: 0,
  };
}

export function resetBallToCentre(ball) {
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.trail.length = 0;
  ball.height = 0;
  ball.heightV = 0;
}

export function kickBall(ball, tx, ty, speed, lifter = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.owner = null;
  ball.heightV = lifter;
  if (ball.heightV > 0) ball.height = Math.max(ball.height, 2);
}

export function glueBallToDribbler(ball, player) {
  ball.owner = player;
  const ahead = 0.55;
  ball.x = player.x + player.facingX * MATCH.dribbleDistance * ahead + player.facingX * 6;
  ball.y = player.y + player.facingY * MATCH.dribbleDistance * ahead + player.facingY * 6;
  ball.vx = 0;
  ball.vy = 0;
  ball.height = 0;
  ball.heightV = 0;
}

export function updateBall(ball, dt) {
  if (ball.owner) {
    glueBallToDribbler(ball, ball.owner);
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Rolling friction; shots slow down, passes die at a teammate's feet.
  const drag = Math.exp(-1.15 * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  // Shot lift: rises then falls back to the grass.
  if (ball.height > 0 || ball.heightV !== 0) {
    ball.height += ball.heightV * dt;
    ball.heightV -= 420 * dt;
    if (ball.height <= 0) {
      ball.height = 0;
      ball.heightV = 0;
    }
  }
  ball.trail.push({ x: ball.x, y: ball.y, h: ball.height });
  if (ball.trail.length > 14) ball.trail.shift();
}

export function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  // Trail, only when the ball is travelling.
  if (speed > 160) {
    for (let i = 0; i < ball.trail.length; i += 1) {
      const p = ball.trail[i];
      const a = (i / ball.trail.length) * 0.30;
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y - p.h, 3 + i * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const lift = ball.height;
  const r = MATCH.ballRadius + lift * 0.12;
  // Shadow stays on the grass while the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, r * 0.9, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Rotating pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#222222';
  const a0 = ball.spin;
  for (let k = 0; k < 3; k += 1) {
    const a = a0 + (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.45, by + Math.sin(a) * r * 0.45, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

export function ballInGoalMouth(ball) {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  return Math.abs(ball.y - midY) < PITCH.goalHalf - 4;
}

export function clampBallToPitch(ball) {
  ball.x = clamp(ball.x, PITCH.left - PITCH.goalDepth, PITCH.right + PITCH.goalDepth);
  ball.y = clamp(ball.y, PITCH.top, PITCH.bottom);
}
