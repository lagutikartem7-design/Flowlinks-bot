// Chromium touch emulation; blur and pause are dispatched deliberately, not an Android lifecycle test.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let src=fs.readFileSync('shapel-3d/game.js','utf8'),i=src.lastIndexOf('})();');assert(i>0);src=src.slice(0,i)+`window.__controls=()=>({x:input.x,z:input.z,yaw:cameraYaw,look:lookPointer,pad:padPointer,paused});`+src.slice(i);
 await page.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:src}));await page.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8101/',{timeout:120000});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:180000});
 await page.evaluate(()=>localStorage.setItem('shapel-legend-save-v1',JSON.stringify({stage:1,x:0,z:15,inventory:[],money:20,rep:0,carX:-13,carZ:5,introSeen:true})));await page.reload({timeout:120000});await page.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:180000});await page.locator('#continue').click();
 const cdp=await page.context().newCDPSession(page),box=await page.locator('#joystick').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2,read=()=>page.evaluate(()=>window.__controls());
 const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});const point=(px,py)=>[{x:px,y:py,id:1}];
 await touch('touchStart',point(x,y));await touch('touchMove',point(x,y-35));assert((await read()).z<-.2);
 await page.evaluate(()=>window.dispatchEvent(new Event('blur')));assert.equal((await read()).z,0);assert.equal(await page.locator('#stick').evaluate(e=>e.style.transform),'translate(0px, 0px)');
 await touch('touchMove',point(x+10,y-40));assert.equal((await read()).z,0,'old pointer cannot reactivate after blur');await touch('touchEnd',[]);
 await touch('touchStart',point(x,y));await touch('touchMove',point(x,y-35));assert((await read()).z<-.2,'fresh gesture works after blur');
 await page.evaluate(()=>document.querySelector('#pauseBtn').click());assert((await read()).paused);assert.equal((await read()).z,0);await touch('touchMove',point(x+10,y-40));assert.equal((await read()).z,0);await page.evaluate(()=>document.querySelector('#modalBtn').click());await touch('touchMove',point(x+15,y-30));assert.equal((await read()).z,0,'old touch cannot restart after pause');await touch('touchEnd',[]);
 await touch('touchStart',point(x,y));await touch('touchMove',point(x,y-35));assert((await read()).z<-.2);await touch('touchCancel',[]);assert.equal((await read()).z,0,'cancel releases joystick');
 // A real pointer capture on the canvas, with a synthetic focus loss while held.
 await page.mouse.move(500,200);await page.mouse.down();await page.mouse.move(520,200);let before=await read();assert.notEqual(before.look,null);await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.mouse.move(550,200);assert.equal((await read()).yaw,before.yaw,'stale camera drag ignored after blur');await page.mouse.up();
 await page.mouse.move(500,200);await page.mouse.down();await page.mouse.move(525,200);assert.notEqual((await read()).yaw,before.yaw,'fresh camera drag works');await page.mouse.up();
 assert.deepEqual(errors,[]);console.log('PASS pointer interruption: synthetic blur/pause, real emulated touch/cancel, stale gestures ignored and fresh input works');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
