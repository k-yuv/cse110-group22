// Talks to the Social Media routes on the backend (see backend/openapi.yaml and
// internal-docs/Social-Media.md). The posts themselves stay in the frontend
// (Social-Media/socialMediaContent.tsx); the backend holds each post's four
// thoughts. It never says which thought is correct until the player picks one.

// One of the four answers to "is this post reliable?".
export interface SocialThought {
  id: string;
  text: string;
}

export interface SocialThoughtResult {
  correct: boolean;
  // Explains why the thought is right or wrong.
  feedback: string;
}

function postUrl(levelId: string, postId: string): string {
  return `/api/social-media/${encodeURIComponent(levelId)}/posts/${encodeURIComponent(postId)}`;
}

// The post's four thoughts, in the order they're shown.
export async function getThoughts(levelId: string, postId: string): Promise<SocialThought[]> {
  const response = await fetch(`${postUrl(levelId, postId)}/thoughts`);

  if (!response.ok) {
    throw new Error('Failed to fetch thoughts');
  }

  return response.json();
}

// Sends the picked thought and returns whether it's correct, and why.
export async function submitThought(
  levelId: string,
  postId: string,
  thoughtId: string,
): Promise<SocialThoughtResult> {
  const response = await fetch(`${postUrl(levelId, postId)}/answers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ thoughtId }),
  });

  if (!response.ok) {
    throw new Error('Failed to submit thought');
  }

  return response.json();
}
