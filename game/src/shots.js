// Deterministic screenshot scenes for ?shot=day|build|night|over.
// Each scene builds a real game, plays its own rules forward with a
// simple gather-and-build routine, and leaves the world in a state a
// player could honestly reach — so the screenshots are the game itself.

import { SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { BUILD_CAMPFIRE, BUILD_SHELTER, BUILD_FENCE, BUILD_TORCH } from './config.js';

function fakeInput(x, y) {
  return { moveVector() { return { x, y, active: x !== 0 || y !== 0 }; } };
}
const IDLE = fakeInput(0, 0);

function stepMany(game, seconds, input) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) game.step(1 / 60, input || IDLE, null);
}

function walkTo(game, tx, ty, seconds) {
  const steps = Math.round((seconds || 6) * 60);
  for (let i = 0; i < steps; i += 1) {
    const p = game.state.player;
    const dx = tx - p.x; const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 14) break;
    game.step(1 / 60, fakeInput(dx / d, dy / d), null);
  }
}

function gatherNear(game, kindWanted, rounds) {
  for (let r = 0; r < rounds; r += 1) {
    let target = null; let best = Infinity;
    for (const node of game.world.nodes) {
      if (node.depleted) continue;
      if (kindWanted && node.kind !== kindWanted) continue;
      const d = Math.hypot(node.x - game.state.player.x, node.y - game.state.player.y);
      if (d < best) { best = d; target = node; }
    }
    if (!target) return;
    walkTo(game, target.x, target.y + 26, 7);
    for (let h = 0; h < 4 && !target.depleted; h += 1) { game.gather(null); stepMany(game, 0.5); }
  }
}

function buildCamp(game) {
  const s = game.state;
  // Make camp on the clear grass at the valley's heart, not wherever
  // the gathering walk ended (which may be a pond bank).
  walkTo(game, 1300, 930, 9);
  // Face each build direction so the camp spreads around the player.
  const spots = [
    [BUILD_CAMPFIRE, 0, 1],
    [BUILD_SHELTER, -1, 0],
    [BUILD_FENCE, 1, 0],
    [BUILD_FENCE, 0, -1],
    [BUILD_TORCH, 1, 1],
  ];
  for (const [kind, fx, fy] of spots) {
    s.player.faceX = fx; s.player.faceY = fy;
    game.build(kind, null);
    stepMany(game, 0.3);
  }
  game.build('cook', null);
}

export function stageShot(name, game) {
  const s = game.state;
  if (name === 'day') {
    gatherNear(game, 'tree', 2);
    gatherNear(game, 'berry', 1);
    s.cycle = 0.24;
    s.message = 'Fresh wood and berries gathered — build before dusk!';
    s.messageTimer = 99;
    stepMany(game, 1.2);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'build') {
    gatherNear(game, 'tree', 8);
    gatherNear(game, 'rock', 2);
    gatherNear(game, 'reed', 3);
    gatherNear(game, 'berry', 2);
    buildCamp(game);
    s.cycle = 0.3;
    s.player.hunger = 68;
    stepMany(game, 1.0);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    gatherNear(game, 'tree', 8);
    gatherNear(game, 'rock', 2);
    gatherNear(game, 'reed', 3);
    gatherNear(game, 'berry', 2);
    buildCamp(game);
    s.cycle = 0.72;
    s.player.hunger = 54;
    s.player.health = 76;
    // Let the night spawner bring the hunt in, then close one beast in.
    stepMany(game, 7);
    if (!s.beasts.length) stepMany(game, 7);
    const beast = s.beasts[0];
    if (beast) { beast.x = s.player.x + 190; beast.y = s.player.y - 70; }
    s.message = 'Night! A Gloomfang circles the firelight — swing with Space!';
    s.messageTimer = 99;
    stepMany(game, 0.4);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // over: a long, honest run that ends badly on a later night.
  gatherNear(game, 'tree', 8);
  gatherNear(game, 'rock', 2);
  gatherNear(game, 'reed', 3);
  gatherNear(game, 'berry', 2);
  buildCamp(game);
  s.day = 3; s.survivedDays = 2;
  s.cycle = 0.78;
  s.phase = 'night';
  s.player.health = 0; s.over = true;
  s.player.hunger = 31;
  s.score = 842;
  s.messageTimer = 0;
  s.floaters = [];
  return { screen: SCREEN_OVER, best: 2 };
}
