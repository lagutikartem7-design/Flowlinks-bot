// Automated, uninstrumented visual captures. Same viewport, inputs and wait for both revisions.
// This is not a manual inspection or a physical-device test.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  for(const [name,url] of [['before',process.env.QA_BEFORE_URL],['after',process.env.QA_AFTER_URL]]) {
   if(!url)throw Error('Set QA_BEFORE_URL and QA_AFTER_URL');
   const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});const errors=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:30000});
   await page.evaluate(()=>window.SHAPEL_ENV_READY);await page.locator('#start').click();await page.locator('#modalBtn').click();await page.waitForTimeout(2500);
   await page.screenshot({path:`shapel-3d/qa/quality-${name}.png`,timeout:90000});assert.deepEqual(errors,[]);await page.close();console.log(name,'captured, no page/console errors');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
