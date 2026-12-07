// The players: who they are, where they stand, how they move, and the AI
// that runs the nine players the human does not control — teammates holding
// shape and supporting, opponents pressing and marking, goalkeepers guarding
// the line and diving at shots.
import {
  FORMATION, PASS_SPEED, PITCH, PLAYER_ACCEL, PLAYER_MAX_SPEED, PLAYER_RADIUS,
  POSSESSION_RADIUS, SHOT_CHARGE_SECONDS, SHOT_LIFT, SHOT_MAX_SPEED, SHOT_MIN_SPEED,
  SPRINT_MULTIPLIER, STAMINA_DRAIN_PER_SECOND, STAMINA_EXHAUSTED_BELOW, STAMINA_MAX,
  STAMINA_REGEN_PER_SECOND, STEAL_COOLDOWN_SECONDS, STEAL_RADIUS, TEAMS,
} from './config.js';
import { kickBall } from './ball.js';
import { goalMouthY } from './pitch.js';
import { range } from './rng.js';

let nextId = 1;

/** Make one player of `team` at formation slot `slot` (0 = goalkeeper). */
export function createPlayer(team, slot, rng) {
  const anchor = FORMATION[slot];
  const attack = TEAMS[team].attack;
  const fx = attack > 0 ? anchor.x : 1 - anchor.x;
  return {
    id: nextId++,
    number: slot + 1,
    team,
    role: anchor.role,
    x: PITCH.x + PITCH.width * fx,
    y: PITCH.y + PITCH.height * anchor.y,
    vx: 0,
    vy: 0,
    faceX: attack,
    faceY: 0,
    stamina: STAMINA_MAX,
    sprinting: false,
    stealCooldown: 0,
    // AI flavour: how bold this player is when shooting or dribbling.
    boldness: range(rng, 0.35, 0.9),
    homeX: PITCH.x + PITCH.width * fx,
    homeY: PITCH.y + PITCH.height * anchor.y,
  };
}

/** Both teams, five players each, lined up for kick-off. */
export function createTeams(rng) {
  const players = [];
  for (let slot = 0; slot < 5; slot += 1) players.push(createPlayer('home', slot, rng));
  for (let slot = 0; slot < 5; slot += 1) players.push(createPlayer('away', slot, rng));
  return players;
}

/** Where a player stands when the team has no ball: their anchor, shifted toward the ball. */
export function formationSpot(player, ball, teamAttacking) {
  const shift = teamAttacking ? 0.10 : -0.06;
  const bx = (ball.x - (PITCH.x + PITCH.width / 2)) / PITCH.width;
  const attack = TEAMS[player.team].attack;
  const x = player.homeX + attack * shift * PITCH.width + bx * PITCH.width * 0.22;
  const y = player.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.16;
  return {
    x: Math.max(PITCH.x + 18, Math.min(PITCH.x + PITCH.width - 18, x)),
    y: Math.max(PITCH.y + 18, Math.min(PITCH.y + PITCH.height - 18, y)),
  };
}

/** The goal a team attacks: its centre and the mouth, for aiming shots. */
export function attackGoal(team) {
  const attack = TEAMS[team].attack;
  const mouth = goalMouthY();
  return {
    x: attack > 0 ? PITCH.x + PITCH.width : PITCH.x,
    y: (mouth.top + mouth.bottom) / 2,
    top: mouth.top,
    bottom: mouth.bottom,
  };
}

function moveToward(player, tx, ty, dt, speedScale) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;
  const speed = PLAYER_MAX_SPEED * speedScale;
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  player.vx += (wantX - player.vx) * Math.min(1, (PLAYER_ACCEL / PLAYER_MAX_SPEED) * dt * 3);
  player.vy += (wantY - player.vy) * Math.min(1, (PLAYER_ACCEL / PLAYER_MAX_SPEED) * dt * 3);
  player.faceX = dx / dist;
  player.faceY = dy / dist;
}

function stepPosition(player, dt) {
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Players stay on the grass: nobody runs behind the goal line or off the pitch.
  player.x = Math.max(PITCH.x, Math.min(PITCH.x + PITCH.width, player.x));
  player.y = Math.max(PITCH.y, Math.min(PITCH.y + PITCH.height, player.y));
  // Gentle friction when nobody drives the player.
  player.vx *= Math.exp(-4 * dt);
  player.vy *= Math.exp(-4 * dt);
}

