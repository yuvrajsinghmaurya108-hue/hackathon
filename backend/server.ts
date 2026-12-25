import express, { type ErrorRequestHandler } from 'express';
import { config } from './config.ts';
import { createAuthRouter } from './routes/auth.ts';
import { runsRouter } from './routes/runs.ts';
import { aiMode } from './services/ai/index.ts';
import { UserError } from './services/urlPolicy.ts';
import type { Health } from './types.ts';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => {
  const health: Health = { ok: true, aiMode, allowedHosts: config.allowedHosts };
  res.json(health);
});
app.use('/api/runs', runsRouter);

// Login needs the database. Without DATABASE_URL the app still starts, without login.
if (config.databaseUrl) {
  const { prisma } = await import('./services/db.ts');
  app.use('/api/auth', createAuthRouter(prisma.user));
}

app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

const handleError: ErrorRequestHandler = (error, req, res, next) => {
  if (error instanceof UserError) {
    res.status(400).json({ error: error.message });
    return;
  }
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ error: 'Invalid request.' });
    return;
  }
  console.error(error);
  res.status(500).json({ error: 'Something went wrong in the backend. See its log.' });
};
app.use(handleError);

// Listens on this computer only: anyone who can reach the API can start browser runs.
app.listen(config.port, '127.0.0.1', (error?: Error) => {
  if (error) {
    console.error(`Could not start on port ${config.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`TestPilot AI backend: http://127.0.0.1:${config.port} (${aiMode} mode)`);
});
