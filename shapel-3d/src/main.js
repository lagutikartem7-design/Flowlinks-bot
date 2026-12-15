import { createApartment } from './world/apartment.js';
import { APARTMENT, isApartmentBlocked, nearbyApartmentPoint } from './world/apartment-layout.js';
import { createCourtyard } from './world/courtyard.js';
import { COURTYARD, COURTYARD_OBSTACLES } from './world/courtyard-layout.js';
import { createFrameMonitor } from './systems/frame-monitor.js';
import { CITY_MAP_VERSION, CITY_BOUNDS, CITY_MAP_DISPLAY, vehicleBoundsForSave } from './world/city-map.js';
import { getTrafficTargetSpeed, isTrafficVehicleBlocking, getSignalState } from './vehicle/traffic.js';
import { createDistrictExpansion } from './world/district-expansion.js';
import { createDayCycle, stepDayCycle, formatGameTime } from './world/day-cycle.js';
import { isVehicleBlocked, findNearestSafeVehiclePosition } from './vehicle/collision.js';
import { createVehicleState, stepVehicle } from './vehicle/physics.js';
import { createSuspensionState, stepSuspension } from './vehicle/suspension.js';
import { createStreetDetails } from './world/streets.js';
import { createNeighbourhood } from './world/neighbourhood.js';
import { initNpcBehavior, updateNpcBehavior } from './npc/behavior.js';
import { prologue } from './missions/prologue-text.js';
import { createRoad } from './world/road.js';
import { setRoadUV, loadAsphalt } from './world/asphalt.js';
import { updateCamera } from './player/camera.js';
import { isPedestrianBlocked, findSafePedestrianPosition } from './player/collision.js';
import { createLocomotion, stepLocomotion, locomotionPlaybackRate } from './player/locomotion.js';
import { resolveMovementInput } from './player/movement-input.js';
import { createHeroClips } from './player/hero-clips.js';
import { defaultState, decodeSave } from './save/state.js';
import { parsePortableSave, serializePortableSave, replaceStoredSave, MAX_SAVE_BYTES } from './save/portable.js';
import { chapters, goals, hints, targetIds } from './missions/story-data.js';
import { activeInteractionPoints } from './missions/interaction-points.js';
import { restoreDeliveryTimer, startDeliveryTimer, stepDeliveryTimer } from './missions/delivery-timer.js';
'use strict';
(()=>{
const $=id=>document.getElementById(id); const audio=window.GameAudio?new window.GameAudio():null;let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(e){$('error').textContent='Не удалось запустить 3D. Откройте игру в Chrome или другом браузере с поддержкой WebGL.';$('error').classList.remove('hidden');return}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;$('game').appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0xa2c5c5);scene.fog=new THREE.Fog(0xa2c5c5,48,110);const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,180);
const hemi=new THREE.HemisphereLight(0xfff4de,0x687267,1.6);scene.add(hemi);const sun=new THREE.DirectionalLight(0xffe8ce,2.2);sun.position.set(-18,38,14);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:.5,far:100});sun.shadow.bias=-.0002;scene.add(sun);
const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...extra});const M={ground:mat(0x92a477),road:mat(0x555f5c),concrete:mat(0xb7b6a1),white:mat(0xe5dac4),dark:mat(0x253b38),green:mat(0x648b45),lime:mat(0xc3eb52),brown:mat(0x936b4a),skin:mat(0xe2ae83),blue:mat(0x789eab),glass:mat(0x769da5,{metalness:.2,roughness:.28}),red:mat(0xc96d59),yellow:mat(0xe6c065),black:mat(0x2a3332)};
function box(w,h,d,m,x=0,y=0,z=0,parent=scene){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function sphere(r,m,x=0,y=0,z=0,parent=scene){const o=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o}
function cylinder(rt,rb,h,m,x,y,z,parent=scene){const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,12),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
// Offline procedural PBR surfaces. The maps are generated deterministically in
// the browser, so standalone HTML keeps the same material quality without a CDN.
function surfaceSet(seed, repeat=8, kind='concrete'){
 const size=512, color=document.createElement('canvas'),height=document.createElement('canvas');
 color.width=color.height=height.width=height.height=size;
 const c=color.getContext('2d'),h=height.getContext('2d');
 c.fillStyle='#dedbd2';c.fillRect(0,0,size,size);h.fillStyle='#808080';h.fillRect(0,0,size,size);
 let n=seed>>>0;const rnd=()=>{n=(n*1664525+1013904223)>>>0;return n/4294967296};
 // Fine aggregate and broad tonal variation, with a seamless tile edge.
 for(let i=0;i<5200;i++){
  const x=rnd()*size,y=rnd()*size,r=.35+rnd()*(kind==='ground'?2.8:1.6),v=Math.floor(105+rnd()*105);
  c.fillStyle=`rgba(${v},${v},${v},${.025+rnd()*.12})`;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  const hv=Math.max(0,Math.min(255,118+(v-150)*.8));h.fillStyle=`rgba(${hv},${hv},${hv},.22)`;h.fillRect(x,y,Math.max(1,r),Math.max(1,r));
 }
 // Scattered worn patches; avoid directional brush marks that expose tile seams.
 for(let i=0;i<95;i++){
  const x=rnd()*size,y=rnd()*size,rx=3+rnd()*15,ry=2+rnd()*9;
  c.fillStyle=rnd()>.5?'rgba(75,72,65,.035)':'rgba(255,255,255,.055)';c.beginPath();c.ellipse(x,y,rx,ry,rnd()*Math.PI,0,Math.PI*2);c.fill();
 }
 if(kind==='concrete'){
  // Hairline joints and tiny aggregate flecks make pavement read as cast slabs.
  c.strokeStyle='rgba(75,72,66,.13)';c.lineWidth=1;
  for(let y=64;y<size;y+=128){c.beginPath();c.moveTo(0,y);c.lineTo(size,y);c.stroke()}
  for(let x=64;x<size;x+=128){c.beginPath();c.moveTo(x,0);c.lineTo(x,size);c.stroke()}
 }
 const colorTex=new THREE.CanvasTexture(color),heightTex=new THREE.CanvasTexture(height);
 for(const t of [colorTex,heightTex]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeat,repeat);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}
 colorTex.colorSpace=THREE.SRGBColorSpace;
 const data=h.getImageData(0,0,size,size).data,normal=document.createElement('canvas');normal.width=normal.height=size;const nc=normal.getContext('2d'),nd=nc.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,l=data[(y*size+((x+size-1)%size))*4],r=data[(y*size+((x+1)%size))*4],u=data[(((y+size-1)%size)*size+x)*4],d=data[(((y+1)%size)*size+x)*4];
  const nx=(l-r)*.55,ny=(u-d)*.55,nz=255,mag=Math.hypot(nx,ny,nz);nd.data[i]=128+nx/mag*127;nd.data[i+1]=128+ny/mag*127;nd.data[i+2]=128+nz/mag*127;nd.data[i+3]=255;
 }
 nc.putImageData(nd,0,0);const normalTex=new THREE.CanvasTexture(normal);normalTex.wrapS=normalTex.wrapT=THREE.RepeatWrapping;normalTex.repeat.set(repeat,repeat);normalTex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 return {map:colorTex,normalMap:normalTex,roughnessMap:heightTex};
}
function applySurface(material,seed,repeat,kind,normalStrength=.28){const maps=surfaceSet(seed,repeat,kind);material.map=maps.map;material.normalMap=maps.normalMap;material.roughnessMap=maps.roughnessMap;material.roughness=kind==='ground'?.96:.88;material.normalScale.set(normalStrength,normalStrength);material.needsUpdate=true;}
applySurface(M.ground,42,28,'ground',.22);
applySurface(M.concrete,51,2,'concrete',.32);
// Road keeps its licensed Poly Haven PBR set, with procedural fallback on load failure.
const roadFallback=surfaceSet(73,16,'concrete');
M.road.map=roadFallback.map;roadFallback.normalMap.dispose();roadFallback.roughnessMap.dispose();
const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),M.ground);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
// Pooled visual rain, adapted from the recovered district build.
const rainCount=260,rainPositions=new Float32Array(rainCount*6),rainGeometry=new THREE.BufferGeometry();
for(let i=0;i<rainCount;i++){const x=((i*37)%71)-35,z=((i*53)%71)-35,y=2+(i*29%24),k=i*6;rainPositions.set([x,y,z,x-.08,y-.55,z],k)}
rainGeometry.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
const rainField=new THREE.LineSegments(rainGeometry,new THREE.LineBasicMaterial({color:0x9dbbd0,transparent:true,opacity:.38}));rainField.visible=false;rainField.frustumCulled=false;scene.add(rainField);
function updateRain(dt){rainField.visible=!!state?.rainEnabled;if(!rainField.visible)return;const pos=rainGeometry.attributes.position.array,focus=inCar?ride.group.position:hero.root.position;rainField.position.x=focus.x;rainField.position.z=focus.z;for(let i=0;i<rainCount;i++){const k=i*6;pos[k+1]-=22*dt;pos[k+4]-=22*dt;if(pos[k+1]<.5){pos[k+1]=18+(i*17%10);pos[k+4]=pos[k+1]-.55}}rainGeometry.attributes.position.needsUpdate=true}
function applyWeather(){M.road.roughness=state.rainEnabled?.32:.85;M.road.color.setHex(state.rainEnabled?0x667b86:0x555f5c)}
createRoad(THREE,box,M,(geometry,x,z)=>setRoadUV(geometry,x,z,THREE),scene);createStreetDetails(THREE,scene,M,box);createNeighbourhood(THREE,scene);createDistrictExpansion(THREE,scene,box,M);
const obstacles=[];
createCourtyard(THREE,scene);obstacles.push(...COURTYARD_OBSTACLES);
const apartment=createApartment(THREE);
const environmentLoader=window.WorldAssets?new window.WorldAssets(new GLTFLoader()):null;
const worldTasks=[];let environmentFailures=0,buildingIndex=0,envReady=!environmentLoader;
if(environmentLoader){const base='assets/pbr/asphalt-';const urls=window.SHAPEL_PBR||{color:base+'color.jpg',normal:base+'normal.png',roughness:base+'roughness.png',ao:base+'ao.jpg'};worldTasks.push(loadAsphalt(M.road,THREE,renderer,urls).catch(err=>{environmentFailures++;console.error('Asphalt failed; procedural fallback retained',err)}));}
function loadWorldModel(name,spec,fallback){if(!environmentLoader)return;worldTasks.push(environmentLoader.place(name,scene,spec,fallback).catch(err=>{environmentFailures++;console.error('Environment model failed:',name,err)}))}
function building(x,z,w,d,h,color){
 const fallback=new THREE.Group();scene.add(fallback);const m=mat(color);
 box(w,h,d,m,x,h/2,z,fallback);box(w+.4,.3,d+.4,M.white,x,h+.15,z,fallback);
 obstacles.push({x,z,hw:w/2+.55,hd:d/2+.55,height:h});
 for(let yy=2;yy<h-.5;yy+=2.1)for(let xx=-w/2+1.2;xx<w/2-.4;xx+=2){box(.9,1,.08,M.glass,x+xx,yy,z+d/2+.05,fallback);box(.9,1,.08,M.glass,x+xx,yy,z-d/2-.05,fallback)}
 for(let zz=-d/2+1.2;zz<d/2-.4;zz+=2)for(let yy=2;yy<h-.5;yy+=2.1){box(.08,1,.9,M.glass,x+w/2+.05,yy,z+zz,fallback);box(.08,1,.9,M.glass,x-w/2-.05,yy,z+zz,fallback)}
 const name=['building-a','building-b','building-d','building-g','building-h'][buildingIndex++%5];loadWorldModel(name,{x,z,width:w,height:h,depth:d},fallback)
}
building(-34,-42,11,8,11,0xbda990);building(34,-42,11,8,10,0xccb09b);building(-34,42,11,8,10,0xb5b7a1);building(34,42,11,8,12,0xb8a9a0);building(0,-44,12,6,8,0xb88068);
function tree(x,z){const fallback=new THREE.Group();scene.add(fallback);cylinder(.28,.4,3.5,M.brown,x,1.75,z,fallback);sphere(1.5,M.green,x,4.1,z,fallback);sphere(1.05,M.green,x-.8,3.7,z+.5,fallback);sphere(1.05,M.green,x+.8,3.9,z-.3,fallback);loadWorldModel('tree-oak',{x,z,width:3.5,height:5.4,depth:3.5},fallback)}
[[-14,-13],[-33,11],[13,13],[18,-12],[-10,25],[10,27],[-31,2],[30,-4]].forEach(v=>tree(...v));
// Small CC0 suburban props reinforce park/shop identities; cached loader shares
// original geometries/materials. They are decorative and not collision bodies.
for(const [x,z,w,h,d] of [[10,17,1.5,1.3,1], [14,17,1.5,1.3,1], [17,10,1.2,1.1,.85], [24,10,1.2,1.1,.85]])
 loadWorldModel('suburban-planter',{x,z,width:w,height:h,depth:d},null);
