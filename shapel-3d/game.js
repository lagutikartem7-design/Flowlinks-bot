/** Lightweight lane traffic + signal control for the compact four-way district junction. */
function getSignalState(seconds = 0, cycle = 24) {
  const phase = ((seconds % cycle) + cycle) % cycle;
  const greenAxis = phase < cycle / 2 ? 'x' : 'z';
  const local = phase < cycle / 2 ? phase : phase - cycle / 2;
  const transition = local >= cycle / 2 - 2;
  return { greenAxis, phase, transition, yellow: transition, cycle };
}

function getTrafficTargetSpeed(car, trafficCars, player, playerInCar, baseSpeed = car.speed, signal = null, pedestrians = []) {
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

function isTrafficVehicleBlocking(x, z, trafficCars, halfLength = 2.45, halfWidth = 1.55) {
  return trafficCars.some(car => {
    const cx = car.group.position.x, cz = car.group.position.z;
    return Math.abs(x - cx) < (car.axis === 'z' ? halfWidth : halfLength) &&
      Math.abs(z - cz) < (car.axis === 'z' ? halfLength : halfWidth);
  });
}

// NIGHTSHIFT Part 2 — deterministic arcade-simulation vehicle dynamics.
// Coordinates: local +Z is forward, local +X is right, positive yaw turns right.
const DEFAULT_VEHICLE_CONFIG = Object.freeze({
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

function createVehicleState(initial = {}) {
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
function stepVehicle(previous, controls, dt, surface = "dry", config = DEFAULT_VEHICLE_CONFIG) {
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

function telemetry(state) {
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

// 2D oriented-rectangle vehicle collision against the district's static AABBs.
function projectedRadius(axisX, axisZ, halfWidth, halfLength, yaw) {
  const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
  const forwardX = Math.sin(yaw), forwardZ = Math.cos(yaw);
  return halfWidth * Math.abs(axisX * rightX + axisZ * rightZ) +
         halfLength * Math.abs(axisX * forwardX + axisZ * forwardZ);
}

function overlapsOnAxis(dx, dz, axisX, axisZ, halfWidth, halfLength, yaw, obstacle) {
  const vehicleRadius = projectedRadius(axisX, axisZ, halfWidth, halfLength, yaw);
  const obstacleRadius = obstacle.hw * Math.abs(axisX) + obstacle.hd * Math.abs(axisZ);
  return Math.abs(dx * axisX + dz * axisZ) < vehicleRadius + obstacleRadius;
}

function vehicleOverlapsAabb(x, z, yaw, obstacle, halfWidth = 0.98, halfLength = 1.72) {
  const dx = x - obstacle.x, dz = z - obstacle.z;
  const axes = [
    [1, 0],
    [0, 1],
    [Math.cos(yaw), -Math.sin(yaw)],
    [Math.sin(yaw), Math.cos(yaw)]
  ];
  return axes.every(([ax, az]) =>
    overlapsOnAxis(dx, dz, ax, az, halfWidth, halfLength, yaw, obstacle)
  );
}

function isVehicleBlocked(x, z, yaw, obstacles, bounds = { x: 31, z: 30 }, size = { width: 0.98, length: 1.72 }) {
  const hx = projectedRadius(1, 0, size.width, size.length, yaw);
  const hz = projectedRadius(0, 1, size.width, size.length, yaw);
  if (x - hx < -bounds.x || x + hx > bounds.x || z - hz < -bounds.z || z + hz > bounds.z) return true;
  return obstacles.some(obstacle => vehicleOverlapsAabb(x, z, yaw, obstacle, size.width, size.length));
}

// Restore older saves whose point-based collision allowed the car partly inside
// new oriented bounds. This is a one-time load recovery, not vehicle movement.
function findNearestSafeVehiclePosition(x,z,yaw,obstacles,bounds={x:31,z:30},size={width:.98,length:1.72}) {
  if(!isVehicleBlocked(x,z,yaw,obstacles,bounds,size))return {x,z,moved:false};
  const step=.25,maxLayers=32;
  for(let layer=1;layer<=maxLayers;layer++){
    const candidates=[];
    for(let dx=-layer;dx<=layer;dx++)for(let dz=-layer;dz<=layer;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==layer)continue;
      candidates.push({x:x+dx*step,z:z+dz*step,d:dx*dx+dz*dz});
    }
    candidates.sort((a,b)=>a.d-b.d);
    const clear=candidates.find(p=>!isVehicleBlocked(p.x,p.z,yaw,obstacles,bounds,size));
    if(clear)return {x:clear.x,z:clear.z,moved:true};
  }
  return null;
}

// Simplified four-corner spring/damper response for the arcade vehicle.
// Positive compression means the body moves closer to the wheel.
const clampSuspension=(v,a,b)=>Math.max(a,Math.min(b,v));
const DEFAULT_SUSPENSION_CONFIG=Object.freeze({
  sprungMass:1120, springRate:28500, damperRate:3100,
  wheelbase:2.55, trackWidth:1.48, cgHeight:0.52,
  maxCompression:0.075, maxDroop:0.045, bodyPitchScale:0.42, bodyRollScale:0.42
});
function createSuspensionState(){
  return {compression:[0,0,0,0],velocity:[0,0,0,0],bodyHeave:0,bodyPitch:0,bodyRoll:0};
}
/**
 * Wheel order: front-left, front-right, rear-left, rear-right.
 * Accelerations are m/s²; this is a visual spring/damper approximation,
 * not a terrain-contact or rigid-body suspension solver.
 */
function stepSuspension(previous,dt,longitudinalAccel,lateralAccel,config=DEFAULT_SUSPENSION_CONFIG){
  const state={...createSuspensionState(),...previous};
  const h=clampSuspension(Number.isFinite(dt)?dt:0,0,0.05);
  if(h===0)return state;
  const frontShare=clampSuspension(0.5-longitudinalAccel*config.cgHeight/(config.wheelbase*9.81),0.28,0.72);
  const rearShare=1-frontShare;
  const lateralShare=clampSuspension(lateralAccel*config.cgHeight/(config.trackWidth*9.81),-0.22,0.22);
  const cornerMass=config.sprungMass/4;
  const staticLoad=cornerMass*9.81;
  const targets=[
    staticLoad*(frontShare*2)*(1+lateralShare),
    staticLoad*(frontShare*2)*(1-lateralShare),
    staticLoad*(rearShare*2)*(1+lateralShare),
    staticLoad*(rearShare*2)*(1-lateralShare)
  ];
  const compression=[...state.compression],velocity=[...state.velocity];
  for(let i=0;i<4;i++){
    const springForce=targets[i]-staticLoad;
    const acceleration=(springForce-config.springRate*compression[i]-config.damperRate*velocity[i])/cornerMass;
    velocity[i]=clampSuspension(velocity[i]+acceleration*h,-1.8,1.8);
    compression[i]=clampSuspension(compression[i]+velocity[i]*h,-config.maxDroop,config.maxCompression);
    if((compression[i]===config.maxCompression&&velocity[i]>0)||(compression[i]===-config.maxDroop&&velocity[i]<0))velocity[i]=0;
  }
  const frontMean=(compression[0]+compression[1])/2;
  const rearMean=(compression[2]+compression[3])/2;
  const leftMean=(compression[0]+compression[2])/2;
  const rightMean=(compression[1]+compression[3])/2;
  const heave=compression.reduce((a,b)=>a+b,0)/4;
  return {
    compression,velocity,bodyHeave:heave,
    bodyPitch:clampSuspension((frontMean-rearMean)/config.wheelbase*config.bodyPitchScale,-0.045,0.045),
    bodyRoll:clampSuspension((rightMean-leftMean)/config.trackWidth*config.bodyRollScale,-0.045,0.045)
  };
}

// Current district coordinate contract. Future districts are deliberately not
// defined as playable until roads, collision and save migration are implemented.
const CITY_MAP_VERSION = 2;
const CITY_BOUNDS = Object.freeze({pedestrianX:46,pedestrianZ:46,vehicleX:45,vehicleZ:45,legacyVehicleX:31,legacyVehicleZ:30});
const CITY_MAP_DISPLAY = Object.freeze({center:75, scale:1.57});
function vehicleBoundsForSave(version) {
  return version === CITY_MAP_VERSION ? {x:CITY_BOUNDS.vehicleX,z:CITY_BOUNDS.vehicleZ} : {x:CITY_BOUNDS.legacyVehicleX,z:CITY_BOUNDS.legacyVehicleZ};
}

// Small shared construction kit for the authored apartment and courtyard.
// Everything is original procedural geometry: no downloaded assets.
function createKit(THREE) {
 const materials = new Map(), geometries = new Map();
 function mat(color, extra) {
  const key = color + JSON.stringify(extra || {});
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({color, roughness: .85, ...(extra || {})}));
  return materials.get(key);
 }
 // Rounded-edge box: soft highlights on edges are what separates furniture from cubes.
 function roundedGeometry(w, h, d, r) {
  const key = [w, h, d, r].join(':');
  if (geometries.has(key)) return geometries.get(key);
  const bevel = Math.min(r, w / 2.2, h / 2.2, d / 2.2);
  const x = w / 2 - bevel, y = h / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -y); shape.lineTo(x, -y); shape.lineTo(x, y); shape.lineTo(-x, y); shape.lineTo(-x, -y);
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: Math.max(.001, d - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1, steps: 1});
  geometry.translate(0, 0, -Math.max(.001, d - bevel * 2) / 2);
  geometries.set(key, geometry);
  return geometry;
 }
 function add(parent, mesh, x, y, z, cast = true) {
  mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh;
 }
 const box = (parent, w, h, d, m, x, y, z, cast) => add(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z, cast);
 const soft = (parent, w, h, d, m, x, y, z, r = .08) => add(parent, new THREE.Mesh(roundedGeometry(w, h, d, r), m), x, y, z);
 const cyl = (parent, rt, rb, h, m, x, y, z, seg = 14) => add(parent, new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z);
 const ball = (parent, r, m, x, y, z) => add(parent, new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m), x, y, z);
 // Canvas-painted surface (wood, wallpaper, posters, window view, signs).
 function painted(width, height, paint, repeat) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(repeat[0], repeat[1]); }
  return texture;
 }
 return {mat, box, soft, cyl, ball, painted, add};
}

// Pure layout data for the home interior: collision, spawn and interaction points.
// Kept free of Three.js so it can be unit tested and reused by the QA navigator.
const APARTMENT = Object.freeze({
 bounds: {x: 6.45, z: 4.95},
 spawn: {x: -3.0, z: -1.2, yaw: Math.PI * .5},
 phone: {id: 'phone', x: -3.25, z: -3.55, radius: 1.7, label: '✦ ВЗЯТЬ ТЕЛЕФОН'},
 door: {id: 'door', x: 3.3, z: -4.6, radius: 1.5, label: '✦ ВЫЙТИ ВО ДВОР'},
 obstacles: [
  {x: -5.35, z: -3.35, hw: 1.25, hd: 2.0},   // bed
  {x: -3.3, z: -4.85, hw: .55, hd: .55},     // nightstand with the phone
  {x: -6.05, z: 1.2, hw: .65, hd: 1.45},     // wardrobe
  {x: -1.1, z: -4.95, hw: 1.3, hd: .5},      // desk
  {x: 6.0, z: -1.4, hw: .7, hd: 2.6},        // kitchen run
  {x: 6.0, z: 2.0, hw: .7, hd: .75},         // fridge
  {x: 2.4, z: 1.4, hw: 1.15, hd: .85},       // table
  {x: -2.6, z: 3.95, hw: 1.6, hd: .75}       // sofa
 ]
});

function isApartmentBlocked(x, z, padding = .34) {
 const b = APARTMENT.bounds;
 if (Math.abs(x) > b.x || Math.abs(z) > b.z) return true;
 return APARTMENT.obstacles.some(o => Math.abs(x - o.x) < o.hw + padding && Math.abs(z - o.z) < o.hd + padding);
}

function nearbyApartmentPoint(position) {
 for (const point of [APARTMENT.phone, APARTMENT.door])
  if (Math.hypot(position.x - point.x, position.z - point.z) < point.radius) return point;
 return null;
}



// Shapel's one-room flat, built as its own scene so it has independent lighting
// and costs nothing while the player is outside. Front wall is omitted (cutaway).
function createApartment(THREE) {
 const {mat, box, soft, cyl, ball, painted, add} = createKit(THREE);
 const scene = new THREE.Scene();
 scene.background = new THREE.Color(0x0f1615);
 scene.add(new THREE.HemisphereLight(0xfff1dc, 0x4a4038, 1.15));
 const sun = new THREE.DirectionalLight(0xffd9a8, 1.9);
 sun.position.set(-4, 9, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
 Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30});
 sun.shadow.bias = -.0004; scene.add(sun);
 const lampLight = new THREE.PointLight(0xffb566, 9, 9, 2); lampLight.position.set(-3.3, 2.3, -4.4); scene.add(lampLight);

 const parquet = painted(512, 512, (c, w, h) => {
  const tones = ['#9a6c47', '#a87850', '#8f6240', '#b08158', '#966844'];
  for (let row = 0; row < 8; row++) {
   const offset = (row * 193) % 256;
   for (let i = -1; i < 3; i++) {
    c.fillStyle = tones[(row * 3 + i + 7) % tones.length]; c.fillRect(offset + i * 256, row * 64, 254, 62);
    c.strokeStyle = 'rgba(60,35,18,.18)';
    for (let g = 0; g < 5; g++) { c.beginPath(); c.moveTo(offset + i * 256, row * 64 + 10 + g * 11); c.bezierCurveTo(offset + i * 256 + 80, row * 64 + 4 + g * 12, offset + i * 256 + 160, row * 64 + 18 + g * 10, offset + i * 256 + 254, row * 64 + 9 + g * 11); c.stroke(); }
   }
  }
 }, [3, 2.4]);
 const wallpaper = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#8fa89a'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,248,225,.13)'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 12, h);
 }, [5, 1]);
 const wallMat = new THREE.MeshStandardMaterial({map: wallpaper, roughness: .95});
 const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), new THREE.MeshStandardMaterial({map: parquet, roughness: .62}));
 floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

 const trim = mat(0xf0e6d2), wood = mat(0x6f4a32, {roughness: .6}), dark = mat(0x2b3a38), white = mat(0xeee8dc, {roughness: .5});
 const metal = mat(0xb9c0c0, {metalness: .65, roughness: .35}), accent = mat(0xc8ec5a);
 // Shell: back and side walls, skirting; the camera-side wall is only a low sill.
 box(scene, 14.4, 4.4, .25, wallMat, 0, 2.2, -5.65, false);
 box(scene, .25, 4.4, 11.3, wallMat, -7.12, 2.2, 0, false);
 box(scene, .25, 4.4, 11.3, wallMat, 7.12, 2.2, 0, false);
 box(scene, 14, .22, .08, trim, 0, .11, -5.49, false);
 for (const x of [-6.96, 6.96]) box(scene, .08, .22, 11, trim, x, .11, 0, false);
 box(scene, 14.4, .3, .25, dark, 0, .15, 5.6, false);

 // Window with a painted morning skyline.
 const skyline = painted(512, 320, (c, w, h) => {
  const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7fb2d6'); sky.addColorStop(.7, '#f4d3a4'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(390, 120, 34, 0, 7); c.fill();
  [[0, 150, 70], [66, 190, 58], [130, 120, 80], [215, 200, 50], [270, 160, 90], [365, 210, 60], [430, 140, 82]].forEach(([x, y, bw], n) => {
   c.fillStyle = n % 2 ? '#56707a' : '#6c8186'; c.fillRect(x, y, bw, h - y);
   c.fillStyle = 'rgba(255,226,160,.75)'; for (let wy = y + 14; wy < h - 12; wy += 26) for (let wx = x + 9; wx < x + bw - 10; wx += 20) if ((wx * 7 + wy) % 5 < 2) c.fillRect(wx, wy, 8, 11);
  });
 });
 add(scene, new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.75), new THREE.MeshBasicMaterial({map: skyline, toneMapped: false})), -4.6, 2.65, -5.51, false);
 for (const [w, h, x, y] of [[2.95, .12, -4.6, 3.57], [2.95, .16, -4.6, 1.72], [.12, 1.9, -6.0, 2.65], [.12, 1.9, -3.2, 2.65], [.07, 1.8, -4.6, 2.65]]) box(scene, w, h, .12, trim, x, y, -5.46, false);
 for (const x of [-6.35, -2.85]) soft(scene, .55, 2.5, .2, mat(0xc4705a, {roughness: 1}), x, 2.45, -5.36, .09);

 // Bed with mattress, duvet, folded sheet and pillows.
 soft(scene, 2.45, .45, 3.95, wood, -5.55, .3, -3.35, .09);
 soft(scene, 2.3, .34, 3.75, white, -5.55, .66, -3.35, .14);
 soft(scene, 2.38, .22, 2.45, mat(0x3e6f8e, {roughness: 1}), -5.55, .87, -2.65, .11);
 soft(scene, 2.4, .1, .42, white, -5.55, 1.0, -3.75, .05);
 for (const x of [-6.05, -5.05]) soft(scene, .92, .25, .65, mat(0xf7f2e8, {roughness: 1}), x, .95, -4.72, .12);
 soft(scene, 2.55, 1.35, .22, wood, -5.55, .9, -5.33, .1);

 // Nightstand, lamp and the phone that starts the story.
 soft(scene, .95, .75, .85, wood, -3.3, .42, -4.92, .07);
 cyl(scene, .06, .14, .55, metal, -3.55, 1.07, -5.05);
 cyl(scene, .2, .32, .36, mat(0xffd79a, {emissive: 0xffb45a, emissiveIntensity: .8}), -3.55, 1.5, -5.05);
 const phone = new THREE.Group(); phone.position.set(-3.1, .84, -4.72); phone.rotation.y = -.35; scene.add(phone);
 soft(phone, .3, .06, .52, mat(0x161c1c, {roughness: .3}), 0, 0, 0, .025);
 const screen = mat(0xbfffd9, {emissive: 0x6dffb0, emissiveIntensity: 1});
 box(phone, .25, .008, .45, screen, 0, .036, 0, false);

 // Desk, monitor, keyboard, chair, shelf of books.
 soft(scene, 2.5, .12, .95, wood, -1.1, 1.3, -4.98, .04);
 for (const x of [-2.25, .05]) box(scene, .1, 1.26, .85, dark, x, .63, -4.98);
 soft(scene, 1.25, .75, .08, dark, -1.1, 2.0, -5.2, .03);
 box(scene, 1.15, .65, .02, mat(0x21424c, {emissive: 0x2e6f7a, emissiveIntensity: .55}), -1.1, 2.0, -5.14, false);
 box(scene, .1, .28, .1, metal, -1.1, 1.5, -5.22); soft(scene, .85, .05, .32, dark, -1.1, 1.39, -4.75, .02);
 cyl(scene, .09, .08, .18, accent, -.3, 1.46, -4.85);
 box(scene, 2.4, .08, .35, wood, -1.1, 3.0, -5.34);
 [0xb8503f, 0x3f6f62, 0xd5a84e, 0x4d5f8c, 0x9a6b86, 0x567a45].forEach((c, i) => soft(scene, .15, .48 + (i % 3) * .07, .25, mat(c), -2.0 + i * .19, 3.28 + (i % 3) * .035, -5.33, .015));
 ball(scene, .2, mat(0x5c8a55), .0, 3.22, -5.32);

 // Exit door with frame, handle and a mat: the way into the courtyard.
 box(scene, 1.9, 3.55, .12, trim, 3.3, 1.78, -5.49, false);
 soft(scene, 1.6, 3.3, .14, mat(0x7a4b36, {roughness: .55}), 3.3, 1.68, -5.41, .03);
 for (const y of [.85, 2.35]) soft(scene, 1.1, 1.05, .05, mat(0x8b5940, {roughness: .55}), 3.3, y, -5.32, .03);
 ball(scene, .09, metal, 3.9, 1.6, -5.24);
 soft(scene, 1.5, .04, .75, mat(0x57503f, {roughness: 1}), 3.3, .02, -4.85, .015);
 for (let i = 0; i < 3; i++) box(scene, .1, .1, .12, metal, 1.6 + i * .34, 2.75, -5.46);
 soft(scene, .6, 1.25, .2, mat(0x394636, {roughness: 1}), 1.62, 2.05, -5.36, .1);

 // Kitchen run, sink, hob, kettle and fridge.
 soft(scene, 1.2, 1.3, 5.0, mat(0x3f6e68, {roughness: .55}), 6.35, .65, -1.4, .05);
 soft(scene, 1.32, .12, 5.1, mat(0xd9cbb0, {roughness: .35}), 6.3, 1.37, -1.4, .03);
 for (let z = -3.4; z < 1; z += 1.2) { box(scene, .04, 1.05, .04, dark, 5.73, .65, z + .6, false); box(scene, .06, .05, .42, metal, 5.72, 1.08, z); }
 box(scene, .75, .04, .9, metal, 6.25, 1.45, -2.5);
 cyl(scene, .04, .04, .45, metal, 6.65, 1.65, -2.5);
 for (const [x, z] of [[6.05, -.6], [6.5, -.6], [6.05, -.1], [6.5, -.1]]) cyl(scene, .17, .17, .03, dark, x, 1.45, z);
 cyl(scene, .22, .28, .42, mat(0xc96d58, {metalness: .3, roughness: .35}), 6.25, 1.65, .65);
 soft(scene, 1.0, 1.4, 3.2, mat(0x3f6e68, {roughness: .55}), 6.55, 3.15, -1.9, .05);
 soft(scene, 1.3, 2.9, 1.4, white, 6.3, 1.45, 2.0, .09);
 box(scene, .06, .8, .07, metal, 5.62, 1.95, 1.5); box(scene, .03, .03, 1.35, dark, 5.64, 1.3, 2.0, false);

 // Table, two chairs, mugs and the festival flyer.
 soft(scene, 2.1, .13, 1.5, wood, 2.4, 1.25, 1.4, .05);
 for (const [x, z] of [[-.9, -.6], [.9, -.6], [-.9, .6], [.9, .6]]) cyl(scene, .06, .05, 1.2, dark, 2.4 + x, .6, 1.4 + z);
 for (const [x, turn] of [[1.55, -1], [3.25, 1]]) {
  soft(scene, .65, .09, .65, mat(0xd59a4e), x, .75, 1.4, .04);
  soft(scene, .09, .8, .65, mat(0xd59a4e), x + turn * .3, 1.18, 1.4, .04);
  for (const [dx, dz] of [[-.24, -.24], [.24, -.24], [-.24, .24], [.24, .24]]) cyl(scene, .035, .035, .7, dark, x + dx, .37, 1.4 + dz);
 }
 for (const [x, z, c] of [[2.0, 1.1, 0xe9e2d2], [2.85, 1.7, 0xc96d58]]) cyl(scene, .11, .09, .22, mat(c), x, 1.43, z);
 const flyer = painted(256, 340, (c, w, h) => {
  c.fillStyle = '#f2e9d0'; c.fillRect(0, 0, w, h); c.fillStyle = '#c0533f'; c.fillRect(14, 14, w - 28, 120);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 44px sans-serif'; c.fillText('ДВОР', w / 2, 68); c.fillText('ФЕСТ', w / 2, 116);
  c.fillStyle = '#23382f'; c.font = 'bold 26px sans-serif'; c.fillText('музыка · еда', w / 2, 180); c.fillText('сегодня 19:00', w / 2, 222);
  c.font = '22px sans-serif'; c.fillText('колонка — под вопросом', w / 2, 300);
 });
 const flyerMesh = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(.55, .72), new THREE.MeshStandardMaterial({map: flyer, roughness: .9})), 2.45, 1.325, 1.45, false);
 flyerMesh.rotation.x = -Math.PI / 2; flyerMesh.rotation.z = .25;

 // Sofa, rug, wardrobe, posters and a plant.
 soft(scene, 3.2, .55, 1.35, mat(0x6d5a86, {roughness: 1}), -2.6, .48, 3.95, .2);
 soft(scene, 3.2, 1.0, .4, mat(0x5f4e77, {roughness: 1}), -2.6, .98, 4.52, .18);
 for (const x of [-4.1, -1.1]) soft(scene, .38, .85, 1.35, mat(0x5f4e77, {roughness: 1}), x, .68, 3.95, .16);
 soft(scene, .75, .55, .25, accent, -3.4, .98, 4.2, .12);
 const rug = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#b8574a'; c.fillRect(0, 0, w, h);
  for (const [inset, color] of [[14, '#efdcae'], [28, '#2f5f5a'], [52, '#b8574a'], [66, '#d9a441']]) { c.strokeStyle = color; c.lineWidth = 9; c.strokeRect(inset, inset, w - inset * 2, h - inset * 2); }
 });
 const rugMesh = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.0), new THREE.MeshStandardMaterial({map: rug, roughness: 1})), -1.8, .012, .9, false);
 rugMesh.rotation.x = -Math.PI / 2;
 soft(scene, 1.1, 3.4, 2.7, wood, -6.4, 1.7, 1.2, .06);
 box(scene, .03, 3.1, .03, dark, -5.84, 1.7, 1.2, false);
 for (const z of [1.0, 1.4]) box(scene, .06, .5, .06, metal, -5.8, 1.75, z);
 const poster = (bg, fg, label) => new THREE.MeshStandardMaterial({roughness: .9, map: painted(200, 280, (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.beginPath(); c.arc(w / 2, 110, 58, 0, 7); c.fill();
  c.fillStyle = bg; c.beginPath(); c.arc(w / 2 + 24, 96, 48, 0, 7); c.fill();
  c.fillStyle = fg; c.textAlign = 'center'; c.font = 'bold 30px sans-serif'; c.fillText(label, w / 2, 235);
 })});
 add(scene, new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.33), poster('#23364a', '#e7c86a', 'НОЧНАЯ')), .85, 2.75, -5.5, false);
 add(scene, new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.33), poster('#e9dfc4', '#b8503f', 'СМЕНА')), 5.0, 2.75, -5.5, false);
 cyl(scene, .42, .3, .65, mat(0xb8674a), 5.8, .33, 4.3);
 for (const [x, y, z, r] of [[0, 1.0, 0, .42], [-.25, 1.35, .1, .3], [.25, 1.45, -.1, .28], [0, 1.75, 0, .22]]) ball(scene, r, mat(0x4f7d4c), 5.8 + x, y, 4.3 + z);

 // Floating marker over the current goal (phone, then door).
 const marker = new THREE.Mesh(new THREE.TorusGeometry(.5, .05, 8, 32), new THREE.MeshBasicMaterial({color: 0xe3ff69}));
 marker.rotation.x = Math.PI / 2; scene.add(marker);

 return {
  scene, marker,
  update(time, phoneUnread) {
   const goal = phoneUnread ? APARTMENT.phone : APARTMENT.door;
   marker.position.set(goal.x, .08, goal.z);
   marker.scale.setScalar(1 + Math.sin(time * 4) * .1);
   screen.emissiveIntensity = phoneUnread ? .8 + Math.abs(Math.sin(time * 6)) * 1.3 : .25;
   phone.position.x = -3.1 + (phoneUnread && time % 2 < .5 ? Math.sin(time * 70) * .012 : 0);
  }
 };
}

