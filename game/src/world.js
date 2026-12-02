// The climb itself: no DOM here, so the rules can be tested on their own.
// A climb is a chain of words. Each new word must start with the last
// letter of the word before it and be longer than it. The clock shrinks
// every rung; three bad words end the climb.
import {
  CLOCK_MIN, CLOCK_START, CLOCK_STEP_DOWN, LADDER_MIN_CAP,
  MAX_STRIKES, STREAK_BONUS_PER_STEP,
} from './config.js';
import { STARTERS, WORD_SET, scoreWord } from './words.js';

/** Why a submitted word was refused, in the player's own words. */
export const REJECT_TOO_SHORT = 'too-short';
export const REJECT_WRONG_LETTER = 'wrong-letter';
export const REJECT_NOT_A_WORD = 'not-a-word';
export const REJECT_REUSED = 'reused';

/** What step() can report, as bits. */
export const EVENT_NONE = 0;
export const EVENT_TICK = 1;
export const EVENT_OVER = 2;

export const REJECT_MESSAGES = {
  [REJECT_TOO_SHORT]: 'Too short — each rung must be longer than the last.',
  [REJECT_WRONG_LETTER]: 'Wrong letter — it must start with the gold letter.',
  [REJECT_NOT_A_WORD]: 'Not in the dictionary — try a real word.',
  [REJECT_REUSED]: 'Already climbed — no word twice.',
};

/** Seconds on the clock for rung `rung` (1-based). */
export function clockForRung(rung) {
  return Math.max(CLOCK_MIN, CLOCK_START - (rung - 1) * CLOCK_STEP_DOWN);
}

/** Points for `word` on a climb whose current streak is `streak`. */
export function pointsFor(word, streak) {
  return scoreWord(word) + streak * STREAK_BONUS_PER_STEP;
}

/** The letter the next word must start with, from the chain's last word. */
export function neededLetter(chain) {
  const last = chain[chain.length - 1];
  return last[last.length - 1];
}

/** The shortest length the next word may have: one more than the last word,
 * capped so a long climb stays possible. */
export function neededLength(chain) {
  return Math.min(chain[chain.length - 1].length + 1, LADDER_MIN_CAP);
}

/** Why `word` is refused, or null when it is a legal next rung. */
export function rejectionFor(word, chain, used) {
  const clean = word.toUpperCase().replace(/[^A-Z]/g, '');
  if (clean.length === 0) return REJECT_NOT_A_WORD;
  if (used.has(clean)) return REJECT_REUSED;
  if (clean[0] !== neededLetter(chain)) return REJECT_WRONG_LETTER;
  if (clean.length < neededLength(chain)) return REJECT_TOO_SHORT;
  if (!WORD_SET.has(clean)) return REJECT_NOT_A_WORD;
  return null;
}

/** A fresh climb, seeded so the same seed always opens on the same word. */
export function createWorld(random) {
  const state = {
    chain: [],
    used: new Set(),
    score: 0,
    rung: 0,
    streak: 0,
    bestStreak: 0,
    strikes: 0,
    clock: 0,
    clockMax: 0,
    over: false,
    overReason: '',
    longest: '',
    lastGain: 0,
    lastWord: '',
    feedback: '',
    feedbackKind: '',
    feedbackLeft: 0,
  };

  function startClimb() {
    const first = STARTERS[Math.floor(random() * STARTERS.length)];
    state.chain = [first];
    state.used = new Set([first]);
    state.score = 0;
    state.rung = 1;
    state.streak = 0;
    state.bestStreak = 0;
    state.strikes = 0;
    state.clockMax = clockForRung(1);
    state.clock = state.clockMax;
    state.over = false;
    state.overReason = '';
    state.longest = first;
    state.lastGain = 0;
    state.lastWord = '';
    state.feedback = '';
    state.feedbackKind = '';
    state.feedbackLeft = 0;
  }

  function endClimb(reason) {
    state.over = true;
    state.overReason = reason;
    state.clock = 0;
  }

  /** Submit a word. Returns the rejection reason, or null when it climbs. */
  function submit(rawWord) {
    if (state.over) return REJECT_NOT_A_WORD;
    const word = rawWord.toUpperCase().replace(/[^A-Z]/g, '');
    const rejection = rejectionFor(word, state.chain, state.used);
    if (rejection) {
      state.strikes += 1;
      state.streak = 0;
      state.feedback = rejection === REJECT_TOO_SHORT
        ? `Too short — it must be at least ${neededLength(state.chain)} letters.`
        : REJECT_MESSAGES[rejection];
      state.feedbackKind = 'bad';
      state.feedbackLeft = 2.2;
      if (state.strikes >= MAX_STRIKES) {
        endClimb('Three bad words — the ladder falls.');
      }
      return rejection;
    }
    const gain = pointsFor(word, state.streak);
    state.score += gain;
    state.lastGain = gain;
    state.lastWord = word;
    state.chain.push(word);
    state.used.add(word);
    state.rung += 1;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    if (word.length > state.longest.length) state.longest = word;
    state.clockMax = clockForRung(state.rung);
    state.clock = state.clockMax;
    state.feedback = `+${gain} — ${word} climbs the ladder!`;
    state.feedbackKind = 'good';
    state.feedbackLeft = 2.2;
    return null;
  }

  /** Advance the clock by one fixed step. Returns event bits. */
  function step(dt, running) {
    if (state.over || !running) return EVENT_NONE;
    if (state.feedbackLeft > 0) state.feedbackLeft -= dt;
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      endClimb('The clock ran out — the ladder falls.');
      return EVENT_OVER;
    }
    return EVENT_TICK;
  }

  /** The fraction of the rung's clock still left, 0 to 1. */
  function clockFraction() {
    return state.clockMax > 0 ? Math.max(0, state.clock / state.clockMax) : 0;
  }

  startClimb();
  return { state, startClimb, submit, step, clockFraction };
}
