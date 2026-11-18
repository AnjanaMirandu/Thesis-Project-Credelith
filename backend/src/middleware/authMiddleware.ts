import { Request, Response, NextFunction } from 'express';
import { verifyJwt } from '../lib/auth';

export interface AuthedRequest extends Request {
  user?: { sub: string; role: string };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing token' });
  const token = auth.slice(7);
  const payload = verifyJwt(token) as any;
  if (!payload) return res.status(401).json({ error: 'Invalid token' });
  req.user = { sub: payload.sub, role: payload.role };
  next();
}

export function requireRole(role: string) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
    if (req.user.role !== role) return res.status(403).json({ error: 'Forbidden' });
    next();
  };
}
