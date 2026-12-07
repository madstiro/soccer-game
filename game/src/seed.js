// seed.js — deterministic randomness and small maths helpers for Kampung Kickoff.
// Everything in the match that needs luck (AI choices, tackles, deflections) draws
// from one seeded generator, so a match replayed from the same seed plays the same.
(function (global) {
  'use strict';

  // mulberry32: a tiny, fast seeded PRNG with a good spread for game use.
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function dist(ax, ay, bx, by) {
    var dx = bx - ax;
    var dy = by - ay;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function angleTo(ax, ay, bx, by) {
    return Math.atan2(by - ay, bx - ax);
  }

  function pick(rng, list) {
    return list[Math.floor(rng() * list.length)];
  }

  // Shuffle a copy of an array in place using the seeded generator.
  function shuffle(rng, list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  global.KK = global.KK || {};
  global.KK.makeRng = makeRng;
  global.KK.clamp = clamp;
  global.KK.lerp = lerp;
  global.KK.dist = dist;
  global.KK.angleTo = angleTo;
  global.KK.pick = pick;
  global.KK.shuffle = shuffle;
})(typeof window !== 'undefined' ? window : globalThis);
