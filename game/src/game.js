// Stellar Voyage — game state, rules and the demo autopilot.
// Screens: title -> playing <-> paused -> complete (all 9 planets surveyed)
// or over (hull destroyed). Score comes from surveys, resources, warps and
// a time bonus on completion.
import { buildGalaxy, gatePosition, nextSystemIndex, planetPosition, RESOURCE_TYPES } from './world.js';
import { createShip, pilotToward, shipSpeed, stepShip } from './ship.js';
import { mulberry32 } from './rng.js';
import { sfx } from './audio.js';

export const DT = 1 / 60;
const SURVEY_RANGE_PAD = 70;
const SURVEY_TIME = 1.6;
const MAX_LOG = 40;

export function createGame(seed) {
  const rand = mulberry32(seed);
  const galaxy = buildGalaxy(rand);
  const best = Number(window.localStorage?.getItem('stellar-voyage-best') || 0);
  return {
    seed,
    galaxy,
    systemIndex: 0,
    ship: createShip(),
    time: 0,
    elapsed: 0,
    screen: 'title',
    score: 0,
    resources: { helium: 0, crystal: 0, bio: 0, relic: 0 },
    hull: 100,
    fuel: 100,
    surveyedCount: 0,
    log: [],
    surveyTarget: null,
    surveyProgress: 0,
    navTarget: null,
    warpFlash: 0,
    warpCooldown: 0,
    shake: 0,
    invuln: 0,
    docked: false,
    timeBonus: 0,
    stats: { warps: 0, cells: 0, hits: 0 },
    best,
    demo: null, // { kind: 'play'|'survey'|'end', ticks: 0, cap: n, surveysAtStart: 0 }
    message: '',
    messageUntil: 0,
  };
}

export function systemOf(game) {
  return game.galaxy.systems[game.systemIndex];
}

export function startGame(game) {
  game.screen = 'playing';
  game.elapsed = 0;
  addLog(game, 'Launched from Haven Station. Survey all 9 planets.');
  addLog(game, 'Mission: the Grand Survey — Aurelia, Thalassa, Kestrel Reach.');
}

export function restartGame(game) {
  const fresh = createGame(game.seed);
  fresh.best = game.best;
  Object.keys(fresh).forEach((k) => {
    game[k] = fresh[k];
  });
  startGame(game);
}

export function addLog(game, text) {
  game.log.push({ t: game.elapsed, text });
  if (game.log.length > MAX_LOG) game.log.splice(0, game.log.length - MAX_LOG);
}

