// Run with Playwright Core and a locally available Chromium executable.
// Example: CHROMIUM_PATH=/path/to/chromium node tests/browser_smoke.cjs
const { chromium } = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    for (const mobile of [true,false]) {
      const page = await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:720},isMobile:mobile,hasTouch:mobile});
      const errors=[],failed=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      page.on('requestfailed',r=>failed.push(r.url()+': '+r.failure()?.errorText));
      await page.goto(pathToFileURL(path.resolve('shapel-3d-standalone.html')).href);
      await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:30000});
      assert.match(await page.locator('#modelStatus').innerText(),/автомобиль и окружение загружены/);
      const environment = await page.evaluate(()=>window.SHAPEL_ENV_READY);assert.equal(environment.placements,76);assert.equal(environment.failures,0);
      assert.equal(await page.locator('#game canvas').count(),1);
      await page.locator('#start').click(); await page.locator('#introNext').click(); await page.locator('#introChoices button').first().click(); await page.locator('#introNext').click();
      await page.locator('#settingsBtn').click(); await page.locator('#choices button').nth(2).click();
      const before=JSON.parse(await page.evaluate(()=>localStorage.getItem('shapel-legend-save-v1')));
      if(mobile){
        const box=await page.locator('#joystick').boundingBox();const cdp=await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
        await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height*.2}]});
        await page.waitForTimeout(1800);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{await page.keyboard.down('w');await page.waitForTimeout(5000);await page.keyboard.up('w')}
      await page.locator('#pauseBtn').click();assert.equal(await page.locator('#modalTitle').innerText(),'Район подождёт');
      const after=JSON.parse(await page.evaluate(()=>localStorage.getItem('shapel-legend-save-v1')));
      assert(Math.hypot(after.x-before.x,after.z-before.z)>.05,'movement changed saved position');
      await page.locator('#modalBtn').click();await page.locator('#settingsBtn').click();assert.equal(await page.locator('#choices button').count(),6);
      await page.locator('#choices button').nth(2).click();assert.match(await page.locator('#toast').innerText(),/низкое/);
      await page.locator('#settingsBtn').click();await page.locator('#choices button').nth(5).click();assert.equal(await page.evaluate(()=>localStorage.getItem('shapel-audio-enabled')),'0');
      if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,mobile?'mobile.png':'desktop.png')});
      await page.reload();await page.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:30000});
      assert(await page.locator('#continue').isVisible());await page.locator('#continue').click();assert(await page.locator('#ui').isVisible());
      assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);console.log(`PASS ${mobile?'mobile emulation':'desktop'}: offline models, movement, pause, settings, save, reload; no page errors`);
      await page.close();
    }
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
