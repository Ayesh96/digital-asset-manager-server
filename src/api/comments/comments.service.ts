import { db } from '../../core/db';
import { createStorage, IStorage } from '../../core/storage';
import { insertCommentSchema, users, assetVersions, assets } from '../../core/db/schema';
import { eq, inArray } from 'drizzle-orm';
import { notificationsService } from '../notifications/notifications.service';

class CommentsService {
  private storage: IStorage;

  constructor(storage: IStorage) {
    this.storage = storage;
  }

  async getComments(assetVersionId: string) {
    const comments = await this.storage.getComments(assetVersionId);
    return comments;
  }

  async getAssetTeamId(assetVersionId: string): Promise<string | null> {
    const [versionInfo] = await db.select({ teamId: assets.teamId })
      .from(assetVersions)
      .innerJoin(assets, eq(assetVersions.assetId, assets.id))
      .where(eq(assetVersions.id, assetVersionId));

    return versionInfo?.teamId || null;
  }

  async createComment(assetVersionId: string, userId: string, content: string, parentId?: string, xCoord?: number, yCoord?: number, videoTimestamp?: string) {
    const validatedData = insertCommentSchema.parse({
      assetVersionId,
      userId,
      content,
      parentId,
      xCoord,
      yCoord,
      videoTimestamp,
    });

    const comment = await this.storage.createComment(validatedData);

    // Get asset info for notifications
    const [versionInfo] = await db.select({
      assetId: assetVersions.assetId,
      title: assets.title,
      uploaderId: assets.uploaderId
    })
      .from(assetVersions)
      .innerJoin(assets, eq(assetVersions.assetId, assets.id))
      .where(eq(assetVersions.id, assetVersionId));

    // 1. Notify uploader/owner of the asset (if it's not the one who commented)
    if (versionInfo && versionInfo.uploaderId !== userId) {
      await notificationsService.createNotification({
        userId: versionInfo.uploaderId,
        title: 'New Comment',
        message: `New comment on "${versionInfo.title}": "${content.substring(0, 50)}${content.length > 50 ? '...' : ''}"`,
        type: 'comment',
        link: `/assets/${versionInfo.assetId}`,
        isRead: false
      });
    }

    // 2. Handle Mentions
    const mentionIds = content.match(/@\[[^\]]+\]\(([^)]+)\)/g)?.map(match => {
      const idMatch = match.match(/@\[[^\]]+\]\(([^)]+)\)/);
      return idMatch ? idMatch[1] : null;
    }).filter((id): id is string => id !== null);

    if (mentionIds && mentionIds.length > 0) {
      const mentionedUsers = await db.select().from(users).where(inArray(users.id, mentionIds));
      if (mentionedUsers && mentionedUsers.length > 0) {
        await this.storage.createCommentMentions(comment.id, mentionedUsers.map(user => user.id));

        // Notify mentioned users (except the uploader who was already notified)
        for (const user of mentionedUsers) {
          if (user.id !== userId && user.id !== versionInfo?.uploaderId) {
            await notificationsService.createNotification({
              userId: user.id,
              title: 'Mentioned in comment',
              message: `You were mentioned in a comment on "${versionInfo?.title || 'an asset'}"`,
              type: 'mention',
              link: `/assets/${versionInfo?.assetId}`,
              isRead: false
            });
          }
        }
      }
    }

    return comment;
  }
}

export const commentsService = new CommentsService(createStorage(db));
