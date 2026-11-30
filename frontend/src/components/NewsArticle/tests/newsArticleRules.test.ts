import { describe, it, expect } from 'vitest';
import { getResultMessage, toggleHighlight } from '../newsArticleRules';

describe('toggleHighlight', () => {
  it('adds a sentence that is not highlighted', () => {
    expect(toggleHighlight(['s1'], 's2')).toEqual(['s1', 's2']);
  });

  it('removes a sentence that is already highlighted', () => {
    expect(toggleHighlight(['s1', 's2'], 's1')).toEqual(['s2']);
  });

  it('does not change the array it was given', () => {
    const highlighted = ['s1'];
    toggleHighlight(highlighted, 's2');
    expect(highlighted).toEqual(['s1']);
  });
});

describe('getResultMessage', () => {
  it('says how many false sentences were found, and whether any true ones were highlighted', () => {
    const partial = getResultMessage({ passed: false, correctCount: 1, missedCount: 1, extraCount: 0 });
    const withExtra = getResultMessage({ passed: false, correctCount: 1, missedCount: 1, extraCount: 1 });

    expect(partial).toBe('You found 1 of 2 false sentences.');
    expect(withExtra).toContain('1 of 2');
    expect(withExtra).not.toBe(partial);
  });

  it('counts every false sentence when none were found', () => {
    expect(getResultMessage({ passed: false, correctCount: 0, missedCount: 3, extraCount: 0 })).toContain('0 of 3');
  });

  it('gives a different message when the player passes', () => {
    const passed = getResultMessage({ passed: true, correctCount: 2, missedCount: 0, extraCount: 0, evidenceIds: [] });
    const failed = getResultMessage({ passed: false, correctCount: 0, missedCount: 2, extraCount: 0 });

    expect(passed).not.toBe(failed);
    expect(passed).not.toContain('of 2');
  });
});
