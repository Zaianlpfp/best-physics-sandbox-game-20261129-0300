// TUMBLEWORKS — input. One job: turn mouse, touch and keyboard into game
// actions — pick a tool, drag a part into place with a snap grid and a ghost
// preview, grab parts while the world runs, and the keyboard shortcuts.

import { WORLD, TOOLS } from './config.js';
import { placePart, pinNearest, eraseNear } from './world.js';
import { nearestPoint } from './physics.js';

export function createInput(world, canvas, ui) {
  const input = {
    tool: 'beam',
    dragging: false,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    grabbed: null,
    snapOn: true,
  };

  function canvasPos(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - r.left) / r.width) * WORLD.width,
      y: ((ev.clientY - r.top) / r.height) * WORLD.height,
    };
  }

  function snap(v) {
    return input.snapOn ? Math.round(v / WORLD.snap) * WORLD.snap : v;
  }

  function setTool(id) {
    input.tool = id;
    input.dragging = false;
    input.grabbed = null;
    ui.refreshToolbar(id);
    const tool = TOOLS.find((t) => t.id === id);
    if (tool) ui.setHint(tool.hint);
  }

  canvas.addEventListener('pointerdown', (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    const p = canvasPos(ev);
    input.startX = snap(p.x);
    input.startY = snap(p.y);
    input.curX = input.startX;
    input.curY = input.startY;
    if (input.tool === 'ball' || input.tool === 'wheel') {
      placePart(world, input.tool, input.startX, input.startY, input.startX, input.startY);
      ui.refreshStats();
      return;
    }
    if (input.tool === 'pin') {
      if (pinNearest(world, p.x, p.y)) ui.refreshStats();
      return;
    }
    if (input.tool === 'erase') {
      if (eraseNear(world, p.x, p.y) > 0) ui.refreshStats();
      return;
    }
    if (input.tool === 'grab') {
      input.grabbed = nearestPoint(world.engine, p.x, p.y, 40);
      return;
    }
    input.dragging = true;
  });

  canvas.addEventListener('pointermove', (ev) => {
    const p = canvasPos(ev);
    input.curX = snap(p.x);
    input.curY = snap(p.y);
    if (input.grabbed) {
      input.grabbed.x = p.x;
      input.grabbed.y = p.y;
      input.grabbed.px = p.x;
      input.grabbed.py = p.y;
    }
    if (input.tool === 'erase') eraseNear(world, p.x, p.y);
  });

  canvas.addEventListener('pointerup', () => {
    if (input.dragging) {
      const len = Math.hypot(input.curX - input.startX, input.curY - input.startY);
      if (len >= 24) {
        placePart(world, input.tool, input.startX, input.startY, input.curX, input.curY);
        ui.refreshStats();
      }
    }
    input.dragging = false;
    input.grabbed = null;
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA')) return;
    const tool = TOOLS.find((t) => t.key === ev.key);
    if (tool) { setTool(tool.id); return; }
    if (ev.code === 'Space') { ev.preventDefault(); ui.togglePlay(); }
    else if (ev.key === 'r' || ev.key === 'R') ui.reset();
    else if (ev.key === 'c' || ev.key === 'C') ui.clearAll();
    else if (ev.key === 'g' || ev.key === 'G') ui.gust();
    else if (ev.key === 'b' || ev.key === 'B') ui.wrecker();
    else if (ev.key === 'Delete' || ev.key === 'Backspace') { setTool('erase'); }
  });

  input.setTool = setTool;
  return input;
}

// Ghost preview: the part the player is about to place, drawn over the world.
export function drawGhost(ctx, input) {
  if (!input.dragging) return;
  const len = Math.hypot(input.curX - input.startX, input.curY - input.startY);
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = '#20262b';
  ctx.lineWidth = input.tool === 'plank' ? 16 : input.tool === 'stone' ? 12 : input.tool === 'rope' ? 4 : 10;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(input.startX, input.startY);
  ctx.lineTo(input.curX, input.curY);
  ctx.stroke();
  ctx.setLineDash([]);
  if (len >= 24) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#20262b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(len)} px`, input.curX + 10, input.curY - 10);
  }
  ctx.restore();
}
