import type { SocialThought, SocialThoughtResult, StoredSocialPostThoughts } from '../../app';
import { readJson } from '../../utils/jsonStore';

// Services hold the business rules and read/write the data files. They know
// nothing about HTTP: they return data or throw, and the controller decides the status.

const THOUGHTS_FILE = 'socialMediaThoughts.json';

async function findPost(levelId: string, postId: string): Promise<StoredSocialPostThoughts | undefined> {
  const posts = await readJson<StoredSocialPostThoughts[]>(THOUGHTS_FILE, []);

  return posts.find((p) => p.levelId === levelId && p.postId === postId);
}

// Returns the post's four thoughts in the order they're shown, or null when
// the level has no post with that id. Which thought is correct, and the
// feedback (which gives it away), are left out so they never reach the client.
export async function getThoughts(levelId: string, postId: string): Promise<SocialThought[] | null> {
  const post = await findPost(levelId, postId);
  if (!post) {
    return null;
  }

  return post.thoughts.map(({ id, text }) => ({ id, text }));
}

// Returns whether the picked thought is the correct one, with the feedback
// that explains why. Says which part was missing when the post or thought
// doesn't exist.
export async function checkAnswer(
  levelId: string,
  postId: string,
  thoughtId: string
): Promise<SocialThoughtResult | 'post-not-found' | 'thought-not-found'> {
  const post = await findPost(levelId, postId);
  if (!post) {
    return 'post-not-found';
  }

  const thought = post.thoughts.find((t) => t.id === thoughtId);
  if (!thought) {
    return 'thought-not-found';
  }

  return { correct: thought.correct, feedback: thought.feedback };
}
