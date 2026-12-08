// kickoff.js — boots Kampung Kickoff: keyboard and mouse input, the fixed-step
// game loop, sound cues on match events, and the ?shot= poses the screenshots
// use (title, live play, goal moment, full time) so every shot is a real render
// of the game's own code at a chosen moment.
(function (global) {
  'use strict';
  var KK = global.KK;
  var PITCH = KK.PITCH;
  var DT = 1 / 60;

  var canvas = document.getElementById('pitch');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(global.location.search);
  var seed = parseInt(params.get('seed') || '7', 10) || 7;
  var shot = params.get('shot') || '';

  var match = KK.createMatch(seed);
  var input = { up: false, down: false, left: false, right: false, sprint: false, pass: false, through: false, switch: false, shoot: false, passTarget: null, moveTarget: null };
  var time = 0;
  var lastEventCount = 0;
  var throughFired = false;
  var acc = 0;
  var lastT = 0;

  // ---- screenshot poses: fixed moments of a match, built from the same state ----

  function scatterPlayers(m, rng) {
    m.players.forEach(function (p) {
      var a = KK.anchorFor(p.team, p.slot, m.ball.x, m.ball.y);
      p.x = a.x + (rng() - 0.5) * 96;
      p.y = a.y + (rng() - 0.5) * 96;
      p.x = KK.clamp(p.x, PITCH.left + 6, PITCH.right - 6);
      p.y = KK.clamp(p.y, PITCH.top + 6, PITCH.bottom - 6);
      p.facing = p.team.attackRight ? 0 : Math.PI;
    });
  }

  function findPlayer(m, teamId, number) {
    for (var i = 0; i < m.players.length; i++) {
      var p = m.players[i];
      if (p.team.id === teamId && p.number === number) return p;
    }
    return null;
  }

  function posePlay(m) {
    m.state = 'play';
    m.clock = 47;
    m.score.strikers = 1;
    m.score.blues = 0;
    m.stats.shots.strikers = 3;
    m.stats.shots.blues = 2;
    m.stats.passes.strikers.attempted = 14;
    m.stats.passes.strikers.completed = 11;
    m.stats.passes.blues.attempted = 9;
    m.stats.passes.blues.completed = 7;
    m.stats.saves.strikers = 1;
    var rng = KK.makeRng(m.seed * 31 + 4);
    var rian = findPlayer(m, 'strikers', 11);
    rian.x = 640;
    rian.y = 300;
    rian.facing = 0;
    m.ball.owner = rian;
    m.ball.loose = false;
    m.ball.x = 655;
    m.ball.y = 300;
    scatterPlayers(m, rng);
    rian.x = 640;
    rian.y = 300;
    // Joko runs ahead toward goal as the through-ball target.
    var joko = findPlayer(m, 'strikers', 9);
    joko.x = 800;
    joko.y = 250;
    joko.facing = 0;
    var dedi = findPlayer(m, 'blues', 3);
    dedi.x = 700;
    dedi.y = 400;
    dedi.facing = Math.PI;
    var kapten = findPlayer(m, 'blues', 1);
    kapten.x = PITCH.right - 26;
    kapten.y = 296;
    m.controlled = rian;
    m.crowd = 0.55;
  }

  function poseGoal(m) {
    m.state = 'goal';
    m.goalBanner = 2.0;
    m.clock = 63;
    m.score.strikers = 2;
    m.score.blues = 1;
    var rian = findPlayer(m, 'strikers', 11);
    m.lastScorer = rian;
    m.lastGoalTeam = KK.TEAM_DEFS[0];
    m.ball.owner = null;
    m.ball.loose = true;
    m.ball.x = PITCH.right + 8;
    m.ball.y = 302;
    m.ball.z = 4;
    m.ball.vx = 40;
    m.ball.vy = 0;
    m.ball.vz = 0;
    var rng = KK.makeRng(m.seed * 31 + 9);
    scatterPlayers(m, rng);
    rian.x = 742;
    rian.y = 330;
    rian.facing = 0;
    var kapten = findPlayer(m, 'blues', 1);
    kapten.x = PITCH.right - 20;
    kapten.y = 342;
    kapten.diveT = 0.4;
    KK.burstConfetti(m, PITCH.right - 60, PITCH.midY);
    m.crowd = 1;
    m.shake = 8;
    m.netRipple = 1.2;
    m.stats.shots.strikers = 6;
    m.stats.shots.blues = 4;
    m.stats.passes.strikers.attempted = 26;
    m.stats.passes.strikers.completed = 21;
    m.stats.passes.blues.attempted = 18;
    m.stats.passes.blues.completed = 14;
    m.stats.saves.blues = 1;
  }

  function poseEnd(m) {
    m.state = 'fulltime';
    m.clock = 0;
    m.score.strikers = 2;
    m.score.blues = 1;
    m.stats.shots.strikers = 7;
    m.stats.shots.blues = 5;
    m.stats.passes.strikers.attempted = 31;
    m.stats.passes.strikers.completed = 28;
    m.stats.passes.blues.attempted = 24;
    m.stats.passes.blues.completed = 19;
    m.stats.saves.strikers = 2;
    m.stats.saves.blues = 1;
    var rng = KK.makeRng(m.seed * 31 + 17);
    scatterPlayers(m, rng);
    m.ball.x = 512;
    m.ball.y = 330;
    m.ball.owner = null;
    m.ball.loose = true;
    m.crowd = 0.6;
  }

  if (shot === 'play') posePlay(match);
  else if (shot === 'goal') poseGoal(match);
  else if (shot === 'end') poseEnd(match);

  // ---- input ----

  var KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  function canvasPoint(e) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (KK.CANVAS_W / r.width),
      y: (e.clientY - r.top) * (KK.CANVAS_H / r.height),
    };
  }

  function startIfTitle() {
    if (match.state === 'title') {
      KK.Sound.unlock();
      KK.startMatch(match);
      KK.Sound.whistle();
    }
  }

  global.addEventListener('keydown', function (e) {
    if (e.repeat) return; // held keys must not machine-gun passes or shots
    if (e.code === 'Enter') {
      startIfTitle();
      if (match.state === 'play') input.shoot = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyR' && match.state === 'fulltime') {
      match = KK.createMatch(seed + 1);
      lastEventCount = 0;
      return;
    }
    if (e.code === 'Space') {
      if (match.state === 'play') {
        // SPACE + SHIFT (sprint held) is the through-ball.
        if (input.sprint) input.through = true;
        else input.pass = true;
      }
      startIfTitle();
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyX' && match.state === 'play') {
      input.shoot = true;
      return;
    }
    if ((e.code === 'KeyQ' || e.code === 'Tab') && match.state === 'play') {
      input.switch = true;
      e.preventDefault();
      return;
    }
    var dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      if (e.code.indexOf('Arrow') === 0) e.preventDefault();
    }
  });

  global.addEventListener('keyup', function (e) {
    var dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  });

  canvas.addEventListener('mousedown', function (e) {
    KK.Sound.unlock();
    if (match.state === 'title') { startIfTitle(); return; }
    if (match.state !== 'play') return;
    var pt = canvasPoint(e);
    // Click a teammate to pass straight to them.
    var mates = KK.teamPlayers(match, 'strikers').filter(function (p) { return p !== match.ball.owner; });
    var best = null;
    var bestD = 30;
    mates.forEach(function (p) {
      var d = KK.dist(p.x, p.y, pt.x, pt.y);
      if (d < bestD) { bestD = d; best = p; }
    });
    if (best && match.ball.owner && match.ball.owner.team.id === 'strikers') {
      input.passTarget = best;
      input.pass = true;
    } else {
      input.moveTarget = pt;
    }
  });

  // ---- sound cues follow the match event log ----

  function playNewEvents() {
    for (var i = lastEventCount; i < match.events.length; i++) {
      var ev = match.events[i];
      if (ev.type === 'goal') KK.Sound.goal();
      else if (ev.type === 'shot') KK.Sound.kick();
      else if (ev.type === 'pass') KK.Sound.pass();
      else if (ev.type === 'save') KK.Sound.save();
      else if (ev.type === 'fulltime') KK.Sound.whistle();
    }
    lastEventCount = match.events.length;
  }

  // ---- main loop: fixed 1/60 s steps, render every frame ----

  function frame(t) {
    global.requestAnimationFrame(frame);
    if (!lastT) lastT = t;
    var elapsed = Math.min(0.1, (t - lastT) / 1000);
    lastT = t;
    time += elapsed;
    // Scripted play shot: once the carrier has the ball, thread a through-ball
    // so the cover frame catches the ball mid-pass with its trail showing.
    // Retries until it actually fires (an early tackle can spoil the first try).
    if (shot === 'play' && !throughFired && time > 0.6) {
      if (match.ball.owner && match.ball.owner.team.id === 'strikers') {
        throughFired = true;
        KK.throughBall(match, match.ball.owner);
      }
    }
    if (match.state === 'play' || match.state === 'goal') {
      acc += elapsed;
      while (acc >= DT) {
        KK.updateMatch(match, input, DT);
        input.pass = false;
        input.through = false;
        input.switch = false;
        input.shoot = false;
        input.passTarget = null;
        acc -= DT;
      }
      if (input.moveTarget && match.controlled) {
        var c = match.controlled;
        if (KK.dist(c.x, c.y, input.moveTarget.x, input.moveTarget.y) < 12) input.moveTarget = null;
      }
    }
    playNewEvents();
    KK.Sound.setCrowd(match.crowd);
    KK.drawMatch(ctx, match, time);
    if (!global.__shotReady) global.__shotReady = true;
  }

  global.__KK = { match: match, input: input };
  global.requestAnimationFrame(frame);
})(typeof window !== 'undefined' ? window : globalThis);
