export function updateCamera({THREE, camera, hero, obstacles, cameraYaw, dt, width, height}) {
let p=hero.root.position;let distance=width<height?11:9.5,up=4.7;let tx=Math.sin(cameraYaw)*distance,tz=Math.cos(cameraYaw)*distance;let factor=1;
// Shorten the camera arm before it crosses the solid volume of a building or car.
for(let f=.1;f<=1;f+=.05){let x=p.x+tx*f,z=p.z+tz*f,y=2.1+up*f;if(obstacles.some(o=>Math.abs(x-o.x)<o.hw&&Math.abs(z-o.z)<o.hd&&y<(o.height||10))){factor=Math.max(.1,f-.1);break}}
let desired=new THREE.Vector3(p.x+tx*factor,p.y+2.1+up*factor,p.z+tz*factor);camera.position.lerp(desired,1-Math.exp(-dt*8));camera.lookAt(p.x,p.y+1.8,p.z)}
