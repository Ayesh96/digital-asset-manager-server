import { Request, Response, NextFunction } from 'express';
import { notificationsService } from './notifications.service';

class NotificationsController {
  async getNotifications(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: 'Unauthorized' });

      const notifications = await notificationsService.getNotifications(userId);
      res.json(notifications);
    } catch (error) {
      next(error);
    }
  }

  async getUnreadCount(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: 'Unauthorized' });

      const count = await notificationsService.getUnreadCount(userId);
      res.json({ count });
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      if (!userId) return res.status(401).json({ message: 'Unauthorized' });

      const notification = await notificationsService.markAsRead(id, userId);
      if (!notification) return res.status(404).json({ message: 'Notification not found' });

      res.json(notification);
    } catch (error) {
      next(error);
    }
  }

  async markAllAsRead(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: 'Unauthorized' });

      await notificationsService.markAllAsRead(userId);
      res.json({ message: 'All notifications marked as read' });
    } catch (error) {
      next(error);
    }
  }

  async deleteNotification(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      if (!userId) return res.status(401).json({ message: 'Unauthorized' });

      await notificationsService.deleteNotification(id, userId);
      res.json({ message: 'Notification deleted' });
    } catch (error) {
      next(error);
    }
  }
}

export const notificationsController = new NotificationsController();
