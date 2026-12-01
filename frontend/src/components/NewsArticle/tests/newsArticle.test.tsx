import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { ROUTES } from '../../../routes';
import { BACK_BUTTON_LABEL } from '../../Back-Button/backButtonView';
import { GO_BACK_LABEL, STAY_LABEL } from '../../Back-Confirmation/backConfirmationContent';
import NewsArticle from '../newsArticleView';
import { ACTIVITY_NAME, HINT_TEXT, SUBMIT_LABEL, TODO_TEXT } from '../newsArticleContent';
import { getArticleActivity, submitHighlights } from '../../../services/articles';
import { FALSE_IDS } from './fakeArticleService';
import { CLOSE_LABEL, DIALOG_LABEL, OPEN_LABEL } from '../../Journal/journalContent';

// Tests can't draw the canvas (see internal-docs/Konva-Testing.md), so the
// Konva parts render nothing here. Highlighting is tested through the model
// in newsArticleModel.test.tsx; these tests cover the HTML around the canvas.
vi.mock('react-konva', () => ({
  Stage: () => null,
  Layer: () => null,
  Group: () => null,
  Rect: () => null,
  Text: () => null,
  Line: () => null,
  Image: () => null,
}));

// A fake article backend (see fakeArticleService.ts).
vi.mock('../../../services/articles', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/articles')>();
  const fake = await import('./fakeArticleService');
  return {
    ...actual,
    getArticleActivity: vi.fn(fake.fakeGetArticleActivity),
    submitHighlights: vi.fn(fake.fakeSubmitHighlights),
  };
});

function renderNewsArticle() {
  render(
    <MemoryRouter initialEntries={[ROUTES.onlineArticle]}>
      <Routes>
        <Route path={ROUTES.onlineArticle} element={<NewsArticle />} />
        <Route path={ROUTES.desk} element={<p>Desk</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('NewsArticle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the to-do heading', async () => {
    renderNewsArticle();

    expect(await screen.findByRole('heading', { name: TODO_TEXT })).toBeInTheDocument();
  });

  it('has the settings button', async () => {
    renderNewsArticle();

    expect(await screen.findByRole('button', { name: 'Open settings' })).toBeInTheDocument();
  });

  it('opens the hint from the hint button', async () => {
    const user = userEvent.setup();
    renderNewsArticle();

    await user.click(await screen.findByRole('button', { name: 'Open hint' }));

    expect(screen.getByRole('dialog', { name: 'Hint' })).toHaveTextContent(HINT_TEXT);
  });

  it('has the journal in the corner, which opens and closes', async () => {
    const user = userEvent.setup();
    renderNewsArticle();

    await user.click(await screen.findByRole('button', { name: OPEN_LABEL }));
    expect(screen.getByRole('dialog', { name: DIALOG_LABEL })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: CLOSE_LABEL }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the fail message when nothing is highlighted and the player submits', async () => {
    const user = userEvent.setup();
    renderNewsArticle();

    await user.click(await screen.findByRole('button', { name: SUBMIT_LABEL }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      `You found 0 of ${FALSE_IDS.length} false sentences.`,
    );
  });

  it('shows an error if the highlights cannot be checked', async () => {
    const user = userEvent.setup();
    vi.mocked(submitHighlights).mockRejectedValueOnce(new Error('offline'));
    renderNewsArticle();

    await user.click(await screen.findByRole('button', { name: SUBMIT_LABEL }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not check your highlights');
    expect(screen.getByRole('button', { name: SUBMIT_LABEL })).toBeEnabled();
  });

  it('shows an error and no Submit button if the article fails to load', async () => {
    vi.mocked(getArticleActivity).mockRejectedValueOnce(new Error('offline'));
    renderNewsArticle();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: SUBMIT_LABEL })).not.toBeInTheDocument();
  });

  describe('back button', () => {
    it('asks before leaving, naming the activity', async () => {
      const user = userEvent.setup();
      renderNewsArticle();

      await user.click(await screen.findByRole('button', { name: BACK_BUTTON_LABEL }));

      expect(screen.getByRole('alertdialog')).toHaveTextContent(ACTIVITY_NAME);
      expect(screen.queryByText('Desk')).not.toBeInTheDocument();
    });

    it('Go Back goes to the desk', async () => {
      const user = userEvent.setup();
      renderNewsArticle();

      await user.click(await screen.findByRole('button', { name: BACK_BUTTON_LABEL }));
      await user.click(screen.getByRole('button', { name: GO_BACK_LABEL }));

      expect(screen.getByText('Desk')).toBeInTheDocument();
    });

    it('Stay keeps the player on the article', async () => {
      const user = userEvent.setup();
      renderNewsArticle();

      await user.click(await screen.findByRole('button', { name: BACK_BUTTON_LABEL }));
      await user.click(screen.getByRole('button', { name: STAY_LABEL }));

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: TODO_TEXT })).toBeInTheDocument();
    });

    it('Escape closes it like Stay', async () => {
      const user = userEvent.setup();
      renderNewsArticle();

      await user.click(await screen.findByRole('button', { name: BACK_BUTTON_LABEL }));
      await user.keyboard('{Escape}');

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      expect(screen.queryByText('Desk')).not.toBeInTheDocument();
    });
  });
});
