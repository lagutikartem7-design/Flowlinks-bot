// Offline standalone UI, real download/import/confirmation/backup, storage failure injection.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:900,height:650},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve('shapel-3d-standalone.html')).href,{timeout:120000});await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:180000});
 const key='shapel-legend-save-v1', backup=key+'-import-backup';
 const old={stage:3,inventory:['Колонка'],x:1,z:2,money:50,rep:2,introSeen:true};
 const incoming={stage:5,inventory:['Колонка','Кофе'],x:3,z:4,money:110,rep:5,introSeen:true};
 await page.evaluate(([k,b,s])=>{localStorage.setItem(k,JSON.stringify(s));localStorage.removeItem(b)},[key,backup,old]);
 const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
 const open=async()=>{await page.locator('#backupBtn').click();assert.equal(await page.locator('#modalTitle').innerText(),'Резервная копия')};
 const upload=async data=>{await open();await page.locator('#choices button').nth(1).click();await page.locator('#saveFile').setInputFiles({name:'save.json',mimeType:'application/json',buffer:Buffer.from(data)});};
 await open();const downloadPromise=page.waitForEvent('download');await page.locator('#choices button').first().click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'shapel-progress.json');await download.saveAs('.cache/portable-save-test.json');const exported=JSON.parse(fs.readFileSync('.cache/portable-save-test.json','utf8'));assert.equal(exported.state.stage,3);assert.equal(exported.format,'shapel-3d-save');await page.locator('#modalBtn').click();
 const envelope=JSON.stringify({format:'shapel-3d-save',version:1,state:incoming});const before=await raw();
 await upload('not json');await page.waitForFunction(()=>document.querySelector('#modalTitle').textContent==='Файл не принят');assert.equal(await raw(),before);await page.locator('#modalBtn').click();
 await upload(envelope);await page.waitForFunction(()=>document.querySelector('#modalTitle').textContent==='Проверка перед заменой');assert.match(await page.locator('#modalText').innerText(),/Этап: 5/);await page.locator('#choices button').nth(1).click();assert.equal(await raw(),before);
 await upload(envelope);await page.waitForFunction(()=>document.querySelector('#modalTitle').textContent==='Проверка перед заменой');
 await page.evaluate(()=>{window.__setItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.endsWith('-import-backup'))throw new DOMException('quota','QuotaExceededError');return window.__setItem.call(this,k,v)}});
 await page.locator('#choices button').first().click();assert.equal(await page.locator('#modalTitle').innerText(),'Замена не выполнена');assert.equal(await raw(),before);await page.evaluate(()=>{Storage.prototype.setItem=window.__setItem});await page.locator('#modalBtn').click();
 await upload(envelope);await page.waitForFunction(()=>document.querySelector('#modalTitle').textContent==='Проверка перед заменой');await page.locator('#choices button').first().click();assert.equal(await page.locator('#modalTitle').innerText(),'Сохранение перенесено');assert.equal(JSON.parse(await raw()).stage,5);assert.equal(await page.evaluate(k=>localStorage.getItem(k),backup),before);await page.locator('#modalBtn').click();assert(await page.locator('#continue').isVisible());
 await open();await page.locator('#choices button').nth(2).click();assert.equal(await page.locator('#modalTitle').innerText(),'Проверка перед заменой');await page.locator('#choices button').first().click();assert.equal(JSON.parse(await raw()).stage,3);assert.equal(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),backup)).stage,5);await page.locator('#modalBtn').click();
 await page.locator('#continue').click();await page.keyboard.down('w');await page.waitForTimeout(1800);await page.keyboard.up('w');
 // Set a distinct valid persisted position to check that export reads the live scene.
 await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.x=40;localStorage.setItem(k,JSON.stringify(s))},key);
 await page.locator('#settingsBtn').click();await page.locator('#choices button').last().click();
 const inGameDownload=page.waitForEvent('download');await page.locator('#choices button').first().click();const d=await inGameDownload;await d.saveAs('.cache/portable-save-live.json');
 const live=JSON.parse(fs.readFileSync('.cache/portable-save-live.json','utf8')).state;
 assert(Math.abs(live.x-40)>1,'export reads live position, not the injected persisted coordinate');
 assert.deepEqual(errors,[]);console.log('PASS offline UI: download, invalid import, cancel, quota failure, confirm, backup, recovery and live export');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
