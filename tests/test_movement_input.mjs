import assert from 'node:assert/strict';
import {resolveMovementInput as move} from '../shapel-3d/src/player/movement-input.js';
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);
assert.deepEqual(move(0,0),{x:0,z:0,amount:0});assert.deepEqual(move(.12,0),{x:0,z:0,amount:0});
let p=move(.5,0);near(p.x,1);near(p.amount,(.5-.12)/.88);assert(p.amount>0&&p.amount<1);
p=move(0,-1);near(p.z,-1);near(p.amount,1);p=move(2,2);near(p.amount,1);near(Math.hypot(p.x,p.z),1);
p=move(0,0,{w:true,d:true});near(p.amount,1);near(p.x,Math.SQRT1_2);near(p.z,-Math.SQRT1_2);
assert.deepEqual(move(0,0,{w:true,s:true}),{x:0,z:0,amount:0});near(move(0,0,{ArrowRight:true}).amount,1);
assert.deepEqual(move(NaN,Infinity),{x:0,z:0,amount:0});
let last=0;for(let v=.13;v<=1;v+=.01){let n=move(v,0).amount;assert(n>last&&n<=1);last=n;}
console.log('PASS radial dead zone, proportional touch, normalized keyboard, cancellation and finite inputs');
