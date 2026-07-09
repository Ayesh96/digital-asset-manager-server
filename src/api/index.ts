import { Router } from 'express';
import assetsRoutes from './assets';
import authRoutes from './auth';
import usersRoutes from './users';
import analyticsRoutes from './analytics';
import commentsRoutes from './comments';
import teamsRoutes from './teams';
import oauthRoutes from './oauth'; // Import oauth routes
import canvaRoutes from './canva'; // Import canva routes
import foldersRoutes from './folders/folders.routes'; // Import folders routes
import shareRoutes from './share/share.routes';
import publicRoutes from './public/public.routes';
import contactRoutes from './contact';
import { foundingMemberRoutes } from './founding-members';
import { subscriptionsRoutes } from './subscriptions/subscriptions.routes';
import notificationsRoutes from './notifications/notifications.routes';

const router = Router();

router.use('/assets', assetsRoutes);
router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/assets/:assetId/comments', commentsRoutes);
router.use('/asset-versions/:assetVersionId/comments', commentsRoutes);
router.use('/teams', teamsRoutes);
router.use('/oauth', oauthRoutes); // Use oauth routes
router.use('/canva', canvaRoutes); // Use canva routes
router.use('/folders', foldersRoutes);
router.use('/share', shareRoutes); // Internal management
router.use('/public', publicRoutes); // Public access
router.use('/contact', contactRoutes);
router.use('/founding-members', foundingMemberRoutes);
router.use('/subscriptions', subscriptionsRoutes);
router.use('/notifications', notificationsRoutes);

export default router;
