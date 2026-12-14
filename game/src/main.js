// main.js — boot/glue: simulation ↔ renderer ↔ input ↔ audio.
// ?seed=N pins the seed; ?shot=cover|expedition|fight|journal stages shots.
import { GameState } from './game-state.js';
import { Renderer } from './renderer.js';
import { InputControls } from './input-controls.js';
import { AudioSynth } from './audio-synth.js';
import { stageShot } from './shot-staging.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const runSeed = Number.isFinite(seedParam) && seedParam !== 0
  ? Math.floor(seedParam) : Math.floor(Math.random() * 900000) + 1000;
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
  const num = Number(arg);
  const sounds = {
    cast: () => audio.castWhoosh(num || 0.5),
    splash: () => audio.splash(false),
    nibble: () => audio.nibble(),
    bite: () => audio.biteBell(false),
    bitePerfect: () => audio.biteBell(true),
    reel: () => audio.reelClick(),
    creak: () => audio.lineCreak(num || 0.8),
    snap: () => audio.lineSnap(),
    escape: () => audio.escape(),
    catch: () => audio.catchChime(num || 1),
    coin: () => audio.coin(),
    questDone: () => audio.questDone(),
    uiClick: () => audio.uiClick(),
    denied: () => audio.denied(),
    thunder: () => audio.thunder(),
  };
  sounds[name]?.();
}

/** Every clickable thing in the game, by button id. */
function handleButton(id) {
  audio.unlock();
  if (id === 'start') state.startGame();
  else if (['shop', 'journal', 'help', 'expedition', 'trophies'].includes(id)) {
    if (state.screen === 'title' && id !== 'help') state.startGame();
    state.paused = false;
    state.toggleOverlay(id);
  } else if (id === 'embark' || id === 'embark-daily') {
    if (id === 'embark') state.embark(`exp-${state.expSel.pier}-${state.expSel.night}`);
    else state.embarkDaily();
    state.overlay = null;
    if (state.screen === 'title') state.startGame();
  } else if (id.startsWith('pier-')) {
    state.expSel.pier = Number(id.slice(5)); state.emit('uiClick');
  } else if (id.startsWith('night-')) {
    state.expSel.night = Number(id.slice(6)); state.emit('uiClick');
  } else if (id === 'close') {
    if (state.overlay) state.toggleOverlay(state.overlay);
  } else if (id === 'pause') state.togglePause();
  else if (id === 'resume') { state.paused = false; state.emit('uiClick'); }
  else if (id === 'mute') {
    state.profile.muted = !state.profile.muted;
    audio.setMuted(state.profile.muted);
    state.save();
    state.toast(state.profile.muted
      ? 'Sound off. Just the waves in your head.' : 'Sound on.', '#7fd4e8');
  } else if (id.startsWith('bait-')) state.selectBaitByIndex(Number(id.slice(5)));
  else if (id === 'depth-') state.adjustDepth(-2);
  else if (id === 'depth+') state.adjustDepth(2);
  else if (id.startsWith('buy-')) state.buyUpgrade(id.slice(4));
  else if (id.startsWith('buybait-')) state.buyOrSelectBait(id.slice(8));
  else if (id === 'dismiss') state.dismissCatch();
  else if (id === 'reset-profile') {
    state.resetProfile();
    state.toggleOverlay('help');
  }
}

/** One-button heart: press means charge / strike / reel / jiggle / dismiss. */
function primaryDown() {
  audio.unlock();
  if (state.screen === 'title') {
    if (!state.overlay) state.startGame();
    return;
  }
  if (state.overlay || state.paused) return;
  switch (state.phase) {
    case 'aim': state.beginCharge(); break;
    case 'bite': state.strike(); break;
    case 'fight': state.setReeling(true); break;
    case 'waiting': // gentle jiggle tempts the curious, spooks nobody
      state.interest = Math.min(0.92, state.interest + 0.045);
      state.emit('nibble');
      state.ocean.splash(state.bobber.x, 252, 6, 70);
      break;
    case 'caught': state.dismissCatch(); break;
    default: break;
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
canvas.focus();
window.__lanternDeep = { state, renderer }; // debug handle for checks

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
