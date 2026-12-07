// Kampung Kickoff: the game loop. A fixed 1/60 s step keeps the simulation
// deterministic; the renderer draws the match state each animation frame.
// ?shot=start|play|goal|end stages one screenshot scene and draws it once.
// ?seed=N picks the match seed (default 7).
import { VIEW } from './config.js';
import { createCrowd, stepCrowd } from './crowd.js';
import { clearInputEdges, createInput, updateShotInput } from './input.js';
import { createMatch, stepMatch } from './match.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { playCheer, playClick, playKick, playWhistle, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shotName = params.get('shot');

const match = createMatch(seed);
const crowd = createCrowd(seed);
const input = createInput(canvas);

// Fit the 1280x800 canvas into the window, keeping its aspect ratio.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function announce() {
  if (!status) return;
  const clock = Math.max(0, Math.ceil(match.clock));
  status.textContent =
    match.screen === 'title'
      ? 'Kampung Kickoff. Press Enter to start.'
      : `Strikers ${match.scoreHome}, Blues ${match.scoreAway}, ${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')} left.`;
}

if (shotName) {
  // A staged screenshot: play the scene forward, draw once, stop.
  stageShot(shotName, match, crowd, input);
  render(ctx, match, crowd, input, 1.5);
  announce();
  document.title = `Kampung Kickoff — ${shotName}`;
  window.__match = match;
} else {
  let prevScreen = match.screen;
  let prevShots = match.shotCount;
  let prevPasses = match.passCount;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      updateShotInput(input, STEP);
      stepMatch(match, input, STEP);
      stepCrowd(crowd, STEP);
      clearInputEdges(input);
    }
    // Sounds on what changed this frame.
    if (match.screen !== prevScreen) {
      if (prevScreen === 'title' && match.screen === 'play') playWhistle(1);
      if (match.screen === 'goal') {
        playCheer();
        playWhistle(1);
      }
      if (match.screen === 'end') playWhistle(3);
      prevScreen = match.screen;
    }
    if (match.shotCount !== prevShots || match.passCount !== prevPasses) {
      playKick(0.5);
      prevShots = match.shotCount;
      prevPasses = match.passCount;
    }
    render(ctx, match, crowd, input, now / 1000);
    announce();
    requestAnimationFrame(frame);
  }

  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  canvas.addEventListener('click', () => {
    if (match.screen === 'title') playClick();
  });
  requestAnimationFrame(frame);
  window.__match = match;
}
