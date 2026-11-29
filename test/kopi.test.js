import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderName, parseOrder, randomOrder, sameDrink, payFor } from '../src/kopi.js';

test('classic orders parse', () => {
  assert.deepEqual(parseOrder('Kopi'), { base: 'kopi', milk: 'condensed', strength: 'normal', sugar: 'normal', iced: false });
  assert.deepEqual(parseOrder('Kopi-O Kosong'), { base: 'kopi', milk: 'none', strength: 'normal', sugar: 'kosong', iced: false });
  assert.deepEqual(parseOrder('Teh-C Siew Dai Peng'), { base: 'teh', milk: 'evaporated', strength: 'normal', sugar: 'siew dai', iced: true });
  assert.deepEqual(parseOrder('kopi gao ka dai'), { base: 'kopi', milk: 'condensed', strength: 'gao', sugar: 'ka dai', iced: false });
});

test('names are canonical', () => {
  assert.equal(orderName(parseOrder('teh-c peng siew dai po')), 'Teh-C Po Siew Dai Peng');
  assert.equal(orderName({ base: 'kopi', milk: 'none', strength: 'normal', sugar: 'normal', iced: true }), 'Kopi-O Peng');
});

test('round trip for many random orders', () => {
  let seed = 7; const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 500; i++) {
    const o = randomOrder(rng, 3);
    assert.ok(sameDrink(parseOrder(orderName(o)), o), orderName(o));
  }
});

test('junk is rejected', () => {
  assert.throws(() => parseOrder('Milo dinosaur'));
  assert.throws(() => parseOrder('Kopi extra foam'));
});

test('pay rewards speed only when correct', () => {
  assert.equal(payFor(false, 10, 10), 0);
  assert.equal(payFor(true, 10, 10), 2);
  assert.equal(payFor(true, 0, 10), 1.2);
});
