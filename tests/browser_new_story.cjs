// Uninstrumented HTTP/ES-module check of the rewritten opening, not a full playtest.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8090/',{waitUntil:'load'});
  await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:30000});
  await page.locator('#start').click();let text=await page.locator('#modalText').textContent();
  assert.match(text,/Дербан/);assert.match(text,/Грязнулька/);
  await page.screenshot({path:'shapel-3d/qa/story-opening.png'});
  await page.locator('#modalBtn').click();assert.match(await page.locator('#mission').textContent(),/организатор/);
  assert.deepEqual(errors,[]);console.log('PASS rewritten opening on uninstrumented HTTP ES-module build; no browser errors');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
