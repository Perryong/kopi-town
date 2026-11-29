import * as THREE from 'three';
import { loadModels } from './assets.js';
import { buildWorld, SPOTS, MRT, BOUNDS, MAP_RECTS } from './world.js';
import { Player } from './avatar.js';
import { Car, Train } from './car.js';
import { Input } from './input.js';
import { sgtHours, sunState, formatClock } from './sky.js';
import { KopiGame } from './kopiGame.js';
import { Net } from './net.js';
import { Remotes, Bubble } from './remote.js';
import { setShirt } from './avatar.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: params.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x9a9070, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 400 });
sun.shadow.bias = -0.0005; scene.add(sun, sun.target);
scene.fog = new THREE.Fog(0x9fd4ff, 120, 420);

const state = {
  money: Number(localStorage.getItem('kt_money') || 10),
  hourOffset: Number(params.get('hour') ? Number(params.get('hour')) - sgtHours() : 0),
  quest: Number(localStorage.getItem('kt_quest') || 0),
  inCar: false, toastT: 0,
};

const QUESTS = [
  { text: 'Find your Zippi in the Blk 108 carpark', target: () => car.pos },
  { text: 'Drive the Zippi to Bukit Kopi Food Centre', target: () => SPOTS.kopiStall },
  { text: 'Help out at the KOPI stall (press E at the counter)', target: () => SPOTS.kopiStall },
  { text: 'Free roam! Catch the MRT going by, or chill at the void deck', target: () => null },
];

const tips = ['Tip: Kopi-O means coffee with sugar, no milk.', 'Tip: Siew dai = less sweet. Kosong = no sugar.', 'Tip: Peng = iced. Gao = thick. Po = thin.', 'Tip: Kopi-C uses evaporated milk.'];
document.getElementById('tip').textContent = tips[Math.floor(Math.random() * tips.length)];

const models = await loadModels((p) => { document.getElementById('loadbar').style.width = p * 100 + '%'; });
const world = buildWorld(scene, models);
const player = new Player(scene, SPOTS.spawn);
const car = new Car(scene, models.zippi, SPOTS.zippi);
const train = new Train(scene, models.mrt_train, MRT);
const input = new Input(canvas);
const kopi = new KopiGame({
  onEnd: (earned) => {
    addMoney(earned);
    if (state.quest === 2) setQuest(3);
  },
});

// ---------- multiplayer ----------
const ROOM = params.get('room') || 'kopi-town';
const remotes = new Remotes(scene, models.zippi);
const myBubble = new Bubble(player.mesh, 3.0);
const social = { online: document.getElementById('online'), chat: document.getElementById('chatpanel'), name: document.getElementById('bName'), namePanel: document.getElementById('namepanel'), nameInput: document.getElementById('nameInput') };
let phrases = [];
const net = new Net({
  room: ROOM, name: localStorage.getItem('kt_name') || '', shirt: Number(localStorage.getItem('kt_shirt')) || undefined,
  getState: () => state.inCar
    ? { x: car.pos.x, y: 0, z: car.pos.z, ry: player.mesh.rotation.y, c: 1, h: car.heading, e: '' }
    : { x: player.pos.x, y: player.pos.y, z: player.pos.z, ry: player.mesh.rotation.y, c: 0, h: car.heading, e: player.emote },
  handlers: {
    welcome: (m) => {
      remotes.clear(); m.players.forEach((p) => remotes.add(p));
      setShirt(player.mesh, m.shirt); localStorage.setItem('kt_shirt', m.shirt);
      localStorage.setItem('kt_name', m.name); social.name.textContent = m.name; phrases = m.chat; buildChat();
      toast(`Joined ${m.room} as ${m.name}`);
    },
    join: (m) => { remotes.add(m.p); toast(`${m.p.name} joined`); },
    leave: (m) => { const r = remotes.map.get(m.id); if (r) toast(`${r.name} left`); remotes.remove(m.id); },
    snap: (m) => remotes.snapshot(m.p, net.id),
    chat: (m) => { const text = phrases[m.i]; if (!text) return; if (m.id === net.id) myBubble.show(text); else remotes.map.get(m.id)?.bubble.show(text); },
    name: (m) => remotes.map.get(m.id)?.setName(m.name),
    full: () => toast('This room is full (50 players). Try another room.'),
    offline: () => { remotes.clear(); toast('Disconnected. Reconnecting…'); },
  },
});
function buildChat() {
  social.chat.replaceChildren(...phrases.map((t, i) => {
    const b = document.createElement('button'); b.innerHTML = `<b>${i + 1}</b>`; b.append(t);
    b.onclick = () => { net.say(i); social.chat.hidden = true; }; return b;
  }));
}
const setEmote = (e) => { if (!state.inCar) player.emote = player.emote === e ? '' : e; };
document.getElementById('bChat').onclick = () => { social.chat.hidden = !social.chat.hidden; social.namePanel.hidden = true; };
for (const b of document.querySelectorAll('[data-emote]')) b.onclick = () => setEmote(b.dataset.emote);
document.getElementById('bInvite').onclick = async () => {
  const link = `${location.origin}${location.pathname}?room=${encodeURIComponent(ROOM)}`;
  const text = 'Come lepak with me in Kopi Town!';
  try { if (navigator.share) await navigator.share({ title: 'Kopi Town', text, url: link }); else { await navigator.clipboard.writeText(`${text} ${link}`); toast('Invite link copied!'); } }
  catch { toast(link); }
};
social.name.onclick = () => { social.namePanel.hidden = !social.namePanel.hidden; social.chat.hidden = true; social.nameInput.value = net.name || social.name.textContent; social.nameInput.focus(); };
social.namePanel.onsubmit = (e) => {
  e.preventDefault(); const n = social.nameInput.value.trim().slice(0, 16);
  if (n.length >= 2) { net.rename(n); localStorage.setItem('kt_name', n); social.name.textContent = n; }
  social.namePanel.hidden = true; social.nameInput.blur();
};

