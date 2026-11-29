// TUMBLEWORKS — screenshot scenes. One job: build the four judged poses,
// deterministically, from a fixed seed and a fixed number of physics steps,
// then freeze — so a headless capture always shows the same dramatic frame.
// Shot 1 (cover): bridge with the cart mid-crossing. Shot 2: tower mid-collapse.
// Shot 3: cart mid-flight off a ramp. Shot 4: wrecking ball mid-swing.

import { WORLD } from './config.js';
import { stepEngine, nearestPoint, addStick } from './physics.js';
import { makeBeam, makeBall, makeWheel, makeCart, makeBlockStack, makeWreckingBall, makeRope, makePin } from './parts.js';
import { mulberry32, range } from './random.js';
import { burst, flash } from './world.js';

const DT = 1 / WORLD.stepHz;

function stepFrozen(world, n) {
  for (let i = 0; i < n; i++) {
    stepEngine(world.engine, DT);
    world.totalBreaks = (world.totalBreaks || 0) + world.engine.breaks.length;
    for (const b of world.engine.breaks) burst(world, b.x, b.y, 10, '#c9a06a', 'dust');
    for (const hit of world.engine.impacts) burst(world, hit.x, hit.y, 5, '#cbb795', 'dust');
  }
  // Freeze the pose: stop the clock, keep the dust where it is.
  world.running = false;
  world.mode = 'play';
}

function trussBridge(world, rng) {
  const e = world.engine;
  // Deck planks across the chasm, 500 -> 780, joints every 46 px so the
  // truss feet land exactly on plank joints and weld into one structure.
  const joints = [];
  for (let x = 500; x <= 776; x += 46) joints.push(x);
  for (let i = 0; i < joints.length - 1; i++) {
    world.parts.push(makeBeam(e, joints[i], 620, joints[i + 1], 620, 'plank'));
  }
  // Anchor planks onto both banks.
  world.parts.push(makeBeam(e, 468, 620, 500, 620, 'plank'));
  world.parts.push(makeBeam(e, 776, 620, 812, 620, 'plank'));
  // Triangular truss UNDER the deck, so the cart rolls on a clean deck above
  // it: diagonals hang below the deck and a bottom chord joins their tips.
  // (A truss above the deck would block the cart's wheels at every joint.)
  const mids = [];
  for (let i = 0; i < joints.length - 1; i++) {
    const mid = (joints[i] + joints[i + 1]) / 2;
    mids.push(mid);
    world.parts.push(makeBeam(e, joints[i], 620, mid, 672, 'wood'));
    world.parts.push(makeBeam(e, mid, 672, joints[i + 1], 620, 'wood'));
  }
  for (let i = 0; i < mids.length - 1; i++) {
    world.parts.push(makeBeam(e, mids[i], 672, mids[i + 1], 672, 'wood'));
  }
  // Anchor the two lip joints to the banks, so the bridge hangs from its ends
  // instead of sliding off the lips under the cart.
  const lipL = nearestPoint(e, 500, 620, 16);
  const lipR = nearestPoint(e, 776, 620, 16);
  if (lipL) makePin(e, lipL);
  if (lipR) makePin(e, lipR);
}

function shotBridge(world) {
  const rng = mulberry32(101);
  world.challengeId = 'bridge';
  trussBridge(world, rng);
  world.cart = makeCart(world.engine, 530, 598);
  world.parts.push(world.cart);
  // Rolling start: the WHOLE cart drives itself across — every joint gets the
  // same shove, or the struts snap and the cart falls apart.
  for (const p of world.cart.points) {
    p.px = p.x - 4;
  }
  // A steel ball rolling along the left bank, clear of the cart's path — a
  // heavy ball wedged under a wheel launches it, which is fun in free play
  // but not in the cover shot.
  const ball = makeBall(world.engine, 180, 560, 15);
  world.parts.push(ball);
  ball.points[0].px = ball.points[0].x - 2;
  stepFrozen(world, 72); // 1.2 s: cart near the far lip, deck sagging under it
  flash(world, 'BRIDGE THE GAP — the cart is crossing!');
}

function shotCollapse(world) {
  const rng = mulberry32(202);
  world.challengeId = 'tower';
  const e = world.engine;
  // A tall, slightly leaning tower on the right yard (solid ground, not the
  // chasm): each level is a plank, joined to the next by diagonal braces whose
  // ends land exactly on plank joints, so the whole tower is one welded truss
  // until the hammer breaks it. Ten levels reach the flag line.
  const x = 880;
  const levels = [];
  for (let level = 0; level < 10; level++) {
    const y = 612 - level * 34;
    const w = 96 - level * 6;
    const lean = level * 2.5;
    levels.push({ y, w, lean });
    world.parts.push(makeBeam(e, x - w / 2 + lean, y, x + w / 2 + lean, y, 'plank'));
  }
  for (let level = 0; level < 9; level++) {
    const a = levels[level];
    const b = levels[level + 1];
    world.parts.push(makeBeam(e, x - a.w / 2 + a.lean, a.y, x - b.w / 2 + b.lean, b.y, 'wood'));
    world.parts.push(makeBeam(e, x + a.w / 2 + a.lean, a.y, x + b.w / 2 + b.lean, b.y, 'wood'));
    if (level % 2 === 0) {
      world.parts.push(makeBeam(e, x - a.w / 2 + a.lean, a.y, x + b.w / 2 + b.lean, b.y, 'wood'));
    }
  }
  // The hammer: a heavy ball dropped from the sky, about to land on the top.
  const hammer = makeBall(e, 897, 180, 20);
  world.parts.push(hammer);
  // A second ball already smashed through the mid floors, rolling away.
  world.parts.push(makeBall(e, 1080, 540, 16));
  stepFrozen(world, 56); // the hammer lands, the tower folds sideways — caught mid-collapse
  flash(world, 'TOWER TO THE FLAG — it held… until the hammer fell.');
}

