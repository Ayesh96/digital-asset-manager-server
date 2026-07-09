import { Router } from 'express';
import { notificationsController } from './notifications.controller';
import { isAuthenticated } from '../../core/middleware/isAuthenticated';

const router = Router();

router.get('/', isAuthenticated, notificationsController.getNotifications);
router.get('/unread-count', isAuthenticated, notificationsController.getUnreadCount);
router.patch('/:id/read', isAuthenticated, notificationsController.markAsRead);
router.patch('/read-all', isAuthenticated, notificationsController.markAllAsRead);
router.delete('/:id', isAuthenticated, notificationsController.deleteNotification);

export default router;
