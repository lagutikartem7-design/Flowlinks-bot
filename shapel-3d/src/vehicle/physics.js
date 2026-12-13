// NIGHTSHIFT Part 2 — deterministic arcade-simulation vehicle dynamics.
// Coordinates: local +Z is forward, local +X is right, positive yaw turns right.
export const DEFAULT_VEHICLE_CONFIG = Object.freeze({
  mass: 1320,                 // kg, tuned to the existing compact sedan asset
  wheelbase: 2.55,             // m
  cgHeight: 0.52,              // m, simplified centre-of-gravity height
  staticFrontWeight: 0.56,    // static front axle load fraction
  maxSteerAngle: 0.48,         // rad
  engineAcceleration: 7.8,     // m/s² at low speed
  reverseAcceleration: 4.0,    // m/s²
  serviceBrake: 11.5,           // m/s²
  handbrakeDeceleration: 5.2,   // m/s² rear axle lock approximation
  maxForwardSpeed: 23.0,       // m/s ≈ 83 km/h, capped for the small game district
  maxReverseSpeed: 5.0,        // m/s
  rollingResistance: 0.24,     // m/s²
  aerodynamicDrag: 0.012,      // acceleration coefficient per (m/s)²
  yawResponse: 5.8,            // 1/s
  lateralDamping: 3.8,         // 1/s
  dryGrip: 1.0,
  wetGrip: 0.68,
  lowGrip: 0.42,
  tractionControl: true,
  abs: true
});

