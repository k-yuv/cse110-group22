// Talks to the interview route on the backend (see backend/openapi.yaml and
// internal-docs/Interview-Level.md). The interview's content lives in
// backend/seed/interviews.json.

// The interview the Interviews activity shows.
export const INTERVIEW_ID = 'big-drug-ceo';

// A follow-up the player can ask after a question, and the reply.
export interface InterviewChoice {
  id: string;
  label: string;
  answer: string;
}

export interface InterviewQuestion {
  id: string;
  label: string;
  answer: string;
  // The story evidence (see Journal/storyEvidence.ts) that Add to Journal saves.
  evidenceId: string;
  // Follow-ups. The player can ask at most one. May be empty.
  choices: InterviewChoice[];
}

export interface Interview {
  id: string;
  questions: InterviewQuestion[];
}

export async function getInterview(id: string = INTERVIEW_ID): Promise<Interview> {
  const response = await fetch(`/api/interviews/${encodeURIComponent(id)}`);

  if (!response.ok) {
    throw new Error('Failed to fetch interview');
  }

  return response.json();
}
