import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { completeActivity } from '../../services/progress';
import { getThoughts, submitThought, type SocialThought } from '../../services/socialMedia';
import {
    CHECK_ERROR, getSocialLevel, getSocialPost, LAYOUT, LOAD_ERROR, SAVE_ERROR, SCENE,
    type SocialLevelId,
} from './socialMediaContent.tsx';
import type { SocialThoughtSelection } from './socialMediaSelection.ts';
import { useBackConfirmationModel } from '../Back-Confirmation/backConfirmationModel.tsx';
import { ROUTES } from '../../routes.ts';
import { addEvidence } from '../NewsArticle/journalAdapter';

const MAX_WIDTH_TO_HEIGHT = 1.5;

export interface SocialFeedback {
    // Changes on every pick so the view replays the bubble even for the same thought.
    key: number;
    text: string;
    correct: boolean;
}

// Fall back to the design canvas size when window is unavailable.
function viewport() {
    if (typeof window === 'undefined') return { width: SCENE.width, height: SCENE.height };
    return { width: window.innerWidth, height: window.innerHeight };
}

// The thoughts loaded for one post, kept with its id so a new post never shows
// the last post's thoughts.
interface LoadedThoughts {
    postId: string;
    thoughts: SocialThought[];
}

// Owns chapter state and converts fixed scene coordinates into viewport-relative positions.
// The player reviews each post in turn: its thoughts load from the backend, the backend
// checks each pick, a wrong pick shakes the thoughts, the right pick unlocks Next, and
// Done on the last post saves every post's evidence and returns to the desk.
export function useSocialMediaModel(
    levelId: SocialLevelId,
    onSelectionChange?: (selection: SocialThoughtSelection) => void,
) {
    const [size, setSize] = useState(viewport);
    const [postIndex, setPostIndex] = useState(0);
    const [selection, setSelection] = useState<SocialThoughtSelection | null>(null);
    const [feedback, setFeedback] = useState<SocialFeedback | null>(null);
    const [wrongCount, setWrongCount] = useState(0);
    const [finishing, setFinishing] = useState(false);
    const [error, setError] = useState('');
    const [loaded, setLoaded] = useState<LoadedThoughts | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    // Bumped by Try again to load the thoughts again.
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [checking, setChecking] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        const onResize = () => setSize(viewport());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    const level = getSocialLevel(levelId);
    const post = getSocialPost(levelId, postIndex);
    const postId = post.id;

    // Loads the current post's thoughts. A response for a post the player has
    // already left is ignored.
    useEffect(() => {
        let current = true;
        getThoughts(levelId, postId)
            .then((thoughts) => {
                if (current) setLoaded({ postId, thoughts });
            })
            .catch(() => {
                if (!current) return;
                setLoadFailed(true);
                setError(LOAD_ERROR);
            });
        return () => {
            current = false;
        };
    }, [levelId, postId, loadAttempt]);

    const thoughts = loaded?.postId === postId ? loaded.thoughts : null;

    const totalPosts = level.posts.length;
    const solved = selection?.postId === post.id && selection.correct;
    const isLastPost = postIndex === totalPosts - 1;
    const completedPosts = postIndex + (solved ? 1 : 0);

    const scale = Math.min(size.width / SCENE.width, size.height / SCENE.height);
    const originX = (size.width - SCENE.width * scale) / 2;
    const originY = (size.height - SCENE.height * scale) / 2 + LAYOUT.verticalOffset * scale;

    const sizeUnit = Math.min(size.width, size.height * MAX_WIDTH_TO_HEIGHT);

    function retryLoad() {
        setLoadFailed(false);
        setError('');
        setLoadAttempt((attempt) => attempt + 1);
    }

    // The backend checks the pick. Picks are ignored while one is being checked,
    // and once the right thought is found the post is locked until the player moves on.
    async function selectThought(thoughtId: string) {
        if (solved || checking || !thoughts?.some((item) => item.id === thoughtId)) return;
        setError('');
        setChecking(true);

        try {
            const result = await submitThought(levelId, postId, thoughtId);
            const next: SocialThoughtSelection = { levelId, postId, thoughtId, correct: result.correct };
            setSelection(next);
            setFeedback((previous) => ({
                key: (previous?.key ?? 0) + 1,
                text: result.feedback,
                correct: result.correct,
            }));
            if (!result.correct) setWrongCount((count) => count + 1);
            onSelectionChange?.(next);
        } catch {
            setError(CHECK_ERROR);
        } finally {
            setChecking(false);
        }
    }

    // Saves every reviewed post's evidence
    async function finish() {
        if (finishing) return;
        setError('');
        setFinishing(true);

        try {
            const ids = level.posts.flatMap((item) => item.evidenceIds);
            const saved = await Promise.all(ids.map((id) => addEvidence(id)));
            if (saved.includes(false)) {
                setError(SAVE_ERROR);
                return;
            }
            await completeActivity('social');
            navigate(ROUTES.desk);
        } catch {
            setError(SAVE_ERROR);
        } finally {
            setFinishing(false);
        }
    }

    // Next only works after the right answer; on the last post it becomes Done
    function advance() {
        if (!solved) return;
        if (isLastPost) {
            void finish();
            return;
        }
        setPostIndex((index) => index + 1);
        setSelection(null);
        setFeedback(null);

        // Wrong effect
        setWrongCount(0);
    }

    const { onBack, confirmation } = useBackConfirmationModel({
        onLeave: () => navigate(ROUTES.desk),
    });

    return {
        ...size, scale, originX, originY, level, post, postIndex, sizeUnit,
        thoughts: thoughts ?? [], loadingThoughts: !thoughts && !loadFailed, loadFailed,
        onRetryLoad: retryLoad, checking,
        selection, selectThought, feedback, wrongCount,
        completedPosts, totalPosts, canAdvance: solved && !finishing, isDone: solved && isLastPost,
        onAdvance: advance, finishing, error,
        onBackToDesk: onBack, backConfirmation: confirmation,
    };
}
