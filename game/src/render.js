// Canvas rendering for Stellar Voyage: starfield, systems, ship, HUD and
// screens. All drawing is deterministic for a given game state.
import { gatePosition, planetPosition, RESOURCE_TYPES } from './world.js';
import { shipSpeed } from './ship.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(8, 14, 30, ${alpha})`;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

export function draw(ctx, game) {
  const W = VIEW_W;
  const H = VIEW_H;
  ctx.clearRect(0, 0, W, H);

  if (game.screen === 'title') {
    drawTitle(ctx, game, W, H);
    return;
  }

  // Camera follows the ship, with a small shake on impacts.
  const shX = game.shake > 0 ? Math.sin(game.time * 47) * game.shake * 7 : 0;
  const shY = game.shake > 0 ? Math.cos(game.time * 39) * game.shake * 7 : 0;
  const camX = game.ship.x - W / 2 + shX;
  const camY = game.ship.y - H / 2 + shY;

  drawBackground(ctx, game, W, H, camX, camY);
  ctx.save();
  ctx.translate(-camX, -camY);
  if (game.warpFlash > 0) {
    ctx.fillStyle = `rgba(190, 227, 255, ${game.warpFlash * 0.55})`;
    ctx.fillRect(camX, camY, W, H);
  }
  drawWorld(ctx, game);
  drawShip(ctx, game);
  ctx.restore();

  drawHud(ctx, game, W, H);

  if (game.screen === 'paused') drawPaused(ctx, W, H);
  if (game.screen === 'over') drawEndScreen(ctx, game, W, H, false);
  if (game.screen === 'complete') drawEndScreen(ctx, game, W, H, true);
}

