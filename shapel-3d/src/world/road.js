// Three non-overlapping road boxes: a shared intersection and two end arms.
// A stylized surface fits the current low-poly scene; no coplanar PBR overlays.
export function createRoad(THREE, box, materials, roadUV, scene = null) {
  const center=box(68, .12, 14, materials.road, 0, .06, 0);
  roadUV(center.geometry,0,0);
  for (const z of [-20.5, 20.5]) {const arm=box(14, .12, 27, materials.road, 0, .06, z);roadUV(arm.geometry,0,z);}
  for (let i = -30; i <= 30; i += 6) {
    box(2.5, .03, .14, materials.white, i, .15, 0);
    // Leave space for the central crossing and the instanced zebra crossings.
    if (i !== 0 && Math.abs(i) !== 6) box(.14, .03, 2.5, materials.white, 0, .15, i);
  }
  // Continuous edge guidance and dashed centre lines make the road read as
  // a drivable two-way street rather than a blank grey slab.
  const edge = new THREE.MeshStandardMaterial({color:0xc9c9b9,roughness:0.95});
  for (const z of [-6.45, 6.45]) box(68, .025, .09, edge, 0, .145, z);
  for (const x of [-6.45, 6.45]) {
    box(.09, .025, 27, edge, x, .145, -20.5);
    box(.09, .025, 27, edge, x, .145, 20.5);
  }
  const dashGeometry = new THREE.BoxGeometry(2.0, .026, .12);
  const dashes = new THREE.InstancedMesh(dashGeometry, new THREE.MeshStandardMaterial({color:0xe6c66b,roughness:.9}), 18);
  const matrix = new THREE.Matrix4(); let n = 0;
  for (let x = -31; x <= 31; x += 4) if (Math.abs(x) > 8) { matrix.makeTranslation(x,.15,0); dashes.setMatrixAt(n++,matrix); }
  dashes.count = n; dashes.instanceMatrix.needsUpdate = true; if(scene)scene.add(dashes); else for(let i=0;i<n;i++)box(2,.03,.12,materials.yellow||materials.white,-31+i*4,.15,0);
  const vertical = new THREE.InstancedMesh(new THREE.BoxGeometry(.12,.026,2.0), new THREE.MeshStandardMaterial({color:0xe6c66b,roughness:.9}), 12);
  n=0; for (let z=-31; z<=-11; z+=4) { matrix.makeTranslation(0,.15,z); vertical.setMatrixAt(n++,matrix); } for (let z=11; z<=31; z+=4) { matrix.makeTranslation(0,.15,z); vertical.setMatrixAt(n++,matrix); }
  vertical.count=n; vertical.instanceMatrix.needsUpdate=true; if(scene)scene.add(vertical); else for(let z=-31;z<=31;z+=4)if(Math.abs(z)>8)box(.12,.03,2,materials.yellow||materials.white,0,.15,z);
}
