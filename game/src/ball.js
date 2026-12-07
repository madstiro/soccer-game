// The ball: position, velocity and height. A shot lifts the ball into the
// air (z), gravity brings it back down, and the shadow stays on the grass so
// the height reads at a glance. The trail makes a fast ball read at speed.
import { BALL_FRICTION, BALL_GRAVITY, BALL_RADIUS, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    owner: null, // the player carrying it, or null when loose
    lastTouch: null, // the team that last touched it, for restarts
    trail: [], // recent ground positions, newest first
  };
}

/** Place the ball at the centre spot, still. */
export function resetBall(ball) {
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.trail.length = 0;
}

/** Kick the ball from (x, y) toward (tx, ty) at `speed`, with a vertical lift. */
export function kickBall(ball, x, y, tx, ty, speed, lift) {
  const dx = tx - x;
  const dy = ty - y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.x = x;
  ball.y = y;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0.1);
}

/** Step the loose ball: friction, gravity, and the trail of where it has been. */
export function stepBall(ball, dt) {
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL_GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.pop();
}

/** The ball's speed along the ground. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export { BALL_RADIUS };