/** Human control: run, sprint and drain stamina, steer the ball when carrying it. */
export function stepControlled(player, input, dt, hasBall) {
  const wantsSprint = input.sprint && (input.moveX !== 0 || input.moveY !== 0);
  const canSprint = player.stamina > STAMINA_EXHAUSTED_BELOW;
  player.sprinting = wantsSprint && canSprint;
  if (player.sprinting) {
    player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN_PER_SECOND * dt);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN_PER_SECOND * dt);
  }
  const speed = player.sprinting ? SPRINT_MULTIPLIER : 1;
  const mx = input.moveX;
  const my = input.moveY;
  if (mx !== 0 || my !== 0) {
    player.vx += mx * PLAYER_ACCEL * speed * dt;
    player.vy += my * PLAYER_ACCEL * speed * dt;
    const sp = Math.hypot(player.vx, player.vy);
    // Dribbling with the ball is a touch slower than running free.
    const cap = PLAYER_MAX_SPEED * speed * (hasBall ? 0.92 : 1);
    if (sp > cap) {
      player.vx = (player.vx / sp) * cap;
      player.vy = (player.vy / sp) * cap;
    }
    player.faceX = mx;
    player.faceY = my;
  }
  stepPosition(player, dt);
}

/** The nearest outfield player of `team` to the ball — the one the human controls. */
export function nearestOutfield(players, team, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Pick the pass target: the teammate best aligned with the passer's facing. */
export function bestPassTarget(players, passer) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== passer.team || p === passer) continue;
    const dx = p.x - passer.x;
    const dy = p.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const align = (dx * passer.faceX + dy * passer.faceY) / dist;
    const score = align * 2 - dist / 500 + (p.role === 'FW' ? 0.25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** Pass to the best teammate, leading them by their velocity. */
export function doPass(ball, players, passer) {
  const target = bestPassTarget(players, passer);
  if (!target) return false;
  const lead = 0.25;
  kickBall(ball, passer.x, passer.y, target.x + target.vx * lead, target.y + target.vy * lead, PASS_SPEED, 12);
  ball.lastTouch = passer.team;
  return true;
}

/** Shoot at the goal the team attacks; `power` 0..1 sets speed and lift. */
export function doShoot(ball, passer, aimX, aimY, power) {
  const goal = attackGoal(passer.team);
  const tx = aimX !== null && aimX !== undefined ? aimX : goal.x;
  const ty = aimY !== null && aimY !== undefined ? aimY : goal.y;
  const speed = SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * power;
  const lift = SHOT_LIFT * power;
  kickBall(ball, passer.x, passer.y, tx, ty, speed, lift);
  ball.lastTouch = passer.team;
}

/** How charged the shot is, 0..1, from the held time. */
export function shotPower(chargeSeconds) {
  return Math.max(0.15, Math.min(1, chargeSeconds / SHOT_CHARGE_SECONDS));
}

/**
 * One AI player's decisions for a frame. `game` carries the ball, the players
 * and the clock; the human's player is left alone here.
 */
export function stepAi(player, game, dt) {
  const { ball, players, rng } = game;
  player.stealCooldown = Math.max(0, player.stealCooldown - dt);
  player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN_PER_SECOND * dt);
  const myTeamHasBall = ball.owner && ball.owner.team === player.team;
  const ballLoose = !ball.owner;

  // A goalkeeper who just caught the ball passes it out at once, never
  // dribbles upfield. (This check comes before the guard branch below.)
  if (ball.owner === player && player.role === 'GK') {
    if (doPass(ball, players, player)) game.passCount += 1;
    return;
  }

  if (player.role === 'GK') {
    // Guard the line: stand between the ball and the goal centre, dive at shots.
    // The keeper reads the ball where it is now, not where the shot will cross:
    // a well-placed shot to the far corner beats him.
    const goal = attackGoal(player.team === 'home' ? 'away' : 'home');
    const guardX = player.team === 'home' ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
    const targetY = Math.max(goal.top + 12, Math.min(goal.bottom - 12, ball.y * 0.6 + goal.y * 0.4));
    const shotComing = ballLoose && Math.abs(ball.vx) > 420
      && Math.sign(ball.vx) === (player.team === 'home' ? -1 : 1);
    moveToward(player, guardX, shotComing ? ball.y : targetY, dt, shotComing ? 1.2 : 0.9);
    stepPosition(player, dt);
    return;
  }

  if (ball.owner === player) {
    // Dribble upfield; shoot when close, pass when pressed, sprint away from a
    // presser who is about to tackle instead of running into the tackle.
    const goal = attackGoal(player.team);
    const distToGoal = Math.hypot(goal.x - player.x, goal.y - player.y);
    const presser = nearestOpponent(players, player);
    const pressed = presser && Math.hypot(presser.x - player.x, presser.y - player.y) < 70;
    if (distToGoal < 320 && player.boldness > 0.35) {
      doShoot(ball, player, goal.x, goal.y + (rng() - 0.5) * 110, 0.6 + rng() * 0.35);
      game.shotCount += 1;
      return;
    }
    if (pressed) {
      if (rng() < 0.9) {
        if (doPass(ball, players, player)) game.passCount += 1;
        return;
      }
      // Flee: run away from the presser at full sprint.
      const dx = player.x - presser.x;
      const dy = player.y - presser.y;
      const len = Math.hypot(dx, dy) || 1;
      moveToward(player, player.x + (dx / len) * 120, player.y + (dy / len) * 120, dt, 1.35);
      stepPosition(player, dt);
      return;
    }
    moveToward(player, goal.x, goal.y + (rng() - 0.5) * 60, dt, 0.9);
    stepPosition(player, dt);
    return;
  }

  if (myTeamHasBall) {
    // Support: push into space ahead of the ball.
    const spot = formationSpot(player, ball, true);
    const ahead = ball.owner.x + TEAMS[player.team].attack * 90;
    moveToward(player, (spot.x + ahead) / 2, spot.y, dt, 0.85);
    stepPosition(player, dt);
    return;
  }

  // Defending: the nearest outfielder presses the carrier, the rest mark up.
  // Defenders track back harder when the ball is near their own goal.
  const carrier = ball.owner;
  const presser = nearestOutfield(players, player.team, ball);
  const ownGoalX = player.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
  const danger = Math.max(0, 1 - Math.abs(ball.x - ownGoalX) / (PITCH.width * 0.45));
  const hustle = 0.8 + danger * 0.45;
  if (presser === player && carrier) {
    moveToward(player, carrier.x, carrier.y, dt, 1.15);
  } else if (ballLoose) {
    // Chase a loose ball when closest.
    const chaser = nearestOutfield(players, player.team, ball);
    if (chaser === player) moveToward(player, ball.x, ball.y, dt, 1.0);
    else {
      const spot = formationSpot(player, ball, false);
      moveToward(player, spot.x, spot.y, dt, hustle);
    }
  } else {
    const spot = formationSpot(player, ball, false);
    moveToward(player, spot.x, spot.y, dt, hustle);
  }
  stepPosition(player, dt);
}

