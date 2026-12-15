// Full opening + prologue with REAL key presses in Chromium. The page exposes a
// read-only view (?qa); this script never sets positions, stages or saves.
// norender skips drawing only, so software WebGL does not slow game time.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
const assert=require('node:assert/strict'), fs=require('node:fs');
const BASE=process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8090/';

function route(s,goal,radius){
 const home=s.place==='home',pad=home?.45:.6,step=.5;
 const blocked=(x,z)=>(home&&(Math.abs(x)>6.4||Math.abs(z)>4.9))||(!home&&(Math.abs(x)>45.5||Math.abs(z)>45.5))||
  s.obstacles.some(o=>Math.abs(x-o.x)<o.hw+(home?pad:.3)&&Math.abs(z-o.z)<o.hd+(home?pad:.3))||(!home&&Math.hypot(x-s.car.x,z-s.car.z)<2.4);
 const key=(a,b)=>a+','+b,sx=Math.round(s.x/step),sz=Math.round(s.z/step),queue=[[sx,sz]],from=new Map([[key(sx,sz),null]]);
 while(queue.length){
  const [a,b]=queue.shift();
  if(Math.hypot(a*step-goal.x,b*step-goal.z)<radius){const path=[];for(let k=key(a,b);k;k=from.get(k)){const [i,j]=k.split(',').map(Number);path.unshift({x:i*step,z:j*step})}return path}
  for(const [da,db] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const i=a+da,j=b+db,k=key(i,j);if(!from.has(k)&&!blocked(i*step,j*step)){from.set(k,key(a,b));queue.push([i,j])}}
 }
 return null;
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:640,height:360}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  let src=fs.readFileSync('shapel-3d/game.js','utf8'),i=src.lastIndexOf('})();');assert(i>0);src=src.slice(0,i)+`window.SHAPEL_QA=()=>state&&({place:state.place,stage:state.stage,introSeen:state.introSeen,openingComplete:state.openingComplete,x:hero.root.position.x,z:hero.root.position.z,yaw:cameraYaw,paused,inCar,car:{x:ride.group.position.x,z:ride.group.position.z},obstacles:atHome()?APARTMENT.obstacles:obstacles,places:Object.fromEntries(Object.entries(places).map(([k,v])=>[k,{x:v.x,z:v.z}]))});`+src.slice(i);src=src.replace('renderer.render(atHome()?apartment.scene:scene,camera);','if(!location.search.includes("norender"))renderer.render(atHome()?apartment.scene:scene,camera);');await page.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:src}));
  const url=BASE;
  await page.goto(url+'?qa&norender');
  const ready=()=>page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:90000});
  await ready();
  const snap=()=>page.evaluate(()=>window.SHAPEL_QA());
  const held=new Set();
  async function hold(keys){for(const k of [...held])if(!keys.includes(k)){await page.keyboard.up(k);held.delete(k)}for(const k of keys)if(!held.has(k)){await page.keyboard.down(k);held.add(k)}}
  // Steers with WASD relative to the current camera yaw, like a player.
  async function walk(goal,radius,until){
   let s=await snap(),path=route(s,goal,radius),stuck=0,last=s,deadline=Date.now()+90000;
   assert(path,'no walkable route to '+JSON.stringify(goal));
   while(Date.now()<deadline){
    s=await snap();if(until&&until(s))break;if(Math.hypot(s.x-goal.x,s.z-goal.z)<radius)break;
    while(path.length>1&&Math.hypot(s.x-path[0].x,s.z-path[0].z)<.75)path.shift();
    const dx=path[0].x-s.x,dz=path[0].z-s.z,yaw=s.place==='home'?0:s.yaw;
    const right=dx*Math.cos(yaw)-dz*Math.sin(yaw),back=dx*Math.sin(yaw)+dz*Math.cos(yaw),d=Math.hypot(right,back)||1;
    const keys=[];if(right/d>.38)keys.push('d');if(right/d<-.38)keys.push('a');if(back/d>.38)keys.push('s');if(back/d<-.38)keys.push('w');
    await hold(keys);await page.waitForTimeout(45);
    stuck=Math.hypot(s.x-last.x,s.z-last.z)<.03?stuck+1:0;last=s;
    if(stuck>12){path=route(s,goal,radius)||path;stuck=0}
   }
   await hold([]);await page.waitForTimeout(60);s=await snap();
   assert((until&&until(s))||Math.hypot(s.x-goal.x,s.z-goal.z)<radius+.3,'did not arrive at '+JSON.stringify(goal)+' stopped '+s.x.toFixed(1)+','+s.z.toFixed(1));
  }
  const action=async()=>{await page.keyboard.press('e');await page.waitForTimeout(80)};
  const closeModal=async()=>{await page.locator('#modalBtn').click()};
  const choose=async i=>{await page.locator('#choices button').nth(i).click()};
  const reload=async()=>{await page.reload();await ready();await page.locator('#continue').click();await page.waitForTimeout(200)};
  const step=m=>console.log('  ✓ '+m);

  await page.locator('#start').click();
  let s=await snap();assert.equal(s.place,'home');assert.equal(s.stage,0);step('new game starts inside the flat');
  await walk({x:3.3,z:-4.6},1.2);await action();assert.equal((await snap()).place,'home');step('door stays shut until the message is read');
  await walk({x:-3.25,z:-3.55},1.3);await action();
  await page.locator('#introChoices button').nth(0).click();await page.locator('#introNext').click();
  assert.equal((await snap()).introSeen,true);step('phone read and answered in the flat');
  await reload();s=await snap();assert.equal(s.place,'home');assert.equal(s.introSeen,true);step('reload inside the flat keeps progress');
  await walk({x:3.3,z:-4.6},1.2);await action();s=await snap();assert.equal(s.place,'street');step('left home into the courtyard');
  await walk(s.places.friend,2.2);await action();assert.equal(await page.locator('#choices button').count(),4);assert(!/колонк/i.test(await page.locator('#modalText').innerText()));await choose(0);assert.equal((await snap()).openingComplete,true);await closeModal();step('met Derban and saved the choice');
  await reload();s=await snap();assert(s.openingComplete);assert.equal(s.place,'street');assert.deepEqual(errors,[]);
  console.log('PASS new opening: real keys home/phone/door/courtyard/meeting and reload, read-only instrumentation, rendering disabled');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