for(const [x,z,w,h] of [[-33,22,2.3,3.8], [15,19,2.3,3.8], [27,15,2,3.1], [-22,-12,2,3.1]])
 loadWorldModel(h>3.5?'suburban-tree-large':'suburban-tree-small',{x,z,width:w,height:h,depth:w},null);


const trafficCars=[],trafficSignalLamps=[],streetLampLights=[];let trafficSignalSeconds=0;
function lamp(x,z){const fallback=new THREE.Group();scene.add(fallback);cylinder(.1,.16,5,M.dark,x,2.5,z,fallback);box(1,.18,.5,M.dark,x+.35,4.9,z,fallback);sphere(.2,mat(0xffe9a1,{emissive:0xffd35d,emissiveIntensity:1}),x+.5,4.7,z,fallback);const glow=new THREE.PointLight(0xffd89a,0,13,2);glow.position.set(x+.5,4.55,z);scene.add(glow);streetLampLights.push(glow);loadWorldModel('kay-streetlight',{x,z,width:1.2,height:5,depth:.8},fallback)}[[-8,-8],[8,-8],[-8,8],[8,8],[-18,2],[18,2]].forEach(v=>lamp(...v));
// Four compact signal heads make the new junction rules readable in-world.
function trafficSignal(x,z,axis){const pole=new THREE.Group();scene.add(pole);cylinder(.075,.1,4.2,M.dark,x,2.1,z,pole);box(.42,1.18,.3,M.black,x,4.25,z,pole);const make=(color,y)=>sphere(.13,mat(color,{emissive:color,emissiveIntensity:.08}),x, y,z+.17,pole);const red=make(0xff3028,4.62),yellow=make(0xffc12e,4.27),green=make(0x35df70,3.92);trafficSignalLamps.push({axis,red,yellow,green});}
trafficSignal(-8.8,-8.8,'x');trafficSignal(8.8,8.8,'x');trafficSignal(8.8,-8.8,'z');trafficSignal(-8.8,8.8,'z');
function car(x,z,color,movable=false){const group=new THREE.Group();scene.add(group);group.position.set(x,0,z);const fallback=new THREE.Group();group.add(fallback);box(1.7,.8,3.4,mat(color),0,.75,0,fallback);box(1.5,.7,1.8,M.glass,0,1.45,-.2,fallback);for(const a of [-.82,.82])for(const b of [-1.05,1.05]){const w=cylinder(.34,.34,.2,M.black,a,.35,b,fallback);w.rotation.z=Math.PI/2}if(!movable)obstacles.push({x,z,hw:1.1,hd:2,height:2});return {group,fallback}}
const ride=car(-13,5,0xc96d58,true);car(16,-5,0x7a9fac);
let carWheels=[],carBody=null,suspensionState=createSuspensionState();
let carReady=false,characterReady=false;
function readyState(){if(!characterReady||!carReady||!envReady)return;$('start').disabled=false;$('start').innerHTML='НОВАЯ ИГРА <span>↗</span>';$('continue').disabled=false;$('modelStatus').textContent=environmentFailures?'Часть окружения не загрузилась: используется упрощённый вид':'Персонаж, автомобиль и окружение загружены'}
new GLTFLoader().load(window.SHAPEL_CAR_GLB || 'assets/kenney/sedan.glb',gltf=>{gltf.scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});gltf.scene.scale.setScalar(1.18);ride.group.add(gltf.scene);
  carWheels=[];
  gltf.scene.traverse(o=>{
    if(!o.isObject3D)return;
    const name=(o.name||'').toLowerCase();
    if(name==='body')carBody={object:o,baseY:o.position.y,baseRotX:o.rotation.x,baseRotZ:o.rotation.z};
    if(name.includes('wheel')){
      const front=name.includes('front'),left=name.includes('left');
      carWheels.push({object:o,name,baseX:o.rotation.x,baseY:o.rotation.y,baseZ:o.rotation.z,basePositionY:o.position.y,front,index:(front?0:2)+(left?0:1)});
    }
  });
  ride.fallback.visible=false;
  // Eight ambient cars use both axes of the four-way junction.
  const trafficSpecs=[
    {x:-27,z:-3.15,axis:'x',lane:-3.15,dir:1,speed:4.2}, {x:7,z:-3.15,axis:'x',lane:-3.15,dir:1,speed:4.7},
    {x:27,z:3.15,axis:'x',lane:3.15,dir:-1,speed:4.0}, {x:-7,z:3.15,axis:'x',lane:3.15,dir:-1,speed:4.5},
    {x:-3.15,z:-27,axis:'z',lane:-3.15,dir:1,speed:3.8}, {x:-3.15,z:7,axis:'z',lane:-3.15,dir:1,speed:4.1},
    {x:3.15,z:27,axis:'z',lane:3.15,dir:-1,speed:3.9}, {x:3.15,z:-7,axis:'z',lane:3.15,dir:-1,speed:4.3},
    {x:-36,z:-27.8,axis:'x',lane:-27.8,dir:1,speed:4.0,xMin:-42,xMax:42},
    {x:15,z:-32.2,axis:'x',lane:-32.2,dir:-1,speed:4.4,xMin:-42,xMax:42},
    {x:35,z:27.8,axis:'x',lane:27.8,dir:-1,speed:4.1,xMin:-42,xMax:42},
    {x:-12,z:32.2,axis:'x',lane:32.2,dir:1,speed:4.3,xMin:-42,xMax:42}
  ];
  trafficSpecs.forEach((spec,i)=>{const g=new THREE.Group();g.position.set(spec.x,.02,spec.z);g.rotation.y=spec.axis==='x'?(spec.dir>0?Math.PI/2:-Math.PI/2):(spec.dir>0?0:Math.PI);const trafficModel=gltf.scene.clone(true);trafficModel.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;if(o.material){o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m.color)m.color.multiplyScalar([.78,1.08,.88,.96,.92,.82,1.12,.9][i]);}}});g.add(trafficModel);scene.add(g);trafficCars.push({...spec,group:g,xMin:spec.xMin??-33,xMax:spec.xMax??33,zMin:-33,zMax:33});});
carReady=true;readyState()},undefined,err=>{$('modelStatus').textContent='Не удалось загрузить модель автомобиля. Откройте HTML из ZIP в браузере.';console.error('Car GLB load error:',err)});

function character(coat,isHero=false){const root=new THREE.Group();const body=new THREE.Group();root.add(body);box(1,1.25,.65,mat(coat),0,1.55,0,body);sphere(.47,M.skin,0,2.55,0,body);if(isHero){
const hair=mat(0xb5a087), hairShade=mat(0x8f806f);
sphere(.46,hair,0,2.89,-.03,body);
for(let i=0;i<16;i++){let a=i*Math.PI*2/16;let h=.12+((i*7)%5)*.025;sphere(.16+((i*3)%4)*.018,i%4===0?hairShade:hair,Math.cos(a)*.34,2.94+h,Math.sin(a)*.3,body)}
for(let i=0;i<7;i++)sphere(.16,hair,(i-3)*.11,2.91+Math.abs(i-3)*.025,.32,body);
box(1.08,.23,.72,M.dark,0,2.05,0,body);box(.42,.85,.05,mat(0x313d35),0,1.55,.36,body);
}else box(.95,.22,.8,M.dark,0,2.94,0,body);
box(.15,.13,.16,M.skin,0,2.53,.49,body);sphere(.06,M.black,-.17,2.64,.42,body);sphere(.06,M.black,.17,2.64,.42,body);function limb(x,y,w,h,depth,material){const pivot=new THREE.Group();pivot.position.set(x,y,0);body.add(pivot);box(w,h,depth,material,0,-h/2,0,pivot);return pivot}
let l=limb(-.28,.93,.28,.9,.3,M.dark),r=limb(.28,.93,.28,.9,.3,M.dark),la=limb(-.7,2,.25,1,.27,mat(coat)),ra=limb(.7,2,.25,1,.27,mat(coat));return {root,body,l,r,la,ra}}
const hero=character(0x39463b,true);scene.add(hero.root);hero.root.position.set(-4,0,15);
// The supplied GLB contains separate meshes, not a rig. We keep every mesh and
// pivot the existing limb parts as rigid groups; this is not skinned animation.
hero.body.visible=false;
let modelReady=false,modelParts=null,heroModel=null,heroMixer=null,heroAction=null,heroClips=null;
new GLTFLoader().load(window.SHAPEL_GLB || 'assets/shapel_character_optimized_normals.glb',gltf=>{
 const model=gltf.scene;model.updateMatrixWorld(true);
 // Real GLB skin and authored test clips. The original unrigged file remains
 // supported as a compatibility fallback, with its original rigid pivots.
 if(gltf.animations && gltf.animations.length){
   heroMixer=new THREE.AnimationMixer(model);heroClips={};
   for(const clip of gltf.animations)heroClips[clip.name]=heroMixer.clipAction(clip);
   const authoredClips=createHeroClips(THREE,model);
   if(authoredClips){for(const [name,clip] of Object.entries(authoredClips))heroClips[name]=heroMixer.clipAction(clip);heroClips.Jump.setLoop(THREE.LoopOnce,1);heroClips.Jump.clampWhenFinished=true;}
   heroAction=heroClips.Idle||heroClips.Walk;if(heroAction)heroAction.play();
 }else{
 const groups={l:new THREE.Group(),r:new THREE.Group(),la:new THREE.Group(),ra:new THREE.Group()};
 const root=model.getObjectByName('world')||model;
 groups.l.position.set(-.17,.88,0);groups.r.position.set(.17,.88,0);groups.la.position.set(-.43,1.75,0);groups.ra.position.set(.43,1.75,0);
 for(const group of Object.values(groups))root.add(group);
 root.updateMatrixWorld(true);
 const names=Object.keys(groups);
 for(const child of [...root.children]){
   const n=child.name;let part=null;
   if(/^(trouser|knee|shoe|sole)_L$/.test(n))part='l';
   else if(/^(trouser|knee|shoe|sole)_R$/.test(n))part='r';
   else if(/^(sleeve_(upper|lower)_L|cuff_L|hand_L)/.test(n))part='la';
   else if(/^(sleeve_(upper|lower)_R|cuff_R|hand_R)/.test(n))part='ra';
   if(part)groups[part].attach(child);
 }

 modelParts=groups;
 }
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 model.scale.setScalar(1.12);hero.root.add(model);heroModel=model;modelReady=true;
 characterReady=true;readyState();
},undefined,err=>{$('modelStatus').textContent='Не удалось загрузить модель. Откройте автономный HTML из ZIP в браузере с поддержкой WebGL.';console.error('GLB load error:',err)});

