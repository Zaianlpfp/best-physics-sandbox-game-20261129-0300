// TUMBLEWORKS — bootstrap and game loop. One job: wire the canvas, the
// toolbar and the challenge buttons to the world, and run the fixed-step loop.
// A `?shot=1..4` URL builds one frozen screenshot scene instead of the game.

import { WORLD, TOOLS, CHALLENGES } from './config.js';
import { createWorld, setChallenge, resetWorld, tickWorld, challengeOf, spawnWreckingBall, gustWind, flash } from './world.js';
import { renderWorld } from './render.js';
import { createInput, drawGhost } from './input.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = WORLD.width;
canvas.height = WORLD.height;

const world = createWorld();
setChallenge(world, 'bridge');

// --- toolbar ---------------------------------------------------------------

const toolbarEl = document.getElementById('toolbar');
const hintEl = document.getElementById('hint');
const statsEl = document.getElementById('stats');
const goalEl = document.getElementById('goal');
const challengeEl = document.getElementById('challenges');
const playBtn = document.getElementById('play-btn');
const messageEl = document.getElementById('message');
const winEl = document.getElementById('win-banner');

function refreshToolbar(activeId) {
  for (const btn of toolbarEl.querySelectorAll('[data-tool]')) {
    btn.classList.toggle('active', btn.dataset.tool === activeId);
  }
}

function setHint(text) {
  hintEl.textContent = text;
}

function refreshStats() {
  const c = challengeOf(world);
  goalEl.textContent = `${c.name} — ${c.goal}`;
  statsEl.textContent = `Parts: ${world.partsUsed}  •  Mode: ${world.mode === 'play' ? 'PLAY ▶ physics running' : 'BUILD ❚❚ paused'}  •  Space = play/pause`;
  playBtn.textContent = world.running ? '❚❚ Pause' : '▶ Play';
  playBtn.classList.toggle('playing', world.running);
}

function refreshChallenges() {
  challengeEl.innerHTML = '';
  for (const c of CHALLENGES) {
    const b = document.createElement('button');
    b.textContent = c.name;
    b.className = 'challenge-btn' + (c.id === world.challengeId ? ' active' : '');
    b.addEventListener('click', () => {
      setChallenge(world, c.id);
      input.setTool('beam');
      refreshChallenges();
      refreshStats();
      hideWin();
    });
    challengeEl.appendChild(b);
  }
}

function showWin() {
  winEl.textContent = `★ CHALLENGE COMPLETE — ${world.stars} star${world.stars === 1 ? '' : 's'}! ★  Build it again with fewer parts for 3 stars.`;
  winEl.classList.add('show');
}

function hideWin() {
  winEl.classList.remove('show');
}

const ui = {
  refreshToolbar,
  setHint,
  refreshStats,
  togglePlay() {
    world.running = !world.running;
    world.mode = world.running ? 'play' : 'build';
    if (world.running) flash(world, 'Physics running — watch it hold… or fall.');
    refreshStats();
  },
  reset() {
    resetWorld(world);
    hideWin();
    refreshStats();
  },
  clearAll() {
    resetWorld(world);
    hideWin();
    refreshStats();
    flash(world, 'Cleared. Build something new.');
  },
  gust() {
    gustWind(world);
    refreshStats();
  },
  wrecker() {
    spawnWreckingBall(world);
    refreshStats();
  },
};

const input = createInput(world, canvas, ui);

for (const tool of TOOLS) {
  const b = document.createElement('button');
  b.textContent = `${tool.label} [${tool.key}]`;
  b.dataset.tool = tool.id;
  b.className = 'tool-btn' + (tool.id === 'beam' ? ' active' : '');
  b.addEventListener('click', () => input.setTool(tool.id));
  toolbarEl.appendChild(b);
}

document.getElementById('play-btn').addEventListener('click', () => ui.togglePlay());
document.getElementById('reset-btn').addEventListener('click', () => ui.reset());
document.getElementById('clear-btn').addEventListener('click', () => ui.clearAll());
document.getElementById('wind-btn').addEventListener('click', () => ui.gust());
document.getElementById('wreck-btn').addEventListener('click', () => ui.wrecker());

refreshChallenges();
refreshStats();
setHint('Drag to place a wooden beam — then press ▶ Play and watch it hold… or fall.');

// --- screenshot mode -------------------------------------------------------

const params = new URLSearchParams(location.search);
const shot = Number(params.get('shot') || 0);
let shotMode = false;
if (shot >= 1 && shot <= 4) {
  shotMode = true;
  buildShot(world, shot);
  refreshChallenges();
  refreshStats();
  document.title = `TUMBLEWORKS shot ${shot}`;
}

// --- loop ------------------------------------------------------------------

let last = performance.now();
let acc = 0;
const STEP = 1000 / WORLD.stepHz;

function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  if (!shotMode) {
    acc += dt;
    while (acc >= STEP) {
      tickWorld(world, STEP / 1000);
      acc -= STEP;
    }
  }
  renderWorld(ctx, world, now / 1000);
  drawGhost(ctx, input);
  if (world.message && world.engine.time - world.messageAt < 4) {
    messageEl.textContent = world.message;
    messageEl.classList.add('show');
  } else {
    messageEl.classList.remove('show');
  }
  if (world.won) showWin();
  requestAnimationFrame(frame);
}

window.addEventListener('error', (ev) => {
  document.title = `TUMBLEWORKS ERROR: ${ev.message}`;
});

requestAnimationFrame(frame);
document.title = 'TUMBLEWORKS — Physics Sandbox';
