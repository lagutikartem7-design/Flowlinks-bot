// Temporary rigid-body NPC behaviour, NOT skeletal animation. Routes are deliberately
// short and manually authored for the existing neighbourhood and mission targets.
const profiles = {
 friend:{speed:.48,wait:2.5,path:[[0,0],[.65,0],[.4,.4]]},
 manager:{speed:.25,wait:3.5,path:[[0,0],[.25,0]]},
 shop:{speed:.22,wait:4,path:[[0,0],[.3,0]]},
 dj:{speed:.19,wait:3,path:[[0,0],[.2,0]]},
 host:{speed:.4,wait:2.5,path:[[0,0],[.65,0],[.65,.5]]},
 kid:{speed:.52,wait:2,path:[[0,0],[.6,0],[.6,.45]]},
 vera:{speed:.32,wait:4,path:[[0,0],[.5,0],[.5,-.4]]}
};
function generatedProfile(id, n) {
 // Stable per-id pedestrian routes: no Math.random() so QA/replays are deterministic.
 let seed=0; for (const c of id) seed=(seed*31+c.charCodeAt(0))>>>0;
 const angle=(seed%6283)/1000, radius=1.15+(seed%17)/10;
 const x=Math.cos(angle)*radius, z=Math.sin(angle)*radius;
 const x2=Math.cos(angle+Math.PI*.72)*radius, z2=Math.sin(angle+Math.PI*.72)*radius;
 return {speed:.2+(seed%13)/100,wait:1.5+(seed%25)/10,path:[[0,0],[x,z],[x2,z2],[-x*.65,-z*.65]]};
}
export function initNpcBehavior(npcs) {
 for (const [id, n] of Object.entries(npcs)) {
  n.behavior={profile:profiles[id]||generatedProfile(id,n),index:1,wait:0,phase:0,state:'walking',evadeTimer:0,evadeCooldown:0};
 }
}
export function updateNpcBehavior(npcs, player, car, obstacles, dt, skip=null, vehicleMotion=null) {
 for (const [id,n] of Object.entries(npcs)) {
  if(n===skip)continue;
  const b=n.behavior,p=b.profile,pos=n.root.position;
  const dxPlayer=player.x-pos.x,dzPlayer=player.z-pos.z;
  let move=false, dx=0,dz=0;
  // Masha makes a short evasive step when a car gets dangerously close.
  // The compatible rig plays Roll while the high-detail splat is temporarily hidden.
  if(id==='vera'){
   b.evadeCooldown=Math.max(0,b.evadeCooldown-dt);
   if(b.evadeTimer<=0&&b.evadeCooldown<=0){
    const cx=pos.x-car.x,cz=pos.z-car.z,cd=Math.hypot(cx,cz);
    // Unknown motion is retained for legacy callers; the game passes real speed/yaw.
    const speed=vehicleMotion?.speed, yaw=vehicleMotion?.yaw;
    const movingToward=vehicleMotion==null || (Number.isFinite(speed)&&Number.isFinite(yaw)&&Math.abs(speed)>.8 && (Math.sin(yaw)*speed*cx+Math.cos(yaw)*speed*cz)>0);
    if(cd>0.001&&cd<3.15&&movingToward){b.evadeTimer=1.6667;b.evadeCooldown=4.5;b.evadeX=cx/cd;b.evadeZ=cz/cd;}
   }
   if(b.evadeTimer>0){
    const step=1.05*Math.min(dt,b.evadeTimer);
    b.evadeTimer=Math.max(0,b.evadeTimer-dt);b.state='dodging';
    const nx=pos.x+b.evadeX*step,nz=pos.z+b.evadeZ*step;
    const blocked=obstacles.some(o=>Math.abs(nx-o.x)<o.hw+.3&&Math.abs(nz-o.z)<o.hd+.3)||Math.abs(nx)>49||Math.abs(nz)>49;
    if(!blocked){pos.x=nx;pos.z=nz;move=true;}
    const target=Math.atan2(b.evadeX,b.evadeZ),delta=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y));
    n.root.rotation.y+=delta*(1-Math.exp(-dt*8));
    b.phase+=dt*8;n.body.position.y=0;
    continue;
   }
  }
  if (dxPlayer*dxPlayer+dzPlayer*dzPlayer<7.84) {
   b.state='reacting';
   const target=Math.atan2(dxPlayer,dzPlayer),delta=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y));
   n.root.rotation.y+=delta*(1-Math.exp(-dt*5));
  } else if (b.wait>0) {
   b.wait=Math.max(0,b.wait-dt);b.state='waiting';
  } else {
   const point=p.path[b.index];dx=n.homeX+point[0]-pos.x;dz=n.homeZ+point[1]-pos.z;
   const d=Math.hypot(dx,dz);
   if (d<.025) {b.index=(b.index+1)%p.path.length;b.wait=p.wait;b.state='waiting';}
   else {
    const step=Math.min(d,p.speed*dt),x=pos.x+dx/d*step,z=pos.z+dz/d*step;
    let blocked=obstacles.some(o=>Math.abs(x-o.x)<o.hw+.3&&Math.abs(z-o.z)<o.hd+.3)||Math.hypot(x-car.x,z-car.z)<2.4;
    if(!blocked) for(const other of Object.values(npcs)) {if(other!==n&&Math.hypot(x-other.root.position.x,z-other.root.position.z)<.9){blocked=true;break}}
    if(blocked){b.wait=1;b.state='waiting';}else{
     pos.x=x;pos.z=z;move=true;b.state='walking';
     const target=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y));
     n.root.rotation.y+=delta*(1-Math.exp(-dt*5));
    }
   }
  }
  b.phase+=dt*(move?8:1.5);const walk=move?Math.sin(b.phase)*.23:0;
  const blend=1-Math.exp(-dt*9);
  n.l.rotation.x+=(walk-n.l.rotation.x)*blend;n.r.rotation.x+=(-walk-n.r.rotation.x)*blend;
  const gesture=b.state==='reacting'?.12:0;
  n.la.rotation.x+=(-walk+gesture-n.la.rotation.x)*blend;n.ra.rotation.x+=(walk-n.ra.rotation.x)*blend;
  n.body.position.y=move?Math.abs(Math.sin(b.phase))*.025:0;
 }
}
