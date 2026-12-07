// ai.js — the brains off the ball: teammates make supporting runs, the
// nearest opponent presses the carrier, the rest mark up, and each keeper
// shuffles along the goal line tracking the ball.

import { PITCH, clamp, distance } from './config.js';
import { movePlayer, nearestPlayerTo, nearestTeammateInDirection } from './players.js';
import { kickBall, glueBallToDribbler } from './ball.js';

// Where a supporting teammate should stand: ahead of the ball, spread out,
// biased toward the attacking goal so a pass always has an option.
export function supportSpot(player, ball, attackingRight) {
  const lane = (player.index - 2) * 120;
  const push = attackingRight ? 1 : -1;
  const x = clamp(ball.x + push * (60 + player.index * 46), PITCH.left + 30, PITCH.right - 30);
  const y = clamp(ball.y * 0.55 + player.homeY * 0.45 + lane * 0.35, PITCH.top + 30, PITCH.bottom - 30);
  return { x, y };
}

export function keeperSpot(keeper, ball, defendsRight) {
  const goalX = defendsRight ? PITCH.right : PITCH.left;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const offset = defendsRight ? -26 : 26;
  const track = clamp(ball.y, midY - 78, midY + 78);
  return { x: goalX + offset, y: midY * 0.6 + track * 0.4 };
}

export function updateTeammateAI(player, ball, squad, attackingRight, dt) {
  if (ball.owner === player) return; // the carrier is driven elsewhere
  const spot = supportSpot(player, ball, attackingRight);
  const dx = spot.x - player.x;
  const dy = spot.y - player.y;
  if (distance(player.x, player.y, spot.x, spot.y) > 14) {
    movePlayer(player, dx, dy, dt, false);
  } else {
    movePlayer(player, 0, 0, dt, false);
  }
}

export function updateKeeperAI(keeper, ball, defendsRight, dt) {
  const spot = keeperSpot(keeper, ball, defendsRight);
  const dx = spot.x - keeper.x;
  const dy = spot.y - keeper.y;
  if (distance(keeper.x, keeper.y, spot.x, spot.y) > 6) {
    movePlayer(keeper, dx, dy, dt, false);
  } else {
    movePlayer(keeper, 0, 0, dt, false);
  }
}

// The away side: the closest outfield player hunts the ball carrier, the
// others drop into marking spots between the ball and their own goal.
// When the away side HAS the ball, the carrier dribbles at the home goal
// and passes under pressure instead of standing still.
export function updateOpponentAI(away, ball, home, dt) {
  const carrier = ball.owner && ball.owner.team === 'away' ? ball.owner : null;
  if (carrier) {
    updateAwayPossession(carrier, away, ball, home, dt);
    for (const p of away) {
      if (p === carrier) continue;
      if (p.role === 'GK') {
        updateKeeperAI(p, ball, true, dt);
        continue;
      }
      const spot = supportSpot(p, ball, false);
      const dx = spot.x - p.x;
      const dy = spot.y - p.y;
      if (distance(p.x, p.y, spot.x, spot.y) > 14) movePlayer(p, dx, dy, dt, false);
      else movePlayer(p, 0, 0, dt, false);
    }
    return;
  }
  const target = { x: ball.x, y: ball.y };
  const presser = nearestPlayerTo(away.filter((p) => p.role !== 'GK'), target.x, target.y);
  for (const p of away) {
    if (p.role === 'GK') {
      updateKeeperAI(p, ball, true, dt);
      continue;
    }
    if (p === presser) {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      movePlayer(p, dx, dy, dt, distance(p.x, p.y, target.x, target.y) > 180);
    } else {
      // Marking spot: halfway between the ball and our goal, spread by index.
      const mx = clamp(ball.x * 0.6 + PITCH.right * 0.4, PITCH.left + 40, PITCH.right - 40);
      const my = clamp(ball.y * 0.7 + p.homeY * 0.3, PITCH.top + 30, PITCH.bottom - 30);
      const dx = mx - p.x;
      const dy = my - p.y;
      if (distance(p.x, p.y, mx, my) > 16) movePlayer(p, dx, dy, dt, false);
      else movePlayer(p, 0, 0, dt, false);
    }
  }
}

// Away carrier with the ball: the keeper plays it out quickly, an
// outfield carrier dribbles toward the home goal and slips a pass to the
// best forward option when a defender closes in.
export function updateAwayPossession(carrier, away, ball, home, dt) {
  carrier.passTimer = (carrier.passTimer ?? 1.4) - dt;
  if (carrier.role === 'GK') {
    if (carrier.passTimer <= 0) {
      const mate = nearestPlayerTo(away.filter((p) => p.role !== 'GK'), carrier.x - 260, carrier.y);
      if (mate) {
        kickBall(ball, mate.x, mate.y, 520, 0);
        ball.lastTouch = 'away';
      }
      carrier.passTimer = 2.5;
    }
    return;
  }
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const defender = nearestPlayerTo(home, carrier.x, carrier.y);
  const pressed = defender && distance(defender.x, defender.y, carrier.x, carrier.y) < 58;
  if (pressed && carrier.passTimer <= 0) {
    const mate = nearestTeammateInDirection(carrier, away, -1, carrier.y < midY ? -0.4 : 0.4);
    if (mate) {
      kickBall(ball, mate.x + mate.vx * 0.25, mate.y + mate.vy * 0.25, 540, 0);
      ball.lastTouch = 'away';
      carrier.passTimer = 2.5;
      return;
    }
    carrier.passTimer = 1.2;
  }
  // Dribble at the home goal, drifting toward the open half of the pitch.
  const drift = carrier.y < midY ? -26 : 26;
  movePlayer(carrier, PITCH.left - carrier.x, (midY + drift - carrier.y) * 0.25, dt, !pressed);
  glueBallToDribbler(ball, carrier);
}

// A tackle: when an opponent gets close to the carrier, a short cooldown
// decides whether the ball pops loose in front of them.
export function tryTackle(defender, ball, dt) {
  defender.tackleCooldown = Math.max(0, defender.tackleCooldown - dt);
  const carrier = ball.owner;
  if (!carrier || carrier.team === defender.team) return false;
  if (defender.tackleCooldown > 0) return false;
  if (distance(defender.x, defender.y, carrier.x, carrier.y) > 30) return false;
  defender.tackleCooldown = 0.9;
  // The closer and slower the carrier, the likelier the steal.
  const carrierSpeed = Math.hypot(carrier.vx, carrier.vy);
  const chance = 0.34 + (carrierSpeed < 60 ? 0.22 : 0);
  if (Math.random() < chance) {
    ball.owner = defender;
    ball.lastTouch = defender.team;
    return true;
  }
  return false;
}
