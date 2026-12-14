/**
 * UPDATE 06 — connected district extension.
 * Adds two side-street junctions, pedestrian infrastructure, a marked parking court
 * and a small landscaped pocket park. Geometry is instanced to keep draw calls low.
 */
// Keep the north-south avenue open at both collector intersections.
export function collectorSideSegments() {
  return [{x:-24.5,width:35},{x:24.5,width:35}];
}
export function createDistrictExpansion(THREE, scene, _box, M) {
  // All district boxes are static: group by material into instanced meshes.
  // The former per-piece Mesh/geometry approach produced hundreds of draw calls.
  const batches = new Map();
  const box = (w,h,d,material,x,y,z) => {
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push({w,h,d,x,y,z});
  };
  const mats = {
    road: M.road,
    curb: new THREE.MeshStandardMaterial({ color: 0xd8d0bc, roughness: 0.94 }),
    sidewalk: new THREE.MeshStandardMaterial({ color: 0xb9b5a4, roughness: 0.96 }),
    line: new THREE.MeshStandardMaterial({ color: 0xe9dfc8, roughness: 0.9 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xd6b45e, roughness: 0.92 }),
    asphaltPatch: new THREE.MeshStandardMaterial({ color: 0x59615e, roughness: 1 }),
    grass: new THREE.MeshStandardMaterial({ color: 0x71895a, roughness: 1 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x795b43, roughness: 0.95 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x303b39, roughness: 0.75 }),
    flower: new THREE.MeshStandardMaterial({ color: 0xd28a75, roughness: 0.9 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x547b51, roughness: 1 })
  };
  // Two east-west collector streets connect to the existing north-south avenue,
  // producing two additional four-way junctions within the playable district.
  for (const z of [-30, 30]) {
    box(84, 0.13, 9, mats.road, 0, 0.065, z);
    for (const segment of collectorSideSegments()) box(segment.width, 0.025, 0.11, mats.yellow, segment.x, 0.145, z);
    for (let x = -39; x <= 39; x += 8) {
      if (Math.abs(x) < 8) continue; // keep the junction box visually clear
      box(2.6, 0.025, 0.09, mats.line, x, 0.15, z - 2.15);
      box(2.6, 0.025, 0.09, mats.line, x, 0.15, z + 2.15);
    }
    // Sidewalks and raised curbs on both sides.
    for (const side of [-1, 1]) {
      for (const segment of collectorSideSegments()) {
        box(segment.width, 0.18, 1.65, mats.sidewalk, segment.x, 0.09, z + side * 5.45);
        box(segment.width, 0.2, 0.16, mats.curb, segment.x, 0.19, z + side * 4.62);
      }
      // Repeated sidewalk joints.
      for (let x = -40; x <= 40; x += 4) {
        if (Math.abs(x) < 8) continue;
        box(0.025, 0.012, 1.5, mats.curb, x, 0.187, z + side * 5.45);
      }
    }
    // Zebra crossings on both approaches to each junction.
    for (const x of [-5.4, 5.4]) {
      for (let zz = -3.2; zz <= 3.2; zz += 1.05) {
        box(0.62, 0.025, 0.62, mats.line, x, 0.16, z + zz);
      }
    }
    // Roadside lamp posts at measured intervals; lightweight primitive meshes.
    for (const x of [-34, -18, 18, 34]) {
      const pole = new THREE.Group();
      pole.position.set(x, 0, z - 6.7);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 4.5, 8), mats.metal);
      shaft.position.y = 2.25; shaft.castShadow = true; pole.add(shaft);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.08), mats.metal);
      arm.position.set(0.28, 4.42, 0); pole.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xf0d99b, emissive: 0x8c6b31, emissiveIntensity: 0.25 }));
      head.position.set(0.58, 4.34, 0); pole.add(head);
      scene.add(pole);
    }
  }

  // Parking court on the south-west block: asphalt pad, marked bays, wheel stops.
  box(18, 0.09, 8.5, mats.asphaltPatch, -19, 0.045, -41.1);
  for (let i = 0; i < 6; i++) {
    const x = -26 + i * 2.8;
    box(0.055, 0.025, 7.1, mats.line, x, 0.105, -41.1);
    box(0.055, 0.025, 7.1, mats.line, x + 2.55, 0.105, -41.1);
    box(0.5, 0.12, 0.12, mats.curb, x + 1.25, 0.12, -37.5);
  }
  box(18, 0.025, 0.08, mats.line, -19, 0.11, -36.9);

  // Pocket park in the opposite block with benches, planting beds and a paved path.
  box(17, 0.08, 10, mats.grass, 18, 0.04, 41);
  box(1.7, 0.08, 10, mats.sidewalk, 18, 0.12, 41);
  for (const x of [12, 24]) {
    box(3.2, 0.28, 0.7, mats.wood, x, 0.48, 38.2);
    box(3.2, 0.12, 0.7, mats.metal, x, 0.26, 38.2);
    box(0.16, 0.42, 0.16, mats.metal, x - 1.25, 0.22, 38.2);
    box(0.16, 0.42, 0.16, mats.metal, x + 1.25, 0.22, 38.2);
  }
  for (const x of [11, 25]) {
    box(2.2, 0.3, 1.1, mats.curb, x, 0.2, 44);
    box(1.95, 0.18, 0.85, mats.grass, x, 0.43, 44);
    for (let j = -1; j <= 1; j++) {
      const shrub = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), mats.leaf);
      shrub.position.set(x + j * 0.55, 0.82, 44); shrub.castShadow = true; scene.add(shrub);
    }
    const flower = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mats.flower);
    flower.position.set(x, 1.12, 44); scene.add(flower);
  }
  // Wayfinding and safety bollards around the park edge.
  for (let x = 9; x <= 27; x += 3) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.72, 8), mats.metal);
    bollard.position.set(x, 0.36, 35.8); bollard.castShadow = true; scene.add(bollard);
  }
  const dummy = new THREE.Object3D();
  for (const [material, pieces] of batches) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), material, pieces.length);
    pieces.forEach((p,i)=>{
      dummy.position.set(p.x,p.y,p.z);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}
