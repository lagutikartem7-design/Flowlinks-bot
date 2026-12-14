// Instrument the actual scene without exposing debugging APIs in production.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'), fs=require('node:fs'), assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const p=await b.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 let src=fs.readFileSync('shapel-3d/game.js','utf8'),i=src.lastIndexOf('})();');assert(i>0);src=src.slice(0,i)+'window.__dayTest={dayCycle,updateDayLighting,scene,sun,hemi};'+src.slice(i);
 await p.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:src}));
 await p.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8090/');await p.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:90000});
 let light=await p.evaluate(()=>{let t=window.__dayTest;t.dayCycle.seconds=0;t.updateDayLighting(0);let night={color:t.scene.background.getHex(),sun:t.sun.intensity};t.dayCycle.seconds=360;t.updateDayLighting(0);return {night,day:{color:t.scene.background.getHex(),sun:t.sun.intensity}}});
 assert.notEqual(light.night.color,light.day.color);assert(light.day.sun>light.night.sun);
 await p.locator('#start').click();await p.locator('#introNext').click();await p.locator('#introChoices button').first().click();await p.locator('#introNext').click();await p.waitForTimeout(1200);let before=await p.evaluate(()=>window.__dayTest.dayCycle.seconds);await p.waitForFunction(before=>window.__dayTest.dayCycle.seconds>before,before,{timeout:90000});let after=await p.evaluate(()=>window.__dayTest.dayCycle.seconds);assert(after>before,'clock advances during play');
 await p.locator('#pauseBtn').click();let paused=await p.evaluate(()=>window.__dayTest.dayCycle.seconds);await p.waitForTimeout(1200);assert.equal(await p.evaluate(()=>window.__dayTest.dayCycle.seconds),paused,'clock freezes while paused');assert.deepEqual(errors,[]);console.log('PASS day/night scene lighting and active-play clock, paused clock freezes (browser emulation)');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
