// sim.js — the match engine of Kampung Kickoff: a 2-minute, 5-a-side game.
// One fixed timestep (1/60 s) drives players, the ball, tackles, shots, saves,
// goals and the crowd. The engine knows nothing about the canvas; draw.js reads
// this state and paints it.
(function (global) {
  'use strict';
  var KK = global.KK;
  var PITCH = KK.PITCH;
  var MATCH_SECONDS = 120;
  var GOAL_BANNER_SECONDS = 2.4;

  function makePlayer(team, slot, spot) {
    return {
      team: team,
      slot: slot,
      role: slot.role,
      number: slot.number,
      name: slot.name,
      x: spot.x,
      y: spot.y,
      vx: 0,
      vy: 0,
      facing: team.attackRight ? 0 : Math.PI,
      speed: slot.role === 'GK' ? 165 : 150,
      stamina: 100,
      sprinting: false,
      tackleCd: 0,
      shootCd: 0,
      stagger: 0,
      diveT: 0,
      diveX: 0,
      diveY: 0,
      moveTarget: null,
      moveT: 0,
    };
  }

  function createMatch(seed) {
    var rng = KK.makeRng(seed || 7);
    var players = [];
    KK.TEAM_DEFS.forEach(function (team) {
      team.lineup.forEach(function (slot) {
        players.push(makePlayer(team, slot, KK.kickoffSpot(team, slot)));
      });
    });
    var match = {
      rng: rng,
      seed: seed || 7,
      state: 'title', // title | play | goal | fulltime
      clock: MATCH_SECONDS,
      score: { strikers: 0, blues: 0 },
      players: players,
      ball: { x: PITCH.midX, y: PITCH.midY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null, loose: true, trail: [] },
      controlled: null,
      stats: {
        shots: { strikers: 0, blues: 0 },
        passes: {
          strikers: { attempted: 0, completed: 0 },
          blues: { attempted: 0, completed: 0 },
        },
        saves: { strikers: 0, blues: 0 },
      },
      goalBanner: 0,
      lastScorer: null,
      lastGoalTeam: null,
      confetti: [],
      floaters: [],
      shake: 0,
      netRipple: 0,
      switchHold: 0,
      crowd: 0.25,
      whistle: 0,
      message: '',
      events: [],
    };
    resetKickoff(match, 'strikers');
    pickControlled(match);
    return match;
  }

  function teamOf(match, id) {
    return id === 'strikers' ? KK.TEAM_DEFS[0] : KK.TEAM_DEFS[1];
  }

  function teamPlayers(match, id) {
    return match.players.filter(function (p) { return p.team.id === id; });
  }

  function goalXFor(team) {
    return team.attackRight ? PITCH.right : PITCH.left;
  }

  function resetKickoff(match, kickingTeamId) {
    match.players.forEach(function (p) {
      var spot = KK.kickoffSpot(p.team, p.slot);
      p.x = spot.x;
      p.y = spot.y;
      p.vx = 0;
      p.vy = 0;
      p.stagger = 0;
      p.diveT = 0;
      p.moveTarget = null;
    });
    var ball = match.ball;
    ball.x = PITCH.midX;
    ball.y = PITCH.midY;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.loose = true;
    ball.owner = null;
    var kickers = teamPlayers(match, kickingTeamId);
    var forward = kickers[3]; // the first forward takes the kickoff
    forward.x = PITCH.midX - (forward.team.attackRight ? 26 : -26);
    forward.y = PITCH.midY + 6;
    ball.owner = forward;
    ball.lastTouch = forward;
    pickControlled(match);
  }

  function pickControlled(match) {
    // The human plays the outfield Striker closest to the ball.
    var best = null;
    var bestD = Infinity;
    teamPlayers(match, 'strikers').forEach(function (p) {
      if (p.role === 'GK') return;
      var d = KK.dist(p.x, p.y, match.ball.x, match.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    });
    match.controlled = best;
  }

  function moveToward(p, tx, ty, speed, dt) {
    var dx = tx - p.x;
    var dy = ty - p.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 2) { p.vx *= 0.8; p.vy *= 0.8; return; }
    var sp = Math.min(speed, d * 6);
    p.vx = (dx / d) * sp;
    p.vy = (dy / d) * sp;
    p.facing = Math.atan2(dy, dx);
  }

  function integrate(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = KK.clamp(p.x, PITCH.left - 30, PITCH.right + 30);
    p.y = KK.clamp(p.y, PITCH.top - 26, PITCH.bottom + 26);
  }

  function nearestTo(list, x, y) {
    var best = null;
    var bestD = Infinity;
    list.forEach(function (p) {
      var d = KK.dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    });
    return best;
  }

  function goalMouthTarget(match, team, rng) {
    var gx = goalXFor(team);
    var post = rng() < 0.5 ? PITCH.goalTop + 14 : PITCH.goalBottom - 14;
    var y = KK.lerp(PITCH.midY, post, 0.55 + rng() * 0.45);
    return { x: gx, y: y };
  }

  function shoot(match, shooter) {
    if (shooter.shootCd > 0) return;
    shooter.shootCd = 0.7;
    var team = shooter.team;
    var target = goalMouthTarget(match, team, match.rng);
    var d = KK.dist(shooter.x, shooter.y, target.x, target.y);
    var speed = 700 + match.rng() * 110;
    match.ball.vx = ((target.x - shooter.x) / d) * speed;
    match.ball.vy = ((target.y - shooter.y) / d) * speed;
    match.ball.vz = 90 + match.rng() * 130;
    match.ball.owner = null;
    match.ball.loose = true;
    match.ball.lastTouch = shooter;
    match.stats.shots[team.id]++;
    match.floaters.push({ x: shooter.x, y: shooter.y - 42, text: 'SHOT!', life: 1 });
    match.events.push({ type: 'shot', team: team.id, t: MATCH_SECONDS - match.clock });
    if (match.controlled === shooter) match.controlled = null;
  }

  function passBall(match, passer, receiver) {
    var leadX = receiver.x + receiver.vx * 0.25;
    var leadY = receiver.y + receiver.vy * 0.25;
    var d = KK.dist(passer.x, passer.y, leadX, leadY);
    var speed = KK.clamp(d * 2.6, 300, 560);
    match.ball.vx = ((leadX - passer.x) / d) * speed;
    match.ball.vy = ((leadY - passer.y) / d) * speed;
    match.ball.vz = 26;
    match.ball.owner = null;
    match.ball.loose = true;
    match.ball.lastTouch = passer;
    match.stats.passes[passer.team.id].attempted++;
    match.ball.intended = receiver;
    match.events.push({ type: 'pass', team: passer.team.id, t: MATCH_SECONDS - match.clock });
  }

  function choosePassTarget(match, passer) {
    var mates = teamPlayers(match, passer.team.id).filter(function (p) { return p !== passer; });
    var gx = goalXFor(passer.team);
    var best = null;
    var bestScore = -Infinity;
    mates.forEach(function (m) {
      var forward = passer.team.attackRight ? m.x - passer.x : passer.x - m.x;
      var nearestFoe = nearestTo(teamPlayers(match, passer.team.id === 'strikers' ? 'blues' : 'strikers'), m.x, m.y);
      var openness = KK.dist(m.x, m.y, nearestFoe.x, nearestFoe.y);
      var score = forward * 1.4 + openness * 1.1 - KK.dist(passer.x, passer.y, m.x, m.y) * 0.35;
      if (score > bestScore) { bestScore = score; best = m; }
    });
    return best;
  }

  // Through-ball: lead the best forward runner by velocity x 0.6, aim the pass
  // ahead of them toward goal, and hit it harder than a normal pass (640).
  function throughBall(match, passer) {
    var mates = teamPlayers(match, passer.team.id).filter(function (p) { return p !== passer && p.role !== 'GK'; });
    var gx = goalXFor(passer.team);
    var best = null;
    var bestScore = -Infinity;
    mates.forEach(function (m) {
      var forward = passer.team.attackRight ? m.x - passer.x : passer.x - m.x;
      var score = forward * 1.4 - KK.dist(passer.x, passer.y, m.x, m.y) * 0.3;
      if (score > bestScore) { bestScore = score; best = m; }
    });
    if (!best) return;
    var leadX = best.x + best.vx * 0.6;
    var leadY = best.y + best.vy * 0.6;
    var ax = KK.lerp(leadX, gx, 0.35);
    var ay = KK.lerp(leadY, PITCH.midY, 0.35);
    var d = KK.dist(passer.x, passer.y, ax, ay);
    if (d < 4) return;
    match.ball.vx = ((ax - passer.x) / d) * 640;
    match.ball.vy = ((ay - passer.y) / d) * 640;
    match.ball.vz = 20;
    match.ball.owner = null;
    match.ball.loose = true;
    match.ball.lastTouch = passer;
    match.ball.intended = best;
    match.stats.passes[passer.team.id].attempted++;
    match.events.push({ type: 'through', team: passer.team.id, t: MATCH_SECONDS - match.clock });
    if (match.controlled === passer) match.controlled = null;
  }

  // Manual switch: cycle the controlled player among the Strikers' outfielders.
  function cycleControlled(match) {
    var outfield = teamPlayers(match, 'strikers').filter(function (p) { return p.role !== 'GK'; });
    if (!outfield.length) return;
    var idx = outfield.indexOf(match.controlled);
    match.controlled = outfield[(idx + 1) % outfield.length];
    match.switchHold = 2; // hold off the auto-switch while the player takes over
  }

  function burstConfetti(match, x, y) {
    var colors = ['#ffd23e', '#ff7a1a', '#2b6cff', '#ff4d6d', '#7CFC9A', '#ffffff'];
    for (var i = 0; i < 130; i++) {
      var a = match.rng() * Math.PI * 2;
      var sp = 60 + match.rng() * 260;
      match.confetti.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160,
        color: colors[i % colors.length],
        life: 1.4 + match.rng() * 1.2,
        size: 3 + match.rng() * 4,
      });
    }
  }

  function onGoal(match, scoringTeam) {
    match.score[scoringTeam.id]++;
    match.lastGoalTeam = scoringTeam;
    match.lastScorer = match.ball.lastTouch;
    match.state = 'goal';
    match.goalBanner = GOAL_BANNER_SECONDS;
    match.crowd = 1;
    match.shake = 12;
    match.netRipple = 1.4;
    var gx = goalXFor(scoringTeam);
    // Burst just inside the goal so the confetti stays on screen.
    burstConfetti(match, gx + (scoringTeam.attackRight ? -60 : 60), PITCH.midY);
    match.events.push({ type: 'goal', team: scoringTeam.id, t: MATCH_SECONDS - match.clock });
  }

  function updateConfetti(match, dt) {
    for (var i = match.confetti.length - 1; i >= 0; i--) {
      var c = match.confetti[i];
      c.vy += 420 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.life -= dt;
      if (c.life <= 0 || c.y > 600) match.confetti.splice(i, 1);
    }
    match.crowd = Math.max(0.25, match.crowd - dt * 0.25);
  }

  function updateBall(match, dt) {
    var b = match.ball;
    // Motion trail: the last 6 ground positions, newest last.
    b.trail.push({ x: b.x, y: b.y });
    if (b.trail.length > 6) b.trail.shift();
    if (b.owner) {
      var o = b.owner;
      b.x = o.x + Math.cos(o.facing) * 15;
      b.y = o.y + Math.sin(o.facing) * 15;
      b.z = 0;
      return;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    if (b.z > 0) b.vz -= 620 * dt;
    else { b.z = 0; if (b.vz < 0) b.vz = 0; }
    var fr = b.z > 0 ? 0.995 : 0.982;
    b.vx *= fr;
    b.vy *= fr;
    if (Math.abs(b.vx) < 4) b.vx = 0;
    if (Math.abs(b.vy) < 4) b.vy = 0;

    // Sidelines and the goal line outside the mouth: the ball stays in play.
    if (b.y < PITCH.top) { b.y = PITCH.top; b.vy = Math.abs(b.vy) * 0.6; }
    if (b.y > PITCH.bottom) { b.y = PITCH.bottom; b.vy = -Math.abs(b.vy) * 0.6; }
    var inMouth = b.y > PITCH.goalTop && b.y < PITCH.goalBottom && b.z < 26;
    if (match.state !== 'play') inMouth = false;
    if (b.x < PITCH.left) {
      if (inMouth) { onGoal(match, KK.TEAM_DEFS[1]); return; }
      b.x = PITCH.left; b.vx = Math.abs(b.vx) * 0.6;
    }
    if (b.x > PITCH.right) {
      if (inMouth) { onGoal(match, KK.TEAM_DEFS[0]); return; }
      b.x = PITCH.right; b.vx = -Math.abs(b.vx) * 0.6;
    }

    // A loose ball is collected by the first player close enough to trap it.
    if (b.loose) {
      var speed = Math.hypot(b.vx, b.vy);
      var taker = null;
      var bestD = Infinity;
      match.players.forEach(function (p) {
        if (p.stagger > 0) return;
        var d = KK.dist(p.x, p.y, b.x, b.y);
        if (d < bestD) { bestD = d; taker = p; }
      });
      var trapR = speed > 420 ? 13 : 20;
      if (taker === b.intended) trapR = 26; // the intended receiver traps a pass cleanly
      if (taker && bestD < trapR) {
        b.owner = taker;
        b.loose = false;
        b.vx = 0; b.vy = 0; b.vz = 0;
        if (b.intended === taker) match.stats.passes[taker.team.id].completed++;
        b.intended = null;
        if (taker.team.id === 'strikers' && taker.role !== 'GK') pickControlled(match);
      }
    }
  }

  function updateGoalkeeper(match, gk, dt) {
    var b = match.ball;
    // Our own goal is the one we defend: the opposite of the goal we attack.
    var ownGoalX = gk.team.attackRight ? PITCH.left : PITCH.right;
    var attacking = b.owner && b.owner.team.id !== gk.team.id;
    var shotComing = !b.owner && Math.hypot(b.vx, b.vy) > 380;
    var headingHere = false;
    if (shotComing) {
      var toGoal = gk.team.attackRight ? b.vx < 0 : b.vx > 0;
      headingHere = toGoal;
    }
    if ((attacking || headingHere) && Math.abs(b.x - ownGoalX) < 300) {
      // Dive: sprint at the ball's line and stretch for it.
      var ix = ownGoalX + (gk.team.attackRight ? 14 : -14);
      var iy = KK.clamp(b.y, PITCH.goalTop - 6, PITCH.goalBottom + 6);
      moveToward(gk, ix, iy, 300, dt);
      if (KK.dist(gk.x, gk.y, b.x, b.y) < 24 && !b.owner) {
        // Save! Parry the ball away from the goal.
        var away = gk.team.attackRight ? 1 : -1;
        b.vx = away * (260 + match.rng() * 120);
        b.vy = (match.rng() - 0.5) * 420;
        b.vz = 60;
        b.loose = true;
        match.stats.saves[gk.team.id]++;
        match.floaters.push({ x: gk.x, y: gk.y - 42, text: 'SAVE!', life: 1 });
        match.crowd = Math.max(match.crowd, 0.8);
        match.events.push({ type: 'save', team: gk.team.id, t: MATCH_SECONDS - match.clock });
        gk.diveT = 0.5;
      }
      return;
    }
    var anchor = KK.anchorFor(gk.team, gk.slot, b.x, b.y);
    moveToward(gk, anchor.x, anchor.y, gk.speed, dt);
  }

  function updateOutfieldAI(match, p, dt) {
    var b = match.ball;
    var foes = teamPlayers(match, p.team.id === 'strikers' ? 'blues' : 'strikers');
    var mates = teamPlayers(match, p.team.id);
    var myTeamHasIt = b.owner && b.owner.team.id === p.team.id;
    var iAmCarrier = b.owner === p;

    if (iAmCarrier) {
      if (p.team.id === 'blues') {
        // Blue carrier: dribble at goal, shoot once in range.
        var gx = goalXFor(p.team);
        var dGoal = KK.dist(p.x, p.y, gx, PITCH.midY);
        var presser = nearestTo(foes, p.x, p.y);
        var pressed = KK.dist(p.x, p.y, presser.x, presser.y) < 34;
        if (dGoal < 250 || (dGoal < 330 && match.rng() < 0.02)) {
          shoot(match, p);
          return;
        }
        if (pressed && match.rng() < 0.03) {
          var target = choosePassTarget(match, p);
          if (target) { passBall(match, p, target); return; }
        }
        moveToward(p, gx, PITCH.midY + (match.rng() - 0.5) * 90, p.speed * 0.97, dt);
      }
      return; // human carrier is driven by input
    }

    if (b.loose) {
      // The intended receiver of a pass always goes for it; otherwise the
      // closest teammate chases a loose ball.
      if (b.intended === p) {
        moveToward(p, b.x, b.y, p.speed * 1.05, dt);
        return;
      }
      var closestMate = nearestTo(mates, b.x, b.y);
      if (closestMate === p) {
        moveToward(p, b.x, b.y, p.speed * 1.05, dt);
        return;
      }
    } else if (!myTeamHasIt) {
      var carrier = b.owner;
      var closestFoe = nearestTo(foes, carrier.x, carrier.y);
      if (closestFoe === p) {
        // Press the carrier, then try to win the ball.
        moveToward(p, carrier.x, carrier.y, p.speed * 1.08, dt);
        if (KK.dist(p.x, p.y, carrier.x, carrier.y) < 17 && p.tackleCd <= 0) {
          p.tackleCd = 1.2;
          if (match.rng() < 0.45) {
            carrier.stagger = 0.45;
            b.owner = null;
            b.loose = true;
            b.vx = (match.rng() - 0.5) * 220;
            b.vy = (match.rng() - 0.5) * 220;
            b.vz = 20;
            match.events.push({ type: 'tackle', team: p.team.id, t: MATCH_SECONDS - match.clock });
          }
        }
        return;
      }
      // Cut the passing lane: stand between carrier and the goal.
      var gx2 = goalXFor(p.team);
      moveToward(p, KK.lerp(carrier.x, gx2, 0.35), KK.lerp(carrier.y, PITCH.midY, 0.35), p.speed * 0.9, dt);
      return;
    }

    // Our team has it: spread out, offer a passing option.
    var anchor = KK.anchorFor(p.team, p.slot, b.x, b.y);
    moveToward(p, anchor.x, anchor.y, p.speed * 0.85, dt);
  }

  function updateHuman(match, p, input, dt) {
    if (!p) return;
    var b = match.ball;
    if (input.switch) {
      input.switch = false;
      cycleControlled(match);
      p = match.controlled;
      b = match.ball;
    }
    var mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    var my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (input.moveTarget) {
      var d = KK.dist(p.x, p.y, input.moveTarget.x, input.moveTarget.y);
      if (d > 10) {
        moveToward(p, input.moveTarget.x, input.moveTarget.y, p.speed * 0.95, dt);
      }
    } else if (mx !== 0 || my !== 0) {
      var len = Math.hypot(mx, my);
      p.facing = Math.atan2(my / len, mx / len);
      var wantSprint = input.sprint && p.stamina > 1;
      var speed = p.speed * (wantSprint ? 1.42 : 1);
      if (p.stamina < 20) speed = p.speed * 0.82;
      p.sprinting = wantSprint;
      p.vx = (mx / len) * speed;
      p.vy = (my / len) * speed;
      if (wantSprint) p.stamina = Math.max(0, p.stamina - 30 * dt);
    } else {
      p.vx *= 0.86;
      p.vy *= 0.86;
      p.sprinting = false;
    }
    p.stamina = Math.min(100, p.stamina + (p.sprinting ? 0 : 13 * dt));

    if (b.owner === p) {
      if (input.through) {
        input.through = false;
        throughBall(match, p);
      } else if (input.pass) {
        input.pass = false;
        var target = input.passTarget || choosePassTarget(match, p);
        if (target) passBall(match, p, target);
      } else if (input.shoot) {
        input.shoot = false;
        shoot(match, p);
      }
    }
  }

  function update(match, input, dt) {
    updateConfetti(match, dt);
    // Feel timers decay in every state so a goal banner still shakes and ripples.
    if (match.shake > 0) match.shake = Math.max(0, match.shake - dt * 16);
    if (match.netRipple > 0) match.netRipple = Math.max(0, match.netRipple - dt * 1.1);
    if (match.switchHold > 0) match.switchHold -= dt;
    for (var fi = match.floaters.length - 1; fi >= 0; fi--) {
      match.floaters[fi].life -= dt * 0.9;
      if (match.floaters[fi].life <= 0) match.floaters.splice(fi, 1);
    }
    if (match.state === 'goal') {
      match.goalBanner -= dt;
      match.players.forEach(function (p) { integrate(p, dt); });
      updateBall(match, dt);
      if (match.goalBanner <= 0) {
        match.state = 'play';
        var conceded = match.lastGoalTeam.id === 'strikers' ? 'blues' : 'strikers';
        resetKickoff(match, conceded);
      }
      return;
    }
    if (match.state !== 'play') return;

    match.clock -= dt;
    if (match.clock <= 0) {
      match.clock = 0;
      match.state = 'fulltime';
      match.whistle = 1;
      match.crowd = 0.9;
      match.events.push({ type: 'fulltime', team: '', t: MATCH_SECONDS });
      return;
    }

    match.players.forEach(function (p) {
      if (p.tackleCd > 0) p.tackleCd -= dt;
      if (p.shootCd > 0) p.shootCd -= dt;
      if (p.stagger > 0) { p.stagger -= dt; p.vx *= 0.7; p.vy *= 0.7; }
      if (p.diveT > 0) p.diveT -= dt;
    });

    var human = match.controlled;
    match.players.forEach(function (p) {
      if (p.stagger > 0) { integrate(p, dt); return; }
      if (p === human && match.ball.owner !== p && match.ball.loose) {
        // Human chases a loose ball with the keys; AI takes over off the ball.
      }
      if (p === human && (input.up || input.down || input.left || input.right || input.moveTarget)) {
        updateHuman(match, p, input, dt);
      } else if (p.role === 'GK') {
        updateGoalkeeper(match, p, dt);
      } else if (p === human) {
        updateHuman(match, p, input, dt);
      } else {
        updateOutfieldAI(match, p, dt);
      }
      integrate(p, dt);
    });

    // The human's controlled player follows the ball when play moves on,
    // unless they just switched manually (switchHold).
    if (match.switchHold <= 0) {
      if (match.ball.owner && match.ball.owner.team.id === 'blues') pickControlled(match);
      if (!match.ball.owner) pickControlled(match);
    }
    updateBall(match, dt);
  }

  function startMatch(match) {
    match.state = 'play';
    match.whistle = 0.4;
  }

  function clockText(match) {
    var s = Math.max(0, Math.ceil(match.clock));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' + m : '' + m) + ':' + (r < 10 ? '0' + r : '' + r);
  }

  KK.createMatch = createMatch;
  KK.resetKickoff = resetKickoff;
  KK.updateMatch = update;
  KK.startMatch = startMatch;
  KK.clockText = clockText;
  KK.MATCH_SECONDS = MATCH_SECONDS;
  KK.teamPlayers = teamPlayers;
  KK.goalXFor = goalXFor;
  KK.shoot = shoot;
  KK.throughBall = throughBall;
  KK.cycleControlled = cycleControlled;
  KK.burstConfetti = burstConfetti;
  KK.passBall = passBall;
  KK.choosePassTarget = choosePassTarget;
})(typeof window !== 'undefined' ? window : globalThis);
