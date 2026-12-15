import { createKit } from './props.js';
import { APARTMENT } from './apartment-layout.js';

// Shapel's one-room flat, built as its own scene so it has independent lighting
// and costs nothing while the player is outside. Front wall is omitted (cutaway).
export function createApartment(THREE) {
 const {mat, box, soft, cyl, ball, painted, add} = createKit(THREE);
 const scene = new THREE.Scene();
 scene.background = new THREE.Color(0x0f1615);
 scene.add(new THREE.HemisphereLight(0xfff1dc, 0x4a4038, 1.15));
 const sun = new THREE.DirectionalLight(0xffd9a8, 1.9);
 sun.position.set(-4, 9, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
 Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30});
 sun.shadow.bias = -.0004; scene.add(sun);
 const lampLight = new THREE.PointLight(0xffb566, 9, 9, 2); lampLight.position.set(-3.3, 2.3, -4.4); scene.add(lampLight);

 const parquet = painted(512, 512, (c, w, h) => {
  const tones = ['#9a6c47', '#a87850', '#8f6240', '#b08158', '#966844'];
  for (let row = 0; row < 8; row++) {
   const offset = (row * 193) % 256;
   for (let i = -1; i < 3; i++) {
    c.fillStyle = tones[(row * 3 + i + 7) % tones.length]; c.fillRect(offset + i * 256, row * 64, 254, 62);
    c.strokeStyle = 'rgba(60,35,18,.18)';
    for (let g = 0; g < 5; g++) { c.beginPath(); c.moveTo(offset + i * 256, row * 64 + 10 + g * 11); c.bezierCurveTo(offset + i * 256 + 80, row * 64 + 4 + g * 12, offset + i * 256 + 160, row * 64 + 18 + g * 10, offset + i * 256 + 254, row * 64 + 9 + g * 11); c.stroke(); }
   }
  }
 }, [3, 2.4]);
 const wallpaper = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#8fa89a'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,248,225,.13)'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 12, h);
 }, [5, 1]);
 const wallMat = new THREE.MeshStandardMaterial({map: wallpaper, roughness: .95});
 const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), new THREE.MeshStandardMaterial({map: parquet, roughness: .62}));
 floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

 const trim = mat(0xf0e6d2), wood = mat(0x6f4a32, {roughness: .6}), dark = mat(0x2b3a38), white = mat(0xeee8dc, {roughness: .5});
 const metal = mat(0xb9c0c0, {metalness: .65, roughness: .35}), accent = mat(0xc8ec5a);
 // Shell: back and side walls, skirting; the camera-side wall is only a low sill.
 box(scene, 14.4, 4.4, .25, wallMat, 0, 2.2, -5.65, false);
 box(scene, .25, 4.4, 11.3, wallMat, -7.12, 2.2, 0, false);
 box(scene, .25, 4.4, 11.3, wallMat, 7.12, 2.2, 0, false);
 box(scene, 14, .22, .08, trim, 0, .11, -5.49, false);
 for (const x of [-6.96, 6.96]) box(scene, .08, .22, 11, trim, x, .11, 0, false);
 box(scene, 14.4, .3, .25, dark, 0, .15, 5.6, false);

 // Window with a painted morning skyline.
 const skyline = painted(512, 320, (c, w, h) => {
  const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7fb2d6'); sky.addColorStop(.7, '#f4d3a4'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff3cf'; c.beginPath(); c.arc(390, 120, 34, 0, 7); c.fill();
  [[0, 150, 70], [66, 190, 58], [130, 120, 80], [215, 200, 50], [270, 160, 90], [365, 210, 60], [430, 140, 82]].forEach(([x, y, bw], n) => {
   c.fillStyle = n % 2 ? '#56707a' : '#6c8186'; c.fillRect(x, y, bw, h - y);
   c.fillStyle = 'rgba(255,226,160,.75)'; for (let wy = y + 14; wy < h - 12; wy += 26) for (let wx = x + 9; wx < x + bw - 10; wx += 20) if ((wx * 7 + wy) % 5 < 2) c.fillRect(wx, wy, 8, 11);
  });
 });
 add(scene, new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.75), new THREE.MeshBasicMaterial({map: skyline, toneMapped: false})), -4.6, 2.65, -5.51, false);
 for (const [w, h, x, y] of [[2.95, .12, -4.6, 3.57], [2.95, .16, -4.6, 1.72], [.12, 1.9, -6.0, 2.65], [.12, 1.9, -3.2, 2.65], [.07, 1.8, -4.6, 2.65]]) box(scene, w, h, .12, trim, x, y, -5.46, false);
 for (const x of [-6.35, -2.85]) soft(scene, .55, 2.5, .2, mat(0xc4705a, {roughness: 1}), x, 2.45, -5.36, .09);

 // Bed with mattress, duvet, folded sheet and pillows.
 soft(scene, 2.45, .45, 3.95, wood, -5.55, .3, -3.35, .09);
 soft(scene, 2.3, .34, 3.75, white, -5.55, .66, -3.35, .14);
 soft(scene, 2.38, .22, 2.45, mat(0x3e6f8e, {roughness: 1}), -5.55, .87, -2.65, .11);
 soft(scene, 2.4, .1, .42, white, -5.55, 1.0, -3.75, .05);
 for (const x of [-6.05, -5.05]) soft(scene, .92, .25, .65, mat(0xf7f2e8, {roughness: 1}), x, .95, -4.72, .12);
 soft(scene, 2.55, 1.35, .22, wood, -5.55, .9, -5.33, .1);

 // Nightstand, lamp and the phone that starts the story.
 soft(scene, .95, .75, .85, wood, -3.3, .42, -4.92, .07);
 cyl(scene, .06, .14, .55, metal, -3.55, 1.07, -5.05);
 cyl(scene, .2, .32, .36, mat(0xffd79a, {emissive: 0xffb45a, emissiveIntensity: .8}), -3.55, 1.5, -5.05);
 const phone = new THREE.Group(); phone.position.set(-3.1, .84, -4.72); phone.rotation.y = -.35; scene.add(phone);
 soft(phone, .3, .06, .52, mat(0x161c1c, {roughness: .3}), 0, 0, 0, .025);
 const screen = mat(0xbfffd9, {emissive: 0x6dffb0, emissiveIntensity: 1});
 box(phone, .25, .008, .45, screen, 0, .036, 0, false);

 // Desk, monitor, keyboard, chair, shelf of books.
 soft(scene, 2.5, .12, .95, wood, -1.1, 1.3, -4.98, .04);
 for (const x of [-2.25, .05]) box(scene, .1, 1.26, .85, dark, x, .63, -4.98);
 soft(scene, 1.25, .75, .08, dark, -1.1, 2.0, -5.2, .03);
 box(scene, 1.15, .65, .02, mat(0x21424c, {emissive: 0x2e6f7a, emissiveIntensity: .55}), -1.1, 2.0, -5.14, false);
 box(scene, .1, .28, .1, metal, -1.1, 1.5, -5.22); soft(scene, .85, .05, .32, dark, -1.1, 1.39, -4.75, .02);
 cyl(scene, .09, .08, .18, accent, -.3, 1.46, -4.85);
 box(scene, 2.4, .08, .35, wood, -1.1, 3.0, -5.34);
 [0xb8503f, 0x3f6f62, 0xd5a84e, 0x4d5f8c, 0x9a6b86, 0x567a45].forEach((c, i) => soft(scene, .15, .48 + (i % 3) * .07, .25, mat(c), -2.0 + i * .19, 3.28 + (i % 3) * .035, -5.33, .015));
 ball(scene, .2, mat(0x5c8a55), .0, 3.22, -5.32);

 // Exit door with frame, handle and a mat: the way into the courtyard.
 box(scene, 1.9, 3.55, .12, trim, 3.3, 1.78, -5.49, false);
 soft(scene, 1.6, 3.3, .14, mat(0x7a4b36, {roughness: .55}), 3.3, 1.68, -5.41, .03);
 for (const y of [.85, 2.35]) soft(scene, 1.1, 1.05, .05, mat(0x8b5940, {roughness: .55}), 3.3, y, -5.32, .03);
 ball(scene, .09, metal, 3.9, 1.6, -5.24);
 soft(scene, 1.5, .04, .75, mat(0x57503f, {roughness: 1}), 3.3, .02, -4.85, .015);
 for (let i = 0; i < 3; i++) box(scene, .1, .1, .12, metal, 1.6 + i * .34, 2.75, -5.46);
 soft(scene, .6, 1.25, .2, mat(0x394636, {roughness: 1}), 1.62, 2.05, -5.36, .1);

 // Kitchen run, sink, hob, kettle and fridge.
 soft(scene, 1.2, 1.3, 5.0, mat(0x3f6e68, {roughness: .55}), 6.35, .65, -1.4, .05);
 soft(scene, 1.32, .12, 5.1, mat(0xd9cbb0, {roughness: .35}), 6.3, 1.37, -1.4, .03);
 for (let z = -3.4; z < 1; z += 1.2) { box(scene, .04, 1.05, .04, dark, 5.73, .65, z + .6, false); box(scene, .06, .05, .42, metal, 5.72, 1.08, z); }
 box(scene, .75, .04, .9, metal, 6.25, 1.45, -2.5);
 cyl(scene, .04, .04, .45, metal, 6.65, 1.65, -2.5);
 for (const [x, z] of [[6.05, -.6], [6.5, -.6], [6.05, -.1], [6.5, -.1]]) cyl(scene, .17, .17, .03, dark, x, 1.45, z);
 cyl(scene, .22, .28, .42, mat(0xc96d58, {metalness: .3, roughness: .35}), 6.25, 1.65, .65);
 soft(scene, 1.0, 1.4, 3.2, mat(0x3f6e68, {roughness: .55}), 6.55, 3.15, -1.9, .05);
 soft(scene, 1.3, 2.9, 1.4, white, 6.3, 1.45, 2.0, .09);
 box(scene, .06, .8, .07, metal, 5.62, 1.95, 1.5); box(scene, .03, .03, 1.35, dark, 5.64, 1.3, 2.0, false);

 // Table, two chairs, mugs and the festival flyer.
 soft(scene, 2.1, .13, 1.5, wood, 2.4, 1.25, 1.4, .05);
 for (const [x, z] of [[-.9, -.6], [.9, -.6], [-.9, .6], [.9, .6]]) cyl(scene, .06, .05, 1.2, dark, 2.4 + x, .6, 1.4 + z);
 for (const [x, turn] of [[1.55, -1], [3.25, 1]]) {
  soft(scene, .65, .09, .65, mat(0xd59a4e), x, .75, 1.4, .04);
  soft(scene, .09, .8, .65, mat(0xd59a4e), x + turn * .3, 1.18, 1.4, .04);
  for (const [dx, dz] of [[-.24, -.24], [.24, -.24], [-.24, .24], [.24, .24]]) cyl(scene, .035, .035, .7, dark, x + dx, .37, 1.4 + dz);
 }
 for (const [x, z, c] of [[2.0, 1.1, 0xe9e2d2], [2.85, 1.7, 0xc96d58]]) cyl(scene, .11, .09, .22, mat(c), x, 1.43, z);
 const flyer = painted(256, 340, (c, w, h) => {
  c.fillStyle = '#f2e9d0'; c.fillRect(0, 0, w, h); c.fillStyle = '#c0533f'; c.fillRect(14, 14, w - 28, 120);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 44px sans-serif'; c.fillText('ДВОР', w / 2, 68); c.fillText('ФЕСТ', w / 2, 116);
  c.fillStyle = '#23382f'; c.font = 'bold 26px sans-serif'; c.fillText('музыка · еда', w / 2, 180); c.fillText('сегодня 19:00', w / 2, 222);
  c.font = '22px sans-serif'; c.fillText('колонка — под вопросом', w / 2, 300);
 });
 const flyerMesh = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(.55, .72), new THREE.MeshStandardMaterial({map: flyer, roughness: .9})), 2.45, 1.325, 1.45, false);
 flyerMesh.rotation.x = -Math.PI / 2; flyerMesh.rotation.z = .25;

 // Sofa, rug, wardrobe, posters and a plant.
 soft(scene, 3.2, .55, 1.35, mat(0x6d5a86, {roughness: 1}), -2.6, .48, 3.95, .2);
 soft(scene, 3.2, 1.0, .4, mat(0x5f4e77, {roughness: 1}), -2.6, .98, 4.52, .18);
 for (const x of [-4.1, -1.1]) soft(scene, .38, .85, 1.35, mat(0x5f4e77, {roughness: 1}), x, .68, 3.95, .16);
 soft(scene, .75, .55, .25, accent, -3.4, .98, 4.2, .12);
 const rug = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#b8574a'; c.fillRect(0, 0, w, h);
  for (const [inset, color] of [[14, '#efdcae'], [28, '#2f5f5a'], [52, '#b8574a'], [66, '#d9a441']]) { c.strokeStyle = color; c.lineWidth = 9; c.strokeRect(inset, inset, w - inset * 2, h - inset * 2); }
 });
 const rugMesh = add(scene, new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.0), new THREE.MeshStandardMaterial({map: rug, roughness: 1})), -1.8, .012, .9, false);
 rugMesh.rotation.x = -Math.PI / 2;
 soft(scene, 1.1, 3.4, 2.7, wood, -6.4, 1.7, 1.2, .06);
 box(scene, .03, 3.1, .03, dark, -5.84, 1.7, 1.2, false);
 for (const z of [1.0, 1.4]) box(scene, .06, .5, .06, metal, -5.8, 1.75, z);
 const poster = (bg, fg, label) => new THREE.MeshStandardMaterial({roughness: .9, map: painted(200, 280, (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.beginPath(); c.arc(w / 2, 110, 58, 0, 7); c.fill();
  c.fillStyle = bg; c.beginPath(); c.arc(w / 2 + 24, 96, 48, 0, 7); c.fill();
  c.fillStyle = fg; c.textAlign = 'center'; c.font = 'bold 30px sans-serif'; c.fillText(label, w / 2, 235);
 })});
 add(scene, new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.33), poster('#23364a', '#e7c86a', 'НОЧНАЯ')), .85, 2.75, -5.5, false);
 add(scene, new THREE.Mesh(new THREE.PlaneGeometry(.95, 1.33), poster('#e9dfc4', '#b8503f', 'СМЕНА')), 5.0, 2.75, -5.5, false);
 cyl(scene, .42, .3, .65, mat(0xb8674a), 5.8, .33, 4.3);
 for (const [x, y, z, r] of [[0, 1.0, 0, .42], [-.25, 1.35, .1, .3], [.25, 1.45, -.1, .28], [0, 1.75, 0, .22]]) ball(scene, r, mat(0x4f7d4c), 5.8 + x, y, 4.3 + z);

 // Floating marker over the current goal (phone, then door).
 const marker = new THREE.Mesh(new THREE.TorusGeometry(.5, .05, 8, 32), new THREE.MeshBasicMaterial({color: 0xe3ff69}));
 marker.rotation.x = Math.PI / 2; scene.add(marker);

 return {
  scene, marker,
  update(time, phoneUnread) {
   const goal = phoneUnread ? APARTMENT.phone : APARTMENT.door;
   marker.position.set(goal.x, .08, goal.z);
   marker.scale.setScalar(1 + Math.sin(time * 4) * .1);
   screen.emissiveIntensity = phoneUnread ? .8 + Math.abs(Math.sin(time * 6)) * 1.3 : .25;
   phone.position.x = -3.1 + (phoneUnread && time % 2 < .5 ? Math.sin(time * 70) * .012 : 0);
  }
 };
}
