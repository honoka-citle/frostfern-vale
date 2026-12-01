// Core simulation for Frostfern Vale: needs, gathering, building,
// day and night, weather, and the Gloomfangs that hunt after dark.

import {
  WORLD_WIDTH, WORLD_HEIGHT, DAY_LENGTH_SECONDS, DAYLIGHT_END, DUSK_END, DAWN_START,
  PLAYER_RADIUS, PLAYER_SPEED, PLAYER_MAX_HEALTH, PLAYER_MAX_HUNGER,
  HUNGER_PER_SECOND, STARVE_DAMAGE_PER_SECOND, COLD_DAMAGE_PER_SECOND,
  GATHER_RANGE, GATHER_COOLDOWN, SWING_RANGE, SWING_DAMAGE, SWING_COOLDOWN,
  BUILD_CAMPFIRE, BUILD_SHELTER, BUILD_FENCE, BUILD_TORCH, RECIPES,
} from './config.js';
import { generateWorld, yieldFor, isInPond } from './world.js';

export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';
export const PHASE_DAWN = 'dawn';

export function phaseAt(cycle) {
  if (cycle < DAYLIGHT_END) return PHASE_DAY;
  if (cycle < DUSK_END) return PHASE_DUSK;
  if (cycle < DAWN_START) return PHASE_NIGHT;
  return PHASE_DAWN;
}
export function darknessAt(cycle) {
  if (cycle < DAYLIGHT_END) return 0;
  if (cycle < DUSK_END) return (cycle - DAYLIGHT_END) / (DUSK_END - DAYLIGHT_END);
  if (cycle < DAWN_START) return 1;
  return 1 - (cycle - DAWN_START) / (1 - DAWN_START);
}

