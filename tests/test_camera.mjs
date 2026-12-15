import assert from 'node:assert/strict';import {cameraArmFraction,updateCamera} from '../shapel-3d/src/player/camera.js';
const wall={x:0,z:5,hw:3,hd:1,height:12},start={x:0,y:2,z:0},end={x:0,y:6,z:10};
assert.equal(cameraArmFraction(start,end,[]),1);const hit=cameraArmFraction(start,end,[wall]);assert(hit>0&&hit<.4,'wall must shorten camera arm');assert.equal(cameraArmFraction({x:8,y:2,z:0},{x:8,y:6,z:10},[wall]),1,'miss must not block');
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}lerp(v,a){this.x+=(v.x-this.x)*a;this.y+=(v.y-this.y)*a;this.z+=(v.z-this.z)*a;return this}}
const camera={position:new V(0,6,9),lookAt(){}},hero={root:{position:new V(0,0,0)}};updateCamera({THREE:{Vector3:V},camera,hero,obstacles:[wall],cameraYaw:0,dt:.016,width:1280,height:720});assert(camera.position.z<4,'smoothed camera must not remain behind wall');console.log('PASS camera arm intersection, miss and clipping after smoothing');
// Hero outside a wall but inside the camera padding: an outward or tangential
// arm must remain usable; an inward arm must still be blocked.
const near={x:0,y:2,z:3.9};
assert.equal(cameraArmFraction(near,{x:0,y:6,z:-5},[wall]),1,'camera can move away from the wall');
assert.equal(cameraArmFraction(near,{x:2,y:6,z:3.9},[wall]),1,'camera can move along the wall');
assert(cameraArmFraction(near,{x:0,y:6,z:10},[wall])<.1,'camera cannot pass through wall');
const face={x:0,y:2,z:4};
assert.equal(cameraArmFraction(face,{x:0,y:6,z:-5},[wall]),1,'exact boundary: outward');
assert.equal(cameraArmFraction(face,{x:2,y:6,z:4},[wall]),1,'exact boundary: tangent');
assert.equal(cameraArmFraction(face,{x:0,y:6,z:8},[wall]),0,'exact boundary: inward');
const overlapping={x:0,y:2,z:4.5};assert.equal(cameraArmFraction(overlapping,{x:0,y:6,z:10},[wall]),0,'starting inside a solid remains conservative');
const c2={position:new V(0,2,3.9),lookAt(){}},h2={root:{position:new V(0,0,3.9)}};
for(let i=0;i<120;i++)updateCamera({THREE:{Vector3:V},camera:c2,hero:h2,obstacles:[wall],cameraYaw:Math.PI,dt:.016,width:1280,height:720});
assert(c2.position.z<0,'camera pulls away from wall after repeated updates');
for(let i=0;i<120;i++)updateCamera({THREE:{Vector3:V},camera:c2,hero:h2,obstacles:[wall],cameraYaw:0,dt:.016,width:1280,height:720});
assert(c2.position.z<=4,'smoothing cannot place the camera behind the wall');
console.log('PASS camera near-wall outward/tangent clearance, inward obstruction and smoothing');
