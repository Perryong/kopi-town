import { OPTIONS, LABELS, orderName, randomOrder, sameDrink, payFor } from './kopi.js';

const ROUNDS = 5, TIME = 15;
const $ = (id) => document.getElementById(id);

// The kopi stall mini-game: hear the order, build the drink, serve before time runs out.
export class KopiGame {
  constructor({ onEnd }) {
    this.onEnd = onEnd; this.active = false;
    $('kserve').onclick = () => this.serve();
    $('kquit').onclick = () => this.close();
    addEventListener('keydown', (e) => {
      if (!this.active) return;
      if (e.code === 'Enter') this.serve();
      if (e.code === 'Escape') this.close();
    });
  }

  open() {
    this.active = true; this.round = 0; this.earned = 0; this.correct = 0; this.done = false;
    $('kopi').hidden = false; this.next();
    this.timer = setInterval(() => this.tick(), 100);
  }

  next() {
    this.round++;
    if (this.round > ROUNDS) return this.finish();
    this.order = randomOrder(Math.random, Math.min(3, this.round));
    this.cup = { base: 'kopi', milk: 'condensed', strength: 'normal', sugar: 'normal', iced: false };
    this.left = TIME; this.locked = false;
    $('korder').textContent = orderName(this.order);
    $('kround').textContent = `Order ${this.round}/${ROUNDS}`;
    $('kresult').textContent = '';
    this.renderChoices();
  }

  renderChoices() {
    const wrap = $('kchoices'); wrap.replaceChildren();
    for (const key of Object.keys(OPTIONS)) {
      const row = document.createElement('div'); row.className = 'row';
      const label = document.createElement('span'); label.textContent = key === 'iced' ? 'temp' : key; row.appendChild(label);
      for (const v of OPTIONS[key]) {
        const b = document.createElement('button');
        b.textContent = LABELS[key][String(v)];
        if (this.cup[key] === v) b.className = 'sel';
        b.onclick = () => { if (!this.locked) { this.cup[key] = v; this.renderChoices(); } };
        row.appendChild(b);
      }
      wrap.appendChild(row);
    }
  }

  tick() {
    if (this.locked) return;
    this.left -= 0.1;
    $('ktime').textContent = Math.max(0, this.left).toFixed(1) + 's';
    if (this.left <= 0) this.judge(false, 'Too slow! Uncle walked off.');
  }

  serve() { if (!this.locked) this.judge(sameDrink(this.cup, this.order)); }

  judge(ok, msg) {
    this.locked = true;
    const pay = payFor(ok, this.left, TIME);
    this.earned += pay; if (ok) this.correct++;
    $('kresult').textContent = msg || (ok ? `Shiok! +$${pay.toFixed(2)}` : `Wrong drink lah. You made: ${orderName(this.cup)}`);
    setTimeout(() => { if (this.active) this.next(); }, 1400);
  }

  finish() {
    clearInterval(this.timer); this.locked = true; this.done = true;
    $('korder').textContent = `${this.correct}/${ROUNDS} correct`;
    $('kround').textContent = 'Shift done';
    const p1 = document.createElement('p'); p1.textContent = `You earned $${this.earned.toFixed(2)}.`;
    const p2 = document.createElement('p'); p2.style.opacity = '.7';
    p2.textContent = `I made ${this.correct}/${ROUNDS} kopi orders right at Bukit Kopi Food Centre #KopiTown`;
    $('kchoices').replaceChildren(p1, p2);
    $('kresult').textContent = '';
  }

  close() {
    clearInterval(this.timer);
    $('kopi').hidden = true;
    const earned = this.earned, finished = this.done;
    this.active = false; this.done = false;
    if (finished || earned) this.onEnd?.(earned, finished);
  }
}
