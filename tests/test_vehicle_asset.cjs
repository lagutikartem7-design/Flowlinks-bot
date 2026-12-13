// Confirm the actual sedan GLB exposes the four named wheel nodes used by runtime.
const fs=require('node:fs'),assert=require('node:assert/strict');
const b=fs.readFileSync('shapel-3d/assets/kenney/sedan.glb');
assert.equal(b.toString('ascii',0,4),'glTF');
let offset=12,doc=null;
while(offset<b.length){const size=b.readUInt32LE(offset),kind=b.toString('ascii',offset+4,offset+8);offset+=8;const chunk=b.subarray(offset,offset+size);offset+=size;if(kind==='JSON')doc=JSON.parse(chunk.toString('utf8').trim());}
assert(doc,'GLB JSON chunk missing');
const names=doc.nodes.map(n=>(n.name||'').toLowerCase());
for(const n of ['wheel-front-right','wheel-front-left','wheel-back-right','wheel-back-left','body'])assert(names.includes(n),`missing sedan node ${n}`);
const source=fs.readFileSync('shapel-3d/src/main.js','utf8');
assert(source.includes("name.includes('wheel')"));assert(source.includes('vehicleState.wheelRoll'));
console.log('PASS sedan asset: four named wheel nodes and body are present and referenced by runtime');
