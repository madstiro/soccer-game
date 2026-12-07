// The match: the clock, the score, kick-offs, goals, restarts and full time.
// One `step` moves the whole game forward; the renderer only reads the state.
import {
  GOAL_CELEBRATION_SECONDS, MATCH_SECONDS, PITCH, RESTART_PAUSE_SECONDS,
  SCREEN_END, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, TEAMS,
} from './config.js';
import { createBall, resetBall, stepBall } from './ball.js';
import {
  createTeams, doPass, doShoot, nearestOutfield, resetPlayers, resolvePossession,
  shotPower, stepAi, stepControlled,
} from './players.js';
import { inGoalMouth } from './pitch.js';
import { makeRng } from './rng.js';

export function createMatch(seed) {
  const rng = makeRng(seed);
  const players = createTeams(rng);
  const ball = createBall();
  return {
    seed,
    rng,
    players,
    ball,
    screen: SCREEN_TITLE,
    clock: MATCH_SECONDS,
    scoreHome: 0,
    scoreAway: 0,
    controlledId: null,
    goalScorer: null, // 'home' | 'away' during a celebration
    celebration: 0,
    restartPause: 0,
    restartReason: '',
    protection: 0, // seconds after a kick-off during which nobody can be tackled
    message: '',
    messageTimer: 0,
    shotCount: 0,
    passCount: 0,
    saves: 0,
    events: [], // { type, team, at } for the end screen
  };
}

/** Back to kick-off spots after a goal or a restart. */
export function resetForKickoff(match, kickoffTeam) {
  resetPlayers(match.players);
  resetBall(match.ball);
  // The kick-off team's forward starts on the ball.
  const forward = match.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  if (forward) {
    forward.x = PITCH.x + PITCH.width / 2 - TEAMS[kickoffTeam].attack * 24;
    forward.y = PITCH.y + PITCH.height / 2;
    match.ball.owner = forward;
    match.ball.lastTouch = kickoffTeam;
  }
  match.controlledId = null;
  match.protection = 1.5;
}

function switchControl(match) {
  if (match.ball.owner && match.ball.owner.team === 'home') {
    match.controlledId = match.ball.owner.id;
    return;
  }
  const nearest = nearestOutfield(match.players, 'home', match.ball);
  match.controlledId = nearest ? nearest.id : null;
}

function controlledPlayer(match) {
  return match.players.find((p) => p.id === match.controlledId) ?? null;
}

/** A goal was scored by `team`: update the score, start the celebration. */
function onGoal(match, team) {
  if (team === 'home') match.scoreHome += 1;
  else match.scoreAway += 1;
  match.goalScorer = team;
  match.celebration = GOAL_CELEBRATION_SECONDS;
  match.screen = SCREEN_GOAL;
  match.events.push({ type: 'goal', team, at: MATCH_SECONDS - match.clock });
}

/** The ball left the pitch without a goal: a kick-in or goal kick. */
function onOutOfBounds(match) {
  const ball = match.ball;
  const conceding = ball.lastTouch;
  const restartTeam = conceding === 'home' ? 'away' : 'home';
  const crossedGoalLine = ball.x < PITCH.x || ball.x > PITCH.x + PITCH.width;
  if (crossedGoalLine) {
    // Goal kick: the defending goalkeeper takes it.
    const gk = match.players.find((p) => p.team === restartTeam && p.role === 'GK');
    match.ball.x = gk.x + TEAMS[restartTeam].attack * 30;
    match.ball.y = gk.y;
    match.ball.z = 0;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.vz = 0;
    match.ball.owner = gk;
    match.ball.lastTouch = restartTeam;
    match.restartReason = 'GOAL KICK';
  } else {
    // Kick-in from the touchline, given to the team that did not touch it last.
    const y = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.height - 20, ball.y));
    const x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.width - 20, ball.x));
    match.ball.x = x;
    match.ball.y = y;
    match.ball.z = 0;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.vz = 0;
    const taker = nearestOutfield(match.players, restartTeam, match.ball);
    if (taker) {
      taker.x = x;
      taker.y = y;
      match.ball.owner = taker;
      match.ball.lastTouch = restartTeam;
    }
    match.restartReason = 'KICK-IN';
  }
  match.restartPause = RESTART_PAUSE_SECONDS;
  match.message = match.restartReason;
  match.messageTimer = RESTART_PAUSE_SECONDS;
}

