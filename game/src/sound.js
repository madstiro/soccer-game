// sound.js — every sound in Kampung Kickoff is synthesised with WebAudio: no
// audio files, no network. A kick is a filtered thump, the whistle is two tones,
// and a goal is a rising cheer made of shaped noise.
(function (global) {
  'use strict';

  var ctx = null;
  var enabled = true;
  var crowdGain = null;
  var crowdSrc = null;

  // Crowd noise: a looped, filtered noise bed whose gain follows match.crowd.
  // Started on first unlock; silent until then so no audio exists before a gesture.
  function startCrowd() {
    var ac = audio();
    if (!ac || crowdSrc) return;
    var len = Math.floor(ac.sampleRate * 2);
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    crowdSrc = ac.createBufferSource();
    crowdSrc.buffer = buf;
    crowdSrc.loop = true;
    var filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.5;
    crowdGain = ac.createGain();
    crowdGain.gain.value = 0;
    crowdSrc.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(ac.destination);
    crowdSrc.start();
  }

  function setCrowd(level) {
    if (!ctx || !crowdGain || !enabled) return;
    var target = 0.015 + Math.max(0, Math.min(1, level || 0)) * 0.055;
    crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
  }

  function audio() {
    if (!ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when) {
    var ac = audio();
    if (!ac || !enabled) return;
    var t = ac.currentTime + (when || 0);
    var osc = ac.createOscillator();
    var g = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain || 0.15, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noiseBurst(dur, gain, filterFreq) {
    var ac = audio();
    if (!ac || !enabled) return;
    var t = ac.currentTime;
    var len = Math.floor(ac.sampleRate * dur);
    var buf = ac.createBuffer(1, len, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource();
    src.buffer = buf;
    var filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 900;
    filter.Q.value = 0.8;
    var g = ac.createGain();
    g.gain.setValueAtTime(gain || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start(t);
  }

  var Sound = {
    unlock: function () { audio(); startCrowd(); },
    setCrowd: setCrowd,
    kick: function () { tone(140, 0.09, 'triangle', 0.25); noiseBurst(0.06, 0.12, 500); },
    pass: function () { tone(220, 0.06, 'sine', 0.1); },
    whistle: function () {
      tone(2200, 0.18, 'square', 0.08);
      tone(2200, 0.3, 'square', 0.08, 0.22);
    },
    goal: function () {
      tone(523, 0.16, 'sine', 0.16);
      tone(659, 0.16, 'sine', 0.16, 0.12);
      tone(784, 0.3, 'sine', 0.18, 0.24);
      noiseBurst(1.4, 0.22, 1100);
    },
    save: function () { noiseBurst(0.5, 0.16, 700); tone(330, 0.12, 'sine', 0.1, 0.05); },
    setEnabled: function (v) {
      enabled = !!v;
      if (!enabled && crowdGain && ctx) crowdGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    },
  };

  global.KK = global.KK || {};
  global.KK.Sound = Sound;
})(typeof window !== 'undefined' ? window : globalThis);
