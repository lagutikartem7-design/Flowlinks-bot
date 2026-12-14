import assert from 'node:assert/strict';
import {CITY_MAP_VERSION,CITY_BOUNDS,vehicleBoundsForSave,CITY_MAP_DISPLAY} from '../shapel-3d/src/world/city-map.js';
import {decodeSave} from '../shapel-3d/src/save/state.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
assert.equal(CITY_MAP_VERSION,2);assert.deepEqual(vehicleBoundsForSave(1),{x:31,z:30});assert.deepEqual(vehicleBoundsForSave(2),{x:45,z:45});
assert(CITY_MAP_DISPLAY.center+CITY_BOUNDS.pedestrianX*CITY_MAP_DISPLAY.scale<150);
let old=decodeSave(JSON.stringify({stage:0,inventory:[],x:0,z:0,friendship:1}),clamp);assert.equal(old.introSeen,true);assert.equal(old.phoneReply,null);assert.equal(old.friendship,1);
let saved=decodeSave(JSON.stringify({stage:0,inventory:[],x:45,z:-45,mapVersion:2,introSeen:false,phoneReply:'ready'}),clamp);assert.equal(saved.z,-45);assert.equal(saved.introSeen,false);assert.equal(saved.phoneReply,'ready');
console.log('PASS city coordinate contract, old save migration and intro defaults');