export function flashMessage(game, text, seconds = 2.5) {
  game.message = text;
  game.messageUntil = game.time + seconds;
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function saveBest(game) {
  if (game.score > game.best) {
    game.best = game.score;
    try {
      window.localStorage?.setItem('stellar-voyage-best', String(game.best));
    } catch {
      // Storage unavailable; best score just lives for this session.
    }
  }
}

// ---- per-tick update (fixed step) ----
export function update(game, input, dt) {
  if (game.screen !== 'playing') return;
  game.time += dt;
  game.elapsed += dt;
  game.warpFlash = Math.max(0, game.warpFlash - dt * 1.4);
  game.warpCooldown = Math.max(0, game.warpCooldown - dt);
  game.shake = Math.max(0, game.shake - dt * 2);
  game.invuln = Math.max(0, game.invuln - dt);

  const sys = systemOf(game);
  const ship = game.ship;

  // Demo autopilot overrides the player's input in shot modes.
  let effective = input;
  if (game.demo) {
    effective = demoInput(game);
    game.demo.ticks++;
    if (game.demo.kind === 'survey' && game.surveyedCount >= 2) game.demo.done = true;
    if (game.demo.kind === 'end' && game.screen === 'complete') game.demo.done = true;
    if (game.demo.ticks >= game.demo.cap) game.demo.done = true;
  }

  // Fuel: thrust burns it; solar panels trickle-charge everywhere, faster
  // near the star, so a stranded ship always recovers.
  if (effective.thrust && game.fuel > 0) {
    game.fuel = Math.max(0, game.fuel - 3 * dt);
  }
  game.fuel = Math.min(100, game.fuel + 1.2 * dt);
  const distStar = Math.hypot(ship.x, ship.y);
  if (distStar < 420 && game.fuel < 100) {
    game.fuel = Math.min(100, game.fuel + 2.3 * dt);
  }
  const drive = { ...effective, thrust: effective.thrust && game.fuel > 0 };
  stepShip(ship, drive, dt);

  // Planets drift on their orbits; collide / survey.
  game.surveyTarget = null;
  for (const planet of sys.planets) {
    const p = planetPosition(planet, game.time);
    const dx = ship.x - p.x;
    const dy = ship.y - p.y;
    const dist = Math.hypot(dx, dy);
    const touch = planet.radius + 14;
    if (dist < touch) {
      // Soft bounce off the surface; a hard hit costs hull.
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      ship.x = p.x + nx * touch;
      ship.y = p.y + ny * touch;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
        if (-into > 120) damageHull(game, 8, `Hard landing on ${planet.name}`);
      }
    }
    if (!planet.surveyed && dist < planet.radius + SURVEY_RANGE_PAD) {
      game.surveyTarget = planet;
    }
  }

  // Survey: hold E (or the autopilot) while slow and close.
  if (game.surveyTarget && shipSpeed(ship) < 80) {
    if (effective.survey) {
      game.surveyProgress += dt / SURVEY_TIME;
      if (game.surveyProgress >= 1) completeSurvey(game, game.surveyTarget);
    } else {
      game.surveyProgress = Math.max(0, game.surveyProgress - dt * 2);
    }
  } else {
    game.surveyProgress = 0;
  }

  // Asteroids: drift and hurt on contact (brief invulnerability after a hit).
  for (const a of sys.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.rotSpeed * dt;
    // Wrap around the system so the field never empties.
    if (a.x > 1250) a.x = -1250;
    if (a.x < -1250) a.x = 1250;
    if (a.y > 1250) a.y = -1250;
    if (a.y < -1250) a.y = 1250;
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < a.radius + 12 && game.invuln <= 0) {
      damageHull(game, 10, 'Asteroid impact!');
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.vx += nx * 130;
      ship.vy += ny * 130;
    }
  }

  // Fuel cells: fly through to collect.
  for (const cell of sys.cells) {
    if (cell.taken) continue;
    const d = Math.hypot(ship.x - cell.x, ship.y - cell.y);
    if (d < 30) {
      cell.taken = true;
      game.fuel = Math.min(100, game.fuel + 40);
      game.score += 10;
      game.stats.cells++;
      addLog(game, 'Fuel cell collected (+40 fuel).');
      sfx.pickup();
    }
  }

  // Haven Station (Aurelia only): dock slow and close to refuel + repair.
  game.docked = false;
  if (game.systemIndex === 0) {
    const d = Math.hypot(ship.x + 260, ship.y + 180);
    if (d < 90 && shipSpeed(ship) < 70) {
      game.docked = true;
      game.fuel = Math.min(100, game.fuel + 40 * dt);
      game.hull = Math.min(100, game.hull + 15 * dt);
    }
  }

  // Star heat: don't kiss the star.
  if (distStar < 78 && game.invuln <= 0) {
    damageHull(game, 5, 'Warning: stellar corona!');
    const nx = ship.x / (distStar || 1);
    const ny = ship.y / (distStar || 1);
    ship.x = nx * 78;
    ship.y = ny * 78;
    ship.vx += nx * 120;
    ship.vy += ny * 120;
  }

  // Warp gate: fly in to jump to the next system.
  const gate = gatePosition(sys);
  const gd = Math.hypot(ship.x - gate.x, ship.y - gate.y);
  if (gd < 70 && game.warpCooldown <= 0) {
    warp(game);
  }

  // Mouse nav marker: clear it once reached.
  if (game.navTarget) {
    const nd = Math.hypot(ship.x - game.navTarget.x, ship.y - game.navTarget.y);
    if (nd < 40) game.navTarget = null;
  }

  if (game.hull <= 0) {
    game.hull = 0;
    game.screen = 'over';
    saveBest(game);
    addLog(game, `Ship lost. Final score ${game.score}.`);
  }
}

function damageHull(game, amount, text) {
  if (game.invuln > 0) return;
  game.hull = Math.max(0, game.hull - amount);
  game.invuln = 1;
  game.shake = 0.6;
  game.stats.hits++;
  addLog(game, text);
  sfx.thud();
}

function completeSurvey(game, planet) {
  planet.surveyed = true;
  game.surveyedCount++;
  game.resources[planet.kind] += planet.yield;
  const gained = 150 + planet.yield * 2;
  game.score += gained;
  game.surveyProgress = 0;
  const res = RESOURCE_TYPES[planet.kind];
  addLog(game, `Surveyed ${planet.name}: ${planet.flavor} — +${planet.yield} ${res.unit}, +${gained} pts.`);
  flashMessage(game, `${planet.name} surveyed! +${gained} pts`);
  sfx.survey();
  if (game.surveyedCount >= 9) {
    game.timeBonus = Math.max(0, 1500 - Math.floor(game.elapsed) * 2);
    game.score += game.timeBonus;
    game.screen = 'complete';
    saveBest(game);
    addLog(game, `Grand Survey complete in ${formatTime(game.elapsed)}! Time bonus +${game.timeBonus}.`);
  }
}

