// Controlled in-scene test: positions and visibility are instrumented, not a natural playthrough.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:800,height:600}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let src=fs.readFileSync('shapel-3d/game.js','utf8'),i=src.lastIndexOf('})();');assert(i>0);src=src.slice(0,i)+`window.__pedestrianScenario=()=>{
  paused=true;let car=trafficCars[0],person=npcs.friend;car.axis='x';car.dir=1;car.lane=40;car.speed=5;car.group.position.set(0,0,40);person.root.position.set(2.8,0,40);
  person.root.visible=true;for(const child of person.root.children)child.visible=false;person.body.visible=true;
  updateTraffic(.05);const visible=car.group.position.x,visibleCount=trafficPedestrians.includes(person.root.position);
  car.group.position.x=0;person.body.visible=false;updateTraffic(.05);const hidden=car.group.position.x,hiddenCount=trafficPedestrians.includes(person.root.position);
  car.group.position.x=0;person.body.visible=true;person.root.visible=false;updateTraffic(.05);const rootHidden=car.group.position.x;
  return {visible,hidden,rootHidden,visibleCount,hiddenCount};
 };`+src.slice(i);
 await page.route('**/src/main.js',r=>r.fulfill({status:200,contentType:'text/javascript',body:src}));await page.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8101/',{timeout:120000});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:180000});
 await page.locator('#start').click();await page.locator('#introNext').click();await page.locator('#introChoices button').first().click();await page.locator('#introNext').click();
 const r=await page.evaluate(()=>window.__pedestrianScenario());assert.equal(r.visible,0,'car stops for visible pedestrian');assert(r.hidden>.1,'car proceeds when pedestrian model is culled');assert(r.rootHidden>.1,'car proceeds when entire NPC hidden');assert(r.visibleCount&&!r.hiddenCount);assert.deepEqual(errors,[]);
 console.log('PASS actual traffic system: visible NPC blocks, culled and hidden NPC do not; instrumented positions');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
