import { Router } from 'express';
import * as interviewsController from './interviews.controller';

// Maps URLs under /api/interviews (see app.ts) to controller functions.
const router = Router();

router.get('/:id', interviewsController.getInterview);

export default router;
