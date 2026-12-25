import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';
import { config } from '../config.ts';

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is missing in backend/.env. Set it to your Neon PostgreSQL connection string.');
}

const adapter = new PrismaPg({ connectionString: config.databaseUrl });

export const prisma = new PrismaClient({ adapter });
