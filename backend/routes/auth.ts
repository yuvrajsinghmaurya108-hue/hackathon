import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.ts';
import { requireAuth } from '../middleware/auth.ts';
import {
  checkPassword, clearLoginCookie, hashPassword, publicUser, setLoginCookie, type UserStore,
} from '../services/auth.ts';

const email = z.string('Enter your email.').trim().toLowerCase().pipe(z.email('Enter a valid email.'));

const loginSchema = z.object({
  email,
  password: z.string('Enter your password.').min(1, 'Enter your password.'),
});

const registerSchema = z.object({
  name: z.string('Enter your name.').trim().min(2, 'Enter your name.').max(80, 'The name is too long.'),
  email,
  password: z
    .string('Enter a password.')
    .min(8, 'Use at least 8 characters for the password.')
    // bcrypt ignores everything after 72 bytes.
    .refine((value) => Buffer.byteLength(value) <= 72, 'The password is too long.'),
});

export function createAuthRouter(users: UserStore): Router {
  if (config.jwtSecret.length < 32) throw new Error('Set JWT_SECRET in backend/.env (at least 32 characters).');

  // Checked when the email is unknown, so response time does not reveal which emails exist.
  const unusedHash = hashPassword('no such user');
  const router = Router();

  router.post('/register', async (req, res) => {
    const body = registerSchema.safeParse(req.body ?? {});
    if (!body.success) return res.status(400).json({ error: body.error.issues[0].message });
    const { name, email, password } = body.data;
    try {
      const user = await users.create({ data: { name, email, passwordHash: await hashPassword(password) } });
      setLoginCookie(res, user.id);
      res.status(201).json(publicUser(user));
    } catch (error) {
      // P2002 is Prisma's code for a value that must be unique.
      if ((error as { code?: string }).code !== 'P2002') throw error;
      res.status(409).json({ error: 'This email is already registered.' });
    }
  });

  router.post('/login', async (req, res) => {
    const body = loginSchema.safeParse(req.body ?? {});
    if (!body.success) return res.status(400).json({ error: body.error.issues[0].message });
    const user = await users.findUnique({ where: { email: body.data.email } });
    const valid = await checkPassword(body.data.password, user?.passwordHash ?? (await unusedHash));
    if (!user || !valid) return res.status(401).json({ error: 'Wrong email or password.' });
    setLoginCookie(res, user.id);
    res.json(publicUser(user));
  });

  router.post('/logout', (req, res) => {
    clearLoginCookie(res);
    res.json({ ok: true });
  });

  router.get('/me', requireAuth(users), (req, res) => {
    res.json(req.user);
  });

  return router;
}
