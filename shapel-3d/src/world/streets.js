// Low-poly sidewalks and instanced crossing stripes. Purely decorative: the
// existing gameplay collision volumes and mission routes are unchanged.
export function createStreetDetails(THREE, scene, materials, box) {
 const pavement=materials.concrete;
 // Short north/south sidewalks stop at the corner to avoid coplanar overlaps.
 for (const x of [-8.15,8.15]) for (const z of [-21.65,21.65])
  box(2.3,.18,24.7,pavement,x,.09,z);
 for (const z of [-8.15,8.15]) for (const x of [-20.5,20.5])
  box(27,.18,2.3,pavement,x,.09,z);
 const geometry=new THREE.BoxGeometry(.48,.025,2.1);
 const stripes=new THREE.InstancedMesh(geometry,materials.white,20);
 const matrix=new THREE.Matrix4();let index=0;
 for(const z of [-5.2,5.2]) for(let x=-4.5;x<=4.5;x+=1) {
  matrix.makeTranslation(x,.145,z);stripes.setMatrixAt(index++,matrix);
 }
 stripes.instanceMatrix.needsUpdate=true;stripes.receiveShadow=true;scene.add(stripes);
}
