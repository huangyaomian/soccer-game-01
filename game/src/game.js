// game.js — Golden Boot Derby: the match itself. Owns the state machine
// (menu → play → goal → play → full time), kick-offs, goals, restarts,
// shooting, passing and the per-frame update + render loop.

import { PITCH, MATCH, HOME, AWAY, clamp, distance } from './config.js';
import { drawPitch } from './pitch.js';
import { createBall, resetBallToCentre, kickBall, glueBallToDribbler, updateBall, drawBall, ballInGoalMouth } from './ball.js';
import { createSquads, placeSquadAtFormation, movePlayer, nearestPlayerTo, nearestTeammateInDirection, pickControlledPlayer, drawPlayer } from './players.js';
import { updateTeammateAI, updateOpponentAI, updateKeeperAI, tryTackle } from './ai.js';
import { ensureAudio, playKick, playPass, playWhistle, playGoalJingle, playSave } from './audio.js';
import { createInput, consumeInputEdges } from './input.js';
import { formatClock, drawScoreboard, drawStaminaBar, drawShotPower, drawControlsHint, drawMenuOverlay, drawGoalOverlay, drawFullTimeOverlay, createConfetti, updateConfetti, drawConfetti } from './ui.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');

const game = {
  screen: 'menu', // menu | play | goal | fulltime
  homeScore: 0,
  awayScore: 0,
  clock: MATCH.durationSeconds,
  goalTimer: 0,
  goalScorer: '',
  excitement: 0, // crowd energy 0..1, decays after a goal
  confetti: [],
  shotPower: 0,
  charging: false,
  kickoffTeam: 'home',
  concededTeam: 'away',
  lastEvent: 'menu',
};

const squads = createSquads();
const ball = createBall();
const input = createInput(canvas);
let controlled = squads.home[4];
let time = 0;
let lastTimestamp = 0;

function allPlayers() {
  return [...squads.home, ...squads.away];
}

// ---- kick-off and restarts ------------------------------------------------

export function kickOff(team) {
  placeSquadAtFormation(squads.home, true);
  placeSquadAtFormation(squads.away, false);
  resetBallToCentre(ball);
  const taker = (team === 'home' ? squads.home : squads.away)[3];
  taker.x = (PITCH.left + PITCH.right) / 2 + (team === 'home' ? -24 : 24);
  taker.y = (PITCH.top + PITCH.bottom) / 2;
  ball.owner = taker;
  ball.lastTouch = team;
  glueBallToDribbler(ball, taker);
  game.kickoffTeam = team;
  game.screen = 'play';
  game.lastEvent = 'kickoff';
  controlled = pickControlledPlayer(squads.home, ball);
}

function startMatch() {
  game.homeScore = 0;
  game.awayScore = 0;
  game.clock = MATCH.durationSeconds;
  game.confetti = [];
  game.excitement = 0;
  game.shotPower = 0;
  ensureAudio();
  playWhistle(1);
  kickOff('home');
}

function restartAfterGoal(concededTeam) {
  game.confetti = [];
  kickOff(concededTeam);
}

function awardGoal(scoringTeam, scorer) {
  if (scoringTeam === 'home') game.homeScore += 1;
  else game.awayScore += 1;
  game.screen = 'goal';
  game.goalTimer = 2.8;
  game.goalScorer = scorer ? `${scorer.kit === HOME ? HOME.name : AWAY.name} #${scorer.number}` : scoringTeam === 'home' ? HOME.name : AWAY.name;
  game.concededTeam = scoringTeam === 'home' ? 'away' : 'home';
  game.excitement = 1;
  game.confetti = createConfetti(260);
  for (const p of squads[scoringTeam]) p.celebrate = 2.8;
  ball.owner = null;
  ball.vx = 0;
  ball.vy = 0;
  playGoalJingle();
  game.lastEvent = 'goal';
}

