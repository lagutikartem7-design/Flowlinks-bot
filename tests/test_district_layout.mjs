import assert from 'node:assert/strict';
import {collectorSideSegments} from '../shapel-3d/src/world/district-expansion.js';
const segments=collectorSideSegments();assert.equal(segments.length,2);
for(const {x,width} of segments){assert(Math.abs(x)-width/2>=7,'sidewalk and curb must not cross north-south road');assert.equal(Math.abs(x)+width/2,42)}
assert.equal(segments[0].x+segments[1].x,0,'intersection layout is symmetric');
console.log('PASS collector intersection sidewalks and curbs leave the avenue open');
// Build the actual district with a minimal scene double and inspect transforms.
import {createDistrictExpansion} from '../shapel-3d/src/world/district-expansion.js';
class Vec {constructor(){this.set(0,0,0)}set(x,y,z){Object.assign(this,{x,y,z});return this}}
class Obj {constructor(){this.position=new Vec();this.scale=new Vec();this.children=[]}add(x){this.children.push(x)}updateMatrix(){this.matrix={position:{...this.position},scale:{...this.scale}}}}
class Mesh extends Obj{constructor(geometry,material){super();this.geometry=geometry;this.material=material}}
class InstancedMesh extends Mesh{constructor(g,m,count){super(g,m);this.transforms=Array(count);this.instanceMatrix={}}setMatrixAt(i,m){this.transforms[i]=structuredClone(m)}}
class Material {constructor(options){Object.assign(this,options)}}
const T={MeshStandardMaterial:Material,BoxGeometry:class{},CylinderGeometry:class{},SphereGeometry:class{},Mesh,InstancedMesh,Object3D:Obj,Group:Obj};
const scene=new Obj(),road=new Material({color:123});createDistrictExpansion(T,scene,()=>{throw new Error('district boxes should be batched')},{road});
const batches=scene.children.filter(x=>x instanceof InstancedMesh),roads=batches.find(x=>x.material===road);assert(roads,'collector roads share player road material for wet weather');assert.equal(roads.transforms.length,2);
const sidewalk=batches.find(x=>x.material.color===0xb9b5a4);assert(sidewalk);
const crossings=sidewalk.transforms.filter(t=>Math.abs(Math.abs(t.position.z)-35.45)<.001||Math.abs(Math.abs(t.position.z)-24.55)<.001);assert.equal(crossings.length,8);
for(const t of crossings)assert(Math.abs(t.position.x)-t.scale.x/2>=7,'no sidewalk cuts across the avenue');
assert(batches.length<15,'district uses a small number of material batches');
console.log('PASS actual instanced district geometry, intersection gap and shared road material');
