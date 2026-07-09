import { db } from '../../core/db';
import { createStorage, IStorage } from '../../core/storage';
import { ShareLink, insertShareLinkSchema } from '../../core/db/schema';
import { nanoid } from 'nanoid';
import { hash } from '../../core/auth/hash';
import { SubscriptionService } from '../subscriptions/subscriptions.service';

class ShareService {
  private storage: IStorage;
  private subService: SubscriptionService;

  constructor(storage: IStorage) {
    this.storage = storage;
    this.subService = new SubscriptionService(storage);
  }

  async createShareLink(
    assetVersionId: string,
    teamId: string,
    userId: string,
    options: {
      password?: string;
      expiresAt?: string;
      downloadable?: boolean;
      enableCommenting?: boolean;
      enableReview?: boolean;
    }
  ) {
    // Feature gating
    if (options.password && !(await this.subService.hasFeature(teamId, 'passwordProtectedShares'))) {
      throw new Error('Password protection is not available on your current plan');
    }
    if (options.expiresAt && !(await this.subService.hasFeature(teamId, 'shareLinkExpiry'))) {
      throw new Error('Share link expiry is not available on your current plan');
    }

    const token = nanoid(10);
    let passwordHash = null;

    if (options.password) {
      passwordHash = await hash(options.password);
    }

    const shareLinkData = {
      assetVersionId,
      teamId,
      token,
      passwordHash,
      expiresAt: options.expiresAt ? new Date(options.expiresAt) : null,
      downloadable: options.downloadable ?? true,
      enableCommenting: options.enableCommenting ?? true,
      enableReview: options.enableReview ?? true,
      createdBy: userId,
      viewCount: 0,
    };

    const validatedData = insertShareLinkSchema.parse(shareLinkData);
    const link = await this.storage.createShareLink(validatedData);

    // Increment usage
    await this.subService.incrementUsage(teamId, 'shareLinksCount');

    return link;
  }

  async getShareLinksByTeam(teamId: string) {
    return this.storage.getShareLinksByTeam(teamId);
  }

  async deleteShareLink(id: string) {
    // We need to know the teamId to decrement usage
    // For now, let's just do it simple (might need to fetch link first)
    const link = await this.storage.getShareLinkById(id);
    if (!link) return;

    await this.storage.deleteShareLink(id);
    await this.subService.decrementUsage(link.teamId, 'shareLinksCount');
  }

  async updateShareLink(
    id: string,
    teamId: string,
    updates: {
      downloadable?: boolean;
      enableCommenting?: boolean;
      enableReview?: boolean;
      password?: string;
      expiresAt?: string;
    }
  ) {
    if (updates.password && !(await this.subService.hasFeature(teamId, 'passwordProtectedShares'))) {
      throw new Error('Password protection is not available on your current plan');
    }
    if (updates.expiresAt && !(await this.subService.hasFeature(teamId, 'shareLinkExpiry'))) {
      throw new Error('Share link expiry is not available on your current plan');
    }

    const updateData: any = {};
    if (updates.downloadable !== undefined) updateData.downloadable = updates.downloadable;
    if (updates.enableCommenting !== undefined) updateData.enableCommenting = updates.enableCommenting;
    if (updates.enableReview !== undefined) updateData.enableReview = updates.enableReview;

    if (updates.password !== undefined) {
      if (updates.password === "") {
        updateData.passwordHash = null;
      } else {
        updateData.passwordHash = await hash(updates.password);
      }
    }

    if (updates.expiresAt !== undefined) {
      if (updates.expiresAt === "") {
        updateData.expiresAt = null;
      } else {
        updateData.expiresAt = new Date(updates.expiresAt);
      }
    }

    return this.storage.updateShareLink(id, updateData);
  }
}

export const shareService = new ShareService(createStorage(db));
