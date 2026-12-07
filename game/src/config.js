// Golden Boot Derby — shared constants: pitch size, teams, match rules.
// Every number the other modules need lives here so tuning is one edit.

export const PITCH = {
  width: 1280,
  height: 720,
  // Playable grass area inside the stands.
  left: 90,
  top: 64,
  right: 1190,
  bottom: 656,
  goalHalf: 62, // half-height of the goal mouth
  goalDepth: 26,
  standTop: 8,
  standBottom: 664,
};

export const MATCH = {
  durationSeconds: 120, // a 2-minute derby
  playersPerTeam: 5, // 1 keeper + 4 outfield, each side
  playerRadius: 13,
  ballRadius: 8,
  dribbleDistance: 20,
  passSpeed: 560,
  shotMaxSpeed: 980,
  sprintDrain: 34, // stamina per second while sprinting
  staminaRegen: 16, // stamina per second while resting
};

export const HOME = {
  name: 'Crimson Comets',
  short: 'COM',
  shirt: '#d92632',
  shirtDark: '#8f1620',
  shorts: '#ffffff',
  skin: ['#f2c89b', '#c98d5f', '#8a5a33', '#f0c08a'],
};

export const AWAY = {
  name: 'Azure Arrows',
  short: 'ARR',
  shirt: '#1f6fe0',
  shirtDark: '#123f8f',
  shorts: '#0b1e3a',
  skin: ['#f2c89b', '#c98d5f', '#8a5a33', '#e8b98a'],
};

// 4-1-ish home formation (x fractions of pitch width, y of pitch height),
// mirrored for the away side. Index 0 is the keeper.
export const FORMATION = [
  { x: 0.06, y: 0.50, role: 'GK' },
  { x: 0.22, y: 0.22, role: 'DF' },
  { x: 0.22, y: 0.78, role: 'DF' },
  { x: 0.40, y: 0.38, role: 'MF' },
  { x: 0.40, y: 0.62, role: 'MF' },
];

export const PLAYER_NUMBERS = [1, 4, 5, 8, 10];

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
