"""Batch experimental skinned GLB geometry by material; preserves vertices,
triangles, skin weights, original bones and clips. Source file stays untouched.
Only supports the documented simple source schema; fails closed on other inputs.
"""
import json,struct,collections
from pathlib import Path
root=Path(__file__).resolve().parents[1];src=root/'shapel-3d/assets/shapel_character_skinned.glb';out=root/'shapel-3d/assets/shapel_character_optimized.glb'
b=src.read_bytes();magic,version,total=struct.unpack_from('<4sII',b);assert magic==b'glTF' and version==2 and total==len(b)
n,typ=struct.unpack_from('<I4s',b,12);assert typ==b'JSON';j=json.loads(b[20:20+n]);start=20+n;ln,typ=struct.unpack_from('<I4s',b,start);assert typ==b'BIN\0';data=bytearray(b[start+8:start+8+ln]);assert len(j['skins'])==1 and len(j['nodes'])==126

def get(i,component,kind,width):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];assert a['componentType']==component and a['type']==kind and 'sparse' not in a and v.get('byteStride',width)==width
 start=v.get('byteOffset',0)+a.get('byteOffset',0);return bytes(data[start:start+a['count']*width]),a['count']
def put(raw,component,kind,count,target):
 while len(data)%4:data.append(0)
 offset=len(data);data.extend(raw);v={'buffer':0,'byteOffset':offset,'byteLength':len(raw),'target':target};j['bufferViews'].append(v);a={'bufferView':len(j['bufferViews'])-1,'componentType':component,'type':kind,'count':count}
 if kind=='VEC3':
  vals=list(struct.iter_unpack('<3f',raw));a['min']=[min(p[i] for p in vals) for i in range(3)];a['max']=[max(p[i] for p in vals) for i in range(3)]
 j['accessors'].append(a);return len(j['accessors'])-1

groups=collections.defaultdict(lambda:{'positions':bytearray(),'joints':bytearray(),'weights':bytearray(),'indices':[],'vertices':0})
for node in j['nodes'][1:117]:
 assert 'mesh' in node and node.get('skin')==0 and not any(k in node for k in ('matrix','translation','rotation','scale'))
 for p in j['meshes'][node['mesh']]['primitives']:
  assert set(p['attributes'])=={'POSITION','JOINTS_0','WEIGHTS_0'} and p.get('mode',4)==4
  group=groups[p['material']];pa,nv=get(p['attributes']['POSITION'],5126,'VEC3',12);ja,nj=get(p['attributes']['JOINTS_0'],5123,'VEC4',8);wa,nw=get(p['attributes']['WEIGHTS_0'],5126,'VEC4',16);ii,ni=get(p['indices'],5125,'SCALAR',4);assert nv==nj==nw
  group['positions'].extend(pa);group['joints'].extend(ja);group['weights'].extend(wa);group['indices'].extend(v[0]+group['vertices'] for v in struct.iter_unpack('<I',ii));group['vertices']+=nv
materials=sorted(groups);old_nodes=j['nodes'];new_nodes=[{'name':'world','children':list(range(1,len(materials)+2))}];new_meshes=[]
for index,mat in enumerate(materials,1):
 g=groups[mat];v=g['vertices'];idx=g['indices'];assert max(idx)<v
 a={'POSITION':put(g['positions'],5126,'VEC3',v,34962),'JOINTS_0':put(g['joints'],5123,'VEC4',v,34962),'WEIGHTS_0':put(g['weights'],5126,'VEC4',v,34962)}
 ia=put(struct.pack('<'+'I'*len(idx),*idx),5125,'SCALAR',len(idx),34963)
 new_meshes.append({'name':'batch_'+str(mat),'primitives':[{'attributes':a,'indices':ia,'material':mat,'mode':4}]});new_nodes.append({'name':'batch_'+str(mat),'mesh':index-1,'skin':0})
oldbase=117;newbase=1+len(materials);mapping={oldbase+i:newbase+i for i in range(9)}
for node in old_nodes[oldbase:]:
 node=dict(node)
 if 'children'in node:node['children']=[mapping[i] for i in node['children']]
 new_nodes.append(node)
j['nodes']=new_nodes;j['meshes']=new_meshes;j['skins'][0]['joints']=[mapping[i] for i in j['skins'][0]['joints']];j['skins'][0]['skeleton']=mapping[j['skins'][0]['skeleton']]
for anim in j['animations']:
 for channel in anim['channels']:channel['target']['node']=mapping[channel['target']['node']]
j['buffers'][0]['byteLength']=len(data)
while len(data)%4:data.append(0)
raw=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();raw+=b' '*((-len(raw))%4)
out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(raw)+8+len(data))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(data),b'BIN\0')+data)
print(f'{len(materials)} skinned material batches; {sum(g["vertices"] for g in groups.values())} vertices, {sum(len(g["indices"]) for g in groups.values())//3} triangles, {out.stat().st_size} bytes')
