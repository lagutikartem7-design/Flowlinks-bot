// Small shared construction kit for the authored apartment and courtyard.
// Everything is original procedural geometry: no downloaded assets.
export function createKit(THREE) {
 const materials = new Map(), geometries = new Map();
 function mat(color, extra) {
  const key = color + JSON.stringify(extra || {});
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({color, roughness: .85, ...(extra || {})}));
  return materials.get(key);
 }
 // Rounded-edge box: soft highlights on edges are what separates furniture from cubes.
 function roundedGeometry(w, h, d, r) {
  const key = [w, h, d, r].join(':');
  if (geometries.has(key)) return geometries.get(key);
  const bevel = Math.min(r, w / 2.2, h / 2.2, d / 2.2);
  const x = w / 2 - bevel, y = h / 2 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -y); shape.lineTo(x, -y); shape.lineTo(x, y); shape.lineTo(-x, y); shape.lineTo(-x, -y);
  const geometry = new THREE.ExtrudeGeometry(shape, {depth: Math.max(.001, d - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1, steps: 1});
  geometry.translate(0, 0, -Math.max(.001, d - bevel * 2) / 2);
  geometries.set(key, geometry);
  return geometry;
 }
 function add(parent, mesh, x, y, z, cast = true) {
  mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh;
 }
 const box = (parent, w, h, d, m, x, y, z, cast) => add(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z, cast);
 const soft = (parent, w, h, d, m, x, y, z, r = .08) => add(parent, new THREE.Mesh(roundedGeometry(w, h, d, r), m), x, y, z);
 const cyl = (parent, rt, rb, h, m, x, y, z, seg = 14) => add(parent, new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m), x, y, z);
 const ball = (parent, r, m, x, y, z) => add(parent, new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m), x, y, z);
 // Canvas-painted surface (wood, wallpaper, posters, window view, signs).
 function painted(width, height, paint, repeat) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(repeat[0], repeat[1]); }
  return texture;
 }
 return {mat, box, soft, cyl, ball, painted, add};
}
