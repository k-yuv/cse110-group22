import type { Request, Response } from 'express';
import * as onlineArticlesService from './onlineArticles.service';

// Controllers pull data out of the request, call the service, and choose the
// HTTP status and response body. No file access or business rules belong here.
//
// By the time a controller runs, the OpenAPI validator has already checked the
// request against openapi.yaml, so `highlightedIds` is a list of strings. If
// the service throws, Express sends the error to middleware/errorHandler.ts.

export async function getArticle(req: Request, res: Response) {
  const article = await onlineArticlesService.getArticle(String(req.params.id));

  if (!article) {
    res.status(404).json({ error: 'Article not found' });
    return;
  }

  res.status(200).json(article);
}

export async function submitHighlights(req: Request, res: Response) {
  const result = await onlineArticlesService.checkHighlights(String(req.params.id), req.body.highlightedIds);

  if (!result) {
    res.status(404).json({ error: 'Article not found' });
    return;
  }

  res.status(200).json(result);
}
