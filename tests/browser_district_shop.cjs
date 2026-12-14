// Seeded legacy save near the seller; does not test navigating to the shop.
const {chromium}=require(process.env.PLAYWRIGHT_CORE_PATH||'playwright-core'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--no-zygote','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});try{
 const p=await b.newPage({viewport:{width:1000,height:700}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(process.env.SHAPEL_TEST_URL||'http://127.0.0.1:8090/');await p.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:90000});
 await p.evaluate(()=>localStorage.setItem('shapel-legend-save-v1',JSON.stringify({stage:7,x:12,z:12,inventory:[],money:35,rep:0,delivery:0,carX:-13,carZ:5})));await p.reload({timeout:90000});await p.waitForFunction(()=>!document.querySelector('#continue').disabled,null,{timeout:90000});await p.locator('#continue').click();
 const shop=async()=>{await p.keyboard.press('e');await p.getByRole('button',{name:'Магазин',exact:true}).click()};
 const data=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('shapel-legend-save-v1')));
 await shop();await p.getByRole('button',{name:/Куртка района/}).click();assert.match(await p.locator('#toast').innerText(),/Не хватает/);assert.equal((await data()).money,35);
 await shop();await p.getByRole('button',{name:/Кроссовки/}).click();let s=await data();assert.equal(s.money,5);assert.deepEqual(s.owned,['Кроссовки']);assert(s.inventory.includes('Кроссовки'));
 await shop();await p.getByRole('button',{name:/Кроссовки/}).click();assert.match(await p.locator('#toast').innerText(),/уже у тебя/);assert.equal((await data()).money,5);
 await p.reload({timeout:90000});await p.locator('#continue').click();await shop();assert.match(await p.getByRole('button',{name:/Кроссовки/}).innerText(),/куплены/);await p.getByRole('button',{name:'Назад',exact:true}).click();
 await p.keyboard.press('e');await p.getByRole('button',{name:'Доставка',exact:true}).click();await p.getByRole('button',{name:'Взять заказ',exact:true}).click();assert.equal((await data()).delivery,1);
 await p.evaluate(()=>{let s=JSON.parse(localStorage.getItem('shapel-legend-save-v1'));s.money=20;localStorage.setItem('shapel-legend-save-v1',JSON.stringify(s))});await p.reload({timeout:90000});await p.locator('#continue').click();await shop();await p.getByRole('button',{name:/Кофе/}).click();s=await data();assert.equal(s.money,12);assert.equal(s.coffeeCount,1);assert(s.inventory.includes('Кофе'));
 assert.deepEqual(errors,[]);console.log('PASS shop purchase, insufficient funds, duplicate guard, legacy save/reload and delivery access; seeded browser emulation');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
