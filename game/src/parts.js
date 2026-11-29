// TUMBLEWORKS — part factories. One job: turn a player's drag or click into
// engine points, sticks and circles, with the right material and weight.
// A part is a small group the game can count, erase and score as one piece.

import { MATERIALS } from './config.js';
import { addPoint, addStick, addCircle, weldPoint } from './physics.js';

// A beam or plank: two joints joined by one stick. Short drags are rejected
// by the caller so a tap never litters the world with dots. Endpoints weld
// onto nearby joints, so a beam dragged onto a structure joins it.
export function makeBeam(engine, x1, y1, x2, y2, matName) {
  const mat = MATERIALS[matName];
  const inv = 1 / mat.density;
  const a = weldPoint(engine, x1, y1, inv, 3);
  const b = weldPoint(engine, x2, y2, inv, 3);
  if (a === b || Math.hypot(b.x - a.x, b.y - a.y) < 4) {
    return { kind: matName, points: [a, b], sticks: [], circles: [] };
  }
  const stick = addStick(engine, a, b, mat.breakStrain, matName, mat.width);
  return { kind: matName, points: [a, b], sticks: [stick], circles: [] };
}

// A stone block edge: same shape as a beam, stiffer and heavier.
export function makeStone(engine, x1, y1, x2, y2) {
  return makeBeam(engine, x1, y1, x2, y2, 'stone');
}

// A steel ball: one heavy point with a radius, so it rolls and smashes.
export function makeBall(engine, x, y, radius = 16) {
  const mat = MATERIALS.steel;
  const p = addPoint(engine, x, y, 1 / mat.density, radius);
  const c = addCircle(engine, p, radius, 'steel');
  return { kind: 'steel', points: [p], sticks: [], circles: [c] };
}

// A wheel: a rolling circle with a hub joint, so carts can bolt a chassis to it.
export function makeWheel(engine, x, y, radius = 22) {
  const mat = MATERIALS.rubber;
  const p = addPoint(engine, x, y, 1 / mat.density, radius);
  const c = addCircle(engine, p, radius, 'rubber');
  return { kind: 'rubber', points: [p], sticks: [], circles: [c], hub: p };
}

// A rope: a chain of small joints that sags under its own weight. The ends
// can be pinned to anchors or left to dangle from whatever they touch.
export function makeRope(engine, x1, y1, x2, y2) {
  const mat = MATERIALS.rope;
  const segs = Math.max(3, Math.round(Math.hypot(x2 - x1, y2 - y1) / 26));
  const points = [];
  const sticks = [];
  let prev = null;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    // Only the ends weld: a rope hooks onto what it hangs from, the middle sags free.
    const p = (i === 0 || i === segs) ? weldPoint(engine, px, py, 1 / mat.density, 2) : addPoint(engine, px, py, 1 / mat.density, 2);
    points.push(p);
    if (prev) sticks.push(addStick(engine, prev, p, mat.breakStrain, 'rope', mat.width));
    prev = p;
  }
  return { kind: 'rope', points, sticks, circles: [] };
}

// A pin: freeze a joint in the sky, so structures have something to hang from.
export function makePin(engine, point) {
  point.invMass = 0;
  point.px = point.x;
  point.py = point.y;
  return { kind: 'pin', points: [point], sticks: [], circles: [] };
}

// A cart: two wheels joined by a chassis beam — the vehicle every challenge
// drives, and the thing screenshots catch mid-flight. The chassis rides 26 px
// above the wheel centres, clear of the wheels, so the wheels roll free.
export function makeCart(engine, x, y) {
  const wheelL = makeWheel(engine, x - 34, y, 20);
  const wheelR = makeWheel(engine, x + 34, y, 20);
  const chassis = makeBeam(engine, x - 34, y - 26, x + 34, y - 26, 'wood');
  const strutL = addStick(engine, wheelL.hub, chassis.points[0], 0.6, 'wood', 6);
  const strutR = addStick(engine, wheelR.hub, chassis.points[1], 0.6, 'wood', 6);
  const cabin = addPoint(engine, x, y - 44, 1, 3);
  const cabL = addStick(engine, cabin, chassis.points[0], 0.6, 'wood', 6);
  const cabR = addStick(engine, cabin, chassis.points[1], 0.6, 'wood', 6);
  return {
    kind: 'cart',
    points: [wheelL.hub, wheelR.hub, ...chassis.points, cabin],
    sticks: [...chassis.sticks, strutL, strutR, cabL, cabR],
    circles: [wheelL.circles[0], wheelR.circles[0]],
    wheels: [wheelL.hub, wheelR.hub],
    body: cabin,
  };
}

// A block stack: planks crossed like a little tower, for wrecking practice.
export function makeBlockStack(engine, x, groundY, levels) {
  const parts = [];
  for (let i = 0; i < levels; i++) {
    const y = groundY - 14 - i * 30;
    const w = 64 - i * 6;
    parts.push(makeBeam(engine, x - w / 2, y, x + w / 2, y, 'plank'));
    parts.push(makeBeam(engine, x - w / 2, y - 12, x - w / 2, y + 12, 'wood'));
    parts.push(makeBeam(engine, x + w / 2, y - 12, x + w / 2, y + 12, 'wood'));
  }
  return parts;
}

// A wrecking ball: a heavy steel ball hung from a pinned rope — pull it back,
// let go, and watch the stack fall.
export function makeWreckingBall(engine, anchorX, anchorY, length = 190) {
  const anchor = addPoint(engine, anchorX, anchorY, 0, 2);
  const rope = makeRope(engine, anchorX, anchorY, anchorX, anchorY + length);
  rope.points[0].invMass = 0;
  rope.points[0].px = anchorX;
  rope.points[0].py = anchorY;
  const ball = makeBall(engine, anchorX, anchorY + length + 18, 26);
  const link = addStick(engine, rope.points[rope.points.length - 1], ball.points[0], 0.3, 'rope', 5);
  return { kind: 'wrecker', anchor, rope, ball, link };
}
