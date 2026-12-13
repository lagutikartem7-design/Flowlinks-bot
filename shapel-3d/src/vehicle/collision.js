// 2D oriented-rectangle vehicle collision against the district's static AABBs.
function projectedRadius(axisX, axisZ, halfWidth, halfLength, yaw) {
  const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
  const forwardX = Math.sin(yaw), forwardZ = Math.cos(yaw);
  return halfWidth * Math.abs(axisX * rightX + axisZ * rightZ) +
         halfLength * Math.abs(axisX * forwardX + axisZ * forwardZ);
}

function overlapsOnAxis(dx, dz, axisX, axisZ, halfWidth, halfLength, yaw, obstacle) {
  const vehicleRadius = projectedRadius(axisX, axisZ, halfWidth, halfLength, yaw);
  const obstacleRadius = obstacle.hw * Math.abs(axisX) + obstacle.hd * Math.abs(axisZ);
  return Math.abs(dx * axisX + dz * axisZ) < vehicleRadius + obstacleRadius;
}

export function vehicleOverlapsAabb(x, z, yaw, obstacle, halfWidth = 0.98, halfLength = 1.72) {
  const dx = x - obstacle.x, dz = z - obstacle.z;
  const axes = [
    [1, 0],
    [0, 1],
    [Math.cos(yaw), -Math.sin(yaw)],
    [Math.sin(yaw), Math.cos(yaw)]
  ];
  return axes.every(([ax, az]) =>
    overlapsOnAxis(dx, dz, ax, az, halfWidth, halfLength, yaw, obstacle)
  );
}

export function isVehicleBlocked(x, z, yaw, obstacles, bounds = { x: 31, z: 30 }, size = { width: 0.98, length: 1.72 }) {
  const hx = projectedRadius(1, 0, size.width, size.length, yaw);
  const hz = projectedRadius(0, 1, size.width, size.length, yaw);
  if (x - hx < -bounds.x || x + hx > bounds.x || z - hz < -bounds.z || z + hz > bounds.z) return true;
  return obstacles.some(obstacle => vehicleOverlapsAabb(x, z, yaw, obstacle, size.width, size.length));
}

// Restore older saves whose point-based collision allowed the car partly inside
// new oriented bounds. This is a one-time load recovery, not vehicle movement.
export function findNearestSafeVehiclePosition(x,z,yaw,obstacles,bounds={x:31,z:30},size={width:.98,length:1.72}) {
  if(!isVehicleBlocked(x,z,yaw,obstacles,bounds,size))return {x,z,moved:false};
  const step=.25,maxLayers=32;
  for(let layer=1;layer<=maxLayers;layer++){
    const candidates=[];
    for(let dx=-layer;dx<=layer;dx++)for(let dz=-layer;dz<=layer;dz++){
      if(Math.max(Math.abs(dx),Math.abs(dz))!==layer)continue;
      candidates.push({x:x+dx*step,z:z+dz*step,d:dx*dx+dz*dz});
    }
    candidates.sort((a,b)=>a.d-b.d);
    const clear=candidates.find(p=>!isVehicleBlocked(p.x,p.z,yaw,obstacles,bounds,size));
    if(clear)return {x:clear.x,z:clear.z,moved:true};
  }
  return null;
}
