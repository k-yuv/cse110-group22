import type { HighlightResult } from '../../services/articles';

// Highlights the sentence, or removes the highlight if it already has one.
export function toggleHighlight(highlightedIds: readonly string[], id: string): string[] {
  return highlightedIds.includes(id)
    ? highlightedIds.filter((highlighted) => highlighted !== id)
    : [...highlightedIds, id];
}

// What the player is told after submitting. Grading happens on the backend,
// which only sends counts, so a fail says how close the player was without
// giving away which sentences are wrong.
export function getResultMessage({ passed, correctCount, missedCount, extraCount }: HighlightResult): string {
  if (passed) return 'You found all the misinformation!';

  const found = `You found ${correctCount} of ${correctCount + missedCount} false sentences.`;
  return extraCount > 0 ? `${found} Some sentences you highlighted are true.` : found;
}
