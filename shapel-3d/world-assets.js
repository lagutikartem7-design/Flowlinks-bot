/* Reusable, cached GLB loader for static environment models.
 * Static props only: clone(true) must not be used for skinned characters.
 * A failed load rejects, so callers can retain their collision-safe fallback.
 */
(function () {
  'use strict';
  class WorldAssets {
    constructor(loader) { this.loader = loader; this.cache = new Map(); }
    load(name) {
      if (!this.cache.has(name)) {
        const url = (window.SHAPEL_ENV_GLB || {})[name] || 'assets/environment/' + name + '.glb';
        this.cache.set(name, new Promise((resolve, reject) => {
          this.loader.load(url, gltf => resolve(gltf.scene), undefined, reject);
        }));
      }
      return this.cache.get(name);
    }
    async place(name, scene, {x, z, width, height, depth}, fallback) {
      const template = await this.load(name);
      const object = template.clone(true);
      object.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(object);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      if (![size.x, size.y, size.z].every(v => Number.isFinite(v) && v > 0)) throw new Error('Invalid dimensions: ' + name);
      const sx = width / size.x, sy = height / size.y, sz = depth / size.z;
      object.scale.set(sx, sy, sz);
      object.position.set(-center.x * sx, -bounds.min.y * sy, -center.z * sz);
      object.traverse(child => { if (child.isMesh) { child.castShadow = true; child.receiveShadow = true; } });
      const group = new THREE.Group();group.position.set(x, 0, z);group.add(object);scene.add(group);
      if (fallback) {
        // Fallback geometry is unique to this placement; release GPU buffers but
        // keep shared materials alive because other world objects still use them.
        fallback.traverse(child => { if (child.isMesh && child.geometry) child.geometry.dispose(); });
        scene.remove(fallback);
      }
      return group;
    }
  }
  window.WorldAssets = WorldAssets;
})();
