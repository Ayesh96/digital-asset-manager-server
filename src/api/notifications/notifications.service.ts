import { db } from '../../core/db';
import { notifications, InsertNotification } from '../../core/db/schema';
import { eq, desc, and } from 'drizzle-orm';
import { websocketManager } from '../../core/websocket/websocket-manager';

class NotificationsService {
  async getNotifications(userId: string) {
    return db.select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
  }

  async getUnreadCount(userId: string) {
    return await db.$count(notifications, and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  }

  async createNotification(data: InsertNotification) {
    const [notification] = await db.insert(notifications).values(data).returning();
    
    // Push real-time notification
    websocketManager.sendToUser(notification.userId, {
      type: 'NOTIFICATION_RECEIVED',
      payload: notification
    });

    return notification;
  }

  async markAsRead(notificationId: string, userId: string) {
    const [notification] = await db.update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .returning();
    return notification;
  }

  async markAllAsRead(userId: string) {
    return db.update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, userId))
      .returning();
  }

  async deleteNotification(notificationId: string, userId: string) {
    return db.delete(notifications)
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .returning();
  }
}

export const notificationsService = new NotificationsService();
