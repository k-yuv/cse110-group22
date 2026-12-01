import type { ReactNode } from 'react';
import { forwardRef, useImperativeHandle } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import Interview, { HINT_TEXT, LOADING_TEXT, RETRY_LABEL } from '../InterviewView';
import { INTERVIEW_QUESTIONS } from './fakeInterviewService';
import { getInterview } from '../../../services/interviews';
import * as progress from '../../../services/progress';
import { addEvidence } from '../../NewsArticle/journalAdapter';
import { ADD_EVIDENCE_ERROR, LOAD_ERROR } from '../interviewScreenModel';
import { ALL_STORY_EVIDENCE } from '../../Journal/storyEvidence';
import { BACK_BUTTON_LABEL } from '../../Back-Button/backButtonView';
import { GO_BACK_LABEL, STAY_LABEL } from '../../Back-Confirmation/backConfirmationContent';

vi.mock('react-konva', () => {
  const Group = forwardRef<
    { to: () => { destroy: () => void } },
    { children?: ReactNode; onClick?: () => void }
  >(({ children, onClick }, ref) => {
    useImperativeHandle(ref, () => ({
      to: () => ({ destroy: vi.fn() }),
    }));
    return <div onClick={onClick}>{children}</div>;
  });

  return {
    Stage: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    Layer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    Group,
    Line: () => null,
    Rect: () => null,
    Text: ({ text }: { text: string }) => <span>{text}</span>,
  };
});

vi.mock('../../TitleScreen/titleButton', () => ({
  default: ({
    text,
    y,
    height,
    onClick,
  }: {
    text: string;
    y: number;
    height: number;
    onClick?: () => void;
  }) => (
    <button type="button" data-y={y} data-height={height} onClick={onClick}>{text}</button>
  ),
}));

vi.mock('../../SettingsButton/SettingsButton', () => ({
  default: () => null,
}));

vi.mock('../../URLImage/URLImage', () => ({
  URLImage: () => null,
}));

vi.mock('../../../services/progress', () => ({
  completeActivity: vi.fn(),
}));

vi.mock('../../NewsArticle/journalAdapter', () => ({ addEvidence: vi.fn() }));

// A fake interview backend (see fakeInterviewService.ts), except a single test
// can make it fail with mockRejectedValueOnce.
vi.mock('../../../services/interviews', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/interviews')>();
  const fake = await import('./fakeInterviewService');
  return { ...actual, getInterview: vi.fn(fake.fakeGetInterview) };
});

const OPENING_PROMPT = 'Let\'s interview the CEO of Big Drug Inc! Select a question to ask.';

// The questions show once the interview has loaded.
function findQuestion(index: number) {
  return screen.findByRole('button', { name: INTERVIEW_QUESTIONS[index].label });
}

