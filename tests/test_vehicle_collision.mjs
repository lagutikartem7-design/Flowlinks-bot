import assert from "node:assert/strict";
import { isVehicleBlocked, vehicleOverlapsAabb, findNearestSafeVehiclePosition } from "../shapel-3d/src/vehicle/collision.js";
const wall={x:4,z:0,hw:0.5,hd:3};
assert(vehicleOverlapsAabb(2.8,0,0,wall),"car should overlap the wall");
assert(!vehicleOverlapsAabb(0,0,0,wall),"car should not overlap a distant wall");
assert(isVehicleBlocked(2.8,0,0,[wall]),"district collision wrapper should block overlap");
assert(!isVehicleBlocked(0,0,0,[wall]),"clear area should remain drivable");
assert(isVehicleBlocked(30.8,0,Math.PI/2,[]),"rotated car should respect district bounds");
assert(!isVehicleBlocked(0,0,Math.PI/4,[]),"rotated car should fit in open area");
// Rotation changes the projected extent: long axis is along Z at yaw 0 and X at PI/2.
assert(isVehicleBlocked(0,3.8,0,[{x:0,z:5.2,hw:.3,hd:.3}]));
assert(!isVehicleBlocked(0,3.8,Math.PI/2,[{x:0,z:5.2,hw:.3,hd:.3}]));
console.log("PASS vehicle SAT collision: overlap, clearance, rotation and district bounds");

const valid=findNearestSafeVehiclePosition(0,0,0,[]);assert.deepEqual(valid,{x:0,z:0,moved:false});
const oldEdge=findNearestSafeVehiclePosition(31,0,0,[]);assert(oldEdge.moved);assert(!isVehicleBlocked(oldEdge.x,oldEdge.z,0,[]));assert(Math.hypot(oldEdge.x-31,oldEdge.z)<=2,'legacy recovery stays nearby');
const wallInside=findNearestSafeVehiclePosition(4,0,0,[wall]);assert(wallInside.moved);assert(!isVehicleBlocked(wallInside.x,wallInside.z,0,[wall]));
assert.equal(findNearestSafeVehiclePosition(0,0,0,[{x:0,z:0,hw:50,hd:50}]),null,'do not invent a safe position');
console.log('PASS one-time save recovery: valid saves unchanged, legacy overlap shifted to a nearby clear position, no safe point returns null');
