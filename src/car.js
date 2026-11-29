import * as THREE from 'three';
import { resolveCircle } from './collide.js';

// Arcade hatchback. Model faces +X; heading h turns +X into (cos h, 0, -sin h).
export class Car {
  constructor(scene, template, { x, z, heading }) {
    this.mesh = template.clone(true); scene.add(this.mesh);
    this.mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.material.flatShading = true; } });
    this.wheels = {};
    this.mesh.traverse((o) => { if (o.name.startsWith('wheel_')) { o.rotation.order = 'YXZ'; this.wheels[o.name] = o; } });
    this.pos = new THREE.Vector3(x, 0, z); this.heading = heading; this.speed = 0; this.steer = 0; this.spin = 0;
    this.occupied = false; this.sync();
  }

  forward() { return new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading)); }

  update(dt, input, world) {
    const throttle = this.occupied ? input.moveY : 0;
    const steerIn = this.occupied ? -input.moveX : 0;
    const handbrake = this.occupied && input.jump;
    const max = 22, rev = -7;
    if (throttle > 0) this.speed += (this.speed < 0 ? 22 : 11) * throttle * dt;
    else if (throttle < 0) this.speed += (this.speed > 0 ? 24 : 8) * throttle * dt;
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 4 * dt);
    if (handbrake) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 26 * dt);
    this.speed = Math.max(rev, Math.min(max, this.speed));

    this.steer += (steerIn * 0.55 - this.steer) * Math.min(1, 8 * dt);
    const turnRate = this.steer * (this.speed / 4.5) * (handbrake ? 1.6 : 1);
    this.heading += Math.max(-2.4, Math.min(2.4, turnRate)) * dt;

    const f = this.forward();
    let nx = this.pos.x + f.x * this.speed * dt, nz = this.pos.z + f.z * this.speed * dt;
    // two circles (front and back) approximate the car body
    let hit = false;
    for (const off of [1.05, -1.05]) {
      const cx = nx + f.x * off, cz = nz + f.z * off;
      const r = resolveCircle(cx, cz, 0.95, world.colliders, 0, 1.5);
      if (r.hit) { hit = true; nx += r.x - cx; nz += r.z - cz; }
    }
    if (hit) this.speed *= -0.25;
    this.pos.x = nx; this.pos.z = nz;
    this.spin += this.speed * dt / 0.36;
    this.sync();
  }

  sync() {
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.heading;
    for (const [n, w] of Object.entries(this.wheels)) {
      w.rotation.z = -this.spin;
      w.rotation.y = n.endsWith('FL') || n.endsWith('FR') ? this.steer : 0;
    }
  }
}

// MRT train shuttling along the viaduct, stopping at the station.
export class Train {
  constructor(scene, template, line) {
    this.mesh = template.clone(true); scene.add(this.mesh);
    this.line = line; this.x = -160; this.dir = 1; this.wait = 0;
    this.mesh.position.set(this.x, line.y, line.z + (this.dir > 0 ? -1 : 1) * 0.0);
  }
  update(dt) {
    const { stationX } = this.line;
    if (this.wait > 0) { this.wait -= dt; return; }
    const before = this.x - stationX;
    const dist = Math.abs(before);
    const v = dist < 40 ? Math.max(3, dist * 0.45) : 18;
    this.x += this.dir * v * dt;
    if (Math.sign(this.x - stationX) !== Math.sign(before) && before !== 0) { this.x = stationX; this.wait = 8; this.arrived = true; }
    else this.arrived = false;
    if (this.x > 175) { this.dir = -1; } else if (this.x < -175) { this.dir = 1; }
    if (this.x === stationX && this.wait <= 0) this.x += this.dir * 0.01;
    this.mesh.position.x = this.x;
  }
}
