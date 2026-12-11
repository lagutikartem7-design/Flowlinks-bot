import assert from 'node:assert/strict';import {cameraArmFraction,updateCamera} from '../shapel-3d/src/player/camera.js';
const wall={x:0,z:5,hw:3,hd:1,height:12},start={x:0,y:2,z:0},end={x:0,y:6,z:10};
assert.equal(cameraArmFraction(start,end,[]),1);const hit=cameraArmFraction(start,end,[wall]);assert(hit>0&&hit<.4,'wall must shorten camera arm');assert.equal(cameraArmFraction({x:8,y:2,z:0},{x:8,y:6,z:10},[wall]),1,'miss must not block');
class V{constructor(x=0,y=0,z=0){this.set(x,y,z)}set(x,y,z){this.x=x;this.y=y;this.z=z;return this}lerp(v,a){this.x+=(v.x-this.x)*a;this.y+=(v.y-this.y)*a;this.z+=(v.z-this.z)*a;return this}}
const camera={position:new V(0,6,9),lookAt(){}},hero={root:{position:new V(0,0,0)}};updateCamera({THREE:{Vector3:V},camera,hero,obstacles:[wall],cameraYaw:0,dt:.016,width:1280,height:720});assert(camera.position.z<4,'smoothed camera must not remain behind wall');console.log('PASS camera arm intersection, miss and clipping after smoothing');
