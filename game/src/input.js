// Keyboard and mouse input, reduced to the few actions the game needs:
// confirm (Enter / Space / click), pause (Escape), and the typed word itself
// (which lives in the page's text input, so typing, pasting and Backspace
// all behave the way a browser input does).
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_START = 4;

/** Wire the stage's buttons and keys; `onAction` receives the action bits. */
export function createInput(onAction) {
  let pending = 0;
  const field = document.getElementById('word-input');

  function queue(bits) {
    pending |= bits;
  }

  document.getElementById('start-btn').addEventListener('click', () => queue(ACTION_START));
  document.getElementById('again-btn').addEventListener('click', () => queue(ACTION_START));
  document.getElementById('resume-btn').addEventListener('click', () => queue(ACTION_PAUSE));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      queue(ACTION_CONFIRM);
      event.preventDefault();
    } else if (event.key === 'Escape') {
      queue(ACTION_PAUSE);
    }
  });

  // The word box is the only place typing goes; keep it focused while playing.
  field.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Enter') {
      queue(ACTION_CONFIRM);
      event.preventDefault();
    } else if (event.key === 'Escape') {
      queue(ACTION_PAUSE);
    }
  });

  return {
    /** Take the actions queued since the last call, then clear them. */
    takeActions() {
      const taken = pending;
      pending = 0;
      return taken;
    },
    /** The word typed so far, cleaned to plain capital letters. */
    typedWord() {
      return field.value.toUpperCase().replace(/[^A-Z]/g, '');
    },
    clearTyped() {
      field.value = '';
    },
    focusField() {
      field.focus();
    },
    blurField() {
      field.blur();
    },
  };
}
