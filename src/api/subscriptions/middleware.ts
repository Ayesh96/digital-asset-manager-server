import { Request, Response, NextFunction } from 'express';
import { db } from '../../core/db';
import { createStorage } from '../../core/storage';
import { SubscriptionService } from './subscriptions.service';
import { UsageMetrics } from '../../core/db/schema';

const storage = createStorage(db);
const subService = new SubscriptionService(storage);

export const checkLimit = (metric: keyof UsageMetrics) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !req.user.teamId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const result = await subService.checkLimit(req.user.teamId, metric);

      if (!result.allowed) {
        return res.status(429).json({
          error: result.message,
          code: 'USAGE_LIMIT_EXCEEDED',
          metric,
          current: result.current,
          limit: result.limit,
          upgradeUrl: '/subscription/plans'
        });
      }

      next();
    } catch (error) {
      console.error(`Error checking limit ${metric}:`, error);
      next(error);
    }
  };
};

export const checkFeature = (feature: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user || !req.user.teamId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const hasAccess = await subService.hasFeature(req.user.teamId, feature);

      if (!hasAccess) {
        return res.status(403).json({
          error: 'Feature not available on your current plan',
          code: 'FEATURE_NOT_AVAILABLE',
          feature,
          upgradeUrl: '/subscription/plans'
        });
      }

      next();
    } catch (error) {
      console.error(`Error checking feature ${feature}:`, error);
      next(error);
    }
  };
};
