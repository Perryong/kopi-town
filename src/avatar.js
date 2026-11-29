import * as THREE from 'three';
import { resolveCircle, groundAt } from './collide.js';

// Chunky blocky avatar built in code so the limbs can swing.
export function makeAvatar({ shirt = 0xe24a3b, shorts = 0x2d3e5c, skin = 0xd9a77c, hair = 0x1b1b1b } = {}) {
  const g = new THREE.Group();
  const m = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const part = (w, h, d, mat, x, y, z, parent = g) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh;
  };
  const pivot = (x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); g.add(p); return p; };
  const legL = pivot(-0.18, 0.75, 0), legR = pivot(0.18, 0.75, 0);
  part(0.26, 0.7, 0.3, m(shorts), 0, -0.35, 0, legL); part(0.26, 0.7, 0.3, m(shorts), 0, -0.35, 0, legR);
  part(0.28, 0.1, 0.38, m(0xf5f5f5), 0, -0.72, 0.04, legL); part(0.28, 0.1, 0.38, m(0xf5f5f5), 0, -0.72, 0.04, legR); // slippers
  const body = part(0.7, 0.75, 0.42, m(shirt), 0, 1.12, 0);
  const armL = pivot(-0.45, 1.42, 0), armR = pivot(0.45, 1.42, 0);
  part(0.2, 0.68, 0.24, m(skin), 0, -0.32, 0, armL); part(0.2, 0.68, 0.24, m(skin), 0, -0.32, 0, armR);
  const head = part(0.56, 0.52, 0.5, m(skin), 0, 1.78, 0);
  part(0.6, 0.18, 0.54, m(hair), 0, 0.27, -0.02, head);
  part(0.08, 0.08, 0.02, m(0x111111), -0.12, 0.04, 0.26, head); part(0.08, 0.08, 0.02, m(0x111111), 0.12, 0.04, 0.26, head);
  g.userData = { legL, legR, armL, armR, body, head };
  return g;
}

export function setShirt(avatar, color) { avatar.userData.body.material.color.set(color); }

/** Animate limbs for walking, jumping or an emote (wave, dance, lepak). */
export function poseAvatar(g, { speed = 0, phase = 0, onGround = true, emote = '', time = 0 }) {
  const u = g.userData;
  const sw = Math.min(1, speed / 4) * 0.7 * Math.sin(phase);
  u.legL.rotation.set(sw, 0, 0); u.legR.rotation.set(-sw, 0, 0);
  u.armL.rotation.set(-sw, 0, 0); u.armR.rotation.set(sw, 0, 0);
  u.body.position.y = 1.12; u.head.position.y = 1.78; u.body.rotation.z = 0;
  for (const k of ['legL', 'legR', 'armL', 'armR']) u[k].position.y = k.startsWith('leg') ? 0.75 : 1.42;
  if (!onGround) { u.armL.rotation.x = u.armR.rotation.x = -2.6; return; }
  if (speed > 0.5 || !emote) return;
  if (emote === 'wave') { u.armR.rotation.z = 2.6 + Math.sin(time * 10) * 0.35; }
  if (emote === 'dance') {
    const b = Math.sin(time * 8);
    u.body.rotation.z = b * 0.12; u.armL.rotation.z = -1.2 - b * 0.6; u.armR.rotation.z = 1.2 - b * 0.6;
    u.legL.rotation.x = Math.max(0, b) * 0.5; u.legR.rotation.x = Math.max(0, -b) * 0.5;
  }
  if (emote === 'lepak') { // squat, Asian style
    const d = 0.5;
    u.body.position.y -= d; u.head.position.y -= d; u.armL.position.y -= d; u.armR.position.y -= d;
    u.legL.position.y -= d; u.legR.position.y -= d; u.legL.rotation.x = u.legR.rotation.x = -1.4;
    u.armL.rotation.x = u.armR.rotation.x = -1.0;
  }
}

export class Player {
  constructor(scene, spawn) {
    this.mesh = makeAvatar(); scene.add(this.mesh);
    this.pos = spawn.clone(); this.vel = new THREE.Vector3(); this.facing = 0;
    this.stamina = 1; this.onGround = true; this.walkPhase = 0; this.radius = 0.4; this.emote = '';
  }

  update(dt, input, cam, world) {
    const fwd = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
    const right = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    const wish = new THREE.Vector3().addScaledVector(fwd, input.moveY).addScaledVector(right, input.moveX);
    const moving = wish.lengthSq() > 0.01;
    if (wish.lengthSq() > 1) wish.normalize();
    const running = input.run && moving && this.stamina > 0.05;
    this.stamina = Math.max(0, Math.min(1, this.stamina + (running ? -0.22 : 0.15) * dt));
    const speed = running ? 8.5 : 4.2;
    const k = this.onGround ? 12 : 3;
    this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, k * dt);
    this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, k * dt);
    if (input.jumpPressed && this.onGround) { this.vel.y = 6.2; this.onGround = false; }
    this.vel.y -= 18 * dt;

    let nx = this.pos.x + this.vel.x * dt, nz = this.pos.z + this.vel.z * dt;
    const r = resolveCircle(nx, nz, this.radius, world.colliders, this.pos.y, this.pos.y + 1.8);
    this.pos.x = r.x; this.pos.z = r.z;
    this.pos.y += this.vel.y * dt;
    const g = groundAt(this.pos.x, this.pos.z, world.floors, this.pos.y);
    if (this.pos.y <= g) { this.pos.y = g; this.vel.y = 0; this.onGround = true; }

    if (moving) this.facing = Math.atan2(wish.x, wish.z);
    let d = this.facing - this.mesh.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.mesh.rotation.y += d * Math.min(1, 12 * dt);
    this.mesh.position.copy(this.pos);

    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.walkPhase += hs * dt * 2.2;
    if (moving || !this.onGround) this.emote = '';
    poseAvatar(this.mesh, { speed: hs, phase: this.walkPhase, onGround: this.onGround, emote: this.emote, time: performance.now() / 1000 });
  }
}
