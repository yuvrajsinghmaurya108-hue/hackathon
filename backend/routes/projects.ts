import { Router } from 'express';
import { z } from 'zod';
import { UserError, parseApprovedUrl } from '../services/urlPolicy.ts';

const projectSchema = z.object({
  name: z.string('Enter a project name.').trim().min(2, 'Enter a project name.').max(80, 'The name is too long.'),
  url: z.string('Enter a website URL.').trim().min(1, 'Enter a website URL.').max(2000, 'The URL is too long.'),
  description: z.string().trim().max(500, 'Keep the description under 500 characters.').default(''),
});

const publicFields = { id: true, name: true, url: true, description: true, createdAt: true } as const;
const database = async () => (await import('../services/db.ts')).prisma;

/** Each user manages their own projects. Mount after requireAuth. */
export const projectsRouter = Router();

projectsRouter.get('/', async (req, res) => {
  const prisma = await database();
  res.json(await prisma.project.findMany({
    where: { ownerId: req.user!.id },
    orderBy: { createdAt: 'desc' },
    select: publicFields,
  }));
});

projectsRouter.post('/', async (req, res) => {
  const body = projectSchema.safeParse(req.body ?? {});
  if (!body.success) throw new UserError(body.error.issues[0].message);
  const prisma = await database();
  const data = { ...body.data, url: parseApprovedUrl(body.data.url).href, ownerId: req.user!.id };
  res.status(201).json(await prisma.project.create({ data, select: publicFields }));
});

/** Deletes the project. Its test runs stay in the history. */
projectsRouter.delete('/:id', async (req, res) => {
  const prisma = await database();
  const { count } = await prisma.project.deleteMany({ where: { id: req.params.id, ownerId: req.user!.id } });
  if (!count) return res.status(404).json({ error: 'This project was not found.' });
  res.json({ ok: true });
});
