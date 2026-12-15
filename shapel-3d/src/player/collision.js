// The existing pedestrian collision contract uses padded AABBs and a circular
// exclusion zone around the parked player car. Keep that contract for old saves.
export function isPedestrianBlocked(x, z, obstacles, car) {
  return obstacles.some(o => Math.abs(x-o.x)<o.hw && Math.abs(z-o.z)<o.hd) ||
    (!!car && Math.hypot(x-car.x,z-car.z)<1.7);
}

// Recovery only on load, never during normal movement. Search concentric rings
// with a bounded radius; if no free point is found the caller retains the save.
export function findSafePedestrianPosition(x,z,obstacles,car,bounds={x:46,z:46}) {
  const free=(px,pz)=>Math.abs(px)<=bounds.x && Math.abs(pz)<=bounds.z && !isPedestrianBlocked(px,pz,obstacles,car);
  if(free(x,z))return {x,z,moved:false};
  const step=.25, maxLayers=32;
  for(let layer=1;layer<=maxLayers;layer++){
    const candidates=[];
    for(let dx=-layer;dx<=layer;dx++)for(let dz=-layer;dz<=layer;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==layer)continue;
      candidates.push({x:x+dx*step,z:z+dz*step,d:dx*dx+dz*dz});
    }
    candidates.sort((a,b)=>a.d-b.d);
    const candidate=candidates.find(p=>free(p.x,p.z));
    if(candidate)return {x:candidate.x,z:candidate.z,moved:true};
  }
  return null;
}
