// main.js — boot and glue for Lantern Deep.
//
// Wires the simulation (game-state.js) to the canvas renderer, keyboard
// and mouse input, and the synthesized audio. A fresh run seed is drawn
// per visit; ?seed=N pins it, and ?shot=cover|fight|caught|journal stages
// the deterministic screenshot scenes instead of starting at the title.

import { GameState } from './game-state.js';
import { Renderer } from './renderer.js';
import { InputControls } from './input-controls.js';
import { AudioSynth } from './audio-synth.js';
import { stageShot } from './shot-staging.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const runSeed = Number.isFinite(seedParam) && seedParam !== 0
  ? Math.floor(seedParam)
  : Math.floor(Math.random() * 900000) + 1000;
const shot = params.get('shot');

const canvas = document.getElementById('game-canvas');
const state = new GameState(runSeed, { fresh: Boolean(shot) });
const renderer = new Renderer(canvas);
const audio = new AudioSynth();
audio.setMuted(state.profile.muted);

if (shot) stageShot(state, shot);

/** Translate simulation event strings into synthesized sounds. */
function playEvent(event) {
  const [name, arg] = event.split(':');
  switch (name) {
    case 'cast': audio.castWhoosh(Number(arg) || 0.5); break;
    case 'splash': audio.splash(false); break;
    case 'nibble': audio.nibble(); break;
    case 'bite': audio.biteBell(false); break;
    case 'bitePerfect': audio.biteBell(true); break;
    case 'reel': audio.reelClick(); break;
    case 'creak': audio.lineCreak(Number(arg) || 0.8); break;
    case 'snap': audio.lineSnap(); break;
    case 'escape': audio.escape(); break;
    case 'catch': audio.catchChime(Number(arg) || 1); break;
    case 'coin': audio.coin(); break;
    case 'questDone': audio.questDone(); break;
    case 'uiClick': audio.uiClick(); break;
    case 'denied': audio.denied(); break;
    case 'thunder': audio.thunder(); break;
    default: break;
  }
}

/** Every clickable thing in the game, by button id. */
function handleButton(id) {
  audio.unlock();
  if (id === 'start') {
    state.startGame();
  } else if (id === 'shop' || id === 'journal' || id === 'help') {
    if (state.screen === 'title' && id !== 'help') state.startGame();
    state.paused = false;
    state.toggleOverlay(id);
  } else if (id === 'close') {
    if (state.overlay) state.toggleOverlay(state.overlay);
  } else if (id === 'pause') {
    state.togglePause();
  } else if (id === 'resume') {
    state.paused = false;
    state.emit('uiClick');
  } else if (id === 'mute') {
    state.profile.muted = !state.profile.muted;
    audio.setMuted(state.profile.muted);
    state.save();
    state.toast(state.profile.muted ? 'Sound off. Just the waves in your head.' : 'Sound on.', '#7fd4e8');
  } else if (id.startsWith('bait-')) {
    state.selectBaitByIndex(Number(id.slice(5)));
  } else if (id === 'depth-') {
    state.adjustDepth(-2);
  } else if (id === 'depth+') {
    state.adjustDepth(2);
  } else if (id.startsWith('buy-')) {
    state.buyUpgrade(id.slice(4));
  } else if (id.startsWith('buybait-')) {
    state.buyOrSelectBait(id.slice(8));
  } else if (id === 'dismiss') {
    state.dismissCatch();
  } else if (id === 'reset-profile') {
    state.resetProfile();
    state.toggleOverlay('help');
  }
}

/**
 * The one-button heart of the game: what a press means depends on the
 * phase — charge a cast, strike a bite, reel a fight, jiggle a waiting
 * bait, or admire a catch and move on.
 */
function primaryDown() {
  audio.unlock();
  if (state.screen === 'title') {
    if (!state.overlay) state.startGame();
    return;
  }
  if (state.overlay || state.paused) return;
  switch (state.phase) {
    case 'aim':
      state.beginCharge();
      break;
    case 'bite':
      state.strike();
      break;
    case 'fight':
      state.setReeling(true);
      break;
    case 'waiting': {
      // A gentle jiggle: tempts the curious, spooks nobody. Small cooldown
      // via interest cost so it cannot be spammed into a free bite.
      state.interest = Math.min(0.92, state.interest + 0.045);
      state.emit('nibble');
      state.ocean.splash(state.bobber.x, 252, 6, 70);
      break;
    }
    case 'caught':
      state.dismissCatch();
      break;
    default:
      break;
  }
}

function primaryUp() {
  if (state.phase === 'charging') state.releaseCast();
  if (state.phase === 'fight') state.setReeling(false);
}

const input = new InputControls(canvas, state, {
  onButton: handleButton,
  onPrimaryDown: primaryDown,
  onPrimaryUp: primaryUp,
  onAnyGesture: () => audio.unlock(),
});
void input;

canvas.focus();

// Debug handle for automated checks; harmless in play.
window.__lanternDeep = { state, renderer };

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.shotMode) {
    input.applyHeldKeys(dt);
    state.update(dt);
    for (const event of state.events) playEvent(event);
    state.events = [];
  }
  renderer.draw(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
