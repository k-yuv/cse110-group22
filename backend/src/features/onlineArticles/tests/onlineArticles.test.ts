import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import app from '../../../app';
import type { StoredOnlineArticle } from '../../../app';
import { gradeHighlights } from '../onlineArticles.service';

// During tests, articles are read from backend/data/test/onlineArticles.json
// (DATA_DIR is set in vitest.config.mts). Each route test starts with the articles below.
const ARTICLES_FILE = path.join(process.env.DATA_DIR!, 'onlineArticles.json');

const ARTICLES: StoredOnlineArticle[] = [
  {
    id: 'a1',
    transcript: { text: 'The trusted source.' },
    segments: [
      { id: 's1', text: 'True one.' },
      { id: 's2', text: 'False one.' },
      { id: 's3', text: 'True two.' },
      { id: 's4', text: 'False two.' },
    ],
    falseSegmentIds: ['s2', 's4'],
    evidenceIds: ['ev-1', 'ev-2'],
  },
  {
    id: 'a2',
    transcript: { text: 'Another source.' },
    segments: [{ id: 'x1', text: 'Only sentence.' }],
    falseSegmentIds: ['x1'],
    evidenceIds: ['ev-3'],
  },
];

async function writeArticlesFile(contents: string) {
  await fs.mkdir(path.dirname(ARTICLES_FILE), { recursive: true });
  await fs.writeFile(ARTICLES_FILE, contents);
}

function submit(id: string, body: unknown) {
  return request(app).post(`/api/online-articles/${id}/answers`).send(body as object);
}

describe('gradeHighlights', () => {
  const FALSE_IDS = ['s2', 's4'];

  it.each([
    { name: 'exact', highlighted: ['s2', 's4'], expected: { passed: true, correctCount: 2, missedCount: 0, extraCount: 0 } },
    { name: 'exact, in another order', highlighted: ['s4', 's2'], expected: { passed: true, correctCount: 2, missedCount: 0, extraCount: 0 } },
    { name: 'partial', highlighted: ['s2'], expected: { passed: false, correctCount: 1, missedCount: 1, extraCount: 0 } },
    { name: 'extra', highlighted: ['s2', 's4', 's1'], expected: { passed: false, correctCount: 2, missedCount: 0, extraCount: 1 } },
    { name: 'empty', highlighted: [], expected: { passed: false, correctCount: 0, missedCount: 2, extraCount: 0 } },
    { name: 'every sentence', highlighted: ['s1', 's2', 's3', 's4'], expected: { passed: false, correctCount: 2, missedCount: 0, extraCount: 2 } },
    { name: 'unknown ids', highlighted: ['nope'], expected: { passed: false, correctCount: 0, missedCount: 2, extraCount: 1 } },
  ])('grades $name highlights', ({ highlighted, expected }) => {
    expect(gradeHighlights(highlighted, FALSE_IDS)).toEqual(expected);
  });

  it('counts a sentence highlighted twice once', () => {
    expect(gradeHighlights(['s2', 's2', 's4'], FALSE_IDS)).toEqual({
      passed: true,
      correctCount: 2,
      missedCount: 0,
      extraCount: 0,
    });
    expect(gradeHighlights(['s1', 's1'], FALSE_IDS).extraCount).toBe(1);
  });
});

