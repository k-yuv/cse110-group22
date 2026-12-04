import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import app from '../../../app';
import type { StoredSocialPostThoughts } from '../../../app';

// During tests, thoughts are read from backend/data/test/socialMediaThoughts.json
// (DATA_DIR is set in vitest.config.mts). Each test starts with the posts below.
const THOUGHTS_FILE = path.join(process.env.DATA_DIR!, 'socialMediaThoughts.json');

function thought(id: string, correct = false) {
  return { id, text: `Text of ${id}.`, correct, feedback: `Feedback for ${id}.` };
}

const POSTS: StoredSocialPostThoughts[] = [
  { levelId: 'l1', postId: 'p1', thoughts: [thought('a'), thought('b', true), thought('c'), thought('d')] },
  { levelId: 'l1', postId: 'p2', thoughts: [thought('e', true), thought('f'), thought('g'), thought('h')] },
  // Same post id in another level: the level picks which one.
  { levelId: 'l2', postId: 'p1', thoughts: [thought('i'), thought('j'), thought('k'), thought('l', true)] },
];

async function writeThoughtsFile(contents: string) {
  await fs.mkdir(path.dirname(THOUGHTS_FILE), { recursive: true });
  await fs.writeFile(THOUGHTS_FILE, contents);
}

function getThoughts(levelId: string, postId: string) {
  return request(app).get(`/api/social-media/${levelId}/posts/${postId}/thoughts`);
}

function submit(levelId: string, postId: string, body: unknown) {
  return request(app).post(`/api/social-media/${levelId}/posts/${postId}/answers`).send(body as object);
}

describe('Social Media API', () => {
  beforeEach(async () => {
    await writeThoughtsFile(JSON.stringify(POSTS));
  });

  describe('GET /api/social-media/:levelId/posts/:postId/thoughts', () => {
    it('returns the four thoughts of that post in order, without the answer or feedback', async () => {
      const response = await getThoughts('l1', 'p2');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        { id: 'e', text: 'Text of e.' },
        { id: 'f', text: 'Text of f.' },
        { id: 'g', text: 'Text of g.' },
        { id: 'h', text: 'Text of h.' },
      ]);
    });

    it('picks the post from the right level', async () => {
      const response = await getThoughts('l2', 'p1');

      expect(response.body.map((t: { id: string }) => t.id)).toEqual(['i', 'j', 'k', 'l']);
    });

    it.each([
      ['an unknown post', 'l1', 'nope'],
      ['an unknown level', 'nope', 'p1'],
      ['a post from another level', 'l2', 'p2'],
    ])('responds with 404 for %s', async (_label, levelId, postId) => {
      const response = await getThoughts(levelId, postId);

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: 'Post not found' });
    });

    it('responds with 404 when the thoughts file does not exist yet', async () => {
      await fs.rm(THOUGHTS_FILE);

      const response = await getThoughts('l1', 'p1');

      expect(response.status).toBe(404);
    });

    it('responds with 500 when the thoughts file cannot be read', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      await writeThoughtsFile('this is not JSON');

      const response = await getThoughts('l1', 'p1');

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: 'Internal server error' });
    });

    it.each([
      ['has 3 thoughts', [thought('a'), thought('b', true), thought('c')]],
      ['has 5 thoughts', [thought('a'), thought('b', true), thought('c'), thought('d'), thought('e')]],
      ['has a thought with no text', [{ ...thought('a'), text: '' }, thought('b', true), thought('c'), thought('d')]],
    ])('responds with 500 instead of sending a post that %s', async (_label, thoughts) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      await writeThoughtsFile(JSON.stringify([{ levelId: 'l1', postId: 'p1', thoughts }]));

      const response = await getThoughts('l1', 'p1');

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: 'Internal server error' });
    });
  });

  describe('POST /api/social-media/:levelId/posts/:postId/answers', () => {
    it('says a correct thought is correct, with its feedback', async () => {
      const response = await submit('l1', 'p1', { thoughtId: 'b' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ correct: true, feedback: 'Feedback for b.' });
    });

    it('says a wrong thought is wrong, with its feedback', async () => {
      const response = await submit('l1', 'p1', { thoughtId: 'a' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ correct: false, feedback: 'Feedback for a.' });
    });

    it('checks against the post in the right level', async () => {
      expect((await submit('l2', 'p1', { thoughtId: 'l' })).body.correct).toBe(true);
      expect((await submit('l2', 'p1', { thoughtId: 'i' })).body.correct).toBe(false);
    });

    it('does not change the thoughts file', async () => {
      await submit('l1', 'p1', { thoughtId: 'b' });

      expect(JSON.parse(await fs.readFile(THOUGHTS_FILE, 'utf8'))).toEqual(POSTS);
    });

    it('responds with 404 for an unknown post', async () => {
      const response = await submit('l1', 'nope', { thoughtId: 'a' });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: 'Post not found' });
    });

    it("responds with 404 for a thought that isn't one of the post's", async () => {
      const response = await submit('l1', 'p1', { thoughtId: 'e' });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: 'Thought not found' });
    });

    it('responds with 500 when the thoughts file cannot be read', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      await writeThoughtsFile('this is not JSON');

      const response = await submit('l1', 'p1', { thoughtId: 'b' });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: 'Internal server error' });
    });

    it.each([
      ['no thoughtId field', {}],
      ['a thoughtId that is a number', { thoughtId: 1 }],
      ['an empty thoughtId', { thoughtId: '' }],
      ['an old-style choice position', { choice: 1 }],
      ['fields that are not in the spec', { thoughtId: 'b', correct: true }],
    ])('rejects a body with %s', async (_label, body) => {
      const response = await submit('l1', 'p1', body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: expect.any(String) });
    });

    it('rejects a request with no body', async () => {
      const response = await request(app).post('/api/social-media/l1/posts/p1/answers');

      expect(response.status).toBe(415);
    });

    it('responds with 405 for a method the spec does not allow', async () => {
      const response = await request(app).get('/api/social-media/l1/posts/p1/answers');

      expect(response.status).toBe(405);
    });
  });

  it('no longer serves the old chapter questions route', async () => {
    const response = await request(app).get('/api/chapters/1/questions/1');

    expect(response.status).toBe(404);
  });
});

// The frontend's catnip posts ask for these thoughts by post id, so check the
// real seed file has every post, each with a fair question.
describe('seed/socialMediaThoughts.json', () => {
  async function readSeed(): Promise<StoredSocialPostThoughts[]> {
    return JSON.parse(await fs.readFile(path.join(__dirname, '../../../../seed/socialMediaThoughts.json'), 'utf8'));
  }

  it("has thoughts for every one of the frontend's catnip posts", async () => {
    const postIds = (await readSeed()).filter((p) => p.levelId === 'catnip').map((p) => p.postId);

    expect(postIds).toEqual(['catnip-influencer', 'catnip-cnn-share', 'catnip-researcher']);
  });

  it('gives every post four thoughts with unique ids, exactly one correct, each with feedback', async () => {
    for (const post of await readSeed()) {
      expect(post.thoughts).toHaveLength(4);
      expect(new Set(post.thoughts.map((t) => t.id)).size).toBe(4);
      expect(post.thoughts.filter((t) => t.correct)).toHaveLength(1);
      for (const t of post.thoughts) {
        expect(t.text).toMatch(/^(Yes|No)\. /);
        expect(t.feedback.length).toBeGreaterThan(0);
      }
    }
  });
});
