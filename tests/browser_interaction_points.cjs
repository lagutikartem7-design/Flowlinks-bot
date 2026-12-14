// Isolated edge cases: positions and mission stage are explicitly instrumented.
// The action key, game scene, marker and car logic are real; not a playthrough.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:800,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let source=fs.readFileSync('shapel-3d/game.js','utf8'),idx=source.lastIndexOf('})();');assert(idx>0);
 source=source.slice(0,idx)+`window.__points={
 read:()=>({marker:{x:marker.position.x,z:marker.position.z,visible:marker.visible},friend:{x:places.friend.x,z:places.friend.z},stage:state?.stage,inCar,near:nearInteraction(hero.root.position)}),
 setupPoster:()=>{ride.group.position.set(-5,0,-20);hero.root.position.set(-2.5,0,-20)},
 exit:()=>exitCar(),
 setupPark:stage=>{state.stage=stage;hero.root.position.set(15,0,-13);ride.group.position.set(12.5,0,-13);sync()},
 };`+source.slice(idx);
 await page.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:source}));await page.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8101/',{timeout:90000});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:180000});
 await page.locator('#start').click();await page.locator('#introNext').click();await page.locator('#introChoices button').first().click();await page.locator('#introNext').click();
 const initial=await page.evaluate(()=>window.__points.read());await page.waitForFunction(x=>Math.abs(window.__points.read().friend.x-x)>.03,initial.friend.x,{timeout:60000});const moving=await page.evaluate(()=>window.__points.read());assert(Math.hypot(moving.friend.x-moving.marker.x,moving.friend.z-moving.marker.z)<.001,'marker follows moving friend');
 await page.evaluate(()=>window.__points.setupPoster());assert.equal((await page.evaluate(()=>window.__points.read())).near,false,'decorative poster is not interactive');await page.keyboard.press('e');assert.equal((await page.evaluate(()=>window.__points.read())).inCar,true,'car is accessible near decorative poster');
 await page.evaluate(()=>window.__points.exit());assert.equal((await page.evaluate(()=>window.__points.read())).inCar,false);
 await page.evaluate(()=>window.__points.setupPark(0));assert.equal((await page.evaluate(()=>window.__points.read())).near,false,'inactive park does not block vehicle');await page.keyboard.press('e');assert.equal((await page.evaluate(()=>window.__points.read())).inCar,true);
 await page.evaluate(()=>window.__points.exit());await page.evaluate(()=>window.__points.setupPark(3));assert.equal((await page.evaluate(()=>window.__points.read())).near,true);await page.keyboard.press('e');assert.equal((await page.evaluate(()=>window.__points.read())).stage,4,'active objective wins over car');assert.equal((await page.evaluate(()=>window.__points.read())).inCar,false);
 assert.deepEqual(errors,[]);console.log('PASS moving marker, inactive/decorative locations and active-objective priority; instrumented positions and stage');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
