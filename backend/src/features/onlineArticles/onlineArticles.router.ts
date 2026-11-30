import { Router } from 'express';
import * as onlineArticlesController from './onlineArticles.controller';

// Maps URLs under /api/online-articles (see app.ts) to controller functions.
const router = Router();

router.get('/:id', onlineArticlesController.getArticle);
router.post('/:id/answers', onlineArticlesController.submitHighlights);

export default router;
