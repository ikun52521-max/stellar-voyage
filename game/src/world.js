// The galaxy of Stellar Voyage: three star systems, nine surveyable planets,
// warp gates between systems, drifting asteroids and floating fuel cells.
// Everything is derived from the run seed, so the galaxy is identical every
// time the same seed is used.
import { intRange, pick, range } from './rng.js';

export const RESOURCE_TYPES = {
  helium: { label: 'He-3', color: '#7dd3fc', unit: 'He-3' },
  crystal: { label: 'Crystals', color: '#c4b5fd', unit: 'Crystals' },
  bio: { label: 'Bio-samples', color: '#86efac', unit: 'Bio-samples' },
  relic: { label: 'Relics', color: '#fbbf24', unit: 'Relics' },
};

const PLANET_DEFS = [
  // Aurelia — home system, warm yellow star
  { system: 0, name: 'Verdant', kind: 'bio', base: '#4ade80', detail: '#166534', ring: false },
  { system: 0, name: 'Cinder', kind: 'crystal', base: '#c084fc', detail: '#6b21a8', ring: true },
  { system: 0, name: 'Tidepool', kind: 'helium', base: '#38bdf8', detail: '#075985', ring: false },
  // Thalassa — blue giant
  { system: 1, name: 'Abyss', kind: 'bio', base: '#34d399', detail: '#064e3b', ring: false },
  { system: 1, name: 'Frost', kind: 'helium', base: '#a5f3fc', detail: '#155e75', ring: true },
  { system: 1, name: 'Ember', kind: 'crystal', base: '#fb923c', detail: '#7c2d12', ring: false },
  // Kestrel Reach — old red dwarf
  { system: 2, name: 'Relic Prime', kind: 'relic', base: '#fbbf24', detail: '#78350f', ring: true },
  { system: 2, name: 'Hollow', kind: 'crystal', base: '#a78bfa', detail: '#4c1d95', ring: false },
  { system: 2, name: 'Oasis', kind: 'bio', base: '#2dd4bf', detail: '#134e4a', ring: false },
];

const SYSTEM_DEFS = [
  { name: 'Aurelia', star: 'Solara', starColor: '#fde047', starCore: '#fff7cc', glow: 'rgba(253, 224, 71, 0.35)' },
  { name: 'Thalassa', star: 'Borealis', starColor: '#60a5fa', starCore: '#dbeafe', glow: 'rgba(96, 165, 250, 0.35)' },
  { name: 'Kestrel Reach', star: 'Ember Eye', starColor: '#f87171', starCore: '#fee2e2', glow: 'rgba(248, 113, 113, 0.35)' },
];

const FLAVOR = {
  bio: [
    'teeming microbial mats',
    'a chorus of spore blooms',
    'phosphorescent tide pools',
    'a forest that hums at night',
  ],
  crystal: [
    'singing quartz spires',
    'a lattice that stores starlight',
    'prismatic caverns',
    'resonant geodes the size of houses',
  ],
  helium: [
    'helium-3 rich regolith',
    'frozen gas vents',
    'a thin, harvestable exosphere',
    'ancient impact glass laced with He-3',
  ],
  relic: [
    'a derelict ring station',
    'glyphs no one can read yet',
    'a vault door, warm to the touch',
    'a beacon that answers in prime numbers',
  ],
};

export function buildGalaxy(rand) {
  const systems = SYSTEM_DEFS.map((def, i) => ({
    index: i,
    name: def.name,
    star: def.star,
    starColor: def.starColor,
    starCore: def.starCore,
    glow: def.glow,
    planets: [],
    asteroids: [],
    cells: [],
    gateAngle: range(rand, 0, Math.PI * 2),
  }));

  // Planets: three per system, on slow circular orbits.
  const orbitRadii = [300, 470, 640];
  for (const def of PLANET_DEFS) {
    const slot = systems[def.system].planets.length;
    systems[def.system].planets.push({
      name: def.name,
      kind: def.kind,
      base: def.base,
      detail: def.detail,
      ring: def.ring,
      orbitRadius: orbitRadii[slot],
      angle: range(rand, 0, Math.PI * 2),
      angularSpeed: range(rand, 0.008, 0.02) * (rand() < 0.5 ? 1 : -1),
      radius: intRange(rand, 26, 40),
      yield: intRange(rand, 12, 20),
      flavor: pick(rand, FLAVOR[def.kind]),
      surveyed: false,
    });
  }

  // Asteroids: drifting hazards in a wide band around each star.
  for (const sys of systems) {
    for (let i = 0; i < 16; i++) {
      const a = range(rand, 0, Math.PI * 2);
      const d = range(rand, 220, 1150);
      sys.asteroids.push({
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        vx: range(rand, -14, 14),
        vy: range(rand, -14, 14),
        radius: intRange(rand, 10, 26),
        rot: range(rand, 0, Math.PI * 2),
        rotSpeed: range(rand, -0.4, 0.4),
        seed: rand(),
      });
    }
    // Fuel cells: glowing pickups scattered between orbits.
    for (let i = 0; i < 6; i++) {
      const a = range(rand, 0, Math.PI * 2);
      const d = range(rand, 180, 900);
      sys.cells.push({
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        taken: false,
        phase: range(rand, 0, Math.PI * 2),
      });
    }
  }

  // Starfield: fixed background stars, drawn in screen space with parallax.
  const stars = [];
  for (let i = 0; i < 240; i++) {
    stars.push({
      x: rand(),
      y: rand(),
      size: range(rand, 0.6, 2.2),
      twinkle: range(rand, 0, Math.PI * 2),
      depth: range(rand, 0.25, 1),
    });
  }
  // Nebula blobs for colour in the background.
  const nebulae = [];
  const nebColors = ['124, 58, 237', '14, 165, 233', '219, 39, 119', '16, 185, 129'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: rand(),
      y: rand(),
      r: range(rand, 0.18, 0.42),
      color: pick(rand, nebColors),
      alpha: range(rand, 0.05, 0.11),
    });
  }

  return { systems, stars, nebulae };
}

export function planetPosition(planet, time) {
  const a = planet.angle + planet.angularSpeed * time;
  return {
    x: Math.cos(a) * planet.orbitRadius,
    y: Math.sin(a) * planet.orbitRadius,
  };
}

// Warp gates sit far out in each system; gates link in a ring.
export function gatePosition(system) {
  return {
    x: Math.cos(system.gateAngle) * 980,
    y: Math.sin(system.gateAngle) * 980,
  };
}

export function nextSystemIndex(current) {
  return (current + 1) % 3;
}
