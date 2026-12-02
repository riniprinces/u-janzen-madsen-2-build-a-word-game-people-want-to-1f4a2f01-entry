// Boot and the one loop: the climb advances in fixed 1/60 s steps, the
// renderer paints what is there, and the game moves between three screens:
// title, play and game over, with a pause veil over play.
//
// ?seed=N fixes the opening word. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_START, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const stage = document.getElementById('stage');
const status = document.getElementById('status');
const field = document.getElementById('word-input');
const world = createWorld(createRandom(seed));
const renderer = createRenderer();

/** Scale the fixed 1280x720 stage to fit the window. */
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

/** Stage one screenshot scene, paint it twice, then signal readiness. */
function runShot(name) {
  const scene = stageShot(name, world);
  field.value = scene.typed;
  renderer.showTyped(scene.typed);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;
  let paused = false;
  let best = renderer.readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function showScreen(next) {
    screen = next;
  }

  function startClimb() {
    world.startClimb();
    input.clearTyped();
    renderer.showTyped('');
    paused = false;
    showScreen(SCREEN_PLAY);
    input.focusField();
    announce('Playing. Type a word that starts with the gold letter and is longer than the last.');
  }

  function finishClimb() {
    showScreen(SCREEN_OVER);
    input.blurField();
    if (world.state.score > best) {
      best = world.state.score;
      renderer.saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function submitTyped() {
    const word = input.typedWord();
    if (word.length === 0) return;
    const rejected = world.submit(word);
    input.clearTyped();
    renderer.showTyped('');
    announce(world.state.feedback);
    if (rejected) renderer.shakeFeedback();
    if (world.state.over) finishClimb();
  }

  function setPaused(value) {
    paused = value;
    announce(paused ? 'Paused.' : 'Playing.');
    if (paused) input.blurField();
    else input.focusField();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (screen === SCREEN_TITLE) {
      if (actions & (ACTION_CONFIRM | ACTION_START)) startClimb();
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & (ACTION_CONFIRM | ACTION_START)) startClimb();
      else if (actions & ACTION_PAUSE) showScreen(SCREEN_TITLE);
      return;
    }
    if (actions & ACTION_PAUSE) {
      setPaused(!paused);
      return;
    }
    if (!paused && (actions & ACTION_CONFIRM)) submitTyped();
  }

  /** Advance the climb by one fixed step; returns false when it ends. */
  function advance() {
    const events = world.step(STEP, true);
    if (events & EVENT_OVER) {
      finishClimb();
      return false;
    }
    return true;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY && !paused) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        if (!advance()) break;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, paused);
  }

  // The big typed word above the input follows every keystroke.
  field.addEventListener('input', () => renderer.showTyped(input.typedWord()));

  // Leaving the tab pauses a running climb rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && !paused) setPaused(true);
  });

  announce('The Last Letter. Press Enter or click Start the climb.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
