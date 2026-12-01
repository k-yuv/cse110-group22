import { act, renderHook, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { completeActivity, getProgress } from '../../../services/progress';
import { getThoughts, submitThought } from '../../../services/socialMedia';
import { ROUTES } from '../../../routes';
import { CHECK_ERROR, LAYOUT, LOAD_ERROR, SCENE, SOCIAL_LEVELS } from '../socialMediaContent.tsx';
import { useSocialMediaModel } from '../socialMediaModel.tsx';
import { JournalController } from '../../Journal/JournalController';
import { ALL_STORY_EVIDENCE } from '../../Journal/storyEvidence';
import * as journalAdapter from '../../NewsArticle/journalAdapter';
import * as fake from './fakeSocialMediaService';

// The real progress service, except completeActivity can be made to fail in a
// single test with mockRejectedValueOnce.
vi.mock('../../../services/progress', async (importOriginal) => {
    const actual = await importOriginal<typeof import('../../../services/progress')>();
    return { ...actual, completeActivity: vi.fn(actual.completeActivity) };
});

// A fake Social Media backend (see fakeSocialMediaService.ts), except a single
// test can make a call fail with mockRejectedValueOnce.
vi.mock('../../../services/socialMedia', async () => {
    const fakeService = await import('./fakeSocialMediaService');
    return {
        getThoughts: vi.fn(fakeService.fakeGetThoughts),
        submitThought: vi.fn(fakeService.fakeSubmitThought),
    };
});

const POSTS = SOCIAL_LEVELS.catnip.posts;
const correctId = (index: number) => fake.correctId(POSTS[index].id);
const wrongId = (index: number) => fake.wrongIds(POSTS[index].id)[0];

type ModelResult = Awaited<ReturnType<typeof renderModel>>;

// Waits for the current post's thoughts to load.
async function thoughtsLoaded(result: ModelResult, index: number) {
    await waitFor(() => expect(result.current.model.thoughts).toEqual(fake.fakeThoughts(POSTS[index].id)));
}

async function renderModel(changed?: Parameters<typeof useSocialMediaModel>[1]) {
    const { result } = renderHook(
        () => ({ model: useSocialMediaModel('catnip', changed), path: useLocation().pathname }),
        { wrapper: ({ children }) => <MemoryRouter initialEntries={[ROUTES.socialMedia]}>{children}</MemoryRouter> },
    );
    await thoughtsLoaded(result, 0);
    return result;
}

async function pick(result: ModelResult, thoughtId: string) {
    await act(() => result.current.model.selectThought(thoughtId));
}

async function next(result: ModelResult, index: number) {
    act(() => result.current.model.onAdvance());
    await thoughtsLoaded(result, index + 1);
}

// Answers every post correctly and stops on the last one, ready for Done.
async function solveAll(result: ModelResult) {
    for (let index = 0; index < POSTS.length; index += 1) {
        await pick(result, correctId(index));
        if (index < POSTS.length - 1) await next(result, index);
    }
}

describe('useSocialMediaModel loading', () => {
    beforeEach(() => localStorage.clear());

    it("loads the first post's thoughts from the backend", async () => {
        const { result } = renderHook(() => useSocialMediaModel('catnip'), { wrapper: MemoryRouter });

        expect(result.current.thoughts).toEqual([]);
        expect(result.current.loadingThoughts).toBe(true);

        await waitFor(() => expect(result.current.loadingThoughts).toBe(false));
        expect(getThoughts).toHaveBeenCalledWith('catnip', POSTS[0].id);
        expect(result.current.thoughts).toEqual(fake.fakeThoughts(POSTS[0].id));
        expect(result.current.error).toBe('');
    });

    it("loads the next post's thoughts after Next, without showing the old ones", async () => {
        const result = await renderModel();
        await pick(result, correctId(0));

        act(() => result.current.model.onAdvance());
        expect(result.current.model.thoughts).toEqual([]);

        await thoughtsLoaded(result, 1);
        expect(getThoughts).toHaveBeenLastCalledWith('catnip', POSTS[1].id);
    });

    it('shows an error if the thoughts cannot load, and Try again loads them', async () => {
        vi.mocked(getThoughts).mockRejectedValueOnce(new Error('offline'));
        const { result } = renderHook(() => useSocialMediaModel('catnip'), { wrapper: MemoryRouter });

        await waitFor(() => expect(result.current.loadFailed).toBe(true));
        expect(result.current.error).toBe(LOAD_ERROR);
        expect(result.current.thoughts).toEqual([]);
        expect(result.current.loadingThoughts).toBe(false);

        act(() => result.current.onRetryLoad());
        expect(result.current.error).toBe('');

        await waitFor(() => expect(result.current.thoughts).toHaveLength(4));
        expect(result.current.loadFailed).toBe(false);
    });
});

describe('useSocialMediaModel answering', () => {
    beforeEach(() => localStorage.clear());

    it('asks the backend to check the pick', async () => {
        const result = await renderModel();

        await pick(result, wrongId(0));

        expect(submitThought).toHaveBeenCalledWith('catnip', POSTS[0].id, wrongId(0));
    });

    it('gives feedback and shakes on a wrong pick without unlocking Next', async () => {
        const changed = vi.fn();
        const result = await renderModel(changed);

        await pick(result, wrongId(0));

        expect(result.current.model.feedback).toMatchObject({ text: fake.feedbackFor(wrongId(0)), correct: false });
        expect(result.current.model.wrongCount).toBe(1);
        expect(result.current.model.canAdvance).toBe(false);
        expect(result.current.model.completedPosts).toBe(0);
        expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ thoughtId: wrongId(0), correct: false }));
    });

    it('replays feedback each time, even for the same wrong thought', async () => {
        const result = await renderModel();

        await pick(result, wrongId(0));
        const firstKey = result.current.model.feedback!.key;
        await pick(result, wrongId(0));

        expect(result.current.model.feedback!.key).not.toBe(firstKey);
        expect(result.current.model.wrongCount).toBe(2);
    });

    it('unlocks Next and fills a progress slot on the right pick, then locks the post', async () => {
        const result = await renderModel();

        await pick(result, correctId(0));
        expect(result.current.model.canAdvance).toBe(true);
        expect(result.current.model.completedPosts).toBe(1);
        expect(result.current.model.feedback).toMatchObject({ text: fake.feedbackFor(correctId(0)), correct: true });

        await pick(result, wrongId(0));
        expect(result.current.model.selection?.thoughtId).toBe(correctId(0));
        expect(result.current.model.wrongCount).toBe(0);
        expect(submitThought).toHaveBeenCalledTimes(1);
    });

    it('ignores Next until the post is solved', async () => {
        const result = await renderModel();

        act(() => result.current.model.onAdvance());
        expect(result.current.model.postIndex).toBe(0);
    });

    it('moves to the next post with a fresh selection and no feedback', async () => {
        const result = await renderModel();

        await pick(result, correctId(0));
        await next(result, 0);

        expect(result.current.model.post.id).toBe(POSTS[1].id);
        expect(result.current.model.selection).toBeNull();
        expect(result.current.model.feedback).toBeNull();
        expect(result.current.model.completedPosts).toBe(1);
        expect(result.current.model.isDone).toBe(false);
    });

    it('starts the next post with no wrong picks so its clouds do not flash red', async () => {
        const result = await renderModel();

        await pick(result, wrongId(0));
        await pick(result, correctId(0));
        await next(result, 0);

        expect(result.current.model.wrongCount).toBe(0);
    });

    it("ignores a thought that isn't one of the post's, without asking the backend", async () => {
        const result = await renderModel();

        await pick(result, 'missing');

        expect(submitThought).not.toHaveBeenCalled();
        expect(result.current.model.selection).toBeNull();
    });

    it('shows an error and lets the player pick again if the answer cannot be checked', async () => {
        vi.mocked(submitThought).mockRejectedValueOnce(new Error('offline'));
        const result = await renderModel();

        await pick(result, correctId(0));

        expect(result.current.model.error).toBe(CHECK_ERROR);
        expect(result.current.model.selection).toBeNull();
        expect(result.current.model.feedback).toBeNull();
        expect(result.current.model.checking).toBe(false);
        expect(result.current.model.canAdvance).toBe(false);

        await pick(result, correctId(0));

        expect(result.current.model.error).toBe('');
        expect(result.current.model.canAdvance).toBe(true);
    });

    it('ignores another pick while one is being checked', async () => {
        const result = await renderModel();
        let finish!: () => void;
        vi.mocked(submitThought).mockImplementationOnce(
            (levelId, postId, thoughtId) => new Promise((resolve) => {
                finish = () => void fake.fakeSubmitThought(levelId, postId, thoughtId).then(resolve);
            }),
        );

        let pending!: Promise<void>;
        act(() => {
            pending = result.current.model.selectThought(wrongId(0));
        });
        expect(result.current.model.checking).toBe(true);

        await pick(result, correctId(0));
        expect(submitThought).toHaveBeenCalledTimes(1);

        await act(async () => {
            finish();
            await pending;
        });
        expect(result.current.model.checking).toBe(false);
        expect(result.current.model.selection?.thoughtId).toBe(wrongId(0));
    });

    it('recalculates the canvas transform on resize', () => {
        const widthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
        const heightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight');
        const removeListener = vi.spyOn(window, 'removeEventListener');

        const { result, unmount } = renderHook(
            () => useSocialMediaModel('catnip'),
            { wrapper: MemoryRouter },
        );

        try {
            act(() => {
                Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1200 });
                Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });
                window.dispatchEvent(new Event('resize'));
            });

            const scale = Math.min(1200 / SCENE.width, 600 / SCENE.height);
            expect(result.current.width).toBe(1200);
            expect(result.current.height).toBe(600);
            expect(result.current.scale).toBeCloseTo(scale);
            expect(result.current.originX).toBeCloseTo((1200 - SCENE.width * scale) / 2);
            expect(result.current.originY).toBeCloseTo(
                (600 - SCENE.height * scale) / 2 + LAYOUT.verticalOffset * scale,
            );
        } finally {
            unmount();
            if (widthDescriptor) Object.defineProperty(window, 'innerWidth', widthDescriptor);
            if (heightDescriptor) Object.defineProperty(window, 'innerHeight', heightDescriptor);
        }

        expect(removeListener).toHaveBeenCalledWith('resize', expect.any(Function));
        removeListener.mockRestore();
    });
});

