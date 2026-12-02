// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh climb: the play scene's pilot answers with real
// words from the dictionary, the end scene's climbs a few rungs and then lets
// the clock run out, as a stuck player would. The same seed always gives the
// same frame.
import { STEP } from './config.js';
import { WORDS } from './words.js';
import { EVENT_OVER, neededLength, neededLetter } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Seconds the pilot "thinks" before each answer. */
const THINK_SECONDS = 4;
/** Rungs the play scene climbs before the frame is taken. */
const PLAY_RUNGS = 6;
/** Rungs the end scene climbs before it stalls. */
const END_RUNGS = 4;

/** The shortest unused dictionary word that legally follows `chain`. */
function findAnswer(chain, used) {
  const letter = neededLetter(chain);
  const min = neededLength(chain);
  let best = null;
  for (const word of WORDS) {
    if (used.has(word)) continue;
    if (word[0] !== letter || word.length < min) continue;
    if (best === null || word.length < best.length) best = word;
    if (best !== null && best.length === min) break;
  }
  return best;
}

/** Any unused word starting with the needed letter, for the half-typed
 * word in the play scene when no legal answer is left. */
function findTypedPrefix(chain, used) {
  const letter = neededLetter(chain);
  for (const word of WORDS) {
    if (!used.has(word) && word[0] === letter) return word;
  }
  return '';
}

/** Step the world forward `seconds` while the clock runs. */
function wait(world, seconds) {
  let over = false;
  for (let t = 0; t < seconds; t += STEP) {
    if (world.step(STEP, true) & EVENT_OVER) {
      over = true;
      break;
    }
  }
  return over;
}

/** Play `rungs` answers with the pilot; returns true when the climb ends. */
function climb(world, rungs) {
  for (let index = 0; index < rungs; index += 1) {
    if (wait(world, THINK_SECONDS)) return true;
    const answer = findAnswer(world.state.chain, world.state.used);
    if (answer === null) return world.state.over;
    world.submit(answer);
    if (world.state.over) return true;
  }
  return world.state.over;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw, the best score to show, and the
 * half-typed word to leave in the input box (play only).
 */
export function stageShot(name, world) {
  world.startClimb();
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0, typed: '' };
  }
  if (name === 'play') {
    climb(world, PLAY_RUNGS);
    wait(world, 3);
    const answer = findAnswer(world.state.chain, world.state.used);
    const source = answer === null ? findTypedPrefix(world.state.chain, world.state.used) : answer;
    const typed = source === '' ? '' : source.slice(0, 3);
    return { screen: SCREEN_PLAY, best: world.state.score, typed };
  }
  climb(world, END_RUNGS);
  wait(world, 60);
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, typed: '' };
}
