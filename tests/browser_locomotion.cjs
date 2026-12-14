// Instrumented game loop: exercise real hero skeletal clips, jump, collision and pause in a rendered scene.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:800,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let src=fs.readFileSync('shapel-3d/game.js','utf8'),i=src.lastIndexOf('})();');assert(i>0);
 src=src.slice(0,i)+`window.__locomotionTest=()=>{ 
   const tick=()=>{update(.016);updateHeroAnimation(.016)}; hero.root.position.set(0,0,0); cameraYaw=0; speed=0; dashTime=0; paused=false;
   input.keys.w=true; for(let i=0;i<35;i++)tick();
   const walk={state:heroLocomotion.state,leg:heroModel.getObjectByName("leg_L").quaternion.x,clip:heroAction.getClip().name,rate:heroAction.getEffectiveTimeScale(),distance:Math.hypot(hero.root.position.x,hero.root.position.z)};
   dash();for(let i=0;i<10;i++)tick();const sprint={state:heroLocomotion.state,clip:heroAction.getClip().name};
   input.keys.w=false;dashTime=0; jump();for(let i=0;i<12;i++)tick();const airborne={state:heroLocomotion.state,y:hero.root.position.y,arm:heroModel.getObjectByName("arm_L").quaternion.x,clip:heroAction.getClip().name};
   for(let i=0;i<120;i++)tick();const landed={state:heroLocomotion.state,y:hero.root.position.y};
   input.keys.w=true;obstacles.push({x:hero.root.position.x,z:hero.root.position.z,hw:4,hd:4});for(let i=0;i<100;i++)tick();const blocked={state:heroLocomotion.state,activity:heroLocomotion.activity};obstacles.pop();input.keys.w=false;
   speed=5;dashTime=.3;jumpVelocity=3;ride.group.position.set(0,0,0);enterCar();
   const entered={inCar,speed,dashTime,jumpVelocity,state:heroLocomotion.state};exitCar();
   const reset={state:heroLocomotion.state,speed,dashTime,jumpVelocity,inCar};
   paused=true;const phase=heroLocomotion.phase;updateHeroAnimation(.05);update(.05);const pause=phase===heroLocomotion.phase;paused=false;
   return {walk,sprint,airborne,landed,blocked,pause,reset,entered};
 }; window.__posePreview=()=>{paused=true;cameraUpdate=()=>{};hero.root.position.set(0,0,2);hero.root.rotation.y=0;camera.position.set(0,2.1,7);camera.lookAt(0,1.45,2);document.querySelector('#ui').style.visibility='hidden';heroMixer.stopAllAction();heroClips.Run.reset().play();heroMixer.update(.12);renderer.render(scene,camera)};`+src.slice(i);
 await page.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:src}));
 await page.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8101/',{timeout:90000});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:180000});
 await page.locator('#start').click();await page.locator('#introNext').click();await page.locator('#introChoices button').first().click();await page.locator('#introNext').click();
 const r=await page.evaluate(()=>window.__locomotionTest());
 assert.equal(r.walk.state,'walk');assert.equal(r.walk.clip,'Walk');assert(r.walk.distance>.5);assert(r.walk.rate>.2&&r.walk.rate<=1.5);assert(Math.abs(r.walk.leg)>.01);
 assert.equal(r.sprint.state,'sprint');assert.equal(r.sprint.clip,'Run');assert.equal(r.airborne.state,'jump');assert.equal(r.airborne.clip,'Jump');assert(r.airborne.y>0);assert(r.airborne.arm<-.02);
 assert.equal(r.landed.state,'idle');assert.equal(r.landed.y,0);assert.equal(r.blocked.state,'idle');assert(r.blocked.activity<.001);assert(r.pause);assert.deepEqual(r.entered,{inCar:true,speed:0,dashTime:0,jumpVelocity:0,state:'idle'});assert.deepEqual(r.reset,{state:'idle',speed:0,dashTime:0,jumpVelocity:0,inCar:false});assert.deepEqual(errors,[]);
 if(process.env.SCREENSHOT_PATH){await page.evaluate(()=>window.__posePreview());await page.screenshot({path:process.env.SCREENSHOT_PATH});}
 console.log('PASS rendered game: real hero skeletal clips, walking, sprint, jump, landing, blocked movement, pause; instrumented update');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