// Compact neighbourhood with named residents, activity points and props.
function npc(x,z,color){let a=character(color);a.root.position.set(x,0,z);scene.add(a.root);return a}
const npcs={friend:npc(COURTYARD.friend.x,COURTYARD.friend.z,0x536b88),manager:npc(-11,12,0xa97756),shop:npc(12,12,0x648b87),dj:npc(-13,-8,0xa66c81),host:npc(3,-18,0x657ca0),kid:npc(19,3,0xb18d4f),vera:npc(22,9,0x8b6b98)};// Thirty rigged human pedestrians. The low-poly cube placeholders are retained
// only as load-failure fallbacks; each visible pedestrian receives a skinned CC0 GLB.
const crowdWardrobes=[
 [0x526d85,0xc58b6a,0x293d54],[0x9a684f,0x8e5e45,0x252b34],[0x647c56,0xe0b28a,0x263e34],
 [0x9a7a9c,0xb87e62,0x302a3d],[0x557d91,0x9b694e,0x293846],[0xb08a4d,0xd3a27c,0x43352c],
 [0x8b5e5e,0x82563f,0x292a30],[0x657c83,0xe2b995,0x333c45],[0x8a855d,0xa87556,0x3c3828],
 [0x6d6690,0xc28b6b,0x302c40],[0x8b6f53,0x93654b,0x34302c],[0x557c70,0xd8a987,0x293b35],
 [0x6f8796,0xb9785e,0x40342e],[0x94735e,0xe0b58f,0x303a43],[0x6f7855,0x93664e,0x252b30],
 [0x9b7182,0xc98e72,0x3c3342],[0x4f7480,0x81553f,0x252b34],[0xb28b61,0xe2b991,0x4a3b32],
 [0x77718d,0x9b6b50,0x282e3a],[0x567b68,0xd4a17d,0x35312d],[0x9b6b4c,0x8b5a43,0x28343b],
 [0x687d9b,0xe3b995,0x34323c],[0x88714e,0xa87558,0x343a2f],[0x986a76,0xb77e61,0x312c35],
 [0x537a83,0x8f6048,0x2d333b],[0x9b875c,0xd8a982,0x3b342e],[0x74648d,0x9d6d54,0x282a34],
 [0x5d8062,0xc88d6d,0x303a32],[0x96705a,0xe0b18c,0x34343a],[0x5c718d,0x855840,0x292d37]
];
const crowdSpawns=[
 [-18,-4],[-14,6],[9,5],[16,-4],[-7,-17],[8,-16],[-29,8],[29,-7],[-3,26],[5,23],[-30,-14],[30,14],
 [-24,-18],[-22,-8],[-22,4],[-38,13],[-16,24],[-8,25],[0,26],[12,25],[21,22],[27,16],[28,4],[27,-10],
 [23,-20],[14,-24],[2,-25],[-10,-24],[-21,-22],[-28,-16]
];
const crowdAssets=['artem','manager','shop','dj','host','collector','masha'];
function addCrowdPedestrian(id,x,z,look,index){
 const [coat,skin,hair]=look, a=npc(x,z,coat);
 a.root.scale.setScalar(.91+(index%5)*.035);
 a.root.rotation.y=(index%8)*Math.PI/4;
 a.crowdIndex=index;
 return a;
}
crowdSpawns.forEach(([x,z],i)=>{
 const id='passerby_'+String(i+1).padStart(2,'0');
 npcs[id]=addCrowdPedestrian(id,x,z,crowdWardrobes[i],i);
});
for(const n of Object.values(npcs)){n.homeX=n.root.position.x;n.homeZ=n.root.position.z}initNpcBehavior(npcs);
// Individually loaded CC0 stock characters; these are temporary, not authored likenesses.
// Independent loads avoid unsafe cloning of skinned hierarchies.
const characterActors=[];
// A reversible, deliberately approximate study on the CC0 stock mesh. The photo
// shows dark hair and dark clothes; it does not provide a complete 3D likeness.
function applyMashaReferenceStudy(model){
 const palette={White:0x1d1e21,Orange:0x252529,Hair_Blond:0x171416,Hair_Brown:0x171416};
 model.traverse(o=>{
  if(!o.isMesh)return;
  const recolor=material=>{
   if(!material||!(material.name in palette))return material;
   const copy=material.clone();copy.color.setHex(palette[material.name]);copy.roughness=.84;return copy;
  };
  o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
 });
 const head=model.getObjectByName('Head');
 if(!head||!head.isBone)return;
 // Place the additional hair in the original model's bind-space, then preserve
 // its world transform as it becomes a child of the animated head bone.
 const hair=new THREE.Group();hair.name='MashaReferenceHairStudy';
 const mat=new THREE.MeshStandardMaterial({color:0x171416,roughness:.88});
 const geo=new THREE.SphereGeometry(1,12,10);
 for(const [x,y,z,sx,sy,sz,angle] of [
  [0,1.48,-.055,.115,.30,.07,0],[-.085,1.46,-.028,.043,.29,.055,-.07],[.085,1.46,-.028,.043,.29,.055,.07]
 ]){
  const lock=new THREE.Mesh(geo,mat);lock.position.set(x,y,z);lock.scale.set(sx,sy,sz);lock.rotation.z=angle;hair.add(lock);
 }
 model.add(hair);model.updateMatrixWorld(true);head.attach(hair);
 // A small mouth on the existing stylized face; anchored to the same head bone.
 // This is static geometry, not lip-sync or a replacement for facial modelling.
 const lipCurve=new THREE.CatmullRomCurve3([
  new THREE.Vector3(-.039,1.566,.214),new THREE.Vector3(-.026,1.563,.219),
  new THREE.Vector3(-.012,1.562,.221),new THREE.Vector3(.002,1.563,.219),
  new THREE.Vector3(.015,1.566,.214)
 ]);
 const lips=new THREE.Mesh(new THREE.TubeGeometry(lipCurve,16,.0028,6,false),new THREE.MeshStandardMaterial({color:0x6e3632,roughness:.82}));
 lips.name='MashaMouthStudy';model.add(lips);model.updateMatrixWorld(true);head.attach(lips);model.updateMatrixWorld(true);
}
function loadVisualCharacter(name,npcActor,options={}){
 const parent=npcActor.root,hideFallback=npcActor.body;
 if(!environmentLoader)return;
 const task=new Promise((resolve,reject)=>{
  const url=(window.SHAPEL_CHARACTERS||{})[name]||'assets/characters/'+name+'.glb';
  new GLTFLoader().load(url,g=>{
   const model=g.scene;model.updateMatrixWorld(true);
   if(name==='masha'&&!options.crowd)applyMashaReferenceStudy(model);
   if(options.crowd){
    const wardrobe=options.wardrobe||{};
    model.traverse(o=>{
     if(!o.isMesh)return;
     const recolor=m=>{
      if(!m)return m;
      const copy=m.clone(),key=(copy.name||'').toLowerCase();
      if(key.includes('skin'))copy.color.setHex(wardrobe.skin||0xc58b6a);
      else if(key.includes('hair')||key.includes('brown2'))copy.color.setHex(wardrobe.hair||0x292a30);
      else if(!key.includes('eye')&&!key.includes('brow'))copy.color.setHex(wardrobe.coat||0x526d85);
      copy.needsUpdate=true;return copy;
     };
     o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
    });
   }
   const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   if(!Number.isFinite(size.y)||size.y<=0){reject(new Error('Invalid character bounds: '+name));return}
   const scale=(2.7/size.y)*(options.scale||1);model.scale.setScalar(scale);model.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
   model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});parent.add(model);if(hideFallback)hideFallback.visible=false;
   const mixer=new THREE.AnimationMixer(model),clips={};for(const c of g.animations)clips[c.name]=mixer.clipAction(c);
   const action=clips.Idle||clips.Idle_Neutral;if(action)action.play();characterActors.push({name,npcActor,mixer,clips,action,model,crowd:!!options.crowd,speedScale:options.speedScale||1});
   if(options.crowd&&hideFallback)hideFallback.visible=false;
   resolve();
  },undefined,reject);
 }).catch(err=>{environmentFailures++;console.error('Character failed:',name,err)});
 worldTasks.push(task);return task;
}
loadVisualCharacter('artem',npcs.friend);
for(const [asset,id] of [['manager','manager'],['shop','shop'],['dj','dj'],['host','host'],['collector','kid']])loadVisualCharacter(asset,npcs[id]);
// Reuse the existing acquaintance's gameplay root and save field; no duplicate NPC.
const mashaRoot=npcs.vera.root;const mashaVisual=loadVisualCharacter('masha',npcs.vera);
// The high-detail user splat remains the normal presentation model. During a
// vehicle-avoidance event, the compatible skinned Masha proxy is shown briefly
// and plays its authored Roll clip; the Mixamo Combat-Dodge file is retained as
// an incoming source asset because its skeleton has not been safely retargeted.
function loadUserSplat(key,npcActor,stockTask){
 if(!window.ShapelSplats?.VSplatLoader)return;
 const url=(window.SHAPEL_SPLATS||{})[key]||'assets/splats/'+key+'.vsplat';
 const task=Promise.all([stockTask,new window.ShapelSplats.VSplatLoader().loadAsync(url)]).then(([,model])=>{
  const actor=characterActors.find(a=>a.npcActor===npcActor);
  model.name='UserSplat_'+key;
   // The full-resolution Masha capture is taller than the previous 48k capture.
   // 1.31 preserves approximately the same in-world height as the old 1.45 scale.
   model.scale.setScalar(key==='masha'?1.31:1.45);npcActor.root.add(model);
  if(actor){actor.model.visible=false;actor.splat=model;actor.replacedBySplat=true}else npcActor.body.visible=false;
 }).catch(err=>{console.warn('User splat unavailable; stock character retained:',key,err)});
 worldTasks.push(task);
}
loadUserSplat('masha',npcs.vera,mashaVisual);
crowdSpawns.forEach(([x,z],i)=>{
 const id='passerby_'+String(i+1).padStart(2,'0');
 const wardrobe=crowdWardrobes[i];
 const crowdVisual=loadVisualCharacter(crowdAssets[i%crowdAssets.length],npcs[id],{
  crowd:true,wardrobe:{coat:wardrobe[0],skin:wardrobe[1],hair:wardrobe[2]},
  scale:.91+(i%5)*.035,speedScale:.94+(i%7)*.02
 });
 if(i===0)loadUserSplat('young-man',npcs[id],crowdVisual);
});


