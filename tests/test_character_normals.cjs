// Verify that the derived Shapel GLBs expose valid vertex normals to the actual Three.js GLTFLoader.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
global.window=global;vm.runInThisContext(fs.readFileSync('shapel-3d/vendor/engine.js','utf8'));
const load=p=>new Promise((resolve,reject)=>{
  const b=fs.readFileSync(p);
  new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',resolve,reject);
});
(async()=>{
  for(const file of ['shapel-3d/assets/shapel_character_skinned_normals.glb','shapel-3d/assets/shapel_character_optimized_normals.glb']){
    const gltf=await load(file);let meshes=0,missing=0,bad=0;
    gltf.scene.traverse(o=>{
      if(!o.isMesh)return;meshes++;
      const n=o.geometry.getAttribute('normal');
      if(!n){missing++;return}
      for(let i=0;i<n.count;i++){
        const x=n.getX(i),y=n.getY(i),z=n.getZ(i),len=Math.hypot(x,y,z);
        if(!Number.isFinite(len)||Math.abs(len-1)>.02)bad++;
      }
    });
    assert(meshes>0);assert.equal(missing,0,`${file}: missing normals`);assert.equal(bad,0,`${file}: invalid normals`);
    assert(gltf.animations.some(a=>a.name==='Walk'),`${file}: Walk clip missing`);
  }
  console.log('PASS Shapel derived GLBs: GLTFLoader loads normals, all normals are finite/unit length, Walk clips preserved');
})().catch(e=>{console.error(e);process.exitCode=1});
