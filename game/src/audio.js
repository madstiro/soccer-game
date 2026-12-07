// Synthesised sounds, made with the Web Audio API and no audio files: a kick
// thump, a referee's whistle, a goal cheer (filtered noise swelling up) and a
// UI click. Nothing is created until the first user gesture, so autoplay rules
// never block the page.
let ctx = null;
let master = null;

function audio() {
  if (ctx) return ctx;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  ctx = new AudioContextClass();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

/** Call from any user gesture so the context is allowed to start. */
export function unlockAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') void ac.resume();
}

function noiseBuffer(ac, seconds) {
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * seconds), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A short low thump for a kick or a pass. */
export function playKick(power) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, ac.currentTime);
  osc.frequency.exponentialRampToValueAtTime(55, ac.currentTime + 0.12);
  gain.gain.setValueAtTime(0.35 + power * 0.4, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.14);
  osc.connect(gain);
  gain.connect(master);
  osc.start();
  osc.stop(ac.currentTime + 0.15);
}

/** A referee's whistle: `blasts` short peeps. */
export function playWhistle(blasts) {
  const ac = audio();
  if (!ac) return;
  for (let i = 0; i < blasts; i += 1) {
    const start = ac.currentTime + i * 0.28;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    osc.type = 'square';
    osc.frequency.value = 2350;
    lfo.type = 'sine';
    lfo.frequency.value = 32;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
    gain.gain.setValueAtTime(0.16, start + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + 0.26);
    lfo.start(start);
    lfo.stop(start + 0.26);
  }
}

/** A crowd cheer: filtered noise swelling up and fading over ~2 seconds. */
export function playCheer() {
  const ac = audio();
  if (!ac) return;
  const source = ac.createBufferSource();
  source.buffer = noiseBuffer(ac, 2.2);
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.5, ac.currentTime + 0.25);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 2.1);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
  source.stop(ac.currentTime + 2.2);
}

/** A soft click for menus and kick-off. */
export function playClick() {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = 'triangle';
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.12, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.07);
  osc.connect(gain);
  gain.connect(master);
  osc.start();
  osc.stop(ac.currentTime + 0.08);
}