// Residential courtyard west of the central junction. Before this, the opening
// meeting happened on the carriageway; these coordinates are all off-road.
const COURTYARD = Object.freeze({
 doorStep: {x: -22.6, z: 16},           // where the player appears after leaving home
 friend: {x: -15, z: 14},               // Derban's post
 heroMark: {x: -17.4, z: 15},           // where the meeting is staged
 house: {x: -27, z: 16, hw: 3, hd: 6, height: 9},
 meetingRadius: 3.6
});

const COURTYARD_OBSTACLES = Object.freeze([
 COURTYARD.house,
 {x: -19.5, z: 21.5, hw: 1.2, hd: .5, height: 1.4}, // bench
 {x: -13.5, z: 21.5, hw: 1.2, hd: .5, height: 1.4}  // bench
]);



function createCourtyard(THREE, scene) {
 const {mat, box, soft, cyl, ball, painted, add} = createKit(THREE);
 const group = new THREE.Group(); group.name = 'Courtyard'; scene.add(group);
 const brick = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#d8c3a5'; c.fillRect(0, 0, w, h);
  const tones = ['#b7694c', '#a95f45', '#c07554', '#ad654a'];
  for (let row = 0; row < 16; row++) for (let i = -1; i < 5; i++) { c.fillStyle = tones[(row * 7 + i + 9) % 4]; c.fillRect(i * 64 + (row % 2) * 32 + 2, row * 16 + 2, 60, 12); }
 }, [4, 3]);
 const paving = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#9d9686'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = ['#c3bba8', '#bab29f', '#cbc3b0'][(x * 5 + y * 3) % 3]; c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
 }, [5, 4.5]);
 const brickMat = new THREE.MeshStandardMaterial({map: brick, roughness: .92});
 const trim = mat(0xe9dfc9), dark = mat(0x2e3b38), wood = mat(0x8a5f41), metal = mat(0x8f9a98, {metalness: .5, roughness: .45});
 const glass = mat(0x6f98a8, {metalness: .35, roughness: .18}), lit = mat(0xffdc9a, {emissive: 0xc98a3c, emissiveIntensity: .7});

 box(group, 14.5, .06, 14, new THREE.MeshStandardMaterial({map: paving, roughness: .95}), -16.7, .03, 16.5, false);

 // Apartment house with framed windows, roof detail, porch and entrance.
 const h = COURTYARD.house, face = h.x + h.hw;
 box(group, h.hw * 2, h.height, h.hd * 2, brickMat, h.x, h.height / 2, h.z);
 box(group, h.hw * 2 + .5, .35, h.hd * 2 + .5, trim, h.x, h.height + .17, h.z);
 box(group, h.hw * 2 + .2, .55, h.hd * 2 + .2, dark, h.x, .28, h.z);
 for (const y of [3.0, 6.0]) box(group, .12, .16, h.hd * 2 + .1, trim, face + .03, y, h.z, false);
 let n = 0;
 for (const y of [4.5, 7.4]) for (const dz of [-4.2, -1.4, 1.4, 4.2]) {
  box(group, .1, 1.75, 1.5, trim, face + .04, y, h.z + dz, false);
  box(group, .08, 1.5, 1.26, (n++ % 3 === 1) ? lit : glass, face + .1, y, h.z + dz, false);
  box(group, .1, 1.5, .07, trim, face + .14, y, h.z + dz, false);
  box(group, .34, .14, 1.7, trim, face + .14, y - .95, h.z + dz);
 }
 for (const dz of [-3.9, 3.9]) { box(group, .1, 1.6, 1.7, trim, face + .04, 1.75, h.z + dz, false); box(group, .08, 1.36, 1.46, glass, face + .1, 1.75, h.z + dz, false); }
 box(group, .16, 3.45, 2.0, trim, face + .05, 1.72, h.z, false);
 soft(group, .14, 3.15, 1.65, mat(0x385f58, {roughness: .5}), face + .12, 1.6, h.z, .03);
 box(group, .08, .9, 1.1, glass, face + .21, 2.4, h.z, false);
 ball(group, .09, metal, face + .26, 1.45, h.z + .6);
 soft(group, 1.7, .18, 3.0, dark, face + .8, 3.7, h.z, .06);
 for (const dz of [-1.35, 1.35]) cyl(group, .06, .06, 3.6, metal, face + 1.5, 1.8, h.z + dz);
 soft(group, 1.3, .1, 2.4, mat(0x8d877a), face + .75, .11, h.z, .03);
 const plate = painted(256, 96, (c, w, ht) => { c.fillStyle = '#1f3a34'; c.fillRect(0, 0, w, ht); c.fillStyle = '#e9f7bd'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('ПОДЪЕЗД 1', w / 2, 63); });
 const sign = add(group, new THREE.Mesh(new THREE.PlaneGeometry(1.7, .62), new THREE.MeshBasicMaterial({map: plate})), face + .2, 4.05, h.z, false);
 sign.rotation.y = Math.PI / 2;
 for (const [dx, dz] of [[-1.4, -3.5], [1.0, 2.6]]) { box(group, 1.2, .8, 1.0, metal, h.x + dx, h.height + .7, h.z + dz); cyl(group, .28, .28, .12, dark, h.x + dx, h.height + 1.16, h.z + dz); }
 cyl(group, .1, .1, h.height - .4, metal, face + .18, h.height / 2, h.z + h.hd - .35);

 // Benches, planters, flower beds, bins and festival lights.
 for (const x of [-19.5, -13.5]) {
  for (let i = 0; i < 3; i++) soft(group, 2.4, .1, .22, wood, x, .72, 21.25 + i * .25, .03);
  for (let i = 0; i < 2; i++) soft(group, 2.4, .2, .1, wood, x, 1.05 + i * .28, 21.92, .03);
  for (const dx of [-1, 1]) box(group, .12, .72, .75, dark, x + dx, .36, 21.55);
 }
 for (const [x, z] of [[-23.2, 11.4], [-23.2, 20.6]]) {
  soft(group, 1.0, .65, 1.0, mat(0xb26a4d), x, .35, z, .08);
  ball(group, .52, mat(0x547c4d), x, 1.0, z); ball(group, .34, mat(0x66905a), x + .25, 1.38, z - .1);
  for (let i = 0; i < 6; i++) ball(group, .09, mat(i % 2 ? 0xe4b14f : 0xd9716b), x + Math.cos(i) * .45, 1.15 + (i % 3) * .12, z + Math.sin(i) * .45);
 }
 for (const x of [-22.6, -10.6]) { cyl(group, .09, .12, 4.4, dark, x, 2.2, 10.2); }
 for (let i = 0; i <= 14; i++) {
  const x = -22.6 + i * (12 / 14), y = 4.25 - Math.sin(Math.PI * i / 14) * .7;
  box(group, .87, .025, .025, dark, x, y + .12, 10.2, false);
  ball(group, .11, mat([0xffd35d, 0xff8f6b, 0x9be8b0][i % 3], {emissive: [0xffb52e, 0xd8603c, 0x3fae66][i % 3], emissiveIntensity: .8}), x, y, 10.2);
 }
 return group;
}

// Deterministic accelerated 24-hour cycle used by the scene lighting.
const DAY_CYCLE_SECONDS = 720;
function createDayCycle(startHour = 16.25) {
  const hour = Number.isFinite(startHour) ? ((startHour % 24) + 24) % 24 : 16.25;
  return { seconds: hour / 24 * DAY_CYCLE_SECONDS, hour };
}
function stepDayCycle(state, dt, duration = DAY_CYCLE_SECONDS) {
  const safeDt = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
  const cycle = Number.isFinite(duration) && duration > 0 ? duration : DAY_CYCLE_SECONDS;
  const seconds = ((state.seconds + safeDt) % cycle + cycle) % cycle;
  const hour = seconds / cycle * 24;
  // Smooth dawn/dusk, with a warm late-afternoon colour temperature.
  const daylight = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
  const twilight = Math.max(0, 1 - Math.abs(hour - 6) / 2.2) + Math.max(0, 1 - Math.abs(hour - 18) / 2.2);
  return { seconds, hour, daylight: Math.max(0, Math.min(1, daylight)), twilight: Math.max(0, Math.min(1, twilight)) };
}
function formatGameTime(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * UPDATE 06 — connected district extension.
 * Adds two side-street junctions, pedestrian infrastructure, a marked parking court
 * and a small landscaped pocket park. Geometry is instanced to keep draw calls low.
 */
// Keep the north-south avenue open at both collector intersections.
function collectorSideSegments() {
  return [{x:-24.5,width:35},{x:24.5,width:35}];
}
function createDistrictExpansion(THREE, scene, _box, M) {
  // All district boxes are static: group by material into instanced meshes.
  // The former per-piece Mesh/geometry approach produced hundreds of draw calls.
  const batches = new Map();
  const box = (w,h,d,material,x,y,z) => {
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push({w,h,d,x,y,z});
  };
  const mats = {
    road: M.road,
    curb: new THREE.MeshStandardMaterial({ color: 0xd8d0bc, roughness: 0.94 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: 0xb9b5a4, roughness: 0.96 }),
    line: new THREE.MeshStandardMaterial({ color: 0xe9dfc8, roughness: 0.9 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xd6b45e, roughness: 0.92 }),
    asphaltPatch: new THREE.MeshStandardMaterial({ color: 0x59615e, roughness: 1 }),
    grass: new THREE.MeshStandardMaterial({ color: 0x71895a, roughness: 1 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x795b43, roughness: 0.95 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x303b39, roughness: 0.75 }),
    flower: new THREE.MeshStandardMaterial({ color: 0xd28a75, roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x547b51, roughness: 1 })
  };
  // Two east-west collector streets connect to the existing north-south avenue,
  // producing two additional four-way junctions within the playable district.
  for (const z of [-30, 30]) {
    box(84, 0.13, 9, mats.road, 0, 0.065, z);
    for (const segment of collectorSideSegments()) box(segment.width, 0.025, 0.11, mats.yellow, segment.x, 0.145, z);
    for (let x = -39; x <= 39; x += 8) {
      if (Math.abs(x) < 8) continue; // keep the junction box visually clear
      box(2.6, 0.025, 0.09, mats.line, x, 0.15, z - 2.15);
      box(2.6, 0.025, 0.09, mats.line, x, 0.15, z + 2.15);
    }
    // Sidewalks and raised curbs on both sides.
    for (const side of [-1, 1]) {
      for (const segment of collectorSideSegments()) {
        box(segment.width, 0.18, 1.65, mats.sidewalk, segment.x, 0.09, z + side * 5.45);
        box(segment.width, 0.2, 0.16, mats.curb, segment.x, 0.19, z + side * 4.62);
      }
      // Repeated sidewalk joints.
      for (let x = -40; x <= 40; x += 4) {
        if (Math.abs(x) < 8) continue;
        box(0.025, 0.012, 1.5, mats.curb, x, 0.187, z + side * 5.45);
      }
    }
    // Zebra crossings on both approaches to each junction.
    for (const x of [-5.4, 5.4]) {
      for (let zz = -3.2; zz <= 3.2; zz += 1.05) {
        box(0.62, 0.025, 0.62, mats.line, x, 0.16, z + zz);
      }
    }
    // Roadside lamp posts at measured intervals; lightweight primitive meshes.
    for (const x of [-34, -18, 18, 34]) {
      const pole = new THREE.Group();
      pole.position.set(x, 0, z - 6.7);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 4.5, 8), mats.metal);
      shaft.position.y = 2.25; shaft.castShadow = true; pole.add(shaft);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.08), mats.metal);
      arm.position.set(0.28, 4.42, 0); pole.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xf0d99b, emissive: 0x8c6b31, emissiveIntensity: 0.25 }));
      head.position.set(0.58, 4.34, 0); pole.add(head);
      scene.add(pole);
    }
  }

  // Parking court on the south-west block: asphalt pad, marked bays, wheel stops.
  box(18, 0.09, 8.5, mats.asphaltPatch, -19, 0.045, -41.1);
  for (let i = 0; i < 6; i++) {
    const x = -26 + i * 2.8;
    box(0.055, 0.025, 7.1, mats.line, x, 0.105, -41.1);
    box(0.055, 0.025, 7.1, mats.line, x + 2.55, 0.105, -41.1);
    box(0.5, 0.12, 0.12, mats.curb, x + 1.25, 0.12, -37.5);
  }
  box(18, 0.025, 0.08, mats.line, -19, 0.11, -36.9);

  // Pocket park in the opposite block with benches, planting beds and a paved path.
  box(17, 0.08, 10, mats.grass, 18, 0.04, 41);
  box(1.7, 0.08, 10, mats.sidewalk, 18, 0.12, 41);
  for (const x of [12, 24]) {
    box(3.2, 0.28, 0.7, mats.wood, x, 0.48, 38.2);
    box(3.2, 0.12, 0.7, mats.metal, x, 0.26, 38.2);
    box(0.16, 0.42, 0.16, mats.metal, x - 1.25, 0.22, 38.2);
    box(0.16, 0.42, 0.16, mats.metal, x + 1.25, 0.22, 38.2);
  }
  for (const x of [11, 25]) {
    box(2.2, 0.3, 1.1, mats.curb, x, 0.2, 44);
    box(1.95, 0.18, 0.85, mats.grass, x, 0.43, 44);
    for (let j = -1; j <= 1; j++) {
      const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), mats.leaf);
      shrub.position.set(x + j * 0.55, 0.82, 44); shrub.castShadow = true; scene.add(shrub);
    }
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mats.flower);
    flower.position.set(x, 1.12, 44); scene.add(flower);
  }
  // Wayfinding and safety bollards around the park edge.
  for (let x = 9; x <= 27; x += 3) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.72, 8), mats.metal);
    bollard.position.set(x, 0.36, 35.8); bollard.castShadow = true; scene.add(bollard);
  }
  const dummy = new THREE.Object3D();
  for (const [material, pieces] of batches) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), material, pieces.length);
    pieces.forEach((p,i)=>{
      dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

// Three non-overlapping road boxes: a shared intersection and two end arms.
// A stylized surface fits the current low-poly scene; no coplanar PBR overlays.
function createRoad(THREE, box, materials, roadUV, scene = null) {
  const center=box(68, .12, 14, materials.road, 0, .06, 0);
  roadUV(center.geometry,0,0);
  for (const z of [-20.5, 20.5]) {const arm=box(14, .12, 27, materials.road, 0, .06, z);roadUV(arm.geometry,0,z);}
  for (let i = -30; i <= 30; i += 6) {
    box(2.5, .03, .14, materials.white, i, .15, 0);
    // Leave space for the central crossing and the instanced zebra crossings.
    if (i !== 0 && Math.abs(i) !== 6) box(.14, .03, 2.5, materials.white, 0, .15, i);
  }
  // Continuous edge guidance and dashed centre lines make the road read as
  // a drivable two-way street rather than a blank grey slab.
  const edge = new THREE.MeshStandardMaterial({color:0xc9c9b9,roughness:0.95});
  for (const z of [-6.45, 6.45]) box(68, .025, .09, edge, 0, .145, z);
  for (const x of [-6.45, 6.45]) {
    box(.09, .025, 27, edge, x, .145, -20.5);
    box(.09, .025, 27, edge, x, .145, 20.5);
  }
  const dashGeometry = new THREE.BoxGeometry(2.0, .026, .12);
  const dashes = new THREE.InstancedMesh(dashGeometry, new THREE.MeshStandardMaterial({color:0xe6c66b,roughness:.9}), 18);
  const matrix = new THREE.Matrix4(); let n = 0;
  for (let x = -31; x <= 31; x += 4) if (Math.abs(x) > 8) { matrix.makeTranslation(x,.15,0); dashes.setMatrixAt(n++,matrix); }
  dashes.count = n; dashes.instanceMatrix.needsUpdate = true; if(scene)scene.add(dashes); else for(let i=0;i<n;i++)box(2,.03,.12,materials.yellow||materials.white,-31+i*4,.15,0);
  const vertical = new THREE.InstancedMesh(new THREE.BoxGeometry(.12,.026,2.0), new THREE.MeshStandardMaterial({color:0xe6c66b,roughness:.9}), 12);
  n=0; for (let z=-31; z<=-11; z+=4) { matrix.makeTranslation(0,.15,z); vertical.setMatrixAt(n++,matrix); } for (let z=11; z<=31; z+=4) { matrix.makeTranslation(0,.15,z); vertical.setMatrixAt(n++,matrix); }
  vertical.count=n; vertical.instanceMatrix.needsUpdate=true; if(scene)scene.add(vertical); else for(let z=-31;z<=31;z+=4)if(Math.abs(z)>8)box(.12,.03,2,materials.yellow||materials.white,0,.15,z);
}

// World-space UVs on the existing solid road meshes: no overlapping overlay.
// Top and bottom use X/Z; sides use X/Y or Z/Y to avoid degenerate UVs.
function setRoadUV(geometry, x, z, THREE) {
 const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),uv=geometry.getAttribute('uv');
 for(let i=0;i<p.count;i++){
  const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));
  if(ny>.5)uv.setXY(i,(p.getX(i)+x)/4,(p.getZ(i)+z)/4);
  else if(nx>.5)uv.setXY(i,(p.getZ(i)+z)/4,p.getY(i)/4);
  else uv.setXY(i,(p.getX(i)+x)/4,p.getY(i)/4);
 }
 uv.needsUpdate=true;
 geometry.setAttribute('uv1',new THREE.BufferAttribute(new Float32Array(uv.array),2));
 geometry.setAttribute('uv2',new THREE.BufferAttribute(new Float32Array(uv.array),2));
}
// Apply maps atomically only once all four loaded; failure retains existing fallback.
async function loadAsphalt(material, THREE, renderer, urls) {
 const loader=new THREE.TextureLoader();
 const names=['color','normal','roughness','ao'];
 const all=await Promise.allSettled(names.map(n=>new Promise((resolve,reject)=>loader.load(urls[n],resolve,undefined,reject))));
 if(all.some(x=>x.status==='rejected')){for(const x of all)if(x.status==='fulfilled')x.value.dispose();throw new Error('Asphalt texture load failed')}
 const textures=all.map(x=>x.value);
 for(const texture of textures){texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());}
 textures[0].colorSpace=THREE.SRGBColorSpace;
 const previous=material.map;material.map=textures[0];material.normalMap=textures[1];material.roughnessMap=textures[2];material.aoMap=textures[3];
 material.color.setHex(0x929996);material.roughness=1;material.metalness=0;material.aoMapIntensity=.6;material.normalScale.set(.45,.45);material.needsUpdate=true;if(previous&&previous!==material.map)previous.dispose();
 return textures;
}

