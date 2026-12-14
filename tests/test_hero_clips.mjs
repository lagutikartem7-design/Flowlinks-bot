import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHeroClips} from '../shapel-3d/src/player/hero-clips.js';
globalThis.window=globalThis;vm.runInThisContext(fs.readFileSync('shapel-3d/vendor/engine.js','utf8'));
const bytes=fs.readFileSync('shapel-3d/assets/shapel_character_optimized_normals.glb');
const gltf=await new Promise((resolve,reject)=>new GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'',resolve,reject));
const clips=createHeroClips(THREE,gltf.scene);
assert.deepEqual(Object.keys(clips),['Idle','Walk','Run','Jump']);
for(const clip of Object.values(clips)) {assert.equal(clip.tracks.length,8);assert(clip.duration>0);}
assert.equal(createHeroClips(THREE,new THREE.Group()),null);
const mixer=new THREE.AnimationMixer(gltf.scene),bone=gltf.scene.getObjectByName('leg_L');
let angles={};for(const name of ['Idle','Walk','Run','Jump']){
 mixer.stopAllAction();bone.quaternion.identity();const action=mixer.clipAction(clips[name]);action.reset().play();mixer.setTime(name==='Jump'?.18:.08);angles[name]=bone.quaternion.x;
}
assert(Math.abs(angles.Walk)>.05);assert(Math.abs(angles.Run)>.05);assert(Math.abs(angles.Jump)>.05);assert(Math.abs(angles.Idle)<.001);
gltf.scene.updateMatrixWorld(true);let max=0;
gltf.scene.traverse(limb=>{if(!limb.isSkinnedMesh)return;const position=limb.geometry.attributes.position;
for(let i=0;i<position.count;i++){let a=new THREE.Vector3().fromBufferAttribute(position,i),b=a.clone();limb.applyBoneTransform(i,b);max=Math.max(max,a.distanceTo(b));}});
assert(max>.01,'new clip deforms actual skinned geometry');
console.log('PASS actual hero GLB: four clips, incompatible fallback, bone movement and skinned vertex deformation');
