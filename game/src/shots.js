// The staged screenshot scenes behind ?shot=start|play|goal|end. Each one
// plays the real rules forward from a fresh match for a fixed stretch, steered
// by a simple autopilot (chase the ball, dribble upfield, shoot in range), so
// the frame is what a real game looks like and the same seed always gives the
// same frame.
import { MATCH_SECONDS, PITCH, SCREEN_END, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, TEAMS } from './config.js';
import { burstConfetti, exciteCrowd, stepCrowd } from './crowd.js';
import { updateShotInput } from './input.js';
import { kickOff, stepMatch } from './match.js';
import { doShoot, nearestOpponent } from './players.js';

const DT = 1 / 60;

/** Drive the controlled player like a simple human: chase, dribble, shoot. */
function autopilotInput(match, input, charge) {
  const controlled = match.players.find((p) => p.id === match.controlledId);
  const ball = match.ball;
  input.keys.delete('k');
  input.keys.delete('K');
  input.mouseDown = false;
  input.passPressed = false;
  if (!controlled) return;
  const goal = { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height / 2 };
  const distToGoal = Math.hypot(goal.x - controlled.x, goal.y - controlled.y);
  // Aim at the corner farthest from the keeper, so the shot has to beat him.
  const keeper = match.players.find((p) => p.team === 'away' && p.role === 'GK');
  const keeperY = keeper ? keeper.y : goal.y;
  input.mouseY = keeperY < goal.y ? PITCH.y + PITCH.height : PITCH.y;
  let tx;
  let ty;
  if (ball.owner === controlled) {
    // Once the shot is charging, commit to it; otherwise pass out of trouble
    // only when a defender is right ahead of us — a chaser behind the ball
    // carrier cannot catch a sprinting dribble, so we run past those.
    const presser = nearestOpponent(match.players, controlled);
    const pressed = presser
      && Math.hypot(presser.x - controlled.x, presser.y - controlled.y) < 48
      && presser.x > controlled.x + 10;
    if (pressed && charge.held === 0) {
      input.passPressed = true;
      input.moveX = 0;
      input.moveY = 0;
      input.sprint = false;
      return;
    }
    // Dribble to a spot in front of the goal, charging the shot as we close in.
    tx = goal.x - 220;
    ty = goal.y;
    if (distToGoal < 280) {
      // In range: hold the shot most of the way while still dribbling, then let go.
      if (charge.held < 0.45) {
        charge.held += DT;
        input.keys.add('k');
      } else {
        charge.held = 0;
      }
    }
  } else if (ball.owner && ball.owner.team === 'home') {
    // A teammate has it: get open ahead of the ball.
    tx = ball.x + 140;
    ty = ball.y;
  } else {
    tx = ball.x;
    ty = ball.y;
  }
  const dx = tx - controlled.x;
  const dy = ty - controlled.y;
  const len = Math.hypot(dx, dy) || 1;
  input.moveX = dx / len;
  input.moveY = dy / len;
  input.sprint = distToGoal > 200;
}

/** Run the match forward `seconds` with the autopilot, stopping early on `stop`. */
function runAutopilot(match, input, seconds, stop) {
  const charge = { held: 0 };
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    autopilotInput(match, input, charge);
    updateShotInput(input, DT);
    stepMatch(match, input, DT);
    input.passPressed = false;
    input.shootReleased = false;
    input.anyPressed = false;
    if (stop && stop(match)) break;
  }
}

/**
 * Set `match` and `crowd` to the named scene (start, play, goal or end) and
 * return the screen to draw over it.
 */
export function stageShot(name, match, crowd, input) {
  if (name === 'play') {
    kickOff(match);
    // Play until the Strikers score, then a little more, so the frame shows a
    // live match with a goal on the board; give up after 45 seconds of play.
    runAutopilot(match, input, 45, (m) => m.scoreHome > 0 && m.screen === SCREEN_PLAY && m.clock < MATCH_SECONDS - 8);
    if (match.screen === SCREEN_GOAL) {
      runAutopilot(match, input, 6, (m) => m.screen === SCREEN_PLAY);
    }
    return SCREEN_PLAY;
  }
  if (name === 'goal') {
    kickOff(match);
    // Play until the Strikers score; if the autopilot cannot find the net in
    // 60 seconds, stage a real shot from the edge of the box instead.
    runAutopilot(match, input, 60, (m) => m.screen === SCREEN_GOAL);
    if (match.screen !== SCREEN_GOAL) {
      // The autopilot could not find the net: stage a real close-range shot
      // instead, and retry at the other corner if the keeper saves it.
      const striker = match.players.find((p) => p.team === 'home' && p.role === 'FW');
      const ball = match.ball;
      const centreY = PITCH.y + PITCH.height / 2;
      for (let attempt = 0; attempt < 5 && match.screen !== SCREEN_GOAL; attempt += 1) {
        const aimY = attempt % 2 === 0 ? centreY - 62 : centreY + 62;
        striker.x = PITCH.x + PITCH.width - 150;
        striker.y = centreY + (attempt % 2 === 0 ? 30 : -30);
        ball.owner = null;
        ball.x = striker.x;
        ball.y = striker.y;
        ball.z = 0;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        doShoot(ball, striker, PITCH.x + PITCH.width, aimY, 0.95);
        runAutopilot(match, input, 2, (m) => m.screen === SCREEN_GOAL);
      }
    }
    if (match.screen === SCREEN_GOAL) {
      exciteCrowd(crowd, 1);
      burstConfetti(crowd, match.rng);
      // A second into the celebration: banner up, confetti falling.
      for (let i = 0; i < 60; i += 1) {
        stepCrowd(crowd, DT);
        match.celebration -= DT;
      }
    }
    return match.screen;
  }
  if (name === 'end') {
    kickOff(match);
    // The whole match, however many goals and celebrations it takes.
    runAutopilot(match, input, 600, (m) => m.screen === SCREEN_END);
    return match.screen;
  }
  // start: the title screen over the lined-up teams.
  match.screen = SCREEN_TITLE;
  return SCREEN_TITLE;
}

export { SCREEN_END, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, TEAMS };