// Low-poly sidewalks and instanced crossing stripes. Purely decorative: the
// existing gameplay collision volumes and mission routes are unchanged.
function createStreetDetails(THREE, scene, materials, box) {
 const pavement=materials.concrete;
 // Short north/south sidewalks stop at the corner to avoid coplanar overlaps.
 for (const x of [-8.15,8.15]) for (const z of [-21.65,21.65])
  box(2.3,.18,24.7,pavement,x,.09,z);
 for (const z of [-8.15,8.15]) for (const x of [-20.5,20.5])
  box(27,.18,2.3,pavement,x,.09,z);
 const geometry=new THREE.BoxGeometry(.48,.025,2.1);
 const stripes=new THREE.InstancedMesh(geometry,materials.white,20);
 const matrix=new THREE.Matrix4();let index=0;
 for(const z of [-5.2,5.2]) for(let x=-4.5;x<=4.5;x+=1) {
  matrix.makeTranslation(x,.145,z);stripes.setMatrixAt(index++,matrix);
 }
 stripes.instanceMatrix.needsUpdate=true;stripes.receiveShadow=true;scene.add(stripes);
}

// Hand-composed neighbourhood finishing layer. Decorative, not collision geometry.
// Each repeated material/shape is batched; avoid hundreds of individual draw calls.
function createNeighbourhood(THREE, scene) {
 const groups=new Map();
 function material(hex){return new THREE.MeshStandardMaterial({color:hex,roughness:.92})}
 const palette={paving:material(0xc3b8a2),joint:material(0x908c7e),curb:material(0xe7d9ba),
  grass:material(0x829b67),earth:material(0x6e6250),leaf:material(0x5c8158),
  flower:material(0xd99778),yellow:material(0xe2bc70),teal:material(0x3f6e68),
  cream:material(0xe4cfaa),wood:material(0x9b6a4c),dark:material(0x344a43)};
 function block(key,x,y,z,w,h,d){if(!groups.has(key))groups.set(key,[]);groups.get(key).push([x,y,z,w,h,d])}
 // Sidewalk seams and contrasting curbs provide a readable street edge.
 for(const z of [-21.6,21.6])for(const x of [-8.15,8.15]){
  for(let i=-11;i<=11;i+=2)block('joint',x,.188,z+i,2.1,.012,.025);
  block('curb',x+(x<0?.99:-.99),.2,z,.14,.18,24.4);
 }
 for(const x of [-20.5,20.5])for(const z of [-8.15,8.15]){
  for(let i=-12;i<=12;i+=2)block('joint',x+i,.188,z,.025,.012,2.1);
  block('curb',x,.2,z+(z<0?.99:-.99),26.7,.18,.14);
 }
 // Plaza surface beside the playground, raised just above ground to avoid z-fighting.
 block('paving',20,.025,16,14,.05,10);
 for(let x=14;x<=26;x+=2)block('joint',x,.054,16,.025,.01,9.9);
 for(let z=11;z<=21;z+=2)block('joint',20,.054,z,13.9,.01,.025);
 // Two planted borders separate square from the grass, leaving clear approaches.
 for(const z of [10.7,21.3]){
  for(const x of [15.5,20,24.5]){
   block('cream',x,.2,z,3.3,.4,.7);block('earth',x,.42,z,3.05,.06,.5);
   for(let j=-1;j<=1;j++){block('leaf',x+j*.85,.59,z,.55,.32,.42);block(j===0?'yellow':'flower',x+j*.85,.78,z,.18,.12,.18)}
  }
 }
 // Colourful fabric bunting across the main streets: a coherent district accent.
 for(const side of [-1,1])for(let i=0;i<13;i++){
  const x=-6+i, z=side*11.1, y=5.8-Math.sin(Math.PI*i/12)*.55;
  block('dark',x,y+.2,z,1.03,.035,.035);
  block(['teal','cream','flower','yellow'][i%4],x,y-.02,z,.65,.42,.035);
 }
 // Shopfront additions face the intersection; no extra colliders or gameplay changes.
 for(const [x,z,dir] of [[-25,16,1],[25,16,1],[-24,-16,-1],[22,-17,-1]]){
  block('dark',x,3.05,z,6.2,.2,.3);block('teal',x,2.75,z+dir*.12,5.8,.48,.16);
  for(let i=-2;i<=2;i++)block(i%2?'cream':'flower',x+i*1.05,3.2,z+dir*.33,1,.12,.8);
  block('cream',x,1.1,z,1.45,2.1,.13);block('dark',x,1.08,z+dir*.08,1.12,1.83,.14);
  block('yellow',x+.4,1.12,z+dir*.17,.08,.08,.08);
 }
 for(const [key,list] of groups){const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),palette[key],list.length);const dummy=new THREE.Object3D();let i=0;for(const [x,y,z,w,h,d] of list){dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i++,dummy.matrix)}mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=key!=='joint'&&key!=='paving';mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh)}
}

// Temporary rigid-body NPC behaviour, NOT skeletal animation. Routes are deliberately
// short and manually authored for the existing neighbourhood and mission targets.
const profiles = {
 friend:{speed:.48,wait:2.5,path:[[0,0],[.65,0],[.4,.4]]},
 manager:{speed:.25,wait:3.5,path:[[0,0],[.25,0]]},
 shop:{speed:.22,wait:4,path:[[0,0],[.3,0]]},
 dj:{speed:.19,wait:3,path:[[0,0],[.2,0]]},
 host:{speed:.4,wait:2.5,path:[[0,0],[.65,0],[.65,.5]]},
 kid:{speed:.52,wait:2,path:[[0,0],[.6,0],[.6,.45]]},
 vera:{speed:.32,wait:4,path:[[0,0],[.5,0],[.5,-.4]]}
};
function generatedProfile(id, n) {
 // Stable per-id pedestrian routes: no Math.random() so QA/replays are deterministic.
 let seed=0; for (const c of id) seed=(seed*31+c.charCodeAt(0))>>>0;
 const angle=(seed%6283)/1000, radius=1.15+(seed%17)/10;
 const x=Math.cos(angle)*radius, z=Math.sin(angle)*radius;
 const x2=Math.cos(angle+Math.PI*.72)*radius, z2=Math.sin(angle+Math.PI*.72)*radius;
 return {speed:.2+(seed%13)/100,wait:1.5+(seed%25)/10,path:[[0,0],[x,z],[x2,z2],[-x*.65,-z*.65]]};
}
function initNpcBehavior(npcs) {
 for (const [id, n] of Object.entries(npcs)) {
  n.behavior={profile:profiles[id]||generatedProfile(id,n),index:1,wait:0,phase:0,state:'walking',evadeTimer:0,evadeCooldown:0};
 }
}
function updateNpcBehavior(npcs, player, car, obstacles, dt, skip=null, vehicleMotion=null) {
 for (const [id,n] of Object.entries(npcs)) {
  if(n===skip)continue;
  const b=n.behavior,p=b.profile,pos=n.root.position;
  const dxPlayer=player.x-pos.x,dzPlayer=player.z-pos.z;
  let move=false, dx=0,dz=0;
  // Masha makes a short evasive step when a car gets dangerously close.
  // The compatible rig plays Roll while the high-detail splat is temporarily hidden.
  if(id==='vera'){
   b.evadeCooldown=Math.max(0,b.evadeCooldown-dt);
   if(b.evadeTimer<=0&&b.evadeCooldown<=0){
    const cx=pos.x-car.x,cz=pos.z-car.z,cd=Math.hypot(cx,cz);
    // Unknown motion is retained for legacy callers; the game passes real speed/yaw.
    const speed=vehicleMotion?.speed, yaw=vehicleMotion?.yaw;
    const movingToward=vehicleMotion==null || (Number.isFinite(speed)&&Number.isFinite(yaw)&&Math.abs(speed)>.8 && (Math.sin(yaw)*speed*cx+Math.cos(yaw)*speed*cz)>0);
    if(cd>0.001&&cd<3.15&&movingToward){b.evadeTimer=1.6667;b.evadeCooldown=4.5;b.evadeX=cx/cd;b.evadeZ=cz/cd;}
   }
   if(b.evadeTimer>0){
    const step=1.05*Math.min(dt,b.evadeTimer);
    b.evadeTimer=Math.max(0,b.evadeTimer-dt);b.state='dodging';
    const nx=pos.x+b.evadeX*step,nz=pos.z+b.evadeZ*step;
    const blocked=obstacles.some(o=>Math.abs(nx-o.x)<o.hw+.3&&Math.abs(nz-o.z)<o.hd+.3)||Math.abs(nx)>49||Math.abs(nz)>49;
    if(!blocked){pos.x=nx;pos.z=nz;move=true;}
    const target=Math.atan2(b.evadeX,b.evadeZ),delta=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y));
    n.root.rotation.y+=delta*(1-Math.exp(-dt*8));
    b.phase+=dt*8;n.body.position.y=0;
    continue;
   }
  }
  if (dxPlayer*dxPlayer+dzPlayer*dzPlayer<7.84) {
   b.state='reacting';
   const target=Math.atan2(dxPlayer,dzPlayer),delta=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y));
   n.root.rotation.y+=delta*(1-Math.exp(-dt*5));
  } else if (b.wait>0) {
   b.wait=Math.max(0,b.wait-dt);b.state='waiting';
  } else {
   const point=p.path[b.index];dx=n.homeX+point[0]-pos.x;dz=n.homeZ+point[1]-pos.z;
   const d=Math.hypot(dx,dz);
   if (d<.025) {b.index=(b.index+1)%p.path.length;b.wait=p.wait;b.state='waiting';}
   else {
    const step=Math.min(d,p.speed*dt),x=pos.x+dx/d*step,z=pos.z+dz/d*step;
    let blocked=obstacles.some(o=>Math.abs(x-o.x)<o.hw+.3&&Math.abs(z-o.z)<o.hd+.3)||Math.hypot(x-car.x,z-car.z)<2.4;
    if(!blocked) for(const other of Object.values(npcs)) {if(other!==n&&Math.hypot(x-other.root.position.x,z-other.root.position.z)<.9){blocked=true;break}}
    if(blocked){b.wait=1;b.state='waiting';}else{
     pos.x=x;pos.z=z;move=true;b.state='walking';
     const target=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y));
     n.root.rotation.y+=delta*(1-Math.exp(-dt*5));
    }
   }
  }
  b.phase+=dt*(move?8:1.5);const walk=move?Math.sin(b.phase)*.23:0;
  const blend=1-Math.exp(-dt*9);
  n.l.rotation.x+=(walk-n.l.rotation.x)*blend;n.r.rotation.x+=(-walk-n.r.rotation.x)*blend;
  const gesture=b.state==='reacting'?.12:0;
  n.la.rotation.x+=(-walk+gesture-n.la.rotation.x)*blend;n.ra.rotation.x+=(walk-n.ra.rotation.x)*blend;
  n.body.position.y=move?Math.abs(Math.sin(b.phase))*.025:0;
 }
}

// Sweep a point along the camera arm against padded solid boxes. The padding
// gives the camera near plane room next to a wall; models without collision
// volumes remain outside the scope of this test.
function cameraArmFraction(start, end, obstacles, padding=.25) {
 let nearest=1;
 for(const o of obstacles){
  // The hero can stand inside the extra camera padding while still outside the
  // solid wall. Shrink padding to the available clearance for this obstacle;
  // otherwise the sweep starts inside the expanded box and freezes even when
  // the camera is moving away from the wall.
  const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z;
  const faces=[[start.x,dx,o.x-o.hw,o.x+o.hw],[start.y,dy,0,o.height||10],[start.z,dz,o.z-o.hd,o.z+o.hd]];
  if(faces.some(([v,d,min,max])=>(v<=min&&d<=0)||(v>=max&&d>=0)))continue;
  const clearance=Math.max(0,...faces.map(([v,,min,max])=>Math.max(min-v,v-max,0)));
  const margin=clearance>0?Math.min(padding,Math.max(0,clearance-1e-5)):0;
  let enter=0,exit=1;
  for(const [origin,delta,min,max] of [
   [start.x,end.x-start.x,o.x-o.hw-margin,o.x+o.hw+margin],
   [start.y,end.y-start.y,-margin,(o.height||10)+margin],
   [start.z,end.z-start.z,o.z-o.hd-margin,o.z+o.hd+margin]
  ]){
   if(Math.abs(delta)<1e-8){if(origin<min||origin>max){enter=2;break}continue}
   let a=(min-origin)/delta,b=(max-origin)/delta;if(a>b)[a,b]=[b,a];
   enter=Math.max(enter,a);exit=Math.min(exit,b);if(enter>exit){enter=2;break}
  }
  if(enter<=exit&&enter<=1&&exit>=0)nearest=Math.min(nearest,Math.max(0,enter-.03));
 }
 return nearest;
}
function updateCamera({THREE, camera, hero, obstacles, cameraYaw, dt, width, height}) {
 const p=hero.root.position,distance=width<height?11:9.5,up=4.7;
 const start={x:p.x,y:p.y+2.1,z:p.z};
 const end={x:p.x+Math.sin(cameraYaw)*distance,y:start.y+up,z:p.z+Math.cos(cameraYaw)*distance};
 const f=cameraArmFraction(start,end,obstacles);
 const desired=new THREE.Vector3(start.x+(end.x-start.x)*f,start.y+(end.y-start.y)*f,start.z+(end.z-start.z)*f);
 camera.position.lerp(desired,1-Math.exp(-dt*8));
 // A smoothed position can temporarily remain behind a wall after turning.
 // Clip it a second time to maintain line of sight, rather than lerping through.
 const safe=cameraArmFraction(start,camera.position,obstacles);
 if(safe<1)camera.position.set(start.x+(camera.position.x-start.x)*safe,start.y+(camera.position.y-start.y)*safe,start.z+(camera.position.z-start.z)*safe);
 camera.lookAt(p.x,p.y+1.8,p.z);
}

// The existing pedestrian collision contract uses padded AABBs and a circular
// exclusion zone around the parked player car. Keep that contract for old saves.
function isPedestrianBlocked(x, z, obstacles, car) {
  return obstacles.some(o => Math.abs(x-o.x)<o.hw && Math.abs(z-o.z)<o.hd) ||
    (!!car && Math.hypot(x-car.x,z-car.z)<1.7);
}

// Recovery only on load, never during normal movement. Search concentric rings
// with a bounded radius; if no free point is found the caller retains the save.
function findSafePedestrianPosition(x,z,obstacles,car,bounds={x:46,z:46}) {
  const free=(px,pz)=>Math.abs(px)<=bounds.x && Math.abs(pz)<=bounds.z && !isPedestrianBlocked(px,pz,obstacles,car);
  if(free(x,z))return {x,z,moved:false};
  const step=.25, maxLayers=32;
  for(let layer=1;layer<=maxLayers;layer++){
    const candidates=[];
    for(let dx=-layer;dx<=layer;dx++)for(let dz=-layer;dz<=layer;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==layer)continue;
      candidates.push({x:x+dx*step,z:z+dz*step,d:dx*dx+dz*dz});
    }
    candidates.sort((a,b)=>a.d-b.d);
    const candidate=candidates.find(p=>free(p.x,p.z));
    if(candidate)return {x:candidate.x,z:candidate.z,moved:true};
  }
  return null;
}

// Radial dead zone and proportional speed for a touch stick, while preserving
// full-speed cardinal/diagonal keyboard input. Input axes are screen-relative.
function resolveMovementInput(stickX, stickZ, keys = {}) {
  const finite = n => Number.isFinite(n) ? n : 0;
  const x = finite(stickX) + (keys.d || keys.ArrowRight ? 1 : 0) - (keys.a || keys.ArrowLeft ? 1 : 0);
  const z = finite(stickZ) + (keys.s || keys.ArrowDown ? 1 : 0) - (keys.w || keys.ArrowUp ? 1 : 0);
  const length = Math.hypot(x, z), deadZone = .12;
  if (length <= deadZone) return {x:0,z:0,amount:0};
  return {x:x/length,z:z/length,amount:(Math.min(length,1)-deadZone)/(1-deadZone)};
}

// Lightweight procedural posing for the original segmented hero, not skeletal motion capture.
// Distance drives the gait so pushing against a wall does not make the feet run in place.
function createLocomotion() {
  return { phase: 0, time: 0, speed: 0, activity: 0, sprint: 0, airborne: 0,
    leftLeg: 0, rightLeg: 0, leftArm: 0, rightArm: 0, bob: 0, sway: 0, state: 'idle' };
}

