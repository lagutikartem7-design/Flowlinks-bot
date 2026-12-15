import assert from 'node:assert/strict';
import {initNpcBehavior,updateNpcBehavior} from '../shapel-3d/src/npc/behavior.js';
function setup(){const n={homeX:2,homeZ:0,root:{position:{x:2,z:0},rotation:{y:0}},body:{position:{y:0}},l:{rotation:{x:0}},r:{rotation:{x:0}},la:{rotation:{x:0}},ra:{rotation:{x:0}}};const npcs={vera:n};initNpcBehavior(npcs);return {n,npcs}}
const player={x:100,z:100},car={x:0,z:0};
for(const motion of [{speed:0,yaw:Math.PI/2},{speed:3,yaw:-Math.PI/2},{speed:NaN,yaw:0}]){const {n,npcs}=setup();updateNpcBehavior(npcs,player,car,[],.1,null,motion);assert.notEqual(n.behavior.state,'dodging','parked, departing and invalid cars must not trigger avoidance')}
{
 const {n,npcs}=setup();updateNpcBehavior(npcs,player,car,[],.1,null,{speed:3,yaw:Math.PI/2});assert.equal(n.behavior.state,'dodging');assert(n.root.position.x>2);
 let prev=n.root.position.x; updateNpcBehavior(npcs,player,car,[{x:2.5,z:0,hw:.3,hd:1}],.1,null,{speed:3,yaw:Math.PI/2});assert.equal(n.root.position.x,prev,'obstacle blocks movement');
 for(let i=0;i<17;i++)updateNpcBehavior(npcs,player,car,[],.1,null,{speed:0,yaw:0});assert.notEqual(n.behavior.state,'dodging','dodge ends and normal behaviour resumes');assert(n.behavior.evadeCooldown>0);
}
console.log('PASS dodge: approaching vs parked/departing, obstacles, completion and cooldown');
