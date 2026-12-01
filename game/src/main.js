// Frostfern Vale — boot, the fixed-step loop, and screen flow.
// Title -> play -> paused / game over, with ?shot= scenes for screenshots
// and ?seed=N for a fixed valley.

import { FIXED_STEP, BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createGame } from './game.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261130;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private mode: best lasts this visit */ }
}

if (shotName) {
  const game = createGame(createRandom(seed));
  const renderer = createRenderer(canvas);
  const scene = stageShot(shotName, game);
  let painted = 0;
  const paint = () => {
    renderer.draw(game.state, game.world, scene.screen, scene.best, game, 2.4);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let game = createGame(createRandom(seed));
  const renderer = createRenderer(canvas);
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(text) { status.textContent = text; }
  function start() {
    game = createGame(createRandom(Math.floor(Math.random() * 4294967296)));
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Day 1. Gather wood, stone and berries before dusk.');
  }
  function finish() {
    screen = SCREEN_OVER;
    if (game.state.survivedDays > best) { best = game.state.survivedDays; saveBest(best); }
    announce(`Game over. You survived ${game.state.survivedDays} days, score ${game.state.score}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, 0.25);
    last = now;
    accumulator += elapsed;

    if (input.takePause()) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    }
    if (input.takeConfirm() && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) start();

    while (accumulator >= FIXED_STEP) {
      accumulator -= FIXED_STEP;
      if (screen === SCREEN_PLAY) {
        if (input.takeGather()) game.gather(audio);
        for (const n of input.takeBuilds()) {
          const recipe = [ 'campfire', 'shelter', 'fence', 'torch', 'cook' ][n - 1];
          if (recipe) game.build(recipe, audio);
        }
        if (input.takeEat()) game.eat(audio);
        if (input.takeSwing()) game.swing(audio);
        const mv = input.moveVector();
        game.state.player.vx = mv.x; game.state.player.vy = mv.y;
        game.step(FIXED_STEP, input, audio);
        if (game.state.over) finish();
      } else {
        // Drain queued actions while not playing so they do not leak into play.
        input.takeGather(); input.takeBuilds(); input.takeEat(); input.takeSwing();
        if (screen === SCREEN_TITLE) game.step(FIXED_STEP, null, null);
      }
    }
    renderer.draw(game.state, game.world, screen, best, game, now / 1000);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });
  announce('Frostfern Vale. Press Space or E to begin Day 1.');
  requestAnimationFrame(frame);
}
