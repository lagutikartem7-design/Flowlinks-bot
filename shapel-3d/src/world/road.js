// Three non-overlapping road boxes: a shared intersection and two end arms.
// A stylized surface fits the current low-poly scene; no coplanar PBR overlays.
export function createRoad(box, materials, roadUV) {
  const center=box(68, .12, 14, materials.road, 0, .06, 0);
  roadUV(center.geometry,0,0);
  for (const z of [-20.5, 20.5]) {const arm=box(14, .12, 27, materials.road, 0, .06, z);roadUV(arm.geometry,0,z);}
  for (let i = -30; i <= 30; i += 6) {
    box(2.5, .03, .14, materials.white, i, .15, 0);
    // Leave space for the central crossing and the instanced zebra crossings.
    if (i !== 0 && Math.abs(i) !== 6) box(.14, .03, 2.5, materials.white, 0, .15, i);
  }
}