/** Start the match from the title screen. */
export function kickOff(match) {
  resetForKickoff(match, 'home');
  match.clock = MATCH_SECONDS;
  match.scoreHome = 0;
  match.scoreAway = 0;
  match.saves = 0;
  match.events.length = 0;
  match.screen = SCREEN_PLAY;
  match.message = 'KICK-OFF!';
  match.messageTimer = 1.2;
}

/** Step the whole match one frame. `input` is the keyboard/mouse state. */
export function stepMatch(match, input, dt) {
  if (match.messageTimer > 0) match.messageTimer -= dt;

  if (match.screen === SCREEN_TITLE) {
    if (input.anyPressed) kickOff(match);
    return;
  }
  if (match.screen === SCREEN_END) {
    if (input.keys.has('r') || input.keys.has('R') || input.anyPressed) {
      match.screen = SCREEN_TITLE;
    }
    return;
  }
  if (match.screen === SCREEN_GOAL) {
    match.celebration -= dt;
    // The crowd keeps bouncing; the players stand and watch.
    if (match.celebration <= 0) {
      const conceding = match.goalScorer === 'home' ? 'away' : 'home';
      resetForKickoff(match, conceding);
      match.screen = SCREEN_PLAY;
      match.goalScorer = null;
      match.message = 'KICK-OFF';
      match.messageTimer = 1;
    }
    return;
  }

  // SCREEN_PLAY
  if (match.restartPause > 0) {
    match.restartPause -= dt;
    return;
  }
  if (match.protection > 0) match.protection -= dt;
  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    match.screen = SCREEN_END;
    match.events.push({ type: 'fulltime', team: null, at: MATCH_SECONDS });
    return;
  }

  switchControl(match);
  const controlled = controlledPlayer(match);

  // Human input on the ball carrier.
  if (controlled && match.ball.owner === controlled) {
    if (input.passPressed) {
      if (doPass(match.ball, match.players, controlled)) match.passCount += 1;
    }
    // A pass in this same frame gave the ball away: only shoot while still carrying it.
    if (input.shootReleased && match.ball.owner === controlled) {
      const power = shotPower(input.shootCharge);
      // Aim at the goal, biased toward where the mouse points vertically.
      // Harder shots are less accurate: the ball can drift off the aim point.
      const mouseBias = Math.max(-1, Math.min(1, (input.mouseY - (PITCH.y + PITCH.height / 2)) / (PITCH.height / 2)));
      const aimGoalY = (PITCH.y + PITCH.height / 2) + mouseBias * (PITCH.goalMouth / 2 - 18);
      const aimError = (match.rng() - 0.5) * 70 * power;
      doShoot(match.ball, controlled, PITCH.x + PITCH.width, aimGoalY + aimError, power);
      match.shotCount += 1;
    }
  }

  // Move everyone.
  for (const p of match.players) {
    if (p.id === match.controlledId) stepControlled(p, input, dt, match.ball.owner === p);
    else stepAi(p, match, dt);
  }

  // The ball follows its owner, or flies free.
  if (match.ball.owner) {
    const outcome = resolvePossession(match.ball, match.players, match.protection <= 0);
    if (outcome && outcome.savedBy) match.saves += 1;
  } else {
    stepBall(match.ball, dt);
    const outcome = resolvePossession(match.ball, match.players, match.protection <= 0);
    if (outcome && outcome.savedBy) match.saves += 1;
    // Goal? The ball crossed the line inside the mouth and under the bar.
    const ball = match.ball;
    if (ball.z < PITCH.crossbar) {
      if (ball.x < PITCH.x - 4 && inGoalMouth(ball.y)) {
        onGoal(match, 'away');
        return;
      }
      if (ball.x > PITCH.x + PITCH.width + 4 && inGoalMouth(ball.y)) {
        onGoal(match, 'home');
        return;
      }
    }
    // Out of bounds anywhere else: restart.
    if (
      ball.x < PITCH.x - PITCH.goalDepth - 6 ||
      ball.x > PITCH.x + PITCH.width + PITCH.goalDepth + 6 ||
      ball.y < PITCH.y - 6 ||
      ball.y > PITCH.y + PITCH.height + 6
    ) {
      onOutOfBounds(match);
    }
  }
}
