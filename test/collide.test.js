import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveCircle, groundAt } from '../src/collide.js';

const wall = { minX: 0, maxX: 1, minZ: -5, maxZ: 5, minY: 0, maxY: 3 };

test('circle is pushed out of a wall', () => {
  const r = resolveCircle(-0.2, 0, 0.5, [wall]);
  assert.ok(r.hit); assert.ok(Math.abs(r.x - -0.5) < 1e-6);
});

test('low kerbs and high slabs are ignored', () => {
  const kerb = { ...wall, maxY: 0.2 }, slab = { ...wall, minY: 3.6, maxY: 40 };
  assert.equal(resolveCircle(0.5, 0, 0.5, [kerb, slab]).hit, false);
});

test('centre inside box exits by nearest side', () => {
  const r = resolveCircle(0.9, 0, 0.3, [wall]);
  assert.ok(r.x >= 1.3 - 1e-6);
});

test('ground picks reachable floor tops only', () => {
  const floor = { minX: -1, maxX: 1, minZ: -1, maxZ: 1, minY: 0, maxY: 0.3 };
  const roof = { ...floor, maxY: 9 };
  assert.equal(groundAt(0, 0, [floor, roof], 0), 0.3);
  assert.equal(groundAt(5, 5, [floor], 0), 0);
});