// Ball out of play: throw-in off the touchline, goal kick / corner off the
// goal line outside the mouth. The restart goes to the right team.
function handleOutOfBounds() {
  const midY = (PITCH.top + PITCH.bottom) / 2;
  const outTop = ball.y <= PITCH.top + 2;
  const outBottom = ball.y >= PITCH.bottom - 2;
  const outLeft = ball.x <= PITCH.left + 2;
  const outRight = ball.x >= PITCH.right - 2;
  if (!outTop && !outBottom && !outLeft && !outRight) return;
  const last = ball.lastTouch || 'home';
  if (outTop || outBottom) {
    // Throw-in to the team that did not touch it last.
    const team = last === 'home' ? 'away' : 'home';
    const taker = nearestPlayerTo(squads[team].filter((p) => p.role !== 'GK'), ball.x, clamp(ball.y, PITCH.top + 30, PITCH.bottom - 30));
    ball.x = clamp(ball.x, PITCH.left + 40, PITCH.right - 40);
    ball.y = outTop ? PITCH.top + 26 : PITCH.bottom - 26;
    ball.owner = taker;
    ball.lastTouch = team;
    glueBallToDribbler(ball, taker);
    game.lastEvent = 'throw-in';
    return;
  }
  const attackingRight = outRight ? 'home' : 'away';
  if (last === attackingRight) {
    // Goal kick: the defending keeper takes it.
    const defending = attackingRight === 'home' ? 'away' : 'home';
    const keeper = squads[defending][0];
    ball.owner = keeper;
    ball.lastTouch = defending;
    glueBallToDribbler(ball, keeper);
    game.lastEvent = 'goal-kick';
  } else {
    // Corner: nearest attacker takes it from the corner arc.
    const cornerX = outRight ? PITCH.right - 24 : PITCH.left + 24;
    const cornerY = ball.y < midY ? PITCH.top + 24 : PITCH.bottom - 24;
    const taker = nearestPlayerTo(squads[last].filter((p) => p.role !== 'GK'), cornerX, cornerY);
    taker.x = cornerX;
    taker.y = cornerY;
    ball.x = cornerX;
    ball.y = cornerY;
    ball.owner = taker;
    ball.lastTouch = last;
    glueBallToDribbler(ball, taker);
    game.lastEvent = 'corner';
  }
}

// ---- shooting and passing -------------------------------------------------

function aimAtOpponentGoal(player, power) {
  const goalX = PITCH.right;
  const midY = (PITCH.top + PITCH.bottom) / 2;
  // Aim at the far corner from the player's lateral position, steered by
  // the movement keys so a shot can be placed top or bottom.
  const corner = player.y < midY ? midY + PITCH.goalHalf - 16 : midY - PITCH.goalHalf + 16;
  const steer = input.moveY * 34;
  return { x: goalX + 10, y: clamp(corner + steer, midY - PITCH.goalHalf + 10, midY + PITCH.goalHalf - 10) };
}

function shoot(player, power) {
  const target = aimAtOpponentGoal(player, power);
  const speed = 430 + power * (MATCH.shotMaxSpeed - 430);
  kickBall(ball, target.x, target.y, speed, power * 210);
  ball.lastTouch = 'home';
  playKick(power);
  game.lastEvent = 'shot';
}

function pass(player) {
  let targetPlayer = null;
  let tx = 0;
  let ty = 0;
  if (input.clickTarget) {
    // Click pass: aim at the clicked spot, leading the nearest teammate there.
    tx = input.clickTarget.x;
    ty = input.clickTarget.y;
    targetPlayer = nearestPlayerTo(squads.home, tx, ty);
    if (targetPlayer && targetPlayer !== player) {
      tx = targetPlayer.x + targetPlayer.vx * 0.25;
      ty = targetPlayer.y + targetPlayer.vy * 0.25;
    }
  } else {
    const dirX = input.moveX !== 0 || input.moveY !== 0 ? input.moveX : player.facingX;
    const dirY = input.moveX !== 0 || input.moveY !== 0 ? input.moveY : player.facingY;
    const len = Math.hypot(dirX, dirY) || 1;
    targetPlayer = nearestTeammateInDirection(player, squads.home, dirX / len, dirY / len);
    if (!targetPlayer) return;
    tx = targetPlayer.x + targetPlayer.vx * 0.3;
    ty = targetPlayer.y + targetPlayer.vy * 0.3;
  }
  const dist = distance(player.x, player.y, tx, ty);
  kickBall(ball, tx, ty, Math.min(MATCH.passSpeed, 300 + dist * 1.1), 0);
  ball.lastTouch = 'home';
  playPass();
  game.lastEvent = 'pass';
  input.clickTarget = null;
}

// ---- per-frame update ------------------------------------------------------

