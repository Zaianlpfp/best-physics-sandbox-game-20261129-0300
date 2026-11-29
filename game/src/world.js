// TUMBLEWORKS — the world. One job: own the game state — the terrain, the
// parts the player built, the active challenge and its win test, the score,
// and the dust and sparks that show force. main.js drives it; render.js draws it.

import { WORLD, CHALLENGES, COLORS } from './config.js';
import { createEngine, setGround, stepEngine, removeNear, nearestPoint } from './physics.js';
import { makeBeam, makeBall, makeWheel, makeRope, makePin, makeCart, makeBlockStack, makeWreckingBall } from './parts.js';
import { mulberry32, range } from './random.js';

// Terrain: a ground polyline with a chasm in the middle for the bridge
// challenge, a flat yard on the left and a high plateau on the right.
export function buildTerrain() {
  const gy = 620; // ground line
  return [
    { x1: 0, y1: gy, x2: 500, y2: gy },
    { x1: 500, y1: gy, x2: 520, y2: 700 }, // chasm left wall
    { x1: 520, y1: 700, x2: 760, y2: 700 }, // chasm floor, deep down
    { x1: 760, y1: 700, x2: 780, y2: gy }, // chasm right wall
    { x1: 780, y1: gy, x2: 1280, y2: gy },
  ];
}

export function groundHeightAt(x) {
  if (x >= 500 && x <= 780) return 700; // over the chasm the floor is deep
  return 620;
}

export function createWorld() {
  const engine = createEngine();
  setGround(engine, buildTerrain());
  const world = {
    engine,
    challengeId: 'bridge',
    parts: [], // every part object, for counting + scoring
    particles: [], // {x, y, vx, vy, life, size, color, kind}
    cart: null,
    star: null, // {point, x, y} the golden star crate for the star challenge
    flagY: 300, // tower challenge: reach this height
    flagHeld: 0, // seconds the tower has held above the flag line
    mode: 'build', // 'build' (physics paused) or 'play'
    running: false,
    won: false,
    winAt: 0,
    stars: 0,
    partsUsed: 0,
    shake: 0,
    wind: 0, // gust strength, decays to zero
    message: '',
    messageAt: 0,
    rng: mulberry32(20261129),
    clouds: [],
    birds: [],
  };
  // Decorative clouds + birds, seeded so every load looks the same.
  for (let i = 0; i < 5; i++) {
    world.clouds.push({ x: range(world.rng, 0, 1280), y: range(world.rng, 40, 180), s: range(world.rng, 0.7, 1.5), v: range(world.rng, 4, 10) });
  }
  for (let i = 0; i < 3; i++) {
    world.birds.push({ x: range(world.rng, 100, 1100), y: range(world.rng, 90, 200), v: range(world.rng, 18, 30), ph: range(world.rng, 0, 6) });
  }
  return world;
}

export function challengeOf(world) {
  return CHALLENGES.find((c) => c.id === world.challengeId) ?? CHALLENGES[0];
}

export function setChallenge(world, id) {
  world.challengeId = id;
  world.won = false;
  world.winAt = 0;
  world.stars = 0;
  world.flagHeld = 0;
  resetWorld(world);
}

export function resetWorld(world) {
  const keepGround = world.engine.ground;
  const fresh = createEngine();
  setGround(fresh, keepGround);
  world.engine = fresh;
  world.parts = [];
  world.particles = [];
  world.cart = null;
  world.star = null;
  world.partsUsed = 0;
  world.mode = 'build';
  world.running = false;
  world.won = false;
  world.shake = 0;
  world.wind = 0;
  setupChallenge(world);
}

// Fixed props for each challenge: the cart, the star perch, the flag line.
function setupChallenge(world) {
  const e = world.engine;
  if (world.challengeId === 'bridge' || world.challengeId === 'free') {
    world.cart = makeCart(e, 150, groundHeightAt(150) - 22);
    world.parts.push(world.cart);
  }
  if (world.challengeId === 'star') {
    // A golden star crate balanced on a wooden perch at the right plateau.
    const perch = makeBeam(e, 980, 560, 1100, 560, 'wood');
    const legL = makeBeam(e, 1000, 560, 1000, 620, 'wood');
    const legR = makeBeam(e, 1080, 560, 1080, 620, 'wood');
    const starBall = makeBall(e, 1040, 530, 18);
    world.star = { point: starBall.points[0], startY: 530 };
    world.parts.push(perch, legL, legR, starBall);
    world.cart = makeCart(e, 150, groundHeightAt(150) - 22);
    world.parts.push(world.cart);
  }
  if (world.challengeId === 'tower') {
    // A starter platform so the first beam has somewhere to sit.
    const base = makeBeam(e, 560, 612, 720, 612, 'plank');
    world.parts.push(base);
  }
  if (world.challengeId === 'free') {
    for (const p of makeBlockStack(e, 1050, 620, 4)) world.parts.push(p);
    const wrecker = makeWreckingBall(e, 860, 120, 200);
    world.parts.push(wrecker);
  }
}

// --- player actions -------------------------------------------------------

