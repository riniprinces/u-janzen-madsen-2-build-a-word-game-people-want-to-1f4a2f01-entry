// Every tuning number for The Last Letter in one place. The stage is a fixed
// 1280x720 box; the page scales it to the window, so no rule here depends on
// the screen size.

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

/** First word of a climb is drawn from the starters in words.js. */
export const START_MIN_LENGTH = 3;

/** Seconds on the clock for the first rung; each rung takes a second away. */
export const CLOCK_START = 20;
export const CLOCK_STEP_DOWN = 1;
export const CLOCK_MIN = 8;

/** Bad words allowed before the ladder falls. */
export const MAX_STRIKES = 3;

/** Score: each letter pays its rarity value; a word also pays its length,
 * and a streak pays a bonus that grows with the streak. */
export const LENGTH_BONUS_PER_LETTER = 2;
export const STREAK_BONUS_PER_STEP = 5;

/** Seconds a wrong word's message stays on screen before it clears. */
export const FEEDBACK_SECONDS = 2.2;

/** How many rungs the ladder panel shows at once. */
export const LADDER_SHOWN = 7;

/** The minimum length stops growing here, so a climb can run past the
 * short words without needing a twelve-letter word every rung. */
export const LADDER_MIN_CAP = 9;

/** The stage's logical size, in pixels. */
export const STAGE = { width: 1280, height: 720 };

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'the-last-letter.best';

/** Palette, kept in step with the colours in index.html. */
export const PALETTE = {
  gold: '#f2c14e',
  green: '#7ec98a',
  red: '#e56b5d',
  ink: '#f4efe4',
  muted: '#b9b2a0',
  panel: '#221d16',
};
