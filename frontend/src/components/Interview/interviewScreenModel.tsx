import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { completeActivity } from '../../services/progress';
import { ROUTES } from '../../routes';
import { getInterview } from '../../services/interviews';
import { InterviewController } from './InterviewController';
import { InterviewModel } from './InterviewModel';
import { useBackConfirmationModel } from '../Back-Confirmation/backConfirmationModel';
import { addEvidence } from '../NewsArticle/journalAdapter';

export const ADD_EVIDENCE_ERROR = 'Could not add evidence to journal';
export const LOAD_ERROR = 'Could not load the interview';

function getWindowSize() {
  return { width: window.innerWidth, height: window.innerHeight };
}

export function useInterviewModel() {
  const navigate = useNavigate();
  // Null until the interview's questions load from the backend.
  const [controller, setController] = useState<InterviewController | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // Bumped by Try again to load the interview again.
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [, refresh] = useState(0);
  const [size, setSize] = useState(getWindowSize);
  const [error, setError] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [adding, setAdding] = useState(false);
  const state = controller?.model.getState() ?? { questions: [] };

  // A response that arrives after the screen is closed is ignored.
  useEffect(() => {
    let current = true;
    getInterview()
      .then((interview) => {
        if (current) setController(new InterviewController(new InterviewModel(interview.questions)));
      })
      .catch(() => {
        if (!current) return;
        setLoadFailed(true);
        setError(LOAD_ERROR);
      });
    return () => {
      current = false;
    };
  }, [loadAttempt]);

  function retryLoad() {
    setLoadFailed(false);
    setError('');
    setLoadAttempt((attempt) => attempt + 1);
  }

  useEffect(() => {
    const handleResize = () => setSize(getWindowSize());
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  function update(action: (loaded: InterviewController) => void) {
    if (!controller) return;
    action(controller);
    refresh((value) => value + 1);
  }

  // Saves the current question's evidence, then removes the question. If the
  // save fails the question stays open so the player can try again.
  async function addToJournal() {
    const question = state.question;
    if (!question || adding) return;
    setError('');
    setAdding(true);

    try {
      if (await addEvidence(question.evidenceId)) {
        update((loaded) => loaded.completeCurrentQuestion());
      } else {
        setError(ADD_EVIDENCE_ERROR);
      }
    } finally {
      setAdding(false);
    }
  }

  async function finishInterview() {
    if (finishing) return;
    setError('');
    setFinishing(true);

    try {
      await completeActivity('interviews');
      navigate(ROUTES.desk);
    } catch {
      setError('Could not save interview progress');
    } finally {
      setFinishing(false);
    }
  }

  const { onBack, confirmation } = useBackConfirmationModel({
    onLeave: () => navigate(ROUTES.desk),
  });

  return {
    questions: state.questions,
    question: state.question,
    choice: state.choice,
    loading: !controller && !loadFailed,
    loadFailed,
    // Only once loaded: before that there are no questions, but nothing's been asked.
    complete: controller !== null && state.questions.length === 0,
    windowWidth: size.width,
    windowHeight: size.height,
    error,
    finishing,
    onSelectQuestion: (id: string) => update((loaded) => loaded.selectQuestion(id)),
    onSelectChoice: (id: string) => update((loaded) => loaded.selectChoice(id)),
    onRetryLoad: retryLoad,
    onAddToJournal: addToJournal,
    onFinishInterview: finishInterview,
    onBack,
    backConfirmation: confirmation,
  };
}
