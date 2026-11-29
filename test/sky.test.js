import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sgtHours, sunState, formatClock, isOpen } from '../src/sky.js';

test('SGT is UTC+8', () => {
  assert.equal(sgtHours(new Date('2026-11-29T13:30:00Z')), 21.5);
  assert.equal(sgtHours(new Date('2026-11-29T20:00:00Z')), 4);
});

test('noon is day, 10pm is night', () => {
  assert.ok(sunState(13).elevation > 0.9);
  assert.equal(sunState(22).night, 1);
  assert.equal(sunState(13).night, 0);
});

test('clock formatting', () => {
  assert.equal(formatClock(21.5), '9:30 PM');
  assert.equal(formatClock(0.25), '12:15 AM');
});

test('opening hours wrap past midnight', () => {
  assert.ok(isOpen(2, 18, 3));
  assert.ok(!isOpen(12, 18, 3));
});
