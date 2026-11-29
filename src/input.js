// Keyboard, mouse-drag camera and touch controls, merged into one input state.
export class Input {
  constructor(el) {
    this.keys = new Set(); this.pressed = new Set();
    this.moveX = 0; this.moveY = 0; this.run = false; this.jump = false; this.jumpPressed = false;
    this.lookDX = 0; this.lookDY = 0; this.zoom = 0;
    this.touch = { x: 0, y: 0 };
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return; // typing a name
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    let drag = null;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); } });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      this.lookDX += e.clientX - drag.x; this.lookDY += e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY };
    });
    el.addEventListener('pointerup', () => { drag = null; });
    el.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.setupTouch(el);
  }

  setupTouch(el) {
    const stick = document.getElementById('stick'), knob = document.getElementById('knob');
    let stickId = null, lookId = null, origin = null, last = null;
    el.addEventListener('touchstart', (e) => {
      document.body.classList.add('touch');
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && stickId === null) {
          stickId = t.identifier; origin = { x: t.clientX, y: t.clientY };
          stick.style.left = origin.x - 60 + 'px'; stick.style.top = origin.y - 60 + 'px'; stick.classList.add('on');
        } else if (lookId === null) { lookId = t.identifier; last = { x: t.clientX, y: t.clientY }; }
      }
      e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) {
          let dx = t.clientX - origin.x, dy = t.clientY - origin.y; const d = Math.hypot(dx, dy), m = 50;
          if (d > m) { dx *= m / d; dy *= m / d; }
          this.touch = { x: dx / m, y: -dy / m }; knob.style.transform = `translate(${dx}px, ${dy}px)`;
        } else if (t.identifier === lookId) {
          this.lookDX += (t.clientX - last.x) * 1.3; this.lookDY += (t.clientY - last.y) * 1.3; last = { x: t.clientX, y: t.clientY };
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stickId) { stickId = null; this.touch = { x: 0, y: 0 }; knob.style.transform = ''; stick.classList.remove('on'); }
        if (t.identifier === lookId) lookId = null;
      }
    };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
    for (const b of document.querySelectorAll('[data-key]')) {
      const code = b.dataset.key;
      b.addEventListener('touchstart', (e) => { this.pressed.add(code); this.keys.add(code); e.preventDefault(); }, { passive: false });
      b.addEventListener('touchend', () => this.keys.delete(code));
    }
  }

  /** Call once per frame before reading. */
  poll() {
    const k = (c) => this.keys.has(c);
    this.moveX = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0) + this.touch.x;
    this.moveY = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0) + this.touch.y;
    this.run = k('ShiftLeft') || k('ShiftRight') || Math.hypot(this.touch.x, this.touch.y) > 0.95;
    this.jump = k('Space');
    this.jumpPressed = this.pressed.has('Space');
  }
  wasPressed(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.lookDX = 0; this.lookDY = 0; this.zoom = 0; }
}
