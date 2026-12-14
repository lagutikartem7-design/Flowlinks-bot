// Real Chromium/WebGL walkthrough with simulated keyboard input, without teleportation.
// Instrumentation only exposes read-only position and mission state for navigation.
const { chromium }=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:800,height:600},...(process.env.QA_VIDEO_PATH?{recordVideo:{dir:path.dirname(process.env.QA_VIDEO_PATH),size:{width:800,height:600}}}:{})}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  let source=fs.readFileSync('shapel-3d/game.js','utf8'),idx=source.lastIndexOf('})();');assert(idx>0);
  source=source.slice(0,idx)+`window.__qaRead=()=>({x:hero.root.position.x,z:hero.root.position.z,stage:state?.stage,ending:state?.ending,marker:{x:marker.position.x,z:marker.position.z,visible:marker.visible},places:Object.fromEntries(Object.entries(places).map(([k,p])=>[k,{x:p.x,z:p.z}]))});`+source.slice(idx);
  await page.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:source}));
  await page.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8081/',{waitUntil:'load',timeout:90000});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:180000});await page.evaluate(()=>window.SHAPEL_ENV_READY);
  await page.locator('#start').click();await page.locator('#introNext').click();await page.locator('#introChoices button').first().click();await page.locator('#introNext').click();await page.locator('#settingsBtn').click();await page.locator('#choices button').nth(2).click();
  const targets=['friend','shop','dj','park','dj','manager','host'];
  const read=async()=>{const p=await page.evaluate(()=>window.__qaRead());if(p.stage<7){const target=p.places[targets[p.stage]];assert.equal(p.marker.visible,true);assert(Math.hypot(p.marker.x-target.x,p.marker.z-target.z)<.001,'objective marker follows the current target');}else assert.equal(p.marker.visible,false);return p};
  async function axis(axis,target){for(let i=0;i<350;i++){let p=await read(),d=target-p[axis];if(Math.abs(d)<1.8)return;let key=axis==='x'?(d>0?'d':'a'):(d>0?'s':'w');await page.keyboard.down(key);await page.waitForTimeout(Math.abs(d)<3?100:220);await page.keyboard.up(key)}throw Error('Cannot reach '+axis+'='+target+': '+JSON.stringify(await read()))}
  async function point(x,z){await axis('x',x);await axis('z',z)}
  async function interact(name,expected){let target=(await read()).places[name];await point(target.x,target.z);await page.keyboard.press('e');await page.locator('#modal').waitFor({state:'visible',timeout:5000});let p=await read();assert.equal(p.stage,expected,JSON.stringify(p));console.log('Reached',name,'stage',p.stage,'at',p.x.toFixed(1),p.z.toFixed(1))}
  const close=()=>page.locator('#modalBtn').click();
  await interact('friend',0);await page.locator('#choices button').nth(0).click();if(process.env.QA_SCREENSHOT_PATH)await page.screenshot({path:process.env.QA_SCREENSHOT_PATH});await close();
  await interact('shop',2);await close();
  const beforeReload=await read();await page.reload({timeout:120000});await page.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:180000});await page.locator('#continue').click();
  const afterReload=await read();assert.equal(afterReload.stage,2);assert(Math.hypot(afterReload.x-beforeReload.x,afterReload.z-beforeReload.z)<.15,'mission position restored without teleportation');
  await point(-8,12);await point(-8,-8);await interact('dj',3);await close();
  await point(-13,-13);await interact('park',4);await close();
  await point(-8,-13);await interact('dj',4);await page.locator('#choices button').nth(0).click();await close();assert.equal((await read()).stage,5);
  await point(-8,-8);await point(-8,12);await interact('manager',5);await page.locator('#choices button').nth(0).click();await close();assert.equal((await read()).stage,6);
  await point(-8,12);await point(-8,-14);await interact('host',7);assert.equal((await read()).ending,'legend');await close();
  assert.deepEqual(errors,[]);const video=page.video();await page.close();if(video&&process.env.QA_VIDEO_PATH){await video.saveAs(process.env.QA_VIDEO_PATH);await video.delete()}console.log('PASS keyboard walkthrough to one ending with a mid-mission reload and no teleportation, read-only instrumentation; no console errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