// quest marker
const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), new THREE.MeshBasicMaterial({ color: 0xffc35c }));
scene.add(marker);

// night glow
const winMat = world.batches.window?.material, lampMat = world.batches.lamp?.material;
const carLamp = []; car.mesh.traverse((o) => { if (o.isMesh && o.material.name === 'lamp') carLamp.push(o.material); });

const cam = { yaw: 0, pitch: 0.32, dist: 7.5 };
const ui = {
  clock: document.getElementById('clock'), money: document.getElementById('money'),
  stamina: document.querySelector('#stamina i'), quest: document.getElementById('questText'),
  prompt: document.getElementById('prompt'), toast: document.getElementById('toast'),
  map: document.getElementById('minimap').getContext('2d'),
};

function addMoney(v) { state.money = Math.round((state.money + v) * 100) / 100; localStorage.setItem('kt_money', state.money); }
function setQuest(i) { state.quest = i; localStorage.setItem('kt_quest', i); ui.quest.textContent = QUESTS[i].text; toast(i < 3 ? 'New quest!' : 'Quest complete! +$5'); if (i === 3) addMoney(5); }
function toast(t) { ui.toast.textContent = t; ui.toast.hidden = false; state.toastT = 2.6; }

ui.quest.textContent = QUESTS[state.quest].text;
document.getElementById('hud').hidden = false;
const loading = document.getElementById('loading');
loading.style.opacity = 0; setTimeout(() => loading.remove(), 500);

// ---------- sky ----------
const DAY = new THREE.Color(0x8fd0ff), DUSK = new THREE.Color(0xf6936b), NIGHT = new THREE.Color(0x0c1633);
const skyCol = new THREE.Color();
function updateSky(h, focus) {
  const s = sunState(h);
  skyCol.copy(DAY).lerp(DUSK, s.dusk * 0.85).lerp(NIGHT, s.night);
  scene.background = skyCol; scene.fog.color.copy(skyCol);
  const ang = s.t * Math.PI;
  const dir = new THREE.Vector3(Math.cos(ang) * 0.8, Math.max(0.15, Math.sin(ang)), 0.45).normalize();
  if (s.night > 0.5) dir.set(-0.3, 0.8, 0.5).normalize(); // moonlight
  sun.position.copy(focus).addScaledVector(dir, 150); sun.target.position.copy(focus);
  sun.intensity = THREE.MathUtils.lerp(2.4, 0.6, s.night) * (1 - s.dusk * 0.3);
  sun.color.set(s.night > 0.5 ? 0x9fb4ff : 0xffffff).lerp(new THREE.Color(0xffb27a), s.dusk * (1 - s.night));
  hemi.intensity = THREE.MathUtils.lerp(1.25, 0.9, s.night);
  hemi.color.set(0xcfe8ff).lerp(new THREE.Color(0x6a7ac0), s.night);
  hemi.groundColor.set(0x9a9070).lerp(new THREE.Color(0x3a3550), s.night);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(1.05, 1.3, s.night);
  const glow = s.night;
  if (winMat) { winMat.emissive.set(0xffd27a); winMat.emissiveIntensity = glow * 0.9; }
  if (lampMat) { lampMat.emissive.set(0xfff0c0); lampMat.emissiveIntensity = glow * 3; }
  for (const m of carLamp) { m.emissive.set(0xfff0c0); m.emissiveIntensity = glow * 3; }
  return s;
}

