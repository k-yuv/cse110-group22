import type { Interview, InterviewQuestion } from '../../../services/interviews';

// Stands in for the interview backend in component tests, which can't reach
// the real one. Tests mock services/interviews with fakeGetInterview. The
// questions are a copy of backend/seed/interviews.json, so the tests can check
// the real text; the backend test checks the seed itself.

export const INTERVIEW_QUESTIONS: readonly InterviewQuestion[] = [
  {
    id: 'q1',
    label: "How do you respond to concerns that Big Drug Inc.'s catnip may be unsafe?",
    answer: 'Our catnip is perfectly safe.',
    evidenceId: 'ev-ceo-pr-claims',
    choices: [
      {
        id: 'q1-1',
        label: 'What evidence supports that safety claim?',
        answer: "I haven't shared any data to support that claim.",
      },
      {
        id: 'q1-2',
        label: 'Without data, can you still say it is perfectly safe?',
        answer: 'Like I said before, our catnip is perfectly safe.',
      },
    ],
  },
  {
    id: 'q2',
    label: 'How does Big Drug Inc. define a good customer?',
    answer: 'Repeat customers are good customers.',
    evidenceId: 'ev-ceo-values',
    choices: [
      {
        id: 'q2-1',
        label: "Should customers' health come before repeat business?",
        answer: 'Big Drug Inc prides itself in good quality catnip.',
      },
    ],
  },
  {
    id: 'q3',
    label: 'Did you ask the journalist not to publish negative claims about Big Drug Inc.?',
    answer: 'I asked the journalist not to post bad claims about my company.',
    evidenceId: 'ev-ceo-request',
    choices: [],
  },
  {
    id: 'q4',
    label: "What can you tell us about Big Drug Inc.'s next catnip product?",
    answer: "We're working on a 'better' catnip, coming soon.",
    evidenceId: 'ev-ceo-deluxe-hint',
    choices: [],
  },
];

export const FAKE_INTERVIEW: Interview = { id: 'big-drug-ceo', questions: [...INTERVIEW_QUESTIONS] };

export async function fakeGetInterview(): Promise<Interview> {
  return FAKE_INTERVIEW;
}
