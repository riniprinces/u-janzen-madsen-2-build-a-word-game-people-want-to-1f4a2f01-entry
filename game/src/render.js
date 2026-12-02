// The renderer: it takes the climb's state and paints it onto the page's
// three screens (title, play, game over), plus the pause veil. It never
// changes the state — main.js owns the rules, this file only shows them.
import { BEST_KEY, LADDER_SHOWN, MAX_STRIKES } from './config.js';
import { neededLetter, neededLength } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const $ = (id) => document.getElementById(id);

export function createRenderer() {
  const screens = {
    [SCREEN_TITLE]: $('screen-title'),
    [SCREEN_PLAY]: $('screen-play'),
    [SCREEN_OVER]: $('screen-over'),
  };
  const veil = $('pause-veil');

  function showScreen(name) {
    for (const key of Object.keys(screens)) {
      screens[key].classList.toggle('on', key === name);
    }
  }

  function renderTitle(best) {
    $('title-best').textContent = best > 0 ? `Best score: ${best}` : 'No climb yet — yours starts here.';
  }

  function renderLadder(chain) {
    const list = $('ladder-list');
    const shown = chain.slice(-LADDER_SHOWN);
    if (shown.length === 0) {
      list.innerHTML = '<div class="empty">Your ladder starts with the opening word.</div>';
      return;
    }
    list.innerHTML = shown.map((word, index) => {
      const latest = index === shown.length - 1;
      const last = word[word.length - 1];
      const head = word.slice(0, -1);
      const shownWord = latest
        ? `${head}<span style="color:var(--gold)">${last}</span>`
        : word;
      return `<div class="rung${latest ? ' latest' : ''}"><span>${shownWord}</span><span class="len">${word.length} letters</span></div>`;
    }).join('');
  }

  function renderPlay(state, best) {
    $('hud-score').textContent = String(state.score);
    $('hud-rung').textContent = String(state.rung);
    $('hud-streak').textContent = String(state.streak);
    $('hud-best').textContent = String(Math.max(best, state.score));
    const bar = $('timer-bar');
    const fraction = state.clockMax > 0 ? state.clock / state.clockMax : 0;
    bar.style.width = `${Math.max(0, fraction * 100).toFixed(1)}%`;
    bar.classList.toggle('low', fraction < 0.3);
    $('timer-label').textContent = state.over
      ? 'Time up.'
      : `${state.clock.toFixed(1)}s left for rung ${state.rung} — the clock shrinks every rung.`;
    $('need-letter').textContent = neededLetter(state.chain);
    $('need-min').textContent = String(neededLength(state.chain));
    renderLadder(state.chain);
    const dots = $('strike-dots').querySelectorAll('.dot');
    dots.forEach((dot, index) => dot.classList.toggle('off', index >= state.strikes));
    const feedback = $('feedback');
    if (state.feedbackLeft > 0 && state.feedback) {
      feedback.textContent = state.feedback;
      feedback.className = `feedback ${state.feedbackKind}`;
    } else {
      feedback.textContent = '';
      feedback.className = 'feedback';
    }
  }

  function renderOver(state, best) {
    $('final-score').textContent = String(state.score);
    $('stat-rungs').textContent = String(state.chain.length - 1);
    $('stat-longest').textContent = state.longest;
    $('stat-streak').textContent = String(state.bestStreak);
    $('stat-best').textContent = String(Math.max(best, state.score));
    $('over-chain').innerHTML = `Your ladder: <b>${state.chain.join(' → ')}</b>`;
    $('over-reason').textContent = state.overReason;
  }

  return {
    /** Paint `state` on `screen`; `best` is the stored best score. */
    draw(state, screen, best, paused) {
      if (screen === SCREEN_TITLE) renderTitle(best);
      else if (screen === SCREEN_PLAY) renderPlay(state, best);
      else renderOver(state, best);
      showScreen(screen);
      veil.classList.toggle('on', paused === true && screen === SCREEN_PLAY);
    },
    /** The word the player has typed so far, shown big above the input. */
    showTyped(word) {
      $('current-word').textContent = word;
    },
    /** Flash the feedback line red and shake it (a rejected word). */
    shakeFeedback() {
      const feedback = $('feedback');
      feedback.classList.remove('shake');
      void feedback.offsetWidth;
      feedback.classList.add('shake');
    },
    readBest() {
      try {
        return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
      } catch {
        return 0;
      }
    },
    saveBest(value) {
      try {
        window.localStorage.setItem(BEST_KEY, String(value));
      } catch {
        // Storage can be off: the best score then lasts this visit only.
      }
    },
  };
}
