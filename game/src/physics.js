// TUMBLEWORKS — the physics engine. One job: move points, keep sticks at rest
// length, collide with the ground, and report what broke or hit hard.
// Verlet integration: a point remembers where it was, so velocity is implicit
// and stacks stay stable when the scene gets chaotic.

import { WORLD } from './config.js';

export function createEngine() {
  return {
    points: [], // {x, y, px, py, invMass, r, id}
    sticks: [], // {a, b, rest, maxStrain, mat, w, broken, id}
    circles: [], // {p, r, mat, id} — a circle is a point with a radius
    ground: [], // {x1, y1, x2, y2} terrain segments
    breaks: [], // {x, y} where a stick snapped this step
    impacts: [], // {x, y, power} hard hits this step, for dust + shake
    nextId: 1,
    time: 0,
  };
}

export function addPoint(engine, x, y, invMass, radius = 0) {
  const p = { x, y, px: x, py: y, invMass, r: radius, id: engine.nextId++ };
  engine.points.push(p);
  return p;
}

export function addStick(engine, a, b, maxStrain, mat, width) {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  const s = { a, b, rest, maxStrain, mat, w: width, broken: false, id: engine.nextId++ };
  engine.sticks.push(s);
  return s;
}

export function addCircle(engine, point, radius, mat) {
  const c = { p: point, r: radius, mat, id: engine.nextId++ };
  point.r = radius;
  engine.circles.push(c);
  return c;
}

export function setGround(engine, segments) {
  engine.ground = segments;
}

// Welding: a new joint snaps onto the structure it touches, so beams the
// player drags actually join instead of stacking as loose sticks. It reuses
// a point within 12 px, splits a stick it lands on (a T-junction becomes a
// real joint), and only then makes a fresh point.
export function weldPoint(engine, x, y, invMass, radius = 3) {
  for (const p of engine.points) {
    if (Math.hypot(p.x - x, p.y - y) < 12) return p;
  }
  for (const s of engine.sticks) {
    if (s.broken) continue;
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    const t = ((x - s.a.x) * dx + (y - s.a.y) * dy) / len2;
    if (t < 0.05 || t > 0.95) continue;
    const cx = s.a.x + dx * t;
    const cy = s.a.y + dy * t;
    if (Math.hypot(cx - x, cy - y) < 10) {
      const p = addPoint(engine, cx, cy, invMass, radius);
      addStick(engine, s.a, p, s.maxStrain, s.mat, s.w);
      addStick(engine, p, s.b, s.maxStrain, s.mat, s.w);
      s.broken = true;
      const i = engine.sticks.indexOf(s);
      if (i >= 0) engine.sticks.splice(i, 1);
      return p;
    }
  }
  return addPoint(engine, x, y, invMass, radius);
}

function collidePointWithGround(engine, p, damp) {
  for (const g of engine.ground) {
    const dx = g.x2 - g.x1;
    const dy = g.y2 - g.y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) continue;
    let t = ((p.x - g.x1) * dx + (p.y - g.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = g.x1 + dx * t;
    const cy = g.y1 + dy * t;
    let ox = p.x - cx;
    let oy = p.y - cy;
    const dist = Math.hypot(ox, oy);
    const minDist = p.r;
    if (dist < minDist) {
      if (dist < 0.001) { ox = 0; oy = -1; }
      else { ox /= dist; oy /= dist; }
      const push = minDist - dist;
      p.x += ox * push;
      p.y += oy * push;
      // Friction: joints grip the ground (they are the structure's feet), while
      // round wheels and balls roll — so a bridge stays put but a cart rolls.
      // Applied once per step (see stepEngine): per-iteration friction would
      // brake a wheel to a stop while its chassis kept driving, snapping struts.
      if (damp) {
        const grip = p.r >= 10 ? 0.08 : 0.6;
        const vx = p.x - p.px;
        const vy = p.y - p.py;
        const along = vx * -oy + vy * ox; // tangent component
        p.px += -oy * along * grip;
        p.py += ox * along * grip;
      }
      const speed = Math.hypot(p.x - p.px, p.y - p.py);
      if (speed > 260 && engine.impacts.length < 24) {
        engine.impacts.push({ x: p.x, y: p.y, power: Math.min(1, speed / 900) });
      }
    }
  }
}

function collideCircles(engine) {
  const cs = engine.circles;
  for (let i = 0; i < cs.length; i++) {
    for (let j = i + 1; j < cs.length; j++) {
      const a = cs[i].p;
      const b = cs[j].p;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = cs[i].r + cs[j].r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 < 0.0001) continue;
      const d = Math.sqrt(d2);
      const overlap = (min - d) / d;
      const wa = a.invMass / (a.invMass + b.invMass);
      const wb = 1 - wa;
      // Push the centres apart, and carry their previous positions along:
      // a positional fix must not invent velocity, or a deep overlap — a ball
      // rolling under a wheel — launches both bodies across the screen.
      const ax = -dx * overlap * wa;
      const ay = -dy * overlap * wa;
      const bx = dx * overlap * wb;
      const by = dy * overlap * wb;
      a.x += ax; a.y += ay; a.px += ax; a.py += ay;
      b.x += bx; b.y += by; b.px += bx; b.py += by;
    }
  }
}

