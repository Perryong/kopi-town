// Kopi-code ordering: the grammar of a Singapore kopitiam drink order.
// Pure logic, no DOM, so it can be unit tested.

export const OPTIONS = {
  base: ['kopi', 'teh'],
  milk: ['condensed', 'none', 'evaporated'],      // default, -O, -C
  strength: ['normal', 'gao', 'po'],              // thick, thin
  sugar: ['normal', 'siew dai', 'ka dai', 'kosong'], // less, more, none
  iced: [false, true],                             // peng
};

export const LABELS = {
  base: { kopi: 'Kopi (coffee)', teh: 'Teh (tea)' },
  milk: { condensed: 'Condensed milk', none: 'No milk (-O)', evaporated: 'Evaporated milk (-C)' },
  strength: { normal: 'Normal', gao: 'Gao (thick)', po: 'Po (thin)' },
  sugar: { normal: 'Normal sugar', 'siew dai': 'Siew dai (less)', 'ka dai': 'Ka dai (more)', kosong: 'Kosong (none)' },
  iced: { false: 'Hot', true: 'Peng (iced)' },
};

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Canonical spoken order, e.g. "Kopi-C Gao Siew Dai Peng". */
export function orderName(o) {
  let s = cap(o.base);
  if (o.milk === 'none') s += '-O';
  if (o.milk === 'evaporated') s += '-C';
  const parts = [s];
  if (o.strength !== 'normal') parts.push(cap(o.strength));
  if (o.sugar !== 'normal') parts.push(o.sugar.split(' ').map(cap).join(' '));
  if (o.iced) parts.push('Peng');
  return parts.join(' ');
}

/** Parse a spoken order back into a drink. Throws on unknown words. */
export function parseOrder(text) {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const m = t.match(/^(kopi|teh)(-o|-c)?(?: (.*))?$/);
  if (!m) throw new Error(`Not a kopi order: ${text}`);
  const o = { base: m[1], milk: m[2] === '-o' ? 'none' : m[2] === '-c' ? 'evaporated' : 'condensed', strength: 'normal', sugar: 'normal', iced: false };
  let rest = m[3] || '';
  const take = (word) => { const re = new RegExp(`(^| )${word}( |$)`); if (re.test(rest)) { rest = rest.replace(re, ' ').trim(); return true; } return false; };
  if (take('siew dai')) o.sugar = 'siew dai';
  else if (take('ka dai')) o.sugar = 'ka dai';
  else if (take('kosong')) o.sugar = 'kosong';
  if (take('gao')) o.strength = 'gao';
  else if (take('po')) o.strength = 'po';
  if (take('peng')) o.iced = true;
  if (rest) throw new Error(`Unknown words in order: ${rest}`);
  return o;
}

/** Random order. Harder levels add more modifiers. rng() returns [0,1). */
export function randomOrder(rng = Math.random, level = 1) {
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const o = { base: pick(OPTIONS.base), milk: pick(OPTIONS.milk), strength: 'normal', sugar: 'normal', iced: false };
  if (level >= 1 && rng() < 0.6) o.sugar = pick(OPTIONS.sugar);
  if (level >= 2 && rng() < 0.5) o.iced = true;
  if (level >= 3 && rng() < 0.5) o.strength = pick(OPTIONS.strength);
  return o;
}

export function sameDrink(a, b) {
  return a.base === b.base && a.milk === b.milk && a.strength === b.strength && a.sugar === b.sugar && a.iced === b.iced;
}

/** Score a round: base pay + speed tip. timeLeft and timeLimit in seconds. */
export function payFor(correct, timeLeft, timeLimit) {
  if (!correct) return 0;
  return Math.round((1.2 + 0.8 * Math.max(0, timeLeft) / timeLimit) * 100) / 100;
}
