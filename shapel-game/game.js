'use strict';
(()=>{
 const $=id=>document.getElementById(id), canvas=$('game'), c=canvas.getContext('2d'), W=1600,H=900;
 const bg=new Image();bg.src='assets/district.png';
 const sprites={};for(const name of ['hero','granny','boss']){sprites[name]=new Image();sprites[name].src='assets/'+name+'.png'}
 const initial=()=>({x:240,y:650,angle:0,peas:0,mushrooms:0,hp:100,gas:0,dirt:0,score:0,stage:0,bossHp:3,taken:[],won:false});
 let g=initial(), keys={}, joy={x:0,y:0}, live=false, modal=false, last=0, tick=0, hit=0,dashCooldown=0,rapCooldown=0,mudCooldown=0,bossCooldown=0,particles=[],toastTimer=0, projectiles=[], bossAttack=120, viewX=0,viewY=0;
 const granny={x:330,y:290,stun:0}, boss={x:1370,y:220,stun:0}, fountain={x:740,y:720};
 const obstacles=[{x:570,y:465,r:35},{x:1025,y:675,r:32},{x:1130,y:235,r:35}];
 const mud=[{x:470,y:610,r:70},{x:930,y:390,r:80},{x:1210,y:650,r:70}];
 const items=[{id:0,x:440,y:360,type:'pea'},{id:1,x:790,y:530,type:'pea'},{id:2,x:1240,y:330,type:'pea'},{id:3,x:660,y:300,type:'mush'},{id:4,x:1110,y:550,type:'mush'},{id:5,x:280,y:480,type:'mush'},{id:6,x:990,y:190,type:'mush'},{id:7,x:1430,y:620,type:'pea'}];
 let vw=1,vh=1,scale=1,ox=0,oy=0;const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function resize(){const d=Math.min(devicePixelRatio||1,2);vw=innerWidth;vh=innerHeight;canvas.width=Math.floor(vw*d);canvas.height=Math.floor(vh*d);c.setTransform(d,0,0,d,0,0);scale=Math.max(vw/W,vh/H);ox=0;oy=0}addEventListener('resize',resize);resize();
 function hud(){$('peas').textContent=Math.min(g.peas,3);$('mushrooms').textContent=g.mushrooms;$('score').textContent=g.score;for(const [id,v] of [['hp',g.hp],['gas',g.gas],['dirt',g.dirt]]){$(id+'Num').textContent=Math.round(v);$(id+'Bar').style.width=v+'%'}$('objective').textContent=['Собери 3 банки горошка','Поговори с бабулей','Победи Мороза: '+g.bossHp+' ♥','Район спасён!'][g.stage]}
 function toast(t){$('toast').textContent=t;$('toast').classList.remove('hide');toastTimer=180}
 function particlesAt(x,y,color,n=18){for(let i=0;i<n;i++){let a=Math.random()*6.3,v=1+Math.random()*5;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:35+Math.random()*25,color})}}
 function ellipse(x,y,rx,ry,col){c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()}
 function round(x,y,w,h,r,col){c.fillStyle=col;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function text(t,x,y,size=20,color='#fff',align='center'){c.font='900 '+size+'px system-ui, sans-serif';c.textAlign=align;c.fillStyle='#07150ed9';c.fillText(t,x+2,y+3);c.fillStyle=color;c.fillText(t,x,y)}
 function person(x,y,type,phase){
   c.save();c.translate(x,y);ellipse(0,24,36,12,'#04130c88');
   const img=sprites[type], h=type==='hero'?145:150, w=type==='granny'?108:95;
   const bounce=Math.sin(phase*.12)*(type==='hero'?3:1.5);
   if(img.complete&&img.naturalWidth){c.translate(0,bounce);if(type==='hero'&&Math.cos(g.angle)<-.15)c.scale(-1,1);c.drawImage(img,-w/2,-h+30,w,h)}
   else {round(-22,-45,44,70,14,type==='hero'?'#63874b':type==='granny'?'#925075':'#426e9c');ellipse(0,-55,18,18,'#edc09b')}
   if(type==='hero'&&g.mushrooms){ellipse(34+Math.min(g.mushrooms,5)*2,-80,8+Math.min(g.mushrooms,5)*2,5,'#e9ad85')}
   c.restore();
 }
 function label(t,x,y,color='#e9f4d8'){c.font='bold 15px system-ui';let width=c.measureText(t).width+22;round(x-width/2,y-22,width,27,8,'#10251ce5');text(t,x,y-3,15,color)}
 function draw(){c.clearRect(0,0,vw,vh);c.fillStyle='#182e24';c.fillRect(0,0,vw,vh);c.save();viewX=clamp(g.x-vw/scale/2,0,Math.max(0,W-vw/scale));viewY=clamp(g.y-vh/scale/2,0,Math.max(0,H-vh/scale));c.translate(-viewX*scale,-viewY*scale);c.scale(scale,scale);if(bg.complete&&bg.naturalWidth)c.drawImage(bg,0,0,W,H);else{c.fillStyle='#435b49';c.fillRect(0,0,W,H)}c.fillStyle='#12261e50';c.fillRect(0,0,W,H);
 // Ground features, barriers and moving projectiles.
 for(const o of obstacles){ellipse(o.x,o.y+18,43,13,'#07180ead');round(o.x-28,o.y-30,56,49,9,'#8d6039');round(o.x-28,o.y-22,56,7,2,'#d7a862');round(o.x-28,o.y+4,56,7,2,'#d7a862');text('!',o.x,o.y+4,27,'#ffe9a2')}
 for(const p of projectiles){ellipse(p.x,p.y,18,18,'#c2f8ff70');ellipse(p.x,p.y,10,10,'#e5fdff');}
 if(g.stage===2){c.strokeStyle='#b9f5ff66';c.lineWidth=4;c.beginPath();c.arc(boss.x,boss.y,65+Math.sin(tick*.06)*4,0,Math.PI*2);c.stroke()}

 for(const p of mud){ellipse(p.x,p.y,p.r,p.r*.45,'#493323be');ellipse(p.x-p.r*.2,p.y-p.r*.08,p.r*.45,p.r*.13,'#b395604d')}
 ellipse(fountain.x,fountain.y+12,38,13,'#0a191699');ellipse(fountain.x,fountain.y,31,14,'#66b8bc');round(fountain.x-5,fountain.y-35,10,32,4,'#b9f6f2');text('🚿',fountain.x,fountain.y-38,29);
 for(const i of items){if(g.taken.includes(i.id))continue;let pulse=1+Math.sin(tick*.07+i.id)*.12;ellipse(i.x,i.y+24,22,9,'#061b1299');ellipse(i.x,i.y,32*pulse,32*pulse,i.type==='pea'?'#c5f75a45':'#ffb35c45');c.textAlign='center';c.font='38px system-ui';c.fillText(i.type==='pea'?'🥫':'🍄',i.x,i.y+12);}
 for(const p of particles){c.globalAlpha=Math.max(0,Math.min(1,p.life/20));ellipse(p.x,p.y,5,5,p.color)}c.globalAlpha=1;
 person(granny.x,granny.y,'granny',tick);label(granny.stun>0?'БАБУЛЯ · ОГЛУШЕНА':'БАБУЛЯ',granny.x,granny.y-130,'#ffe1ab');person(boss.x,boss.y,'boss',tick);label(g.stage===2?'МОРОЗ · '+g.bossHp+' ♥':'МОРОЗ',boss.x,boss.y-130,'#ccf4ff');person(g.x,g.y,'hero',tick);label('ШАПЕЛЬ',g.x,g.y-130,'#cfff85');
 if(g.stage<3){let target=g.stage===0?items.filter(i=>i.type==='pea'&&!g.taken.includes(i.id)).sort((a,b)=>dist(g,a)-dist(g,b))[0]:g.stage===1?granny:boss;
 if(target&&dist(g,target)>110){let a=Math.atan2(target.y-g.y,target.x-g.x);c.save();c.translate(g.x+Math.cos(a)*70,g.y+Math.sin(a)*70);c.rotate(a);c.fillStyle='#d7ff66';c.beginPath();c.moveTo(17,0);c.lineTo(-6,-9);c.lineTo(-6,9);c.closePath();c.fill();c.restore()}}

 c.restore();}
 function nearby(){let best=items.filter(i=>!g.taken.includes(i.id)).sort((a,b)=>dist(g,a)-dist(g,b))[0];if(best&&dist(g,best)<85)return {kind:'item',item:best,text:'✦ ЗАБРАТЬ '+(best.type==='pea'?'ГОРОШЕК':'ГРИБ')};if(dist(g,fountain)<100&&g.dirt>0)return{kind:'wash',text:'✦ ОТМЫТЬСЯ'};if(dist(g,granny)<100&&g.stage===1)return{kind:'granny',text:'✦ ПОГОВОРИТЬ С БАБУЛЕЙ'};if(dist(g,boss)<110&&g.stage===2)return{kind:'boss',text:'✦ АТАКОВАТЬ МОРОЗА'};return null}
 function dialog(icon,label,title,message,cb){modal=true;$('dialogIcon').textContent=icon;$('dialogLabel').textContent=label;$('dialogTitle').textContent=title;$('dialogText').textContent=message;$('dialog').classList.remove('hide');$('dialogButton').onclick=()=>{$('dialog').classList.add('hide');modal=false;last=0;if(cb)cb()}}
 function interact(){if(!live||modal)return;const n=nearby();if(!n){toast('Подойди к предмету, бабуле или фонтану!');return}if(n.kind==='item'){let i=n.item;g.taken.push(i.id);g.score+=10;particlesAt(i.x,i.y,i.type==='pea'?'#b9ff64':'#ffc687');if(i.type==='pea'){g.peas++;g.gas=clamp(g.gas+28,0,100);toast('🥫 Горошек найден. План надёжный, как пакет из пятёрочки.')}else{g.mushrooms++;toast('🍄 Шампиньон! Нос опять получил повышение.')}if(g.peas>=3&&g.stage===0){g.stage=1;dialog('🧹','МИССИЯ 1 ВЫПОЛНЕНА','Горошек нашёлся!','А вот и бабуля. Подойди к ней — кажется, она знает, где Мороз.') }}else if(n.kind==='wash'){g.dirt=0;g.score+=10;toast('🚿 Чист как дневник после каникул!')}else if(n.kind==='granny'){g.stage=2;granny.stun=180;g.score+=30;dialog('🧹','БАБУЛЯ У ПОДЪЕЗДА','Ну здравствуй, стратег!','Мороз ждёт справа вверху. Уворачивайся от снежков и нажимай действие рядом с ним!')}else if(n.kind==='boss'){if(bossCooldown>0){toast('❄️ Мороз защищается. Подожди секунду!');return}bossCooldown=75;boss.stun=40;g.bossHp--;g.score+=30;particlesAt(boss.x,boss.y,'#b8efff',35);if(g.bossHp<=0){g.stage=3;g.won=true;dialog('🏆','МИССИЯ ВЫПОЛНЕНА','Район спасён!','Мороз повержен. Горошек найден. Репутация Шапеля — под вопросом. Счёт: '+g.score,()=>{live=false;$('hud').classList.add('hide');$('screen').classList.remove('hide');$('play').textContent='ИГРАТЬ ЕЩЁ ↗'})}else toast('❄️ Удар! У Мороза осталось '+g.bossHp+' ♥')}hud()}
 function dash(){if(!live||modal)return;if(dashCooldown>0)return;if(g.gas<20){toast('💨 Нужно 20 давления! Ищи горошек.');return}g.gas-=20;particlesAt(g.x,g.y,'#b4f750',35);g.x=clamp(g.x+Math.cos(g.angle)*145,40,W-40);g.y=clamp(g.y+Math.sin(g.angle)*145,70,H-40);dashCooldown=60;g.score+=5;toast('💨 Реактивный Шапель!');hud()}
 function rap(){if(!live||modal)return;if(rapCooldown>0){toast('🎤 Мегафон остывает!');return}rapCooldown=300;granny.stun=200;particlesAt(g.x,g.y,'#f6d35b',20);g.score+=5;toast('🎤 «Я шёл за горохом — вернулся с успехом!»');hud()}
 function hurt(amount){if(hit>0)return;g.hp=clamp(g.hp-amount,0,100);hit=100;particlesAt(g.x,g.y,'#ffae76');toast('🧹 Ай! План не учитывал веник.');if(!g.hp){g.hp=100;g.dirt=0;g.x=240;g.y=650;granny.x=330;granny.y=290;dialog('🚑','БОЛЬНИЦА У ПОДЪЕЗДА','Почти получилось','Шапель очнулся у подъезда. Прогресс сохранён — попробуй ещё раз!')}hud()}
 function frame(now){let dt=last?Math.min((now-last)/16.67,2):1;last=now;if(live&&!modal&&!g.won){tick+=dt;let dx=(keys.d||keys.ArrowRight?1:0)-(keys.a||keys.ArrowLeft?1:0)+joy.x,dy=(keys.s||keys.ArrowDown?1:0)-(keys.w||keys.ArrowUp?1:0)+joy.y;let len=Math.hypot(dx,dy);if(len>.1){let speed=(g.dirt>=60?2.6:4)*dt;let nx=clamp(g.x+dx/len*speed,35,W-35),ny=clamp(g.y+dy/len*speed,70,H-35);if(!obstacles.some(o=>Math.hypot(nx-o.x,g.y-o.y)<o.r+16))g.x=nx;if(!obstacles.some(o=>Math.hypot(g.x-o.x,ny-o.y)<o.r+16))g.y=ny;g.angle=Math.atan2(dy,dx);if(Math.random()<.08)particlesAt(g.x,g.y+25,'#d8e6bc',1)}for(const obj of [granny,boss])obj.stun=Math.max(0,obj.stun-dt);hit=Math.max(0,hit-dt);dashCooldown=Math.max(0,dashCooldown-dt);rapCooldown=Math.max(0,rapCooldown-dt);mudCooldown=Math.max(0,mudCooldown-dt);bossCooldown=Math.max(0,bossCooldown-dt);
 if(!mudCooldown&&mud.some(m=>dist(g,m)<m.r*.7)){g.dirt=clamp(g.dirt+25,0,100);mudCooldown=150;particlesAt(g.x,g.y,'#a47b50');toast(g.dirt>=60?'💩 Шапель замедлился. Ищи душ!':'💦 Шлёп! Лужа выиграла.');hud()}
 if(g.stage>=1&&!granny.stun){let d=dist(g,granny);if(d<330&&d>1){granny.x+=(g.x-granny.x)/d*1.6*dt;granny.y+=(g.y-granny.y)/d*1.6*dt}if(d<43)hurt(20)}if(g.stage===2){
 bossAttack-=dt;
 if(bossAttack<=0&&!boss.stun){let a=Math.atan2(g.y-boss.y,g.x-boss.x);projectiles.push({x:boss.x,y:boss.y,vx:Math.cos(a)*5.3,vy:Math.sin(a)*5.3,life:180});bossAttack=120;toast('❄️ Мороз бросает снежок! Уклоняйся!')}
 if(!boss.stun&&dist(g,boss)<55)hurt(15);
 }
 for(const p of projectiles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(dist(g,p)<25){hurt(15);p.life=0;particlesAt(p.x,p.y,'#baf6ff',15)}}projectiles=projectiles.filter(p=>p.life>0&&p.x>0&&p.x<W&&p.y>0&&p.y<H);
 const n=nearby();$('prompt').classList.toggle('hide',!n);if(n)$('prompt').textContent=n.text;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.add('hide')}
 }particles=particles.filter(p=>p.life>0);for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.04*dt;p.life-=dt}draw();requestAnimationFrame(frame)}
 $('play').onclick=()=>{g=initial();granny.x=330;granny.y=290;granny.stun=0;hit=0;projectiles=[];bossAttack=120;live=true;modal=false;$('screen').classList.add('hide');$('hud').classList.remove('hide');hud();toast('🥫 Собери горошек — он сияет во дворе!')};$('pause').onclick=()=>{if(!live||modal)return;dialog('⏸️','ПАУЗА','Переводим дух','Район никуда не убежит. Почти.')};$('action').onclick=interact;$('dash').onclick=dash;$('rap').onclick=rap;
 addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();let k=e.key.length===1?e.key.toLowerCase():e.key;keys[k]=true;if(e.repeat)return;if(k==='e')interact();if(k===' ')dash();if(k==='r')rap()});addEventListener('keyup',e=>keys[e.key.length===1?e.key.toLowerCase():e.key]=false);addEventListener('blur',()=>{keys={};joy={x:0,y:0}});
 const pad=$('joystick'),stick=$('stick');function move(e){const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,max=r.width*.32,d=Math.hypot(x,y),f=d>max?max/d:1;joy={x:x*f/max,y:y*f/max};stick.style.transform=`translate(${x*f}px,${y*f}px)`}pad.addEventListener('pointerdown',e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);move(e)});pad.addEventListener('pointermove',e=>{if(pad.hasPointerCapture(e.pointerId))move(e)});function end(){joy={x:0,y:0};stick.style.transform='translate(0,0)'}pad.addEventListener('pointerup',end);pad.addEventListener('pointercancel',end);pad.addEventListener('lostpointercapture',end);requestAnimationFrame(frame);
})();
