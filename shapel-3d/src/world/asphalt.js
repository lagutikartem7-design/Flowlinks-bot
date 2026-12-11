// World-space UVs on the existing solid road meshes: no overlapping overlay.
// Top and bottom use X/Z; sides use X/Y or Z/Y to avoid degenerate UVs.
export function setRoadUV(geometry, x, z, THREE) {
 const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),uv=geometry.getAttribute('uv');
 for(let i=0;i<p.count;i++){
  const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));
  if(ny>.5)uv.setXY(i,(p.getX(i)+x)/4,(p.getZ(i)+z)/4);
  else if(nx>.5)uv.setXY(i,(p.getZ(i)+z)/4,p.getY(i)/4);
  else uv.setXY(i,(p.getX(i)+x)/4,p.getY(i)/4);
 }
 uv.needsUpdate=true;
 geometry.setAttribute('uv1',new THREE.BufferAttribute(new Float32Array(uv.array),2));
 geometry.setAttribute('uv2',new THREE.BufferAttribute(new Float32Array(uv.array),2));
}
// Apply maps atomically only once all four loaded; failure retains existing fallback.
export async function loadAsphalt(material, THREE, renderer, urls) {
 const loader=new THREE.TextureLoader();
 const names=['color','normal','roughness','ao'];
 const all=await Promise.allSettled(names.map(n=>new Promise((resolve,reject)=>loader.load(urls[n],resolve,undefined,reject))));
 if(all.some(x=>x.status==='rejected')){for(const x of all)if(x.status==='fulfilled')x.value.dispose();throw new Error('Asphalt texture load failed')}
 const textures=all.map(x=>x.value);
 for(const texture of textures){texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());}
 textures[0].colorSpace=THREE.SRGBColorSpace;
 const previous=material.map;material.map=textures[0];material.normalMap=textures[1];material.roughnessMap=textures[2];material.aoMap=textures[3];
 material.color.setHex(0x929996);material.roughness=1;material.metalness=0;material.aoMapIntensity=.6;material.normalScale.set(.45,.45);material.needsUpdate=true;if(previous&&previous!==material.map)previous.dispose();
 return textures;
}
