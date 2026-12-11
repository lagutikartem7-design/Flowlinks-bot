// Hand-composed neighbourhood finishing layer. Decorative, not collision geometry.
// Each repeated material/shape is batched; avoid hundreds of individual draw calls.
export function createNeighbourhood(THREE, scene) {
 const groups=new Map();
 function material(hex){return new THREE.MeshStandardMaterial({color:hex,roughness:.92})}
 const palette={paving:material(0xc3b8a2),joint:material(0x908c7e),curb:material(0xe7d9ba),
  grass:material(0x829b67),earth:material(0x6e6250),leaf:material(0x5c8158),
  flower:material(0xd99778),yellow:material(0xe2bc70),teal:material(0x3f6e68),
  cream:material(0xe4cfaa),wood:material(0x9b6a4c),dark:material(0x344a43)};
 function block(key,x,y,z,w,h,d){if(!groups.has(key))groups.set(key,[]);groups.get(key).push([x,y,z,w,h,d])}
 // Sidewalk seams and contrasting curbs provide a readable street edge.
 for(const z of [-21.6,21.6])for(const x of [-8.15,8.15]){
  for(let i=-11;i<=11;i+=2)block('joint',x,.188,z+i,2.1,.012,.025);
  block('curb',x+(x<0?.99:-.99),.2,z,.14,.18,24.4);
 }
 for(const x of [-20.5,20.5])for(const z of [-8.15,8.15]){
  for(let i=-12;i<=12;i+=2)block('joint',x+i,.188,z,.025,.012,2.1);
  block('curb',x,.2,z+(z<0?.99:-.99),26.7,.18,.14);
 }
 // Plaza surface beside the playground, raised just above ground to avoid z-fighting.
 block('paving',20,.025,16,14,.05,10);
 for(let x=14;x<=26;x+=2)block('joint',x,.054,16,.025,.01,9.9);
 for(let z=11;z<=21;z+=2)block('joint',20,.054,z,13.9,.01,.025);
 // Two planted borders separate square from the grass, leaving clear approaches.
 for(const z of [10.7,21.3]){
  for(const x of [15.5,20,24.5]){
   block('cream',x,.2,z,3.3,.4,.7);block('earth',x,.42,z,3.05,.06,.5);
   for(let j=-1;j<=1;j++){block('leaf',x+j*.85,.59,z,.55,.32,.42);block(j===0?'yellow':'flower',x+j*.85,.78,z,.18,.12,.18)}
  }
 }
 // Colourful fabric bunting across the main streets: a coherent district accent.
 for(const side of [-1,1])for(let i=0;i<13;i++){
  const x=-6+i, z=side*11.1, y=5.8-Math.sin(Math.PI*i/12)*.55;
  block('dark',x,y+.2,z,1.03,.035,.035);
  block(['teal','cream','flower','yellow'][i%4],x,y-.02,z,.65,.42,.035);
 }
 // Shopfront additions face the intersection; no extra colliders or gameplay changes.
 for(const [x,z,dir] of [[-25,16,1],[25,16,1],[-24,-16,-1],[22,-17,-1]]){
  block('dark',x,3.05,z,6.2,.2,.3);block('teal',x,2.75,z+dir*.12,5.8,.48,.16);
  for(let i=-2;i<=2;i++)block(i%2?'cream':'flower',x+i*1.05,3.2,z+dir*.33,1,.12,.8);
  block('cream',x,1.1,z,1.45,2.1,.13);block('dark',x,1.08,z+dir*.08,1.12,1.83,.14);
  block('yellow',x+.4,1.12,z+dir*.17,.08,.08,.08);
 }
 for(const [key,list] of groups){const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),palette[key],list.length);const dummy=new THREE.Object3D();let i=0;for(const [x,y,z,w,h,d] of list){dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i++,dummy.matrix)}mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=key!=='joint'&&key!=='paving';mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh)}
}