function sign(label,x,z,color=0x253b38){let canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;let ctx=canvas.getContext('2d');ctx.fillStyle='#273e37';ctx.fillRect(0,0,512,128);ctx.fillStyle='#e5f2be';ctx.font='bold 48px sans-serif';ctx.textAlign='center';ctx.fillText(label,256,82);let tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;let m=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide});let board=new THREE.Mesh(new THREE.PlaneGeometry(4,1),m);board.position.set(x,3,z);scene.add(board);box(.12,2.5,.12,M.dark,x-1.8,1.25,z);box(.12,2.5,.12,M.dark,x+1.8,1.25,z)}
sign('МАГАЗИН',12,15);sign('ДОМ КУЛЬТУРЫ',3,-21);sign('ОСТАНОВКА',-13,-11);sign('ПАРК',19,6);
// Repeated street details, intentionally kept low-poly for mobile.
for(const [x,z] of [[-9,10],[10,10],[-11,-10],[7,-16]]){const fallback=new THREE.Group();scene.add(fallback);box(.8,1.15,.8,M.dark,x,.58,z,fallback);box(.95,.15,.95,M.black,x,1.2,z,fallback);loadWorldModel('kay-trash_a',{x,z,width:.8,height:1.2,depth:.8},fallback)}
for(let z=-25;z<=25;z+=5){box(.14,.9,.14,M.white,-7,.5,z);box(.14,.9,.14,M.white,7,.5,z)}
for(let x=-27;x<=27;x+=5){box(.14,.9,.14,M.white,x,.5,-7);box(.14,.9,.14,M.white,x,.5,7)}
// A small playground and a park make the locations visually distinct.
for(let x of [17,23]){cylinder(.1,.1,3,M.red,x,1.5,13);};box(6,.15,.15,M.yellow,20,3,13);for(let x of [18.2,21.8]){box(.08,2,.08,M.dark,x,1.8,13);box(1,.12,.6,M.brown,x,.85,13)}
for(let x of [-18,-15,-12]){const fallback=new THREE.Group();scene.add(fallback);box(2,.18,.7,M.brown,x,.8,-14,fallback);box(.15,.7,.15,M.dark,x-.7,.4,-14,fallback);box(.15,.7,.15,M.dark,x+.7,.4,-14,fallback);loadWorldModel('kay-bench',{x,z:-14,width:2,height:1.35,depth:.8},fallback)}
for(const [x,z] of [[-15,18],[11,18],[23,16],[17,20]])loadWorldModel('kay-bush',{x,z,width:1.4,height:.9,depth:1.2},null);
window.SHAPEL_ENV_READY=Promise.all(worldTasks).then(()=>{envReady=true;readyState();return {placements:worldTasks.length,failures:environmentFailures}});
const places={friend:npcs.friend.root.position,manager:npcs.manager.root.position,shop:npcs.shop.root.position,dj:npcs.dj.root.position,host:npcs.host.root.position,kid:npcs.kid.root.position,vera:npcs.vera.root.position,date:new THREE.Vector3(22,0,-9),park:new THREE.Vector3(15,0,-13),secret:new THREE.Vector3(-29,0,4),poster:new THREE.Vector3(-5,0,-20)};
const marker=new THREE.Mesh(new THREE.TorusGeometry(1.3,.08,8,32),new THREE.MeshBasicMaterial({color:0xe3ff69}));marker.rotation.x=Math.PI/2;marker.position.y=.2;scene.add(marker);
const deliveryMarker=new THREE.Mesh(new THREE.TorusGeometry(1.85,.08,8,32),new THREE.MeshBasicMaterial({color:0xff9e6d}));deliveryMarker.rotation.x=Math.PI/2;deliveryMarker.position.y=.23;deliveryMarker.visible=false;scene.add(deliveryMarker);
let state,paused=false,dialogOpen=false,elapsed=0,toastTimer=0,dashCooldown=0,dashTime=0,speed=0,jumpVelocity=0,cameraYaw=0,inCar=false,carSpeed=0,deliveryTime=null,deliverySavedSecond=null,quality='high';
const heroLocomotion=createLocomotion();
function resetHeroLocomotion(){
 Object.assign(heroLocomotion,createLocomotion());speed=0;dashTime=0;jumpVelocity=0;
 for(const limb of [hero.l,hero.r,hero.la,hero.ra])limb.rotation.x=0;
 hero.body.position.y=0;hero.body.rotation.z=0;
 if(modelParts){for(const limb of Object.values(modelParts))limb.rotation.x=0;heroModel.position.y=0;heroModel.rotation.z=0;}
}
let vehicleState=createVehicleState();const input={x:0,z:0,keys:{},brakeTouch:false,handbrakeTouch:false}, clock=new THREE.Clock();const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const SAVE='shapel-legend-save-v1';let canSave=true;function save(){try{state.mapVersion=CITY_MAP_VERSION;if(atHome()){state.homeX=hero.root.position.x;state.homeZ=hero.root.position.z}else{state.x=hero.root.position.x;state.z=hero.root.position.z}state.carX=ride.group.position.x;state.carZ=ride.group.position.z;state.carYaw=ride.group.rotation.y;state.driving=inCar;state.deliveryRemaining=state.delivery===1?deliveryTime:null;state.mashaX=npcs.vera.root.position.x;state.mashaZ=npcs.vera.root.position.z;localStorage.setItem(SAVE,JSON.stringify(state));canSave=true}catch(e){if(canSave)toast('Сохранение недоступно в этом браузере');canSave=false}}
function load(){try{return decodeSave(localStorage.getItem(SAVE),cl)}catch(e){return null}}
const SAVE_BACKUP=SAVE+'-import-backup';
function snapshotForExport(){return {...state,mapVersion:CITY_MAP_VERSION,x:atHome()?state.x:hero.root.position.x,z:atHome()?state.z:hero.root.position.z,homeX:atHome()?hero.root.position.x:state.homeX,homeZ:atHome()?hero.root.position.z:state.homeZ,carX:ride.group.position.x,carZ:ride.group.position.z,carYaw:ride.group.rotation.y,driving:inCar,deliveryRemaining:state.delivery===1?deliveryTime:null,mashaX:npcs.vera.root.position.x,mashaZ:npcs.vera.root.position.z};}
function saveNotice(title,text){dialog('СОХРАНЕНИЕ',title,text)}
function exportProgress(){
 try{
  const data=state?snapshotForExport():load();
  if(!data){saveNotice('Нет сохранения','Сначала начни игру и сохрани прогресс.');return}
  const blob=new Blob([serializePortableSave(data,cl)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='shapel-progress.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  saveNotice('Файл подготовлен','Браузер скачивает shapel-progress.json. Храни этот файл отдельно: он нужен для переноса прогресса.');
 }catch(e){saveNotice('Не удалось создать файл','Прогресс не изменён. '+e.message)}
}
function importConfirmation(data,isBackup=false){
 const origin=isBackup?'резервную копию':'выбранный файл';
 dialog('ПЕРЕНОС СОХРАНЕНИЯ','Проверка перед заменой','Источник: '+origin+'. Этап: '+data.stage+' из 7; деньги: '+data.money+' ₽; предметов: '+data.inventory.length+'. Текущее сохранение будет заменено, а его предыдущая версия останется в резервной копии этого браузера. Старые поля и координаты могут быть приведены к поддерживаемому формату.',[
  ['Заменить сохранение',()=>{
   try{const hadSave=replaceStoredSave(localStorage,SAVE,SAVE_BACKUP,data);canSave=true;$('continue').classList.remove('hidden');saveNotice('Сохранение перенесено','Выбери «Продолжить» в главном меню. '+(hadSave?'Для отмены замены открой предыдущую копию в этом же браузере.':'Ранее сохранения в этом браузере не было.'))}
   catch(e){saveNotice('Замена не выполнена','Браузер не сохранил данные. Прежнее сохранение не заменено; проверь доступ к хранилищу и свободное место.')}
  }],['Отмена',()=>{}]
 ]);
}
function portableMenu(){
 if(state){dialog('ПРОГРЕСС','Резервная копия','Скачай текущий прогресс в файл. Для импорта или восстановления сначала вернись в главное меню, перезагрузив страницу после сохранения.',[['Скачать прогресс',exportProgress],['Назад',()=>{}]]);return}
 dialog('ПРОГРЕСС','Резервная копия','Можно скачать прогресс, загрузить файл или вернуть предыдущую копию после импорта. Импорт меняет сохранение только после подтверждения.',[
  ['Скачать прогресс',exportProgress],['Загрузить файл',()=>{$('saveFile').value='';$('saveFile').click()}],
  ['Восстановить предыдущую копию',()=>{try{const raw=localStorage.getItem(SAVE_BACKUP);if(!raw){saveNotice('Копии пока нет','Она создаётся перед заменой существующего сохранения при импорте.');return}importConfirmation(parsePortableSave(raw,cl),true)}catch(e){saveNotice('Копия недоступна',e.message)}}],['Назад',()=>{}]
 ]);
}
$('backupBtn').onclick=portableMenu;
$('saveFile').onchange=async()=>{
 const file=$('saveFile').files?.[0];if(!file)return;
 try{if(file.size>MAX_SAVE_BYTES)throw new Error('Файл слишком большой');const raw=await file.text();const data= parsePortableSave(raw,cl);if(state)throw new Error('Импорт доступен только в главном меню');importConfirmation(data)}
 catch(e){saveNotice('Файл не принят',e.message+' Прогресс не изменён.')}
 finally{$('saveFile').value=''}
};
function syncMissionMarker(){const t=atHome()||state.newOpening&&state.openingComplete?null:targetIds[state.stage];marker.visible=!!t;if(t){marker.position.x=places[t].x;marker.position.z=places[t].z}}
function syncDeliveryIndicator(){
 const active=state.delivery===1;deliveryMarker.visible=active;
 if(active){deliveryMarker.position.x=places.dj.x;deliveryMarker.position.z=places.dj.z;}
 $('deliveryIndicator').classList.toggle('hidden',!active);
 if(active)$('deliveryIndicator').textContent=deliveryTime===null?'ДОСТАВКА · СЯДЬ В МАШИНУ · ОРАНЖЕВАЯ МЕТКА':'ДОСТАВКА · ОСТАНОВКА · '+Math.ceil(deliveryTime)+' С';
}
function sync(){syncMissionMarker();syncDeliveryIndicator();if(atHome()){ $('cells').textContent=state.rep;$('points').textContent=state.money;$('mission').textContent=state.introSeen?'Выйди во двор':'Возьми телефон у кровати';$('missionHint').textContent=state.introSeen?'Дверь у дальней стены':'Подойди и нажми «Действие»';return}if(state.newOpening&&state.openingComplete){$('cells').textContent=state.rep;$('points').textContent=state.money;$('mission').textContent='Начало завершено';$('missionHint').textContent='Продолжение сюжета ещё разрабатывается';return}$('cells').textContent=state.rep;$('points').textContent=state.money;$('mission').textContent=goals[state.stage];$('missionHint').textContent=hints[state.stage]}
function toast(s){$('toast').textContent=s;$('toast').classList.remove('hidden');toastTimer=3}
let lookPointer=null,lastLookX=0,padPointer=null;
function resetControls(){input.keys={};input.x=input.z=0;input.brakeTouch=false;input.handbrakeTouch=false;lookPointer=null;padPointer=null;$('stick').style.transform='translate(0,0)'}
function closeDialog(){dialogOpen=false;paused=false;$('modal').classList.add('hidden');$('choices').replaceChildren();$('modalBtn').classList.remove('hidden');clock.getDelta()}
function dialog(label,title,text,choices){dialogOpen=true;paused=true;resetControls();$('modalIcon').textContent='✦';$('modalLabel').textContent=label;$('modalTitle').textContent=title;$('modalText').textContent=text;$('modal').classList.remove('hidden');$('choices').replaceChildren();$('modalBtn').classList.toggle('hidden',!!choices);$('modalBtn').onclick=closeDialog;if(choices)for(let c of choices){let b=document.createElement('button');b.textContent=c[0];b.onclick=()=>{if(audio)audio.play();closeDialog();c[1]()};$('choices').appendChild(b)}}
function introShow(kicker,title,body,choices,nextLabel,nextAction){const root=$('introOverlay');root.classList.remove('hidden','phone-view');$('introKicker').textContent=kicker;$('introTitle').textContent=title;$('introBody').innerHTML=body;$('introChoices').replaceChildren();$('introNext').textContent=nextLabel||'ДАЛЕЕ  ↗';$('introNext').disabled=!!choices;$('introNext').onclick=()=>{if(nextAction)nextAction()};if(choices)for(const item of choices){const b=document.createElement('button');b.textContent=item[0];b.onclick=()=>{if(audio)audio.play();item[1]();};$('introChoices').appendChild(b)}}
function finishIntro(){input.keys={};input.x=input.z=0;state.introSeen=true;save();$('introOverlay').classList.add('hidden');paused=false;sync();toast('Сообщение Дербана сохранено в телефоне');clock.getDelta()}
function startIntro(){paused=true;input.keys={};input.x=input.z=0;introShow('NIGHTSHIFT ORIGINAL · 08:15','Утро больших планов','Район только просыпается. Шапель собирается выйти, когда телефон коротко вибрирует. На экране — новое сообщение от Дербана.',null,'ОТКРЫТЬ СООБЩЕНИЕ',()=>state.phoneReply?introAfterReply(phoneResponse(state.phoneReply)):introMessage())}
function introMessage(){introShow('ТЕЛЕФОН · СООБЩЕНИЯ','Дербан',`<span class="sms"><small>ДЕРБАН · 08:15</small>Проснулся? Есть дело. Встретимся во дворе у подъезда. Давно не виделись — есть о чём поговорить.</span><span class="sms"><small>ДЕРБАН · 08:15</small>Давай встретимся у подъезда. И ещё: вечером хочу поговорить про клуб «Оскар». Кажется, там для нас может найтись кое-что интересное.</span><span class="sms me"><small>ТВОЙ ОТВЕТ</small>Что написать Дербану?</span>`,[['«Уже выхожу. Разберёмся вместе»',()=>{state.phoneReply='ready';state.friendship=Math.min(1,(state.friendship||0)+1);introAfterReply('Дербан: Отлично. Знал, что на тебя можно рассчитывать. Не тяни — я во дворе.')}],['«Что задумал на вечер?»',()=>{state.phoneReply='details';introAfterReply('Дербан: Расскажу при встрече. Спускайся во двор.')}],['«Опять у тебя секретный план?»',()=>{state.phoneReply='tease';state.friendship=Math.max(-1,(state.friendship||0)-1);introAfterReply('Дербан: Это не секретный план. Это план с ограниченным доступом к деталям. Жду во дворе.')}]],null,null)}
function phoneResponse(reply){return reply==='ready'?'Дербан: Отлично. Знал, что на тебя можно рассчитывать. Не тяни — я во дворе.':reply==='details'?'Дербан: Расскажу при встрече. Спускайся во двор.':'Дербан: Это не секретный план. Это план с ограниченным доступом к деталям. Жду во дворе.'}
function introAfterReply(reply){save();introShow('ТЕЛЕФОН · СООБЩЕНИЯ','Сообщение отправлено',`<span class="sms me"><small>ШАПЕЛЬ · СЕЙЧАС</small>${state.phoneReply==='ready'?'Уже выхожу. Разберёмся вместе.':state.phoneReply==='details'?'Что задумал на вечер?':'Опять у тебя секретный план?'}</span><span class="sms"><small>ДЕРБАН · СЕЙЧАС</small>${reply}</span><p>Переписка сохранится в телефоне. Теперь можно выйти во двор и встретиться с другом.</p>`,null,'УБРАТЬ ТЕЛЕФОН',()=>finishIntro())}
function openPhone(){if(!state||paused)return;if(atHome()&&!state.introSeen){toast('Телефон на тумбочке у кровати');return}paused=true;const reply=state.phoneReply;if(!reply){introShow('ТЕЛЕФОН · СООБЩЕНИЯ','Дербан','В этом сохранении переписки пока нет.',null,'ЗАКРЫТЬ ТЕЛЕФОН',()=>{$('introOverlay').classList.add('hidden');input.keys={};input.x=input.z=0;paused=false;clock.getDelta()});$('introOverlay').classList.add('phone-view');return}const sent=reply==='ready'?'Уже выхожу. Разберёмся вместе.':reply==='details'?'Что задумал на вечер?':reply==='tease'?'Опять у тебя секретный план?':'Пока не ответил';introShow('ТЕЛЕФОН · СОХРАНЁННЫЙ ЧАТ','Дербан',`<span class="sms"><small>ДЕРБАН · 08:15</small>Встретимся во дворе у подъезда. И вечером поговорим про клуб «Оскар».</span><span class="sms me"><small>ШАПЕЛЬ · ТВОЙ ОТВЕТ</small>${sent}</span><p>Твой ответ: ${reply||'ещё не выбран'}.</p>`,null,'ЗАКРЫТЬ ТЕЛЕФОН',()=>{$('introOverlay').classList.add('hidden');input.keys={};input.x=input.z=0;paused=false;clock.getDelta()});$('introOverlay').classList.add('phone-view')}
function begin(data){if(!modelReady||!carReady||!envReady)return;state=data;resetHeroLocomotion();applyWeather();const resident=npcs.vera;resident.homeX=22;resident.homeZ=state.date===2?-9:9;resident.root.position.set(Number.isFinite(data.mashaX)?cl(data.mashaX,20,24):22,0,Number.isFinite(data.mashaZ)?cl(data.mashaZ,-9,10):(state.date===2?-9:9));resident.behavior.index=1;resident.behavior.wait=0;resident.behavior.evadeTimer=0;resident.behavior.evadeCooldown=0;resident.behavior.state='walking';jumpVelocity=0;carSpeed=0;vehicleState=createVehicleState({yaw:Number.isFinite(data.carYaw)?data.carYaw:0});suspensionState=createSuspensionState();deliveryTime=state.delivery===1?restoreDeliveryTimer(data.deliveryRemaining,data.driving===true):null;deliverySavedSecond=deliveryTime===null?null:Math.ceil(deliveryTime);hero.root.rotation.y=Math.PI;ride.group.position.set(Number.isFinite(data.carX)?cl(data.carX,-CITY_BOUNDS.vehicleX,CITY_BOUNDS.vehicleX):-13,0,Number.isFinite(data.carZ)?cl(data.carZ,-CITY_BOUNDS.vehicleZ,CITY_BOUNDS.vehicleZ):5);ride.group.rotation.y=Number.isFinite(data.carYaw)?data.carYaw:0;const safeCar=findNearestSafeVehiclePosition(ride.group.position.x,ride.group.position.z,ride.group.rotation.y,obstacles,vehicleBoundsForSave(data.mapVersion));if(safeCar&&safeCar.moved){ride.group.position.x=safeCar.x;ride.group.position.z=safeCar.z;toast('Позиция автомобиля скорректирована: старое сохранение пересекало препятствие')}else if(!safeCar)toast('Нет безопасного места рядом с сохранённым автомобилем');inCar=data.driving===true;setCarControls(inCar);hero.root.visible=!inCar;hero.root.position.set(inCar?ride.group.position.x:data.x,0,inCar?ride.group.position.z:data.z);if(!inCar&&!atHome()){const safe=findSafePedestrianPosition(hero.root.position.x,hero.root.position.z,obstacles,ride.group.position,{x:CITY_BOUNDS.pedestrianX,z:CITY_BOUNDS.pedestrianZ});if(safe&&safe.moved){hero.root.position.set(safe.x,0,safe.z);toast('Позиция героя скорректирована: сохранение пересекало препятствие')}else if(!safe)toast('Не удалось найти безопасное место рядом с героем')}paused=false;$('menu').classList.add('hidden');$('ui').classList.remove('hidden');if(atHome())enterHome();else{scene.add(hero.root);$('minimap').classList.remove('hidden');$('ui').classList.remove('at-home')}sync();if(!atHome()){if(state.stage===0&&!state.introSeen)startIntro();else if(state.stage===0&&!state.newOpening)dialog('ПРОЛОГ','Утро больших планов',prologue.opening)}clock.getDelta()}
function atHome(){return state?.place==='home'}
function enterHome(){apartment.scene.add(hero.root);hero.root.visible=true;const x=state.homeX,z=state.homeZ;hero.root.position.set(isApartmentBlocked(x,z)?APARTMENT.spawn.x:x,0,isApartmentBlocked(x,z)?APARTMENT.spawn.z:z);hero.root.rotation.y=APARTMENT.spawn.yaw;$('minimap').classList.add('hidden');$('ui').classList.add('at-home');homeCamera(1,true)}
function homeCamera(dt,snap=false){const p=hero.root.position,aspect=innerWidth/innerHeight,tall=aspect<1;const x=p.x*(tall?.85:.25),back=tall?Math.min(1.45,.8/aspect):1;const want=new THREE.Vector3(x,1+8.6*back,p.z*.2+10.8*back);if(snap)camera.position.copy(want);else camera.position.lerp(want,1-Math.exp(-dt*5));camera.lookAt(x,1,p.z*.25-.9)}
function finishMeeting(choice,amount){state.introChoice=choice;state.friendship=phoneFriendship(amount);state.openingComplete=true;sync();save();dialog('ВСТРЕЧА','Начало истории','Друзья договорились встретиться позже. Это конец нового вступления; продолжение ещё создаётся. Можно исследовать район.')}
function homeAction(){const point=nearbyApartmentPoint(hero.root.position);if(!point){toast('Подойди к телефону или двери');return}if(point.id==='phone'){if(state.introSeen){openPhone();return}paused=true;resetControls();if(state.phoneReply)introAfterReply(phoneResponse(state.phoneReply));else introMessage();return}if(!state.introSeen){toast('Сначала прочитай сообщение Дербана');return}state.place='street';scene.add(hero.root);hero.root.position.set(COURTYARD.doorStep.x,0,COURTYARD.doorStep.z);hero.root.rotation.y=Math.PI/2;cameraYaw=.55;speed=0;resetControls();$('minimap').classList.remove('hidden');$('ui').classList.remove('at-home');camera.position.set(COURTYARD.doorStep.x+Math.sin(cameraYaw)*9.5,6.8,COURTYARD.doorStep.z+Math.cos(cameraYaw)*9.5);sync();save();toast('Дербан ждёт во дворе')}
function updateHome(dt){const m=resolveMovementInput(input.x,input.z,input.keys),p=hero.root.position,px=p.x,pz=p.z;speed+=((4.2*m.amount)-speed)*(1-Math.exp(-dt*9));if(m.amount){let nx=p.x+m.x*speed*dt,nz=p.z+m.z*speed*dt;if(!isApartmentBlocked(nx,p.z))p.x=nx;if(!isApartmentBlocked(p.x,nz))p.z=nz;const target=Math.atan2(m.x,m.z),delta=Math.atan2(Math.sin(target-hero.root.rotation.y),Math.cos(target-hero.root.rotation.y));hero.root.rotation.y+=delta*(1-Math.exp(-dt*12))}stepLocomotion(heroLocomotion,dt,Math.hypot(p.x-px,p.z-pz),false,false);apartment.update(elapsed,!state.introSeen);const point=nearbyApartmentPoint(p);$('prompt').classList.toggle('hidden',!point);if(point)$('prompt').textContent=point.label;if(toastTimer>0&&(toastTimer-=dt)<=0)$('toast').classList.add('hidden')}
function advance(n,rep=0,money=0){if(audio)audio.play();state.stage=n;state.rep+=rep;state.money+=money;sync();save()}
function isBlocked(x,z){return isPedestrianBlocked(x,z,obstacles,inCar?null:ride.group.position)}
function nearInteraction(p){return activeInteractionPoints(state,places).some(v=>dist(p,v)<3)}
function canEnterCar(p){return dist(p,ride.group.position)<3.7&&!nearInteraction(p)}
// Update 07 shop: inventory only; the existing delivery remains available.
function districtShop(){
 const item=(name,price)=>{if(state.owned.includes(name)){toast('Эта вещь уже у тебя');return}if(state.money<price){toast('Не хватает денег: нужно '+price+' ₽');return}state.money-=price;state.owned.push(name);state.inventory.push(name);save();sync();toast(name+' добавлены в рюкзак')};
 dialog('МАГАЗИН РАЙОНА','Небольшие покупки','Баланс: '+state.money+' ₽. Покупки попадают в рюкзак; одежда пока не меняет внешний вид героя.',[
  ['Куртка района — 45 ₽'+(state.owned.includes('Куртка района')?' · куплена':''),()=>item('Куртка района',45)],
  ['Кроссовки — 30 ₽'+(state.owned.includes('Кроссовки')?' · куплены':''),()=>item('Кроссовки',30)],
  ['Кофе — 8 ₽',()=>{if(state.money<8){toast('Не хватает денег: нужно 8 ₽');return}state.money-=8;state.coffeeCount++;state.inventory.push('Кофе');save();sync();toast('Кофе добавлен в рюкзак')}],
  ['Назад',()=>{}]]);
}
function deliveryOffer(){if(state.delivery===1)dialog('ДОСТАВКА','Маршрут открыт',deliveryTime===null?'Садись в автомобиль и отвези коробку на остановку. Время начнётся при посадке.':'Доставка идёт: осталось '+Math.ceil(deliveryTime)+' секунд. Таймер продолжает идти и пешком, пока игра не на паузе.');else if(state.delivery===2)dialog('ДОСТАВКА','Заказ завершён','Этот заказ уже выполнен.');else dialog('ПОБОЧНОЕ ДЕЛО','Срочная доставка','Продавец: «Отвези коробку на остановку за 45 секунд. Отсчёт начнётся после посадки и продолжится, если выйти из машины. Пауза останавливает время. Осторожно: внутри что-то очень хрупкое. Моя надежда на пунктуальность».',[['Взять заказ',()=>{state.delivery=1;deliveryTime=null;deliverySavedSecond=null;save();syncDeliveryIndicator();toast('Заказ принят: садись в автомобиль')}],['Позже',()=>{}]])}
function phoneFriendship(base){return cl(base+(state.phoneReply==='ready'?1:state.phoneReply==='tease'?-1:0),-1,1)}
function talk(){if(!state||paused)return;if(audio)audio.play();if(atHome()){homeAction();return}let p=hero.root.position;
if(inCar){exitCar();return}
if(canEnterCar(p)){enterCar();return}
if(state.newOpening&&state.stage===0&&dist(p,places.friend)<3){if(state.openingComplete){dialog('ДЕРБАН','До встречи','Дербан: «Увидимся! План составим без спешки».');return}dialog('ВСТРЕЧА ВО ДВОРЕ','Два эксперта','Дербан: «Наконец-то! Я уже составил план».\nШапель: «Для чего?»\nДербан: «Это пункт номер два».\n\nДрузья обсуждают вечер и клуб «Оскар». Как ответить?', [['Поддержать друга',()=>finishMeeting('support',1)],['Пошутить над планом',()=>finishMeeting('brag',-1)],['Спросить подробности',()=>finishMeeting('listen',0)],['Предложить обсудить вместе',()=>finishMeeting('delegate',1)]]);return}
if(state.stage===0&&dist(p,places.friend)<3){const phoneLine=state.phoneReply==='ready'?'\nДербан: «Вижу, ты уже в деле. Вот это скорость».':state.phoneReply==='details'?'\nДербан: «Хорошо, что спросил про колонку. Давай восстановим события по порядку».':state.phoneReply==='tease'?'\nДербан: «Секретность — основа любой великой операции. Ладно, сейчас всё объясню».':'';dialog(chapters[0],'План двух экспертов',prologue.friend+phoneLine,[
['Помочь вместе',()=>{state.introChoice='support';state.friendship=phoneFriendship(1);advance(1);dialog('ОПЕРАЦИЯ НАЧАЛАСЬ','Командный план',prologue.support)}],
['Произвести впечатление',()=>{state.introChoice='brag';state.friendship=phoneFriendship(-1);advance(1);dialog('ОПЕРАЦИЯ НАЧАЛАСЬ','Личный бренд',prologue.brag)}],
['Сначала выяснить детали',()=>{state.introChoice='listen';state.friendship=phoneFriendship(0);advance(1);dialog('ОПЕРАЦИЯ НАЧАЛАСЬ','Без лишнего шума',prologue.listen)}],
['Разделить обязанности',()=>{state.introChoice='delegate';state.friendship=phoneFriendship(1);advance(1);dialog('ОПЕРАЦИЯ НАЧАЛАСЬ','План на двоих',prologue.delegate)}]])}
else if(state.stage===1&&dist(p,places.shop)<3){advance(2,1);dialog(chapters[1],'Свидетель с чеком',prologue.shop+(state.introChoice==='listen'?prologue.shopListen:state.introChoice==='delegate'?prologue.shopDelegate:''))}
else if(state.stage===2&&dist(p,places.dj)<3){advance(3,1);dialog(chapters[2],'Диджей без звука',prologue.dj)}
else if(state.stage===3&&dist(p,places.park)<3){state.inventory.push('Колонка');advance(4,2);dialog(chapters[3],'Важная находка',prologue.found)}
else if(state.stage===4&&dist(p,places.dj)<3){dialog(chapters[4],'Проверка звука',prologue.check,[
['Сначала питание',()=>{state.rep+=2;state.money+=10;advance(5);dialog('ПРОВЕРКА','Идеальный запуск',prologue.success) }],
['Сразу музыку',()=>{state.money+=5;advance(5);dialog('ПРОВЕРКА','Эффектно, но громко',prologue.wrong) }]])}
else if(state.stage===5&&dist(p,places.manager)<3){dialog(chapters[5],'Чья это заслуга?',prologue.choice,[
['Поделиться заслугой с диджеем',()=>{state.choice='team';advance(6,3);dialog('РЕШЕНИЕ','Командная работа',prologue.team) }],
['Заявить, что всё сделал сам',()=>{state.choice='solo';advance(6,-1,20);dialog('РЕШЕНИЕ','Персональный бренд',prologue.solo) }]])}
else if(state.stage===6&&dist(p,places.host)<3){state.ending=state.rep>=5&&state.choice==='team'?'legend':'scandal';let title=state.ending==='legend'?'Легенда района':'Легенда с оговорками';let text=state.choice==='team'?prologue.teamEnding:prologue.soloEnding;advance(7,0,30);dialog('КОНЕЦ ПРОЛОГА',title,text+(state.introChoice==='listen'?prologue.friendListen:state.introChoice==='delegate'?prologue.friendDelegate:state.friendship>0?prologue.friendGood:state.friendship<0?prologue.friendBrag:prologue.friendLegacy)+prologue.endNote)}
else if(state.stage>=7&&dist(p,places.manager)<3){const done=state.workCount;dialog('ПОДРАБОТКА','Дела района','Пока это упрощённая смена: награда начисляется сразу, отдельного поручения нет. Всего смен: '+done+' из 3. Заработано: '+state.workTotal+' ₽.',[[done>=3?'Лимит смен исчерпан':'Выполнить смену — 25 ₽',()=>{if(state.workCount>=3){toast('Лимит смен исчерпан');return}state.workCount++;state.workTotal+=25;state.money+=25;state.rep++;save();sync();dialog('СМЕНА ЗАВЕРШЕНА','Расчёт','Получено 25 ₽ и +1 репутация. Это упрощённое начисление, без отдельной мини-игры.')}],['Позже',()=>{}]])}
else if(state.stage>=7&&dist(p,places.shop)<3){dialog('ПРОДАВЕЦ','Чем помочь?', 'Выбери магазин или существующее поручение по доставке.',[['Магазин',districtShop],['Доставка',deliveryOffer],['Пока ничего',()=>{}]])}
else if(dist(p,places.shop)<3&&state.stage!==1&&state.delivery!==2){deliveryOffer()}
else if(state.date===1&&dist(p,places.date)<3&&dist(p,places.vera)<3&&dist(places.vera,places.date)<1){state.date=2;state.rep+=1;save();sync();dialog('ВСТРЕЧА В ПАРКЕ','Кофе без громких слов','Маша: «Не обязательно быть легендой, чтобы быть приятным собеседником».\nШапель: «Отлично, значит моё резюме на три страницы было лишним».\n\nОни договариваются встретиться снова. +1 репутации.')}
else if(dist(p,places.vera)<3){if(state.date===0)dialog('ЗНАКОМСТВО','Разговор с Машей (Грязнулькой)','Маша — взрослая художница, которая готовит районный фестиваль. Она спрашивает, чем Шапель действительно интересуется.',[['Честно: пока ищу своё дело',()=>{state.date=1;state.rep+=1;save();sync();dialog('НОВОЕ ЗНАКОМСТВО','Приглашение','Маша: «За честность плюс. Я собираюсь в парк за кофе. Приходи, если хочешь поговорить». Место встречи отмечено синей точкой.') }],['Сказать, что я директор района',()=>{state.rep-=1;state.date=3;save();sync();dialog('РАЗГОВОР','Неловкая пауза','Маша: «Тогда, директор, начните с того, чтобы не назначать себя директором». Она уходит на встречу с друзьями.') }]]);else dialog('МАША','Продолжение',state.date===1?'«Иду к аллее. Встретимся там».':state.date===2?'«Привет! Сегодня без директора района?»':'«Здравствуйте, директор. У вас, наверное, много дел».')}
else if(dist(p,places.kid)<3){if(state.side===0){state.side=1;save();dialog('ПОБОЧНОЕ ДЕЛО','Потерянная наклейка','Местный коллекционер просит найти его редкую наклейку. Говорит, ветер унёс её в сторону западной парковки. Ищи там, где заканчиваются дома.')}else if(state.side===2){state.side=3;state.inventory=state.inventory.filter(x=>x!=='Редкая наклейка');state.rep+=2;state.money+=15;save();sync();dialog('ДЕЛО ЗАКРЫТО','Коллекция спасена','«Спасибо! Это лимитированный выпуск. Таких всего десять тысяч». +2 репутации, +15 рублей.')}else dialog('ЖИТЕЛЬ','Коллекционер',state.side===1?'«Ищи на западной парковке, за домом!»':'«Моя коллекция в безопасности. Пока не подует ветер».')}
else if(dist(p,places.secret)<3){if(state.side===1){state.side=2;state.inventory.push('Редкая наклейка');save();dialog('НАХОДКА','Редкая наклейка','На обороте написано: «Не является финансовой рекомендацией». Верни её коллекционеру.')}else if(!state.secret){state.secret=true;state.money+=10;save();sync();dialog('СЕКРЕТ','Сокровище парковки','Ты нашёл 10 рублей и записку: «Если ищете смысл жизни — он уехал на автобусе».')}else toast('Здесь больше ничего нет')}
else if(dist(p,places.friend)<3){dialog('ДЕРБАН','Стратег на связи',state.friendship>0?'«Мы команда. Я отвечаю за план, ты за последствия. Шучу. Почти».':state.friendship<0?'«Я всё ещё рядом для масштаба. Считай это моей ролью в операции».':'«У меня есть план. Теперь бы узнать, для чего».')}
else {let names=[['manager','Организатор','«Порядок — это хаос, который заполнил заявление».'],['shop','Продавец','«Акция дня: приходите завтра».'],['dj','Диджей','«Мой лучший трек пока не слышал никто. Даже я».'],['host','Ведущий','«Главное — уверенно произнести то, что не знаешь».']];let n=names.find(v=>dist(p,places[v[0]])<3);if(n)dialog('ЖИТЕЛЬ',n[1],n[2]);else toast('Подойди к человеку или отмеченному месту') }}
function journal(){if(!state||paused)return;if(state.newOpening){dialog('ЖУРНАЛ','Новое вступление',atHome()?(state.introSeen?'Выйди во двор и встреться с Дербаном.':'Подойди к телефону у кровати и прочитай сообщение Дербана.'):(state.openingComplete?'Вступление завершено. Продолжение ещё разрабатывается.':'Поговори с Дербаном во дворе.')+'\n\nРепутация: '+state.rep+' · Деньги: '+state.money+' ₽');return}let side=['не начато — поговори с коллекционером в парке','найди наклейку у западной парковки','верни наклейку коллекционеру','выполнено'][state.side];dialog('ЖУРНАЛ',chapters[state.stage],goals[state.stage]+'\n\nПобочное дело: '+side+'\n\nРюкзак: '+(state.inventory.join(', ')||'пусто')+'\nЗнакомство: '+(['поговори с Машей у площадки','встреча в парке','встреча состоялась','разговор завершён'][state.date]||'не начато')+'\nДоставка: '+(['не начата — спроси продавца','отвези заказ на остановку','завершена'][state.delivery]||'не начата')+'\nРепутация: '+state.rep+' · Деньги: '+state.money+' ₽\n\n'+(canSave?'Прогресс сохраняется автоматически.':'Сохранение недоступно: браузер запретил локальное хранилище.'))}
function jump(){if(!state||paused||atHome()||inCar||hero.root.position.y>.01)return;jumpVelocity=6.8}
function dash(){if(!state||paused||atHome()||inCar)return;if(dashCooldown>0){toast('Рывок ещё перезаряжается');return}dashCooldown=2;dashTime=.48;toast('Рывок!')}
function setCarControls(driving){
 input.brakeTouch=false;input.handbrakeTouch=false;
 $('jump').innerHTML=driving?'■<small>ТОРМОЗ</small>':'↑<small>ПРЫЖОК</small>';
 $('dash').innerHTML=driving?'◆<small>РУЧНИК</small>':'➤<small>РЫВОК</small>';
 $('jump').setAttribute('aria-label',driving?'Тормоз':'Прыжок');
 $('dash').setAttribute('aria-label',driving?'Ручник':'Рывок');
}
function enterCar(){resetHeroLocomotion();inCar=true;setCarControls(true);carSpeed=0;vehicleState=createVehicleState({yaw:ride.group.rotation.y});suspensionState=createSuspensionState();hero.root.visible=false;hero.root.position.set(ride.group.position.x,0,ride.group.position.z);if(state.delivery===1){deliveryTime=startDeliveryTimer(deliveryTime);deliverySavedSecond=Math.ceil(deliveryTime)}save();syncDeliveryIndicator();toast('В машине: стик или WASD — газ и поворот; действие — выйти')}
function exitCar(){if(Math.abs(carSpeed)>0.8){toast('Сначала остановись');return}let p=ride.group.position;let candidates=[[3,0],[-3,0],[0,3],[0,-3]];let dest=candidates.map(([x,z])=>({x:p.x+x,z:p.z+z})).find(q=>Math.abs(q.x)<=CITY_BOUNDS.pedestrianX&&Math.abs(q.z)<=CITY_BOUNDS.pedestrianZ&&!isBlocked(q.x,q.z));if(!dest){toast('Здесь нет места для выхода');return}resetHeroLocomotion();inCar=false;setCarControls(false);hero.root.visible=true;hero.root.position.set(dest.x,0,dest.z);save();toast('Вы вышли из машины')}
const trafficPedestrians=[];
function updateTraffic(dt){
 // A culled crowd model must not stop traffic as an invisible obstacle. Fallback
 // silhouettes still count if a character model failed to load.
 trafficPedestrians.length=0;
 for(const npc of Object.values(npcs))if(npc.root.visible&&npc.root.children.some(child=>child.visible))trafficPedestrians.push(npc.root.position);
 trafficSignalSeconds+=dt;const signal=getSignalState(trafficSignalSeconds,28);
 for(const lamp of trafficSignalLamps){if(!lamp.red?.material||!lamp.yellow?.material||!lamp.green?.material)continue;const axis=lamp.axis;lamp.red.material.emissiveIntensity=signal.greenAxis===axis?0.08:(signal.yellow&&signal.greenAxis!==axis?0.35:1.6);lamp.yellow.material.emissiveIntensity=signal.yellow&&signal.greenAxis===axis?1.5:0.06;lamp.green.material.emissiveIntensity=signal.greenAxis===axis&&!signal.yellow?1.6:0.06;}
 for(const car of trafficCars){const player=inCar?ride.group.position:hero.root.position;const speed=getTrafficTargetSpeed(car,trafficCars,player,inCar,car.speed,signal,trafficPedestrians);if(car.axis==='z'){car.group.position.z+=car.dir*speed*dt;if(car.group.position.z>car.zMax)car.group.position.z=car.zMin;if(car.group.position.z<car.zMin)car.group.position.z=car.zMax;}else{car.group.position.x+=car.dir*speed*dt;if(car.group.position.x>car.xMax)car.group.position.x=car.xMin;if(car.group.position.x<car.xMin)car.group.position.x=car.xMax;}}
}

function drive(dt){
 let ix=input.x+(input.keys.d||input.keys.ArrowRight?1:0)-(input.keys.a||input.keys.ArrowLeft?1:0);
 let iz=input.z+(input.keys.s||input.keys.ArrowDown?1:0)-(input.keys.w||input.keys.ArrowUp?1:0);
 const controls={
  throttle:cl(-iz,-1,1),
  brake:(input.keys[' ']||input.brakeTouch)?1:0,
  steer:cl(ix,-1,1),
  handbrake:(input.keys.Shift||input.handbrakeTouch)?1:0
 };
 const surface=state.rainEnabled?'wet':((Math.abs(ride.group.position.z)<=7||Math.abs(ride.group.position.x)<=7||Math.abs(Math.abs(ride.group.position.z)-30)<=4.5)?'dry':'low');
 const result=stepVehicle(vehicleState,controls,dt,surface);
 const nextX=ride.group.position.x+result.dx,nextZ=ride.group.position.z+result.dz;
 const yaw=ride.group.rotation.y+result.yawDelta;
 // SAT collision: oriented sedan footprint against the district's static AABBs.
 const blocked=isVehicleBlocked(nextX,nextZ,yaw,obstacles,{x:CITY_BOUNDS.vehicleX,z:CITY_BOUNDS.vehicleZ},{width:.98,length:1.72});
 if(blocked||isTrafficVehicleBlocking(nextX,nextZ,trafficCars)){
  vehicleState=createVehicleState({...vehicleState,speed:0,lateralSpeed:0,yawRate:0,lastLongitudinalAccel:0});
 }else{
  vehicleState=result.state;
  ride.group.position.x=nextX;ride.group.position.z=nextZ;
  ride.group.rotation.y=yaw;
 }
 carSpeed=vehicleState.speed;
 hero.root.position.set(ride.group.position.x,0,ride.group.position.z);
 // Visual-only spring response: this does not simulate wheel-ground contact.
 suspensionState=stepSuspension(suspensionState,dt,vehicleState.lastLongitudinalAccel,vehicleState.speed*vehicleState.yawRate);
 if(carBody){carBody.object.position.y=carBody.baseY-suspensionState.bodyHeave/1.18;carBody.object.rotation.x=carBody.baseRotX+suspensionState.bodyPitch;carBody.object.rotation.z=carBody.baseRotZ+suspensionState.bodyRoll}
 for(const wheel of carWheels){
  wheel.object.rotation.x=wheel.baseX+vehicleState.wheelRoll;
  wheel.object.rotation.y=wheel.baseY+(wheel.front?vehicleState.steerAngle:0);
  wheel.object.position.y=wheel.basePositionY+suspensionState.compression[wheel.index]/1.18;
 }
// Delivery timer is advanced by update() both inside and outside the car.

}

function updateDelivery(dt){
 if(state.delivery!==1||deliveryTime===null)return;
 deliveryTime=stepDeliveryTimer(deliveryTime,dt);
 if(inCar&&dist(ride.group.position,places.dj)<4){
  state.delivery=2;state.money+=30;state.rep+=2;deliveryTime=null;deliverySavedSecond=null;save();sync();
  dialog('ДОСТАВКА ЗАВЕРШЕНА','Успели!','Диджей открывает коробку: внутри ещё одна коробка и записка «не трясти». +30 рублей и +2 репутации.');return;
 }
 if(deliveryTime<=0){deliveryTime=null;deliverySavedSecond=null;state.delivery=0;save();toast('Время вышло. Заказ можно взять снова у продавца.');return}
 const second=Math.ceil(deliveryTime);
 if(second!==deliverySavedSecond){deliverySavedSecond=second;save()}
}

function update(dt){if(!state||paused||document.hidden)return;elapsed+=dt;if(atHome()){updateHome(dt);return}dashCooldown=Math.max(0,dashCooldown-dt);dashTime=Math.max(0,dashTime-dt);if(input.keys.q)cameraYaw+=dt*1.8;if(input.keys.r)cameraYaw-=dt*1.8;
// An authored short route through the existing park, never a position jump.
const resident=npcs.vera, rp=resident.root.position;
const travelling=state.date===1&&Math.hypot(rp.x-22,rp.z+9)>.15;
updateNpcBehavior(npcs,hero.root.position,ride.group.position,obstacles,dt,travelling?resident:null,{speed:inCar?carSpeed:0,yaw:ride.group.rotation.y});
if(travelling){
 const dx=22-rp.x,dz=-9-rp.z,d=Math.hypot(dx,dz),step=Math.min(d,2*dt),nx=rp.x+dx/d*step,nz=rp.z+dz/d*step;
 const blocked=obstacles.some(o=>Math.abs(nx-o.x)<o.hw+.3&&Math.abs(nz-o.z)<o.hd+.3)||Math.hypot(nx-ride.group.position.x,nz-ride.group.position.z)<2.1||Math.hypot(nx-hero.root.position.x,nz-hero.root.position.z)<1.05;
 if(blocked){resident.behavior.state='waiting'}else{rp.x=nx;rp.z=nz;resident.behavior.state='walking';const angle=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(angle-resident.root.rotation.y),Math.cos(angle-resident.root.rotation.y));resident.root.rotation.y+=delta*(1-Math.exp(-dt*6));}
 if(Math.hypot(rp.x-22,rp.z+9)<=.15){resident.homeX=22;resident.homeZ=-9;resident.behavior.index=1;resident.behavior.wait=0}
}
syncMissionMarker();
if(inCar){drive(dt);updateDelivery(dt);syncDeliveryIndicator();if(toastTimer>0&&(toastTimer-=dt)<=0)$('toast').classList.add('hidden');$('prompt').classList.remove('hidden');$('prompt').textContent='СКОРОСТЬ '+Math.round(Math.abs(carSpeed)*3.6)+' КМ/Ч · '+(state.delivery===1?'ДОСТАВКА: '+Math.ceil(deliveryTime)+' С · ':'')+(typeof window.matchMedia==='function'&&window.matchMedia('(pointer: coarse)').matches?'ТОРМОЗ / РУЧНИК — УДЕРЖИВАЙ · ДЕЙСТВИЕ — ВЫХОД':'ПРОБЕЛ — ТОРМОЗ · SHIFT — РУЧНИК · E — ВЫХОД');return}
if(jumpVelocity!==0||hero.root.position.y>0){jumpVelocity-=16*dt;hero.root.position.y+=jumpVelocity*dt;if(hero.root.position.y<=0){hero.root.position.y=0;jumpVelocity=0}}
let movement=resolveMovementInput(input.x,input.z,input.keys),moving=movement.amount>0;
let dx=0,dz=0;if(moving){dx=movement.x*Math.cos(cameraYaw)+movement.z*Math.sin(cameraYaw);dz=-movement.x*Math.sin(cameraYaw)+movement.z*Math.cos(cameraYaw)}else if(dashTime>0){dx=Math.sin(hero.root.rotation.y);dz=Math.cos(hero.root.rotation.y);moving=true}
let wanted=moving?(dashTime>0?10:5.5*movement.amount):0;speed+=(wanted-speed)*(1-Math.exp(-dt*9));
const previousX=hero.root.position.x,previousZ=hero.root.position.z;
if(moving){let nx=cl(hero.root.position.x+dx*speed*dt,-CITY_BOUNDS.pedestrianX,CITY_BOUNDS.pedestrianX),nz=cl(hero.root.position.z+dz*speed*dt,-CITY_BOUNDS.pedestrianZ,CITY_BOUNDS.pedestrianZ);if(!isBlocked(nx,hero.root.position.z))hero.root.position.x=nx;if(!isBlocked(hero.root.position.x,nz))hero.root.position.z=nz;let target=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(target-hero.root.rotation.y),Math.cos(target-hero.root.rotation.y));hero.root.rotation.y+=delta*(1-Math.exp(-dt*12))}
const travelled=Math.hypot(hero.root.position.x-previousX,hero.root.position.z-previousZ);
const pose=stepLocomotion(heroLocomotion,dt,travelled,dashTime>0,hero.root.position.y>0||jumpVelocity>0);
hero.l.rotation.x=pose.leftLeg;hero.r.rotation.x=pose.rightLeg;hero.la.rotation.x=pose.leftArm;hero.ra.rotation.x=pose.rightArm;hero.body.position.y=pose.bob;hero.body.rotation.z=pose.sway;
if(modelParts){modelParts.l.rotation.x=pose.leftLeg;modelParts.r.rotation.x=pose.rightLeg;modelParts.la.rotation.x=pose.leftArm;modelParts.ra.rotation.x=pose.rightArm;heroModel.position.y=pose.bob;heroModel.rotation.z=pose.sway}
updateDelivery(dt);syncDeliveryIndicator();
marker.scale.setScalar(1+Math.sin(elapsed*4)*.1);if(toastTimer>0&&(toastTimer-=dt)<=0)$('toast').classList.add('hidden');let nearCar=canEnterCar(hero.root.position);let near=nearCar||nearInteraction(hero.root.position);$('prompt').classList.toggle('hidden',!near);$('prompt').textContent=nearCar?'✦ СЕСТЬ В АВТО':'✦ ДЕЙСТВИЕ';}

