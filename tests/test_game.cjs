// Offline integration simulation of the actual game logic, with canvas/DOM stubs.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const elements={}, events={}, renders=[]; let animation, now=0;
const ctx=new Proxy({measureText:s=>({width:s.length*7}),drawImage(){renders.push('image')}},{get:(o,k)=>o[k]||(()=>{})});
function element(id){return elements[id]??={textContent:'',style:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},getContext(){return ctx}}}
const env={console,Math,innerWidth:390,innerHeight:844,devicePixelRatio:1,document:{getElementById:element},Image:class {constructor(){this.complete=true;this.naturalWidth=300} set src(s){this.url=s}},addEventListener:(e,fn)=>events[e]=fn,requestAnimationFrame:fn=>animation=fn};env.globalThis=env;
let script=fs.readFileSync('shapel-game/game.js','utf8').replace('requestAnimationFrame(frame);\n})();','globalThis.__test={get:()=>g, granny, boss, items, fountain, frame, interact, dash, rap, getProjectiles:()=>projectiles};requestAnimationFrame(frame);\n})();');
vm.runInNewContext(script,env);assert(env.__test,'test hooks inserted');animation(now+=17);elements.play.onclick();animation(now+=17);
const t=env.__test,g=t.get();assert.equal(g.stage,0);assert.equal(elements.objective.textContent,'Собери 3 банки горошка');
for(const i of t.items.filter(x=>x.type==='pea').slice(0,3)){g.x=i.x;g.y=i.y;t.interact()}
assert.equal(g.stage,1);assert.equal(g.peas,3);elements.dialogButton.onclick();
g.x=t.granny.x;g.y=t.granny.y;t.interact();assert.equal(g.stage,2);elements.dialogButton.onclick();
g.x=t.boss.x+80;g.y=t.boss.y;for(let i=0;i<3;i++){t.interact();for(let j=0;j<90;j++)animation(now+=17)}
assert.equal(g.bossHp,0);assert.equal(g.won,true);assert(renders.length>0,'sprites rendered');elements.dialogButton.onclick();elements.play.onclick();assert.equal(t.get().stage,0);
console.log('PASS: portrait render, start, collect three peas, granny, three boss attacks, win and restart');
