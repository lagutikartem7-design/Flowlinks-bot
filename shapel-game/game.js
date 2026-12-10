'use strict';
(() => {
  const $ = id => document.getElementById(id), canvas = $('game'), ctx = canvas.getContext('2d');
  const bg = new Image(); bg.src = 'assets/district.png';
  const W = canvas.width, H = canvas.height, storage = 'shapel-simulator-v1';
  const initial = () => ({x: 270, y: 515, angle: 0, nose: 1, pressure: 0, peas: 0, mushrooms: 0, score: 0, stage: 0, collected: [], started: false, bossHP: 3, won: false, grime: 0, puddleVisits: 0, cleaned: 0, blackouts: 0, health: 100, defeats: 0});
  let state = initial(), keys = {}, locator = false, tick = 0, sound = false, lastSave = 0, cooldown = 0, bossCooldown = 0, messageTimer, puddleCooldown = 0, quipCooldown = 0, hitCooldown = 0, particles = [], lastFrame = 0;
  try { const saved = JSON.parse(localStorage.getItem(storage)); if (saved && Number.isFinite(saved.x)) state = {...initial(), ...saved}; } catch (_) {}
  const items = [
    {id:'p1',type:'pea',x:370,y:295},{id:'p2',type:'pea',x:685,y:495},{id:'p3',type:'pea',x:890,y:260},
    {id:'m1',type:'mush',x:530,y:300},{id:'m2',type:'mush',x:810,y:420},{id:'m3',type:'mush',x:330,y:425},
    {id:'p4',type:'pea',x:1000,y:510},{id:'m4',type:'mush',x:640,y:190}
  ];
  const puddles = [{x:420,y:410,rx:58,ry:30},{x:740,y:265,rx:65,ry:30},{x:940,y:395,rx:54,ry:31}];
  const fountain = {x:540,y:565};
  const granny = {x:185,y:270,stun:0}, boss = {x:1010,y:155,stun:0};
  const save = () => { try { localStorage.setItem(storage,JSON.stringify(state)); } catch (_) {} };
  const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  function notify(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('toast').classList.remove('show'),3000)}
  function beep(freq=440){if(!sound)return;try{const AudioContext=window.AudioContext||window.webkitAudioContext;const ac=new AudioContext(),o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=freq;g.gain.setValueAtTime(.025,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.15);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.15);o.onended=()=>ac.close()}catch(_){}}
  function hud(){
    $('healthNum').textContent=Math.round(state.health)+'%'; $('healthBar').style.width=state.health+'%';
    $('pressureNum').textContent=Math.round(state.pressure)+'%'; $('pressureBar').style.width=state.pressure+'%';
    $('pressureText').textContent=state.pressure>=70?'Осторожно: почти детонация!':state.pressure>=40?'Реактивный рывок готов.':'Всё спокойно. Пока что.';
    $('noseNum').textContent=state.nose.toFixed(1)+'×'; $('noseBar').style.width=Math.min(100,(state.nose-1)*100+15)+'%';
    $('grimeNum').textContent=Math.round(state.grime)+'%'; $('grimeBar').style.width=state.grime+'%';
    $('grimeText').textContent=state.grime>=60?'Внимание: движется самостоятельная лужа.':state.grime>0?'Фонтанчик во дворе поможет отмыться.':'Чист как школьный журнал в июле.';
    $('peaCount').textContent=state.peas; $('mushCount').textContent=state.mushrooms; $('score').textContent=state.score;
    const title=['Дело о пропавшем горохе','Операция «Бабуля»','Холодный приём','Район спасён!'];
    const desc=['Собери 3 банки горошка во дворе. Район рассчитывает на тебя. Наверное.','Подойди к бабуле у подъезда и поговори. Старайся не шуметь.','Найди Мороза у школы. Подойди и нажми действие три раза.','Горошек найден, мороз побеждён. А нос стал легендой района.'];
    let stage=Math.min(state.stage,3);$('missionTitle').textContent=title[stage];$('missionText').textContent=desc[stage];
    const value=stage===0?Math.min(state.peas,3):stage===1?0:stage===2?3-state.bossHP:3, max=stage===1?1:3;
    $('missionCount').textContent=value+' / '+max;$('missionBar').style.width=(value/max*100)+'%';
    $('hint').textContent=['Ищи светящиеся банки. Грибы увеличивают нос.','Бабуля слева, возле подъезда. Не подходи слишком шумно.','Мороз ждёт у школы справа вверху. Восстанавливай силы грибами.','Нажми «Начать заново», чтобы устроить ещё немного хаоса.'][stage];
  }
  function collect(){
    if(dist(state,fountain)<85 && state.grime>0){state.grime=0;state.cleaned++;state.score+=10;notify('🚿 Чистота восстановлена. Репутация — не факт.');beep(750);hud();save();return}
    let closest=items.filter(i=>!state.collected.includes(i.id)).sort((a,b)=>dist(state,a)-dist(state,b))[0];
    if(closest && dist(state,closest)<75){
      state.collected.push(closest.id);state.score+=10;burst(closest.x,closest.y,closest.type==='pea'?'#b5f66c':'#ffd199');
      if(closest.type==='pea'){state.peas++;state.pressure=clamp(state.pressure+24,0,100);notify('🟢 Горошек найден! Давление растёт.');beep(450)}
      else{state.mushrooms++;state.nose=Math.min(2.5,state.nose*1.1);notify('🍄 Шампиньон! Нос стал больше.');beep(600)}
      if(state.peas>=3 && state.stage===0){state.stage=1;notify('✓ Горошек собран! Поговори с бабулей.')}
      if(state.pressure>=100){state.pressure=15;state.score+=50;state.blackouts++;notify('💥 БЛЭКАУТ! Бабуля записала нос в подозреваемые.');}
      hud();save();return;
    }
    if(dist(state,granny)<95 && state.stage===1){state.stage=2;state.score+=30;granny.stun=100;notify('🧹 Бабуля: «Иди к школе, герой!»');hud();save();return}
    if(dist(state,boss)<105 && state.stage===2){
      if(bossCooldown>0){notify('❄️ Мороз защищается! Подожди секунду.');return}
      state.bossHP--;burst(boss.x,boss.y,'#d9f8ff',25);bossCooldown=80;boss.stun=40;state.score+=25;beep(240);
      if(state.bossHP<=0){state.stage=3;state.won=true;state.score+=100;notify('🏆 Победа! Район запомнит этот нос.')}else notify('❄️ Мороз получил удар! Осталось: '+state.bossHP);
      hud();save();return;
    }
    notify(state.stage===1?'Подойди ближе к бабуле.':state.stage===2?'Найди Мороза у школы справа вверху.':'Подойди ближе к предмету и нажми действие.');
  }
  function burst(x,y,color,count=15){for(let i=0;i<count;i++)particles.push({x,y,vx:(Math.random()-.5)*5,vy:(Math.random()-.5)*5,life:35+Math.random()*25,color})}
  function boost(){if(cooldown>0)return;if(state.pressure<20){notify('Для рывка нужно 20% давления. Ищи горошек!');return}state.pressure-=20;burst(state.x,state.y,'#bded66',24);state.x=clamp(state.x+Math.cos(state.angle)*105,55,W-55);state.y=clamp(state.y+Math.sin(state.angle)*105,100,H-60);cooldown=60;state.score+=5;notify('💨 Реактивный рывок!');beep(190);hud();save()}
  function rap(){if(!state.started)return;state.score+=5;granny.stun=170;notify('🎤 Я шёл за горохом — пришёл за успехом! Бабуля в шоке.');beep(110);hud();save()}
  function toggleLocator(){if(!state.started)return;locator=!locator;$('locatorLabel').classList.toggle('on',locator);notify(locator?'◉ Локатор включён: ищи светящиеся припасы.':'Локатор выключен.')}
  function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
  function marker(x,y,text,color){ctx.font='bold 13px Arial';const width=ctx.measureText(text).width+22;ctx.fillStyle='#132723e8';ctx.beginPath();ctx.roundRect(x-width/2,y,width,25,5);ctx.fill();ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(text,x,y+17);ctx.textAlign='start'}
  function person(x,y,kind){ctx.save();ctx.translate(x,y);ellipse(0,24,23,8,'#081a1980');if(kind==='granny'){ctx.fillStyle='#724a63';ctx.fillRect(-15,-6,30,29);ellipse(0,-19,15,16,'#e5c6a1');ctx.fillStyle='#d8d9ce';ctx.fillRect(-15,-31,30,8);ctx.strokeStyle='#caac67';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(20,-5);ctx.lineTo(32,35);ctx.stroke();ctx.fillStyle='#dfce81';ctx.fillRect(23,25,21,12)}else{ctx.fillStyle='#526b92';ctx.fillRect(-16,-6,32,32);ellipse(0,-20,15,16,'#ddc4ad');ctx.fillStyle='#b5ddef';ctx.fillRect(-16,-34,32,9);ctx.fillStyle='#bfeeff';ctx.fillRect(-28,0,11,20);ctx.fillRect(17,0,11,20)}ctx.restore()}
  function draw(){
    ctx.clearRect(0,0,W,H);ctx.fillStyle='#213a37';ctx.fillRect(0,0,W,H);
    if(bg.complete&&bg.naturalWidth)ctx.drawImage(bg,0,0,W,H);
    ctx.fillStyle=locator?'rgba(13,30,25,.57)':'rgba(11,30,26,.25)';ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#ffffff0c';ctx.lineWidth=1;for(let x=0;x<W;x+=100){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
    for(const p of puddles){ellipse(p.x,p.y,p.rx,p.ry,'#473c28bd');ellipse(p.x-10,p.y-5,p.rx*.55,p.ry*.35,'#8e76534d');if(locator)marker(p.x,p.y-50,'ОСТОРОЖНО: ЛУЖА','#eacb94')}
    ellipse(fountain.x,fountain.y+12,33,13,'#112421aa');ellipse(fountain.x,fountain.y,26,13,'#78aeb3');ctx.fillStyle='#a4e2dd';ctx.fillRect(fountain.x-4,fountain.y-27,8,23);marker(fountain.x,fountain.y-62,'ФОНТАНЧИК · E','#c6f7f1');
    for(const i of items){if(state.collected.includes(i.id))continue;let pulse=1+Math.sin(tick/22+i.x)*.12;ellipse(i.x,i.y+19,19,7,'#051e1b88');ellipse(i.x,i.y,24*pulse,24*pulse,i.type==='pea'?'#a8e66433':'#f8bf8133');ctx.font='29px sans-serif';ctx.textAlign='center';ctx.fillText(i.type==='pea'?'🟢':'🍄',i.x,i.y+9);if(locator)marker(i.x,i.y-42,i.type==='pea'?'ГОРОШЕК':'ГРИБ','#d5ff90');}
    for(const p of particles){ctx.globalAlpha=Math.min(1,p.life/20);ellipse(p.x,p.y,3,3,p.color)}ctx.globalAlpha=1;
    ctx.textAlign='start';person(granny.x,granny.y,'granny');marker(granny.x,granny.y-65,granny.stun>0?'БАБУЛЯ · ОГЛУШЕНА':'БАБУЛЯ', '#e5d4a0');
    person(boss.x,boss.y,'boss');marker(boss.x,boss.y-65,state.stage>=2?'МОРОЗ · '+Math.max(0,state.bossHP)+' ♥':'МОРОЗ', '#c5e8f7');
    ctx.save();ctx.translate(state.x,state.y);ellipse(0,23,25,9,'#06171599');ctx.rotate(state.angle);ctx.fillStyle='#162a21';ctx.beginPath();ctx.roundRect(-20,-18,41,36,13);ctx.fill();ctx.fillStyle='#6c914a';ctx.fillRect(-19,-13,15,26);ctx.fillStyle=state.grime>=60?'#756244':'#829866';ctx.beginPath();ctx.arc(0,0,15,0,7);ctx.fill();ctx.fillStyle='#e8b994';ctx.beginPath();ctx.arc(12,0,10,0,7);ctx.fill();ctx.fillStyle='#f3c4a3';ctx.beginPath();ctx.ellipse(20+state.nose*7,0,10*state.nose,6,0,0,7);ctx.fill();ctx.fillStyle='#26362d';ctx.beginPath();ctx.arc(14,-4,2,0,7);ctx.fill();ctx.restore();
    marker(state.x,state.y-55,'НИКИТОСИК','#d9f7b6');
    if(state.won){ctx.fillStyle='#111c18c9';ctx.fillRect(0,0,W,H);ctx.textAlign='center';ctx.fillStyle='#c7f35b';ctx.font='bold 28px Arial';ctx.fillText('✳  МИССИЯ ВЫПОЛНЕНА  ✳',W/2,H/2-20);ctx.fillStyle='#fff';ctx.font='18px Arial';ctx.fillText('Район спасён. Нос — легенда.',W/2,H/2+22);ctx.textAlign='start'}
  }
  function loop(now){
    const delta=lastFrame ? Math.min(2, (now-lastFrame)/16.667) : 1; lastFrame=now; tick+=delta;
    if(state.started&&!state.won){
      const dx=(keys.ArrowRight||keys.d?1:0)-(keys.ArrowLeft||keys.a?1:0);
      const dy=(keys.ArrowDown||keys.s?1:0)-(keys.ArrowUp||keys.w?1:0);
      if(dx||dy){const len=Math.hypot(dx,dy),speed=(state.grime>=60?2.1:3)*delta;
        state.x=clamp(state.x+dx/len*speed,50,W-50);state.y=clamp(state.y+dy/len*speed,100,H-55);state.angle=Math.atan2(dy,dx);
        if(Math.random()<.08*delta)burst(state.x-20,state.y+10,'#d4d4a0',1);
      }
      puddleCooldown=Math.max(0,puddleCooldown-delta);quipCooldown=Math.max(0,quipCooldown-delta);
      cooldown=Math.max(0,cooldown-delta);bossCooldown=Math.max(0,bossCooldown-delta);hitCooldown=Math.max(0,hitCooldown-delta);
      granny.stun=Math.max(0,granny.stun-delta);boss.stun=Math.max(0,boss.stun-delta);
      if(!puddleCooldown && puddles.some(p=>((state.x-p.x)/p.rx)**2+((state.y-p.y)/p.ry)**2<1)){
        state.grime=clamp(state.grime+25,0,100);state.puddleVisits++;puddleCooldown=150;state.score+=5;burst(state.x,state.y,'#ab9060');
        notify(state.grime>=60?'💩 Шапель — чемпион по грязи. Скорость снижена!':'💦 Шлёп! Лужа засчитала тебе поражение.');hud();save();
      }
      // The granny starts patrolling after the first objective. Her broom is dangerous.
      if(state.stage>=1 && !granny.stun){
        const d=dist(state,granny);
        if(d<260&&d>1){granny.x+=((state.x-granny.x)/d)*1.05*delta;granny.y+=((state.y-granny.y)/d)*1.05*delta;}
        if(d<38&&!hitCooldown){state.health=Math.max(0,state.health-20);hitCooldown=100;burst(state.x,state.y,'#ffc66c');
          notify('🧹 Бабуля: «Разбегался, стратег!» −20 здоровья');beep(160);
          if(state.health<=0){state.defeats++;state.health=100;state.grime=0;state.x=270;state.y=515;granny.x=185;granny.y=270;notify('🚑 Шапеля вернули к подъезду. План почти сработал!')}
          hud();save();
        }
      }
      if(state.stage===2 && !boss.stun && dist(state,boss)<65 && !hitCooldown){state.health=Math.max(0,state.health-15);hitCooldown=100;burst(state.x,state.y,'#bfeeff');notify('❄️ Мороз подморозил стратегию! −15 здоровья');if(state.health<=0){state.defeats++;state.health=100;state.x=270;state.y=515;notify('🚑 Отогрелись у подъезда. Попробуй снова!')}hud();save()}
      if(Date.now()-lastSave>5000){save();lastSave=Date.now()}
    }
    particles=particles.filter(p=>p.life>0);for(const p of particles){p.x+=p.vx*delta;p.y+=p.vy*delta;p.vy+=.04*delta;p.life-=delta}
    draw();requestAnimationFrame(loop)
  }
  document.addEventListener('keydown',e=>{if(e.repeat)return;const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys[k.startsWith('arrow')?'Arrow'+k.slice(5,6).toUpperCase()+k.slice(6):k]=true;if(!state.started)return;if(k==='e')collect();if(k===' ')boost();if(k==='l')toggleLocator();if(k==='r')rap()});
  document.addEventListener('keyup',e=>{let k=e.key.toLowerCase();keys[k.startsWith('arrow')?'Arrow'+k.slice(5,6).toUpperCase()+k.slice(6):k]=false});window.addEventListener('blur',()=>keys={});
  document.querySelectorAll('[data-dir]').forEach(btn=>{const map={up:'w',down:'s',left:'a',right:'d'},k=map[btn.dataset.dir];btn.addEventListener('pointerdown',e=>{e.preventDefault();keys[k]=true;btn.setPointerCapture(e.pointerId)});['pointerup','pointercancel','lostpointercapture'].forEach(type=>btn.addEventListener(type,()=>keys[k]=false))});
  $('mobileAction').onclick=()=>{if(state.started)collect()};$('mobileBoost').onclick=()=>{if(state.started)boost()};$('locator').onclick=toggleLocator;$('rap').onclick=rap;
  $('start').onclick=()=>{state.started=true;$('intro').classList.add('hidden');hud();save();notify('Найди 3 банки горошка во дворе!')};
  $('sound').onclick=()=>{sound=!sound;$('sound').textContent=sound?'♫':'♪';notify(sound?'Звук включён':'Звук выключен')};
  $('helpButton').onclick=()=>$('help').classList.remove('hidden');$('closeHelp').onclick=$('helpOk').onclick=()=>$('help').classList.add('hidden');$('help').onclick=e=>{if(e.target===$('help'))$('help').classList.add('hidden')};
  $('reset').onclick=()=>{if(!confirm('Начать игру заново? Текущий прогресс будет удалён.'))return;state=initial();granny.stun=0;granny.x=185;granny.y=270;bossCooldown=0;hitCooldown=0;puddleCooldown=0;particles=[];locator=false;$('locatorLabel').classList.remove('on');$('intro').classList.remove('hidden');save();hud()};
  if(state.started)$('intro').classList.add('hidden');hud();requestAnimationFrame(loop);
})();
