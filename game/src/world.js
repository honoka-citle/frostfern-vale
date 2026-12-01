// World generation for Frostfern Vale: a river bend, pine stands,
// boulder fields, berry thickets and reed beds, scattered with a seeded rng.

import { WORLD_WIDTH, WORLD_HEIGHT } from './config.js';

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BERRY = 'berry';
export const NODE_REED = 'reed';

const NODE_YIELD = {
  tree: { item: 'wood', amount: 3, hits: 3, label: 'Pine tree' },
  rock: { item: 'stone', amount: 3, hits: 3, label: 'Boulder' },
  berry: { item: 'berry', amount: 3, hits: 2, label: 'Berry thicket' },
  reed: { item: 'fiber', amount: 2, hits: 2, label: 'Reed bed' },
};

export function yieldFor(kind) { return NODE_YIELD[kind]; }

function farFromSpawn(x, y) {
  const dx = x - WORLD_WIDTH / 2;
  const dy = y - WORLD_HEIGHT / 2;
  return dx * dx + dy * dy > 190 * 190;
}

export function generateWorld(rng) {
  const nodes = [];
  const decorations = [];
  const place = (kind, count, margin) => {
    for (let i = 0; i < count; i += 1) {
      for (let tries = 0; tries < 24; tries += 1) {
        const x = rng.range(margin, WORLD_WIDTH - margin);
        const y = rng.range(margin, WORLD_HEIGHT - margin);
        if (!farFromSpawn(x, y) && kind !== NODE_BERRY) continue;
        if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 74)) continue;
        nodes.push({ kind, x, y, hitsLeft: NODE_YIELD[kind].hits, maxHits: NODE_YIELD[kind].hits, wobble: rng.range(0, Math.PI * 2), scale: rng.range(0.85, 1.2), depleted: false, respawn: 0 });
        break;
      }
    }
  };
  place(NODE_TREE, 64, 70);
  place(NODE_ROCK, 34, 80);
  place(NODE_BERRY, 30, 80);
  place(NODE_REED, 30, 70);
  for (let i = 0; i < 260; i += 1) {
    decorations.push({ x: rng.range(20, WORLD_WIDTH - 20), y: rng.range(20, WORLD_HEIGHT - 20), kind: rng.pick(['tuft', 'fern', 'flower', 'pebble', 'mushroom']), scale: rng.range(0.7, 1.5), hue: rng.int(0, 3) });
  }
  const ponds = [
    { x: 420, y: 420, rx: 250, ry: 150 },
    { x: 2180, y: 1240, rx: 290, ry: 170 },
    { x: 2050, y: 330, rx: 180, ry: 110 },
  ];
  return { nodes, decorations, ponds };
}

export function isInPond(world, x, y) {
  return world.ponds.some((p) => {
    const dx = (x - p.x) / p.rx;
    const dy = (y - p.y) / p.ry;
    return dx * dx + dy * dy < 1;
  });
}