function stepLocomotion(pose, dt, distance, sprinting, jumping) {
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
function locomotionPlaybackRate(state, speed) {
  if (!Number.isFinite(speed)) speed = 0;
  if (state === 'walk') return Math.max(.2, Math.min(1.5, speed / 5.5));
  if (state === 'sprint') return Math.max(.2, Math.min(1.5, speed / 10));
  return 1;
}

// Hand-authored approximate clips for Shapel's existing nine-bone experimental rig.
// No external models or motion data; returns null for any incompatible model.
function createHeroClips(THREE, model) {
  const bones=['leg_L','shin_L','leg_R','shin_R','arm_L','forearm_L','arm_R','forearm_R'];
  if (!bones.every(name => model.getObjectByName(name)?.isBone)) return null;
  const make=(name,times,angles)=>{
    const tracks=Object.entries(angles).map(([bone,values])=>{
      const quaternion=[];
      for (const angle of values) quaternion.push(Math.sin(angle/2),0,0,Math.cos(angle/2));
      return new THREE.QuaternionKeyframeTrack(bone+'.quaternion',times,quaternion);
    });
    return new THREE.AnimationClip(name,-1,tracks);
  };
  return {
    Idle:make('Idle',[0,1,2],{
      leg_L:[0,0,0],shin_L:[0,0,0],leg_R:[0,0,0],shin_R:[0,0,0],
      arm_L:[.025,-.025,.025],forearm_L:[.06,.08,.06],arm_R:[-.025,.025,-.025],forearm_R:[.06,.08,.06]}),
    Walk:make('Walk',[0,.23,.46,.69,.92],{
      leg_L:[.46,0,-.46,0,.46],shin_L:[.04,.22,.34,.04,.04],leg_R:[-.46,0,.46,0,-.46],shin_R:[.34,.04,.04,.22,.34],
      arm_L:[-.34,0,.34,0,-.34],forearm_L:[.13,.16,.20,.16,.13],arm_R:[.34,0,-.34,0,.34],forearm_R:[.20,.16,.13,.16,.20]}),
    Run:make('Run',[0,.16,.32,.48,.64],{
      leg_L:[.70,0,-.70,0,.70],shin_L:[.08,.38,.62,.12,.08],leg_R:[-.70,0,.70,0,-.70],shin_R:[.62,.12,.08,.38,.62],
      arm_L:[-.58,0,.58,0,-.58],forearm_L:[.35,.4,.42,.4,.35],arm_R:[.58,0,-.58,0,.58],forearm_R:[.42,.4,.35,.4,.42]}),
    Jump:make('Jump',[0,.18,.6,1.1],{
      leg_L:[0,.26,.15,0],shin_L:[0,.32,.18,0],leg_R:[0,-.18,-.1,0],shin_R:[0,.26,.2,0],
      arm_L:[0,-.52,-.38,0],forearm_L:[.06,.22,.15,.06],arm_R:[0,-.52,-.38,0],forearm_R:[.06,.22,.15,.06]})
  };
}

// Local, bounded requestAnimationFrame interval monitor. No device data is sent anywhere.
function createFrameMonitor(capacity = 600) {
  const size=Number.isInteger(capacity)&&capacity>0?capacity:600;
  const samples=new Float64Array(size);let used=0,index=0,last=null;
  function record(timestamp,active) {
    if(!active||!Number.isFinite(timestamp)){last=null;return}
    if(last!==null){const delta=timestamp-last;if(delta>0&&delta<=2000){samples[index]=delta;index=(index+1)%size;used=Math.min(used+1,size)}}
    last=timestamp;
  }
  function summary() {
    if(!used)return null;
    const values=Array.from(samples.slice(0,used)).sort((a,b)=>a-b),sum=values.reduce((a,b)=>a+b,0);
    const quantile=p=>values[Math.max(0,Math.ceil(used*p)-1)];
    return {count:used,meanMs:sum/used,medianMs:quantile(.5),p95Ms:quantile(.95),fps:1000/(sum/used)};
  }
  function clear(){used=0;index=0;last=null}
  return {record,summary,clear};
}


const defaultState=()=>({stage:0,friendship:0,introChoice:null,rep:0,money:20,inventory:[],choice:null,side:0,secret:false,ending:null,x:-4,z:15,carX:-13,carZ:5,carYaw:0,driving:false,delivery:0,deliveryRemaining:null,date:0,owned:[],coffeeCount:0,workCount:0,workTotal:0,rainEnabled:false,mapVersion:CITY_MAP_VERSION,introSeen:false,phoneReply:null,place:'street',homeX:-3,homeZ:-1.2,newOpening:false,openingComplete:false});

// Keep the original v1 schema and bounds, so existing saves remain compatible.
function decodeSave(raw, clamp) {
  try {
    const value = JSON.parse(raw);
    if (!value || !Number.isInteger(value.stage) || value.stage < 0 || value.stage > 7 ||
        !Array.isArray(value.inventory) || !Number.isFinite(value.x) || !Number.isFinite(value.z)) return null;
    return {...defaultState(), ...value, place:value.place==='home'&&value.stage===0?'home':'street',homeX:Number.isFinite(value.homeX)?clamp(value.homeX,-6.45,6.45):-3,homeZ:Number.isFinite(value.homeZ)?clamp(value.homeZ,-4.95,4.95):-1.2,newOpening:value.newOpening===true,openingComplete:value.openingComplete===true, introSeen: typeof value.introSeen === 'boolean' ? value.introSeen : true, phoneReply: ['ready','details','tease'].includes(value.phoneReply) ? value.phoneReply : null, mapVersion: value.mapVersion === CITY_MAP_VERSION ? CITY_MAP_VERSION : 1, workCount: Number.isInteger(value.workCount) ? Math.max(0, Math.min(3, value.workCount)) : 0, workTotal: Number.isSafeInteger(value.workTotal) && value.workTotal >= 0 ? value.workTotal : 0, rainEnabled: value.rainEnabled === true, owned: Array.isArray(value.owned) ? value.owned.filter(x => x === 'Куртка района' || x === 'Кроссовки') : [], coffeeCount: Number.isSafeInteger(value.coffeeCount) && value.coffeeCount >= 0 ? value.coffeeCount : 0, friendship: Number.isFinite(value.friendship) ? Math.max(-1, Math.min(1, value.friendship)) : 0, introChoice: ['support','brag','listen','delegate'].includes(value.introChoice) ? value.introChoice : null, x: clamp(value.x, -CITY_BOUNDS.pedestrianX, CITY_BOUNDS.pedestrianX), z: clamp(value.z, -CITY_BOUNDS.pedestrianZ, CITY_BOUNDS.pedestrianZ)};
  } catch (_) { return null; }
}



const PORTABLE_SAVE_FORMAT = 'shapel-3d-save';
const PORTABLE_SAVE_VERSION = 1;
const MAX_SAVE_BYTES = 128 * 1024;

// Import checks are intentionally stricter than the existing in-browser migration.
// Unknown fields are retained for old saves, but known fields must not be malformed.
function parsePortableSave(text, clamp) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_SAVE_BYTES) throw new Error('Файл слишком большой или не является текстом');
  let parsed;
  try { parsed = JSON.parse(text); } catch (_) { throw new Error('Файл не является корректным JSON'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Неверный формат сохранения');
  let value=parsed;
  if (Object.hasOwn(parsed,'format') || Object.hasOwn(parsed,'version') || Object.hasOwn(parsed,'state')) {
    if (parsed.format !== PORTABLE_SAVE_FORMAT || parsed.version !== PORTABLE_SAVE_VERSION || !parsed.state || typeof parsed.state !== 'object' || Array.isArray(parsed.state)) throw new Error('Неизвестный формат или версия файла');
    value=parsed.state;
  }
  const optional=(name,check)=>{if(Object.hasOwn(value,name)&&!check(value[name]))throw new Error('Некорректное поле: '+name)};
  const finite=n=>typeof n==='number'&&Number.isFinite(n);
  const integer=(min,max)=>n=>Number.isSafeInteger(n)&&n>=min&&n<=max;
  const range=(min,max)=>n=>finite(n)&&n>=min&&n<=max;
  const stringList=a=>Array.isArray(a)&&a.length<=4096&&a.every(v=>typeof v==='string'&&v.length<=200);
  if(!Number.isInteger(value.stage)||value.stage<0||value.stage>7||!stringList(value.inventory)||!finite(value.x)||!finite(value.z))throw new Error('В файле отсутствуют корректные данные игры');
  for(const field of ['x','z','carX','carZ','mashaX','mashaZ'])optional(field,range(-1000,1000));
  optional('carYaw',range(-10000,10000));
  optional('deliveryRemaining',v=>v===null||(finite(v)&&v>=0&&v<=45));
  for(const field of ['money','rep','workTotal','coffeeCount'])optional(field,integer(field==='rep'?-1000000:0,1000000000));
  for(const [field,max] of [['side',3],['date',3],['delivery',2],['workCount',3]])optional(field,integer(0,max));
  optional('place',v=>v==='home'||v==='street');for(const field of ['homeX','homeZ'])optional(field,range(-10,10));
  for(const field of ['secret','driving','rainEnabled','introSeen','newOpening','openingComplete'])optional(field,v=>typeof v==='boolean');
  optional('friendship',range(-1,1));
  optional('owned',stringList);
  for(const [field,allowed] of Object.entries({choice:[null,'team','solo'],ending:[null,'legend','scandal'],introChoice:[null,'support','brag','listen','delegate'],phoneReply:[null,'ready','details','tease']}))optional(field,v=>allowed.includes(v));
  optional('mapVersion',integer(1,CITY_MAP_VERSION));
  const result=decodeSave(JSON.stringify(value),clamp);
  if(!result)throw new Error('Сохранение несовместимо с этой версией игры');
  return result;
}

function serializePortableSave(state,clamp) {
  const data=JSON.stringify({format:PORTABLE_SAVE_FORMAT,version:PORTABLE_SAVE_VERSION,state});
  parsePortableSave(data,clamp);
  return data;
}

// Backup must be committed before replacement. If backing up fails, never write
// the target. localStorage.setItem is atomic for a single key, not across keys.
function replaceStoredSave(storage,key,backupKey,state) {
  const before=storage.getItem(key);
  if(before!==null)storage.setItem(backupKey,before);
  storage.setItem(key,JSON.stringify(state));
  return before!==null;
}

const chapters=['ПРОЛОГ · Операция «Грязнулька»','ПРОЛОГ · Свидетель у магазина','ПРОЛОГ · Разговор с диджеем','ПРОЛОГ · Пропавшая колонка','ПРОЛОГ · Проверка звука','ПРОЛОГ · Честное слово','ПРОЛОГ · Слово со сцены','ПРОЛОГ · Что дальше'];
const goals=['Поговори с Дербаном во дворе','Расспроси продавца о колонке','Расспроси диджея на остановке','Найди колонку в парке','Вернись к диджею','Обсуди план с организатором','Выступи у дома культуры','Район открыт для исследования'];
const hints=['Жёлтое кольцо и точка на карте ведут к цели','Магазин справа от двора','У остановки слышали странный звук','Колонка спрятана за деревьями','Проверь питание вместе с диджеем','Время решить, кто получит благодарность','Последствия зависят от репутации и твоего решения','Поговори с жителями или найди секрет'];
const targetIds=['friend','shop','dj','park','dj','manager','host',null];

// Only include points that can actually respond to the action button. Decorative
// coordinates and inactive mission locations must not block access to a car.
function activeInteractionPoints(state, places) {
  const keys=['friend','manager','shop','dj','host','kid','vera','secret'];
  if (state.stage===3) keys.push('park');
  return keys.map(key=>places[key]).filter(Boolean);
}

// Delivery uses active gameplay time, not wall-clock time while paused/offline.
const DELIVERY_DURATION=45;
function restoreDeliveryTimer(value, wasDriving=false) {
  if (typeof value==='number' && Number.isFinite(value) && value>=0 && value<=DELIVERY_DURATION) return value;
  // Legacy save with a live delivery in a car had no persisted remaining time.
  return wasDriving ? DELIVERY_DURATION : null;
}
function startDeliveryTimer(value) {
  return value===null ? DELIVERY_DURATION : value;
}
function stepDeliveryTimer(value, dt) {
  if(value===null)return null;
  const step=Number.isFinite(dt)?Math.max(0,Math.min(.05,dt)):0;
  return Math.max(0,value-step);
}

// Only the playable opening is implemented. Later chapters are design material.
const prologue = {
  opening: 'Шапель решил, что пора найти ту самую — яркую, самостоятельную и с чувством юмора. План пока состоит из двух слов: «выйти из дома».\n\nВо дворе ждёт лучший друг Дербан. Подойди к нему и нажми «Действие».',
  friend: 'Дербан: «Операция “Грязнулька” начинается с стратегии. Я, как эксперт по отношениям...»\nШапель: «Ты вчера полчаса мирился с кофемашиной».\nДербан: «И она согласилась меня выслушать».\n\nОрганизатору праздника срочно нужна колонка. Что ответить на план Дербана?',
  support: 'Шапель: «Сначала поможем, потом будем производить впечатление».\nДербан: «Вот это командная работа. Я уже назначил тебя ответственным».\n\nПродавец видел, куда увезли колонку. Дербан останется помогать с подготовкой.',
  brag: 'Шапель: «Я решу всё один. Ты можешь стоять рядом для масштаба».\nДербан: «Потрясающий план. Надеюсь, масштаб умеет чинить колонки».\n\nПродавец видел, куда увезли колонку. Дербан остаётся во дворе.',
  listen: 'Шапель: «Сначала узнаем, что случилось, а потом уже будем рисовать стрелки на карте».\nДербан: «Ладно. Но стрелки я всё равно нарисую».\n\nПродавец знает, куда делась колонка. Дербан остаётся готовить площадку.',
  delegate: 'Шапель: «Ты поговори с организатором, а я выясню про колонку. Встретимся у сцены».\nДербан: «Наконец-то управление операцией распределено по достоинству».\n\nДербан берёт подготовку на себя. Шапелю нужно найти продавца.',
  shopListen: '\n\nПродавец: «Дербан просил передать: уточни у диджея про кабель, прежде чем включать».',
  shopDelegate: '\n\nПродавец: «Дербан уже предупредил организатора. Хорошо, что хоть кто-то здесь распределяет работу».',
  friendListen: '\n\nДербан: «Ты выяснил детали до начала операции. Оказывается, так тоже бывает».',
  friendDelegate: '\n\nДербан: «Пока ты искал колонку, я договорился с организатором. Не ожидал, что план без меня сработает».',
  shop: 'Продавец: «Колонку катили к остановке. Человек сказал, что это для парка. Я поверил: у него была очень убедительная тележка».\n\nШапель: «Первый свидетель найден. Даже без удостоверения».',
  dj: 'Диджей: «Я отвёз колонку к парку для проверки. Потом меня отвлекли, и я ушёл. Дербан тут ни при чём — я сам всё испортил».\n\nШапель: «Подозреваемый найден и тут же отпущен. Эффективно». Проверь парк.',
  found: 'Колонка обнаружена у деревьев. На ней записка: «Проверка звука для праздника. Не включать, пока не проверен кабель».\n\nШапель забирает её и возвращается к диджею.',
  check: 'Диджей: «Кабель цел. Перед музыкой надо включить питание. Готов?»\n\nПодсказка на корпусе говорит то же самое.',
  success: 'Колонка ожила. Диджей возвращает её празднику и даёт Шапелю 10 рублей на дорогу. Осталось сказать организатору, как всё было.',
  wrong: 'Колонка выдала звук чайника, проходящего собеседование. Диджей спокойно подключил питание и всё исправил. За помощь он даёт Шапелю 5 рублей.',
  choice: 'Организатор: «Аппаратура на месте! Что скажем со сцены?»\n\nДиджей признал свою ошибку и помог вернуть звук. Можно рассказать правду или забрать заслугу себе.',
  team: 'Организатор кивает: «Честный рассказ убедительнее любого рекламного баннера». Отправляйся к сцене у дома культуры.',
  solo: 'Организатор удивлён, но не спорит. Диджей молчит и убирает телефон в карман. Пора выходить к сцене.',
  teamEnding: 'Шапель благодарит диджея и жителей. Праздник начинается, а организатор рассказывает о городском мероприятии — туда как раз собирался Дербан.',
  soloEnding: 'Шапель объявляет себя единственным спасителем. Диджей включает запись своего признания, и жители узнают правду. Шапелю неловко, но праздник всё же начинается. Организатор рассказывает о городском мероприятии.',
  friendGood: '\n\nДербан: «Помощь сработала лучше громких слов. Записываю: стратегия номер два».',
  friendBrag: '\n\nДербан: «Ну что, масштаб справился? В городе предлагаю попробовать выступление без самонаграждения».',
  friendLegacy: '\n\nДербан: «В городе будет интересно. Я уже придумал план — осталось проверить его на людях».',
  endNote: '\n\nКонец доступного пролога. Город и продолжение кампании ещё не созданы; существующие побочные дела доступны в районе.'
};





























'use strict';
(()=>{
const $=id=>document.getElementById(id); const audio=window.GameAudio?new window.GameAudio():null;let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(e){$('error').textContent='Не удалось запустить 3D. Откройте игру в Chrome или другом браузере с поддержкой WebGL.';$('error').classList.remove('hidden');return}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;$('game').appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0xa2c5c5);scene.fog=new THREE.Fog(0xa2c5c5,48,110);const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,180);
const hemi=new THREE.HemisphereLight(0xfff4de,0x687267,1.6);scene.add(hemi);const sun=new THREE.DirectionalLight(0xffe8ce,2.2);sun.position.set(-18,38,14);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:.5,far:100});sun.shadow.bias=-.0002;scene.add(sun);
const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...extra});const M={ground:mat(0x92a477),road:mat(0x555f5c),concrete:mat(0xb7b6a1),white:mat(0xe5dac4),dark:mat(0x253b38),green:mat(0x648b45),lime:mat(0xc3eb52),brown:mat(0x936b4a),skin:mat(0xe2ae83),blue:mat(0x789eab),glass:mat(0x769da5,{metalness:.2,roughness:.28}),red:mat(0xc96d59),yellow:mat(0xe6c065),black:mat(0x2a3332)};
function box(w,h,d,m,x=0,y=0,z=0,parent=scene){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function sphere(r,m,x=0,y=0,z=0,parent=scene){const o=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o}
function cylinder(rt,rb,h,m,x,y,z,parent=scene){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,12),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
// Offline procedural PBR surfaces. The maps are generated deterministically in
// the browser, so standalone HTML keeps the same material quality without a CDN.
function surfaceSet(seed, repeat=8, kind='concrete'){
 const size=512, color=document.createElement('canvas'),height=document.createElement('canvas');
 color.width=color.height=height.width=height.height=size;
 const c=color.getContext('2d'),h=height.getContext('2d');
 c.fillStyle='#dedbd2';c.fillRect(0,0,size,size);h.fillStyle='#808080';h.fillRect(0,0,size,size);
 let n=seed>>>0;const rnd=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296};
 // Fine aggregate and broad tonal variation, with a seamless tile edge.
 for(let i=0;i<5200;i++){
  const x=rnd()*size,y=rnd()*size,r=.35+rnd()*(kind==='ground'?2.8:1.6),v=Math.floor(105+rnd()*105);
  c.fillStyle=`rgba(${v},${v},${v},${.025+rnd()*.12})`;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  const hv=Math.max(0,Math.min(255,118+(v-150)*.8));h.fillStyle=`rgba(${hv},${hv},${hv},.22)`;h.fillRect(x,y,Math.max(1,r),Math.max(1,r));
 }
 // Scattered worn patches; avoid directional brush marks that expose tile seams.
 for(let i=0;i<95;i++){
  const x=rnd()*size,y=rnd()*size,rx=3+rnd()*15,ry=2+rnd()*9;
  c.fillStyle=rnd()>.5?'rgba(75,72,65,.035)':'rgba(255,255,255,.055)';c.beginPath();c.ellipse(x,y,rx,ry,rnd()*Math.PI,0,Math.PI*2);c.fill();
 }
 if(kind==='concrete'){
  // Hairline joints and tiny aggregate flecks make pavement read as cast slabs.
  c.strokeStyle='rgba(75,72,66,.13)';c.lineWidth=1;
  for(let y=64;y<size;y+=128){c.beginPath();c.moveTo(0,y);c.lineTo(size,y);c.stroke()}
  for(let x=64;x<size;x+=128){c.beginPath();c.moveTo(x,0);c.lineTo(x,size);c.stroke()}
 }
 const colorTex=new THREE.CanvasTexture(color),heightTex=new THREE.CanvasTexture(height);
 for(const t of [colorTex,heightTex]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}
 colorTex.colorSpace=THREE.SRGBColorSpace;
 const data=h.getImageData(0,0,size,size).data,normal=document.createElement('canvas');normal.width=normal.height=size;const nc=normal.getContext('2d'),nd=nc.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,l=data[(y*size+((x+size-1)%size))*4],r=data[(y*size+((x+1)%size))*4],u=data[(((y+size-1)%size)*size+x)*4],d=data[(((y+1)%size)*size+x)*4];
  const nx=(l-r)*.55,ny=(u-d)*.55,nz=255,mag=Math.hypot(nx,ny,nz);nd.data[i]=128+nx/mag*127;nd.data[i+1]=128+ny/mag*127;nd.data[i+2]=128+nz/mag*127;nd.data[i+3]=255;
 }
 nc.putImageData(nd,0,0);const normalTex=new THREE.CanvasTexture(normal);normalTex.wrapS=normalTex.wrapT=THREE.RepeatWrapping;normalTex.repeat.set(repeat,repeat);normalTex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 return {map:colorTex,normalMap:normalTex,roughnessMap:heightTex};
}
function applySurface(material,seed,repeat,kind,normalStrength=.28){const maps=surfaceSet(seed,repeat,kind);material.map=maps.map;material.normalMap=maps.normalMap;material.roughnessMap=maps.roughnessMap;material.roughness=kind==='ground'?.96:.88;material.normalScale.set(normalStrength,normalStrength);material.needsUpdate=true;}
applySurface(M.ground,42,28,'ground',.22);
applySurface(M.concrete,51,2,'concrete',.32);
// Road keeps its licensed Poly Haven PBR set, with procedural fallback on load failure.
const roadFallback=surfaceSet(73,16,'concrete');
M.road.map=roadFallback.map;roadFallback.normalMap.dispose();roadFallback.roughnessMap.dispose();
const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),M.ground);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
// Pooled visual rain, adapted from the recovered district build.
const rainCount=260,rainPositions=new Float32Array(rainCount*6),rainGeometry=new THREE.BufferGeometry();
for(let i=0;i<rainCount;i++){const x=((i*37)%71)-35,z=((i*53)%71)-35,y=2+(i*29%24),k=i*6;rainPositions.set([x,y,z,x-.08,y-.55,z],k)}
rainGeometry.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
const rainField=new THREE.LineSegments(rainGeometry,new THREE.LineBasicMaterial({color:0x9dbbd0,transparent:true,opacity:.38}));rainField.visible=false;rainField.frustumCulled=false;scene.add(rainField);
function updateRain(dt){rainField.visible=!!state?.rainEnabled;if(!rainField.visible)return;const pos=rainGeometry.attributes.position.array,focus=inCar?ride.group.position:hero.root.position;rainField.position.x=focus.x;rainField.position.z=focus.z;for(let i=0;i<rainCount;i++){const k=i*6;pos[k+1]-=22*dt;pos[k+4]-=22*dt;if(pos[k+1]<.5){pos[k+1]=18+(i*17%10);pos[k+4]=pos[k+1]-.55}}rainGeometry.attributes.position.needsUpdate=true}
function applyWeather(){M.road.roughness=state.rainEnabled?.32:.85;M.road.color.setHex(state.rainEnabled?0x667b86:0x555f5c)}
createRoad(THREE,box,M,(geometry,x,z)=>setRoadUV(geometry,x,z,THREE),scene);createStreetDetails(THREE,scene,M,box);createNeighbourhood(THREE,scene);createDistrictExpansion(THREE,scene,box,M);
const obstacles=[];
createCourtyard(THREE,scene);obstacles.push(...COURTYARD_OBSTACLES);
const apartment=createApartment(THREE);
const environmentLoader=window.WorldAssets?new window.WorldAssets(new GLTFLoader()):null;
const worldTasks=[];let environmentFailures=0,buildingIndex=0,envReady=!environmentLoader;
if(environmentLoader){const base='assets/pbr/asphalt-';const urls=window.SHAPEL_PBR||{color:base+'color.jpg',normal:base+'normal.png',roughness:base+'roughness.png',ao:base+'ao.jpg'};worldTasks.push(loadAsphalt(M.road,THREE,renderer,urls).catch(err=>{environmentFailures++;console.error('Asphalt failed; procedural fallback retained',err)}));}
function loadWorldModel(name,spec,fallback){if(!environmentLoader)return;worldTasks.push(environmentLoader.place(name,scene,spec,fallback).catch(err=>{environmentFailures++;console.error('Environment model failed:',name,err)}))}
function building(x,z,w,d,h,color){
 const fallback=new THREE.Group();scene.add(fallback);const m=mat(color);
 box(w,h,d,m,x,h/2,z,fallback);box(w+.4,.3,d+.4,M.white,x,h+.15,z,fallback);
 obstacles.push({x,z,hw:w/2+.55,hd:d/2+.55,height:h});
 for(let yy=2;yy<h-.5;yy+=2.1)for(let xx=-w/2+1.2;xx<w/2-.4;xx+=2){box(.9,1,.08,M.glass,x+xx,yy,z+d/2+.05,fallback);box(.9,1,.08,M.glass,x+xx,yy,z-d/2-.05,fallback)}
 for(let zz=-d/2+1.2;zz<d/2-.4;zz+=2)for(let yy=2;yy<h-.5;yy+=2.1){box(.08,1,.9,M.glass,x+w/2+.05,yy,z+zz,fallback);box(.08,1,.9,M.glass,x-w/2-.05,yy,z+zz,fallback)}
 const name=['building-a','building-b','building-d','building-g','building-h'][buildingIndex++%5];loadWorldModel(name,{x,z,width:w,height:h,depth:d},fallback)
}
building(-34,-42,11,8,11,0xbda990);building(34,-42,11,8,10,0xccb09b);building(-34,42,11,8,10,0xb5b7a1);building(34,42,11,8,12,0xb8a9a0);building(0,-44,12,6,8,0xb88068);
function tree(x,z){const fallback=new THREE.Group();scene.add(fallback);cylinder(.28,.4,3.5,M.brown,x,1.75,z,fallback);sphere(1.5,M.green,x,4.1,z,fallback);sphere(1.05,M.green,x-.8,3.7,z+.5,fallback);sphere(1.05,M.green,x+.8,3.9,z-.3,fallback);loadWorldModel('tree-oak',{x,z,width:3.5,height:5.4,depth:3.5},fallback)}
[[-14,-13],[-33,11],[13,13],[18,-12],[-10,25],[10,27],[-31,2],[30,-4]].forEach(v=>tree(...v));
// Small CC0 suburban props reinforce park/shop identities; cached loader shares
// original geometries/materials. They are decorative and not collision bodies.
for(const [x,z,w,h,d] of [[10,17,1.5,1.3,1], [14,17,1.5,1.3,1], [17,10,1.2,1.1,.85], [24,10,1.2,1.1,.85]])
 loadWorldModel('suburban-planter',{x,z,width:w,height:h,depth:d},null);
