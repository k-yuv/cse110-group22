import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import app from '../../../app';
import type { Interview } from '../../../app';

// During tests, interviews are read from backend/data/test/interviews.json
// (DATA_DIR is set in vitest.config.mts). Each test starts with the interviews below.
const INTERVIEWS_FILE = path.join(process.env.DATA_DIR!, 'interviews.json');

const INTERVIEWS: Interview[] = [
  {
    id: 'i1',
    questions: [
      {
        id: 'q1',
        label: 'First question?',
        answer: 'First reply.',
        evidenceId: 'ev-1',
        choices: [
          { id: 'q1-1', label: 'Follow-up one?', answer: 'Follow-up reply one.' },
          { id: 'q1-2', label: 'Follow-up two?', answer: 'Follow-up reply two.' },
        ],
      },
      { id: 'q2', label: 'Second question?', answer: 'Second reply.', evidenceId: 'ev-2', choices: [] },
    ],
  },
  {
    id: 'i2',
    questions: [{ id: 'x1', label: 'Only question?', answer: 'Only reply.', evidenceId: 'ev-3', choices: [] }],
  },
];

async function writeInterviewsFile(contents: string) {
  await fs.mkdir(path.dirname(INTERVIEWS_FILE), { recursive: true });
  await fs.writeFile(INTERVIEWS_FILE, contents);
}

function getInterview(id: string) {
  return request(app).get(`/api/interviews/${id}`);
}

describe('GET /api/interviews/:id', () => {
  beforeEach(async () => {
    await writeInterviewsFile(JSON.stringify(INTERVIEWS));
  });

  it('returns the interview with that id: questions, replies, follow-ups and evidence', async () => {
    const response = await getInterview('i1');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(INTERVIEWS[0]);
  });

  it('picks the interview by id', async () => {
    const response = await getInterview('i2');

    expect(response.body).toEqual(INTERVIEWS[1]);
  });

  it('does not change the interviews file', async () => {
    await getInterview('i1');

    expect(JSON.parse(await fs.readFile(INTERVIEWS_FILE, 'utf8'))).toEqual(INTERVIEWS);
  });

  it('responds with 404 for an unknown id', async () => {
    const response = await getInterview('nope');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Interview not found' });
  });

  it('responds with 404 when the interviews file does not exist yet', async () => {
    await fs.rm(INTERVIEWS_FILE);

    const response = await getInterview('i1');

    expect(response.status).toBe(404);
  });

  it('responds with 500 when the interviews file cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await writeInterviewsFile('this is not JSON');

    const response = await getInterview('i1');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error' });
  });

  const question = INTERVIEWS[1].questions[0];
  it.each([
    ['has no questions', { id: 'i1', questions: [] }],
    ['has a question with no evidence', { id: 'i1', questions: [{ ...question, evidenceId: '' }] }],
    ['has a question with no reply', { id: 'i1', questions: [{ ...question, answer: undefined }] }],
    ['has a follow-up with no reply', {
      id: 'i1',
      questions: [{ ...question, choices: [{ id: 'c', label: 'Follow-up?' }] }],
    }],
    ['has fields that are not in the spec', { id: 'i1', questions: [{ ...question, correct: true }] }],
  ])('responds with 500 instead of sending an interview that %s', async (_label, saved) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await writeInterviewsFile(JSON.stringify([saved]));

    const response = await getInterview('i1');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({ error: 'Internal server error' });
  });

  it('responds with 405 for a method the spec does not allow', async () => {
    const response = await request(app).post('/api/interviews/i1').send({});

    expect(response.status).toBe(405);
  });
});

// The frontend asks for this interview, and the Journal needs every piece of
// its evidence, so check the real seed file.
describe('seed/interviews.json', () => {
  async function readSeed(): Promise<Interview[]> {
    return JSON.parse(await fs.readFile(path.join(__dirname, '../../../../seed/interviews.json'), 'utf8'));
  }

  it('has the CEO interview the frontend asks for', async () => {
    expect((await readSeed()).map((i) => i.id)).toContain('big-drug-ceo');
  });

  // Must match INTERVIEW_EVIDENCE_IDS in frontend/src/components/Journal/tests/journal.test.ts,
  // which checks the activities together give every piece of story evidence.
  it('gives the CEO evidence, one piece per question', async () => {
    const ceo = (await readSeed()).find((i) => i.id === 'big-drug-ceo')!;

    expect(ceo.questions.map((q) => q.evidenceId)).toEqual([
      'ev-ceo-pr-claims',
      'ev-ceo-values',
      'ev-ceo-request',
      'ev-ceo-deluxe-hint',
    ]);
  });

  it('uses unique question and follow-up ids, with at most two follow-ups per question', async () => {
    for (const interview of await readSeed()) {
      const ids = interview.questions.flatMap((q) => [q.id, ...q.choices.map((c) => c.id)]);
      expect(new Set(ids).size).toBe(ids.length);
      for (const q of interview.questions) expect(q.choices.length).toBeLessThanOrEqual(2);
    }
  });
});
