// draw.js — paints Kampung Kickoff on a 960x600 canvas: a sunset sky over the
// village, stands full of neighbours, a striped pitch, and the match itself.
// Nothing here touches game state; it only reads the match object sim.js owns.
(function (global) {
  'use strict';
  var KK = global.KK;
  var PITCH = KK.PITCH;
  var W = 960;
  var H = 600;

  // The crowd is fixed per match seed so the stands do not shimmer between frames.
  var crowdCache = { seed: -1, dots: [], houses: [] };
  function crowdFor(seed) {
    if (crowdCache.seed === seed) return crowdCache;
    var rng = KK.makeRng(seed * 7919 + 13);
    var dots = [];
    var palette = ['#ffd23e', '#ff8fa3', '#7CFC9A', '#ffffff', '#ffb347', '#9ecbff'];
    for (var i = 0; i < 340; i++) {
      var topHalf = rng() < 0.5;
      dots.push({
        x: 20 + rng() * (W - 40),
        y: topHalf ? 26 + rng() * 34 : 556 + rng() * 30,
        r: 2.2 + rng() * 1.8,
        color: palette[Math.floor(rng() * palette.length)],
        phase: rng() * Math.PI * 2,
      });
    }
    var houses = [];
    for (var h = 0; h < 9; h++) {
      houses.push({
        x: 30 + h * 104 + rng() * 20,
        w: 52 + rng() * 26,
        h: 16 + rng() * 14,
        roof: rng() < 0.5,
        palm: rng() < 0.6,
      });
    }
    crowdCache = { seed: seed, dots: dots, houses: houses };
    return crowdCache;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky(ctx, match) {
    var g = ctx.createLinearGradient(0, 0, 0, 120);
    g.addColorStop(0, '#2b1a4d');
    g.addColorStop(0.55, '#c94b6d');
    g.addColorStop(1, '#ff8c42');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 92);
    // Low sun, half down behind the rooftops.
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath();
    ctx.arc(480, 86, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 122, 0.35)';
    ctx.beginPath();
    ctx.arc(480, 86, 52, 0, Math.PI * 2);
    ctx.fill();
    // Village rooftops and palms along the horizon.
    var crowd = crowdFor(match.seed);
    ctx.fillStyle = '#241533';
    crowd.houses.forEach(function (hs) {
      ctx.fillRect(hs.x, 92 - hs.h, hs.w, hs.h);
      if (hs.roof) {
        ctx.beginPath();
        ctx.moveTo(hs.x - 6, 92 - hs.h);
        ctx.lineTo(hs.x + hs.w / 2, 92 - hs.h - 14);
        ctx.lineTo(hs.x + hs.w + 6, 92 - hs.h);
        ctx.closePath();
        ctx.fill();
      }
      if (hs.palm) {
        ctx.strokeStyle = '#241533';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hs.x + hs.w + 8, 92);
        ctx.quadraticCurveTo(hs.x + hs.w + 12, 66, hs.x + hs.w + 22, 58);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(hs.x + hs.w + 22, 58, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    // Bottom stand band.
    var g2 = ctx.createLinearGradient(0, 522, 0, H);
    g2.addColorStop(0, '#3a2358');
    g2.addColorStop(1, '#241533');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 522, W, 78);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 522, W, 3);
  }

  function drawCrowd(ctx, match, time) {
    var crowd = crowdFor(match.seed);
    var jump = match.crowd;
    crowd.dots.forEach(function (d) {
      var bob = Math.sin(time * 2 + d.phase) * 1.5 + jump * Math.abs(Math.sin(time * 9 + d.phase)) * 7;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y - bob, d.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawPitch(ctx) {
    // Mown stripes.
    for (var i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#378f45';
      ctx.fillRect(PITCH.left + i * ((PITCH.right - PITCH.left) / 10), PITCH.top, (PITCH.right - PITCH.left) / 10 + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.midX, PITCH.top);
    ctx.lineTo(PITCH.midX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.midX, PITCH.midY, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(PITCH.midX, PITCH.midY, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    [[PITCH.left, 1], [PITCH.right, -1]].forEach(function (side) {
      var x = side[0];
      var dir = side[1];
      ctx.strokeRect(Math.min(x, x + dir * 110), PITCH.midY - 105, 110, 210);
      ctx.strokeRect(Math.min(x, x + dir * 46), PITCH.midY - 58, 46, 116);
      ctx.beginPath();
      ctx.arc(x + dir * 78, PITCH.midY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + dir * 110, PITCH.midY - 52, 34, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
    });
    // Corner arcs.
    [[PITCH.left, PITCH.top, 0], [PITCH.right, PITCH.top, Math.PI / 2], [PITCH.right, PITCH.bottom, Math.PI], [PITCH.left, PITCH.bottom, -Math.PI / 2]].forEach(function (c) {
      ctx.beginPath();
      ctx.arc(c[0], c[1], 12, c[2], c[2] + Math.PI / 2);
      ctx.stroke();
    });
  }

  function drawGoals(ctx, match) {
    // Nets behind each goal line, drawn as a white frame with a mesh.
    // A fresh goal ripples the mesh: the offset wobbles while netRipple runs.
    var ripple = match.netRipple || 0;
    [[PITCH.left, -1], [PITCH.right, 1]].forEach(function (side) {
      var x = side[0];
      var dir = side[1];
      var gx = x + dir * PITCH.goalDepth;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(x, gx), PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (var i = 0; i <= 4; i++) {
        var wob = ripple * Math.sin(i * 1.9 + ripple * 9) * 3;
        ctx.beginPath();
        ctx.moveTo(x + dir * (PITCH.goalDepth * i) / 4 + wob, PITCH.goalTop);
        ctx.lineTo(x + dir * (PITCH.goalDepth * i) / 4 + wob, PITCH.goalBottom);
        ctx.stroke();
      }
      for (var j = 0; j <= 5; j++) {
        var y = PITCH.goalTop + ((PITCH.goalBottom - PITCH.goalTop) * j) / 5;
        var wob2 = ripple * Math.sin(j * 2.3 + ripple * 9) * 2;
        ctx.beginPath();
        ctx.moveTo(Math.min(x, gx), y + wob2);
        ctx.lineTo(Math.max(x, gx), y + wob2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, PITCH.goalTop);
      ctx.lineTo(gx, PITCH.goalTop);
      ctx.lineTo(gx, PITCH.goalBottom);
      ctx.lineTo(x, PITCH.goalBottom);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, PITCH.goalTop, 4, 0, Math.PI * 2);
      ctx.arc(x, PITCH.goalBottom, 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawPlayer(ctx, match, p, time) {
    var isControlled = match.controlled === p;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    var bob = Math.abs(p.vx) + Math.abs(p.vy) > 20 ? Math.sin(time * 14 + p.number) * 1.5 : 0;
    var y = p.y + bob;
    if (isControlled) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, y, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Legs: two small ticks under the shirt, alternating phase with movement.
    var spd = Math.hypot(p.vx, p.vy);
    var phase = time * (5 + spd * 0.06) + p.number * 1.7;
    var swing = spd > 20 ? Math.sin(phase) * 4 : 0;
    ctx.strokeStyle = p.team.shorts;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - 4, y + 10);
    ctx.lineTo(p.x - 4 + swing, y + 19);
    ctx.moveTo(p.x + 4, y + 10);
    ctx.lineTo(p.x + 4 - swing, y + 19);
    ctx.stroke();
    ctx.lineCap = 'butt';
    // Body: shirt circle, shorts hint, head.
    ctx.fillStyle = p.team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    // Two horizontal trim stripes across the shirt.
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, y, 13, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = p.team.trim;
    ctx.fillRect(p.x - 13, y - 6, 26, 3);
    ctx.fillRect(p.x - 13, y + 2, 26, 3);
    ctx.restore();
    ctx.fillStyle = p.team.shorts;
    ctx.beginPath();
    ctx.arc(p.x, y + 8, 7, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = p.team.skin[p.number % p.team.skin.length];
    ctx.beginPath();
    ctx.arc(p.x, y - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    // Shirt number.
    ctx.fillStyle = p.team.trim;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, y + 1);
    // Facing tick.
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, y);
    ctx.lineTo(p.x + Math.cos(p.facing) * 15, y + Math.sin(p.facing) * 15);
    ctx.stroke();
    // Name tag for the controlled player and the goalkeepers.
    if (isControlled || p.role === 'GK') {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      var label = p.name;
      ctx.font = '10px sans-serif';
      var w = ctx.measureText(label).width + 10;
      roundRect(ctx, p.x - w / 2, y - 32, w, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, p.x, y - 25);
    }
    // Stamina bar under the controlled player.
    if (isControlled) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.x - 18, y + 20, 36, 5);
      ctx.fillStyle = p.stamina > 30 ? '#7CFC9A' : '#ff4d6d';
      ctx.fillRect(p.x - 17, y + 21, 34 * (p.stamina / 100), 3);
    }
  }

  function drawBall(ctx, match) {
    var b = match.ball;
    var lift = b.z * 0.35;
    // Motion trail: the last 6 ground positions, fading from old to new.
    var trail = b.trail || [];
    for (var i = 0; i < trail.length; i++) {
      var t = trail[i];
      var a = 0.10 + (i / Math.max(1, trail.length - 1)) * 0.35;
      var tr = 5 + (i / Math.max(1, trail.length - 1)) * 6;
      ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(t.x, t.y, tr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow: bigger than before, and it shrinks as the ball climbs.
    var shR = 11 - Math.min(5, b.z * 0.03);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 4, shR, shR * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    var r = 13 + b.z * 0.02;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y - lift, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x, b.y - lift, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x - 8, b.y - lift - 5, 2.4, 0, Math.PI * 2);
    ctx.arc(b.x + 8, b.y - lift + 3, 2.4, 0, Math.PI * 2);
    ctx.arc(b.x - 2, b.y - lift + 8, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFloaters(ctx, match) {
    (match.floaters || []).forEach(function (f) {
      var rise = (1 - f.life) * 34;
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(f.text, f.x, f.y - rise);
      ctx.fillStyle = f.text === 'SAVE!' ? '#9ecbff' : '#ffd23e';
      ctx.fillText(f.text, f.x, f.y - rise);
    });
    ctx.globalAlpha = 1;
  }

  function drawConfetti(ctx, match) {
    match.confetti.forEach(function (c) {
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    });
    ctx.globalAlpha = 1;
  }

  function drawHUD(ctx, match) {
    // Scoreboard pill, centred at the top.
    ctx.fillStyle = 'rgba(20,12,40,0.85)';
    roundRect(ctx, 250, 6, 460, 46, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    roundRect(ctx, 250, 6, 460, 46, 12);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff7a1a';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('SUNSET STRIKERS', 335, 22);
    ctx.fillStyle = '#2b6cff';
    ctx.fillText('HARBOUR BLUES', 625, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(match.score.strikers + '  -  ' + match.score.blues, 480, 24);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(KK.clockText(match), 480, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px sans-serif';
    ctx.fillText('2-MIN MATCH', 335, 42);
    ctx.fillText('KAMPUNG KICKOFF', 625, 42);
    // Bottom hint bar: near-opaque so the stand crowd dots do not bleed through.
    ctx.fillStyle = 'rgba(20,12,40,0.92)';
    roundRect(ctx, 160, 566, 640, 26, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '12px sans-serif';
    ctx.fillText('WASD move   •   SPACE pass   •   SPACE+SHIFT through-ball   •   X shoot   •   SHIFT sprint   •   Q switch   •   Click a teammate to pass', 480, 579);
  }

  function drawTitle(ctx, match) {
    ctx.fillStyle = 'rgba(20,10,40,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('KAMPUNG KICKOFF', 480, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('5-a-side sunset soccer in the village field', 480, 228);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Sunset Strikers  vs  Harbour Blues', 480, 272);
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px sans-serif';
    ctx.fillText('Two minutes. One ball. The whole kampung is watching.', 480, 306);
    // Controls card.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, 280, 330, 400, 156, 14);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px sans-serif';
    ctx.fillText('Move — WASD or arrow keys', 480, 356);
    ctx.fillText('Pass — SPACE (or click a teammate)', 480, 378);
    ctx.fillText('Through-ball — SPACE + SHIFT', 480, 400);
    ctx.fillText('Shoot — X    •    Sprint — SHIFT', 480, 422);
    ctx.fillText('Switch player — Q or TAB', 480, 444);
    ctx.fillText('You play the Strikers, in orange', 480, 466);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(match.state === 'title' ? 'Press ENTER or click to kick off' : '', 480, 516);
  }

  function drawGoalBanner(ctx, match) {
    ctx.fillStyle = 'rgba(20,10,40,0.35)';
    ctx.fillRect(0, 200, W, 130);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('GOAL!', 480, 268);
    var scorer = match.lastScorer ? match.lastScorer.name : '';
    var teamName = match.lastGoalTeam ? match.lastGoalTeam.name : '';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(scorer + '  •  ' + teamName, 480, 306);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(match.score.strikers + '  -  ' + match.score.blues, 480, 330);
  }

  function drawFullTime(ctx, match) {
    ctx.fillStyle = 'rgba(20,10,40,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, 230, 110, 500, 380, 18);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('FULL TIME', 480, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Sunset Strikers  ' + match.score.strikers + '  -  ' + match.score.blues + '  Harbour Blues', 480, 208);
    var winner = match.score.strikers > match.score.blues ? 'Sunset Strikers take the village derby!'
      : match.score.strikers < match.score.blues ? 'Harbour Blues steal it at sunset!'
      : 'Honours even under the sunset.';
    ctx.fillStyle = '#ffb347';
    ctx.font = '17px sans-serif';
    ctx.fillText(winner, 480, 240);
    // Match stats.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('MATCH STATS', 480, 282);
    ctx.font = '15px sans-serif';
    var rows = [
      ['Shots', match.stats.shots.strikers, match.stats.shots.blues],
      ['Passes', match.stats.passes.strikers.completed, match.stats.passes.blues.completed],
      ['Saves', match.stats.saves.strikers, match.stats.saves.blues],
    ];
    rows.forEach(function (row, i) {
      var y = 312 + i * 28;
      ctx.textAlign = 'right';
      ctx.fillText(row[0], 420, y);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff7a1a';
      ctx.fillText(String(row[1]), 470, y);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('—', 480, y);
      ctx.fillStyle = '#2b6cff';
      ctx.fillText(String(row[2]), 500, y);
      ctx.fillStyle = '#ffffff';
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Press R for a rematch', 480, 436);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '13px sans-serif';
    ctx.fillText('Kampung Kickoff — a 2-minute village derby', 480, 466);
  }

  function drawMatch(ctx, match, time) {
    drawSky(ctx, match);
    drawCrowd(ctx, match, time);
    // Camera shake on goal: the world jolts, the HUD stays steady.
    ctx.save();
    if (match.shake > 0) {
      ctx.translate(Math.sin(time * 61) * match.shake, Math.cos(time * 53) * match.shake * 0.7);
    }
    drawPitch(ctx);
    drawGoals(ctx, match);
    // Players sorted so lower ones paint over higher ones.
    var sorted = match.players.slice().sort(function (a, b) { return a.y - b.y; });
    sorted.forEach(function (p) { drawPlayer(ctx, match, p, time); });
    drawBall(ctx, match);
    drawConfetti(ctx, match);
    drawFloaters(ctx, match);
    ctx.restore();
    drawHUD(ctx, match);
    if (match.state === 'title') drawTitle(ctx, match);
    if (match.state === 'goal') drawGoalBanner(ctx, match);
    if (match.state === 'fulltime') drawFullTime(ctx, match);
  }

  KK.drawMatch = drawMatch;
  KK.CANVAS_W = W;
  KK.CANVAS_H = H;
})(typeof window !== 'undefined' ? window : globalThis);
