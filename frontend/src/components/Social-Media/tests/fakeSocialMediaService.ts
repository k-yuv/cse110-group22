import type { SocialThought, SocialThoughtResult } from '../../../services/socialMedia';

// Stands in for the Social Media backend in component tests, which can't reach
// the real one. Tests mock services/socialMedia with these. Every post gets
// four made-up thoughts, the second of them correct. The real thoughts and the
// backend's checking are tested in
// backend/src/features/socialMedia/tests/socialMedia.test.ts.

export const correctId = (postId: string) => `${postId}-right`;
export const wrongIds = (postId: string) => [`${postId}-wrong-1`, `${postId}-wrong-2`, `${postId}-wrong-3`];
export const feedbackFor = (thoughtId: string) => `Feedback for ${thoughtId}.`;

export function fakeThoughts(postId: string): SocialThought[] {
  const [first, ...rest] = wrongIds(postId);
  return [first, correctId(postId), ...rest].map((id) => ({ id, text: `No. Thought ${id}.` }));
}

export async function fakeGetThoughts(_levelId: string, postId: string): Promise<SocialThought[]> {
  return fakeThoughts(postId);
}

// Like the backend, rejects a thought that isn't one of the post's (a 404).
export async function fakeSubmitThought(
  _levelId: string,
  postId: string,
  thoughtId: string,
): Promise<SocialThoughtResult> {
  if (!fakeThoughts(postId).some((thought) => thought.id === thoughtId)) {
    throw new Error('Thought not found');
  }
  return { correct: thoughtId === correctId(postId), feedback: feedbackFor(thoughtId) };
}