export function createVehicleState(initial = {}) {
  return {
    speed: Number.isFinite(initial.speed) ? initial.speed : 0,
    lateralSpeed: Number.isFinite(initial.lateralSpeed) ? initial.lateralSpeed : 0,
    yawRate: Number.isFinite(initial.yawRate) ? initial.yawRate : 0,
    steerAngle: Number.isFinite(initial.steerAngle) ? initial.steerAngle : 0,
    wheelRoll: Number.isFinite(initial.wheelRoll) ? initial.wheelRoll : 0,
    lastLongitudinalAccel: 0,
    absActive: false,
    tractionControlActive: false,
    frontLoadFraction: Number.isFinite(initial.frontLoadFraction) ? initial.frontLoadFraction : 0.56,
    rearLoadFraction: Number.isFinite(initial.rearLoadFraction) ? initial.rearLoadFraction : 0.44,
    ...initial
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const approach = (value, target, amount) =>
  value < target ? Math.min(value + amount, target) : Math.max(value - amount, target);

/**
 * Advance the car by one fixed/variable simulation step.
 * Inputs: throttle [-1,1], brake [0,1], steer [-1,1], handbrake [0,1].
 * Surface: "dry" | "wet" | "low". Returns a fresh state and world-space delta.
 */
export function stepVehicle(previous, controls, dt, surface = "dry", config = DEFAULT_VEHICLE_CONFIG) {
  const state = createVehicleState(previous);
  const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.05);
  if (step <= 0) return { state, dx: 0, dz: 0, yawDelta: 0, telemetry: telemetry(state) };

  const throttle = clamp(Number(controls?.throttle) || 0, -1, 1);
  const brake = clamp(Number(controls?.brake) || 0, 0, 1);
  const steer = clamp(Number(controls?.steer) || 0, -1, 1);
  const handbrake = clamp(Number(controls?.handbrake) || 0, 0, 1);

  const gripBase = surface === "wet" ? config.wetGrip : surface === "low" ? config.lowGrip : config.dryGrip;
  const absCanWork = config.abs && brake > 0.02 && handbrake < 0.1;
  const tcCanWork = config.tractionControl && Math.abs(throttle) > 0.05;
  state.absActive = false;

  const steerTarget = steer * config.maxSteerAngle;
  state.steerAngle = approach(state.steerAngle, steerTarget, (steer === 0 ? 2.8 : 4.5) * step);

  const forward = state.speed;
  let longitudinalAccel = 0;
  const braking = brake > 0.02 || (Math.abs(throttle) > 0.02 && Math.sign(throttle) !== Math.sign(forward) && Math.abs(forward) > 0.25);

  if (brake > 0.02) {
    const requestedDecel = config.serviceBrake * brake;
    const absLimit = Math.max(0.5, gripBase * 9.81 * 0.92);
    const decel = absCanWork ? Math.min(requestedDecel, absLimit) : requestedDecel;
    state.absActive = absCanWork && requestedDecel > absLimit;
    longitudinalAccel -= Math.sign(forward || throttle || 1) * decel;
  } else if (Math.abs(throttle) > 0.02) {
    const sameDirection = Math.abs(forward) < 0.25 || Math.sign(throttle) === Math.sign(forward);
    longitudinalAccel += throttle * (sameDirection ? config.engineAcceleration : config.serviceBrake * 0.72);
  }

  if (handbrake > 0.02 && Math.abs(forward) > 0.05) {
    longitudinalAccel -= Math.sign(forward) * config.handbrakeDeceleration * handbrake * 0.22;
  }

  // Simple engine/tyre torque limitation prevents unlimited wheelspin at low grip.
  state.tractionControlActive = false;
  if (tcCanWork && !braking && gripBase < 0.95 && Math.abs(longitudinalAccel) > gripBase * 8.5) {
    longitudinalAccel = Math.sign(longitudinalAccel) * gripBase * 8.5;
    state.tractionControlActive = true;
  }

  longitudinalAccel -= Math.sign(forward) * (config.rollingResistance + config.aerodynamicDrag * forward * forward);
  if (Math.abs(forward) < 0.12 && Math.abs(throttle) < 0.02 && brake < 0.02) {
    longitudinalAccel = 0;
    state.speed = 0;
  } else {
    state.speed += longitudinalAccel * step;
  }

  // A brake can stop a moving car, but must never drive a stationary car backwards.
  if (brake > 0.02 && (Math.abs(forward) < 0.05 || Math.sign(state.speed) !== Math.sign(forward))) state.speed = 0;
  else if (throttle * forward < 0 && Math.abs(throttle) > 0.02 &&
      Math.sign(state.speed) !== Math.sign(forward) && Math.abs(forward) > 0.05) state.speed = 0;
  state.speed = clamp(state.speed, -config.maxReverseSpeed, config.maxForwardSpeed);

  // Approximate longitudinal load transfer: acceleration unloads the front axle,
  // braking loads it. This is a simple game model, not a suspension solver.
  const transfer = longitudinalAccel * config.cgHeight / (config.wheelbase * 9.81);
  state.frontLoadFraction = clamp(config.staticFrontWeight - transfer, 0.32, 0.76);
  state.rearLoadFraction = 1 - state.frontLoadFraction;
  const frontGrip = gripBase * clamp(state.frontLoadFraction / config.staticFrontWeight, 0.65, 1.35);
  const rearGrip = gripBase * clamp(state.rearLoadFraction / (1 - config.staticFrontWeight), 0.65, 1.35) * (1 - handbrake * 0.78);

  // Bicycle steering: rear-handbrake and low-grip surfaces reduce yaw authority.
  const gripForYaw = frontGrip * (1 - handbrake * 0.08);
  const yawRateLimit = Math.max(0.05, gripForYaw * 9.81 / Math.max(Math.abs(state.speed), 1.0));
  const desiredYawRate = clamp(state.speed / config.wheelbase * Math.tan(state.steerAngle) * gripForYaw, -yawRateLimit, yawRateLimit);
  state.yawRate += (desiredYawRate - state.yawRate) * (1 - Math.exp(-config.yawResponse * (0.25 + 0.75 * gripForYaw) * step));

  // Lateral tyre force is limited by the friction circle. Saturation allows a
  // controlled lateral slide instead of teleporting the car onto its heading.
  const requiredLateralAccel = state.yawRate * state.speed - state.lateralSpeed * config.lateralDamping * rearGrip;
  const maxLateralAccel = Math.max(0.1, rearGrip * 9.81);
  const lateralAccel = clamp(requiredLateralAccel, -maxLateralAccel, maxLateralAccel);
  state.lateralSpeed += (lateralAccel - state.yawRate * state.speed) * step;
  state.lateralSpeed *= Math.exp(-0.18 * gripBase * step);

  // Handbrake makes the rear axle slide; when released, grip damps lateral velocity.
  if (handbrake < 0.02 && Math.abs(state.lateralSpeed) < 0.035) state.lateralSpeed = 0;
  state.wheelRoll += state.speed * step / 0.34;
  state.lastLongitudinalAccel = longitudinalAccel;
  state.absActive = state.absActive && Math.abs(state.speed) > 0.2;

  const dx = (Math.sin(previous.yaw || 0) * state.speed + Math.cos(previous.yaw || 0) * state.lateralSpeed) * step;
  const dz = (Math.cos(previous.yaw || 0) * state.speed - Math.sin(previous.yaw || 0) * state.lateralSpeed) * step;
  const yawDelta = state.yawRate * step;
  state.yaw = (Number.isFinite(previous.yaw) ? previous.yaw : 0) + yawDelta;

  return { state, dx, dz, yawDelta, telemetry: telemetry(state) };
}

export function telemetry(state) {
  return {
    speedKmh: Math.round(Math.abs(state.speed) * 3.6),
    lateralSpeed: state.lateralSpeed,
    yawRate: state.yawRate,
    steerAngle: state.steerAngle,
    absActive: !!state.absActive,
    tractionControlActive: !!state.tractionControlActive,
    frontLoadFraction: state.frontLoadFraction,
    rearLoadFraction: state.rearLoadFraction
  };
}
