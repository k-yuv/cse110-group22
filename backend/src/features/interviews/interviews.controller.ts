import type { Request, Response } from 'express';
import * as interviewsService from './interviews.service';

// Controllers pull data out of the request, call the service, and choose the
// HTTP status and response body. No file access or business rules belong here.
//
// By the time a controller runs, the OpenAPI validator has already checked the
// request against openapi.yaml, so `id` is a non-empty string. If the service
// throws, Express sends the error to middleware/errorHandler.ts.

export async function getInterview(req: Request, res: Response) {
  const interview = await interviewsService.getInterview(String(req.params.id));

  if (!interview) {
    res.status(404).json({ error: 'Interview not found' });
    return;
  }

  res.status(200).json(interview);
}
