import * as THREE from 'three';
import { StaticBatcher } from './assets.js';

// District layout. Three.js axes: x east, z south, y up. Main road runs east-west on z=0,
// a cross road runs north-south on x=0. MRT viaduct runs east-west on z=45.
export const BOUNDS = 150;
export const SPOTS = {
  spawn: new THREE.Vector3(-60, 0, -27),
  zippi: { x: -24, z: -20, heading: 0 },
  kopiStall: new THREE.Vector3(37.5, 0, -40.0),
  hawkerZone: { minX: 33, maxX: 67, minZ: -47, maxZ: -23 },
  mrtDoor: new THREE.Vector3(55, 0, 24.5),
  busStop: new THREE.Vector3(-20, 0, 10.5),
  voidDeck: new THREE.Vector3(-60, 0, -38),
};
export const MRT = { z: 45, y: 9.3, stationX: 55 };

// Footprints for the minimap: [x, z, w, d, colour]
export const MAP_RECTS = [];

export function buildWorld(scene, models) {
  const B = new StaticBatcher();
  const place = (name, opts, rect) => {
    B.add(models[name], opts);
    if (rect) MAP_RECTS.push(rect);
  };

  // --- ground, roads, pavements (plain meshes) ---
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(BOUNDS * 2 + 80, BOUNDS * 2 + 80), new THREE.MeshLambertMaterial({ color: 0x6fa456 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const asphalt = new THREE.MeshLambertMaterial({ color: 0x3b3e44 });
  const pave = new THREE.MeshLambertMaterial({ color: 0xc9c2b4 });
  const white = new THREE.MeshBasicMaterial({ color: 0xf2f2ea });
  const yellow = new THREE.MeshBasicMaterial({ color: 0xf2c230 });
  const strip = (w, d, x, z, mat, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m;
  };
  const L = BOUNDS * 2 + 60;
  strip(L, 20, 0, 0, pave, 0.02); strip(18, L, 0, 0, pave, 0.02);       // pavements
  strip(L, 14, 0, 0, asphalt, 0.04); strip(12, L, 0, 0, asphalt, 0.04);  // carriageways
  for (let x = -L / 2; x < L / 2; x += 8) if (Math.abs(x) > 9) strip(4, 0.25, x, 0, white, 0.05);
  for (let z = -L / 2; z < L / 2; z += 8) if (Math.abs(z) > 9) strip(0.25, 4, 0, z, white, 0.05);
  for (const s of [-1, 1]) { strip(L, 0.18, 0, s * 6.6, yellow, 0.05); strip(0.18, L, s * 5.6, 0, yellow, 0.05); }
  // zebra crossing by the hawker centre
  for (let i = 0; i < 7; i++) strip(0.8, 6, 30 + i * 1.6, -3.5, white, 0.06), strip(0.8, 6, 30 + i * 1.6, 3.5, white, 0.06);
  // carpark at block 108
  strip(30, 14, -24, -20, asphalt, 0.03);
  for (let i = 0; i < 7; i++) strip(0.15, 5, -36 + i * 4, -24, white, 0.05);
  MAP_RECTS.push([-24, -20, 30, 14, '#55585e']);

  // --- buildings (Blender GLBs) ---
  place('hdb_block_teal', { x: -60, z: -38 }, [-60, -38, 42, 12, '#2F9C95']);
  place('hdb_block_blue', { x: -60, z: -85 }, [-60, -85, 42, 12, '#3D6FB6']);
  place('hdb_block_coral', { x: -60, z: 90, rotY: Math.PI }, [-60, 90, 42, 12, '#E07A5F']);
  place('hdb_block_teal', { x: 115, z: 100, rotY: -Math.PI / 2 }, [115, 100, 12, 42, '#2F9C95']);
  place('hawker_centre', { x: 50, z: -35 }, [50, -35, 32, 22, '#B5523B']);
  place('mrt_station', { x: MRT.stationX, z: MRT.z, rotY: Math.PI }, [55, 40, 60, 22, '#7B4FA0']);
  for (let x = -BOUNDS - 15; x < BOUNDS + 30; x += 30) {
    if (x > 10 && x < 100) continue; // station section
    place('mrt_viaduct', { x, z: MRT.z }, null);
  }
  place('mrt_viaduct', { x: 10, z: MRT.z }, null);
  place('mrt_viaduct', { x: 100, z: MRT.z }, null);
  MAP_RECTS.push([0, MRT.z, BOUNDS * 2, 3, '#9a9aa2']);
  place('bus_stop', { x: SPOTS.busStop.x, z: 11.5, rotY: Math.PI }, null);
  place('bus_stop', { x: 75, z: -11.5 }, null);

  // --- street furniture ---
  const nearBuilding = (x, z) => MAP_RECTS.some(([rx, rz, w, d]) => Math.abs(x - rx) < w / 2 + 3 && Math.abs(z - rz) < d / 2 + 3);
  for (let x = -BOUNDS + 6; x < BOUNDS; x += 24) {
    if (Math.abs(x) < 12) continue;
    place('lamp_post', { x, z: -8.6, rotY: -Math.PI / 2 }); place('lamp_post', { x: x + 12, z: 8.6, rotY: Math.PI / 2 });
  }
  for (let z = -BOUNDS + 6; z < BOUNDS; z += 24) {
    if (Math.abs(z) < 12) continue;
    place('lamp_post', { x: -7.6, z, rotY: 0 }); place('lamp_post', { x: 7.6, z: z + 12, rotY: Math.PI });
  }
  for (let x = -BOUNDS + 14; x < BOUNDS; x += 16) {
    if (Math.abs(x) < 14) continue;
    for (const z of [-12.5, 12.5]) if (!nearBuilding(x, z)) place('tree', { x, z, rotY: x * 0.37 });
  }
  for (let z = -BOUNDS + 14; z < BOUNDS; z += 16) {
    if (Math.abs(z) < 14 || Math.abs(z - MRT.z) < 5) continue;
    for (const x of [-11.5, 11.5]) if (!nearBuilding(x, z)) place('tree', { x, z, rotY: z * 0.41 });
  }
  // park between block 108 and the viaduct (SW)
  const parkTrees = [[-30, 25], [-45, 32], [-62, 24], [-80, 30], [-38, 60], [-25, 70], [-85, 62], [-20, 110], [-95, 110]];
  for (const [x, z] of parkTrees) place('tree', { x, z, rotY: x });
  // a few in the NE/SE
  for (const [x, z] of [[100, -30], [115, -60], [90, -80], [20, -60], [30, 90], [80, 100], [-110, -60], [-20, -60]]) place('tree', { x, z, rotY: z });

  const batches = B.build(scene);

  // world edge: low hedges so the island has a border
  const hedgeMat = new THREE.MeshLambertMaterial({ color: 0x3b6e2e });
  for (const [w, d, x, z] of [[BOUNDS * 2, 2, 0, -BOUNDS - 1], [BOUNDS * 2, 2, 0, BOUNDS + 1], [2, BOUNDS * 2, -BOUNDS - 1, 0], [2, BOUNDS * 2, BOUNDS + 1, 0]]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), hedgeMat); h.position.set(x, 0.7, z); scene.add(h);
    B.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: 0, maxY: 1.4 });
  }

  return { colliders: B.colliders, floors: B.floors, batches };
}
