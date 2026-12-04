import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getInterview, INTERVIEW_ID } from '../interviews';

const fetchMock = vi.fn();

function respond(body: unknown, ok = true) {
  fetchMock.mockResolvedValueOnce({ ok, json: async () => body });
}

const INTERVIEW = {
  id: 'big-drug-ceo',
  questions: [{ id: 'q1', label: 'Question?', answer: 'Reply.', evidenceId: 'ev-1', choices: [] }],
};

describe('interviews service', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  it('gets the CEO interview from the backend by default', async () => {
    respond(INTERVIEW);

    expect(await getInterview()).toEqual(INTERVIEW);
    expect(fetchMock).toHaveBeenCalledWith(`/api/interviews/${INTERVIEW_ID}`);
    expect(INTERVIEW_ID).toBe('big-drug-ceo');
  });

  it('gets the interview with the given id, escaped in the URL', async () => {
    respond(INTERVIEW);

    await getInterview('a/b c');

    expect(fetchMock).toHaveBeenCalledWith('/api/interviews/a%2Fb%20c');
  });

  it('throws when the backend responds with an error', async () => {
    respond({ error: 'Interview not found' }, false);

    await expect(getInterview()).rejects.toThrow();
  });
});
