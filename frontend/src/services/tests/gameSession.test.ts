import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SAVED_GAME_KEYS, SESSION_STORAGE_KEY, startGameSession } from '../gameSession';
import { completeActivity, getProgress } from '../progress';
import { addEvidence, getEvidence } from '../journal';
import { hasSeenLetter, markLetterSeen } from '../letter';

const EVIDENCE = { id: 'ev-1', toolName: 'Tool', toolDescription: 'Description', iconPath: '/icon.png' };

// Plays a little: finishes an activity, collects evidence, reads the letter.
async function saveSomeGame() {
  await completeActivity('articles');
  await addEvidence(EVIDENCE);
  markLetterSeen();
}

describe('startGameSession', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('wipes the saved game when the frontend has restarted (a new session id)', async () => {
    startGameSession('run-1');
    await saveSomeGame();

    expect(startGameSession('run-2')).toBe(true);

    expect(await getProgress()).toEqual([]);
    expect(await getEvidence()).toEqual([]);
    expect(hasSeenLetter()).toBe(false);
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBe('run-2');
  });

  it('keeps the saved game on a page reload in the same run (the same session id)', async () => {
    startGameSession('run-1');
    await saveSomeGame();

    expect(startGameSession('run-1')).toBe(false);

    expect(await getProgress()).toEqual(['articles']);
    expect(await getEvidence()).toEqual([EVIDENCE]);
    expect(hasSeenLetter()).toBe(true);
  });

  it('wipes a game saved before sessions existed', async () => {
    await saveSomeGame();

    expect(startGameSession('run-1')).toBe(true);

    expect(await getProgress()).toEqual([]);
  });

  it('wipes every part of the saved game and nothing else', () => {
    for (const key of SAVED_GAME_KEYS) localStorage.setItem(key, 'saved');
    localStorage.setItem('somethingElse', 'kept');

    startGameSession('run-1');

    for (const key of SAVED_GAME_KEYS) expect(localStorage.getItem(key)).toBeNull();
    expect(localStorage.getItem('somethingElse')).toBe('kept');
  });

  it('covers progress, the journal and the letter', () => {
    expect([...SAVED_GAME_KEYS].sort()).toEqual(['journal', 'letterSeen', 'progress']);
  });

  it('uses the id vite.config.ts gives the current run by default', () => {
    startGameSession();

    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBe(__GAME_SESSION_ID__);
    expect(__GAME_SESSION_ID__).toMatch(/^\d+$/);
  });

  it('carries on without wiping anything if localStorage cannot be used', () => {
    const broken = {
      getItem: vi.fn(() => {
        throw new Error('blocked');
      }),
      removeItem: vi.fn(),
      setItem: vi.fn(),
    } as unknown as Storage;

    expect(startGameSession('run-1', broken)).toBe(false);
    expect(broken.removeItem).not.toHaveBeenCalled();
  });
});
