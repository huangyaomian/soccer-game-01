// players.js — the two squads: creation, movement, drawing and the
// controlled-player switch. One player per side is "controlled" by the
// human (home) or by the press AI (away); the rest follow ai.js.

import { PITCH, MATCH, HOME, AWAY, FORMATION, PLAYER_NUMBERS, clamp, distance } from './config.js';

export function createPlayer(team, index, formationSpot) {
  const kit = team === 'home' ? HOME : AWAY;
  return {
    team,
    index,
    role: formationSpot.role,
    number: PLAYER_NUMBERS[index],
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facingX: team === 'home' ? 1 : -1,
    facingY: 0,
    speed: formationSpot.role === 'GK' ? 205 : 235,
    stamina: 100,
    sprinting: false,
    homeX: 0,
    homeY: 0,
    kit,
    skin: kit.skin[index % kit.skin.length],
    tackleCooldown: 0,
    celebrate: 0,
    runPhase: Math.random() * Math.PI * 2,
  };
}

export function placeSquadAtFormation(squad, attackingRight) {
  for (const p of squad) {
    const spot = FORMATION[p.index];
    const fx = attackingRight ? spot.x : 1 - spot.x;
    p.x = PITCH.left + fx * (PITCH.right - PITCH.left);
    p.y = PITCH.top + spot.y * (PITCH.bottom - PITCH.top);
    p.homeX = p.x;
    p.homeY = p.y;
    p.vx = 0;
    p.vy = 0;
    p.facingX = attackingRight ? 1 : -1;
    p.facingY = 0;
    p.stamina = 100;
    p.tackleCooldown = 0;
    p.celebrate = 0;
  }
}

export function createSquads() {
  const home = FORMATION.map((spot, i) => createPlayer('home', i, spot));
  const away = FORMATION.map((spot, i) => createPlayer('away', i, spot));
  placeSquadAtFormation(home, true);
  placeSquadAtFormation(away, false);
  return { home, away };
}

export function movePlayer(player, dx, dy, dt, sprint) {
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    player.vx = 0;
    player.vy = 0;
    player.sprinting = false;
    return;
  }
  const wantSprint = sprint && player.stamina > 1 && player.role !== 'GK';
  const speed = player.speed * (wantSprint ? 1.45 : 1);
  player.vx = (dx / len) * speed;
  player.vy = (dy / len) * speed;
  player.facingX = dx / len;
  player.facingY = dy / len;
  player.sprinting = wantSprint;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - MATCH.sprintDrain * dt);
  else player.stamina = Math.min(100, player.stamina + MATCH.staminaRegen * dt);
  player.x = clamp(player.x + player.vx * dt, PITCH.left - 8, PITCH.right + 8);
  player.y = clamp(player.y + player.vy * dt, PITCH.top + 6, PITCH.bottom - 6);
  player.runPhase += dt * (wantSprint ? 16 : 11);
}

export function nearestPlayerTo(squad, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of squad) {
    const d = distance(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function nearestTeammateInDirection(player, squad, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of squad) {
    if (mate === player) continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const alignment = (dx * dirX + dy * dirY) / d;
    const score = alignment * 2 - d / 420;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// Who should the human control? The home player closest to the ball,
// switching automatically when possession changes.
export function pickControlledPlayer(home, ball) {
  return nearestPlayerTo(home, ball.x, ball.y);
}

export function drawPlayer(ctx, player, isControlled, time) {
  const bob = Math.hypot(player.vx, player.vy) > 20 ? Math.sin(player.runPhase) * 2 : 0;
  const cy = player.y + bob * 0.3;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, cy, MATCH.playerRadius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(player.x, cy - MATCH.playerRadius - 16);
    ctx.lineTo(player.x - 6, cy - MATCH.playerRadius - 7);
    ctx.lineTo(player.x + 6, cy - MATCH.playerRadius - 7);
    ctx.fill();
  }
  // Legs (two little strides when running).
  const stride = Math.hypot(player.vx, player.vy) > 20 ? Math.sin(player.runPhase) * 4 : 0;
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x - 4, cy + 2);
  ctx.lineTo(player.x - 4 + stride, cy + 12);
  ctx.moveTo(player.x + 4, cy + 2);
  ctx.lineTo(player.x + 4 - stride, cy + 12);
  ctx.stroke();
  // Body: shirt with number, shorts, head.
  ctx.fillStyle = player.kit.shirt;
  ctx.beginPath();
  ctx.arc(player.x, cy - 2, MATCH.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = player.kit.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, cy - 2);
  // Keeper gloves: a white band.
  if (player.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(player.x - MATCH.playerRadius, cy - 2, 4, 5);
    ctx.fillRect(player.x + MATCH.playerRadius - 4, cy - 2, 4, 5);
  }
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(player.x, cy - MATCH.playerRadius - 7, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(player.x, cy - MATCH.playerRadius - 9, 7.5, Math.PI, 0);
  ctx.fill();
  // Celebration arms up after a goal.
  if (player.celebrate > 0) {
    ctx.strokeStyle = player.kit.shirt;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x - 8, cy - 8);
    ctx.lineTo(player.x - 14, cy - 22);
    ctx.moveTo(player.x + 8, cy - 8);
    ctx.lineTo(player.x + 14, cy - 22);
    ctx.stroke();
  }
}
