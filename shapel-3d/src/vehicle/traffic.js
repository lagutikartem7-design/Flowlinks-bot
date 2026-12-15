/** Lightweight lane traffic + signal control for the compact four-way district junction. */
export function getSignalState(seconds = 0, cycle = 24) {
  const phase = ((seconds % cycle) + cycle) % cycle;
  const greenAxis = phase < cycle / 2 ? 'x' : 'z';
  const local = phase < cycle / 2 ? phase : phase - cycle / 2;
  const transition = local >= cycle / 2 - 2;
  return { greenAxis, phase, transition, yellow: transition, cycle };
}

export function getTrafficTargetSpeed(car, trafficCars, player, playerInCar, baseSpeed = car.speed, signal = null, pedestrians = []) {
  let target = Math.max(0, baseSpeed);
  const axis = car.axis || 'x';
  const longitudinal = (obj) => axis === 'z' ? obj.group.position.z : obj.group.position.x;
  const laneOf = (obj) => obj.lane;
  for (const other of trafficCars) {
    if (other === car || other.dir !== car.dir || (other.axis || 'x') !== axis || Math.abs(laneOf(other) - laneOf(car)) >= .1) continue;
    const gap = (longitudinal(other) - longitudinal(car)) * car.dir;
    if (gap <= 0) continue;
    if (gap < 14) target = Math.min(target, Math.max(0, (gap - 3.2) * .72));
  }
  // Both a pedestrian and the player's vehicle should be visible obstacles.
  // Only an object in front in this lane influences the target speed.
  if (player && Number.isFinite(player.x) && Number.isFinite(player.z)) {
    const playerLong = axis === 'z' ? player.z : player.x;
    const playerLane = axis === 'z' ? player.x : player.z;
    const clearance = playerInCar ? 3.4 : 3.0;
    if (Math.abs(playerLane - car.lane) < 1.8) {
      const gap = (playerLong - longitudinal(car)) * car.dir;
      if (gap >= 0 && gap < 15) target = Math.min(target, Math.max(0, (gap - clearance) * .68));
    }
  }
  // Slow for visible NPCs in this lane as well. Hidden/cut-off crowd members
  // are filtered by the caller so they do not act as invisible obstacles.
  for (const pedestrian of pedestrians) {
    if (!pedestrian || !Number.isFinite(pedestrian.x) || !Number.isFinite(pedestrian.z)) continue;
    const along = axis === 'z' ? pedestrian.z : pedestrian.x;
    const across = axis === 'z' ? pedestrian.x : pedestrian.z;
    if (Math.abs(across - car.lane) >= 1.8) continue;
    const gap = (along - longitudinal(car)) * car.dir;
    if (gap >= 0 && gap < 15) target = Math.min(target, Math.max(0, (gap - 3.0) * .68));
  }
  const crossAxisOffset = Math.abs(car.lane || 0);
  // The central signal only controls lanes approaching the central junction.
  // Collector-street traffic at z=±30 is not stopped by the centre signal.
  if (signal && signal.greenAxis !== axis && crossAxisOffset < 7.5) {
    const position = longitudinal(car);
    const stopLine = car.dir > 0 ? -8.7 : 8.7;
    const distance = (stopLine - position) * car.dir;
    if (distance > 0 && distance < 15) target = Math.min(target, Math.max(0, (distance - 1.8) * .8));
  }
  return target;
}

export function isTrafficVehicleBlocking(x, z, trafficCars, halfLength = 2.45, halfWidth = 1.55) {
  return trafficCars.some(car => {
    const cx = car.group.position.x, cz = car.group.position.z;
    return Math.abs(x - cx) < (car.axis === 'z' ? halfWidth : halfLength) &&
      Math.abs(z - cz) < (car.axis === 'z' ? halfLength : halfWidth);
  });
}
