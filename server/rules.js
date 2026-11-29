// Server-side checks. Pure functions so they can be unit tested.
export const MAX_PLAYERS = 50;
export const BOUNDS = 152;
export const MAX_SPEED = 30;           // m/s; the Zippi tops out at 22
export const CHAT_COOLDOWN_MS = 1500;
export const QUICK_CHAT = [
  'Hello! 👋', 'Chope this table!', 'Kopi anyone?', 'Shiok!', 'Wait ah...', 'Jom, follow me!', 'Can lah!', 'Bye bye, see you!',
];
export const EMOTES = ['wave', 'dance', 'lepak'];
const ADJ = ['Shiok', 'Steady', 'Blur', 'Kiasu', 'Chill', 'Atas', 'Siao', 'Garang'];
const NOUN = ['Kaki', 'Uncle', 'Auntie', 'Ah Boy', 'Ah Girl', 'Kopi', 'Prata', 'Kucing'];

export function guestName(rng = Math.random) {
  return `${ADJ[Math.floor(rng() * ADJ.length)]} ${NOUN[Math.floor(rng() * NOUN.length)]} ${Math.floor(rng() * 90 + 10)}`;
}

export function sanitizeName(name) {
  const s = String(name ?? '').replace(/[^\p{L}\p{N} _'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s.length >= 2 ? s : null;
}

export function sanitizeRoom(room) {
  const s = String(room ?? '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
  return s || 'kopi-town';
}

const num = (v, d = 0) => (Number.isFinite(v) ? v : d);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Accept a client's reported state, limiting how far it can move since the last accepted state.
 * Returns the state the server will broadcast.
 */
export function acceptMove(prev, msg, dtSec) {
  const next = {
    x: clamp(num(msg.x, prev.x), -BOUNDS, BOUNDS),
    y: clamp(num(msg.y, prev.y), 0, 12),
    z: clamp(num(msg.z, prev.z), -BOUNDS, BOUNDS),
    ry: num(msg.ry, prev.ry) % (Math.PI * 2),
    c: msg.c ? 1 : 0,
    h: num(msg.h, prev.h) % (Math.PI * 2),
  };
  const dx = next.x - prev.x, dz = next.z - prev.z;
  const d = Math.hypot(dx, dz), max = MAX_SPEED * Math.max(dtSec, 0.05) + 0.5;
  if (d > max) { next.x = prev.x + (dx / d) * max; next.z = prev.z + (dz / d) * max; }
  return next;
}
