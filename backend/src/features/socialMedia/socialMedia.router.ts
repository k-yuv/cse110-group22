import { Router } from 'express';
import * as socialMediaController from './socialMedia.controller';

// Maps URLs under /api/social-media (see app.ts) to controller functions.
const router = Router();

router.get('/:levelId/posts/:postId/thoughts', socialMediaController.getThoughts);
router.post('/:levelId/posts/:postId/answers', socialMediaController.submitAnswer);

export default router;