function updatePlay(dt) {
  game.clock -= dt;
  if (game.clock <= 0) {
    game.clock = 0;
    game.screen = 'fulltime';
    playWhistle(3);
    game.lastEvent = 'fulltime';
    return;
  }
  game.excitement = Math.max(0, game.excitement - dt * 0.25);

  // Who is the human driving right now?
  if (ball.owner && ball.owner.team === 'home') controlled = ball.owner;
  else controlled = pickControlledPlayer(squads.home, ball);

  // Human input on the controlled player.
  const p = controlled;
  let mx = input.moveX;
  let my = input.moveY;
  if (input.clickTarget && ball.owner !== p && (mx === 0 && my === 0)) {
    const dx = input.clickTarget.x - p.x;
    const dy = input.clickTarget.y - p.y;
    if (distance(p.x, p.y, input.clickTarget.x, input.clickTarget.y) > 18) {
      const len = Math.hypot(dx, dy) || 1;
      mx = dx / len;
      my = dy / len;
    } else {
      input.clickTarget = null;
    }
  }
  movePlayer(p, mx, my, dt, input.sprint);

  // Charging a shot, or passing.
  if (ball.owner === p) {
    if (input.shootHeld) {
      game.charging = true;
      game.shotPower = Math.min(1, game.shotPower + dt / 0.9);
    }
    if (input.shootReleased && game.charging) {
      shoot(p, Math.max(0.25, game.shotPower));
      game.charging = false;
      game.shotPower = 0;
    }
    if (input.passPressed || (input.click && ball.owner === p)) {
      pass(p);
      game.charging = false;
      game.shotPower = 0;
    }
  } else {
    game.charging = false;
    game.shotPower = 0;
    if (input.passPressed) input.passPressed = false;
  }
  if (!input.shootHeld && !game.charging) game.shotPower = 0;

  // Teammates and opponents. Without the ball, the nearest home outfield
  // player (not the one you drive) presses the carrier; the rest support.
  const awayCarrier = ball.owner && ball.owner.team === 'away' ? ball.owner : null;
  const homePresser = awayCarrier
    ? nearestPlayerTo(squads.home.filter((q) => q !== p && q.role !== 'GK'), ball.x, ball.y)
    : null;
  for (const mate of squads.home) {
    if (mate === p) continue;
    if (mate.role === 'GK') updateKeeperAI(mate, ball, false, dt);
    else if (mate === homePresser) movePlayer(mate, ball.x - mate.x, ball.y - mate.y, dt, true);
    else updateTeammateAI(mate, ball, squads.home, true, dt);
  }
  updateOpponentAI(squads.away, ball, squads.home, dt);

  // Tackles on the carrier.
  for (const opp of squads.away) {
    if (opp.role !== 'GK') tryTackle(opp, ball, dt);
  }
  for (const mate of squads.home) {
    tryTackle(mate, ball, dt);
  }

  // Ball physics and pickups.
  updateBall(ball, dt);
  if (!ball.owner) {
    const speed = Math.hypot(ball.vx, ball.vy);
    const near = nearestPlayerTo(allPlayers(), ball.x, ball.y);
    if (near && distance(near.x, near.y, ball.x, ball.y) < 24 && speed < 580) {
      // A hard shot at the keeper becomes a save, not a catch.
      if (near.role === 'GK' && speed > 330 && Math.random() < 0.55) {
        const away = near.team === 'home' ? 1 : -1;
        kickBall(ball, ball.x + away * 260, ball.y + (Math.random() - 0.5) * 320, 420, 60);
        ball.lastTouch = near.team;
        playSave();
        game.lastEvent = 'save';
      } else {
        ball.owner = near;
        ball.lastTouch = near.team;
        glueBallToDribbler(ball, near);
      }
    }
  }

  // Goals.
  if (!ball.owner) {
    if (ball.x >= PITCH.right - 2 && ballInGoalMouth(ball)) {
      awardGoal('home', ball.lastTouch === 'home' ? nearestPlayerTo(squads.home, ball.x, ball.y) : null);
      return;
    }
    if (ball.x <= PITCH.left + 2 && ballInGoalMouth(ball)) {
      awardGoal('away', null);
      return;
    }
  }
  handleOutOfBounds();
  for (const pl of allPlayers()) {
    if (pl.celebrate > 0) pl.celebrate -= dt;
  }
}

