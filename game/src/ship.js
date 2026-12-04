// The survey ship: Newtonian drift flight with a single main thruster.
// Position is in the current star system's local coordinates, star at (0, 0).
export const SHIP = {
  thrustAccel: 260,
  turnSpeed: 3.4,
  drag: 0.25,
  maxSpeed: 360,
  radius: 14,
};

export function createShip() {
  return {
    x: 150,
    y: 260,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    thrusting: false,
  };
}

export function stepShip(ship, input, dt) {
  if (input.left) ship.angle -= SHIP.turnSpeed * dt;
  if (input.right) ship.angle += SHIP.turnSpeed * dt;
  ship.thrusting = !!input.thrust;
  if (input.thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
  }
  if (input.brake) {
    ship.vx *= Math.max(0, 1 - 2.2 * dt);
    ship.vy *= Math.max(0, 1 - 2.2 * dt);
  }
  // Gentle drag keeps drift controllable.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

function angleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Demo autopilot: steers the ship toward a target point and brakes on arrival.
// It drives the same input flags a keyboard player would, so shot-mode flights
// are genuine gameplay, not a scripted animation.
export function pilotToward(ship, tx, ty, arriveRadius) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = shipSpeed(ship);
  const desired = Math.atan2(dy, dx);
  const diff = angleDiff(desired, ship.angle);
  const input = { left: false, right: false, thrust: false, brake: false, survey: false };

  // Slow down when close: kill velocity along the approach, then creep in.
  const slowRadius = Math.max(arriveRadius * 3, 140);
  if (dist < arriveRadius && speed < 45) {
    input.brake = speed > 12;
    return { input, arrived: true, dist };
  }
  if (dist < slowRadius && speed > 70) {
    // Point along velocity and brake.
    const velAngle = Math.atan2(ship.vy, ship.vx);
    const vd = angleDiff(velAngle, ship.angle);
    if (Math.abs(vd) > 0.12) {
      if (vd > 0) input.right = true;
      else input.left = true;
    }
    input.brake = Math.abs(vd) < 0.5;
    return { input, arrived: false, dist };
  }
  if (Math.abs(diff) > 0.15) {
    if (diff > 0) input.right = true;
    else input.left = true;
  }
  if (Math.abs(diff) < 0.9 && dist > arriveRadius) input.thrust = true;
  return { input, arrived: false, dist };
}