// ---------- minimap ----------
function drawMap(focus, heading) {
  const g = ui.map, S = 170, scale = 0.55; // px per metre
  g.save(); g.clearRect(0, 0, S, S);
  g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.clip();
  g.fillStyle = '#6fa456'; g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2); g.scale(scale, scale); g.translate(-focus.x, -focus.z);
  g.fillStyle = '#c9c2b4'; g.fillRect(-400, -10, 800, 20); g.fillRect(-9, -400, 18, 800);
  g.fillStyle = '#3b3e44'; g.fillRect(-400, -7, 800, 14); g.fillRect(-6, -400, 12, 800);
  for (const [x, z, w, d, c] of MAP_RECTS) { g.fillStyle = c; g.fillRect(x - w / 2, z - d / 2, w, d); }
  g.fillStyle = '#F2C230'; g.fillRect(car.pos.x - 2, car.pos.z - 1.2, 4, 2.4);
  g.fillStyle = '#E9EDF1'; g.fillRect(train.x - 22, MRT.z - 2, 44, 4);
  g.fillStyle = '#fff'; for (const r of remotes.map.values()) { g.beginPath(); g.arc(r.root.position.x, r.root.position.z, 3.2, 0, 7); g.fill(); }
  const tgt = QUESTS[state.quest].target();
  if (tgt) { g.fillStyle = '#ffc35c'; g.beginPath(); g.arc(tgt.x, tgt.z, 5, 0, 7); g.fill(); g.strokeStyle = '#1d2230'; g.lineWidth = 2; g.stroke(); }
  g.translate(focus.x, focus.z); g.rotate(-heading);
  g.fillStyle = '#E8553A'; g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke();
  g.restore();
}

// ---------- interactions ----------
function nearby() {
  const p = state.inCar ? car.pos : player.pos;
  if (!state.inCar && p.distanceTo(car.pos) < 3.6) return { key: 'F', text: 'Drive the Zippi', act: enterCar };
  if (state.inCar && car.speed < 2) return { key: 'F', text: 'Get out', act: exitCar };
  if (state.inCar) return null;
  if (p.distanceTo(SPOTS.kopiStall) < 3) return { key: 'E', text: 'Make kopi at the KOPI stall', act: () => kopi.open() };
  if (p.distanceTo(SPOTS.mrtDoor) < 5) return { key: 'E', text: 'Tap in at Kopi Town MRT', act: () => toast('Platforms open in the next update. Train is coming lah!') };
  if (p.distanceTo(SPOTS.busStop) < 4) return { key: 'E', text: 'Check bus timing', act: () => toast(`Bus 108 arriving in ${1 + Math.floor(Math.random() * 9)} min`) };
  if (p.distanceTo(SPOTS.voidDeck) < 6) return { key: 'E', text: 'Lepak at the void deck', act: () => toast('You sit for a while. Very shiok.') };
  return null;
}
function enterCar() { state.inCar = true; car.occupied = true; player.mesh.visible = false; if (state.quest === 0) setQuest(1); }
function exitCar() {
  state.inCar = false; car.occupied = false; player.mesh.visible = true;
  const side = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
  player.pos.copy(car.pos).addScaledVector(side, 2.2); player.vel.set(0, 0, 0);
}

