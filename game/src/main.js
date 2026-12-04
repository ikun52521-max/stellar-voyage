// Stellar Voyage — bootstrap: input, fixed-step loop, deterministic shot modes.
// URL params: ?seed=N (default 1), ?shot=start|play|survey|end.
// Shot modes fly the game with the autopilot before the first paint, so a
// screenshot of the same seed is the same picture every time.
import { createGame, debugSummary, DT, restartGame, startDemo, startGame, update } from './game.js';
import { draw, VIEW_H, VIEW_W } from './render.js';
import { isMuted, setMuted, sfx, unlockAudio } from './audio.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const game = createGame(seed);
window.__stellar = { game, debugSummary: () => debugSummary(game) };

const keys = new Set();
let mouse = { x: 0, y: 0, clicked: false };

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function readInput() {
  return {
    left: keys.has('ArrowLeft') || keys.has('KeyA'),
    right: keys.has('ArrowRight') || keys.has('KeyD'),
    thrust: keys.has('ArrowUp') || keys.has('KeyW'),
    brake: keys.has('ArrowDown') || keys.has('KeyS'),
    survey: keys.has('KeyE'),
  };
}

// Screen (canvas CSS pixels) -> world coordinates, for click-to-navigate.
function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const cx = ((clientX - rect.left) / rect.width) * VIEW_W;
  const cy = ((clientY - rect.top) / rect.height) * VIEW_H;
  const camX = game.ship.x - VIEW_W / 2;
  const camY = game.ship.y - VIEW_H / 2;
  return { x: cx + camX, y: cy + camY };
}

function onPrimaryAction(clientX, clientY) {
  unlockAudio();
  if (game.screen === 'title') {
    sfx.click();
    startGame(game);
  } else if (game.screen === 'paused') {
    game.screen = 'playing';
  } else if (game.screen === 'over' || game.screen === 'complete') {
    restartGame(game);
  } else if (game.screen === 'playing' && clientX !== undefined) {
    game.navTarget = screenToWorld(clientX, clientY);
  }
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  unlockAudio();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Enter' || e.code === 'Space') onPrimaryAction();
  if (e.code === 'KeyP' && (game.screen === 'playing' || game.screen === 'paused')) {
    game.screen = game.screen === 'playing' ? 'paused' : 'playing';
    sfx.click();
  }
  if (e.code === 'KeyR' && (game.screen === 'over' || game.screen === 'complete')) {
    restartGame(game);
  }
  if (e.code === 'KeyM') setMuted(!isMuted());
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.clicked = true;
  onPrimaryAction(e.clientX, e.clientY);
});
window.addEventListener('blur', () => keys.clear());

// ---- shot modes: run the autopilot synchronously before the first paint ----
if (shot === 'play' || shot === 'survey' || shot === 'end') {
  startDemo(game, shot);
  let guard = 0;
  while (!game.demo.done && game.screen === 'playing' && guard < game.demo.cap) {
    update(game, readInput(), DT);
    guard++;
  }
  document.title = `STELLAR-DEBUG ${JSON.stringify(debugSummary(game))}`;
}

// ---- main loop: fixed 60 Hz steps, render every animation frame.
// In shot mode the frame is frozen at the end of the synchronous demo run:
// the same seed then always produces the same picture.
let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  acc += elapsed;
  while (acc >= DT) {
    update(game, readInput(), DT);
    acc -= DT;
  }
  // Title screen idles forward so its stars twinkle.
  if (game.screen === 'title') game.time += elapsed;
  draw(ctx, game);
  requestAnimationFrame(frame);
}
if (shot) {
  draw(ctx, game);
} else {
  requestAnimationFrame(frame);
}