for(const [x,z,w,h] of [[-33,22,2.3,3.8], [15,19,2.3,3.8], [27,15,2,3.1], [-22,-12,2,3.1]])
 loadWorldModel(h>3.5?'suburban-tree-large':'suburban-tree-small',{x,z,width:w,height:h,depth:w},null);


const trafficCars=[],trafficSignalLamps=[],streetLampLights=[];let trafficSignalSeconds=0;
function lamp(x,z){const fallback=new THREE.Group();scene.add(fallback);cylinder(.1,.16,5,M.dark,x,2.5,z,fallback);box(1,.18,.5,M.dark,x+.35,4.9,z,fallback);sphere(.2,mat(0xffe9a1,{emissive:0xffd35d,emissiveIntensity:1}),x+.5,4.7,z,fallback);const glow=new THREE.PointLight(0xffd89a,0,13,2);glow.position.set(x+.5,4.55,z);scene.add(glow);streetLampLights.push(glow);loadWorldModel('kay-streetlight',{x,z,width:1.2,height:5,depth:.8},fallback)}[[-8,-8],[8,-8],[-8,8],[8,8],[-18,2],[18,2]].forEach(v=>lamp(...v));
// Four compact signal heads make the new junction rules readable in-world.
function trafficSignal(x,z,axis){const pole=new THREE.Group();scene.add(pole);cylinder(.075,.1,4.2,M.dark,x,2.1,z,pole);box(.42,1.18,.3,M.black,x,4.25,z,pole);const make=(color,y)=>sphere(.13,mat(color,{emissive:color,emissiveIntensity:.08}),x, y,z+.17,pole);const red=make(0xff3028,4.62),yellow=make(0xffc12e,4.27),green=make(0x35df70,3.92);trafficSignalLamps.push({axis,red,yellow,green});}
trafficSignal(-8.8,-8.8,'x');trafficSignal(8.8,8.8,'x');trafficSignal(8.8,-8.8,'z');trafficSignal(-8.8,8.8,'z');
function car(x,z,color,movable=false){const group=new THREE.Group();scene.add(group);group.position.set(x,0,z);const fallback=new THREE.Group();group.add(fallback);box(1.7,.8,3.4,mat(color),0,.75,0,fallback);box(1.5,.7,1.8,M.glass,0,1.45,-.2,fallback);for(const a of [-.82,.82])for(const b of [-1.05,1.05]){const w=cylinder(.34,.34,.2,M.black,a,.35,b,fallback);w.rotation.z=Math.PI/2}if(!movable)obstacles.push({x,z,hw:1.1,hd:2,height:2});return {group,fallback}}
const ride=car(-13,5,0xc96d58,true);car(16,-5,0x7a9fac);
let carWheels=[],carBody=null,suspensionState=createSuspensionState();
let carReady=false,characterReady=false;
function readyState(){if(!characterReady||!carReady||!envReady)return;$('start').disabled=false;$('start').innerHTML='НОВАЯ ИГРА <span>↗</span>';$('continue').disabled=false;$('modelStatus').textContent=environmentFailures?'Часть окружения не загрузилась: используется упрощённый вид':'Персонаж, автомобиль и окружение загружены'}
new GLTFLoader().load(window.SHAPEL_CAR_GLB || 'assets/kenney/sedan.glb',gltf=>{gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});gltf.scene.scale.setScalar(1.18);ride.group.add(gltf.scene);
  carWheels=[];
  gltf.scene.traverse(o=>{
    if(!o.isObject3D)return;
    const name=(o.name||'').toLowerCase();
    if(name==='body')carBody={object:o,baseY:o.position.y,baseRotX:o.rotation.x,baseRotZ:o.rotation.z};
    if(name.includes('wheel')){
      const front=name.includes('front'),left=name.includes('left');
      carWheels.push({object:o,name,baseX:o.rotation.x,baseY:o.rotation.y,baseZ:o.rotation.z,basePositionY:o.position.y,front,index:(front?0:2)+(left?0:1)});
    }
  });
  ride.fallback.visible=false;
  // Eight ambient cars use both axes of the four-way junction.
  const trafficSpecs=[
    {x:-27,z:-3.15,axis:'x',lane:-3.15,dir:1,speed:4.2}, {x:7,z:-3.15,axis:'x',lane:-3.15,dir:1,speed:4.7},
    {x:27,z:3.15,axis:'x',lane:3.15,dir:-1,speed:4.0}, {x:-7,z:3.15,axis:'x',lane:3.15,dir:-1,speed:4.5},
    {x:-3.15,z:-27,axis:'z',lane:-3.15,dir:1,speed:3.8}, {x:-3.15,z:7,axis:'z',lane:-3.15,dir:1,speed:4.1},
    {x:3.15,z:27,axis:'z',lane:3.15,dir:-1,speed:3.9}, {x:3.15,z:-7,axis:'z',lane:3.15,dir:-1,speed:4.3},
    {x:-36,z:-27.8,axis:'x',lane:-27.8,dir:1,speed:4.0,xMin:-42,xMax:42},
    {x:15,z:-32.2,axis:'x',lane:-32.2,dir:-1,speed:4.4,xMin:-42,xMax:42},
    {x:35,z:27.8,axis:'x',lane:27.8,dir:-1,speed:4.1,xMin:-42,xMax:42},
    {x:-12,z:32.2,axis:'x',lane:32.2,dir:1,speed:4.3,xMin:-42,xMax:42}
  ];
  trafficSpecs.forEach((spec,i)=>{const g=new THREE.Group();g.position.set(spec.x,.02,spec.z);g.rotation.y=spec.axis==='x'?(spec.dir>0?Math.PI/2:-Math.PI/2):(spec.dir>0?0:Math.PI);const trafficModel=gltf.scene.clone(true);trafficModel.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;if(o.material){o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m.color)m.color.multiplyScalar([.78,1.08,.88,.96,.92,.82,1.12,.9][i]);}}});g.add(trafficModel);scene.add(g);trafficCars.push({...spec,group:g,xMin:spec.xMin??-33,xMax:spec.xMax??33,zMin:-33,zMax:33});});
carReady=true;readyState()},undefined,err=>{$('modelStatus').textContent='Не удалось загрузить модель автомобиля. Откройте HTML из ZIP в браузере.';console.error('Car GLB load error:',err)});

function character(coat,isHero=false){const root=new THREE.Group();const body=new THREE.Group();root.add(body);box(1,1.25,.65,mat(coat),0,1.55,0,body);sphere(.47,M.skin,0,2.55,0,body);if(isHero){
const hair=mat(0xb5a087), hairShade=mat(0x8f806f);
sphere(.46,hair,0,2.89,-.03,body);
for(let i=0;i<16;i++){let a=i*Math.PI*2/16;let h=.12+((i*7)%5)*.025;sphere(.16+((i*3)%4)*.018,i%4===0?hairShade:hair,Math.cos(a)*.34,2.94+h,Math.sin(a)*.3,body)}
for(let i=0;i<7;i++)sphere(.16,hair,(i-3)*.11,2.91+Math.abs(i-3)*.025,.32,body);
box(1.08,.23,.72,M.dark,0,2.05,0,body);box(.42,.85,.05,mat(0x313d35),0,1.55,.36,body);
}else box(.95,.22,.8,M.dark,0,2.94,0,body);
box(.15,.13,.16,M.skin,0,2.53,.49,body);sphere(.06,M.black,-.17,2.64,.42,body);sphere(.06,M.black,.17,2.64,.42,body);function limb(x,y,w,h,depth,material){const pivot=new THREE.Group();pivot.position.set(x,y,0);body.add(pivot);box(w,h,depth,material,0,-h/2,0,pivot);return pivot}
let l=limb(-.28,.93,.28,.9,.3,M.dark),r=limb(.28,.93,.28,.9,.3,M.dark),la=limb(-.7,2,.25,1,.27,mat(coat)),ra=limb(.7,2,.25,1,.27,mat(coat));return {root,body,l,r,la,ra}}
const hero=character(0x39463b,true);scene.add(hero.root);hero.root.position.set(-4,0,15);
// The supplied GLB contains separate meshes, not a rig. We keep every mesh and
// pivot the existing limb parts as rigid groups; this is not skinned animation.
hero.body.visible=false;
let modelReady=false,modelParts=null,heroModel=null,heroMixer=null,heroAction=null,heroClips=null;
new GLTFLoader().load(window.SHAPEL_GLB || 'assets/shapel_character_optimized_normals.glb',gltf=>{
 const model=gltf.scene;model.updateMatrixWorld(true);
 // Real GLB skin and authored test clips. The original unrigged file remains
 // supported as a compatibility fallback, with its original rigid pivots.
 if(gltf.animations && gltf.animations.length){
   heroMixer=new THREE.AnimationMixer(model);heroClips={};
   for(const clip of gltf.animations)heroClips[clip.name]=heroMixer.clipAction(clip);
   const authoredClips=createHeroClips(THREE,model);
   if(authoredClips){for(const [name,clip] of Object.entries(authoredClips))heroClips[name]=heroMixer.clipAction(clip);heroClips.Jump.setLoop(THREE.LoopOnce,1);heroClips.Jump.clampWhenFinished=true;}
   heroAction=heroClips.Idle||heroClips.Walk;if(heroAction)heroAction.play();
 }else{
 const groups={l:new THREE.Group(),r:new THREE.Group(),la:new THREE.Group(),ra:new THREE.Group()};
 const root=model.getObjectByName('world')||model;
 groups.l.position.set(-.17,.88,0);groups.r.position.set(.17,.88,0);groups.la.position.set(-.43,1.75,0);groups.ra.position.set(.43,1.75,0);
 for(const group of Object.values(groups))root.add(group);
 root.updateMatrixWorld(true);
 const names=Object.keys(groups);
 for(const child of [...root.children]){
   const n=child.name;let part=null;
   if(/^(trouser|knee|shoe|sole)_L$/.test(n))part='l';
   else if(/^(trouser|knee|shoe|sole)_R$/.test(n))part='r';
   else if(/^(sleeve_(upper|lower)_L|cuff_L|hand_L)/.test(n))part='la';
   else if(/^(sleeve_(upper|lower)_R|cuff_R|hand_R)/.test(n))part='ra';
   if(part)groups[part].attach(child);
 }

 modelParts=groups;
 }
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 model.scale.setScalar(1.12);hero.root.add(model);heroModel=model;modelReady=true;
 characterReady=true;readyState();
},undefined,err=>{$('modelStatus').textContent='Не удалось загрузить модель. Откройте автономный HTML из ZIP в браузере с поддержкой WebGL.';console.error('GLB load error:',err)});

// Compact neighbourhood with named residents, activity points and props.
function npc(x,z,color){let a=character(color);a.root.position.set(x,0,z);scene.add(a.root);return a}
const npcs={friend:npc(COURTYARD.friend.x,COURTYARD.friend.z,0x536b88),manager:npc(-11,12,0xa97756),shop:npc(12,12,0x648b87),dj:npc(-13,-8,0xa66c81),host:npc(3,-18,0x657ca0),kid:npc(19,3,0xb18d4f),vera:npc(22,9,0x8b6b98)};// Thirty rigged human pedestrians. The low-poly cube placeholders are retained
// only as load-failure fallbacks; each visible pedestrian receives a skinned CC0 GLB.
const crowdWardrobes=[
 [0x526d85,0xc58b6a,0x293d54],[0x9a684f,0x8e5e45,0x252b34],[0x647c56,0xe0b28a,0x263e34],
 [0x9a7a9c,0xb87e62,0x302a3d],[0x557d91,0x9b694e,0x293846],[0xb08a4d,0xd3a27c,0x43352c],
 [0x8b5e5e,0x82563f,0x292a30],[0x657c83,0xe2b995,0x333c45],[0x8a855d,0xa87556,0x3c3828],
 [0x6d6690,0xc28b6b,0x302c40],[0x8b6f53,0x93654b,0x34302c],[0x557c70,0xd8a987,0x293b35],
 [0x6f8796,0xb9785e,0x40342e],[0x94735e,0xe0b58f,0x303a43],[0x6f7855,0x93664e,0x252b30],
 [0x9b7182,0xc98e72,0x3c3342],[0x4f7480,0x81553f,0x252b34],[0xb28b61,0xe2b991,0x4a3b32],
 [0x77718d,0x9b6b50,0x282e3a],[0x567b68,0xd4a17d,0x35312d],[0x9b6b4c,0x8b5a43,0x28343b],
 [0x687d9b,0xe3b995,0x34323c],[0x88714e,0xa87558,0x343a2f],[0x986a76,0xb77e61,0x312c35],
 [0x537a83,0x8f6048,0x2d333b],[0x9b875c,0xd8a982,0x3b342e],[0x74648d,0x9d6d54,0x282a34],
 [0x5d8062,0xc88d6d,0x303a32],[0x96705a,0xe0b18c,0x34343a],[0x5c718d,0x855840,0x292d37]
];
const crowdSpawns=[
 [-18,-4],[-14,6],[9,5],[16,-4],[-7,-17],[8,-16],[-29,8],[29,-7],[-3,26],[5,23],[-30,-14],[30,14],
 [-24,-18],[-22,-8],[-22,4],[-38,13],[-16,24],[-8,25],[0,26],[12,25],[21,22],[27,16],[28,4],[27,-10],
 [23,-20],[14,-24],[2,-25],[-10,-24],[-21,-22],[-28,-16]
];
const crowdAssets=['artem','manager','shop','dj','host','collector','masha'];
function addCrowdPedestrian(id,x,z,look,index){
 const [coat,skin,hair]=look, a=npc(x,z,coat);
 a.root.scale.setScalar(.91+(index%5)*.035);
 a.root.rotation.y=(index%8)*Math.PI/4;
 a.crowdIndex=index;
 return a;
}
crowdSpawns.forEach(([x,z],i)=>{
 const id='passerby_'+String(i+1).padStart(2,'0');
 npcs[id]=addCrowdPedestrian(id,x,z,crowdWardrobes[i],i);
});
for(const n of Object.values(npcs)){n.homeX=n.root.position.x;n.homeZ=n.root.position.z}initNpcBehavior(npcs);
// Individually loaded CC0 stock characters; these are temporary, not authored likenesses.
// Independent loads avoid unsafe cloning of skinned hierarchies.
const characterActors=[];
// A reversible, deliberately approximate study on the CC0 stock mesh. The photo
// shows dark hair and dark clothes; it does not provide a complete 3D likeness.
function applyMashaReferenceStudy(model){
 const palette={White:0x1d1e21,Orange:0x252529,Hair_Blond:0x171416,Hair_Brown:0x171416};
 model.traverse(o=>{
  if(!o.isMesh)return;
  const recolor=material=>{
   if(!material||!(material.name in palette))return material;
   const copy=material.clone();copy.color.setHex(palette[material.name]);copy.roughness=.84;return copy;
  };
  o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
 });
 const head=model.getObjectByName('Head');
 if(!head||!head.isBone)return;
 // Place the additional hair in the original model's bind-space, then preserve
 // its world transform as it becomes a child of the animated head bone.
 const hair=new THREE.Group();hair.name='MashaReferenceHairStudy';
 const mat=new THREE.MeshStandardMaterial({color:0x171416,roughness:.88});
 const geo=new THREE.SphereGeometry(1,12,10);
 for(const [x,y,z,sx,sy,sz,angle] of [
  [0,1.48,-.055,.115,.30,.07,0],[-.085,1.46,-.028,.043,.29,.055,-.07],[.085,1.46,-.028,.043,.29,.055,.07]
 ]){
  const lock=new THREE.Mesh(geo,mat);lock.position.set(x,y,z);lock.scale.set(sx,sy,sz);lock.rotation.z=angle;hair.add(lock);
 }
 model.add(hair);model.updateMatrixWorld(true);head.attach(hair);
 // A small mouth on the existing stylized face; anchored to the same head bone.
 // This is static geometry, not lip-sync or a replacement for facial modelling.
 const lipCurve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(-.039,1.566,.214),new THREE.Vector3(-.026,1.563,.219),
  new THREE.Vector3(-.012,1.562,.221),new THREE.Vector3(.002,1.563,.219),
  new THREE.Vector3(.015,1.566,.214)
 ]);
 const lips=new THREE.Mesh(new THREE.TubeGeometry(lipCurve,16,.0028,6,false),new THREE.MeshStandardMaterial({color:0x6e3632,roughness:.82}));
 lips.name='MashaMouthStudy';model.add(lips);model.updateMatrixWorld(true);head.attach(lips);model.updateMatrixWorld(true);
}
function loadVisualCharacter(name,npcActor,options={}){
 const parent=npcActor.root,hideFallback=npcActor.body;
 if(!environmentLoader)return;
 const task=new Promise((resolve,reject)=>{
  const url=(window.SHAPEL_CHARACTERS||{})[name]||'assets/characters/'+name+'.glb';
  new GLTFLoader().load(url,g=>{
   const model=g.scene;model.updateMatrixWorld(true);
   if(name==='masha'&&!options.crowd)applyMashaReferenceStudy(model);
   if(options.crowd){
    const wardrobe=options.wardrobe||{};
    model.traverse(o=>{
     if(!o.isMesh)return;
     const recolor=m=>{
      if(!m)return m;
      const copy=m.clone(),key=(copy.name||'').toLowerCase();
      if(key.includes('skin'))copy.color.setHex(wardrobe.skin||0xc58b6a);
      else if(key.includes('hair')||key.includes('brown2'))copy.color.setHex(wardrobe.hair||0x292a30);
      else if(!key.includes('eye')&&!key.includes('brow'))copy.color.setHex(wardrobe.coat||0x526d85);
      copy.needsUpdate=true;return copy;
     };
     o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
    });
   }
   const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   if(!Number.isFinite(size.y)||size.y<=0){reject(new Error('Invalid character bounds: '+name));return}
   const scale=(2.7/size.y)*(options.scale||1);model.scale.setScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
   model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});parent.add(model);if(hideFallback)hideFallback.visible=false;
   const mixer=new THREE.AnimationMixer(model),clips={};for(const c of g.animations)clips[c.name]=mixer.clipAction(c);
   const action=clips.Idle||clips.Idle_Neutral;if(action)action.play();characterActors.push({name,npcActor,mixer,clips,action,model,crowd:!!options.crowd,speedScale:options.speedScale||1});
   if(options.crowd&&hideFallback)hideFallback.visible=false;
   resolve();
  },undefined,reject);
 }).catch(err=>{environmentFailures++;console.error('Character failed:',name,err)});
 worldTasks.push(task);return task;
}
loadVisualCharacter('artem',npcs.friend);
for(const [asset,id] of [['manager','manager'],['shop','shop'],['dj','dj'],['host','host'],['collector','kid']])loadVisualCharacter(asset,npcs[id]);
// Reuse the existing acquaintance's gameplay root and save field; no duplicate NPC.
const mashaRoot=npcs.vera.root;const mashaVisual=loadVisualCharacter('masha',npcs.vera);
// The high-detail user splat remains the normal presentation model. During a
// vehicle-avoidance event, the compatible skinned Masha proxy is shown briefly
// and plays its authored Roll clip; the Mixamo Combat-Dodge file is retained as
// an incoming source asset because its skeleton has not been safely retargeted.
function loadUserSplat(key,npcActor,stockTask){
 if(!window.ShapelSplats?.VSplatLoader)return;
 const url=(window.SHAPEL_SPLATS||{})[key]||'assets/splats/'+key+'.vsplat';
 const task=Promise.all([stockTask,new window.ShapelSplats.VSplatLoader().loadAsync(url)]).then(([,model])=>{
  const actor=characterActors.find(a=>a.npcActor===npcActor);
  model.name='UserSplat_'+key;
   // The full-resolution Masha capture is taller than the previous 48k capture.
   // 1.31 preserves approximately the same in-world height as the old 1.45 scale.
   model.scale.setScalar(key==='masha'?1.31:1.45);npcActor.root.add(model);
  if(actor){actor.model.visible=false;actor.splat=model;actor.replacedBySplat=true}else npcActor.body.visible=false;
 }).catch(err=>{console.warn('User splat unavailable; stock character retained:',key,err)});
 worldTasks.push(task);
}
loadUserSplat('masha',npcs.vera,mashaVisual);
crowdSpawns.forEach(([x,z],i)=>{
 const id='passerby_'+String(i+1).padStart(2,'0');
 const wardrobe=crowdWardrobes[i];
 const crowdVisual=loadVisualCharacter(crowdAssets[i%crowdAssets.length],npcs[id],{
  crowd:true,wardrobe:{coat:wardrobe[0],skin:wardrobe[1],hair:wardrobe[2]},
  scale:.91+(i%5)*.035,speedScale:.94+(i%7)*.02
 });
 if(i===0)loadUserSplat('young-man',npcs[id],crowdVisual);
});


