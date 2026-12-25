import { Router } from 'express';
import { publicUser } from '../services/auth.ts';

/** Mount after requireAuth and requireRole('ADMIN'). */
export const usersRouter = Router();

usersRouter.get('/', async (req, res) => {
  const { prisma } = await import('../services/db.ts');
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { testRuns: true } } },
  });
  res.json(users.map((user) => ({ ...publicUser(user), createdAt: user.createdAt, runs: user._count.testRuns })));
});
