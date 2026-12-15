// Sweep a point along the camera arm against padded solid boxes. The padding
// gives the camera near plane room next to a wall; models without collision
// volumes remain outside the scope of this test.
export function cameraArmFraction(start, end, obstacles, padding=.25) {
 let nearest=1;
 for(const o of obstacles){
  // The hero can stand inside the extra camera padding while still outside the
  // solid wall. Shrink padding to the available clearance for this obstacle;
  // otherwise the sweep starts inside the expanded box and freezes even when
  // the camera is moving away from the wall.
  const dx=end.x-start.x,dy=end.y-start.y,dz=end.z-start.z;
  const faces=[[start.x,dx,o.x-o.hw,o.x+o.hw],[start.y,dy,0,o.height||10],[start.z,dz,o.z-o.hd,o.z+o.hd]];
  if(faces.some(([v,d,min,max])=>(v<=min&&d<=0)||(v>=max&&d>=0)))continue;
  const clearance=Math.max(0,...faces.map(([v,,min,max])=>Math.max(min-v,v-max,0)));
  const margin=clearance>0?Math.min(padding,Math.max(0,clearance-1e-5)):0;
  let enter=0,exit=1;
  for(const [origin,delta,min,max] of [
   [start.x,end.x-start.x,o.x-o.hw-margin,o.x+o.hw+margin],
   [start.y,end.y-start.y,-margin,(o.height||10)+margin],
   [start.z,end.z-start.z,o.z-o.hd-margin,o.z+o.hd+margin]
  ]){
   if(Math.abs(delta)<1e-8){if(origin<min||origin>max){enter=2;break}continue}
   let a=(min-origin)/delta,b=(max-origin)/delta;if(a>b)[a,b]=[b,a];
   enter=Math.max(enter,a);exit=Math.min(exit,b);if(enter>exit){enter=2;break}
  }
  if(enter<=exit&&enter<=1&&exit>=0)nearest=Math.min(nearest,Math.max(0,enter-.03));
 }
 return nearest;
}
export function updateCamera({THREE, camera, hero, obstacles, cameraYaw, dt, width, height}) {
 const p=hero.root.position,distance=width<height?11:9.5,up=4.7;
 const start={x:p.x,y:p.y+2.1,z:p.z};
 const end={x:p.x+Math.sin(cameraYaw)*distance,y:start.y+up,z:p.z+Math.cos(cameraYaw)*distance};
 const f=cameraArmFraction(start,end,obstacles);
 const desired=new THREE.Vector3(start.x+(end.x-start.x)*f,start.y+(end.y-start.y)*f,start.z+(end.z-start.z)*f);
 camera.position.lerp(desired,1-Math.exp(-dt*8));
 // A smoothed position can temporarily remain behind a wall after turning.
 // Clip it a second time to maintain line of sight, rather than lerping through.
 const safe=cameraArmFraction(start,camera.position,obstacles);
 if(safe<1)camera.position.set(start.x+(camera.position.x-start.x)*safe,start.y+(camera.position.y-start.y)*safe,start.z+(camera.position.z-start.z)*safe);
 camera.lookAt(p.x,p.y+1.8,p.z);
}
