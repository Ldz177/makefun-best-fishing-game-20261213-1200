// input-controls.js — keyboard and mouse for Lantern Deep.
//
// One primary action carries the game: press to charge / strike / reel,
// release to cast / ease off. It is bound to Space and the mouse alike, so
// the whole loop is playable one-handed. Buttons drawn by panels.js are
// hit-tested here from state.hitBoxes (topmost last-drawn wins).

import { WORLD } from './ocean.js';
import { clamp } from './seeded-random.js';

export class InputControls {
  /**
   * callbacks: onButton(id), onPrimaryDown(), onPrimaryUp(), onAnyGesture()
   */
  constructor(canvas, state, callbacks) {
    this.canvas = canvas;
    this.state = state;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, down: false };
    this.attach();
  }

  attach() {
    const { canvas, state } = this;
    canvas.addEventListener('mousemove', (event) => {
      const pos = this.toCanvas(event);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      state.hoverId = this.hitAt(pos.x, pos.y)?.id ?? null;
      // Mouse aim: the rod follows the pointer while preparing a cast.
      if (state.screen === 'play' && !state.overlay &&
          (state.phase === 'aim' || state.phase === 'charging')) {
        const tip = state.rodTip;
        if (pos.x > tip.handX + 30) {
          const deg = Math.atan2(pos.y - tip.handY, pos.x - tip.handX) * 180 / Math.PI;
          state.angleDeg = clamp(deg, -56, -12);
        }
      }
    });

    canvas.addEventListener('mousedown', (event) => {
      canvas.focus();
      this.callbacks.onAnyGesture();
      const pos = this.toCanvas(event);
      const hit = this.hitAt(pos.x, pos.y);
      if (hit) {
        this.callbacks.onButton(hit.id);
        return;
      }
      this.mouse.down = true;
      this.callbacks.onPrimaryDown();
    });

    window.addEventListener('mouseup', () => {
      if (this.mouse.down) {
        this.mouse.down = false;
        this.callbacks.onPrimaryUp();
      }
    });

    canvas.addEventListener('touchstart', (event) => {
      event.preventDefault();
      canvas.focus();
      this.callbacks.onAnyGesture();
      const touch = event.changedTouches[0];
      const pos = this.toCanvas(touch);
      const hit = this.hitAt(pos.x, pos.y);
      if (hit) this.callbacks.onButton(hit.id);
      else { this.mouse.down = true; this.callbacks.onPrimaryDown(); }
    }, { passive: false });

    canvas.addEventListener('touchend', (event) => {
      event.preventDefault();
      if (this.mouse.down) {
        this.mouse.down = false;
        this.callbacks.onPrimaryUp();
      }
    }, { passive: false });

    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.keys.add(key);
      this.callbacks.onAnyGesture();
      if (key === ' ' || key === 'enter') {
        if (key === 'enter' && state.screen === 'title') this.callbacks.onButton('start');
        else this.callbacks.onPrimaryDown();
        return;
      }
      this.handleKey(key);
    });

    window.addEventListener('keyup', (event) => {
      const key = event.key.toLowerCase();
      this.keys.delete(key);
      if (key === ' ') this.callbacks.onPrimaryUp();
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      if (this.mouse.down) {
        this.mouse.down = false;
        this.callbacks.onPrimaryUp();
      }
      state.setReeling(false);
    });
  }

  toCanvas(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (WORLD.width / rect.width),
      y: (event.clientY - rect.top) * (WORLD.height / rect.height),
    };
  }

  /** Topmost button under a point, or null. */
  hitAt(x, y) {
    const boxes = this.state.hitBoxes;
    for (let i = boxes.length - 1; i >= 0; i--) {
      const box = boxes[i];
      if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
        return box;
      }
    }
    return null;
  }

  handleKey(key) {
    const { state } = this;
    if (key >= '1' && key <= '4') {
      state.selectBaitByIndex(Number(key) - 1);
    } else if (key === 'q') {
      state.adjustDepth(-2);
    } else if (key === 'e') {
      state.adjustDepth(2);
    } else if (key === 'b') {
      if (state.screen === 'play') state.toggleOverlay('shop');
    } else if (key === 'j') {
      if (state.screen === 'play') state.toggleOverlay('journal');
    } else if (key === 'h') {
      state.toggleOverlay('help');
    } else if (key === 'p') {
      state.togglePause();
    } else if (key === 'm') {
      this.callbacks.onButton('mute');
    } else if (key === 'escape') {
      if (state.overlay) state.toggleOverlay(state.overlay);
      else state.togglePause();
    }
  }

  /** Held-key steering, applied once per frame by the main loop. */
  applyHeldKeys(dt) {
    const { state } = this;
    if (state.screen !== 'play' || state.overlay || state.paused) return;
    if (this.keys.has('arrowup') || this.keys.has('w')) state.adjustAngle(-34 * dt);
    if (this.keys.has('arrowdown') || this.keys.has('s')) state.adjustAngle(34 * dt);
    if (this.keys.has('arrowleft') || this.keys.has('a')) state.adjustDepth(-9 * dt);
    if (this.keys.has('arrowright') || this.keys.has('d')) state.adjustDepth(9 * dt);
  }
}
