import assert from 'node:assert/strict';
import {activeInteractionPoints} from '../shapel-3d/src/missions/interaction-points.js';
const places=Object.fromEntries(['friend','manager','shop','dj','host','kid','vera','secret','park','date','poster'].map((key,i)=>[key,{x:i,z:0}]));
const names=points=>Object.keys(places).filter(k=>points.includes(places[k]));
let inactive=names(activeInteractionPoints({stage:0},places));
assert(!inactive.includes('park'));assert(!inactive.includes('date'));assert(!inactive.includes('poster'));assert(inactive.includes('friend'));assert(inactive.includes('secret'));
let active=names(activeInteractionPoints({stage:3},places));assert(active.includes('park'));assert(!active.includes('date'));
let after=names(activeInteractionPoints({stage:4},places));assert(!after.includes('park'));
console.log('PASS inactive/decorative points do not block car; active quest and residents remain interactive');
