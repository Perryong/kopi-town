import * as THREE from 'three';
import { makeAvatar, poseAvatar } from './avatar.js';

const DELAY = 150; // ms behind live, so we can interpolate between snapshots

export function makeLabel(text, { bg = 'rgba(29,34,48,.82)', fg = '#fff', size = 26 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  g.font = `700 ${size}px system-ui, sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + 24, h = size + 16;
  c.width = w; c.height = h;
  g.font = `700 ${size}px system-ui, sans-serif`;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, h / 2); g.fill();
  g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(text, 12, h / 2 + 1);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(w / h * 0.42, 0.42, 1); s.renderOrder = 10;
  return s;
}

export class Bubble {
  constructor(parent, y) { this.parent = parent; this.y = y; this.sprite = null; this.t = 0; }
  show(text) {
    this.clear();
    this.sprite = makeLabel(text, { bg: '#fff8ec', fg: '#1d2230', size: 30 });
    this.sprite.scale.multiplyScalar(1.3); this.sprite.position.y = this.y; this.parent.add(this.sprite); this.t = 4;
  }
  update(dt) { if (this.sprite && (this.t -= dt) <= 0) this.clear(); }
  clear() { if (this.sprite) { this.parent.remove(this.sprite); this.sprite.material.map.dispose(); this.sprite = null; } }
}

class Remote {
  constructor(scene, carTemplate, p) {
    this.scene = scene; this.carTemplate = carTemplate; this.id = p.id; this.buf = [];
    this.root = new THREE.Group(); scene.add(this.root);
    this.avatar = makeAvatar({ shirt: p.shirt }); this.root.add(this.avatar);
    this.tagHolder = new THREE.Group(); this.root.add(this.tagHolder);
    this.setName(p.name);
    this.bubble = new Bubble(this.tagHolder, 3.0);
    this.walk = 0; this.car = null;
    this.push(p, performance.now());
  }
  setName(name) {
    this.name = name;
    if (this.tag) this.tagHolder.remove(this.tag);
    this.tag = makeLabel(name); this.tag.position.y = 2.45; this.tagHolder.add(this.tag);
  }
  push(s, t) { this.buf.push({ t, x: s.x, y: s.y, z: s.z, ry: s.ry, c: s.c, h: s.h, e: s.e }); if (this.buf.length > 30) this.buf.shift(); }
  update(now, dt) {
    const rt = now - DELAY, b = this.buf;
    let a = b[0], c = b[0];
    for (let i = 0; i < b.length - 1; i++) if (b[i].t <= rt && b[i + 1].t >= rt) { a = b[i]; c = b[i + 1]; break; }
    if (rt > b[b.length - 1].t) a = c = b[b.length - 1];
    const k = c.t > a.t ? (rt - a.t) / (c.t - a.t) : 0;
    const lerpA = (p, q) => { let d = q - p; d = Math.atan2(Math.sin(d), Math.cos(d)); return p + d * k; };
    const prev = this.root.position.clone();
    this.root.position.set(a.x + (c.x - a.x) * k, a.y + (c.y - a.y) * k, a.z + (c.z - a.z) * k);
    const inCar = !!c.c;
    this.avatar.visible = !inCar;
    if (inCar) {
      if (!this.car) { this.car = this.carTemplate.clone(true); this.root.add(this.car); }
      this.car.visible = true; this.car.rotation.y = lerpA(a.h, c.h);
      this.tagHolder.position.y = 0;
    } else {
      if (this.car) this.car.visible = false;
      this.avatar.rotation.y = lerpA(a.ry, c.ry);
      const speed = prev.distanceTo(this.root.position) / Math.max(dt, 1e-3);
      this.walk += speed * dt * 2.2;
      poseAvatar(this.avatar, { speed: Math.min(speed, 9), phase: this.walk, onGround: this.root.position.y < 0.6, emote: c.e, time: now / 1000 });
    }
    this.bubble.update(dt);
  }
  dispose() { this.bubble.clear(); this.scene.remove(this.root); }
}

export class Remotes {
  constructor(scene, carTemplate) { this.scene = scene; this.carTemplate = carTemplate; this.map = new Map(); }
  add(p) { if (!this.map.has(p.id)) this.map.set(p.id, new Remote(this.scene, this.carTemplate, p)); }
  remove(id) { this.map.get(id)?.dispose(); this.map.delete(id); }
  clear() { for (const id of [...this.map.keys()]) this.remove(id); }
  snapshot(list, selfId) {
    const now = performance.now();
    for (const [id, x, y, z, ry, c, h, e] of list) {
      if (id === selfId) continue;
      this.map.get(id)?.push({ x, y, z, ry, c, h, e }, now);
    }
  }
  update(dt) { const now = performance.now(); for (const r of this.map.values()) r.update(now, dt); }
  get count() { return this.map.size; }
}
