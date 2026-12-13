import assert from "node:assert/strict";
import { createVehicleState, stepVehicle, DEFAULT_VEHICLE_CONFIG } from "../shapel-3d/src/vehicle/physics.js";
const run=(state,input,seconds,surface="dry")=>{
  const n=Math.ceil(seconds*60);
  for(let i=0;i<n;i++) state=stepVehicle(state,input,1/60,surface).state;
  return state;
};
let s=createVehicleState();
assert.equal(s.speed,0);
for(const speed of [0,0.01,-0.01]) for(const surface of ['dry','wet','low']) {
 const stopped=stepVehicle(createVehicleState({speed}),{brake:1},.05,surface).state;
 assert.equal(stopped.speed,0,`brake must not drive stationary or near-stationary car (${surface})`);
}

s=run(s,{throttle:1},3);
assert(s.speed>8 && s.speed<=DEFAULT_VEHICLE_CONFIG.maxForwardSpeed);
const beforeBrake=s.speed;
s=run(s,{brake:1},1.5);
assert(Math.abs(s.speed)<beforeBrake);
s=run(s,{throttle:-1},1);
assert(s.speed<0,"opposite throttle should select reverse after slowing");
s=createVehicleState({speed:10});
s=run(s,{throttle:0,steer:1},1);
assert(s.yaw>0.1 && s.yaw<2.5);
assert(Math.abs(s.steerAngle)<=DEFAULT_VEHICLE_CONFIG.maxSteerAngle+1e-6);
const dry=run(createVehicleState({speed:12}),{throttle:0,steer:1},1,"dry");
const wet=run(createVehicleState({speed:12}),{throttle:0,steer:1,handbrake:1},1,"wet");
assert(Number.isFinite(wet.lateralSpeed));
assert(Math.abs(wet.lateralSpeed)>Math.abs(dry.lateralSpeed));
const absStep=stepVehicle(createVehicleState({speed:12}),{brake:1},1/60,"wet");
const tcStep=stepVehicle(createVehicleState({speed:2}),{throttle:1},1/60,"low");
assert(absStep.state.absActive,"ABS should limit braking demand on low grip");
assert(tcStep.state.tractionControlActive,"traction control should limit drive torque on low grip");
const accelerating=stepVehicle(createVehicleState(),{throttle:1},1/60,"dry").state;
const brakingLoad=stepVehicle(createVehicleState({speed:12}),{brake:1},1/60,"dry").state;
assert(accelerating.frontLoadFraction<0.56,"acceleration should transfer load rearward");
assert(brakingLoad.frontLoadFraction>0.56,"braking should transfer load forward");
assert(Math.abs(accelerating.frontLoadFraction+accelerating.rearLoadFraction-1)<1e-9);
s=createVehicleState();
for(let i=0;i<2000;i++){
 const input={throttle:Math.sin(i*.07),brake:i%37===0?1:0,steer:Math.cos(i*.03),handbrake:i%113===0?1:0};
 s=stepVehicle(s,input,(i%7===0)?0.05:1/60,i%3===0?"wet":"dry").state;
 for(const key of ["speed","lateralSpeed","yawRate","steerAngle","wheelRoll","yaw"])
  assert(Number.isFinite(s[key]),`${key} non-finite at ${i}`);
 assert(s.speed>=-DEFAULT_VEHICLE_CONFIG.maxReverseSpeed-1e-6);
 assert(s.speed<=DEFAULT_VEHICLE_CONFIG.maxForwardSpeed+1e-6);
}
console.log("PASS vehicle dynamics: acceleration, braking, reverse, steering, grip, handbrake, finite-state stress");
