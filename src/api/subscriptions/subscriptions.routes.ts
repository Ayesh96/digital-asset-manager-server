import { Router } from 'express';
import { subscriptionsController } from './subscriptions.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';

const router = Router();

router.use(isAuthenticated);

router.get('/current', subscriptionsController.getCurrentSubscription);
router.get('/usage', subscriptionsController.getUsage);
router.get('/usage/check/:metric', subscriptionsController.checkLimit);
router.get('/plans', subscriptionsController.getPlans);

// Coupons
router.post('/coupons/validate', subscriptionsController.validateCoupon);
router.post('/coupons/apply', subscriptionsController.applyCoupon);

export const subscriptionsRoutes = router;
