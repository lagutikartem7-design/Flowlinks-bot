"""Experimental automatic skinning of the supplied Shapel GLB.
Keeps all original geometry/materials. This is a starting point, NOT artist-painted weights.
Requires only the Python standard library. Produces a real glTF skin and walk/idle clips.
"""
import json, struct, math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
src=root/'shapel-3d/assets/shapel_character.glb';dst=root/'shapel-3d/assets/shapel_character_skinned.glb'
b=src.read_bytes();magic,version,total=struct.unpack_from('<4sII',b,0);assert magic==b'glTF' and version==2 and total==len(b)
size,kind=struct.unpack_from('<I4s',b,12);assert kind==b'JSON'; doc=json.loads(b[20:20+size]);pos=20+size
blen,btype=struct.unpack_from('<I4s',b,pos);assert btype==b'BIN\0'; data=bytearray(b[pos+8:pos+8+blen]); assert len(doc['nodes'])==117 and len(doc['meshes'])==116

def put(blob,component,typ,count,target=None,minimum=None,maximum=None):
 while len(data)%4:data.append(0)
 off=len(data);data.extend(blob);view={'buffer':0,'byteOffset':off,'byteLength':len(blob)}
 if target:view['target']=target
 doc['bufferViews'].append(view);acc={'bufferView':len(doc['bufferViews'])-1,'componentType':component,'count':count,'type':typ}
 if minimum is not None:acc['min']=minimum;acc['max']=maximum
 doc['accessors'].append(acc);return len(doc['accessors'])-1

# Bind positions in model space. Actual proportions are from the supplied GLB.
joints=[('rig_root',(0,0,0),None),('leg_L',(-.17,.87,0),0),('shin_L',(-.17,.47,0),1),('leg_R',(.17,.87,0),0),('shin_R',(.17,.47,0),3),('arm_L',(-.43,1.72,0),0),('forearm_L',(-.58,1.20,0),5),('arm_R',(.43,1.72,0),0),('forearm_R',(.58,1.20,0),7)]
base=len(doc['nodes']);doc['nodes'][0]['children'].append(base)
for name,(x,y,z),parent in joints:
 if parent is None:local=(x,y,z)
 else:
  px,py,pz=joints[parent][1];local=(x-px,y-py,z-pz)
 doc['nodes'].append({'name':name,'translation':list(local)})
for i,(_,_,parent) in enumerate(joints):
 if parent is not None:doc['nodes'][base+parent].setdefault('children',[]).append(base+i)
matrices=[]
for _,(x,y,z),_ in joints:matrices.extend([1,0,0,0, 0,1,0,0, 0,0,1,0, -x,-y,-z,1])
inv=put(struct.pack('<'+'f'*len(matrices),*matrices),5126,'MAT4',len(joints))
doc['skins']=[{'name':'Shapel_experimental','joints':list(range(base,base+len(joints))),'skeleton':base,'inverseBindMatrices':inv}]
for node in doc['nodes'][1:base]:
 if 'mesh' not in node:continue
 node['skin']=0;name=node['name'];mesh=doc['meshes'][node['mesh']]
 for primitive in mesh['primitives']:
  accessor=doc['accessors'][primitive['attributes']['POSITION']];view=doc['bufferViews'][accessor['bufferView']];count=accessor['count'];offset=view.get('byteOffset',0)+accessor.get('byteOffset',0);stride=view.get('byteStride',12)
  assert accessor['componentType']==5126 and accessor['type']=='VEC3'
  js=bytearray();ws=bytearray()
  for i in range(count):
   x,y,z=struct.unpack_from('<3f',data,offset+i*stride);upper=lower=0;w=1.0
   if name.startswith(('trouser_L','knee_L','shoe_L','sole_L')):upper,lower=1,2;w=max(0,min(1,(y-.38)/.24))
   elif name.startswith(('trouser_R','knee_R','shoe_R','sole_R')):upper,lower=3,4;w=max(0,min(1,(y-.38)/.24))
   elif name.startswith(('sleeve_upper_L','sleeve_lower_L','cuff_L','hand_L')):upper,lower=5,6;w=max(0,min(1,(y-1.08)/.24))
   elif name.startswith(('sleeve_upper_R','sleeve_lower_R','cuff_R','hand_R')):upper,lower=7,8;w=max(0,min(1,(y-1.08)/.24))
   js.extend(struct.pack('<4H',upper,lower,0,0));ws.extend(struct.pack('<4f',w,1-w,0,0))
  primitive['attributes']['JOINTS_0']=put(js,5123,'VEC4',count,34962);primitive['attributes']['WEIGHTS_0']=put(ws,5126,'VEC4',count,34962)

def clip(name,frames,poses):
 times=put(struct.pack('<'+'f'*len(frames),*frames),5126,'SCALAR',len(frames),minimum=[frames[0]],maximum=[frames[-1]])
 anim={'name':name,'samplers':[],'channels':[]}
 for bone,angles in poses.items():
  values=[]
  for angle in angles: values.extend([math.sin(angle/2),0,0,math.cos(angle/2)])
  output=put(struct.pack('<'+'f'*len(values),*values),5126,'VEC4',len(frames));i=len(anim['samplers']);anim['samplers'].append({'input':times,'output':output,'interpolation':'LINEAR'});anim['channels'].append({'sampler':i,'target':{'node':base+bone,'path':'rotation'}})
 doc.setdefault('animations',[]).append(anim)
clip('Idle',[0,.8,1.6],{5:[.03,-.03,.03],7:[-.03,.03,-.03]})
clip('Walk',[0,.25,.5,.75,1],{1:[.38,0,-.38,0,.38],3:[-.38,0,.38,0,-.38],2:[0,.20,.28,0,0],4:[.28,0,0,.20,.28],5:[-.3,0,.3,0,-.3],7:[.3,0,-.3,0,.3],6:[.1,.1,.16,.1,.1],8:[.16,.1,.1,.1,.16]})
doc['buffers'][0]['byteLength']=len(data)
while len(data)%4:data.append(0)
j=json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode();j+=b' '*((-len(j))%4)
out=struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(data))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(data),b'BIN\0')+data
dst.write_bytes(out);print(dst,len(out),'bytes')