describe('useSocialMediaModel finishing', () => {
    beforeEach(() => localStorage.clear());

    it('becomes Done once the last post is solved, then saves all evidence and returns to the desk', async () => {
        const result = await renderModel();

        await solveAll(result);
        expect(result.current.model.isDone).toBe(true);
        expect(result.current.model.completedPosts).toBe(POSTS.length);

        await act(async () => result.current.model.onAdvance());

        await waitFor(() => expect(result.current.path).toBe(ROUTES.desk));
        expect(await getProgress()).toEqual(['social']);
        const journalIds = JournalController.getInstance().read().map((item) => item.id);
        POSTS.flatMap((p) => p.evidenceIds).forEach((id) => expect(journalIds).toContain(id));
    });

    it('shows an error and stays put if saving progress fails', async () => {
        vi.mocked(completeActivity).mockRejectedValueOnce(new Error('down'));
        const result = await renderModel();

        await solveAll(result);
        await act(async () => result.current.model.onAdvance());

        await waitFor(() => expect(result.current.model.error).not.toBe(''));
        expect(result.current.model.finishing).toBe(false);
        expect(result.current.path).toBe(ROUTES.socialMedia);
    });

    it('stays put without marking progress if the evidence cannot be saved', async () => {
        const add = vi.spyOn(journalAdapter, 'addEvidence').mockResolvedValueOnce(false);
        const result = await renderModel();

        await solveAll(result);
        await act(async () => result.current.model.onAdvance());

        await waitFor(() => expect(result.current.model.error).not.toBe(''));
        expect(await getProgress()).toEqual([]);
        expect(result.current.path).toBe(ROUTES.socialMedia);
        add.mockRestore();
    });
});

describe('social media evidence', () => {
    it('gives evidence for every level, all of which exists in the story evidence', () => {
        const ids = new Set(ALL_STORY_EVIDENCE.map((item) => item.id));
        for (const level of Object.values(SOCIAL_LEVELS)) {
            const given = level.posts.flatMap((post) => post.evidenceIds);
            expect(given.length).toBeGreaterThan(0);
            given.forEach((id) => expect(ids.has(id)).toBe(true));
        }
    });
});
