// squads.js — the two village teams of Kampung Kickoff: who they are, what they
// wear, and where each player stands at kickoff. All names are invented for this
// game; the village is a sunset field somewhere between the harbour and the hills.
(function (global) {
  'use strict';
  var KK = global.KK;

  // Pitch geometry, shared by the simulation and the renderer.
  var PITCH = {
    left: 70,
    right: 890,
    top: 90,
    bottom: 510,
    midX: 480,
    midY: 300,
    goalTop: 250,
    goalBottom: 350,
    goalDepth: 26,
  };

  var TEAM_DEFS = [
    {
      id: 'strikers',
      name: 'Sunset Strikers',
      short: 'SUN',
      home: true,
      attackRight: true,
      shirt: '#ff7a1a',
      trim: '#fff3d6',
      shorts: '#7a2d00',
      skin: ['#8d5524', '#a0663a', '#6f4423', '#c68642', '#5d3a1a'],
      // Five-a-side: goalkeeper, defender, midfielder, two forwards.
      // x/y are fractions of the pitch, measured from the team's own goal.
      lineup: [
        { role: 'GK', number: 1, name: 'Pak RT', fx: 0.04, fy: 0.50 },
        { role: 'DF', number: 4, name: 'Budi', fx: 0.24, fy: 0.62 },
        { role: 'MF', number: 8, name: 'Agus', fx: 0.38, fy: 0.32 },
        { role: 'FW', number: 9, name: 'Joko', fx: 0.46, fy: 0.68 },
        { role: 'FW', number: 11, name: 'Rian', fx: 0.46, fy: 0.30 },
      ],
    },
    {
      id: 'blues',
      name: 'Harbour Blues',
      short: 'HAR',
      home: false,
      attackRight: false,
      shirt: '#2b6cff',
      trim: '#d6e6ff',
      shorts: '#0d2a6b',
      skin: ['#8d5524', '#a0663a', '#6f4423', '#c68642', '#5d3a1a'],
      lineup: [
        { role: 'GK', number: 1, name: 'Kapten', fx: 0.04, fy: 0.50 },
        { role: 'DF', number: 3, name: 'Dedi', fx: 0.24, fy: 0.38 },
        { role: 'MF', number: 6, name: 'Fajar', fx: 0.38, fy: 0.68 },
        { role: 'FW', number: 10, name: 'Yusuf', fx: 0.46, fy: 0.32 },
        { role: 'FW', number: 7, name: 'Ilham', fx: 0.46, fy: 0.70 },
      ],
    },
  ];

  // Kickoff spot for a player: formation fraction mapped onto the pitch, flipped
  // for the away team so both sides face the goal they attack.
  function kickoffSpot(team, slot) {
    var w = PITCH.right - PITCH.left;
    var h = PITCH.bottom - PITCH.top;
    var x = PITCH.left + slot.fx * w;
    var y = PITCH.top + slot.fy * h;
    if (!team.attackRight) x = PITCH.right - (x - PITCH.left);
    return { x: x, y: y };
  }

  // A player's home anchor during open play: their formation spot, nudged toward
  // the ball so the team shifts as a unit instead of standing still.
  function anchorFor(team, slot, ballX, ballY) {
    var spot = kickoffSpot(team, slot);
    var pull = slot.role === 'GK' ? 0.06 : 0.28;
    var x = spot.x + (ballX - spot.x) * pull;
    var y = spot.y + (ballY - spot.y) * pull;
    if (slot.role === 'GK') {
      // Goalkeepers stay near their own line, sliding along it with the ball.
      x = team.attackRight
        ? PITCH.left + 26
        : PITCH.right - 26;
      y = KK.clamp(PITCH.midY + (ballY - PITCH.midY) * 0.45, PITCH.goalTop - 12, PITCH.goalBottom + 12);
    }
    return { x: x, y: y };
  }

  KK.PITCH = PITCH;
  KK.TEAM_DEFS = TEAM_DEFS;
  KK.kickoffSpot = kickoffSpot;
  KK.anchorFor = anchorFor;
})(typeof window !== 'undefined' ? window : globalThis);