function drawBackground(ctx, game, W, H, camX, camY) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#04081a');
  g.addColorStop(0.55, '#070d26');
  g.addColorStop(1, '#0a0618');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Nebulae drift slowly with parallax.
  for (const n of game.galaxy.nebulae) {
    const x = (((n.x * W * 1.4 - camX * 0.08) % (W * 1.4)) + W * 1.4) % (W * 1.4) - W * 0.2;
    const y = (((n.y * H * 1.4 - camY * 0.08) % (H * 1.4)) + H * 1.4) % (H * 1.4) - H * 0.2;
    const r = n.r * Math.max(W, H);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(${n.color}, ${n.alpha})`);
    rg.addColorStop(1, `rgba(${n.color}, 0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Stars with a gentle twinkle.
  for (const s of game.galaxy.stars) {
    const x = (((s.x * W - camX * s.depth * 0.35) % W) + W) % W;
    const y = (((s.y * H - camY * s.depth * 0.35) % H) + H) % H;
    const tw = 0.55 + 0.45 * Math.sin(game.time * 1.7 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#e8f1ff';
    ctx.fillRect(x, y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawWorld(ctx, game) {
  const sys = game.galaxy.systems[game.systemIndex];
  const t = game.time;

  // Orbit guides.
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const p of sys.planets) {
    ctx.beginPath();
    ctx.arc(0, 0, p.orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The star.
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 190);
  glow.addColorStop(0, sys.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-190, -190, 380, 380);
  const core = ctx.createRadialGradient(-8, -8, 4, 0, 0, 46);
  core.addColorStop(0, sys.starCore);
  core.addColorStop(0.55, sys.starColor);
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(226, 240, 255, 0.9)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sys.star, 0, 72);

  // Haven Station in Aurelia.
  if (game.systemIndex === 0) {
    ctx.save();
    ctx.translate(-260, -180);
    ctx.rotate(t * 0.25);
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1e3a5f';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(226, 240, 255, 0.9)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Haven Station — dock to refuel', -260, -140);
  }

  // Warp gate.
  const gate = gatePosition(sys);
  ctx.save();
  ctx.translate(gate.x, gate.y);
  ctx.rotate(t * 0.6);
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 14]);
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(-t * 1.2);
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const pulse = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(165, 243, 252, ${pulse})`;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WARP GATE', gate.x, gate.y + 74);
  ctx.fillStyle = 'rgba(165, 243, 252, 0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('fly in to jump systems', gate.x, gate.y + 90);

  // Planets.
  for (const planet of sys.planets) {
    const p = planetPosition(planet, t);
    drawPlanet(ctx, planet, p.x, p.y, game);
  }

  // Asteroids.
  for (const a of sys.asteroids) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#6b7280';
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      const rr2 = a.radius * (0.75 + 0.25 * Math.sin(a.seed * 91 + i * 2.7));
      const px = Math.cos(ang) * rr2;
      const py = Math.sin(ang) * rr2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Fuel cells.
  for (const cell of sys.cells) {
    if (cell.taken) continue;
    const bob = Math.sin(t * 2 + cell.phase) * 4;
    const pulse2 = 0.6 + 0.4 * Math.sin(t * 4 + cell.phase);
    ctx.save();
    ctx.translate(cell.x, cell.y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = `rgba(74, 222, 128, ${pulse2})`;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = 2;
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.restore();
  }

  // Nav marker (mouse click target).
  if (game.navTarget) {
    ctx.save();
    ctx.translate(game.navTarget.x, game.navTarget.y);
    ctx.rotate(t * 1.5);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
      ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlanet(ctx, planet, x, y, game) {
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(x, y, planet.radius * 0.7, x, y, planet.radius * 1.7);
  halo.addColorStop(0, planet.base + '44');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Sphere with a light-side gradient.
  const g = ctx.createRadialGradient(
    x - planet.radius * 0.35, y - planet.radius * 0.4, planet.radius * 0.15,
    x, y, planet.radius,
  );
  g.addColorStop(0, planet.base);
  g.addColorStop(0.7, planet.base);
  g.addColorStop(1, planet.detail);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, planet.radius, 0, Math.PI * 2);
  ctx.fill();

  // Surface marks: deterministic blobs from the planet's orbit radius.
  ctx.fillStyle = planet.detail;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 4; i++) {
    const a = planet.orbitRadius + i * 1.7;
    const bx = x + Math.cos(a) * planet.radius * 0.45;
    const by = y + Math.sin(a * 1.3) * planet.radius * 0.45;
    ctx.beginPath();
    ctx.arc(bx, by, planet.radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Ring.
  if (planet.ring) {
    ctx.strokeStyle = planet.base + 'aa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, planet.radius * 1.55, planet.radius * 0.42, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Surveyed: gold ring + check.
  if (planet.surveyed) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', x, y - planet.radius - 14);
  }

  // Name + resource tag.
  ctx.fillStyle = 'rgba(240, 246, 255, 0.95)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const res = RESOURCE_TYPES[planet.kind];
  ctx.fillText(planet.name, x, y + planet.radius + 20);
  ctx.fillStyle = res.color;
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(planet.surveyed ? 'surveyed ✓' : res.label, x, y + planet.radius + 36);

  // Survey progress ring.
  if (game.surveyTarget === planet && game.surveyProgress > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, planet.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(x, y, planet.radius + 14, -Math.PI / 2, -Math.PI / 2 + game.surveyProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawShip(ctx, game) {
  const ship = game.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting.
  if (ship.thrusting && game.fuel > 0) {
    const flick = 16 + 7 * Math.sin(game.time * 42) + 4 * Math.sin(game.time * 97);
    const fg = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    fg.addColorStop(0, 'rgba(253, 186, 116, 0.95)');
    fg.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-11, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull.
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit.
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(6, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Survey prompt ring when in range and slow.
  if (game.surveyTarget && shipSpeed(ship) < 80) {
    const p = planetPosition(game.surveyTarget, game.time);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, game.surveyTarget.radius + 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawHud(ctx, game, W, H) {
  const sys = game.galaxy.systems[game.systemIndex];

  // Top-left: score, hull, fuel.
  panel(ctx, 16, 16, 250, 108);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${game.score}`, 30, 44);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('HULL', 30, 68);
  bar(ctx, 78, 58, 168, 12, game.hull / 100, game.hull > 35 ? '#4ade80' : '#ef4444');
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('FUEL', 30, 94);
  bar(ctx, 78, 84, 168, 12, game.fuel / 100, game.fuel > 25 ? '#38bdf8' : '#f97316');
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(`Best ${game.best}`, 30, 114);

  // Top-right: minimap + system + objective.
  const mapSize = 148;
  const mapX = W - mapSize - 16;
  const mapY = 16;
  panel(ctx, mapX - 8, mapY - 8, mapSize + 16, mapSize + 16);
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX, mapY, mapSize, mapSize);
  ctx.clip();
  ctx.fillStyle = 'rgba(4, 8, 26, 0.9)';
  ctx.fillRect(mapX, mapY, mapSize, mapSize);
  const scale = mapSize / 2300;
  const toMap = (x, y) => [mapX + mapSize / 2 + x * scale, mapY + mapSize / 2 + y * scale];
  ctx.fillStyle = sys.starColor;
  const [sx, sy] = toMap(0, 0);
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of sys.planets) {
    const p = planetPosition(planet, game.time);
    const [px, py] = toMap(p.x, p.y);
    ctx.fillStyle = planet.surveyed ? '#fbbf24' : planet.base;
    ctx.beginPath();
    ctx.arc(px, py, planet.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const gate = gatePosition(sys);
  const [gx, gy] = toMap(gate.x, gate.y);
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(gx, gy, 5, 0, Math.PI * 2);
  ctx.stroke();
  const [hx, hy] = toMap(game.ship.x, game.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(hx, hy - 5);
  ctx.lineTo(hx + 4, hy + 4);
  ctx.lineTo(hx - 4, hy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${sys.name} system`, mapX, mapY + mapSize + 32);
  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`Grand Survey: ${game.surveyedCount}/9 planets`, mapX, mapY + mapSize + 52);

  // Bottom-left: resources.
  panel(ctx, 16, H - 64, 430, 48);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('CARGO', 30, H - 36);
  let rx = 92;
  ctx.textAlign = 'left';
  for (const [key, res] of Object.entries(RESOURCE_TYPES)) {
    ctx.fillStyle = res.color;
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(`${res.label} ${game.resources[key]}`, rx, H - 36);
    rx += ctx.measureText(`${res.label} ${game.resources[key]}`).width + 22;
  }

  // Bottom-right: discovery log.
  const logW = 392;
  const logH = 118;
  const logX = W - logW - 16;
  const logY = H - logH - 16;
  panel(ctx, logX, logY, logW, logH);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', logX + 14, logY + 20);
  ctx.font = '13px system-ui, sans-serif';
  const lines = game.log.slice(-4);
  lines.forEach((entry, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#f1f5f9' : '#94a3b8';
    ctx.fillText(entry.text, logX + 14, logY + 42 + i * 19, logW - 28);
  });
  if (lines.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.fillText('Nothing found yet — fly to a planet and survey it.', logX + 14, logY + 42);
  }

  // Center hint / flash message.
  if (game.screen === 'playing') {
    ctx.textAlign = 'center';
    if (game.surveyTarget && shipSpeed(game.ship) < 80) {
      const p = game.surveyTarget;
      ctx.fillStyle = '#fde047';
      ctx.font = '700 17px system-ui, sans-serif';
      const label = game.surveyProgress > 0
        ? `Surveying ${p.name}… ${Math.round(game.surveyProgress * 100)}%`
        : `Hold E to survey ${p.name} (${RESOURCE_TYPES[p.kind].label})`;
      ctx.fillText(label, W / 2, 92);
    } else if (game.time < game.messageUntil) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 16px system-ui, sans-serif';
      ctx.fillText(game.message, W / 2, 92);
    }
    // Controls reminder, small, in the gap between the cargo and log panels.
    ctx.fillStyle = 'rgba(203, 213, 225, 0.75)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('W thrust · A/D steer · S brake · E survey · Click: navigate · P pause', 659, H - 24);
    if (game.docked) {
      ctx.fillStyle = '#4ade80';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText('Docked at Haven Station — refuelling & repairs', W / 2, H - 84);
    }
    if (game.fuel <= 0) {
      ctx.fillStyle = '#fb923c';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText('OUT OF FUEL — drift to the star or a fuel cell to recharge', W / 2, H - 84);
    }
  }
}

function overlay(ctx, W, H) {
  ctx.fillStyle = 'rgba(3, 6, 18, 0.72)';
  ctx.fillRect(0, 0, W, H);
}

function drawTitle(ctx, game, W, H) {
  overlay(ctx, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 64px system-ui, sans-serif';
  ctx.fillText('STELLAR VOYAGE', W / 2, 168);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('Chart three star systems. Survey nine worlds. Bring the cargo home.', W / 2, 208);

  panel(ctx, W / 2 - 330, 248, 660, 208, 0.72);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 15px system-ui, sans-serif';
  const lines = [
    'THE GRAND SURVEY — visit every planet in Aurelia, Thalassa and Kestrel Reach.',
    'Fly close to a planet, slow down, and hold E to survey it.',
    'Warp gates jump you between systems. Fuel cells and Haven Station keep you flying.',
    'Asteroids hurt. The star burns. Survey all 9 planets to complete the mission.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, 284 + i * 30));

  ctx.fillStyle = '#fde047';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('W / ↑ thrust      A / D steer      S brake      E survey      Click: navigate      P pause', W / 2, 500);
  const blink = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.fillStyle = `rgba(255, 255, 255, ${blink})`;
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to launch', W / 2, 560);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Best score: ${game.best}   ·   Seed ${game.seed} — same seed, same galaxy`, W / 2, 600);
}

function drawPaused(ctx, W, H) {
  overlay(ctx, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 20);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Press P or click to resume', W / 2, H / 2 + 24);
}

function drawEndScreen(ctx, game, W, H, won) {
  overlay(ctx, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#fbbf24' : '#f87171';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(won ? 'GRAND SURVEY COMPLETE' : 'SHIP LOST', W / 2, 210);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(
    won
      ? `All nine worlds charted in ${Math.floor(game.elapsed / 60)}:${String(Math.floor(game.elapsed % 60)).padStart(2, '0')}`
      : 'Your hull gave out among the stars. The survey data survives.',
    W / 2,
    256,
  );

  panel(ctx, W / 2 - 260, 300, 520, 210, 0.75);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 14px system-ui, sans-serif';
  const rows = [
    ['Final score', String(game.score)],
    ['Planets surveyed', `${game.surveyedCount} / 9`],
    ['Time bonus', `+${game.timeBonus}`],
    ['Warps', String(game.stats.warps)],
    ['Fuel cells', String(game.stats.cells)],
    ['Best score', String(game.best)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 332 + i * 28;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(label, W / 2 - 230, y);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(value, W / 2 + 120, y);
    ctx.font = '600 14px system-ui, sans-serif';
  });

  ctx.textAlign = 'center';
  const blink = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.fillStyle = `rgba(255, 255, 255, ${blink})`;
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Press R or click to fly again', W / 2, 566);
}
