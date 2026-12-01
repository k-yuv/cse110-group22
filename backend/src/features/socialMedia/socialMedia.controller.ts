import type { Request, Response } from 'express';
import * as socialMediaService from './socialMedia.service';

// Controllers pull data out of the request, call the service, and choose the
// HTTP status and response body. No file access or business rules belong here.
//
// By the time a controller runs, the OpenAPI validator has already checked the
// request against openapi.yaml, so the params and `thoughtId` are non-empty
// strings. If the service throws, Express sends the error to
// middleware/errorHandler.ts.

export async function getThoughts(req: Request, res: Response) {
  const thoughts = await socialMediaService.getThoughts(String(req.params.levelId), String(req.params.postId));

  if (!thoughts) {
    res.status(404).json({ error: 'Post not found' });
    return;
  }

  res.status(200).json(thoughts);
}

export async function submitAnswer(req: Request, res: Response) {
  const result = await socialMediaService.checkAnswer(
    String(req.params.levelId),
    String(req.params.postId),
    req.body.thoughtId
  );

  if (result === 'post-not-found') {
    res.status(404).json({ error: 'Post not found' });
    return;
  }
  if (result === 'thought-not-found') {
    res.status(404).json({ error: 'Thought not found' });
    return;
  }

  res.status(200).json(result);
}
