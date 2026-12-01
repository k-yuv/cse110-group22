import type { Interview } from '../../app';
import { readJson } from '../../utils/jsonStore';

// Services hold the business rules and read/write the data files. They know
// nothing about HTTP: they return data or throw, and the controller decides the status.

const INTERVIEWS_FILE = 'interviews.json';

// Returns the interview with that id, or null when there isn't one. Nothing in
// an interview is secret (there's no wrong question to ask), so it's sent as saved.
export async function getInterview(id: string): Promise<Interview | null> {
  const interviews = await readJson<Interview[]>(INTERVIEWS_FILE, []);

  return interviews.find((i) => i.id === id) ?? null;
}