export function placePart(world, tool, x1, y1, x2, y2) {
  const e = world.engine;
  let part = null;
  if (tool === 'beam') part = makeBeam(e, x1, y1, x2, y2, 'wood');
  else if (tool === 'plank') part = makeBeam(e, x1, y1, x2, y2, 'plank');
  else if (tool === 'stone') part = makeBeam(e, x1, y1, x2, y2, 'stone');
  else if (tool === 'rope') part = makeRope(e, x1, y1, x2, y2);
  else if (tool === 'ball') part = makeBall(e, x1, y1, 16);
  else if (tool === 'wheel') part = makeWheel(e, x1, y1, 22);
  if (part) {
    world.parts.push(part);
    world.partsUsed++;
    return part;
  }
  return null;
}

export function pinNearest(world, x, y) {
  const p = nearestPoint(world.engine, x, y, 28);
  if (!p) return false;
  makePin(world.engine, p);
  burst(world, x, y, 8, '#ffd94d', 'spark');
  return true;
}

export function eraseNear(world, x, y) {
  const n = removeNear(world.engine, x, y, 26);
  if (n > 0) burst(world, x, y, 10, '#b0a89a', 'dust');
  return n;
}

export function spawnWreckingBall(world) {
  const wrecker = makeWreckingBall(world.engine, 640, 110, 210);
  world.parts.push(wrecker);
  world.partsUsed++;
  flash(world, 'Wrecking ball! Drag it back, then let go.');
}

export function gustWind(world) {
  world.wind = (Math.random() > 0.5 ? 1 : -1) * 420;
  flash(world, 'Wind gust!');
}

export function flash(world, text) {
  world.message = text;
  world.messageAt = world.engine.time;
}

// --- particles + shake ----------------------------------------------------

export function burst(world, x, y, n, color, kind) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = range(world.rng, 40, 220);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: range(world.rng, 0.35, 0.8),
      maxLife: 0.8,
      size: range(world.rng, 2, 5),
      color,
      kind,
    });
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);
}

function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 500 * dt;
    p.vx *= 0.98;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

// --- goals ----------------------------------------------------------------

function starCount(world) {
  const par = challengeOf(world).par;
  if (!par) return 0;
  if (world.partsUsed <= par) return 3;
  if (world.partsUsed <= par + 6) return 2;
  return 1;
}

function win(world, text) {
  if (world.won) return;
  world.won = true;
  world.winAt = world.engine.time;
  world.stars = starCount(world);
  flash(world, text);
  for (let i = 0; i < 60; i++) {
    burst(world, range(world.rng, 300, 980), range(world.rng, 120, 300), 1, ['#ffd94d', '#ff8a5c', '#7cc06a', '#5fb2ec'][i % 4], 'spark');
  }
}

function checkGoals(world, dt) {
  if (world.won) return;
  const e = world.engine;
  if (world.challengeId === 'bridge' && world.cart) {
    const cx = (world.cart.wheels[0].x + world.cart.wheels[1].x) / 2;
    if (cx > 820 && world.cart.wheels.every((w) => w.y < 640)) {
      win(world, 'BRIDGE CROSSED! The cart made it over the chasm. Challenge complete!');
    }
  }
  if (world.challengeId === 'tower') {
    const top = Math.min(...e.points.map((p) => p.y));
    if (top < world.flagY) {
      world.flagHeld += dt;
      if (world.flagHeld > 3) win(world, 'TOWER HELD! It reached the flag and stood. Challenge complete!');
    } else {
      world.flagHeld = 0;
    }
  }
  if (world.challengeId === 'star' && world.star) {
    if (world.star.point.y > 600) {
      win(world, 'STAR DOWN! It hit the ground. Challenge complete!');
    }
  }
}

// --- the tick -------------------------------------------------------------

export function tickWorld(world, dt) {
  const e = world.engine;
  if (world.running) {
    if (world.wind !== 0) {
      for (const p of e.points) {
        if (p.invMass > 0) p.x += world.wind * dt * dt * 0.6;
      }
      world.wind *= Math.pow(0.5, dt * 1.2);
      if (Math.abs(world.wind) < 5) world.wind = 0;
    }
    stepEngine(e, dt);
    for (const b of e.breaks) {
      burst(world, b.x, b.y, 14, '#c9a06a', 'dust');
      burst(world, b.x, b.y, 6, '#ffd94d', 'spark');
      world.shake = Math.min(10, world.shake + 5);
    }
    for (const hit of e.impacts) {
      burst(world, hit.x, hit.y, Math.round(4 + hit.power * 10), '#cbb795', 'dust');
      world.shake = Math.min(8, world.shake + hit.power * 4);
    }
    checkGoals(world, dt);
  }
  updateParticles(world, dt);
  world.shake *= Math.pow(0.02, dt);
  if (world.shake < 0.2) world.shake = 0;
  for (const c of world.clouds) {
    c.x += c.v * dt;
    if (c.x > 1360) c.x = -120;
  }
  for (const b of world.birds) {
    b.x += b.v * dt;
    if (b.x > 1340) b.x = -40;
  }
}

export { COLORS };
