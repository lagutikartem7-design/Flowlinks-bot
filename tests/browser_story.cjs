// Integration test using a live local server and instrumented game.js to teleport
// between targets; gameplay logic, GLBs, WebGL, and UI are real. Not a manual playthrough.
const { chromium } = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 let source=fs.readFileSync('shapel-3d/game.js','utf8'),idx=source.lastIndexOf('})();');assert(idx>0);source=source.slice(0,idx)+'window.__qa={places,hero,ride,get state(){return state},update};'+source.slice(idx);
 await page.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:source}));
 await page.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8081/',{waitUntil:'load'});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:30000});await page.locator('#start').click();await page.locator('#modalBtn').click();await page.locator('#settingsBtn').click();await page.locator('#choices button').nth(2).click();
 async function go(name){await page.evaluate(n=>{const q=window.__qa,p=q.places[n];q.hero.root.position.set(p.x,0,p.z)},name);await page.locator('#action').click()}
 async function close(){await page.locator('#modalBtn').click()}
 await go('friend');await page.locator('#choices button').nth(0).click();await close();assert.equal(await page.evaluate(()=>window.__qa.state.friendship),1);await page.reload();await page.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:30000});await page.locator('#continue').click();assert.equal(await page.evaluate(()=>window.__qa.state.friendship),1,'friendship survives reload');
 for(const place of ['shop','dj','park']){await go(place);await close()}
 assert.equal(await page.evaluate(()=>window.__qa.state.stage),4);await go('dj');await page.locator('#choices button').nth(0).click();await close();
 await go('manager');await page.locator('#choices button').nth(0).click();await close();await go('host');assert.equal(await page.evaluate(()=>window.__qa.state.ending),'legend');await close();
 await go('kid');await close();await go('secret');await close();await go('kid');await close();assert.equal(await page.evaluate(()=>window.__qa.state.side),3);
 await go('vera');await page.locator('#choices button').first().click();await close();await page.evaluate(()=>{const q=window.__qa;q.hero.root.position.set(10,0,4);for(let i=0;i<220;i++)q.update(.05)});await go('date');await close();assert.equal(await page.evaluate(()=>window.__qa.state.date),2);
 await go('shop');await page.locator('#choices button').first().click();assert.equal(await page.evaluate(()=>window.__qa.state.delivery),1);
 await page.evaluate(()=>{const q=window.__qa;q.hero.root.position.set(q.ride.group.position.x+2.5,0,q.ride.group.position.z)});await page.locator('#action').click();assert.equal(await page.evaluate(()=>window.__qa.state.driving),true);
 const before=await page.evaluate(()=>({x:window.__qa.ride.group.position.x,z:window.__qa.ride.group.position.z}));
 const box=await page.locator('#joystick').boundingBox(),cdp=await page.context().newCDPSession(page);
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
 await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height*.2}]});
 await page.waitForTimeout(4000);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const after=await page.evaluate(()=>({x:window.__qa.ride.group.position.x,z:window.__qa.ride.group.position.z}));assert(Math.hypot(after.x-before.x,after.z-before.z)>.05,'car moved with touch control');
 await page.evaluate(()=>{const q=window.__qa;q.ride.group.position.set(q.places.dj.x,0,q.places.dj.z);q.update(.05)});assert.equal(await page.evaluate(()=>window.__qa.state.delivery),2);await close();assert.deepEqual(errors,[]);
 console.log('PASS Chromium: one ending, side quest, dating, delivery, actual UI; teleports used, no page errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
