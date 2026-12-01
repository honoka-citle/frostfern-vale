// Frostfern Vale — tuning constants in one place.
// A small valley survival game: gather by day, build before dusk,
// keep the fire alive and hold off the Gloomfangs at night.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1700;
export const FIXED_STEP = 1 / 60;

export const DAY_LENGTH_SECONDS = 150;
export const DAYLIGHT_END = 0.46;   // fraction of cycle that is full day
export const DUSK_END = 0.58;       // dusk fades between these two
export const DAWN_START = 0.94;     // night lifts again near the end

export const PLAYER_RADIUS = 16;
export const PLAYER_SPEED = 215;
export const PLAYER_MAX_HEALTH = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_PER_SECOND = 100 / 210;
export const STARVE_DAMAGE_PER_SECOND = 4.5;
export const COLD_DAMAGE_PER_SECOND = 2.2;

export const GATHER_RANGE = 58;
export const GATHER_COOLDOWN = 0.42;
export const SWING_RANGE = 72;
export const SWING_DAMAGE = 34;
export const SWING_COOLDOWN = 0.38;

export const ITEM_WOOD = 'wood';
export const ITEM_STONE = 'stone';
export const ITEM_BERRY = 'berry';
export const ITEM_FIBER = 'fiber';
export const ITEM_MEAL = 'meal';

export const BUILD_CAMPFIRE = 'campfire';
export const BUILD_SHELTER = 'shelter';
export const BUILD_FENCE = 'fence';
export const BUILD_TORCH = 'torch';

export const RECIPES = [
  { id: BUILD_CAMPFIRE, key: '1', label: 'Campfire', cost: { wood: 5, stone: 3 }, hint: 'Warmth, light and cooking. Keeps the cold off at night.' },
  { id: BUILD_SHELTER, key: '2', label: 'Lean-to Shelter', cost: { wood: 8, fiber: 4 }, hint: 'Sleep-safe shelter. Restores health when you stand beside it in daylight.' },
  { id: BUILD_FENCE, key: '3', label: 'Palisade Fence', cost: { wood: 4 }, hint: 'A sturdy wall segment. Gloomfangs must chew through it first.' },
  { id: BUILD_TORCH, key: '4', label: 'Standing Torch', cost: { wood: 2, fiber: 1 }, hint: 'A pool of light. Beasts shy away from torchlight.' },
  { id: 'cook', key: '5', label: 'Cook Berry Stew', cost: { berry: 2, fiber: 1 }, hint: 'Needs a campfire nearby. Makes 1 hearty meal (eat with Q).' },
];

export const BEST_KEY = 'frostfern-vale-best-days';
