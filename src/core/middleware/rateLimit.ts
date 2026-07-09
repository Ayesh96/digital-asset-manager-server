import { Request, Response, NextFunction } from 'express';

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS = 5; // 5 attempts

interface RequestRecord {
  count: number;
  lastRequest: number;
}

const requests = new Map<string, RequestRecord>();

// Cleanup stale entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of requests.entries()) {
    if (now - record.lastRequest > WINDOW_MS) {
      requests.delete(key);
    }
  }
}, WINDOW_MS);

export function rateLimitVerify(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const key = `${ip}:${req.params.token}`; // specific to IP and Token

  const now = Date.now();
  const record = requests.get(key);

  if (!record) {
    requests.set(key, { count: 1, lastRequest: now });
    return next();
  }

  if (now - record.lastRequest > WINDOW_MS) {
    // Reset if window passed
    requests.set(key, { count: 1, lastRequest: now });
    return next();
  }

  if (record.count >= MAX_REQUESTS) {
    return res.status(429).json({ message: 'Too many attempts. Please try again later.' });
  }

  record.count += 1;
  record.lastRequest = now;
  next();
}
