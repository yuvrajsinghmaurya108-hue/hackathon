import type { RequestHandler } from 'express';
import { publicUser, readUserId, type UserStore } from '../services/auth.ts';
import type { Role, User } from '../types.ts';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

/** Allows logged-in users only. Reads the user each time, so role changes apply immediately. */
export const requireAuth = (users: UserStore): RequestHandler => async (req, res, next) => {
  const id = readUserId(req.headers.cookie);
  const user = id ? await users.findUnique({ where: { id } }) : null;
  if (!user) {
    res.status(401).json({ error: 'Please log in.' });
    return;
  }
  req.user = publicUser(user);
  next();
};

/** Use after requireAuth. */
export const requireRole = (role: Role): RequestHandler => (req, res, next) => {
  if (req.user?.role !== role) {
    res.status(403).json({ error: 'You do not have permission to do this.' });
    return;
  }
  next();
};
