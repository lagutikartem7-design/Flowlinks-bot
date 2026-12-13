
import "./style.css";

const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d", { alpha: false });
const $ = (id) => document.getElementById(id);
const ui = {
  menu:$("screen-menu"), hud:$("hud"), missionTitle:$("mission-title"), missionDesc:$("mission-desc"),
  missionIndex:$("mission-index"), progress:$("mission-progress"), nearby:$("nearby"),
  dialogue:$("dialogue"), speaker:$("speaker"), dialogueText:$("dialogue-text"), choices:$("dialogue-choices"),
  phone:$("phone-panel"), map:$("map-panel"), pause:$("pause-panel"), complete:$("complete-panel"), toast:$("toast")
};

const WORLD = { w: 1900, h: 1500 };
const player = { x: 950, y: 920, vx:0, vy:0, dir:0, speed:190, moving:false };
const camera = { x:0, y:0 };
const keys = new Set();
const touch = { x:0, y:0, sprint:false, interact:false };
let running = false, paused = false, dialogueActive = false, currentNpc = null;
let toastTimer = 0, last = performance.now(), saveTimer = 0;
let mission = 0, completed = false, mashaTrust = 0, derbanTrust = 0;
let dialogueQueue = null;
const SAVE_KEY = "shapel_gryaznulka_save_v2";

const colors = {
  grass:"#687b65", grass2:"#71836a", road:"#454b50", roadEdge:"#343b40",
  sidewalk:"#aaa99b", building:"#a99a82", roof:"#55565a", gold:"#e5ad61"
};

const buildings = [
  {x:270,y:170,w:210,h:170,c:"#b6a58d",name:"ЖИЛОЙ ДОМ"},
  {x:570,y:120,w:190,h:220,c:"#8e9da0",name:"ДОМ"},
  {x:1130,y:140,w:220,h:190,c:"#c0ad92",name:"ДОМ"},
  {x:1470,y:200,w:210,h:180,c:"#9d9a8b",name:"МАГАЗИН"},
  {x:250,y:590,w:210,h:190,c:"#a28f82",name:"ДОМ"},
  {x:1390,y:610,w:240,h:190,c:"#b3a68f",name:"КЛУБ «ОСКАР»",club:true},
  {x:160,y:1040,w:240,h:190,c:"#9da9a5",name:"ДОМ"},
  {x:560,y:1110,w:210,h:190,c:"#b8a58d",name:"ДОМ"},
  {x:1210,y:1110,w:200,h:190,c:"#a89c8a",name:"ДОМ"},
  {x:1530,y:1080,w:230,h:190,c:"#a69b8a",name:"МАСТЕРСКАЯ"}
];
const trees = [];
for(let i=0;i<42;i++){
  const x=70+(i*137)%1760, y=70+(i*223)%1360;
  if(!buildings.some(b=>x>b.x-45&&x<b.x+b.w+45&&y>b.y-45&&y<b.y+b.h+45) &&
     !(x>680&&x<1180&&y>500&&y<1000)) trees.push({x,y,r:18+(i%4)*3});
}
const park = {x:700,y:500,w:470,h:460};
const npcs = [
  {id:"derban",name:"ДЁРБАН",x:940,y:790,color:"#596c63",shirt:"#52665f",talked:false},
  {id:"masha",name:"МАША",x:1515,y:840,color:"#d5a28a",shirt:"#9d536d",talked:false},
  {id:"timoha",name:"ТИМОХА",x:915,y:570,color:"#c59a72",shirt:"#526f8a",talked:false}
];
const missions = [
  {title:"Найти Дёрбана",desc:"Он ждёт на центральной площади, недалеко от парка.",target:"derban",label:"Поговорить с Дёрбаном"},
  {title:"Добраться до «Оскара»",desc:"Дёрбан предложил зайти в клуб. Найди Машу у входа.",target:"masha",label:"Поговорить с Машей"},
  {title:"Заглянуть в парк",desc:"Тимоха ждёт возле центральной аллеи. Узнай, что нового в районе.",target:"timoha",label:"Поговорить с Тимохой"},
  {title:"Вернуться на площадь",desc:"Вернись к Дёрбану и расскажи, как прошёл день.",target:"derban",label:"Завершить разговор с Дёрбаном"}
];