function shotFlight(world) {
  const rng = mulberry32(303);
  world.challengeId = 'bridge';
  const e = world.engine;
  // A launch ramp on the left bank: base segments, risers and a slope whose
  // joints all coincide, so the ramp is one welded wedge.
  world.parts.push(makeBeam(e, 300, 620, 360, 620, 'plank'));
  world.parts.push(makeBeam(e, 360, 620, 420, 620, 'plank'));
  world.parts.push(makeBeam(e, 420, 620, 470, 620, 'plank'));
  world.parts.push(makeBeam(e, 360, 620, 360, 585, 'wood'));
  world.parts.push(makeBeam(e, 420, 620, 420, 560, 'wood'));
  world.parts.push(makeBeam(e, 360, 585, 420, 560, 'wood'));
  world.parts.push(makeBeam(e, 420, 560, 470, 540, 'wood'));
  world.parts.push(makeBeam(e, 360, 585, 470, 540, 'wood'));
  world.parts.push(makeBeam(e, 470, 540, 500, 520, 'wood'));
  // The cart, given a hard shove, caught over the chasm — every joint gets
  // the same launch velocity, or the cart falls apart mid-flight.
  world.cart = makeCart(e, 470, 500);
  world.parts.push(world.cart);
  for (const p of world.cart.points) {
    p.px = p.x - 9; // launch velocity, to the right
    p.py = p.y + 2;
  }
  // A truss bridge half-built below, waiting for the landing.
  trussBridge(world, rng);
  stepFrozen(world, 24); // 0.4 s: cart airborne over the gap, wheels spinning
  flash(world, 'BRIDGE THE GAP — launched! Will it stick the landing?');
}

function shotWrecker(world) {
  const rng = mulberry32(404);
  world.challengeId = 'free';
  const e = world.engine;
  // An X-braced gantry crane: two posts, a top beam, crossing diagonals and a
  // mid rail — a stiff frame that holds the wrecking ball without folding.
  world.parts.push(makeBeam(e, 200, 612, 200, 440, 'wood'));
  world.parts.push(makeBeam(e, 330, 612, 330, 440, 'wood'));
  world.parts.push(makeBeam(e, 200, 440, 330, 440, 'plank'));
  world.parts.push(makeBeam(e, 200, 612, 330, 440, 'wood'));
  world.parts.push(makeBeam(e, 330, 612, 200, 440, 'wood'));
  world.parts.push(makeBeam(e, 200, 526, 330, 526, 'wood'));
  // Bolt the crane's feet to the yard, so the swing cannot tip it.
  const footL = nearestPoint(e, 200, 612, 16);
  const footR = nearestPoint(e, 330, 612, 16);
  if (footL) makePin(e, footL);
  if (footR) makePin(e, footR);
  // The wrecking ball: a rope from the top beam, the ball already swung out
  // toward the stack and moving fast — caught mid-swing, rope taut.
  const rope = makeRope(e, 265, 440, 400, 540);
  world.parts.push(rope);
  const ball = makeBall(e, 400, 558, 22);
  world.parts.push(ball);
  const link = addStick(e, rope.points[rope.points.length - 1], ball.points[0], 0.3, 'rope', 5);
  void link;
  // Swing it: every rope joint past the pivot, plus the ball, gets the shove.
  for (let i = 1; i < rope.points.length; i++) {
    rope.points[i].px = rope.points[i].x - 7;
    rope.points[i].py = rope.points[i].y + 1;
  }
  ball.points[0].px = ball.points[0].x - 7;
  ball.points[0].py = ball.points[0].y + 1;
  // The block stack about to be hit — on the left bank, inside the ball's arc.
  for (const p of makeBlockStack(e, 450, 620, 4)) world.parts.push(p);
  stepFrozen(world, 26); // the ball arcs into the stack — blocks start to fly
  flash(world, 'FREE BUILD — crane, wrecking ball, and a stack that had it coming.');
}

// Builds shot n (1..4) into the world and freezes it. Returns the shot title.
export function buildShot(world, n) {
  // Clean slate, keep the terrain.
  const keepGround = world.engine.ground;
  const fresh = world.engine;
  fresh.points.length = 0;
  fresh.sticks.length = 0;
  fresh.circles.length = 0;
  fresh.breaks.length = 0;
  fresh.impacts.length = 0;
  fresh.ground = keepGround;
  world.parts = [];
  world.particles = [];
  world.cart = null;
  world.star = null;
  world.won = false;
  world.partsUsed = 0;
  world.running = true;
  world.shake = 0;
  if (n === 1) { shotBridge(world); }
  else if (n === 2) { shotCollapse(world); }
  else if (n === 3) { shotFlight(world); }
  else { shotWrecker(world); }
  world.partsUsed = world.parts.length;
  return `${n}-${['bridge', 'collapse', 'flight', 'wrecker'][n - 1]}`;
}
