import { createKit } from './props.js';
import { COURTYARD } from './courtyard-layout.js';

export function createCourtyard(THREE, scene) {
 const {mat, box, soft, cyl, ball, painted, add} = createKit(THREE);
 const group = new THREE.Group(); group.name = 'Courtyard'; scene.add(group);
 const brick = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#d8c3a5'; c.fillRect(0, 0, w, h);
  const tones = ['#b7694c', '#a95f45', '#c07554', '#ad654a'];
  for (let row = 0; row < 16; row++) for (let i = -1; i < 5; i++) { c.fillStyle = tones[(row * 7 + i + 9) % 4]; c.fillRect(i * 64 + (row % 2) * 32 + 2, row * 16 + 2, 60, 12); }
 }, [4, 3]);
 const paving = painted(256, 256, (c, w, h) => {
  c.fillStyle = '#9d9686'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = ['#c3bba8', '#bab29f', '#cbc3b0'][(x * 5 + y * 3) % 3]; c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
 }, [5, 4.5]);
 const brickMat = new THREE.MeshStandardMaterial({map: brick, roughness: .92});
 const trim = mat(0xe9dfc9), dark = mat(0x2e3b38), wood = mat(0x8a5f41), metal = mat(0x8f9a98, {metalness: .5, roughness: .45});
 const glass = mat(0x6f98a8, {metalness: .35, roughness: .18}), lit = mat(0xffdc9a, {emissive: 0xc98a3c, emissiveIntensity: .7});

 box(group, 14.5, .06, 14, new THREE.MeshStandardMaterial({map: paving, roughness: .95}), -16.7, .03, 16.5, false);

 // Apartment house with framed windows, roof detail, porch and entrance.
 const h = COURTYARD.house, face = h.x + h.hw;
 box(group, h.hw * 2, h.height, h.hd * 2, brickMat, h.x, h.height / 2, h.z);
 box(group, h.hw * 2 + .5, .35, h.hd * 2 + .5, trim, h.x, h.height + .17, h.z);
 box(group, h.hw * 2 + .2, .55, h.hd * 2 + .2, dark, h.x, .28, h.z);
 for (const y of [3.0, 6.0]) box(group, .12, .16, h.hd * 2 + .1, trim, face + .03, y, h.z, false);
 let n = 0;
 for (const y of [4.5, 7.4]) for (const dz of [-4.2, -1.4, 1.4, 4.2]) {
  box(group, .1, 1.75, 1.5, trim, face + .04, y, h.z + dz, false);
  box(group, .08, 1.5, 1.26, (n++ % 3 === 1) ? lit : glass, face + .1, y, h.z + dz, false);
  box(group, .1, 1.5, .07, trim, face + .14, y, h.z + dz, false);
  box(group, .34, .14, 1.7, trim, face + .14, y - .95, h.z + dz);
 }
 for (const dz of [-3.9, 3.9]) { box(group, .1, 1.6, 1.7, trim, face + .04, 1.75, h.z + dz, false); box(group, .08, 1.36, 1.46, glass, face + .1, 1.75, h.z + dz, false); }
 box(group, .16, 3.45, 2.0, trim, face + .05, 1.72, h.z, false);
 soft(group, .14, 3.15, 1.65, mat(0x385f58, {roughness: .5}), face + .12, 1.6, h.z, .03);
 box(group, .08, .9, 1.1, glass, face + .21, 2.4, h.z, false);
 ball(group, .09, metal, face + .26, 1.45, h.z + .6);
 soft(group, 1.7, .18, 3.0, dark, face + .8, 3.7, h.z, .06);
 for (const dz of [-1.35, 1.35]) cyl(group, .06, .06, 3.6, metal, face + 1.5, 1.8, h.z + dz);
 soft(group, 1.3, .1, 2.4, mat(0x8d877a), face + .75, .11, h.z, .03);
 const plate = painted(256, 96, (c, w, ht) => { c.fillStyle = '#1f3a34'; c.fillRect(0, 0, w, ht); c.fillStyle = '#e9f7bd'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.fillText('ПОДЪЕЗД 1', w / 2, 63); });
 const sign = add(group, new THREE.Mesh(new THREE.PlaneGeometry(1.7, .62), new THREE.MeshBasicMaterial({map: plate})), face + .2, 4.05, h.z, false);
 sign.rotation.y = Math.PI / 2;
 for (const [dx, dz] of [[-1.4, -3.5], [1.0, 2.6]]) { box(group, 1.2, .8, 1.0, metal, h.x + dx, h.height + .7, h.z + dz); cyl(group, .28, .28, .12, dark, h.x + dx, h.height + 1.16, h.z + dz); }
 cyl(group, .1, .1, h.height - .4, metal, face + .18, h.height / 2, h.z + h.hd - .35);

 // Benches, planters, flower beds, bins and festival lights.
 for (const x of [-19.5, -13.5]) {
  for (let i = 0; i < 3; i++) soft(group, 2.4, .1, .22, wood, x, .72, 21.25 + i * .25, .03);
  for (let i = 0; i < 2; i++) soft(group, 2.4, .2, .1, wood, x, 1.05 + i * .28, 21.92, .03);
  for (const dx of [-1, 1]) box(group, .12, .72, .75, dark, x + dx, .36, 21.55);
 }
 for (const [x, z] of [[-23.2, 11.4], [-23.2, 20.6]]) {
  soft(group, 1.0, .65, 1.0, mat(0xb26a4d), x, .35, z, .08);
  ball(group, .52, mat(0x547c4d), x, 1.0, z); ball(group, .34, mat(0x66905a), x + .25, 1.38, z - .1);
  for (let i = 0; i < 6; i++) ball(group, .09, mat(i % 2 ? 0xe4b14f : 0xd9716b), x + Math.cos(i) * .45, 1.15 + (i % 3) * .12, z + Math.sin(i) * .45);
 }
 for (const x of [-22.6, -10.6]) { cyl(group, .09, .12, 4.4, dark, x, 2.2, 10.2); }
 for (let i = 0; i <= 14; i++) {
  const x = -22.6 + i * (12 / 14), y = 4.25 - Math.sin(Math.PI * i / 14) * .7;
  box(group, .87, .025, .025, dark, x, y + .12, 10.2, false);
  ball(group, .11, mat([0xffd35d, 0xff8f6b, 0x9be8b0][i % 3], {emissive: [0xffb52e, 0xd8603c, 0x3fae66][i % 3], emissiveIntensity: .8}), x, y, 10.2);
 }
 return group;
}
