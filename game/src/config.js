// TUMBLEWORKS — configuration: world size, physics tuning, materials, tools, challenges.
// One job: every tunable number for the game lives here, nowhere else.

export const WORLD = {
  width: 1280,
  height: 720,
  gravity: 1500, // px / s^2 — heavy enough that drops read as weighty
  damping: 0.999, // air drag per verlet step
  constraintIterations: 6, // relaxation passes per step — keeps stacks fair when chaotic
  stepHz: 60,
  snap: 10, // placement grid, px
};

export const MATERIALS = {
  wood: {
    label: 'Wood beam',
    color: '#b07a3e',
    dark: '#7d5426',
    light: '#d9a45f',
    grain: '#8a5f2c',
    density: 1.0,
    breakStrain: 0.22, // stretch past 22% of rest length and the beam snaps
    width: 10,
  },
  plank: {
    label: 'Plank',
    color: '#c98f4e',
    dark: '#8a5f2c',
    light: '#e8b878',
    grain: '#a06a33',
    density: 0.8,
    breakStrain: 0.16,
    width: 16,
  },
  steel: {
    label: 'Steel ball',
    color: '#8d9aa8',
    dark: '#5a6673',
    light: '#d7e0e8',
    grain: '#6d7a88',
    density: 3.2,
    breakStrain: 0.5,
    width: 0,
  },
  rubber: {
    label: 'Wheel',
    color: '#33393f',
    dark: '#1d2126',
    light: '#5b666f',
    grain: '#454f58',
    density: 1.4,
    breakStrain: 0.5,
    width: 0,
  },
  rope: {
    label: 'Rope',
    color: '#a9803e',
    dark: '#7a5c28',
    light: '#cfa85e',
    grain: '#8a6a30',
    density: 0.25,
    breakStrain: 0.6, // rope stretches, almost never snaps
    width: 4,
  },
  stone: {
    label: 'Stone block',
    color: '#9aa0a3',
    dark: '#6e7477',
    light: '#c6cbce',
    grain: '#7d8386',
    density: 2.4,
    breakStrain: 0.1, // stone is stiff: it cracks instead of bending
    width: 12,
  },
};

// Toolbar tools, in toolbar order. `kind` tells input.js what a drag does.
export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1', mat: 'wood', hint: 'Drag to place a wooden beam' },
  { id: 'plank', label: 'Plank', key: '2', mat: 'plank', hint: 'Drag to place a wide plank' },
  { id: 'ball', label: 'Steel ball', key: '3', mat: 'steel', hint: 'Click to drop a heavy steel ball' },
  { id: 'wheel', label: 'Wheel', key: '4', mat: 'rubber', hint: 'Click to place a rolling wheel' },
  { id: 'rope', label: 'Rope', key: '5', mat: 'rope', hint: 'Drag to hang a rope between two points' },
  { id: 'stone', label: 'Stone', key: '6', mat: 'stone', hint: 'Drag to place a stone block edge' },
  { id: 'pin', label: 'Pin', key: '7', mat: null, hint: 'Click a joint to pin it to the sky' },
  { id: 'erase', label: 'Erase', key: '8', mat: null, hint: 'Click a part to remove it' },
  { id: 'grab', label: 'Grab', key: '9', mat: null, hint: 'Drag parts around while the world runs' },
];

// The three goals beyond free play. Each names its win test in world.js.
export const CHALLENGES = [
  {
    id: 'bridge',
    name: 'BRIDGE THE GAP',
    goal: 'Build a bridge across the chasm, then drive the cart to the far side.',
    par: 14, // parts for 3 stars
  },
  {
    id: 'tower',
    name: 'TOWER TO THE FLAG',
    goal: 'Stack a tower that reaches the flag line — and holds for 3 seconds.',
    par: 12,
  },
  {
    id: 'star',
    name: 'KNOCK THE STAR',
    goal: 'Knock the golden star off its perch and onto the ground.',
    par: 8,
  },
  {
    id: 'free',
    name: 'FREE BUILD',
    goal: 'No goal — just build, break and rebuild. Wrecking ball included.',
    par: 0,
  },
];

export const COLORS = {
  skyTop: '#5fb2ec',
  skyBottom: '#d8f0ff',
  sun: '#ffd94d',
  hillFar: '#8ec49a',
  hillNear: '#6aa877',
  dirt: '#8a6a44',
  dirtDark: '#6e5232',
  grass: '#58a34c',
  grassLight: '#7cc06a',
  gap: '#3d2c1e',
  hud: '#20262b',
  accent: '#ffb347',
  star: '#ffd94d',
};
