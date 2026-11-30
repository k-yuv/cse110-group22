import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getArticleActivity, ONLINE_ARTICLE_ID, submitHighlights } from '../articles';

const fetchMock = vi.fn();

function respond(body: unknown, ok = true) {
  fetchMock.mockResolvedValueOnce({ ok, json: async () => body });
}

const ARTICLE = {
  id: 'catnip-study',
  transcript: { text: 'The study.' },
  segments: [{ id: 's1', text: 'One sentence.' }],
};

describe('articles service', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  describe('getArticleActivity', () => {
    it('gets the Online Articles article from the backend by default', async () => {
      respond(ARTICLE);

      expect(await getArticleActivity()).toEqual(ARTICLE);
      expect(fetchMock).toHaveBeenCalledWith(`/api/online-articles/${ONLINE_ARTICLE_ID}`);
    });

    it('gets the article with the given id, escaped in the URL', async () => {
      respond(ARTICLE);

      await getArticleActivity('a/b c');

      expect(fetchMock).toHaveBeenCalledWith('/api/online-articles/a%2Fb%20c');
    });

    it('throws when the backend responds with an error', async () => {
      respond({ error: 'Article not found' }, false);

      await expect(getArticleActivity()).rejects.toThrow();
    });
  });

  describe('submitHighlights', () => {
    it('posts the highlighted sentence ids and returns the result', async () => {
      const result = { passed: true, correctCount: 2, missedCount: 0, extraCount: 0, evidenceIds: ['ev-1'] };
      respond(result);

      expect(await submitHighlights('catnip-study', ['s2', 's4'])).toEqual(result);
      expect(fetchMock).toHaveBeenCalledWith('/api/online-articles/catnip-study/answers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ highlightedIds: ['s2', 's4'] }),
      });
    });

    it('escapes the id in the URL', async () => {
      respond({ passed: false, correctCount: 0, missedCount: 1, extraCount: 0 });

      await submitHighlights('a/b c', []);

      expect(fetchMock.mock.calls[0][0]).toBe('/api/online-articles/a%2Fb%20c/answers');
    });

    it('throws when the backend responds with an error', async () => {
      respond({ error: 'Internal server error' }, false);

      await expect(submitHighlights('catnip-study', ['s1'])).rejects.toThrow();
    });
  });
});