// Points rest on beams, not just on the ground: a wheel rolls along a deck,
// a ball lands on a plank. Without this, carts fall straight through bridges.
function collidePointsWithSticks(engine, damp) {
  for (const p of engine.points) {
    if (p.invMass === 0) continue;
    for (const s of engine.sticks) {
      if (s.broken) continue;
      if (s.a === p || s.b === p) continue;
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const len2 = dx * dx + dy * dy;
      if (len2 === 0) continue;
      const t = ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / len2;
      if (t < 0.03 || t > 0.97) continue; // near a joint — the joints handle it
      const cx = s.a.x + dx * t;
      const cy = s.a.y + dy * t;
      let ox = p.x - cx;
      let oy = p.y - cy;
      const dist = Math.hypot(ox, oy);
      const minDist = p.r + s.w / 2;
      if (dist < minDist) {
        if (dist < 0.001) { ox = 0; oy = -1; } else { ox /= dist; oy /= dist; }
        const push = minDist - dist;
        p.x += ox * push;
        p.y += oy * push;
        // A little grip along the beam, so a wheel can climb a sagging deck.
        // Once per step only (see stepEngine): per-iteration grip brakes a
        // rolling wheel while its chassis keeps driving, snapping struts.
        if (damp) {
          const vx = p.x - p.px;
          const vy = p.y - p.py;
          const along = vx * -oy + vy * ox;
          p.px += -oy * along * 0.15;
          p.py += ox * along * 0.15;
        }
      }
    }
  }
}

export function stepEngine(engine, dt) {
  engine.breaks.length = 0;
  engine.impacts.length = 0;
  engine.time += dt;
  const g = WORLD.gravity * dt * dt;

  // Integrate: every free point falls, keeps its momentum, loses a little to air.
  for (const p of engine.points) {
    if (p.invMass === 0) continue;
    const nx = p.x + (p.x - p.px) * WORLD.damping;
    const ny = p.y + (p.y - p.py) * WORLD.damping + g;
    p.px = p.x;
    p.py = p.y;
    p.x = nx;
    p.y = ny;
  }

  // Relax constraints: sticks pull their ends back to rest length.
  for (let iter = 0; iter < WORLD.constraintIterations; iter++) {
    for (const s of engine.sticks) {
      if (s.broken) continue;
      const dx = s.b.x - s.a.x;
      const dy = s.b.y - s.a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.0001) continue;
      const strain = (dist - s.rest) / s.rest;
      if (Math.abs(strain) > s.maxStrain) {
        s.broken = true;
        engine.breaks.push({ x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 });
        continue;
      }
      const diff = (dist - s.rest) / dist;
      const wa = s.a.invMass / (s.a.invMass + s.b.invMass);
      const wb = 1 - wa;
      s.a.x += dx * diff * wa;
      s.a.y += dy * diff * wa;
      s.b.x -= dx * diff * wb;
      s.b.y -= dy * diff * wb;
    }
    collideCircles(engine);
    collidePointsWithSticks(engine, iter === 0);
    for (const p of engine.points) collidePointWithGround(engine, p, iter === 0);
  }

  // Walls: keep everything inside the world.
  for (const p of engine.points) {
    if (p.x < p.r) p.x = p.r;
    if (p.x > WORLD.width - p.r) p.x = WORLD.width - p.r;
    if (p.y > WORLD.height - p.r) p.y = WORLD.height - p.r;
  }
}

// Remove every stick + circle touching a point (erase tool), and orphaned points.
export function removeNear(engine, x, y, radius) {
  let removed = 0;
  const deadPoints = new Set();
  for (const c of engine.circles) {
    if (Math.hypot(c.p.x - x, c.p.y - y) < radius + c.r) deadPoints.add(c.p);
  }
  engine.circles = engine.circles.filter((c) => !deadPoints.has(c.p));
  for (const s of engine.sticks) {
    const mx = (s.a.x + s.b.x) / 2;
    const my = (s.a.y + s.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius + 24 || Math.hypot(s.a.x - x, s.a.y - y) < radius || Math.hypot(s.b.x - x, s.b.y - y) < radius) {
      s.broken = true;
      removed++;
    }
  }
  engine.sticks = engine.sticks.filter((s) => !s.broken);
  for (const p of deadPoints) {
    const i = engine.points.indexOf(p);
    if (i >= 0) engine.points.splice(i, 1);
  }
  engine.points = engine.points.filter((p) => {
    if (p.invMass === 0) return true; // pinned anchors stay
    const used = engine.sticks.some((s) => s.a === p || s.b === p) || engine.circles.some((c) => c.p === p);
    return used;
  });
  return removed;
}

export function nearestPoint(engine, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const p of engine.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
