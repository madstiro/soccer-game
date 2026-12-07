// Kampung Kickoff — every tunable number in one place, so the pitch, the
// match length, the speeds and the stamina rules are easy to read and change.
export const VIEW = { width: 1280, height: 800 };

export const PITCH = {
  x: 150,
  y: 150,
  width: 980,
  height: 500,
  goalDepth: 30,
  goalMouth: 170,
  crossbar: 34,
};

// Two minutes: short enough to finish in one sitting, long enough for a comeback.
export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 3;
export const RESTART_PAUSE_SECONDS = 0.9;

export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 15;
export const BALL_FRICTION = 0.55; // per second: v *= exp(-friction * dt)
export const PLAYER_ACCEL = 900;
export const PLAYER_MAX_SPEED = 235;
export const SPRINT_MULTIPLIER = 1.45;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN_PER_SECOND = 34;
export const STAMINA_REGEN_PER_SECOND = 16;
export const STAMINA_EXHAUSTED_BELOW = 12;

export const PASS_SPEED = 520;
export const SHOT_MIN_SPEED = 640;
export const SHOT_MAX_SPEED = 1150;
export const SHOT_CHARGE_SECONDS = 0.6;
export const SHOT_LIFT = 170; // vertical speed of a fully charged shot
export const BALL_GRAVITY = 620;
export const STEAL_RADIUS = 30;
export const STEAL_COOLDOWN_SECONDS = 0.7;
export const POSSESSION_RADIUS = 26;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'SUNSET STRIKERS',
    short: 'SUN',
    shirt: '#e8483f',
    shorts: '#ffffff',
    dark: '#8f1f18',
    attack: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'HARBOUR BLUES',
    short: 'HAR',
    shirt: '#2f6fe0',
    shorts: '#0f2c5e',
    dark: '#173a75',
    attack: -1, // attacks the left-hand goal
  },
};

// Formation anchors as fractions of the pitch (0..1 across, 0..1 down) for a
// team attacking right; the away team mirrors them. GK first, then DF, DF, MF, FW.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.28, y: 0.24 },
  { role: 'DF', x: 0.28, y: 0.76 },
  { role: 'MF', x: 0.52, y: 0.32 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_END = 'end';
