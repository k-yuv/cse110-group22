import type { SocialLevelId } from './socialMediaContent.tsx';

// The player's latest pick for a post. Whether it's correct comes from the
// backend (see services/socialMedia.ts), which checks the answer.
export interface SocialThoughtSelection {
    levelId: SocialLevelId;
    postId: string;
    thoughtId: string;
    correct: boolean;
}
