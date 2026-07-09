import { Request, Response, NextFunction } from 'express';
import { SubscriptionService } from './subscriptions.service';
import { db } from '../../core/db';
import { createStorage } from '../../core/storage';

const storage = createStorage(db);
const subService = new SubscriptionService(storage);

class SubscriptionsController {
  async getCurrentSubscription(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user || !req.user.teamId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const subscription = await subService.getTeamSubscription(req.user.teamId);
      if (!subscription) {
        return res.status(404).json({ message: 'Subscription not found' });
      }

      res.json(subscription);
    } catch (error) {
      next(error);
    }
  }

  async getUsage(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user || !req.user.teamId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const usage = await storage.getUsage(req.user.teamId);
      const subscription = await subService.getTeamSubscription(req.user.teamId);

      if (!usage || !subscription) {
        return res.status(404).json({ message: 'Usage or subscription data missing' });
      }

      res.json({
        ...usage,
      });
    } catch (error) {
      next(error);
    }
  }

  async getPlans(req: Request, res: Response, next: NextFunction) {
    try {
      const plans = await storage.getAllPlans();
      res.json(plans);
    } catch (error) {
      next(error);
    }
  }

  async checkLimit(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user || !req.user.teamId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { metric } = req.params;
      const result = await subService.checkLimit(req.user.teamId, metric as any);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async validateCoupon(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user || !req.user.teamId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { code, planId } = req.body;
      const result = await subService.validateCoupon(code, req.user.teamId, planId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async applyCoupon(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user || !req.user.teamId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { code, subscriptionId } = req.body;
      const result = await subService.applyCoupon(code, req.user.teamId, subscriptionId);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}

export const subscriptionsController = new SubscriptionsController();
