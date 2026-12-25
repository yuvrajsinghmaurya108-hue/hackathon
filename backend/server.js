import express from 'express';
import { config } from './config.js';
import { runsRouter } from './routes/runs.js';
import { aiMode } from './services/ai/index.js';
import { UserError } from './services/urlPolicy.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, aiMode, allowedHosts: config.allowedHosts });
});
app.use('/api/runs', runsRouter);
app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

app.use((error, req, res, next) => {
  if (error instanceof UserError) return res.status(400).json({ error: error.message });
  if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: 'Invalid request.' });
  console.error(error);
  res.status(500).json({ error: 'Something went wrong in the backend. See its log.' });
});

// Listens on this computer only: anyone who can reach the API can start browser runs.
app.listen(config.port, '127.0.0.1', (error) => {
  if (error) {
    console.error(`Could not start on port ${config.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`TestPilot AI backend: http://127.0.0.1:${config.port} (${aiMode} mode)`);
});
