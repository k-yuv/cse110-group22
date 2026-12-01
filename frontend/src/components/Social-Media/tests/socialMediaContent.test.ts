import { describe, expect, it } from 'vitest';
import { getSocialLevel, getSocialPost, SOCIAL_LEVELS } from '../socialMediaContent.tsx';

// The thoughts and which one is correct now live in the backend (see
// backend/src/features/socialMedia/tests/socialMedia.test.ts). These check the
// posts that stay in the frontend.
describe('social media content', () => {
    it('has three catnip posts with unique ids, each with a heading, author and transcript', () => {
        const posts = SOCIAL_LEVELS.catnip.posts;
        expect(posts).toHaveLength(3);
        expect(new Set(posts.map((post) => post.id)).size).toBe(3);
        for (const post of posts) {
            expect(post.heading.length).toBeGreaterThan(0);
            expect(post.author.length).toBeGreaterThan(0);
            expect(post.transcript.length).toBeGreaterThan(0);
        }
    });

    // The backend keys each post's thoughts by these ids.
    it('uses the post ids the backend has thoughts for', () => {
        expect(getSocialLevel('catnip').posts.map((post) => post.id)).toEqual([
            'catnip-influencer', 'catnip-cnn-share', 'catnip-researcher',
        ]);
    });

    it('finds a post by index and rejects one outside the level', () => {
        expect(getSocialPost('catnip').id).toBe('catnip-influencer');
        expect(getSocialPost('catnip', 2).id).toBe('catnip-researcher');
        expect(() => getSocialPost('catnip', 3)).toThrow(RangeError);
    });
});
