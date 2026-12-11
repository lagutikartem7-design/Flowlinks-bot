import assert from 'node:assert/strict';
import {initNpcBehavior,updateNpcBehavior} from '../shapel-3d/src/npc/behavior.js';
function actor(x,z){return {homeX:x,homeZ:z,root:{position:{x,z},rotation:{y:0}},body:{position:{y:0}},l:{rotation:{x:0}},r:{rotation:{x:0}},la:{rotation:{x:0}},ra:{rotation:{x:0}}}}
const manager=actor(0,0),npcs={manager};initNpcBehavior(npcs);
const far={x:100,z:100},car={x:50,z:50};
updateNpcBehavior(npcs,far,car,[],.1);assert(manager.root.position.x>0);assert.equal(manager.behavior.state,'walking');
let before=manager.root.position.x;updateNpcBehavior(npcs,{x:1,z:1},car,[],.1);assert.equal(manager.root.position.x,before);assert.equal(manager.behavior.state,'reacting');
manager.behavior.wait=0;manager.behavior.index=1;updateNpcBehavior(npcs,far,car,[{x:.5,z:0,hw:1,hd:1}],.1);assert.equal(manager.root.position.x,before);assert.equal(manager.behavior.state,'waiting');
manager.behavior.wait=0;updateNpcBehavior(npcs,far,{x:0,z:0},[],.1);assert.equal(manager.root.position.x,before);assert.equal(manager.behavior.state,'waiting');
console.log('PASS NPC waypoint movement, player reaction, obstacle and car blocking (unit test)');
