import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.ts';
import { getRun, startRun } from '../services/runManager.ts';
import { UserError } from '../services/urlPolicy.ts';

const requestSchema = z.object({
  url: z.string().trim().min(1, 'Enter a website URL.').max(2000, 'The URL is too long.'),
  objective: z.string().trim().min(5, 'Describe what to test.').max(1000, 'Keep the objective under 1000 characters.'),
});

export const runsRouter = Router();

runsRouter.post('/', async (req, res) => {
  const body = requestSchema.safeParse(req.body);
  if (!body.success) throw new UserError(body.error.issues[0].message);
  res.status(202).json(await startRun(body.data));
});

runsRouter.get('/:id', (req, res) => {
  const run = getRun(req.params.id);
  if (!run) return res.status(404).json({ error: 'This run was not found. It may have been cleared by a restart.' });
  res.json(run);
});

runsRouter.get('/:id/screenshots/:file', (req, res) => {
  const result = getRun(req.params.id)?.results.find(({ screenshot }) => screenshot === req.params.file);
  if (!result?.screenshot) return res.status(404).json({ error: 'Screenshot not found.' });
  res.sendFile(result.screenshot, { root: path.join(config.runsDir, req.params.id) });
});
