// Lightweight procedural posing for the original segmented hero, not skeletal motion capture.
// Distance drives the gait so pushing against a wall does not make the feet run in place.
export function createLocomotion() {
  return { phase: 0, time: 0, speed: 0, activity: 0, sprint: 0, airborne: 0,
    leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, bob: 0, sway: 0, state: 'idle' };
}

export function stepLocomotion(pose, dt, distance, sprinting, jumping) {
  dt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, .05)) : 0;
  distance = Number.isFinite(distance) ? Math.max(0, Math.min(distance, dt * 12)) : 0;
  const actualSpeed = dt > 0 ? distance / dt : 0;
  const approach = (current, target, rate) => current + (target - current) * (1 - Math.exp(-rate * dt));
  pose.speed = actualSpeed;
  pose.time += dt;
  pose.phase = (pose.phase + distance * 2.05) % (Math.PI * 2);
  pose.activity = approach(pose.activity, Math.min(actualSpeed / 5.5, 1), 13);
  pose.sprint = approach(pose.sprint, sprinting && actualSpeed > .2 ? 1 : 0, 9);
  pose.airborne = approach(pose.airborne, jumping ? 1 : 0, 12);
  const grounded = 1 - pose.airborne;
  const swing = Math.sin(pose.phase) * pose.activity;
  const idle = Math.sin(pose.time * 1.8) * .025 * (1 - pose.activity);
  const stride = .46 + pose.sprint * .18;
  pose.leftLeg = approach(pose.leftLeg, grounded * swing * stride + pose.airborne * .16, 16);
  pose.rightLeg = approach(pose.rightLeg, -grounded * swing * stride - pose.airborne * .12, 16);
  pose.leftArm = approach(pose.leftArm, grounded * (-swing * (.35 + pose.sprint * .18) + idle) - pose.airborne * .38, 14);
  pose.rightArm = approach(pose.rightArm, grounded * (swing * (.35 + pose.sprint * .18) - idle) - pose.airborne * .38, 14);
  pose.bob = approach(pose.bob, grounded * Math.abs(Math.sin(pose.phase)) * pose.activity * .045, 15);
  pose.sway = approach(pose.sway, grounded * Math.sin(pose.phase) * pose.activity * .025, 10);
  pose.state = jumping ? 'jump' : actualSpeed > .2 ? (sprinting ? 'sprint' : 'walk') : 'idle';
  return pose;
}

// Playback rate is proportional to observed travel. This reduces, but cannot
// eliminate, foot sliding without authored contacts and inverse kinematics.
export function locomotionPlaybackRate(state, speed) {
  if (!Number.isFinite(speed)) speed = 0;
  if (state === 'walk') return Math.max(.2, Math.min(1.5, speed / 5.5));
  if (state === 'sprint') return Math.max(.2, Math.min(1.5, speed / 10));
  return 1;
}