function sign(label,x,z,color=0x253b38){let canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;let ctx=canvas.getContext('2d');ctx.fillStyle='#273e37';ctx.fillRect(0,0,512,128);ctx.fillStyle='#e5f2be';ctx.font='bold 48px sans-serif';ctx.textAlign='center';ctx.fillText(label,256,82);let tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;let m=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});let board=new THREE.Mesh(new THREE.PlaneGeometry(4,1),m);board.position.set(x,3,z);scene.add(board);box(.12,2.5,.12,M.dark,x-1.8,1.25,z);box(.12,2.5,.12,M.dark,x+1.8,1.25,z)}
sign('МАГАЗИН',12,15);sign('ДОМ КУЛЬТУРЫ',3,-21);sign('ОСТАНОВКА',-13,-11);sign('ПАРК',19,6);
// Repeated street details, intentionally kept low-poly for mobile.
for(const [x,z] of [[-9,10],[10,10],[-11,-10],[7,-16]]){const fallback=new THREE.Group();scene.add(fallback);box(.8,1.15,.8,M.dark,x,.58,z,fallback);box(.95,.15,.95,M.black,x,1.2,z,fallback);loadWorldModel('kay-trash_a',{x,z,width:.8,height:1.2,depth:.8},fallback)}
for(let z=-25;z<=25;z+=5){box(.14,.9,.14,M.white,-7,.5,z);box(.14,.9,.14,M.white,7,.5,z)}
for(let x=-27;x<=27;x+=5){box(.14,.9,.14,M.white,x,.5,-7);box(.14,.9,.14,M.white,x,.5,7)}
// A small playground and a park make the locations visually distinct.
for(let x of [17,23]){cylinder(.1,.1,3,M.red,x,1.5,13);};box(6,.15,.15,M.yellow,20,3,13);for(let x of [18.2,21.8]){box(.08,2,.08,M.dark,x,1.8,13);box(1,.12,.6,M.brown,x,.85,13)}
for(let x of [-18,-15,-12]){const fallback=new THREE.Group();scene.add(fallback);box(2,.18,.7,M.brown,x,.8,-14,fallback);box(.15,.7,.15,M.dark,x-.7,.4,-14,fallback);box(.15,.7,.15,M.dark,x+.7,.4,-14,fallback);loadWorldModel('kay-bench',{x,z:-14,width:2,height:1.35,depth:.8},fallback)}
for(const [x,z] of [[-15,18],[11,18],[23,16],[17,20]])loadWorldModel('kay-bush',{x,z,width:1.4,height:.9,depth:1.2},null);
window.SHAPEL_ENV_READY=Promise.all(worldTasks).then(()=>{envReady=true;readyState();return {placements:worldTasks.length,failures:environmentFailures}});
const places={friend:npcs.friend.root.position,manager:npcs.manager.root.position,shop:npcs.shop.root.position,dj:npcs.dj.root.position,host:npcs.host.root.position,kid:npcs.kid.root.position,vera:npcs.vera.root.position,date:new THREE.Vector3(22,0,-9),park:new THREE.Vector3(15,0,-13),secret:new THREE.Vector3(-29,0,4),poster:new THREE.Vector3(-5,0,-20)};
const marker=new THREE.Mesh(new THREE.TorusGeometry(1.3,.08,8,32),new THREE.MeshBasicMaterial({color:0xe3ff69}));marker.rotation.x=Math.PI/2;marker.position.y=.2;scene.add(marker);
const deliveryMarker=new THREE.Mesh(new THREE.TorusGeometry(1.85,.08,8,32),new THREE.MeshBasicMaterial({color:0xff9e6d}));deliveryMarker.rotation.x=Math.PI/2;deliveryMarker.position.y=.23;deliveryMarker.visible=false;scene.add(deliveryMarker);
let state,paused=false,dialogOpen=false,elapsed=0,toastTimer=0,dashCooldown=0,dashTime=0,speed=0,jumpVelocity=0,cameraYaw=0,inCar=false,carSpeed=0,deliveryTime=null,deliverySavedSecond=null,quality='high';
const heroLocomotion=createLocomotion();
function resetHeroLocomotion(){
 Object.assign(heroLocomotion,createLocomotion());speed=0;dashTime=0;jumpVelocity=0;
 for(const limb of [hero.l,hero.r,hero.la,hero.ra])limb.rotation.x=0;
 hero.body.position.y=0;hero.body.rotation.z=0;
 if(modelParts){for(const limb of Object.values(modelParts))limb.rotation.x=0;heroModel.position.y=0;heroModel.rotation.z=0;}
}
let vehicleState=createVehicleState();const input={x:0,z:0,keys:{},brakeTouch:false,handbrakeTouch:false}, clock=new THREE.Clock();const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const SAVE='shapel-legend-save-v1';let canSave=true;function save(){try{state.mapVersion=CITY_MAP_VERSION;if(atHome()){state.homeX=hero.root.position.x;state.homeZ=hero.root.position.z}else{state.x=hero.root.position.x;state.z=hero.root.position.z}state.carX=ride.group.position.x;state.carZ=ride.group.position.z;state.carYaw=ride.group.rotation.y;state.driving=inCar;state.deliveryRemaining=state.delivery===1?deliveryTime:null;state.mashaX=npcs.vera.root.position.x;state.mashaZ=npcs.vera.root.position.z;localStorage.setItem(SAVE,JSON.stringify(state));canSave=true}catch(e){if(canSave)toast('Сохранение недоступно в этом браузере');canSave=false}}
function load(){try{return decodeSave(localStorage.getItem(SAVE),cl)}catch(e){return null}}
const SAVE_BACKUP=SAVE+'-import-backup';
function snapshotForExport(){return {...state,mapVersion:CITY_MAP_VERSION,x:atHome()?state.x:hero.root.position.x,z:atHome()?state.z:hero.root.position.z,homeX:atHome()?hero.root.position.x:state.homeX,homeZ:atHome()?hero.root.position.z:state.homeZ,carX:ride.group.position.x,carZ:ride.group.position.z,carYaw:ride.group.rotation.y,driving:inCar,deliveryRemaining:state.delivery===1?deliveryTime:null,mashaX:npcs.vera.root.position.x,mashaZ:npcs.vera.root.position.z};}
function saveNotice(title,text){dialog('СОХРАНЕНИЕ',title,text)}
function exportProgress(){
 try{
  const data=state?snapshotForExport():load();
  if(!data){saveNotice('Нет сохранения','Сначала начни игру и сохрани прогресс.');return}
  const blob=new Blob([serializePortableSave(data,cl)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='shapel-progress.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  saveNotice('Файл подготовлен','Браузер скачивает shapel-progress.json. Храни этот файл отдельно: он нужен для переноса прогресса.');
 }catch(e){saveNotice('Не удалось создать файл','Прогресс не изменён. '+e.message)}
}
function importConfirmation(data,isBackup=false){
 const origin=isBackup?'резервную копию':'выбранный файл';
 dialog('ПЕРЕНОС СОХРАНЕНИЯ','Проверка перед заменой','Источник: '+origin+'. Этап: '+data.stage+' из 7; деньги: '+data.money+' ₽; предметов: '+data.inventory.length+'. Текущее сохранение будет заменено, а его предыдущая версия останется в резервной копии этого браузера. Старые поля и координаты могут быть приведены к поддерживаемому формату.',[
  ['Заменить сохранение',()=>{
   try{const hadSave=replaceStoredSave(localStorage,SAVE,SAVE_BACKUP,data);canSave=true;$('continue').classList.remove('hidden');saveNotice('Сохранение перенесено','Выбери «Продолжить» в главном меню. '+(hadSave?'Для отмены замены открой предыдущую копию в этом же браузере.':'Ранее сохранения в этом браузере не было.'))}
   catch(e){saveNotice('Замена не выполнена','Браузер не сохранил данные. Прежнее сохранение не заменено; проверь доступ к хранилищу и свободное место.')}
  }],['Отмена',()=>{}]
 ]);
}
function portableMenu(){
 if(state){dialog('ПРОГРЕСС','Резервная копия','Скачай текущий прогресс в файл. Для импорта или восстановления сначала вернись в главное меню, перезагрузив страницу после сохранения.',[['Скачать прогресс',exportProgress],['Назад',()=>{}]]);return}
 dialog('ПРОГРЕСС','Резервная копия','Можно скачать прогресс, загрузить файл или вернуть предыдущую копию после импорта. Импорт меняет сохранение только после подтверждения.',[
  ['Скачать прогресс',exportProgress],['Загрузить файл',()=>{$('saveFile').value='';$('saveFile').click()}],
  ['Восстановить предыдущую копию',()=>{try{const raw=localStorage.getItem(SAVE_BACKUP);if(!raw){saveNotice('Копии пока нет','Она создаётся перед заменой существующего сохранения при импорте.');return}importConfirmation(parsePortableSave(raw,cl),true)}catch(e){saveNotice('Копия недоступна',e.message)}}],['Назад',()=>{}]
 ]);
}
$('backupBtn').onclick=portableMenu;
$('saveFile').onchange=async()=>{
 const file=$('saveFile').files?.[0];if(!file)return;
 try{if(file.size>MAX_SAVE_BYTES)throw new Error('Файл слишком большой');const raw=await file.text();const data= parsePortableSave(raw,cl);if(state)throw new Error('Импорт доступен только в главном меню');importConfirmation(data)}
 catch(e){saveNotice('Файл не принят',e.message+' Прогресс не изменён.')}
 finally{$('saveFile').value=''}
};
function syncMissionMarker(){const t=atHome()||state.newOpening&&state.openingComplete?null:targetIds[state.stage];marker.visible=!!t;if(t){marker.position.x=places[t].x;marker.position.z=places[t].z}}
function syncDeliveryIndicator(){
 const active=state.delivery===1;deliveryMarker.visible=active;
 if(active){deliveryMarker.position.x=places.dj.x;deliveryMarker.position.z=places.dj.z;}
 $('deliveryIndicator').classList.toggle('hidden',!active);
 if(active)$('deliveryIndicator').textContent=deliveryTime===null?'ДОСТАВКА · СЯДЬ В МАШИНУ · ОРАНЖЕВАЯ МЕТКА':'ДОСТАВКА · ОСТАНОВКА · '+Math.ceil(deliveryTime)+' С';
}
function sync(){syncMissionMarker();syncDeliveryIndicator();if(atHome()){ $('cells').textContent=state.rep;$('points').textContent=state.money;$('mission').textContent=state.introSeen?'Выйди во двор':'Возьми телефон у кровати';$('missionHint').textContent=state.introSeen?'Дверь у дальней стены':'Подойди и нажми «Действие»';return}if(state.newOpening&&state.openingComplete){$('cells').textContent=state.rep;$('points').textContent=state.money;$('mission').textContent='Начало завершено';$('missionHint').textContent='Продолжение сюжета ещё разрабатывается';return}$('cells').textContent=state.rep;$('points').textContent=state.money;$('mission').textContent=goals[state.stage];$('missionHint').textContent=hints[state.stage]}
function toast(s){$('toast').textContent=s;$('toast').classList.remove('hidden');toastTimer=3}
let lookPointer=null,lastLookX=0,padPointer=null;
function resetControls(){input.keys={};input.x=input.z=0;input.brakeTouch=false;input.handbrakeTouch=false;lookPointer=null;padPointer=null;$('stick').style.transform='translate(0,0)'}
function closeDialog(){dialogOpen=false;paused=false;$('modal').classList.add('hidden');$('choices').replaceChildren();$('modalBtn').classList.remove('hidden');clock.getDelta()}
function dialog(label,title,text,choices){dialogOpen=true;paused=true;resetControls();$('modalIcon').textContent='✦';$('modalLabel').textContent=label;$('modalTitle').textContent=title;$('modalText').textContent=text;$('modal').classList.remove('hidden');$('choices').replaceChildren();$('modalBtn').classList.toggle('hidden',!!choices);$('modalBtn').onclick=closeDialog;if(choices)for(let c of choices){let b=document.createElement('button');b.textContent=c[0];b.onclick=()=>{if(audio)audio.play();closeDialog();c[1]()};$('choices').appendChild(b)}}
function introShow(kicker,title,body,choices,nextLabel,nextAction){const root=$('introOverlay');root.classList.remove('hidden','phone-view');$('introKicker').textContent=kicker;$('introTitle').textContent=title;$('introBody').innerHTML=body;$('introChoices').replaceChildren();$('introNext').textContent=nextLabel||'ДАЛЕЕ  ↗';$('introNext').disabled=!!choices;$('introNext').onclick=()=>{if(nextAction)nextAction()};if(choices)for(const item of choices){const b=document.createElement('button');b.textContent=item[0];b.onclick=()=>{if(audio)audio.play();item[1]();};$('introChoices').appendChild(b)}}
function finishIntro(){input.keys={};input.x=input.z=0;state.introSeen=true;save();$('introOverlay').classList.add('hidden');paused=false;sync();toast('Сообщение Дербана сохранено в телефоне');clock.getDelta()}
function startIntro(){paused=true;input.keys={};input.x=input.z=0;introShow('NIGHTSHIFT ORIGINAL · 08:15','Утро больших планов','Район только просыпается. Шапель собирается выйти, когда телефон коротко вибрирует. На экране — новое сообщение от Дербана.',null,'ОТКРЫТЬ СООБЩЕНИЕ',()=>state.phoneReply?introAfterReply(phoneResponse(state.phoneReply)):introMessage())}
function introMessage(){introShow('ТЕЛЕФОН · СООБЩЕНИЯ','Дербан',`<span class="sms"><small>ДЕРБАН · 08:15</small>Проснулся? Есть дело. Встретимся во дворе у подъезда. Давно не виделись — есть о чём поговорить.</span><span class="sms"><small>ДЕРБАН · 08:15</small>Давай встретимся у подъезда. И ещё: вечером хочу поговорить про клуб «Оскар». Кажется, там для нас может найтись кое-что интересное.</span><span class="sms me"><small>ТВОЙ ОТВЕТ</small>Что написать Дербану?</span>`,[['«Уже выхожу. Разберёмся вместе»',()=>{state.phoneReply='ready';state.friendship=Math.min(1,(state.friendship||0)+1);introAfterReply('Дербан: Отлично. Знал, что на тебя можно рассчитывать. Не тяни — я во дворе.')}],['«Что задумал на вечер?»',()=>{state.phoneReply='details';introAfterReply('Дербан: Расскажу при встрече. Спускайся во двор.')}],['«Опять у тебя секретный план?»',()=>{state.phoneReply='tease';state.friendship=Math.max(-1,(state.friendship||0)-1);introAfterReply('Дербан: Это не секретный план. Это план с ограниченным доступом к деталям. Жду во дворе.')}]],null,null)}
function phoneResponse(reply){return reply==='ready'?'Дербан: Отлично. Знал, что на тебя можно рассчитывать. Не тяни — я во дворе.':reply==='details'?'Дербан: Расскажу при встрече. Спускайся во двор.':'Дербан: Это не секретный план. Это план с ограниченным доступом к деталям. Жду во дворе.'}
function introAfterReply(reply){save();introShow('ТЕЛЕФОН · СООБЩЕНИЯ','Сообщение отправлено',`<span class="sms me"><small>ШАПЕЛЬ · СЕЙЧАС</small>${state.phoneReply==='ready'?'Уже выхожу. Разберёмся вместе.':state.phoneReply==='details'?'Что задумал на вечер?':'Опять у тебя секретный план?'}</span><span class="sms"><small>ДЕРБАН · СЕЙЧАС</small>${reply}</span><p>Переписка сохранится в телефоне. Теперь можно выйти во двор и встретиться с другом.</p>`,null,'УБРАТЬ ТЕЛЕФОН',()=>finishIntro())}
function openPhone(){if(!state||paused)return;if(atHome()&&!state.introSeen){toast('Телефон на тумбочке у кровати');return}paused=true;const reply=state.phoneReply;if(!reply){introShow('ТЕЛЕФОН · СООБЩЕНИЯ','Дербан','В этом сохранении переписки пока нет.',null,'ЗАКРЫТЬ ТЕЛЕФОН',()=>{$('introOverlay').classList.add('hidden');input.keys={};input.x=input.z=0;paused=false;clock.getDelta()});$('introOverlay').classList.add('phone-view');return}const sent=reply==='ready'?'Уже выхожу. Разберёмся вместе.':reply==='details'?'Что задумал на вечер?':reply==='tease'?'Опять у тебя секретный план?':'Пока не ответил';introShow('ТЕЛЕФОН · СОХРАНЁННЫЙ ЧАТ','Дербан',`<span class="sms"><small>ДЕРБАН · 08:15</small>Встретимся во дворе у подъезда. И вечером поговорим про клуб «Оскар».</span><span class="sms me"><small>ШАПЕЛЬ · ТВОЙ ОТВЕТ</small>${sent}</span><p>Твой ответ: ${reply||'ещё не выбран'}.</p>`,null,'ЗАКРЫТЬ ТЕЛЕФОН',()=>{$('introOverlay').classList.add('hidden');input.keys={};input.x=input.z=0;paused=false;clock.getDelta()});$('introOverlay').classList.add('phone-view')}
function begin(data){if(!modelReady||!carReady||!envReady)return;state=data;resetHeroLocomotion();applyWeather();const resident=npcs.vera;resident.homeX=22;resident.homeZ=state.date===2?-9:9;resident.root.position.set(Number.isFinite(data.mashaX)?cl(data.mashaX,20,24):22,0,Number.isFinite(data.mashaZ)?cl(data.mashaZ,-9,10):(state.date===2?-9:9));resident.behavior.index=1;resident.behavior.wait=0;resident.behavior.evadeTimer=0;resident.behavior.evadeCooldown=0;resident.behavior.state='walking';jumpVelocity=0;carSpeed=0;vehicleState=createVehicleState({yaw:Number.isFinite(data.carYaw)?data.carYaw:0});suspensionState=createSuspensionState();deliveryTime=state.delivery===1?restoreDeliveryTimer(data.deliveryRemaining,data.driving===true):null;deliverySavedSecond=deliveryTime===null?null:Math.ceil(deliveryTime);hero.root.rotation.y=Math.PI;ride.group.position.set(Number.isFinite(data.carX)?cl(data.carX,-CITY_BOUNDS.vehicleX,CITY_BOUNDS.vehicleX):-13,0,Number.isFinite(data.carZ)?cl(data.carZ,-CITY_BOUNDS.vehicleZ,CITY_BOUNDS.vehicleZ):5);ride.group.rotation.y=Number.isFinite(data.carYaw)?data.carYaw:0;const safeCar=findNearestSafeVehiclePosition(ride.group.position.x,ride.group.position.z,ride.group.rotation.y,obstacles,vehicleBoundsForSave(data.mapVersion));if(safeCar&&safeCar.moved){ride.group.position.x=safeCar.x;ride.group.position.z=safeCar.z;toast('Позиция автомобиля скорректирована: старое сохранение пересекало препятствие')}else if(!safeCar)toast('Нет безопасного места рядом с сохранённым автомобилем');inCar=data.driving===true;setCarControls(inCar);hero.root.visible=!inCar;hero.root.position.set(inCar?ride.group.position.x:data.x,0,inCar?ride.group.position.z:data.z);if(!inCar&&!atHome()){const safe=findSafePedestrianPosition(hero.root.position.x,hero.root.position.z,obstacles,ride.group.position,{x:CITY_BOUNDS.pedestrianX,z:CITY_BOUNDS.pedestrianZ});if(safe&&safe.moved){hero.root.position.set(safe.x,0,safe.z);toast('Позиция героя скорректирована: сохранение пересекало препятствие')}else if(!safe)toast('Не удалось найти безопасное место рядом с героем')}paused=false;$('menu').classList.add('hidden');$('ui').classList.remove('hidden');if(atHome())enterHome();else{scene.add(hero.root);$('minimap').classList.remove('hidden');$('ui').classList.remove('at-home')}sync();if(!atHome()){if(state.stage===0&&!state.introSeen)startIntro();else if(state.stage===0&&!state.newOpening)dialog('ПРОЛОГ','Утро больших планов',prologue.opening)}clock.getDelta()}
function atHome(){return state?.place==='home'}
function enterHome(){apartment.scene.add(hero.root);hero.root.visible=true;const x=state.homeX,z=state.homeZ;hero.root.position.set(isApartmentBlocked(x,z)?APARTMENT.spawn.x:x,0,isApartmentBlocked(x,z)?APARTMENT.spawn.z:z);hero.root.rotation.y=APARTMENT.spawn.yaw;$('minimap').classList.add('hidden');$('ui').classList.add('at-home');homeCamera(1,true)}
function homeCamera(dt,snap=false){const p=hero.root.position,aspect=innerWidth/innerHeight,tall=aspect<1;const x=p.x*(tall?.85:.25),back=tall?Math.min(1.45,.8/aspect):1;const want=new THREE.Vector3(x,1+8.6*back,p.z*.2+10.8*back);if(snap)camera.position.copy(want);else camera.position.lerp(want,1-Math.exp(-dt*5));camera.lookAt(x,1,p.z*.25-.9)}
function finishMeeting(choice,amount){state.introChoice=choice;state.friendship=phoneFriendship(amount);state.openingComplete=true;sync();save();dialog('ВСТРЕЧА','Начало истории','Друзья договорились встретиться позже. Это конец нового вступления; продолжение ещё создаётся. Можно исследовать район.')}
function homeAction(){const point=nearbyApartmentPoint(hero.root.position);if(!point){toast('Подойди к телефону или двери');return}if(point.id==='phone'){if(state.introSeen){openPhone();return}paused=true;resetControls();if(state.phoneReply)introAfterReply(phoneResponse(state.phoneReply));else introMessage();return}if(!state.introSeen){toast('Сначала прочитай сообщение Дербана');return}state.place='street';scene.add(hero.root);hero.root.position.set(COURTYARD.doorStep.x,0,COURTYARD.doorStep.z);hero.root.rotation.y=Math.PI/2;cameraYaw=.55;speed=0;resetControls();$('minimap').classList.remove('hidden');$('ui').classList.remove('at-home');camera.position.set(COURTYARD.doorStep.x+Math.sin(cameraYaw)*9.5,6.8,COURTYARD.doorStep.z+Math.cos(cameraYaw)*9.5);sync();save();toast('Дербан ждёт во дворе')}
function updateHome(dt){const m=resolveMovementInput(input.x,input.z,input.keys),p=hero.root.position,px=p.x,pz=p.z;speed+=((4.2*m.amount)-speed)*(1-Math.exp(-dt*9));if(m.amount){let nx=p.x+m.x*speed*dt,nz=p.z+m.z*speed*dt;if(!isApartmentBlocked(nx,p.z))p.x=nx;if(!isApartmentBlocked(p.x,nz))p.z=nz;const target=Math.atan2(m.x,m.z),delta=Math.atan2(Math.sin(target-hero.root.rotation.y),Math.cos(target-hero.root.rotation.y));hero.root.rotation.y+=delta*(1-Math.exp(-dt*12))}stepLocomotion(heroLocomotion,dt,Math.hypot(p.x-px,p.z-pz),false,false);apartment.update(elapsed,!state.introSeen);const point=nearbyApartmentPoint(p);$('prompt').classList.toggle('hidden',!point);if(point)$('prompt').textContent=point.label;if(toastTimer>0&&(toastTimer-=dt)<=0)$('toast').classList.add('hidden')}
function advance(n,rep=0,money=0){if(audio)audio.play();state.stage=n;state.rep+=rep;state.money+=money;sync();save()}
function isBlocked(x,z){return isPedestrianBlocked(x,z,obstacles,inCar?null:ride.group.position)}
function nearInteraction(p){return activeInteractionPoints(state,places).some(v=>dist(p,v)<3)}
function canEnterCar(p){return dist(p,ride.group.position)<3.7&&!nearInteraction(p)}
// Update 07 shop: inventory only; the existing delivery remains available.
function districtShop(){
 const item=(name,price)=>{if(state.owned.includes(name)){toast('Эта вещь уже у тебя');return}if(state.money<price){toast('Не хватает денег: нужно '+price+' ₽');return}state.money-=price;state.owned.push(name);state.inventory.push(name);save();sync();toast(name+' добавлены в рюкзак')};
 dialog('МАГАЗИН РАЙОНА','Небольшие покупки','Баланс: '+state.money+' ₽. Покупки попадают в рюкзак; одежда пока не меняет внешний вид героя.',[
  ['Куртка района — 45 ₽'+(state.owned.includes('Куртка района')?' · куплена':''),()=>item('Куртка района',45)],
  ['Кроссовки — 30 ₽'+(state.owned.includes('Кроссовки')?' · куплены':''),()=>item('Кроссовки',30)],
  ['Кофе — 8 ₽',()=>{if(state.money<8){toast('Не хватает денег: нужно 8 ₽');return}state.money-=8;state.coffeeCount++;state.inventory.push('Кофе');save();sync();toast('Кофе добавлен в рюкзак')}],
  ['Назад',()=>{}]]);
}
function deliveryOffer(){if(state.delivery===1)dialog('ДОСТАВКА','Маршрут открыт',deliveryTime===null?'Садись в автомобиль и отвези коробку на остановку. Время начнётся при посадке.':'Доставка идёт: осталось '+Math.ceil(deliveryTime)+' секунд. Таймер продолжает идти и пешком, пока игра не на паузе.');else if(state.delivery===2)dialog('ДОСТАВКА','Заказ завершён','Этот заказ уже выполнен.');else dialog('ПОБОЧНОЕ ДЕЛО','Срочная доставка','Продавец: «Отвези коробку на остановку за 45 секунд. Отсчёт начнётся после посадки и продолжится, если выйти из машины. Пауза останавливает время. Осторожно: внутри что-то очень хрупкое. Моя надежда на пунктуальность».',[['Взять заказ',()=>{state.delivery=1;deliveryTime=null;deliverySavedSecond=null;save();syncDeliveryIndicator();toast('Заказ принят: садись в автомобиль')}],['Позже',()=>{}]])}
function phoneFriendship(base){return cl(base+(state.phoneReply==='ready'?1:state.phoneReply==='tease'?-1:0),-1,1)}
function talk(){if(!state||paused)return;if(audio)audio.play();if(atHome()){homeAction();return}let p=hero.root.position;
if(inCar){exitCar();return}
if(canEnterCar(p)){enterCar();return}
if(state.newOpening&&state.stage===0&&dist(p,places.friend)<3){if(state.openingComplete){dialog('ДЕРБАН','До встречи','Дербан: «Увидимся! План составим без спешки».');return}dialog('ВСТРЕЧА ВО ДВОРЕ','Два эксперта','Дербан: «Наконец-то! Я уже составил план».\nШапель: «Для чего?»\nДербан: «Это пункт номер два».\n\nДрузья обсуждают вечер и клуб «Оскар». Как ответить?', [['Поддержать друга',()=>finishMeeting('support',1)],['Пошутить над планом',()=>finishMeeting('brag',-1)],['Спросить подробности',()=>finishMeeting('listen',0)],['Предложить обсудить вместе',()=>finishMeeting('delegate',1)]]);return}
if(state.stage===0&&dist(p,places.friend)<3){const phoneLine=state.phoneReply==='ready'?'\nДербан: «Вижу, ты уже в деле. Вот это скорость».':state.phoneReply==='details'?'\nДербан: «Хорошо, что спросил про колонку. Давай восстановим события по порядку».':state.phoneReply==='tease'?'\nДербан: «Секретность — основа любой великой операции. Ладно, сейчас всё объясню».':'';dialog(chapters[0],'План двух экспертов',prologue.friend+phoneLine,[
['Помочь вместе',()=>{state.introChoice='support';state.friendship=phoneFriendship(1);advance(1);dialog('ОПЕРАЦИЯ НАЧАЛАСЬ','Командный план',prologue.support)}],
['Произвести впечатление',()=>{state.introChoice='brag';state.friendship=phoneFriendship(-1);advance(1);dialog('ОПЕРАЦИЯ НАЧАЛАСЬ','Личный бренд',prologue.brag)}],
['Сначала выяснить детали',()=>{state.introChoice='listen';state.friendship=phoneFriendship(0);advance(1);dialog('ОПЕРАЦИЯ НАЧАЛАСЬ','Без лишнего шума',prologue.listen)}],
['Разделить обязанности',()=>{state.introChoice='delegate';state.friendship=phoneFriendship(1);advance(1);dialog('ОПЕРАЦИЯ НАЧАЛАСЬ','План на двоих',prologue.delegate)}]])}
else if(state.stage===1&&dist(p,places.shop)<3){advance(2,1);dialog(chapters[1],'Свидетель с чеком',prologue.shop+(state.introChoice==='listen'?prologue.shopListen:state.introChoice==='delegate'?prologue.shopDelegate:''))}
else if(state.stage===2&&dist(p,places.dj)<3){advance(3,1);dialog(chapters[2],'Диджей без звука',prologue.dj)}
else if(state.stage===3&&dist(p,places.park)<3){state.inventory.push('Колонка');advance(4,2);dialog(chapters[3],'Важная находка',prologue.found)}
else if(state.stage===4&&dist(p,places.dj)<3){dialog(chapters[4],'Проверка звука',prologue.check,[
['Сначала питание',()=>{state.rep+=2;state.money+=10;advance(5);dialog('ПРОВЕРКА','Идеальный запуск',prologue.success) }],
['Сразу музыку',()=>{state.money+=5;advance(5);dialog('ПРОВЕРКА','Эффектно, но громко',prologue.wrong) }]])}
else if(state.stage===5&&dist(p,places.manager)<3){dialog(chapters[5],'Чья это заслуга?',prologue.choice,[
['Поделиться заслугой с диджеем',()=>{state.choice='team';advance(6,3);dialog('РЕШЕНИЕ','Командная работа',prologue.team) }],
['Заявить, что всё сделал сам',()=>{state.choice='solo';advance(6,-1,20);dialog('РЕШЕНИЕ','Персональный бренд',prologue.solo) }]])}
else if(state.stage===6&&dist(p,places.host)<3){state.ending=state.rep>=5&&state.choice==='team'?'legend':'scandal';let title=state.ending==='legend'?'Легенда района':'Легенда с оговорками';let text=state.choice==='team'?prologue.teamEnding:prologue.soloEnding;advance(7,0,30);dialog('КОНЕЦ ПРОЛОГА',title,text+(state.introChoice==='listen'?prologue.friendListen:state.introChoice==='delegate'?prologue.friendDelegate:state.friendship>0?prologue.friendGood:state.friendship<0?prologue.friendBrag:prologue.friendLegacy)+prologue.endNote)}
else if(state.stage>=7&&dist(p,places.manager)<3){const done=state.workCount;dialog('ПОДРАБОТКА','Дела района','Пока это упрощённая смена: награда начисляется сразу, отдельного поручения нет. Всего смен: '+done+' из 3. Заработано: '+state.workTotal+' ₽.',[[done>=3?'Лимит смен исчерпан':'Выполнить смену — 25 ₽',()=>{if(state.workCount>=3){toast('Лимит смен исчерпан');return}state.workCount++;state.workTotal+=25;state.money+=25;state.rep++;save();sync();dialog('СМЕНА ЗАВЕРШЕНА','Расчёт','Получено 25 ₽ и +1 репутация. Это упрощённое начисление, без отдельной мини-игры.')}],['Позже',()=>{}]])}
else if(state.stage>=7&&dist(p,places.shop)<3){dialog('ПРОДАВЕЦ','Чем помочь?', 'Выбери магазин или существующее поручение по доставке.',[['Магазин',districtShop],['Доставка',deliveryOffer],['Пока ничего',()=>{}]])}
else if(dist(p,places.shop)<3&&state.stage!==1&&state.delivery!==2){deliveryOffer()}
else if(state.date===1&&dist(p,places.date)<3&&dist(p,places.vera)<3&&dist(places.vera,places.date)<1){state.date=2;state.rep+=1;save();sync();dialog('ВСТРЕЧА В ПАРКЕ','Кофе без громких слов','Маша: «Не обязательно быть легендой, чтобы быть приятным собеседником».\nШапель: «Отлично, значит моё резюме на три страницы было лишним».\n\nОни договариваются встретиться снова. +1 репутации.')}
else if(dist(p,places.vera)<3){if(state.date===0)dialog('ЗНАКОМСТВО','Разговор с Машей (Грязнулькой)','Маша — взрослая художница, которая готовит районный фестиваль. Она спрашивает, чем Шапель действительно интересуется.',[['Честно: пока ищу своё дело',()=>{state.date=1;state.rep+=1;save();sync();dialog('НОВОЕ ЗНАКОМСТВО','Приглашение','Маша: «За честность плюс. Я собираюсь в парк за кофе. Приходи, если хочешь поговорить». Место встречи отмечено синей точкой.') }],['Сказать, что я директор района',()=>{state.rep-=1;state.date=3;save();sync();dialog('РАЗГОВОР','Неловкая пауза','Маша: «Тогда, директор, начните с того, чтобы не назначать себя директором». Она уходит на встречу с друзьями.') }]]);else dialog('МАША','Продолжение',state.date===1?'«Иду к аллее. Встретимся там».':state.date===2?'«Привет! Сегодня без директора района?»':'«Здравствуйте, директор. У вас, наверное, много дел».')}
else if(dist(p,places.kid)<3){if(state.side===0){state.side=1;save();dialog('ПОБОЧНОЕ ДЕЛО','Потерянная наклейка','Местный коллекционер просит найти его редкую наклейку. Говорит, ветер унёс её в сторону западной парковки. Ищи там, где заканчиваются дома.')}else if(state.side===2){state.side=3;state.inventory=state.inventory.filter(x=>x!=='Редкая наклейка');state.rep+=2;state.money+=15;save();sync();dialog('ДЕЛО ЗАКРЫТО','Коллекция спасена','«Спасибо! Это лимитированный выпуск. Таких всего десять тысяч». +2 репутации, +15 рублей.')}else dialog('ЖИТЕЛЬ','Коллекционер',state.side===1?'«Ищи на западной парковке, за домом!»':'«Моя коллекция в безопасности. Пока не подует ветер».')}
else if(dist(p,places.secret)<3){if(state.side===1){state.side=2;state.inventory.push('Редкая наклейка');save();dialog('НАХОДКА','Редкая наклейка','На обороте написано: «Не является финансовой рекомендацией». Верни её коллекционеру.')}else if(!state.secret){state.secret=true;state.money+=10;save();sync();dialog('СЕКРЕТ','Сокровище парковки','Ты нашёл 10 рублей и записку: «Если ищете смысл жизни — он уехал на автобусе».')}else toast('Здесь больше ничего нет')}
else if(dist(p,places.friend)<3){dialog('ДЕРБАН','Стратег на связи',state.friendship>0?'«Мы команда. Я отвечаю за план, ты за последствия. Шучу. Почти».':state.friendship<0?'«Я всё ещё рядом для масштаба. Считай это моей ролью в операции».':'«У меня есть план. Теперь бы узнать, для чего».')}
else {let names=[['manager','Организатор','«Порядок — это хаос, который заполнил заявление».'],['shop','Продавец','«Акция дня: приходите завтра».'],['dj','Диджей','«Мой лучший трек пока не слышал никто. Даже я».'],['host','Ведущий','«Главное — уверенно произнести то, что не знаешь».']];let n=names.find(v=>dist(p,places[v[0]])<3);if(n)dialog('ЖИТЕЛЬ',n[1],n[2]);else toast('Подойди к человеку или отмеченному месту') }}
function journal(){if(!state||paused)return;if(state.newOpening){dialog('ЖУРНАЛ','Новое вступление',atHome()?(state.introSeen?'Выйди во двор и встреться с Дербаном.':'Подойди к телефону у кровати и прочитай сообщение Дербана.'):(state.openingComplete?'Вступление завершено. Продолжение ещё разрабатывается.':'Поговори с Дербаном во дворе.')+'\n\nРепутация: '+state.rep+' · Деньги: '+state.money+' ₽');return}let side=['не начато — поговори с коллекционером в парке','найди наклейку у западной парковки','верни наклейку коллекционеру','выполнено'][state.side];dialog('ЖУРНАЛ',chapters[state.stage],goals[state.stage]+'\n\nПобочное дело: '+side+'\n\nРюкзак: '+(state.inventory.join(', ')||'пусто')+'\nЗнакомство: '+(['поговори с Машей у площадки','встреча в парке','встреча состоялась','разговор завершён'][state.date]||'не начато')+'\nДоставка: '+(['не начата — спроси продавца','отвези заказ на остановку','завершена'][state.delivery]||'не начата')+'\nРепутация: '+state.rep+' · Деньги: '+state.money+' ₽\n\n'+(canSave?'Прогресс сохраняется автоматически.':'Сохранение недоступно: браузер запретил локальное хранилище.'))}
function jump(){if(!state||paused||atHome()||inCar||hero.root.position.y>.01)return;jumpVelocity=6.8}
function dash(){if(!state||paused||atHome()||inCar)return;if(dashCooldown>0){toast('Рывок ещё перезаряжается');return}dashCooldown=2;dashTime=.48;toast('Рывок!')}
function setCarControls(driving){
 input.brakeTouch=false;input.handbrakeTouch=false;
 $('jump').innerHTML=driving?'■<small>ТОРМОЗ</small>':'↑<small>ПРЫЖОК</small>';
 $('dash').innerHTML=driving?'◆<small>РУЧНИК</small>':'➤<small>РЫВОК</small>';
 $('jump').setAttribute('aria-label',driving?'Тормоз':'Прыжок');
 $('dash').setAttribute('aria-label',driving?'Ручник':'Рывок');
}
function enterCar(){resetHeroLocomotion();inCar=true;setCarControls(true);carSpeed=0;vehicleState=createVehicleState({yaw:ride.group.rotation.y});suspensionState=createSuspensionState();hero.root.visible=false;hero.root.position.set(ride.group.position.x,0,ride.group.position.z);if(state.delivery===1){deliveryTime=startDeliveryTimer(deliveryTime);deliverySavedSecond=Math.ceil(deliveryTime)}save();syncDeliveryIndicator();toast('В машине: стик или WASD — газ и поворот; действие — выйти')}
function exitCar(){if(Math.abs(carSpeed)>0.8){toast('Сначала остановись');return}let p=ride.group.position;let candidates=[[3,0],[-3,0],[0,3],[0,-3]];let dest=candidates.map(([x,z])=>({x:p.x+x,z:p.z+z})).find(q=>Math.abs(q.x)<=CITY_BOUNDS.pedestrianX&&Math.abs(q.z)<=CITY_BOUNDS.pedestrianZ&&!isBlocked(q.x,q.z));if(!dest){toast('Здесь нет места для выхода');return}resetHeroLocomotion();inCar=false;setCarControls(false);hero.root.visible=true;hero.root.position.set(dest.x,0,dest.z);save();toast('Вы вышли из машины')}
const trafficPedestrians=[];
function updateTraffic(dt){
 // A culled crowd model must not stop traffic as an invisible obstacle. Fallback
 // silhouettes still count if a character model failed to load.
 trafficPedestrians.length=0;
 for(const npc of Object.values(npcs))if(npc.root.visible&&npc.root.children.some(child=>child.visible))trafficPedestrians.push(npc.root.position);
 trafficSignalSeconds+=dt;const signal=getSignalState(trafficSignalSeconds,28);
 for(const lamp of trafficSignalLamps){if(!lamp.red?.material||!lamp.yellow?.material||!lamp.green?.material)continue;const axis=lamp.axis;lamp.red.material.emissiveIntensity=signal.greenAxis===axis?0.08:(signal.yellow&&signal.greenAxis!==axis?0.35:1.6);lamp.yellow.material.emissiveIntensity=signal.yellow&&signal.greenAxis===axis?1.5:0.06;lamp.green.material.emissiveIntensity=signal.greenAxis===axis&&!signal.yellow?1.6:0.06;}
 for(const car of trafficCars){const player=inCar?ride.group.position:hero.root.position;const speed=getTrafficTargetSpeed(car,trafficCars,player,inCar,car.speed,signal,trafficPedestrians);if(car.axis==='z'){car.group.position.z+=car.dir*speed*dt;if(car.group.position.z>car.zMax)car.group.position.z=car.zMin;if(car.group.position.z<car.zMin)car.group.position.z=car.zMax;}else{car.group.position.x+=car.dir*speed*dt;if(car.group.position.x>car.xMax)car.group.position.x=car.xMin;if(car.group.position.x<car.xMin)car.group.position.x=car.xMax;}}
}

function drive(dt){
 let ix=input.x+(input.keys.d||input.keys.ArrowRight?1:0)-(input.keys.a||input.keys.ArrowLeft?1:0);
 let iz=input.z+(input.keys.s||input.keys.ArrowDown?1:0)-(input.keys.w||input.keys.ArrowUp?1:0);
 const controls={
  throttle:cl(-iz,-1,1),
  brake:(input.keys[' ']||input.brakeTouch)?1:0,
  steer:cl(ix,-1,1),
  handbrake:(input.keys.Shift||input.handbrakeTouch)?1:0
 };
 const surface=state.rainEnabled?'wet':((Math.abs(ride.group.position.z)<=7||Math.abs(ride.group.position.x)<=7||Math.abs(Math.abs(ride.group.position.z)-30)<=4.5)?'dry':'low');
 const result=stepVehicle(vehicleState,controls,dt,surface);
 const nextX=ride.group.position.x+result.dx,nextZ=ride.group.position.z+result.dz;
 const yaw=ride.group.rotation.y+result.yawDelta;
 // SAT collision: oriented sedan footprint against the district's static AABBs.
 const blocked=isVehicleBlocked(nextX,nextZ,yaw,obstacles,{x:CITY_BOUNDS.vehicleX,z:CITY_BOUNDS.vehicleZ},{width:.98,length:1.72});
 if(blocked||isTrafficVehicleBlocking(nextX,nextZ,trafficCars)){
  vehicleState=createVehicleState({...vehicleState,speed:0,lateralSpeed:0,yawRate:0,lastLongitudinalAccel:0});
 }else{
  vehicleState=result.state;
  ride.group.position.x=nextX;ride.group.position.z=nextZ;
  ride.group.rotation.y=yaw;
 }
 carSpeed=vehicleState.speed;
 hero.root.position.set(ride.group.position.x,0,ride.group.position.z);
 // Visual-only spring response: this does not simulate wheel-ground contact.
 suspensionState=stepSuspension(suspensionState,dt,vehicleState.lastLongitudinalAccel,vehicleState.speed*vehicleState.yawRate);
 if(carBody){carBody.object.position.y=carBody.baseY-suspensionState.bodyHeave/1.18;carBody.object.rotation.x=carBody.baseRotX+suspensionState.bodyPitch;carBody.object.rotation.z=carBody.baseRotZ+suspensionState.bodyRoll}
 for(const wheel of carWheels){
  wheel.object.rotation.x=wheel.baseX+vehicleState.wheelRoll;
  wheel.object.rotation.y=wheel.baseY+(wheel.front?vehicleState.steerAngle:0);
  wheel.object.position.y=wheel.basePositionY+suspensionState.compression[wheel.index]/1.18;
 }
// Delivery timer is advanced by update() both inside and outside the car.

}

function updateDelivery(dt){
 if(state.delivery!==1||deliveryTime===null)return;
 deliveryTime=stepDeliveryTimer(deliveryTime,dt);
 if(inCar&&dist(ride.group.position,places.dj)<4){
  state.delivery=2;state.money+=30;state.rep+=2;deliveryTime=null;deliverySavedSecond=null;save();sync();
  dialog('ДОСТАВКА ЗАВЕРШЕНА','Успели!','Диджей открывает коробку: внутри ещё одна коробка и записка «не трясти». +30 рублей и +2 репутации.');return;
 }
 if(deliveryTime<=0){deliveryTime=null;deliverySavedSecond=null;state.delivery=0;save();toast('Время вышло. Заказ можно взять снова у продавца.');return}
 const second=Math.ceil(deliveryTime);
 if(second!==deliverySavedSecond){deliverySavedSecond=second;save()}
}

function update(dt){if(!state||paused||document.hidden)return;elapsed+=dt;if(atHome()){updateHome(dt);return}dashCooldown=Math.max(0,dashCooldown-dt);dashTime=Math.max(0,dashTime-dt);if(input.keys.q)cameraYaw+=dt*1.8;if(input.keys.r)cameraYaw-=dt*1.8;
// An authored short route through the existing park, never a position jump.
const resident=npcs.vera, rp=resident.root.position;
const travelling=state.date===1&&Math.hypot(rp.x-22,rp.z+9)>.15;
updateNpcBehavior(npcs,hero.root.position,ride.group.position,obstacles,dt,travelling?resident:null,{speed:inCar?carSpeed:0,yaw:ride.group.rotation.y});
if(travelling){
 const dx=22-rp.x,dz=-9-rp.z,d=Math.hypot(dx,dz),step=Math.min(d,2*dt),nx=rp.x+dx/d*step,nz=rp.z+dz/d*step;
 const blocked=obstacles.some(o=>Math.abs(nx-o.x)<o.hw+.3&&Math.abs(nz-o.z)<o.hd+.3)||Math.hypot(nx-ride.group.position.x,nz-ride.group.position.z)<2.1||Math.hypot(nx-hero.root.position.x,nz-hero.root.position.z)<1.05;
 if(blocked){resident.behavior.state='waiting'}else{rp.x=nx;rp.z=nz;resident.behavior.state='walking';const angle=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(angle-resident.root.rotation.y),Math.cos(angle-resident.root.rotation.y));resident.root.rotation.y+=delta*(1-Math.exp(-dt*6));}
 if(Math.hypot(rp.x-22,rp.z+9)<=.15){resident.homeX=22;resident.homeZ=-9;resident.behavior.index=1;resident.behavior.wait=0}
}
syncMissionMarker();
if(inCar){drive(dt);updateDelivery(dt);syncDeliveryIndicator();if(toastTimer>0&&(toastTimer-=dt)<=0)$('toast').classList.add('hidden');$('prompt').classList.remove('hidden');$('prompt').textContent='СКОРОСТЬ '+Math.round(Math.abs(carSpeed)*3.6)+' КМ/Ч · '+(state.delivery===1?'ДОСТАВКА: '+Math.ceil(deliveryTime)+' С · ':'')+(typeof window.matchMedia==='function'&&window.matchMedia('(pointer: coarse)').matches?'ТОРМОЗ / РУЧНИК — УДЕРЖИВАЙ · ДЕЙСТВИЕ — ВЫХОД':'ПРОБЕЛ — ТОРМОЗ · SHIFT — РУЧНИК · E — ВЫХОД');return}
if(jumpVelocity!==0||hero.root.position.y>0){jumpVelocity-=16*dt;hero.root.position.y+=jumpVelocity*dt;if(hero.root.position.y<=0){hero.root.position.y=0;jumpVelocity=0}}
let movement=resolveMovementInput(input.x,input.z,input.keys),moving=movement.amount>0;
let dx=0,dz=0;if(moving){dx=movement.x*Math.cos(cameraYaw)+movement.z*Math.sin(cameraYaw);dz=-movement.x*Math.sin(cameraYaw)+movement.z*Math.cos(cameraYaw)}else if(dashTime>0){dx=Math.sin(hero.root.rotation.y);dz=Math.cos(hero.root.rotation.y);moving=true}
let wanted=moving?(dashTime>0?10:5.5*movement.amount):0;speed+=(wanted-speed)*(1-Math.exp(-dt*9));
const previousX=hero.root.position.x,previousZ=hero.root.position.z;
if(moving){let nx=cl(hero.root.position.x+dx*speed*dt,-CITY_BOUNDS.pedestrianX,CITY_BOUNDS.pedestrianX),nz=cl(hero.root.position.z+dz*speed*dt,-CITY_BOUNDS.pedestrianZ,CITY_BOUNDS.pedestrianZ);if(!isBlocked(nx,hero.root.position.z))hero.root.position.x=nx;if(!isBlocked(hero.root.position.x,nz))hero.root.position.z=nz;let target=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(target-hero.root.rotation.y),Math.cos(target-hero.root.rotation.y));hero.root.rotation.y+=delta*(1-Math.exp(-dt*12))}
const travelled=Math.hypot(hero.root.position.x-previousX,hero.root.position.z-previousZ);
const pose=stepLocomotion(heroLocomotion,dt,travelled,dashTime>0,hero.root.position.y>0||jumpVelocity>0);
hero.l.rotation.x=pose.leftLeg;hero.r.rotation.x=pose.rightLeg;hero.la.rotation.x=pose.leftArm;hero.ra.rotation.x=pose.rightArm;hero.body.position.y=pose.bob;hero.body.rotation.z=pose.sway;
if(modelParts){modelParts.l.rotation.x=pose.leftLeg;modelParts.r.rotation.x=pose.rightLeg;modelParts.la.rotation.x=pose.leftArm;modelParts.ra.rotation.x=pose.rightArm;heroModel.position.y=pose.bob;heroModel.rotation.z=pose.sway}
updateDelivery(dt);syncDeliveryIndicator();
marker.scale.setScalar(1+Math.sin(elapsed*4)*.1);if(toastTimer>0&&(toastTimer-=dt)<=0)$('toast').classList.add('hidden');let nearCar=canEnterCar(hero.root.position);let near=nearCar||nearInteraction(hero.root.position);$('prompt').classList.toggle('hidden',!near);$('prompt').textContent=nearCar?'✦ СЕСТЬ В АВТО':'✦ ДЕЙСТВИЕ';}

