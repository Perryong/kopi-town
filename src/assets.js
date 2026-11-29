import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader();
const BASE = import.meta.env.BASE_URL + 'models/';

export const MODEL_FILES = ['hdb_block_teal', 'hdb_block_coral', 'hdb_block_blue', 'hawker_centre', 'mrt_station',
  'mrt_viaduct', 'mrt_train', 'zippi', 'tree', 'bus_stop', 'lamp_post'];

export async function loadModels(onProgress) {
  const out = {};
  let done = 0;
  await Promise.all(MODEL_FILES.map(async (name) => {
    const gltf = await loader.loadAsync(BASE + name + '.glb');
    out[name] = gltf.scene;
    onProgress?.(++done / MODEL_FILES.length);
  }));
  return out;
}

/**
 * Bake many placed static models into one mesh per material (few draw calls),
 * and derive colliders and floors from each part's world bounding box.
 */
export class StaticBatcher {
  constructor() { this.groups = new Map(); this.colliders = []; this.floors = []; this.materials = new Map(); }

  add(template, { x = 0, z = 0, y = 0, rotY = 0, collide = true } = {}) {
    const root = template.clone(true);
    root.position.set(x, y, z); root.rotation.y = rotY; root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    root.traverse((o) => {
      if (!o.isMesh) return;
      const mat = o.material;
      if (!this.materials.has(mat.name)) this.materials.set(mat.name, mat);
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
      if (!this.groups.has(mat.name)) this.groups.set(mat.name, []);
      this.groups.get(mat.name).push(g);
      if (!collide) return;
      box.setFromBufferAttribute(g.attributes.position);
      const b = { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, minY: box.min.y, maxY: box.max.y };
      const h = b.maxY - b.minY;
      if (b.maxY <= 0.5 && (b.maxX - b.minX) > 2) this.floors.push(b);       // slabs you stand on
      else if (b.minY < 2.0 && h > 0.15) this.colliders.push(b);              // things at body height
    });
    return root;
  }

  build(scene) {
    const meshes = {};
    for (const [name, geos] of this.groups) {
      const merged = mergeGeometries(geos.map((g) => g.index ? g.toNonIndexed() : g), false);
      const mat = this.materials.get(name);
      mat.flatShading = true; mat.metalness = 0; mat.needsUpdate = true; // no env map, so metal reads as black
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = !['window', 'sign_text', 'glass_dark', 'floor_tile', 'edge_yellow'].includes(name);
      mesh.receiveShadow = true;
      mesh.name = 'batch_' + name;
      scene.add(mesh);
      meshes[name] = mesh;
    }
    return meshes;
  }
}
