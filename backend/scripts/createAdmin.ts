// Creates the admin from ADMIN_EMAIL and ADMIN_PASSWORD in .env, or updates that user to admin.
import { z } from 'zod';
import { hashPassword } from '../services/auth.ts';
import { prisma } from '../services/db.ts';

const input = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email('Set a valid ADMIN_EMAIL in backend/.env.')),
    password: z
      .string()
      .min(12, 'Set ADMIN_PASSWORD in backend/.env (at least 12 characters).')
      .refine((value) => Buffer.byteLength(value) <= 72, 'ADMIN_PASSWORD is too long.'),
  })
  .safeParse({ email: process.env.ADMIN_EMAIL ?? '', password: process.env.ADMIN_PASSWORD ?? '' });

if (!input.success) {
  console.error(input.error.issues[0].message);
  process.exitCode = 1;
} else {
  const { email, password } = input.data;
  const passwordHash = await hashPassword(password);
  await prisma.user.upsert({
    where: { email },
    update: { role: 'ADMIN', passwordHash },
    create: { name: 'Admin', email, passwordHash, role: 'ADMIN' },
  });
  console.log(`Admin ready: ${email}`);
}
await prisma.$disconnect();