function drawMap(){let c=$('minimap').getContext('2d');c.clearRect(0,0,150,150);c.strokeStyle='#ffffff33';c.lineWidth=16;c.beginPath();c.moveTo(0,75);c.lineTo(150,75);c.moveTo(75,0);c.lineTo(75,150);c.moveTo(0,28);c.lineTo(150,28);c.moveTo(0,122);c.lineTo(150,122);c.stroke();function dot(v,color,r){c.fillStyle=color;c.beginPath();c.arc(CITY_MAP_DISPLAY.center+v.x*CITY_MAP_DISPLAY.scale,CITY_MAP_DISPLAY.center+v.z*CITY_MAP_DISPLAY.scale,r,0,7);c.fill()}if(targetIds[state.stage]&&!(state.newOpening&&state.openingComplete))dot(places[targetIds[state.stage]],'#dbff65',6);if(state.side<3)dot(places.kid,'#8dd2ef',4);if(state.delivery===1)dot(places.dj,'#ff9e6d',5);if(state.date===1)dot(places.date,'#8dd2ef',5);dot(ride.group.position,'#79caff',3);dot(hero.root.position,'#fff',5)}
function cameraUpdate(dt){updateCamera({THREE,camera,hero,obstacles,cameraYaw,dt,width:innerWidth,height:innerHeight})}
// The imported accelerated cycle only advances during active play; no save format changes.
const gameClockLabel=document.createElement('div');gameClockLabel.className='game-clock';gameClockLabel.textContent='08:15 · ЯСНО';$('game').appendChild(gameClockLabel);
const dayCycle=createDayCycle(8.25),nightSky=new THREE.Color(0x263957),daySky=new THREE.Color(0xfff0d7),duskSky=new THREE.Color(0xffb477),skyTint=new THREE.Color(),sunTint=new THREE.Color();
function updateDayLighting(dt){const t=stepDayCycle(dayCycle,dt);dayCycle.seconds=t.seconds;dayCycle.hour=t.hour;const d=t.daylight,tw=t.twilight;skyTint.copy(nightSky).lerp(daySky,d*.9).lerp(duskSky,tw*.42);scene.background.copy(skyTint);scene.fog.color.copy(skyTint);sunTint.copy(duskSky).lerp(daySky,d);sun.color.copy(sunTint);sun.intensity=.08+d*2.15+tw*.18;hemi.intensity=.28+d*1.35;sun.position.set(Math.cos((t.hour-12)/12*Math.PI)*34,Math.max(-8,Math.sin((t.hour-6)/12*Math.PI)*42),18);renderer.toneMappingExposure=.78+d*.34;scene.fog.near=42+d*8;scene.fog.far=88+d*30;for(const lamp of streetLampLights)lamp.intensity=(1-d)*1.8;gameClockLabel.textContent=formatGameTime(t.hour)+(state?.rainEnabled?' · ДОЖДЬ':' · ЯСНО');}
const frameMonitor=createFrameMonitor();
function frameDiagnostics(){const result=frameMonitor.summary();const text=result?`Последние ${result.count} интервалов во время игры: среднее ${result.meanMs.toFixed(1)} мс, медиана ${result.medianMs.toFixed(1)} мс, 95-й перцентиль ${result.p95Ms.toFixed(1)} мс, оценка ${result.fps.toFixed(1)} FPS. Показатели зависят от текущей сцены и устройства; это не полный профилировщик.`:'Пока нет данных. Поиграй немного и открой диагностику снова.';dialog('ДИАГНОСТИКА','Кадры на этом устройстве',text+' Данные остаются в браузере и никуда не отправляются.')}
function updateHeroAnimation(dt){if(heroMixer&&state&&!paused&&!document.hidden){let desired=(!inCar&&heroLocomotion.state!=='idle'?(heroLocomotion.state==='jump'?heroClips.Jump:heroLocomotion.state==='sprint'?heroClips.Run:null)||heroClips.Walk:heroClips.Idle)||heroAction;if(desired&&desired!==heroAction){desired.reset().play();if(heroAction)heroAction.crossFadeTo(desired,.22,false);heroAction=desired}if(heroAction)heroAction.setEffectiveTimeScale(inCar?1:locomotionPlaybackRate(heroLocomotion.state,heroLocomotion.speed));heroMixer.update(dt)}}
function animate(timestamp){requestAnimationFrame(animate);frameMonitor.record(timestamp,!!state&&!paused&&!document.hidden);let dt=Math.min(clock.getDelta(),.05);update(dt);if(state&&!paused&&!document.hidden&&!atHome()){updateDayLighting(dt);updateRain(dt);updateTraffic(dt)}updateHeroAnimation(dt);if(state&&!paused&&!document.hidden&&!atHome()){for(const actor of characterActors){
 const mashaDodging=actor.name==='masha'&&!actor.crowd&&actor.splat&&actor.clips.Roll&&actor.npcActor.behavior.state==='dodging';
 if(mashaDodging&&!actor.mashaDodgeActive){
  actor.mashaDodgeActive=true;actor.model.visible=true;actor.splat.visible=false;
  const roll=actor.clips.Roll;
  if(roll){roll.reset();roll.setLoop(THREE.LoopOnce,1);roll.clampWhenFinished=true;roll.play();if(actor.action&&actor.action!==roll)actor.action.crossFadeTo(roll,.08,false);actor.action=roll;}
 }
 if(!mashaDodging&&actor.mashaDodgeActive){
  actor.mashaDodgeActive=false;actor.model.visible=false;actor.splat.visible=true;
 }
 let desired=mashaDodging?(actor.clips.Roll||actor.action):(((actor.npcActor.behavior.state==='walking')?(actor.clips.Walk||actor.clips.Walk_Fwd):null)||actor.clips.Idle||actor.action);if(desired&&desired!==actor.action){desired.reset().play();if(actor.action)actor.action.crossFadeTo(desired,.2,false);actor.action=desired}if(actor.crowd){const dx=actor.npcActor.root.position.x-camera.position.x,dz=actor.npcActor.root.position.z-camera.position.z;const crowdLimit=quality==='low'?8:quality==='medium'?16:30;const near=actor.npcActor.crowdIndex<crowdLimit&&dx*dx+dz*dz<38*38;actor.model.visible=near&&!actor.replacedBySplat;if(actor.splat)actor.splat.visible=near;if(near){actor.mixer.update(dt*actor.speedScale);if(actor.splat)actor.splat.update(dt)}}else{actor.mixer.update(dt);if(actor.splat)actor.splat.update(dt)}}}if(atHome())homeCamera(dt);else cameraUpdate(dt);renderer.render(atHome()?apartment.scene:scene,camera);if(state&&!atHome())drawMap()}animate();
