import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acceptMove, sanitizeName, sanitizeRoom, guestName, MAX_SPEED } from '../server/rules.js';

const start = { x: 0, y: 0, z: 0, ry: 0, c: 0, h: 0 };

test('normal walking is accepted as is', () => {
  const s = acceptMove(start, { x: 0.5, y: 0, z: 0.2, ry: 1 }, 0.1);
  assert.equal(s.x, 0.5); assert.equal(s.z, 0.2); assert.equal(s.ry, 1);
});

test('teleports are cut down to max speed', () => {
  const s = acceptMove(start, { x: 100, z: 0 }, 0.1);
  assert.ok(s.x <= MAX_SPEED * 0.1 + 0.5 + 1e-9);
});

test('positions stay inside the map and junk is ignored', () => {
  const s = acceptMove({ ...start, x: 150 }, { x: 999, z: 'nope', y: -5 }, 10);
  assert.ok(s.x <= 152); assert.equal(s.z, 0); assert.equal(s.y, 0);
});

test('names are cleaned', () => {
  assert.equal(sanitizeName('  Ah Beng <script> '), 'Ah Beng script');
  assert.equal(sanitizeName('x'), null);
  assert.equal(sanitizeName('a'.repeat(40)).length, 16);
  assert.match(guestName(), /^\S+ .+ \d\d$/);
});

test('rooms are slugs', () => {
  assert.equal(sanitizeRoom('My Block 108!'), 'myblock108');
  assert.equal(sanitizeRoom(''), 'kopi-town');
});
