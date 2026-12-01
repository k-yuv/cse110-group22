// Talks to the Online Articles routes on the backend (see backend/openapi.yaml
// and internal-docs/Online-Articles.md). The backend never says which
// sentences are false: the highlights are sent on submit, and the backend
// only says how many were right, and on a pass, which evidence was found.

// The article the Online Articles activity shows. Its content lives in
// backend/seed/onlineArticles.json.
export const ONLINE_ARTICLE_ID = 'catnip-study';

// The trusted source shown on the left (the research study). Everything here
// is true.
export interface Transcript {
  text: string;
}

// The player highlights whole sentences.
export interface ArticleSegment {
  id: string;
  text: string;
}

export interface ArticleActivity {
  id: string;
  transcript: Transcript;
  segments: ArticleSegment[];
}

export interface HighlightResult {
  passed: boolean;
  // False sentences highlighted, false sentences missed, and true sentences
  // highlighted.
  correctCount: number;
  missedCount: number;
  extraCount: number;
  // Only on a pass: the story evidence (see Journal/storyEvidence.ts) the
  // player adds to the journal.
  evidenceIds?: string[];
}

export async function getArticleActivity(id: string = ONLINE_ARTICLE_ID): Promise<ArticleActivity> {
  const response = await fetch(`/api/online-articles/${encodeURIComponent(id)}`);

  if (!response.ok) {
    throw new Error('Failed to fetch article');
  }

  return response.json();
}

// Sends the ids of every highlighted sentence to be graded.
export async function submitHighlights(id: string, highlightedIds: string[]): Promise<HighlightResult> {
  const response = await fetch(`/api/online-articles/${encodeURIComponent(id)}/answers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ highlightedIds }),
  });

  if (!response.ok) {
    throw new Error('Failed to submit highlights');
  }

  return response.json();
}