function drawMap(){let c=$('minimap').getContext('2d');c.clearRect(0,0,150,150);c.strokeStyle='#ffffff33';c.lineWidth=16;c.beginPath();c.moveTo(0,75);c.lineTo(150,75);c.moveTo(75,0);c.lineTo(75,150);c.moveTo(0,28);c.lineTo(150,28);c.moveTo(0,122);c.lineTo(150,122);c.stroke();function dot(v,color,r){c.fillStyle=color;c.beginPath();c.arc(CITY_MAP_DISPLAY.center+v.x*CITY_MAP_DISPLAY.scale,CITY_MAP_DISPLAY.center+v.z*CITY_MAP_DISPLAY.scale,r,0,7);c.fill()}if(targetIds[state.stage]&&!(state.newOpening&&state.openingComplete))dot(places[targetIds[state.stage]],'#dbff65',6);if(state.side<3)dot(places.kid,'#8dd2ef',4);if(state.delivery===1)dot(places.dj,'#ff9e6d',5);if(state.date===1)dot(places.date,'#8dd2ef',5);dot(ride.group.position,'#79caff',3);dot(hero.root.position,'#fff',5)}
function cameraUpdate(dt){updateCamera({THREE,camera,hero,obstacles,cameraYaw,dt,width:innerWidth,height:innerHeight})}
// The imported accelerated cycle only advances during active play; no save format changes.
const gameClockLabel=document.createElement('div');gameClockLabel.className='game-clock';gameClockLabel.textContent='08:15 · ЯСНО';$('game').appendChild(gameClockLabel);
const dayCycle=createDayCycle(8.25),nightSky=new THREE.Color(0x263957),daySky=new THREE.Color(0xfff0d7),duskSky=new THREE.Color(0xffb477),skyTint=new THREE.Color(),sunTint=new THREE.Color();
function updateDayLighting(dt){const t=stepDayCycle(dayCycle,dt);dayCycle.seconds=t.seconds;dayCycle.hour=t.hour;const d=t.daylight,tw=t.twilight;skyTint.copy(nightSky).lerp(daySky,d*.9).lerp(duskSky,tw*.42);scene.background.copy(skyTint);scene.fog.color.copy(skyTint);sunTint.copy(duskSky).lerp(daySky,d);sun.color.copy(sunTint);sun.intensity=.08+d*2.15+tw*.18;hemi.intensity=.28+d*1.35;sun.position.set(Math.cos((t.hour-12)/12*Math.PI)*34,Math.max(-8,Math.sin((t.hour-6)/12*Math.PI)*42),18);renderer.toneMappingExposure=.78+d*.34;scene.fog.near=42+d*8;scene.fog.far=88+d*30;for(const lamp of streetLampLights)lamp.intensity=(1-d)*1.8;gameClockLabel.textContent=formatGameTime(t.hour)+(state?.rainEnabled?' · ДОЖДЬ':' · ЯСНО');}
const frameMonitor=createFrameMonitor();
function frameDiagnostics(){const result=frameMonitor.summary();const text=result?`Последние ${result.count} интервалов во время игры: среднее ${result.meanMs.toFixed(1)} мс, медиана ${result.medianMs.toFixed(1)} мс, 95-й перцентиль ${result.p95Ms.toFixed(1)} мс, оценка ${result.fps.toFixed(1)} FPS. Показатели зависят от текущей сцены и устройства; это не полный профилировщик.`:'Пока нет данных. Поиграй немного и открой диагностику снова.';dialog('ДИАГНОСТИКА','Кадры на этом устройстве',text+' Данные остаются в браузере и никуда не отправляются.')}
function updateHeroAnimation(dt){if(heroMixer&&state&&!paused&&!document.hidden){let desired=(!inCar&&heroLocomotion.state!=='idle'?(heroLocomotion.state==='jump'?heroClips.Jump:heroLocomotion.state==='sprint'?heroClips.Run:null)||heroClips.Walk:heroClips.Idle)||heroAction;if(desired&&desired!==heroAction){desired.reset().play();if(heroAction)heroAction.crossFadeTo(desired,.22,false);heroAction=desired}if(heroAction)heroAction.setEffectiveTimeScale(inCar?1:locomotionPlaybackRate(heroLocomotion.state,heroLocomotion.speed));heroMixer.update(dt)}}
function animate(timestamp){requestAnimationFrame(animate);frameMonitor.record(timestamp,!!state&&!paused&&!document.hidden);let dt=Math.min(clock.getDelta(),.05);update(dt);if(state&&!paused&&!document.hidden&&!atHome()){updateDayLighting(dt);updateRain(dt);updateTraffic(dt)}updateHeroAnimation(dt);if(state&&!paused&&!document.hidden&&!atHome()){for(const actor of characterActors){
 const mashaDodging=actor.name==='masha'&&!actor.crowd&&actor.splat&&actor.clips.Roll&&actor.npcActor.behavior.state==='dodging';
 if(mashaDodging&&!actor.mashaDodgeActive){
  actor.mashaDodgeActive=true;actor.model.visible=true;actor.splat.visible=false;
  const roll=actor.clips.Roll;
  if(roll){roll.reset();roll.setLoop(THREE.LoopOnce,1);roll.clampWhenFinished=true;roll.play();if(actor.action&&actor.action!==roll)actor.action.crossFadeTo(roll,.08,false);actor.action=roll;}
 }
 if(!mashaDodging&&actor.mashaDodgeActive){
  actor.mashaDodgeActive=false;actor.model.visible=false;actor.splat.visible=true;
 }
 let desired=mashaDodging?(actor.clips.Roll||actor.action):(((actor.npcActor.behavior.state==='walking')?(actor.clips.Walk||actor.clips.Walk_Fwd):null)||actor.clips.Idle||actor.action);if(desired&&desired!==actor.action){desired.reset().play();if(actor.action)actor.action.crossFadeTo(desired,.2,false);actor.action=desired}if(actor.crowd){const dx=actor.npcActor.root.position.x-camera.position.x,dz=actor.npcActor.root.position.z-camera.position.z;const crowdLimit=quality==='low'?8:quality==='medium'?16:30;const near=actor.npcActor.crowdIndex<crowdLimit&&dx*dx+dz*dz<38*38;actor.model.visible=near&&!actor.replacedBySplat;if(actor.splat)actor.splat.visible=near;if(near){actor.mixer.update(dt*actor.speedScale);if(actor.splat)actor.splat.update(dt)}}else{actor.mixer.update(dt);if(actor.splat)actor.splat.update(dt)}}}if(atHome())homeCamera(dt);else cameraUpdate(dt);renderer.render(atHome()?apartment.scene:scene,camera);if(state&&!atHome())drawMap()}animate();