describe('/api/online-articles', () => {
  beforeEach(async () => {
    await writeArticlesFile(JSON.stringify(ARTICLES));
  });

  describe('GET /api/online-articles/:id', () => {
    it('returns the transcript and sentences of the article with that id', async () => {
      const response = await request(app).get('/api/online-articles/a1');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: 'a1',
        transcript: ARTICLES[0].transcript,
        segments: ARTICLES[0].segments,
      });
    });

    it('never sends the false sentences or the evidence', async () => {
      const response = await request(app).get('/api/online-articles/a2');

      expect(Object.keys(response.body).sort()).toEqual(['id', 'segments', 'transcript']);
    });

    it('responds with 404 for an unknown id', async () => {
      const response = await request(app).get('/api/online-articles/nope');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: 'Article not found' });
    });

    it('responds with 404 when the articles file does not exist yet', async () => {
      await fs.rm(ARTICLES_FILE);

      const response = await request(app).get('/api/online-articles/a1');

      expect(response.status).toBe(404);
    });

    it('responds with 500 when the articles file cannot be read', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      await writeArticlesFile('this is not JSON');

      const response = await request(app).get('/api/online-articles/a1');

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: 'Internal server error' });
    });
  });

  describe('POST /api/online-articles/:id/answers', () => {
    it('passes exactly the false sentences and sends the evidence', async () => {
      const response = await submit('a1', { highlightedIds: ['s2', 's4'] });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        passed: true,
        correctCount: 2,
        missedCount: 0,
        extraCount: 0,
        evidenceIds: ['ev-1', 'ev-2'],
      });
    });

    it('fails a wrong answer with counts only, never the evidence', async () => {
      const response = await submit('a1', { highlightedIds: ['s2', 's1'] });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ passed: false, correctCount: 1, missedCount: 1, extraCount: 1 });
    });

    it('fails when nothing is highlighted', async () => {
      const response = await submit('a1', { highlightedIds: [] });

      expect(response.body).toEqual({ passed: false, correctCount: 0, missedCount: 2, extraCount: 0 });
    });

    it('grades against the article with that id', async () => {
      expect((await submit('a2', { highlightedIds: ['x1'] })).body.passed).toBe(true);
      expect((await submit('a2', { highlightedIds: ['s2', 's4'] })).body.passed).toBe(false);
    });

    it('does not change the articles file', async () => {
      await submit('a1', { highlightedIds: ['s2', 's4'] });

      expect(JSON.parse(await fs.readFile(ARTICLES_FILE, 'utf8'))).toEqual(ARTICLES);
    });

    it('responds with 404 for an unknown id', async () => {
      const response = await submit('nope', { highlightedIds: ['s2'] });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: 'Article not found' });
    });

    it('responds with 500 when the articles file cannot be read', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      await writeArticlesFile('this is not JSON');

      const response = await submit('a1', { highlightedIds: ['s2'] });

      expect(response.status).toBe(500);
      expect(response.body).toEqual({ error: 'Internal server error' });
    });

    it.each([
      ['no highlightedIds field', {}],
      ['highlightedIds that is a string', { highlightedIds: 's2' }],
      ['an id that is not a string', { highlightedIds: [2] }],
      ['an empty id', { highlightedIds: [''] }],
      ['too many ids', { highlightedIds: Array.from({ length: 51 }, (_, i) => `s${i}`) }],
      ['fields that are not in the spec', { highlightedIds: [], passed: true }],
    ])('rejects a body with %s', async (_label, body) => {
      const response = await submit('a1', body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: expect.any(String) });
    });

    it('rejects a request with no body', async () => {
      const response = await request(app).post('/api/online-articles/a1/answers');

      expect(response.status).toBe(415);
    });

    it('responds with 405 for a method the spec does not allow', async () => {
      const response = await request(app).delete('/api/online-articles/a1/answers');

      expect(response.status).toBe(405);
    });
  });
});

// The frontend draws and grades from this file, so check every article in it
// can be passed and doesn't send the player anything broken.
describe('seed/onlineArticles.json', () => {
  async function readSeed(): Promise<StoredOnlineArticle[]> {
    return JSON.parse(await fs.readFile(path.join(__dirname, '../../../../seed/onlineArticles.json'), 'utf8'));
  }

  it('has the article the frontend asks for', async () => {
    expect((await readSeed()).map((a) => a.id)).toContain('catnip-study');
  });

  it('only marks sentences that exist as false, with at least one false and one true sentence', async () => {
    for (const article of await readSeed()) {
      const segmentIds = article.segments.map((s) => s.id);
      expect(new Set(segmentIds).size).toBe(segmentIds.length);
      expect(article.falseSegmentIds.length).toBeGreaterThan(0);
      expect(article.falseSegmentIds.length).toBeLessThan(segmentIds.length);
      for (const id of article.falseSegmentIds) expect(segmentIds).toContain(id);
      expect(article.evidenceIds.length).toBeGreaterThan(0);
    }
  });
});
