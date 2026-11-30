import type { ArticleActivity, HighlightResult } from '../../../services/articles';

// Stands in for the Online Articles backend in component tests, which can't
// reach the real one. Tests mock services/articles with these (see
// newsArticleModel.test.tsx). The backend's own grading is tested in
// backend/src/features/onlineArticles/tests/onlineArticles.test.ts.

export const FAKE_ARTICLE: ArticleActivity = {
  id: 'fake-article',
  transcript: { text: 'The trusted study. Everything in it is true.' },
  segments: [
    { id: 's1', text: 'A true sentence.' },
    { id: 's2', text: 'A false sentence.' },
    { id: 's3', text: 'Another true sentence.' },
    { id: 's4', text: 'Another false sentence.' },
  ],
};

export const FALSE_IDS = ['s2', 's4'];

// Real story evidence ids, so the Journal can show them.
export const EVIDENCE_IDS = ['ev-cnn-article', 'ev-ucc-study'];

export async function fakeGetArticleActivity(): Promise<ArticleActivity> {
  return FAKE_ARTICLE;
}

// Grades like the backend: a pass needs every false sentence and nothing else.
export async function fakeSubmitHighlights(_id: string, highlightedIds: string[]): Promise<HighlightResult> {
  const highlighted = [...new Set(highlightedIds)];
  const correctCount = highlighted.filter((id) => FALSE_IDS.includes(id)).length;
  const missedCount = FALSE_IDS.length - correctCount;
  const extraCount = highlighted.length - correctCount;
  const passed = missedCount === 0 && extraCount === 0;

  return passed
    ? { passed, correctCount, missedCount, extraCount, evidenceIds: EVIDENCE_IDS }
    : { passed, correctCount, missedCount, extraCount };
}
