import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getThoughts, submitThought } from '../socialMedia';

const fetchMock = vi.fn();

function respond(body: unknown, ok = true) {
  fetchMock.mockResolvedValueOnce({ ok, json: async () => body });
}

describe('socialMedia service', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  describe('getThoughts', () => {
    it("gets a post's thoughts from the backend", async () => {
      const thoughts = [
        { id: 'a', text: 'Yes. A.' },
        { id: 'b', text: 'No. B.' },
        { id: 'c', text: 'Yes. C.' },
        { id: 'd', text: 'No. D.' },
      ];
      respond(thoughts);

      expect(await getThoughts('catnip', 'catnip-influencer')).toEqual(thoughts);
      expect(fetchMock).toHaveBeenCalledWith('/api/social-media/catnip/posts/catnip-influencer/thoughts');
    });

    it('escapes the level and post ids in the URL', async () => {
      respond([]);

      await getThoughts('a/b', 'c d');

      expect(fetchMock).toHaveBeenCalledWith('/api/social-media/a%2Fb/posts/c%20d/thoughts');
    });

    it('throws when the backend responds with an error', async () => {
      respond({ error: 'Post not found' }, false);

      await expect(getThoughts('catnip', 'nope')).rejects.toThrow();
    });
  });

  describe('submitThought', () => {
    it('posts the picked thought and returns whether it was right, and why', async () => {
      respond({ correct: true, feedback: 'Right!' });

      expect(await submitThought('catnip', 'catnip-influencer', 'catnip-no-sponsored')).toEqual({
        correct: true,
        feedback: 'Right!',
      });
      expect(fetchMock).toHaveBeenCalledWith('/api/social-media/catnip/posts/catnip-influencer/answers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thoughtId: 'catnip-no-sponsored' }),
      });
    });

    it('escapes the level and post ids in the URL', async () => {
      respond({ correct: false, feedback: 'No.' });

      await submitThought('a/b', 'c d', 'x');

      expect(fetchMock.mock.calls[0][0]).toBe('/api/social-media/a%2Fb/posts/c%20d/answers');
    });

    it('throws when the backend responds with an error', async () => {
      respond({ error: 'Thought not found' }, false);

      await expect(submitThought('catnip', 'catnip-influencer', 'nope')).rejects.toThrow();
    });
  });
});
