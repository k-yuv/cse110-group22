import type { HighlightResult, OnlineArticle, StoredOnlineArticle } from '../../app';
import { readJson } from '../../utils/jsonStore';

// Services hold the business rules and read/write the data files. They know
// nothing about HTTP: they return data or throw, and the controller decides the status.

const ONLINE_ARTICLES_FILE = 'onlineArticles.json';

async function findArticle(id: string): Promise<StoredOnlineArticle | undefined> {
  const articles = await readJson<StoredOnlineArticle[]>(ONLINE_ARTICLES_FILE, []);
  return articles.find((a) => a.id === id);
}

// Returns the article ready to send to the client, without which sentences are
// false or which evidence it unlocks. Null when no article has that id.
export async function getArticle(id: string): Promise<OnlineArticle | null> {
  const article = await findArticle(id);
  if (!article) {
    return null;
  }

  const { transcript, segments } = article;
  return { id, transcript, segments };
}

// The player passes only by highlighting every false sentence and nothing
// else, so highlighting the whole article doesn't work. Only counts are
// returned, so a failed attempt never reveals which sentences are false.
// Highlighting the same sentence twice counts once.
export function gradeHighlights(
  highlightedIds: readonly string[],
  falseSegmentIds: readonly string[]
): Omit<HighlightResult, 'evidenceIds'> {
  const highlighted = [...new Set(highlightedIds)];
  const correctCount = highlighted.filter((id) => falseSegmentIds.includes(id)).length;
  const missedCount = falseSegmentIds.length - correctCount;
  const extraCount = highlighted.length - correctCount;

  return { passed: missedCount === 0 && extraCount === 0, correctCount, missedCount, extraCount };
}

// Grades the player's highlights. On a pass, also returns the evidence the
// player adds to the journal. Null when no article has that id.
export async function checkHighlights(id: string, highlightedIds: string[]): Promise<HighlightResult | null> {
  const article = await findArticle(id);
  if (!article) {
    return null;
  }

  const graded = gradeHighlights(highlightedIds, article.falseSegmentIds);
  return graded.passed ? { ...graded, evidenceIds: article.evidenceIds } : graded;
}