function resize(){
  const dpr=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.floor(innerWidth*dpr); canvas.height=Math.floor(innerHeight*dpr);
  canvas.style.width=innerWidth+"px"; canvas.style.height=innerHeight+"px";
  ctx.setTransform(dpr,0,0,dpr,0,0);
}
addEventListener("resize",resize); resize();

function roundedRect(c,x,y,w,h,r,fill,stroke){
  c.beginPath(); c.roundRect(x,y,w,h,r);
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=1;c.stroke();}
}
function drawGround(){
  ctx.fillStyle=colors.grass;ctx.fillRect(0,0,WORLD.w,WORLD.h);
  for(let y=0;y<WORLD.h;y+=64) for(let x=0;x<WORLD.w;x+=64){
    if(((x/64+y/64)%3)===0){ctx.fillStyle="#ffffff08";ctx.fillRect(x,y,64,64);}
  }
  // Streets with curb and sidewalk.
  const roads=[{x:0,y:850,w:WORLD.w,h:180},{x:850,y:0,w:190,h:WORLD.h},{x:0,y:430,w:WORLD.w,h:110}];
  for(const r of roads){
    ctx.fillStyle=colors.roadEdge;ctx.fillRect(r.x,r.y,r.w,r.h);
    ctx.fillStyle=colors.sidewalk;ctx.fillRect(r.x,r.y+8,r.w,12);ctx.fillRect(r.x,r.y+r.h-20,r.w,12);
    ctx.fillStyle=colors.road;ctx.fillRect(r.x,r.y+20,r.w,r.h-40);
  }
  ctx.strokeStyle="#d8cda7";ctx.lineWidth=3;ctx.setLineDash([26,24]);
  ctx.beginPath();ctx.moveTo(0,940);ctx.lineTo(WORLD.w,940);ctx.moveTo(945,0);ctx.lineTo(945,WORLD.h);ctx.moveTo(0,485);ctx.lineTo(WORLD.w,485);ctx.stroke();ctx.setLineDash([]);
  // Park
  roundedRect(ctx,park.x,park.y,park.w,park.h,22,"#71866b","#d3c7a2");
  ctx.strokeStyle="#c9c19c";ctx.lineWidth=12;ctx.beginPath();ctx.moveTo(park.x+40,park.y+park.h/2);ctx.lineTo(park.x+park.w-40,park.y+park.h/2);ctx.moveTo(park.x+park.w/2,park.y+35);ctx.lineTo(park.x+park.w/2,park.y+park.h-35);ctx.stroke();
  ctx.fillStyle="#a6a17f";ctx.beginPath();ctx.ellipse(park.x+park.w/2,park.y+park.h/2,58,42,0,0,Math.PI*2);ctx.fill();
  for(let i=0;i<10;i++){const x=park.x+38+(i*83)%390,y=park.y+40+(i*127)%380;drawTree(x,y,17);}
  // Plaza
  ctx.fillStyle="#b8b2a1";ctx.fillRect(770,735,350,95);
  for(let i=0;i<6;i++){ctx.fillStyle="#c8c0ad";ctx.fillRect(790+i*54,747,35,70);}
  // Crossings
  ctx.fillStyle="#d7d1c1";for(let i=0;i<7;i++){ctx.fillRect(865+i*22,825,12,22);ctx.fillRect(865+i*22,1034,12,22);}
}
function drawTree(x,y,r){
  ctx.fillStyle="#0003";ctx.beginPath();ctx.ellipse(x+5,y+8,r*1.1,r*.55,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#644b37";ctx.fillRect(x-4,y-2,8,18);
  ctx.fillStyle="#365b43";ctx.beginPath();ctx.arc(x,y-7,r,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#55764f";ctx.beginPath();ctx.arc(x-r*.28,y-r*.22,r*.65,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#ffffff18";ctx.beginPath();ctx.arc(x-r*.25,y-r*.35,r*.28,0,Math.PI*2);ctx.fill();
}
function drawBuilding(b){
  const x=b.x,y=b.y,w=b.w,h=b.h;
  ctx.fillStyle="#0004";ctx.fillRect(x+12,y+15,w,h);
  ctx.fillStyle="#5a5550";ctx.fillRect(x-7,y-7,w+14,h+14);
  ctx.fillStyle=b.c;ctx.fillRect(x,y,w,h);
  ctx.fillStyle="#ffffff20";ctx.fillRect(x,y,w,8);
  ctx.fillStyle=colors.roof;ctx.beginPath();ctx.moveTo(x-12,y+5);ctx.lineTo(x+w/2,y-35);ctx.lineTo(x+w+12,y+5);ctx.closePath();ctx.fill();
  for(let yy=y+32;yy<y+h-20;yy+=48) for(let xx=x+22;xx<x+w-15;xx+=48){
    ctx.fillStyle="#354954";ctx.fillRect(xx,yy,25,29);
    ctx.fillStyle="#c7b58c";ctx.fillRect(xx+3,yy+3,19,23);
    ctx.fillStyle="#ffffff55";ctx.fillRect(xx+4,yy+4,4,20);
  }
  ctx.fillStyle="#4a3329";ctx.fillRect(x+w/2-17,y+h-48,34,48);
  ctx.fillStyle="#d2c2a3";ctx.fillRect(x+w/2-21,y+h-52,42,5);
  if(b.club){
    ctx.fillStyle="#20232c";ctx.fillRect(x+20,y+15,w-40,30);
    ctx.fillStyle="#e9b86c";ctx.font="bold 17px Oswald, sans-serif";ctx.textAlign="center";ctx.fillText("О С К А Р",x+w/2,y+37);
    ctx.fillStyle="#e9b86c55";ctx.fillRect(x+20,y+48,w-40,3);
  }
  ctx.fillStyle="#fff";ctx.font="800 9px Manrope";ctx.textAlign="center";ctx.fillStyle="#fff9";ctx.fillText(b.name,x+w/2,y+h+16);
}
function drawPerson(p,isPlayer=false){
  const x=p.x,y=p.y;
  ctx.fillStyle="#0004";ctx.beginPath();ctx.ellipse(x,y+13,17,8,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle="#242d35";ctx.fillRect(x-10,y-2,8,17);ctx.fillRect(x+2,y-2,8,17);
  ctx.fillStyle=p.shirt||"#334d6b";ctx.beginPath();ctx.roundRect(x-15,y-31,30,34,7);ctx.fill();
  ctx.fillStyle="#d9aa87";ctx.beginPath();ctx.arc(x,y-42,11,0,Math.PI*2);ctx.fill();
  ctx.fillStyle=isPlayer?"#242a31":"#4a352e";ctx.beginPath();ctx.arc(x,y-47,11,Math.PI,Math.PI*2);ctx.fill();
  if(isPlayer){ctx.fillStyle="#e5ad61";ctx.fillRect(x-10,y-54,20,4);}
  else{
    ctx.fillStyle="#f1e7d6";ctx.font="800 9px Manrope";ctx.textAlign="center";ctx.fillText(p.name,x,y-64);
    if(currentNpc===p){ctx.fillStyle="#e5ad61";ctx.beginPath();ctx.moveTo(x,y-77);ctx.lineTo(x-5,y-85);ctx.lineTo(x+5,y-85);ctx.fill();}
  }
}
function drawWorld(){
  ctx.save();ctx.translate(-camera.x,-camera.y);
  drawGround();
  for(const t of trees)drawTree(t.x,t.y,t.r);
  for(const b of buildings)drawBuilding(b);
  // benches and street lamps
  for(let i=0;i<5;i++){
    const x=park.x+75+i*78,y=park.y+park.h/2+40;
    ctx.fillStyle="#72533d";ctx.fillRect(x-13,y,26,5);ctx.fillRect(x-10,y+5,3,9);ctx.fillRect(x+7,y+5,3,9);
  }
  for(const n of npcs)drawPerson(n);
  drawPerson(player,true);
  // target beacon
  const target=completed?null:npcs.find(n=>n.id===missions[mission].target);
  if(target){
    const pulse=.5+.5*Math.sin(performance.now()/300);
    ctx.strokeStyle=`rgba(229,173,97,${.35+pulse*.45})`;ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(target.x,target.y-15,25+pulse*8,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
}
function render(){
  ctx.clearRect(0,0,innerWidth,innerHeight);
  drawWorld();
  // Subtle vignette
  const g=ctx.createRadialGradient(innerWidth/2,innerHeight/2,Math.min(innerWidth,innerHeight)*.2,innerWidth/2,innerHeight/2,Math.max(innerWidth,innerHeight)*.75);
  g.addColorStop(0,"#0000");g.addColorStop(1,"#08101855");ctx.fillStyle=g;ctx.fillRect(0,0,innerWidth,innerHeight);
}
function updateCamera(){
  camera.x=Math.max(0,Math.min(WORLD.w-innerWidth,player.x-innerWidth/2));
  camera.y=Math.max(0,Math.min(WORLD.h-innerHeight,player.y-innerHeight/2));
}
function rectsOverlap(x,y,r,b){
  return buildings.some(o=>x+r>o.x-8&&x-r<o.x+o.w+8&&y+r>o.y-10&&y-r<o.y+o.h+10);
}
function movePlayer(dx,dy,dt){
  const len=Math.hypot(dx,dy);if(len>1){dx/=len;dy/=len;}
  const speed=touch.sprint||keys.has("ShiftLeft")||keys.has("ShiftRight")?275:190;
  const nx=player.x+dx*speed*dt,ny=player.y+dy*speed*dt;
  if(!rectsOverlap(nx,player.y,10,9))player.x=nx;
  if(!rectsOverlap(player.x,ny,10,9))player.y=ny;
  player.x=Math.max(24,Math.min(WORLD.w-24,player.x));player.y=Math.max(24,Math.min(WORLD.h-24,player.y));
  player.moving=len>.08;
  if(player.moving)player.dir=Math.atan2(dy,dx);
}
function nearestNpc(){
  let best=null,dist=Infinity;
  for(const n of npcs){const d=Math.hypot(player.x-n.x,player.y-n.y);if(d<dist){dist=d;best=n;}}
  return dist<75?best:null;
}
function updateMissionUI(){
  if(completed){ui.missionTitle.textContent="Пролог завершён";ui.missionDesc.textContent="Исследуй район и поговори с жителями.";ui.missionIndex.textContent="04 / 04";ui.progress.style.width="100%";return;}
  const m=missions[mission];
  ui.missionTitle.textContent=m.title;ui.missionDesc.textContent=m.desc;
  ui.missionIndex.textContent=`0${mission+1} / 0${missions.length}`;
  ui.progress.style.width=`${mission/missions.length*100}%`;
}
function showToast(msg){
  ui.toast.textContent=msg;ui.toast.classList.remove("hidden");toastTimer=2.4;
}
function beginDialogue(npc){
  dialogueActive=true;currentNpc=npc;ui.dialogue.classList.remove("hidden");
  const scripts={
    derban:[
      {text:"ШАПЕЛЬ, вот ты где. Добро пожаловать в Грязнульку. Есть небольшое дело: заглянем в клуб «Оскар».",choices:[
        {text:"«Веди. Только без секретных операций на ровном месте.»",effect:2,next:1},
        {text:"«Я уже начинаю подозревать, что это не просто прогулка.»",effect:1,next:1}
      ]},
      {text:"Отлично. Маша будет там. По дороге осмотрись — город небольшой, но историй хватает.",choices:[
        {text:"«Понял. Встречаемся у входа.»",effect:1,next:null}
      ]}
    ],
    masha:[
      {text:"О, это ты — Шапель? Дёрбан успел рассказать о тебе больше, чем я хотела знать. Добро пожаловать в «Оскар».",choices:[
        {text:"«Надеюсь, он хотя бы не преувеличил мои опоздания.»",effect:2,next:null},
        {text:"«Я пришёл познакомиться, а не проводить допрос.»",effect:3,next:null},
        {text:"«Клуб выглядит уютно. Часто здесь собираетесь?»",effect:2,next:null}
      ]}
    ],
    timoha:[
      {text:"Здорово, Шапель! В парке наконец-то стало спокойно. Если будешь гулять — обрати внимание на старую беседку.",choices:[
        {text:"«Спасибо, загляну. Хорошего дня!»",effect:1,next:null},
        {text:"«Есть новости от ребят?»",effect:2,next:null}
      ]}
    ]
  };
  const after={derban:"Мы прошли этот день вместе. Отдохнём, прежде чем строить новый план.",masha:"Привет, Шапель. Спасибо за разговор — ещё увидимся у клуба.",timoha:"Район по-прежнему здесь. Хорошей прогулки!"};
  dialogueQueue={npc,steps:completed?[{text:after[npc.id],choices:[{text:"До встречи!",effect:0,next:null}]}]:scripts[npc.id],step:0};
  showDialogueStep();
}
function showDialogueStep(){
  const step=dialogueQueue.steps[dialogueQueue.step];
  ui.speaker.textContent=dialogueQueue.npc.name;ui.dialogueText.textContent=step.text;ui.choices.innerHTML="";
  for(const c of step.choices){
    const b=document.createElement("button");b.className="choice";b.textContent=c.text;
    b.addEventListener("click",()=>chooseDialogue(c));ui.choices.append(b);
  }
}
function chooseDialogue(choice){
  if(dialogueQueue.npc.id==="derban")derbanTrust+=choice.effect;
  if(dialogueQueue.npc.id==="masha")mashaTrust+=choice.effect;
  const next=choice.next;
  if(next!==null){dialogueQueue.step=next;showDialogueStep();return;}
  const id=dialogueQueue.npc.id;dialogueActive=false;ui.dialogue.classList.add("hidden");
  dialogueQueue=null;
  const expected=missions[mission].target;
  if(!completed&&id===expected){
    npcs.find(n=>n.id===id).talked=true;
    mission++;
    if(mission>=missions.length){mission=missions.length-1;completed=true;ui.complete.classList.remove("hidden");}
    else showToast("ЗАДАНИЕ ОБНОВЛЕНО");
    updateMissionUI();saveGame();
  }else showToast("РАЗГОВОР ЗАВЕРШЁН");
}
function interact(){
  if(!running||paused||dialogueActive||!ui.complete.classList.contains("hidden")||!ui.phone.classList.contains("hidden")||!ui.map.classList.contains("hidden"))return;
  const npc=nearestNpc();
  if(!npc){showToast("РЯДОМ НИКОГО НЕТ");return;}
  if(!completed&&npc.id!==missions[mission].target){showToast("СЕЙЧАС ЛУЧШЕ ВЫПОЛНИТЬ ТЕКУЩЕЕ ЗАДАНИЕ");return;}
  beginDialogue(npc);
}
function saveGame(){
  const data={version:2,player:{x:player.x,y:player.y},mission,completed,derbanTrust,mashaTrust,npcs:npcs.map(n=>({id:n.id,talked:n.talked}))};
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(data));showToast("ИГРА СОХРАНЕНА");}catch{showToast("НЕ УДАЛОСЬ СОХРАНИТЬ ИГРУ");}
}
function loadGame(){
  try{
    const d=JSON.parse(localStorage.getItem(SAVE_KEY)||"null");if(!d||d.version!==2)return false;
    if(!d.player||!Number.isFinite(d.player.x)||!Number.isFinite(d.player.y)||!Number.isInteger(d.mission))return false;
    player.x=Math.max(24,Math.min(WORLD.w-24,d.player.x));player.y=Math.max(24,Math.min(WORLD.h-24,d.player.y));mission=Math.max(0,Math.min(d.mission,missions.length-1));completed=d.completed===true;
    derbanTrust=Number.isFinite(d.derbanTrust)?Math.max(0,Math.min(100,d.derbanTrust)):0;mashaTrust=Number.isFinite(d.mashaTrust)?Math.max(0,Math.min(100,d.mashaTrust)):0;
    for(const n of Array.isArray(d.npcs)?d.npcs:[]){const found=npcs.find(x=>x.id===n.id);if(found)found.talked=!!n.talked;}
    updateMissionUI();return true;
  }catch{return false;}
}
function startGame(continueGame=false){
  keys.clear();touch.x=touch.y=0;touch.sprint=false;dialogueActive=false;dialogueQueue=null;ui.dialogue.classList.add("hidden");ui.complete.classList.add("hidden");setPanel(null);
  if(!continueGame){player.x=950;player.y=920;mission=0;completed=false;derbanTrust=0;mashaTrust=0;npcs.forEach(n=>n.talked=false);silentSave();}
  else if(!loadGame())showToast("СОХРАНЕНИЕ НЕ НАЙДЕНО — НОВАЯ ИГРА");
  ui.menu.classList.add("hidden");ui.hud.classList.remove("hidden");running=true;paused=false;updateMissionUI();last=performance.now();
}
function setPanel(panel){
  for(const p of [ui.phone,ui.map,ui.pause])p.classList.add("hidden");
  if(panel)panel.classList.remove("hidden");
}
function drawMiniMap(){
  const c=$("mini-map"),m=c.getContext("2d");m.clearRect(0,0,c.width,c.height);
  m.fillStyle="#687b65";m.fillRect(0,0,c.width,c.height);
  const sx=c.width/WORLD.w,sy=c.height/WORLD.h;
  m.fillStyle="#444b51";m.fillRect(0,850*sy,c.width,180*sy);m.fillRect(850*sx,0,190*sx,c.height);m.fillRect(0,430*sy,c.width,110*sy);
  m.fillStyle="#71866b";m.fillRect(park.x*sx,park.y*sy,park.w*sx,park.h*sy);
  for(const b of buildings){m.fillStyle=b.club?"#d3a05d":"#a6a08f";m.fillRect(b.x*sx,b.y*sy,b.w*sx,b.h*sy);}
  for(const n of npcs){m.fillStyle="#d6d4c8";m.beginPath();m.arc(n.x*sx,n.y*sy,5,0,Math.PI*2);m.fill();}
  const target=completed?null:npcs.find(n=>n.id===missions[mission].target);
  if(target){m.fillStyle="#f4c578";m.beginPath();m.arc(target.x*sx,target.y*sy,10,0,Math.PI*2);m.fill();}
  m.fillStyle="#65c6e8";m.beginPath();m.arc(player.x*sx,player.y*sy,7,0,Math.PI*2);m.fill();
}
function tick(now){
  requestAnimationFrame(tick);
  const dt=Math.min(.04,(now-last)/1000);last=now;
  if(running&&!paused&&!dialogueActive&&ui.complete.classList.contains("hidden")&&ui.phone.classList.contains("hidden")&&ui.map.classList.contains("hidden")){
    let dx=Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft"))+touch.x;
    let dy=Number(keys.has("KeyS")||keys.has("ArrowDown"))-Number(keys.has("KeyW")||keys.has("ArrowUp"))+touch.y;
    movePlayer(dx,dy,dt);
    const n=nearestNpc();currentNpc=n;
    if(n){ui.nearby.classList.remove("hidden");ui.nearby.textContent=`E · ПОГОВОРИТЬ: ${n.name}`;}
    else ui.nearby.classList.add("hidden");
    updateCamera();
    saveTimer+=dt;if(saveTimer>18){saveTimer=0;silentSave();}
  }
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)ui.toast.classList.add("hidden");}
  render();
}
function silentSave(){
  try{localStorage.setItem(SAVE_KEY,JSON.stringify({version:2,player:{x:player.x,y:player.y},mission,completed,derbanTrust,mashaTrust,npcs:npcs.map(n=>({id:n.id,talked:n.talked}))}));}catch{}
}

$("start-button").addEventListener("click",()=>startGame(false));
$("continue-button").addEventListener("click",()=>startGame(true));
$("interact-button").addEventListener("pointerdown",e=>{e.preventDefault();interact();});
$("phone-button").addEventListener("click",()=>setPanel(ui.phone.classList.contains("hidden")?ui.phone:null));
$("map-button").addEventListener("click",()=>{drawMiniMap();setPanel(ui.map.classList.contains("hidden")?ui.map:null);});
$("pause-button").addEventListener("click",()=>{if(dialogueActive||!ui.complete.classList.contains("hidden"))return;keys.clear();touch.x=touch.y=0;touch.sprint=false;setPanel(null);paused=true;ui.pause.classList.remove("hidden");silentSave();});
$("resume-button").addEventListener("click",()=>{paused=false;ui.pause.classList.add("hidden");});
$("restart-button").addEventListener("click",()=>{ui.pause.classList.add("hidden");startGame(false);});
$("menu-button").addEventListener("click",()=>{silentSave();keys.clear();touch.x=touch.y=0;touch.sprint=false;setPanel(null);paused=false;running=false;ui.pause.classList.add("hidden");ui.hud.classList.add("hidden");ui.menu.classList.remove("hidden");});
$("complete-close").addEventListener("click",()=>ui.complete.classList.add("hidden"));
$("save-button").addEventListener("click",saveGame);
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.close).classList.add("hidden")));
$("sprint-button").addEventListener("pointerdown",()=>touch.sprint=true);
["pointerup","pointercancel","pointerleave"].forEach(ev=>$("sprint-button").addEventListener(ev,()=>touch.sprint=false));
addEventListener("keydown",e=>{
  keys.add(e.code);
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();
  if(e.code==="KeyE"&&!e.repeat&&running&&!paused)interact();
  if(e.code==="Escape"&&running&&!dialogueActive&&ui.complete.classList.contains("hidden")){keys.clear();touch.x=touch.y=0;touch.sprint=false;setPanel(null);paused=!paused;ui.pause.classList.toggle("hidden",!paused);if(paused)silentSave();}
  if(e.code==="KeyM"&&running&&!paused&&!dialogueActive){drawMiniMap();ui.map.classList.toggle("hidden");}
  if(e.code==="KeyP"&&running&&!paused&&!dialogueActive)ui.phone.classList.toggle("hidden");
});
addEventListener("keyup",e=>keys.delete(e.code));
const joystick=$("joystick"),knob=$("stick-knob");let pointer=null;
function updateStick(e){
  const r=joystick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  let dx=e.clientX-cx,dy=e.clientY-cy;const max=42,len=Math.hypot(dx,dy),scale=Math.min(1,max/(len||1));
  dx*=scale;dy*=scale;touch.x=dx/max;touch.y=dy/max;knob.style.transform=`translate(${dx}px,${dy}px)`;
}
joystick.addEventListener("pointerdown",e=>{pointer=e.pointerId;joystick.setPointerCapture(pointer);updateStick(e);});
joystick.addEventListener("pointermove",e=>{if(pointer===e.pointerId)updateStick(e);});
function releaseStick(e){if(pointer!==e.pointerId)return;pointer=null;touch.x=0;touch.y=0;knob.style.transform="translate(0,0)";}
joystick.addEventListener("pointerup",releaseStick);joystick.addEventListener("pointercancel",releaseStick);joystick.addEventListener("lostpointercapture",releaseStick);
addEventListener("blur",()=>{keys.clear();touch.x=touch.y=0;touch.sprint=false;knob.style.transform="translate(0,0)";if(running)silentSave()});
document.addEventListener("visibilitychange",()=>{if(document.hidden&&running){keys.clear();touch.x=touch.y=0;touch.sprint=false;knob.style.transform="translate(0,0)";silentSave();}});

updateMissionUI();requestAnimationFrame(tick);
