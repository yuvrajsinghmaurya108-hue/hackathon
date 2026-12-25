import bcrypt from 'bcryptjs';
import type { Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.ts';
import type { User } from '../types.ts';

const COOKIE = 'testpilot_token';
const COOKIE_OPTIONS = { httpOnly: true, sameSite: 'strict', path: '/' } as const;
const LOGIN_SECONDS = 8 * 60 * 60;

type StoredUser = User & { passwordHash: string };

/** The user queries login needs. Prisma's `prisma.user` fits this; tests use a fake. */
export interface UserStore {
  findUnique(query: { where: { id: string } | { email: string } }): PromiseLike<StoredUser | null>;
  create(query: { data: { name: string; email: string; passwordHash: string } }): PromiseLike<StoredUser>;
}

export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const checkPassword = (password: string, hash: string) => bcrypt.compare(password, hash);

/** Removes passwordHash, which must never reach the browser. */
export const publicUser = ({ id, name, email, role }: User): User => ({ id, name, email, role });

export function setLoginCookie(res: Response, userId: string): void {
  const token = jwt.sign({}, config.jwtSecret, { subject: userId, expiresIn: LOGIN_SECONDS, algorithm: 'HS256' });
  res.cookie(COOKIE, token, { ...COOKIE_OPTIONS, maxAge: LOGIN_SECONDS * 1000 });
}

export const clearLoginCookie = (res: Response) => res.clearCookie(COOKIE, COOKIE_OPTIONS);

/** Returns the user id, or null when the token is missing, changed or expired. */
export function readUserId(cookieHeader = ''): string | null {
  const prefix = `${COOKIE}=`;
  const token = cookieHeader.split('; ').find((part) => part.startsWith(prefix))?.slice(prefix.length);
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    return typeof payload === 'object' ? (payload.sub ?? null) : null;
  } catch {
    return null;
  }
}
