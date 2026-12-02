import { STORAGE_KEY as PROGRESS_STORAGE_KEY } from './progress';
import { STORAGE_KEY as JOURNAL_STORAGE_KEY } from './journal';
import { LETTER_STORAGE_KEY } from './letter';

// The player's game is saved in localStorage (see progress.ts, journal.ts and
// letter.ts), which a browser keeps forever. To give a fresh game each time
// the frontend is restarted, vite.config.ts gives every start a new session
// id. When the page loads with an id the browser hasn't seen, the saved game is
// wiped. Reloading the page, or another tab, in the same run keeps it.

// Where the id of the session the saved game belongs to is kept.
export const SESSION_STORAGE_KEY = 'gameSession';

// Everything that makes up a saved game. Add a key here when a new service
// saves part of the player's game.
export const SAVED_GAME_KEYS = [PROGRESS_STORAGE_KEY, JOURNAL_STORAGE_KEY, LETTER_STORAGE_KEY] as const;

// Call once, before anything reads the saved game (main.tsx does). Returns
// true if the saved game was wiped for a new session. If localStorage can't be
// used, nothing is wiped and the game carries on.
export function startGameSession(
  sessionId: string = __GAME_SESSION_ID__,
  storage: Storage = localStorage,
): boolean {
  try {
    if (storage.getItem(SESSION_STORAGE_KEY) === sessionId) return false;

    for (const key of SAVED_GAME_KEYS) storage.removeItem(key);
    storage.setItem(SESSION_STORAGE_KEY, sessionId);
    return true;
  } catch {
    return false;
  }
}