// ---------- loop ----------
let last = performance.now();
const focus = new THREE.Vector3();
let frames = 0;
function frame() {
  const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
  input.poll();
  if (input.wasPressed('BracketRight')) state.hourOffset += 1;
  if (input.wasPressed('BracketLeft')) state.hourOffset -= 1;

  if (!kopi.active && document.activeElement !== social.nameInput) {
    if (input.wasPressed('KeyT')) social.chat.hidden = !social.chat.hidden;
    for (let i = 1; i <= 8; i++) if (input.wasPressed('Digit' + i)) {
      if (!social.chat.hidden && phrases[i - 1]) { net.say(i - 1); social.chat.hidden = true; }
      else if (social.chat.hidden && i <= 3) setEmote(['wave', 'dance', 'lepak'][i - 1]);
    }
  }
  const busy = kopi.active;
  if (!busy) {
    const act = nearby();
    ui.prompt.hidden = !act;
    if (act) ui.prompt.innerHTML = `<kbd>${act.key}</kbd>${act.text}`;
    if (act && input.wasPressed('Key' + act.key)) act.act();
  } else ui.prompt.hidden = true;

  cam.yaw -= input.lookDX * 0.005; cam.pitch = THREE.MathUtils.clamp(cam.pitch + input.lookDY * 0.004, -0.1, 1.2);
  cam.dist = THREE.MathUtils.clamp(cam.dist + input.zoom * 0.8, 3.5, params.has('shot') ? 160 : 18);

  const frozen = busy ? { moveX: 0, moveY: 0, run: false, jump: false, jumpPressed: false } : input;
  if (state.inCar) {
    car.update(dt, frozen, world);
    player.pos.copy(car.pos);
    // swing camera behind the car while driving
    const behind = car.heading - Math.PI / 2;
    if (Math.abs(car.speed) > 1 && input.lookDX === 0) {
      let d = behind - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * Math.min(1, 2.5 * dt);
    }
    focus.copy(car.pos).add(new THREE.Vector3(0, 1.4, 0));
  } else {
    player.update(dt, frozen, cam, world);
    car.update(dt, frozen, world);
    focus.copy(player.pos).add(new THREE.Vector3(0, 1.5, 0));
  }
  for (const o of [player.pos, car.pos]) { o.x = THREE.MathUtils.clamp(o.x, -BOUNDS, BOUNDS); o.z = THREE.MathUtils.clamp(o.z, -BOUNDS, BOUNDS); }

  if (state.quest === 1 && state.inCar === false) {
    const z = SPOTS.hawkerZone, p = player.pos;
    if (p.x > z.minX && p.x < z.maxX && p.z > z.minZ && p.z < z.maxZ) setQuest(2);
  }
  if (state.quest === 1 && state.inCar) {
    const z = SPOTS.hawkerZone, p = car.pos;
    if (p.x > z.minX - 8 && p.x < z.maxX + 8 && p.z > z.minZ - 8 && p.z < z.maxZ + 22) setQuest(2);
  }

  train.update(dt);
  remotes.update(dt); myBubble.update(dt);

  const d = cam.dist * (state.inCar ? 1.25 : 1);
  camera.position.set(focus.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, focus.y + Math.sin(cam.pitch) * d, focus.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d);
  camera.position.y = Math.max(0.4, camera.position.y);
  camera.lookAt(focus);

  const h = sgtHours(new Date(), state.hourOffset);
  updateSky(h, focus);
  const tgt = QUESTS[state.quest].target();
  marker.visible = !!tgt && !(state.quest === 0 && state.inCar);
  if (tgt) { marker.position.set(tgt.x, 4.6 + Math.sin(performance.now() / 300) * 0.25, tgt.z); marker.rotation.y += dt * 2; }

  if (frames % 3 === 0) {
    ui.clock.textContent = formatClock(h) + (state.hourOffset ? ' *' : '');
    ui.money.textContent = '$' + state.money.toFixed(2);
    ui.stamina.style.width = player.stamina * 100 + '%';
    social.online.textContent = net.online ? `👥 ${remotes.count + 1} online` : 'Solo (offline)';
    social.online.classList.toggle('off', !net.online);
    drawMap(state.inCar ? car.pos : player.pos, cam.yaw);
  }
  if (state.toastT > 0 && (state.toastT -= dt) <= 0) ui.toast.hidden = true;

  renderer.render(scene, camera);
  input.endFrame(); frames++;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// hooks for automated tests and screenshots
window.__kt = { net, remotes, state, player, car, cam, train, kopi, setQuest, enterCar, exitCar, renderer, world, frames: () => frames };