function update(dt) {
  time += dt;
  if (game.screen === 'menu') {
    if (input.confirmPressed || input.click) {
      input.click = null;
      startMatch();
    }
  } else if (game.screen === 'play') {
    updatePlay(dt);
  } else if (game.screen === 'goal') {
    game.goalTimer -= dt;
    game.confetti = updateConfetti(game.confetti, dt);
    updateBall(ball, dt);
    if (game.goalTimer <= 0) {
      restartAfterGoal(game.concededTeam);
    }
  } else if (game.screen === 'fulltime') {
    if (input.confirmPressed || input.click) {
      input.click = null;
      startMatch();
    }
  }
  consumeInputEdges(input);
}

// ---- render ----------------------------------------------------------------

function render() {
  ctx.clearRect(0, 0, PITCH.width, PITCH.height);
  drawPitch(ctx, time, game.excitement);
  for (const pl of allPlayers()) drawPlayer(ctx, pl, game.screen === 'play' && pl === controlled, time);
  drawBall(ctx, ball);
  drawConfetti(ctx, game.confetti);
  drawScoreboard(ctx, game.homeScore, game.awayScore, game.clock, game.screen === 'play' ? '2:00 MATCH' : game.screen.toUpperCase());
  if (game.screen === 'play') {
    drawStaminaBar(ctx, controlled, 16, 84);
    drawShotPower(ctx, game.shotPower);
    drawControlsHint(ctx);
  } else if (game.screen === 'menu') {
    drawMenuOverlay(ctx, time);
  } else if (game.screen === 'goal') {
    drawGoalOverlay(ctx, game.goalScorer, game.homeScore, game.awayScore);
  } else if (game.screen === 'fulltime') {
    drawFullTimeOverlay(ctx, game.homeScore, game.awayScore);
  }
}

function frame(timestamp) {
  const dt = Math.min(0.05, lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0.016);
  lastTimestamp = timestamp;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ---- staged scenes for screenshots ----------------------------------------
// ?shot=start|play|goal|end stages a real game state through the same
// functions a human match uses, so every screenshot is a true render.

function stagePlay() {
  startMatch();
  game.clock = 87;
  // A midfield attack in full flow: the #10 has the ball, a winger is
  // making a run, two defenders are closing in.
  const ten = squads.home[4];
  ten.x = 600;
  ten.y = 330;
  ten.facingX = 1;
  ten.facingY = 0;
  ball.owner = ten;
  glueBallToDribbler(ball, ten);
  squads.home[3].x = 780;
  squads.home[3].y = 240;
  squads.away[3].x = 850;
  squads.away[3].y = 410;
  squads.away[4].x = 870;
  squads.away[4].y = 280;
  squads.home[2].x = 520;
  squads.home[2].y = 500;
  controlled = ten;
}

function stageGoal() {
  startMatch();
  game.homeScore = 1;
  game.clock = 64;
  ball.x = PITCH.right - 8;
  ball.y = (PITCH.top + PITCH.bottom) / 2 + 6;
  ball.owner = null;
  ball.vx = 0;
  ball.vy = 0;
  game.screen = 'goal';
  game.goalTimer = 2.8;
  game.goalScorer = `${HOME.name} #10`;
  game.excitement = 1;
  game.confetti = createConfetti(260);
  for (const p of squads.home) p.celebrate = 2.8;
  squads.home[4].x = PITCH.right - 120;
  squads.home[4].y = (PITCH.top + PITCH.bottom) / 2;
  playGoalJingle();
}

function stageEnd() {
  startMatch();
  game.homeScore = 2;
  game.awayScore = 1;
  game.clock = 0;
  game.screen = 'fulltime';
  game.lastEvent = 'fulltime';
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot === 'play') stagePlay();
else if (shot === 'goal') stageGoal();
else if (shot === 'end') stageEnd();

// Debug / test handle: the playthrough script reads this, never the DOM.
window.__game = {
  get screen() { return game.screen; },
  get homeScore() { return game.homeScore; },
  get awayScore() { return game.awayScore; },
  get clock() { return game.clock; },
  get ballOwner() { return ball.owner ? `${ball.owner.team}#${ball.owner.number}` : null; },
  get ballX() { return Math.round(ball.x); },
  get ballY() { return Math.round(ball.y); },
  get ballSpeed() { return Math.round(Math.hypot(ball.vx, ball.vy)); },
  get controlledX() { return Math.round(controlled.x); },
  get controlledY() { return Math.round(controlled.y); },
  get lastEvent() { return game.lastEvent; },
  get shotPower() { return game.shotPower; },
  get stamina() { return controlled.stamina; },
  kickOff,
  startMatch,
};

requestAnimationFrame(frame);
// The screenshot script waits on this flag.
window.__shotReady = true;
