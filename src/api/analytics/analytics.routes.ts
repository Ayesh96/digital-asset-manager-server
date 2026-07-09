
import { Router } from 'express';
import { createAnalyticsController } from './analytics.controller';
import { db } from '../../core/db';
import { createStorage } from '../../core/storage';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';

const analyticsController = createAnalyticsController(createStorage(db));

const router = Router();

router.get(
  '/stats',
  isAuthenticated,
  analyticsController.getAssetStats.bind(analyticsController)
);
router.get(
  '/trends',
  isAuthenticated,
  analyticsController.getUploadTrends.bind(analyticsController)
);

router.get(
  '/review-performance',
  isAuthenticated,
  analyticsController.getReviewPerformance.bind(analyticsController)
);

router.get(
  '/type-distribution',
  isAuthenticated,
  analyticsController.getAssetTypeDistribution.bind(analyticsController)
);

router.get(
  '/team-performance',
  isAuthenticated,
  analyticsController.getTeamPerformance.bind(analyticsController)
);

router.get(
  '/versioning',
  isAuthenticated,
  analyticsController.getAssetVersioningStats.bind(analyticsController)
);

router.get(
  '/comments',
  isAuthenticated,
  analyticsController.getCommentStats.bind(analyticsController)
);

router.get(
  '/workflow',
  isAuthenticated,
  analyticsController.getWorkflowAnalytics.bind(analyticsController)
);


export const analyticsRoutes = router;
