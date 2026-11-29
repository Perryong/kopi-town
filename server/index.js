// Kopi Town realtime server: serves the built game and relays player state per room.
// Clients simulate themselves; the server limits speed, keeps rooms to 50 and rate-limits chat.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { MAX_PLAYERS, CHAT_COOLDOWN_MS, QUICK_CHAT, EMOTES, guestName, sanitizeName, sanitizeRoom, acceptMove } from './rules.js';

const PORT = Number(process.env.PORT || 2567);
const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.png': 'image/png', '.json': 'application/json' };
const SNAP_HZ = 12;
const SHIRTS = [0xe24a3b, 0x2f9c95, 0x3d6fb6, 0xf2c230, 0x7b4fa0, 0x3f8f5a, 0xe07a5f, 0x1d2230, 0xff8fab, 0x5bc0eb];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') { res.end('ok'); return; }
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '') || 'index.html';
  if (rel.includes('..')) { res.writeHead(400).end(); return; }
  try {
    const body = await readFile(join(DIST, rel));
    const cache = rel.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=300';
    res.writeHead(200, { 'content-type': TYPES[extname(rel)] || 'application/octet-stream', 'cache-control': cache }).end(body);
  } catch {
    try { res.writeHead(200, { 'content-type': 'text/html' }).end(await readFile(join(DIST, 'index.html'))); }
    catch { res.writeHead(404).end('Run "npm run build" first, or use "npm run dev" for development.'); }
  }
});

const rooms = new Map(); // name -> Map(id -> player)
let nextId = 1;
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });

function broadcast(room, msg, except) {
  const data = JSON.stringify(msg);
  for (const p of room.values()) if (p !== except && p.ws.readyState === 1) p.ws.send(data);
}
const pub = (p) => ({ id: p.id, name: p.name, shirt: p.shirt, ...p.s, e: p.emote });

wss.on('connection', (ws, req) => {
  const roomName = sanitizeRoom(new URL(req.url, 'http://x').searchParams.get('room'));
  if (!rooms.has(roomName)) rooms.set(roomName, new Map());
  const room = rooms.get(roomName);
  if (room.size >= MAX_PLAYERS) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); return; }

  const p = { id: nextId++, ws, name: guestName(), shirt: SHIRTS[Math.floor(Math.random() * SHIRTS.length)],
    s: { x: -60, y: 0, z: -27, ry: 0, c: 0, h: 0 }, last: Date.now(), lastChat: 0, emote: '', joined: false };

  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello' && !p.joined) {
      p.name = sanitizeName(m.name) || p.name;
      if (Number.isInteger(m.shirt) && SHIRTS.includes(m.shirt)) p.shirt = m.shirt;
      if (Number.isFinite(m.x) && Number.isFinite(m.z)) p.s = acceptMove(p.s, m, 999);
      p.joined = true; room.set(p.id, p);
      ws.send(JSON.stringify({ t: 'welcome', id: p.id, name: p.name, shirt: p.shirt, room: roomName, players: [...room.values()].filter((o) => o !== p).map(pub), chat: QUICK_CHAT }));
      broadcast(room, { t: 'join', p: pub(p) }, p);
    } else if (!p.joined) {
      return;
    } else if (m.t === 's') {
      const now = Date.now();
      p.s = acceptMove(p.s, m, (now - p.last) / 1000); p.last = now;
      if (m.e === '' || EMOTES.includes(m.e)) p.emote = m.e;
    } else if (m.t === 'chat') {
      const now = Date.now();
      if (now - p.lastChat < CHAT_COOLDOWN_MS || !Number.isInteger(m.i) || !QUICK_CHAT[m.i]) return;
      p.lastChat = now;
      broadcast(room, { t: 'chat', id: p.id, i: m.i });
    } else if (m.t === 'name') {
      const n = sanitizeName(m.name); if (!n) return;
      p.name = n; broadcast(room, { t: 'name', id: p.id, name: n });
    }
  });
  ws.on('close', () => {
    if (!room.delete(p.id)) return;
    broadcast(room, { t: 'leave', id: p.id });
    if (!room.size) rooms.delete(roomName);
  });
});

setInterval(() => {
  const ts = Date.now();
  for (const room of rooms.values()) {
    const p = [...room.values()].map((o) => [o.id, +o.s.x.toFixed(2), +o.s.y.toFixed(2), +o.s.z.toFixed(2), +o.s.ry.toFixed(2), o.s.c, +o.s.h.toFixed(2), o.emote]);
    broadcast(room, { t: 'snap', ts, p });
  }
}, 1000 / SNAP_HZ);

server.listen(PORT, () => console.log(`Kopi Town server on http://localhost:${PORT}  (websocket /ws)`));
