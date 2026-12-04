import type { InterviewChoice, InterviewQuestion } from '../../services/interviews';

export type { InterviewChoice, InterviewQuestion };

export interface InterviewState {
  questions: readonly InterviewQuestion[];
  question?: InterviewQuestion;
  choice?: InterviewChoice;
}

// Tracks which questions are left and what the player has picked. The
// questions come from the backend (see services/interviews.ts).
export class InterviewModel {
  private remainingQuestions: InterviewQuestion[];
  private selectedQuestionId: string | undefined;
  private selectedChoiceId: string | undefined;

  constructor(questions: readonly InterviewQuestion[] = []) {
    this.remainingQuestions = [...questions];
  }

  getState(): InterviewState {
    const question = this.remainingQuestions.find((item) => item.id === this.selectedQuestionId);
    const choice = question?.choices.find((item) => item.id === this.selectedChoiceId);

    return {
      questions: this.remainingQuestions,
      question,
      choice,
    };
  }

  selectQuestion(id: string): void {
    if (!this.remainingQuestions.some((question) => question.id === id)) return;
    this.selectedQuestionId = id;
    this.selectedChoiceId = undefined;
  }

  selectChoice(id: string): void {
    const question = this.remainingQuestions.find((item) => item.id === this.selectedQuestionId);
    if (!question?.choices.some((choice) => choice.id === id)) return;
    this.selectedChoiceId = id;
  }

  completeCurrentQuestion(): void {
    if (!this.selectedQuestionId) return;
    this.remainingQuestions = this.remainingQuestions.filter(
      (question) => question.id !== this.selectedQuestionId,
    );
    this.selectedQuestionId = undefined;
    this.selectedChoiceId = undefined;
  }
}