/** The closest opponent to `player`. */
export function nearestOpponent(players, player) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team === player.team) continue;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/**
 * Possession and tackling, run after movement: a loose ball close to a player
 * at walking pace is theirs; an opponent close to the carrier steals it, unless
 * `canSteal` is false (kick-off protection).
 */
export function resolvePossession(ball, players, canSteal = true) {
  if (ball.owner) {
    const owner = ball.owner;
    // The ball rides just ahead of its carrier, never past the goal line.
    ball.x = Math.max(PITCH.x, Math.min(PITCH.x + PITCH.width, owner.x + owner.faceX * 20));
    ball.y = Math.max(PITCH.y, Math.min(PITCH.y + PITCH.height, owner.y + owner.faceY * 20));
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    if (!canSteal) return null;
    for (const p of players) {
      if (p.team === owner.team || p.stealCooldown > 0) continue;
      if (Math.hypot(p.x - ball.x, p.y - ball.y) < STEAL_RADIUS) {
        ball.owner = p;
        ball.lastTouch = p.team;
        p.stealCooldown = STEAL_COOLDOWN_SECONDS;
        return { stolenBy: p };
      }
    }
    return null;
  }
  // Loose ball: goalkeepers may catch a fast shot on their goal — a dive save.
  if (Math.hypot(ball.vx, ball.vy) > 340 || ball.z > 26) {
    for (const p of players) {
      if (p.role !== 'GK' || ball.z > 40) continue;
      const towardGoal = (p.team === 'home' && ball.vx < -420) || (p.team === 'away' && ball.vx > 420);
      if (!towardGoal) continue;
      if (Math.hypot(p.x - ball.x, p.y - ball.y) < 15) {
        ball.owner = p;
        ball.lastTouch = p.team;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        ball.z = 0;
        return { savedBy: p };
      }
    }
    return null;
  }
  // Otherwise the closest player inside the radius, if the ball is slow enough.
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < POSSESSION_RADIUS && d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best.team;
    return { pickedUpBy: best };
  }
  return null;
}

/** Reset every player to their kick-off spots and full stamina. */
export function resetPlayers(players) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.faceX = TEAMS[p.team].attack;
    p.faceY = 0;
    p.stamina = STAMINA_MAX;
    p.stealCooldown = 0;
  }
}
