import { existsSync } from 'node:fs';
import path from 'node:path';

const root = import.meta.dirname;
const envFile = path.join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const env = process.env;

export const config = {
  port: Number(env.PORT) || 4000,
  geminiKey: env.GEMINI_API_KEY?.trim() || '',
  geminiModel: env.GEMINI_MODEL?.trim() || 'gemini-flash-latest',
  openaiKey: env.OPENAI_API_KEY?.trim() || '',
  openaiModel: env.OPENAI_MODEL?.trim() || 'gpt-5.4-mini',
  allowedHosts: (env.ALLOWED_HOSTS ?? 'saucedemo.com,the-internet.herokuapp.com,example.com')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean),
  jwtSecret: env.JWT_SECRET?.trim() || '',
  showBrowser: env.SHOW_BROWSER === 'true',
  databaseUrl: env.DATABASE_URL?.trim() || '',
  runsDir: path.join(root, 'runs'),
  maxPages: 4,
  maxTests: 8,
  stepTimeoutMs: 7_000,
  navigationTimeoutMs: 20_000,
  testTimeoutMs: 60_000,
};
