// Run the actual bundled Three.js GLTFLoader without a GPU or browser.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert');
globalThis.window=globalThis;vm.runInThisContext(fs.readFileSync('shapel-3d/vendor/engine.js','utf8'));
const buf=fs.readFileSync('shapel-3d/assets/shapel_character.glb');const data=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);
new GLTFLoader().parse(data,'',gltf=>{
  let before=0;gltf.scene.traverse(o=>{if(o.isMesh)before++});assert.equal(before,116);assert.equal(gltf.animations.length,0);
  const code=fs.readFileSync('shapel-3d/game.js','utf8').split("new GLTFLoader().load(window.SHAPEL_GLB || 'assets/shapel_character_optimized_normals.glb',gltf=>{")[1].split('},undefined,err=>')[0];
  const env={gltf,THREE,hero:{root:new THREE.Group()},modelReady:false,modelParts:null,heroModel:null,characterReady:false,heroMixer:null,heroAction:null,heroClips:null,readyState(){},$:()=>({})};vm.runInNewContext(code,env);
  let after=0;env.hero.root.traverse(o=>{if(o.isMesh)after++});assert.equal(after,before);assert(env.modelReady);
  for(const name of ['l','r','la','ra']){let n=0;env.modelParts[name].traverse(o=>{if(o.isMesh)n++});assert(n>0,`missing limb ${name}`)}
  const feet=new THREE.Box3().setFromObject(env.hero.root).min.y;assert(Math.abs(feet)<.02);
  console.log(`PASS actual GLB: ${after} meshes preserved, all limb groups populated, feet at ${feet.toFixed(4)}; no rig or animation clips`);
},error=>{console.error(error);process.exitCode=1});
