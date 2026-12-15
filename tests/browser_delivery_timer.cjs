// Synthetic save and accelerated game ticks for timer edge cases; not a real route.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:900,height:650}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let src=fs.readFileSync('shapel-3d/game.js','utf8'),i=src.lastIndexOf('})();');assert(i>0);src=src.slice(0,i)+`window.__delivery={
  read:()=>({remaining:deliveryTime,delivery:state.delivery,money:state.money,inCar,paused}),
  ticks:n=>{for(let i=0;i<n;i++)update(.05)},
  arrive:()=>{ride.group.position.set(places.dj.x,0,places.dj.z);update(.05)}
 };`+src.slice(i);
 await page.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:src}));await page.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8101/',{timeout:120000});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:180000});
 const key='shapel-legend-save-v1';await page.addInitScript(()=>{const seed=sessionStorage.getItem('__deliverySeed');if(seed){localStorage.setItem('shapel-legend-save-v1',seed);sessionStorage.removeItem('__deliverySeed')}});await page.evaluate(k=>localStorage.setItem(k,JSON.stringify({stage:1,inventory:[],x:-10.5,z:5,carX:-13,carZ:5,carYaw:0,driving:false,delivery:1,introSeen:true,money:20,rep:0})),key);
 await page.reload({timeout:120000});await page.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:180000});await page.locator('#continue').click();
 const read=()=>page.evaluate(()=>window.__delivery.read());const ticks=n=>page.evaluate(n=>window.__delivery.ticks(n),n);
 assert.equal((await read()).remaining,null,'legacy delivery not started while on foot');await page.keyboard.press('e');let start=await read();assert(start.inCar&&start.remaining>44&&start.remaining<=45);await ticks(200);let driven=await read();assert(driven.remaining<35.1&&driven.remaining>34);assert((await page.locator('#deliveryIndicator').innerText()).includes('ДОСТАВКА'));
 await page.locator('#pauseBtn').click();let paused=await read();await ticks(100);assert.equal((await read()).remaining,paused.remaining,'pause stops timer');await page.reload({timeout:120000});await page.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:180000});await page.locator('#continue').click();let resumed=await read();assert(resumed.inCar);assert(Math.abs(resumed.remaining-paused.remaining)<.1,'saved remaining time survives reload');
 await page.keyboard.press('e');let onFoot=await read();assert.equal(onFoot.inCar,false);await ticks(40);let walked=await read();assert(walked.remaining<onFoot.remaining-1.8);assert(await page.locator('#deliveryIndicator').isVisible(),'timer visible on foot');
 await page.keyboard.press('e');let again=await read();assert(again.inCar);assert(again.remaining<=walked.remaining,'re-entering does not reset');
 await ticks(800);let expired=await read();assert.equal(expired.delivery,0);assert.equal(expired.remaining,null);assert.equal(expired.money,20);assert.equal(await page.locator('#deliveryIndicator').isVisible(),false);
 // Restart from a controlled old save; arrival is deliberately instrumented.
 await page.evaluate(()=>sessionStorage.setItem('__deliverySeed',JSON.stringify({stage:1,inventory:[],x:-13,z:5,carX:-13,carZ:5,carYaw:0,driving:true,delivery:1,introSeen:true,money:20,rep:0})));
 await page.reload({timeout:120000});await page.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:180000});await page.locator('#continue').click();{const legacy=await read();assert(legacy.remaining>44,'legacy driving save receives initial duration: '+JSON.stringify(legacy));}await page.evaluate(()=>window.__delivery.arrive());let done=await read();assert.equal(done.delivery,2);assert.equal(done.money,50);await page.locator('#modalBtn').click();await ticks(100);assert.equal((await read()).money,50,'no repeat payout');
 await page.reload({timeout:120000});await page.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:180000});await page.locator('#continue').click();assert.equal((await read()).money,50);assert.equal((await read()).delivery,2);assert.deepEqual(errors,[]);
 console.log('PASS timer: start, pause, reload, on foot, re-entry, expiry, legacy and one-time reward; accelerated/instrumented');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