function startNewGame(){try{const old=localStorage.getItem(SAVE);if(old!==null)localStorage.setItem(SAVE_BACKUP,old)}catch(e){saveNotice('Новая игра не начата','Не удалось сохранить резервную копию предыдущего прохождения. Проверь доступ к хранилищу.');return}begin({...defaultState(),place:'home',newOpening:true});save();setTimeout(()=>$('cameraTip').classList.add('fade'),9000)}
$('start').onclick=()=>{if(load())dialog('НОВАЯ ИГРА','Начать заново?','Текущий прогресс будет заменён. Предыдущая версия останется в резервной копии этого браузера.',[['Начать новую игру',startNewGame],['Отмена',()=>{}]]);else startNewGame()};$('continue').onclick=()=>{let s=load();if(s)begin(s)};if(load())$('continue').classList.remove('hidden');$('action').onclick=talk;$('dash').onclick=dash;$('jump').onclick=jump;$('journalBtn').onclick=journal;$('phoneBtn').onclick=openPhone;$('settingsBtn').onclick=()=>{if(state&&!dialogOpen)dialog('НАСТРОЙКИ','Качество графики','Низкое качество отключает тени. Текущий режим: '+({high:'высокое',medium:'среднее',low:'низкое'}[quality])+'.', [['Высокое качество',()=>setQuality('high')],['Среднее качество',()=>setQuality('medium')],['Низкое качество',()=>setQuality('low')],['Назад',()=>{}],['Погода: '+(state.rainEnabled?'дождь':'ясно'),()=>{state.rainEnabled=!state.rainEnabled;applyWeather();save();toast(state.rainEnabled?'Дождь: сцепление снижено':'Ясная погода')}],['Диагностика кадров',frameDiagnostics],['Звук: '+(audio&&audio.enabled?'выключить':'включить'),()=>{if(audio)toast(audio.toggle()?'Звук включён':'Звук выключен')}],['Резервная копия',portableMenu]])};$('pauseBtn').onclick=()=>{if(state&&!dialogOpen){save();dialog('ПАУЗА','Район подождёт',canSave?'Игра сохранена. Нажми «Далее», чтобы продолжить.':'Браузер не разрешил сохранение. Нажми «Далее», чтобы продолжить.')}};
function pixelRatio(){return quality==='high'?Math.min(devicePixelRatio||1,1.5):quality==='medium'?Math.min(devicePixelRatio||1,1):.75}
function setQuality(q){quality=q;renderer.shadowMap.enabled=q!=='low';renderer.setPixelRatio(pixelRatio());renderer.setSize(innerWidth,innerHeight);sun.shadow.needsUpdate=true;toast('Качество: '+({high:'высокое',medium:'среднее',low:'низкое'}[q]))};
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(pixelRatio());renderer.setSize(innerWidth,innerHeight)});addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(!state||paused||document.hidden)return;let k=e.key.length===1?e.key.toLowerCase():e.key;input.keys[k]=true;if(!e.repeat&&k==='e')talk();if(!e.repeat&&k===' ')jump();if(!e.repeat&&k==='Shift')dash();if(!e.repeat&&k==='j')journal();if(!e.repeat&&k==='Escape'&&state&&!dialogOpen)$('pauseBtn').onclick()});addEventListener('keyup',e=>{let k=e.key.length===1?e.key.toLowerCase():e.key;input.keys[k]=false});addEventListener('blur',()=>{resetControls();if(state)save()});
// Do not let active simulation, inputs or delivery time run in a hidden tab.
// Keep any already-open dialog/intro intact; resume requires explicit consent.
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return;
 resetControls();
 if(!state)return;
 save();
 if(!paused)dialog('ПАУЗА','Игра приостановлена',canSave?'Игра свернута. Прогресс сохранён. Нажми «Далее», чтобы продолжить.':'Игра свернута. Сохранение недоступно; нажми «Далее», чтобы продолжить.');
});
setInterval(()=>{if(state&&!paused)save()},10000);
// In a car the existing mobile buttons become hold-to-brake controls.
for(const [id,field] of [['jump','brakeTouch'],['dash','handbrakeTouch']]){
 const button=$(id);
 button.addEventListener('pointerdown',e=>{if(!inCar||paused)return;input[field]=true;button.setPointerCapture(e.pointerId)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>{input[field]=false});
}
// Dragging the rendered scene rotates the third-person camera. UI and joystick have their own targets.
renderer.domElement.addEventListener('pointerdown',e=>{if(!state||paused||document.hidden||lookPointer!==null)return;lookPointer=e.pointerId;lastLookX=e.clientX;renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener('pointermove',e=>{if(!state||paused||document.hidden||e.pointerId!==lookPointer)return;cameraYaw-=(e.clientX-lastLookX)*.008;lastLookX=e.clientX;$('cameraTip').classList.add('fade')});for(const event of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(event,e=>{if(e.pointerId===lookPointer)lookPointer=null});
const pad=$('joystick'),stick=$('stick');function move(e){let r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,max=r.width*.32,d=Math.hypot(x,y),f=d>max?max/d:1;input.x=x*f/max;input.z=y*f/max;stick.style.transform=`translate(${x*f}px,${y*f}px)`}pad.addEventListener('pointerdown',e=>{if(!state||paused||document.hidden||padPointer!==null)return;e.preventDefault();padPointer=e.pointerId;pad.setPointerCapture(e.pointerId);move(e)});pad.addEventListener('pointermove',e=>{if(state&&!paused&&!document.hidden&&e.pointerId===padPointer&&pad.hasPointerCapture(e.pointerId))move(e)});function end(e){if(e.pointerId!==padPointer)return;padPointer=null;input.x=input.z=0;stick.style.transform='translate(0,0)'}['pointerup','pointercancel','lostpointercapture'].forEach(e=>pad.addEventListener(e,end));
})();