function renderInterview() {
  return render(
    <MemoryRouter initialEntries={['/interview']}>
      <Routes>
        <Route path="/interview" element={<Interview />} />
        <Route path="/desk" element={<p>Desk view</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Interview view', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(progress.completeActivity).mockResolvedValue(['interviews']);
    vi.mocked(addEvidence).mockResolvedValue(true);
  });

  it('opens the hint from the hint button', async () => {
    const user = userEvent.setup();
    renderInterview();

    await user.click(await screen.findByRole('button', { name: 'Open hint' }));

    expect(screen.getByRole('dialog', { name: 'Hint' })).toHaveTextContent(HINT_TEXT);
  });

  it('shows a loading message, then the questions from the backend', async () => {
    renderInterview();

    expect(screen.getByText(LOADING_TEXT)).toBeInTheDocument();
    expect(screen.queryByText('Finish Interview')).not.toBeInTheDocument();

    expect(await findQuestion(0)).toBeInTheDocument();
    expect(screen.queryByText(LOADING_TEXT)).not.toBeInTheDocument();
    expect(getInterview).toHaveBeenCalledTimes(1);
  });

  it('shows an error with Try again if the interview cannot load, which loads it', async () => {
    vi.mocked(getInterview).mockRejectedValueOnce(new Error('offline'));
    const user = userEvent.setup();
    renderInterview();

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_ERROR);
    expect(screen.queryByText(OPENING_PROMPT)).not.toBeInTheDocument();
    expect(screen.queryByText('Finish Interview')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: RETRY_LABEL }));

    expect(await findQuestion(0)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: RETRY_LABEL })).not.toBeInTheDocument();
  });

  it('shows the opening prompt and all questions', async () => {
    renderInterview();

    expect(await screen.findByText(OPENING_PROMPT)).toBeInTheDocument();
    for (const question of INTERVIEW_QUESTIONS) {
      expect(screen.getByRole('button', { name: question.label })).toBeInTheDocument();
    }

    const buttons = INTERVIEW_QUESTIONS.map((question) =>
      screen.getByRole('button', { name: question.label }),
    );
    const bounds = buttons.map((button) => {
      const top = Number(button.getAttribute('data-y'));
      return { top, bottom: top + Number(button.getAttribute('data-height')) };
    });

    expect(bounds.at(-1)?.bottom).toBeLessThan(622);
    for (let index = 1; index < bounds.length; index += 1) {
      expect(bounds[index].top - bounds[index - 1].bottom).toBeGreaterThanOrEqual(12);
    }
  });

  it('confirms before returning to the desk', async () => {
    const user = userEvent.setup();
    renderInterview();
    await findQuestion(0);

    await user.click(screen.getByRole('button', { name: BACK_BUTTON_LABEL }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('You will lose all your progress on the interview');

    await user.click(screen.getByRole('button', { name: STAY_LABEL }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByText('Let\'s interview the CEO of Big Drug Inc! Select a question to ask.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: BACK_BUTTON_LABEL }));
    await user.click(screen.getByRole('button', { name: GO_BACK_LABEL }));

    expect(await screen.findByText('Desk view')).toBeInTheDocument();
  });

  it('shows the CEO safety claim and follow-up after the question is selected', async () => {
    const user = userEvent.setup();
    renderInterview();

    await user.click(await findQuestion(0));

    expect(screen.getByText('Our catnip is perfectly safe.')).toBeInTheDocument();
    expect(screen.getByText('Choose your follow-up wisely! You can only ask one.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: INTERVIEW_QUESTIONS[0].choices[0].label })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: INTERVIEW_QUESTIONS[0].choices[1].label })).toBeInTheDocument();
  });

  it('shows the selected follow-up answer and returns to the list after Add to Journal', async () => {
    const user = userEvent.setup();
    renderInterview();

    await user.click(await findQuestion(0));
    await user.click(screen.getByRole('button', { name: INTERVIEW_QUESTIONS[0].choices[0].label }));

    expect(screen.getByText("I haven't shared any data to support that claim.")).toBeInTheDocument();
    expect(screen.queryByText('Choose your follow-up wisely! You can only ask one.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add to Journal' }));

    expect(screen.getByText('Let\'s interview the CEO of Big Drug Inc! Select a question to ask.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: INTERVIEW_QUESTIONS[0].label })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: INTERVIEW_QUESTIONS[1].label })).toBeInTheDocument();
  });

  it('returns to the desk and marks the interview complete', async () => {
    const user = userEvent.setup();
    renderInterview();
    await findQuestion(0);

    for (const question of INTERVIEW_QUESTIONS) {
      await user.click(screen.getByRole('button', { name: question.label }));
      if (question.choices.length > 0) {
        await user.click(screen.getByRole('button', { name: question.choices[0].label }));
      }
      await user.click(screen.getByRole('button', { name: 'Add to Journal' }));
    }

    await user.click(screen.getByRole('button', { name: 'Finish Interview' }));

    expect(progress.completeActivity).toHaveBeenCalledWith('interviews');
    expect(await screen.findByText('Desk view')).toBeInTheDocument();
  });

  it('gives every question in the fake interview evidence that exists in the story evidence', () => {
    const ids = new Set(ALL_STORY_EVIDENCE.map((item) => item.id));
    for (const question of INTERVIEW_QUESTIONS) {
      expect(ids.has(question.evidenceId)).toBe(true);
    }
  });

  it("adds the question's evidence to the journal on Add to Journal", async () => {
    const user = userEvent.setup();
    renderInterview();

    await user.click(await findQuestion(1));
    await user.click(screen.getByRole('button', { name: INTERVIEW_QUESTIONS[1].choices[0].label }));
    await user.click(screen.getByRole('button', { name: 'Add to Journal' }));

    expect(addEvidence).toHaveBeenCalledWith('ev-ceo-values');
  });

  it('keeps the question open and shows an error if the evidence cannot be saved', async () => {
    vi.mocked(addEvidence).mockResolvedValueOnce(false);
    const user = userEvent.setup();
    renderInterview();

    await user.click(await findQuestion(2));
    await user.click(screen.getByRole('button', { name: 'Add to Journal' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(ADD_EVIDENCE_ERROR);
    expect(screen.getByText(INTERVIEW_QUESTIONS[2].answer)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add to Journal' })).toBeInTheDocument();
  });
});
