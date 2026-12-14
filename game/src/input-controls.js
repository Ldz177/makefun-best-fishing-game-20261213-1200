// input-controls.js — keyboard/mouse/touch. One primary action charges,
// strikes and reels; buttons hit-test from state.hitBoxes, topmost wins.
import { WORLD } from './ocean.js';
import { clamp } from './seeded-random.js';

export class InputControls {
  /** callbacks: onButton(id), onPrimaryDown(), onPrimaryUp(), onAnyGesture() */
  constructor(canvas, state, callbacks) {
    this.canvas = canvas; this.state = state; this.callbacks = callbacks;
    this.keys = new Set();
    this.mouse = { x: 640, y: 360, down: false };
    this.attach();
  }

  attach() {
    const { canvas, state } = this;
    canvas.addEventListener('mousemove', (event) => {
      const pos = this.toCanvas(event);
      this.mouse.x = pos.x; this.mouse.y = pos.y;
      state.hoverId = this.hitAt(pos.x, pos.y)?.id ?? null;
      if (state.screen === 'play' && !state.overlay &&
          (state.phase === 'aim' || state.phase === 'charging')) {
        const tip = state.rodTip; // rod follows the pointer while aiming
        if (pos.x > tip.handX + 30) {
          const deg = Math.atan2(pos.y - tip.handY, pos.x - tip.handX) * 180 / Math.PI;
          state.angleDeg = clamp(deg, -56, -12);
        }
      }
    });
    const press = (point) => {
      canvas.focus();
      this.callbacks.onAnyGesture();
      const pos = this.toCanvas(point);
      const hit = this.hitAt(pos.x, pos.y);
      if (hit) this.callbacks.onButton(hit.id);
      else { this.mouse.down = true; this.callbacks.onPrimaryDown(); }
    };
    const release = () => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      this.callbacks.onPrimaryUp();
    };
    canvas.addEventListener('mousedown', press);
    window.addEventListener('mouseup', release);
    canvas.addEventListener('touchstart', (event) => {
      event.preventDefault(); press(event.changedTouches[0]);
    }, { passive: false });
    canvas.addEventListener('touchend', (event) => {
      event.preventDefault(); release();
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
        if (key === 'enter' && state.overlay === 'expedition') this.handleKey(key);
        else if (key === 'enter' && state.screen === 'title' && !state.overlay) {
          this.callbacks.onButton('start');
        } else this.callbacks.onPrimaryDown();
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
    if (state.overlay === 'expedition') { // board cursor: arrows + Enter
      const sel = state.expSel;
      if (key === 'arrowleft') sel.pier = (sel.pier + 11) % 12;
      else if (key === 'arrowright') sel.pier = (sel.pier + 1) % 12;
      else if (key === 'arrowup') sel.night = (sel.night + 11) % 12;
      else if (key === 'arrowdown') sel.night = (sel.night + 1) % 12;
      else if (key === 'enter') { this.callbacks.onButton('embark'); return; }
      else if (key !== 'x' && key !== 'escape') return;
      if (key.startsWith('arrow')) { state.emit('uiClick'); return; }
    }
    if (key >= '1' && key <= '8') state.selectBaitByIndex(Number(key) - 1);
    else if (key === 'q') state.adjustDepth(-2);
    else if (key === 'e') state.adjustDepth(2);
    else if (key === 'x') {
      if (state.screen === 'title') state.startGame();
      state.toggleOverlay('expedition');
    } else if (key === 't') {
      if (state.screen === 'play') state.toggleOverlay('trophies');
    } else if (key === 'b') {
      if (state.screen === 'play') state.toggleOverlay('shop');
    } else if (key === 'j') {
      if (state.screen === 'play') state.toggleOverlay('journal');
    } else if (key === 'h') state.toggleOverlay('help');
    else if (key === 'p') state.togglePause();
    else if (key === 'm') this.callbacks.onButton('mute');
    else if (key === 'escape') {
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