function warp(game) {
  const from = systemOf(game).name;
  game.systemIndex = nextSystemIndex(game.systemIndex);
  const to = systemOf(game).name;
  const gate = gatePosition(systemOf(game));
  // Arrive just inside the new system's gate, drifting inward.
  const inward = Math.atan2(-gate.y, -gate.x);
  game.ship.x = gate.x + Math.cos(inward) * 120;
  game.ship.y = gate.y + Math.sin(inward) * 120;
  game.ship.vx = Math.cos(inward) * 60;
  game.ship.vy = Math.sin(inward) * 60;
  game.warpFlash = 1;
  game.warpCooldown = 1.5;
  game.score += 25;
  game.stats.warps++;
  game.navTarget = null;
  addLog(game, `Warped from ${from} to ${to} (+25 pts).`);
  sfx.warp();
}

// ---- demo autopilot (shot modes): flies the real game to real objectives ----
function demoInput(game) {
  const sys = systemOf(game);
  const ship = game.ship;

  // Refuel first when low: nearest fuel cell, else Haven Station in Aurelia.
  if (game.fuel < 35) {
    let best = null;
    let bestD = Infinity;
    for (const cell of sys.cells) {
      if (cell.taken) continue;
      const d = Math.hypot(ship.x - cell.x, ship.y - cell.y);
      if (d < bestD) {
        bestD = d;
        best = cell;
      }
    }
    if (best) {
      const { input } = pilotToward(ship, best.x, best.y, 26);
      return input;
    }
    if (game.systemIndex === 0) {
      const { input } = pilotToward(ship, -260, -180, 60);
      return input;
    }
  }

  // Nearest unsurveyed planet in this system.
  let target = null;
  let targetD = Infinity;
  for (const planet of sys.planets) {
    if (planet.surveyed) continue;
    const p = planetPosition(planet, game.time);
    const d = Math.hypot(ship.x - p.x, ship.y - p.y);
    if (d < targetD) {
      targetD = d;
      target = { planet, p };
    }
  }
  if (target) {
    const arrive = target.planet.radius + SURVEY_RANGE_PAD - 12;
    const result = pilotToward(ship, target.p.x, target.p.y, arrive);
    // Avoid asteroids on the way: nudge the aim point sideways.
    const dodged = dodgeAsteroids(game, result.input, target.p.x, target.p.y);
    if (dodged) return dodged;
    if (result.arrived || (targetD < target.planet.radius + SURVEY_RANGE_PAD && shipSpeed(ship) < 80)) {
      result.input.survey = true;
      result.input.thrust = false;
      result.input.brake = shipSpeed(ship) > 25;
    }
    return result.input;
  }

  // System done: head for the warp gate.
  const gate = gatePosition(sys);
  const { input } = pilotToward(ship, gate.x, gate.y, 60);
  return input;
}

function dodgeAsteroids(game, input, tx, ty) {
  const ship = game.ship;
  const sys = systemOf(game);
  for (const a of sys.asteroids) {
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < 150) {
      // Steer perpendicular, away from the rock.
      const away = Math.atan2(ship.y - a.y, ship.x - a.x);
      const px = ship.x + Math.cos(away) * 220;
      const py = ship.y + Math.sin(away) * 220;
      const { input: dodge } = pilotToward(ship, px, py, 40);
      return dodge;
    }
  }
  return null;
}

export function startDemo(game, kind) {
  startGame(game);
  const caps = { play: 14 * 60, survey: 45 * 60, end: 180 * 60 };
  game.demo = { kind, ticks: 0, cap: caps[kind] ?? 14 * 60, done: false };
}

export function debugSummary(game) {
  return {
    screen: game.screen,
    system: systemOf(game).name,
    score: game.score,
    surveyed: game.surveyedCount,
    hull: Math.round(game.hull),
    fuel: Math.round(game.fuel),
    resources: game.resources,
    elapsed: Math.round(game.elapsed),
    log: game.log.slice(-3).map((e) => e.text),
    demoDone: game.demo ? game.demo.done : null,
    demoTicks: game.demo ? game.demo.ticks : null,
  };
}