function startNewGame(){try{const old=localStorage.getItem(SAVE);if(old!==null)localStorage.setItem(SAVE_BACKUP,old)}catch(e){saveNotice('Новая игра не начата','Не удалось сохранить резервную копию предыдущего прохождения. Проверь доступ к хранилищу.');return}begin({...defaultState(),place:'home',newOpening:true});save();setTimeout(()=>$('cameraTip').classList.add('fade'),9000)}
$('start').onclick=()=>{if(load())dialog('НОВАЯ ИГРА','Начать заново?','Текущий прогресс будет заменён. Предыдущая версия останется в резервной копии этого браузера.',[['Начать новую игру',startNewGame],['Отмена',()=>{}]]);else startNewGame()};$('continue').onclick=()=>{let s=load();if(s)begin(s)};if(load())$('continue').classList.remove('hidden');$('action').onclick=talk;$('dash').onclick=dash;$('jump').onclick=jump;$('journalBtn').onclick=journal;$('phoneBtn').onclick=openPhone;$('settingsBtn').onclick=()=>{if(state&&!dialogOpen)dialog('НАСТРОЙКИ','Качество графики','Низкое качество отключает тени. Текущий режим: '+({high:'высокое',medium:'среднее',low:'низкое'}[quality])+'.', [['Высокое качество',()=>setQuality('high')],['Среднее качество',()=>setQuality('medium')],['Низкое качество',()=>setQuality('low')],['Назад',()=>{}],['Погода: '+(state.rainEnabled?'дождь':'ясно'),()=>{state.rainEnabled=!state.rainEnabled;applyWeather();save();toast(state.rainEnabled?'Дождь: сцепление снижено':'Ясная погода')}],['Диагностика кадров',frameDiagnostics],['Звук: '+(audio&&audio.enabled?'выключить':'включить'),()=>{if(audio)toast(audio.toggle()?'Звук включён':'Звук выключен')}],['Резервная копия',portableMenu]])};$('pauseBtn').onclick=()=>{if(state&&!dialogOpen){save();dialog('ПАУЗА','Район подождёт',canSave?'Игра сохранена. Нажми «Далее», чтобы продолжить.':'Браузер не разрешил сохранение. Нажми «Далее», чтобы продолжить.')}};
function pixelRatio(){return quality==='high'?Math.min(devicePixelRatio||1,1.5):quality==='medium'?Math.min(devicePixelRatio||1,1):.75}
function setQuality(q){quality=q;renderer.shadowMap.enabled=q!=='low';renderer.setPixelRatio(pixelRatio());renderer.setSize(innerWidth,innerHeight);sun.shadow.needsUpdate=true;toast('Качество: '+({high:'высокое',medium:'среднее',low:'низкое'}[q]))};
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(pixelRatio());renderer.setSize(innerWidth,innerHeight)});addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(!state||paused||document.hidden)return;let k=e.key.length===1?e.key.toLowerCase():e.key;input.keys[k]=true;if(!e.repeat&&k==='e')talk();if(!e.repeat&&k===' ')jump();if(!e.repeat&&k==='Shift')dash();if(!e.repeat&&k==='j')journal();if(!e.repeat&&k==='Escape'&&state&&!dialogOpen)$('pauseBtn').onclick()});addEventListener('keyup',e=>{let k=e.key.length===1?e.key.toLowerCase():e.key;input.keys[k]=false});addEventListener('blur',()=>{resetControls();if(state)save()});
// Do not let active simulation, inputs or delivery time run in a hidden tab.
// Keep any already-open dialog/intro intact; resume requires explicit consent.
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return;
 resetControls();
 if(!state)return;
 save();
 if(!paused)dialog('ПАУЗА','Игра приостановлена',canSave?'Игра свернута. Прогресс сохранён. Нажми «Далее», чтобы продолжить.':'Игра свернута. Сохранение недоступно; нажми «Далее», чтобы продолжить.');
});
setInterval(()=>{if(state&&!paused)save()},10000);
// In a car the existing mobile buttons become hold-to-brake controls.
for(const [id,field] of [['jump','brakeTouch'],['dash','handbrakeTouch']]){
 const button=$(id);
 button.addEventListener('pointerdown',e=>{if(!inCar||paused)return;input[field]=true;button.setPointerCapture(e.pointerId)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>{input[field]=false});
}
// Dragging the rendered scene rotates the third-person camera. UI and joystick have their own targets.
renderer.domElement.addEventListener('pointerdown',e=>{if(!state||paused||document.hidden||lookPointer!==null)return;lookPointer=e.pointerId;lastLookX=e.clientX;renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener('pointermove',e=>{if(!state||paused||document.hidden||e.pointerId!==lookPointer)return;cameraYaw-=(e.clientX-lastLookX)*.008;lastLookX=e.clientX;$('cameraTip').classList.add('fade')});for(const event of ['pointerup','pointercancel','lostpointercapture'])renderer.domElement.addEventListener(event,e=>{if(e.pointerId===lookPointer)lookPointer=null});
const pad=$('joystick'),stick=$('stick');function move(e){let r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,max=r.width*.32,d=Math.hypot(x,y),f=d>max?max/d:1;input.x=x*f/max;input.z=y*f/max;stick.style.transform=`translate(${x*f}px,${y*f}px)`}pad.addEventListener('pointerdown',e=>{if(!state||paused||document.hidden||padPointer!==null)return;e.preventDefault();padPointer=e.pointerId;pad.setPointerCapture(e.pointerId);move(e)});pad.addEventListener('pointermove',e=>{if(state&&!paused&&!document.hidden&&e.pointerId===padPointer&&pad.hasPointerCapture(e.pointerId))move(e)});function end(e){if(e.pointerId!==padPointer)return;padPointer=null;input.x=input.z=0;stick.style.transform='translate(0,0)'}['pointerup','pointercancel','lostpointercapture'].forEach(e=>pad.addEventListener(e,end));
})();