export function createGame(rng) {
  const world = generateWorld(rng);
  const state = {
    time: 0,
    cycle: 0.18,
    day: 1,
    phase: PHASE_DAY,
    weather: 'clear',
    weatherTimer: 26,
    rain: 0,
    player: {
      x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 + 60,
      vx: 0, vy: 0, faceX: 0, faceY: 1,
      health: PLAYER_MAX_HEALTH, hunger: PLAYER_MAX_HUNGER,
      swingTimer: 0, gatherTimer: 0, hurtTimer: 0, swingAnim: 0,
    },
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, meal: 0 },
    gatheredTotal: 0,
    builtTotal: 0,
    kills: 0,
    buildings: [],
    drift: [],
    driftOpened: 0,
    beasts: [],
    floaters: [],
    message: 'Gather before dusk (E near trees, rocks, bushes, reeds) — and check the pond shores: drift washes up there.',
    messageTimer: 7,
    over: false,
    survivedDays: 0,
    score: 0,
    spawnTimer: 4,
    fireLit: false,
  };

  function addFloater(x, y, text, colour) {
    state.floaters.push({ x, y, text, colour: colour || '#fff6c9', life: 1.15 });
  }
  function setMessage(text, seconds) {
    state.message = text;
    state.messageTimer = seconds || 4;
  }
  function nearestNode(range) {
    let best = null; let bestDist = range;
    for (const node of world.nodes) {
      if (node.depleted) continue;
      const d = Math.hypot(node.x - state.player.x, node.y - state.player.y);
      if (d < bestDist) { best = node; bestDist = d; }
    }
    return best;
  }
  function nearestBuilding(kind) {
    let best = null; let bestDist = Infinity;
    for (const b of state.buildings) {
      if (kind && b.kind !== kind) continue;
      const d = Math.hypot(b.x - state.player.x, b.y - state.player.y);
      if (d < bestDist) { best = b; bestDist = d; }
    }
    return bestDist === Infinity ? null : { building: best, dist: bestDist };
  }
  function canAfford(cost) {
    return Object.entries(cost).every(([item, n]) => state.inventory[item] >= n);
  }
  function pay(cost) {
    for (const [item, n] of Object.entries(cost)) state.inventory[item] -= n;
  }
  function costText(cost) {
    return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');
  }

  // Drift: crates, barrels and bottles the ponds wash ashore in the
  // night and after rain. What is inside is never the same twice.
  function spawnDrift(count) {
    let spawned = 0;
    for (let i = 0; i < count && state.drift.length < 6; i += 1) {
      const pond = rng.pick(world.ponds);
      const angle = rng.range(0, Math.PI * 2);
      const stretch = rng.range(1.07, 1.22);
      const x = Math.max(36, Math.min(WORLD_WIDTH - 36, pond.x + Math.cos(angle) * pond.rx * stretch));
      const y = Math.max(36, Math.min(WORLD_HEIGHT - 36, pond.y + Math.sin(angle) * pond.ry * stretch));
      if (isInPond(world, x, y)) continue;
      if (state.drift.some((d) => Math.hypot(d.x - x, d.y - y) < 60)) continue;
      state.drift.push({ x, y, kind: rng.pick(['crate', 'crate', 'barrel', 'barrel', 'bottle']), wobble: rng.range(0, 6) });
      spawned += 1;
    }
    return spawned;
  }

  function openDrift(drift, audio) {
    const loot = [];
    const give = (item, n) => { if (n > 0) { state.inventory[item] += n; state.gatheredTotal += n; loot.push(`+${n} ${item}`); } };
    if (drift.kind === 'crate') {
      give('wood', rng.int(2, 4)); give('stone', rng.int(0, 2));
      if (rng.chance(0.3)) give('fiber', rng.int(1, 2));
    } else if (drift.kind === 'barrel') {
      give('berry', rng.int(2, 3)); give('fiber', rng.int(1, 2));
      if (rng.chance(0.25)) { state.inventory.meal += 1; state.gatheredTotal += 1; loot.push('+1 stew (sealed!)'); }
    } else {
      // A corked bottle: a little food, and once in a while a whole meal.
      if (rng.chance(0.35)) { state.inventory.meal += 1; state.gatheredTotal += 1; loot.push('+1 stew (bottled!)'); }
      else give('berry', rng.int(1, 3));
    }
    state.drift.splice(state.drift.indexOf(drift), 1);
    state.driftOpened += 1;
    addFloater(drift.x, drift.y - 42, loot.join('  '), '#a8ecff');
    if (audio) audio.pickup();
    setMessage(`The washed-up ${drift.kind} held: ${loot.join(', ')}. You never know what the ponds will bring.`, 3.4);
  }

  function gather(audio) {
    const p = state.player;
    if (p.gatherTimer > 0) return;
    let nearDrift = null; let nearDriftDist = GATHER_RANGE + 22;
    for (const d of state.drift) {
      const dist = Math.hypot(d.x - p.x, d.y - p.y);
      if (dist < nearDriftDist) { nearDrift = d; nearDriftDist = dist; }
    }
    if (nearDrift) { p.gatherTimer = GATHER_COOLDOWN; openDrift(nearDrift, audio); return; }
    const node = nearestNode(GATHER_RANGE + 22);
    if (!node) { setMessage('Nothing to gather here — move closer to a tree, rock, berry bush or reeds.', 2.4); return; }
    p.gatherTimer = GATHER_COOLDOWN;
    node.hitsLeft -= 1;
    node.wobble += 0.9;
    if (audio) audio.chop();
    if (node.hitsLeft > 0) { addFloater(node.x, node.y - 34, '…', '#d8f3c5'); return; }
    const y = yieldFor(node.kind);
    state.inventory[y.item] += y.amount;
    state.gatheredTotal += y.amount;
    node.depleted = true;
    node.respawn = 45;
    addFloater(node.x, node.y - 40, `+${y.amount} ${y.item}`, '#b7ff9e');
    if (audio) audio.pickup();
    setMessage(`Gathered ${y.amount} ${y.item} from the ${y.label.toLowerCase()}.`, 2.2);
  }

  function build(recipeId, audio) {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    if (!canAfford(recipe.cost)) { setMessage(`Not enough for ${recipe.label}: needs ${costText(recipe.cost)}.`, 3); return; }
    const p = state.player;
    if (recipe.id === 'cook') {
      const fire = nearestBuilding(BUILD_CAMPFIRE);
      if (!fire || fire.dist > 120) { setMessage('Cooking needs a campfire nearby. Build one with 1 first.', 3); return; }
      pay(recipe.cost);
      state.inventory.meal += 1;
      addFloater(p.x, p.y - 44, '+1 berry stew', '#ffd9a0');
      if (audio) audio.eat();
      setMessage('Cooked a hearty berry stew. Eat it with Q when hunger bites.', 3);
      return;
    }
    const bx = Math.max(50, Math.min(WORLD_WIDTH - 50, p.x + p.faceX * 62));
    const by = Math.max(50, Math.min(WORLD_HEIGHT - 50, p.y + p.faceY * 62));
    if (state.buildings.some((b) => Math.hypot(b.x - bx, b.y - by) < 44)) { setMessage('Too crowded there — step away a little and build again.', 2.4); return; }
    pay(recipe.cost);
    state.buildings.push({ kind: recipe.id, x: bx, y: by, health: recipe.id === BUILD_FENCE ? 90 : 9999, flicker: Math.random() * 6 });
    state.builtTotal += 1;
    addFloater(bx, by - 46, recipe.label, '#ffe9a8');
    if (audio) audio.build();
    if (recipe.id === BUILD_CAMPFIRE) { state.fireLit = true; setMessage('Campfire lit! Its warmth stops the night cold nearby, and you can cook beside it (5).', 4); }
    else if (recipe.id === BUILD_SHELTER) setMessage('Lean-to raised. Stand beside it in daylight to mend your wounds.', 4);
    else if (recipe.id === BUILD_FENCE) setMessage('Palisade planted. Beasts will have to chew through it before they reach you.', 3.4);
    else setMessage('Torch planted. Gloomfangs keep out of its light.', 3.4);
  }

  function eat(audio) {
    const p = state.player;
    if (state.inventory.meal > 0) {
      state.inventory.meal -= 1; p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + 52);
      addFloater(p.x, p.y - 42, 'Stew! Hunger +52', '#ffd9a0');
    } else if (state.inventory.berry > 0) {
      state.inventory.berry -= 1; p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + 18);
      addFloater(p.x, p.y - 42, 'Berries. Hunger +18', '#ff9eb5');
    } else { setMessage('Nothing to eat. Gather berries, or cook a stew at a campfire.', 2.6); return; }
    if (audio) audio.eat();
  }

  function swing(audio) {
    const p = state.player;
    if (p.swingTimer > 0) return;
    p.swingTimer = SWING_COOLDOWN; p.swingAnim = 0.22;
    if (audio) audio.swing();
    const aimX = p.x + p.faceX * 40; const aimY = p.y + p.faceY * 40;
    for (const beast of state.beasts) {
      if (beast.dead) continue;
      if (Math.hypot(beast.x - aimX, beast.y - aimY) < SWING_RANGE) {
        beast.health -= SWING_DAMAGE; beast.flash = 0.18; beast.knockX = p.faceX * 190; beast.knockY = p.faceY * 190;
        if (audio) audio.beastHit();
        addFloater(beast.x, beast.y - 34, `-${SWING_DAMAGE}`, '#ffb3a0');
        if (beast.health <= 0) {
          beast.dead = true; state.kills += 1;
          state.inventory.berry += 1;
          addFloater(beast.x, beast.y - 58, 'Gloomfang down! +1 berry', '#c9ffe2');
        }
      }
    }
  }

  function spawnBeast() {
    const p = state.player;
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(430, 560);
    const x = Math.max(40, Math.min(WORLD_WIDTH - 40, p.x + Math.cos(angle) * dist));
    const y = Math.max(40, Math.min(WORLD_HEIGHT - 40, p.y + Math.sin(angle) * dist));
    const brute = state.day >= 2 && rng.chance(0.28);
    state.beasts.push({ x, y, health: brute ? 150 : 78, maxHealth: brute ? 150 : 78, speed: brute ? 92 : 128, damage: brute ? 16 : 10, brute, flash: 0, knockX: 0, knockY: 0, attackTimer: 0, dead: false, wobble: rng.range(0, 6) });
  }

  function step(dt, input, audio) {
    if (state.over) return;
    const p = state.player;
    state.time += dt;
    const prevPhase = state.phase;
    state.cycle += dt / DAY_LENGTH_SECONDS;
    if (state.cycle >= 1) {
      state.cycle -= 1; state.day += 1; state.survivedDays += 1;
      const washed = spawnDrift(rng.int(1, 3));
      if (washed > 0) setMessage(`Dawn of Day ${state.day}. You survived — and the ponds washed up ${washed} piece${washed > 1 ? 's' : ''} of drift in the night. Open it with E.`, 5);
      else setMessage(`Dawn of Day ${state.day}. You survived the night!`, 5);
      if (audio) audio.dawn();
    }
    state.phase = phaseAt(state.cycle);
    if (state.phase !== prevPhase) {
      if (state.phase === PHASE_DUSK) setMessage('Dusk is falling. Build a fire, eat, and get your defences ready.', 5);
      if (state.phase === PHASE_NIGHT) setMessage('Night! Gloomfangs are hunting. Stay near fire or torchlight.', 5);
    }
    // Weather: clear spells and rain showers drift through the valley.
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      const wasRain = state.weather === 'rain';
      state.weather = wasRain ? 'clear' : (rng.chance(0.45) ? 'rain' : 'clear');
      state.weatherTimer = rng.range(20, 42);
      if (state.weather === 'rain') setMessage('Rain sweeps the vale. Berry bushes thrive, but the cold bites harder far from a fire.', 3.5);
      else if (wasRain && rng.chance(0.65) && spawnDrift(1) > 0) setMessage('The rain has eased — and washed fresh drift onto a pond shore somewhere.', 3.5);
    }
    state.rain += ((state.weather === 'rain' ? 1 : 0) - state.rain) * Math.min(1, dt * 0.7);

    // Movement, slowed a little in ponds.
    const mv = input ? input.moveVector() : { x: 0, y: 0, active: false };
    if (mv.active) { p.faceX = mv.x; p.faceY = mv.y; }
    const slow = isInPond(world, p.x, p.y) ? 0.55 : 1;
    p.x = Math.max(PLAYER_RADIUS, Math.min(WORLD_WIDTH - PLAYER_RADIUS, p.x + mv.x * PLAYER_SPEED * slow * dt));
    p.y = Math.max(PLAYER_RADIUS, Math.min(WORLD_HEIGHT - PLAYER_RADIUS, p.y + mv.y * PLAYER_SPEED * slow * dt));
    // Buildings (except fences you can squeeze past slowly) block movement lightly.
    p.swingTimer = Math.max(0, p.swingTimer - dt);
    p.gatherTimer = Math.max(0, p.gatherTimer - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.swingAnim = Math.max(0, p.swingAnim - dt);
    state.messageTimer = Math.max(0, state.messageTimer - dt);

    // Needs.
    p.hunger = Math.max(0, p.hunger - HUNGER_PER_SECOND * dt * (mv.active ? 1.25 : 1));
    const nearFire = nearestBuilding(BUILD_CAMPFIRE);
    const warm = nearFire && nearFire.dist < 150;
    const nearShelter = nearestBuilding(BUILD_SHELTER);
    if (p.hunger <= 0) p.health -= STARVE_DAMAGE_PER_SECOND * dt;
    if (state.phase === PHASE_NIGHT && !warm) p.health -= COLD_DAMAGE_PER_SECOND * dt * (state.weather === 'rain' ? 1.5 : 1);
    if (state.phase === PHASE_DAY && nearShelter && nearShelter.dist < 110 && p.hunger > 25) p.health = Math.min(PLAYER_MAX_HEALTH, p.health + 2.4 * dt);
    if (warm && state.phase !== PHASE_DAY) p.health = Math.min(PLAYER_MAX_HEALTH, p.health + 0.8 * dt);

    // Respawn gathered nodes over time.
    for (const node of world.nodes) {
      if (!node.depleted) continue;
      node.respawn -= dt;
      if (node.respawn <= 0) { node.depleted = false; node.hitsLeft = node.maxHits; }
    }

    // Beasts: spawn at dusk/night, flee at dawn, avoid torchlight, chew fences.
    const isDark = state.phase === PHASE_NIGHT || state.phase === PHASE_DUSK;
    if (isDark) {
      state.spawnTimer -= dt;
      const wanted = state.phase === PHASE_NIGHT ? 3 + state.day : 2;
      if (state.spawnTimer <= 0 && state.beasts.filter((b) => !b.dead).length < wanted) { spawnBeast(); state.spawnTimer = rng.range(3.5, 7); }
    }
    for (const beast of state.beasts) {
      if (beast.dead) continue;
      beast.flash = Math.max(0, beast.flash - dt);
      beast.wobble += dt * 7;
      beast.x += beast.knockX * dt; beast.y += beast.knockY * dt;
      beast.knockX *= 0.82; beast.knockY *= 0.82;
      if (state.phase === PHASE_DAY || state.phase === PHASE_DAWN) {
        const away = Math.atan2(beast.y - p.y, beast.x - p.x);
        beast.x += Math.cos(away) * beast.speed * 1.2 * dt; beast.y += Math.sin(away) * beast.speed * 1.2 * dt;
        if (Math.hypot(beast.x - p.x, beast.y - p.y) > 640) beast.dead = true;
        continue;
      }
      // Torchlight and firelight repel.
      let repelled = false;
      for (const b of state.buildings) {
        if ((b.kind === BUILD_TORCH || b.kind === BUILD_CAMPFIRE) && Math.hypot(b.x - beast.x, b.y - beast.y) < 105) repelled = true;
      }
      const toPlayer = Math.hypot(p.x - beast.x, p.y - beast.y);
      // Fence in the way?
      let targetFence = null;
      for (const b of state.buildings) {
        if (b.kind === BUILD_FENCE && Math.hypot(b.x - beast.x, b.y - beast.y) < 40) targetFence = b;
      }
      beast.attackTimer = Math.max(0, beast.attackTimer - dt);
      if (targetFence) {
        if (beast.attackTimer <= 0) {
          targetFence.health -= beast.damage; beast.attackTimer = 0.8;
          if (targetFence.health <= 0) { state.buildings.splice(state.buildings.indexOf(targetFence), 1); addFloater(targetFence.x, targetFence.y - 30, 'Fence smashed!', '#ffb3a0'); }
        }
      } else if (toPlayer > 30 && !repelled) {
        beast.x += ((p.x - beast.x) / (toPlayer || 1)) * beast.speed * dt;
        beast.y += ((p.y - beast.y) / (toPlayer || 1)) * beast.speed * dt;
      } else if (toPlayer <= 34 && beast.attackTimer <= 0) {
        p.health -= beast.damage; p.hurtTimer = 0.35; beast.attackTimer = 0.9;
        if (audio) audio.hurt();
        addFloater(p.x, p.y - 46, `-${beast.damage} HP`, '#ff9e9e');
      }
    }
    state.beasts = state.beasts.filter((b) => !b.dead || b.flash > -1);
    state.beasts = state.beasts.filter((b) => !b.dead);

    for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt; }
    state.floaters = state.floaters.filter((f) => f.life > 0);

    state.score = state.survivedDays * 150 + state.gatheredTotal * 4 + state.builtTotal * 18 + state.kills * 30 + state.driftOpened * 12 + Math.floor(state.time);
    if (p.health <= 0) { p.health = 0; state.over = true; }
  }

  spawnDrift(2);
  return { state, world, step, gather, build, eat, swing, nearestNode, canAfford, costText, addFloater, setMessage, spawnDrift };
}
