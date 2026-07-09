import { Request, Response, NextFunction } from 'express';

export function isAdmin(req: Request, res: Response, next: NextFunction) {
  if (req.user && (req.user.role === 'admin' || req.user.role === 'owner')) {
    return next();
  }
  return res.status(403).json({ message: 'Forbidden: Requires admin privileges' });
}
