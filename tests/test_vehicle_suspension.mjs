import assert from "node:assert/strict";
import {createSuspensionState,stepSuspension,DEFAULT_SUSPENSION_CONFIG} from "../shapel-3d/src/vehicle/suspension.js";
let s=createSuspensionState();
for(let i=0;i<120;i++)s=stepSuspension(s,1/60,0,0);
assert(s.compression.every(v=>Math.abs(v)<1e-8),"static equilibrium should remain neutral");
let braking=createSuspensionState();
for(let i=0;i<60;i++)braking=stepSuspension(braking,1/60,-8,0);
assert((braking.compression[0]+braking.compression[1])>(braking.compression[2]+braking.compression[3]),
  "braking load should compress the front axle more");
let accelerating=createSuspensionState();
for(let i=0;i<60;i++)accelerating=stepSuspension(accelerating,1/60,5,0);
assert((accelerating.compression[2]+accelerating.compression[3])>(accelerating.compression[0]+accelerating.compression[1]),
  "acceleration load should compress the rear axle more");
let cornering=createSuspensionState();
for(let i=0;i<60;i++)cornering=stepSuspension(cornering,1/60,0,5);
assert(cornering.compression[0]>cornering.compression[1],"lateral load should transfer to outside wheels");
for(let i=0;i<3000;i++){
 const a=Math.sin(i*.07)*12,l=Math.cos(i*.037)*8;
 s=stepSuspension(s,(i%9===0)?0.05:1/60,a,l);
 for(const v of [...s.compression,...s.velocity,s.bodyHeave,s.bodyPitch,s.bodyRoll])assert(Number.isFinite(v));
 assert(s.compression.every(v=>v>=-DEFAULT_SUSPENSION_CONFIG.maxDroop-1e-9&&v<=DEFAULT_SUSPENSION_CONFIG.maxCompression+1e-9));
}
console.log("PASS four-corner suspension: neutral equilibrium, braking/acceleration/cornering load transfer and finite-state stress");
