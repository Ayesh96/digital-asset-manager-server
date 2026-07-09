import { db } from '../../core/db';
import { createStorage, IStorage } from '../../core/storage';
import { compare } from '../../core/auth/hash';
import { WorkflowStatus } from "../../types/enums";
import { notificationsService } from '../notifications/notifications.service';
import { config } from '../../config';
import crypto from 'crypto';

class PublicService {
  private storage: IStorage;

  constructor(storage: IStorage) {
    this.storage = storage;
  }

  private signToken(payload: object): string {
      const data = Buffer.from(JSON.stringify(payload)).toString('base64');
      const signature = crypto.createHmac('sha256', config.sessionSecret).update(data).digest('base64');
      return `${data}.${signature}`;
  }

  private verifyToken(token: string): any {
      const parts = token.split('.');
      if (parts.length !== 2) return null;
      const [data, signature] = parts;
      
      const expectedSignature = crypto.createHmac('sha256', config.sessionSecret).update(data).digest('base64');
      if (signature !== expectedSignature) return null;

      try {
          return JSON.parse(Buffer.from(data, 'base64').toString());
      } catch {
          return null;
      }
  }

  async getShareLinkInfo(token: string) {
    const shareLink = await this.storage.getShareLinkByToken(token);

    if (!shareLink) {
      return null; // Not found
    }

    if (shareLink.expiresAt && new Date() > shareLink.expiresAt) {
      return { error: 'expired' };
    }

    const isPasswordProtected = !!shareLink.passwordHash;

    // Fetch asset version with its asset
    const assetVersion = await this.storage.getAssetVersionById(shareLink.assetVersionId);

    if (!assetVersion || !assetVersion.asset) {
      return null;
    }
    
    // The team is now derived from the asset associated with the asset version
    const team = await this.storage.getTeamById(assetVersion.asset.teamId);

    if (!team) {
      return null;
    }

    await this.storage.incrementShareLinkView(shareLink.id);

    // Return the shareLink details along with the relevant asset version and its asset
    return {
      ...shareLink,
      passwordHash: undefined, // Never expose password hash
      isPasswordProtected,
      teamName: team.name,
      brandingConfig: team.brandingConfig,
      assetVersion: {
        id: assetVersion.id,
        version: assetVersion.version,
        type: assetVersion.type,
        url: assetVersion.url,
        urlPreview: assetVersion.urlPreview,
        urlThumbnail: assetVersion.urlThumbnail,
        fileName: assetVersion.fileName,
        fileSize: assetVersion.fileSize,
        mimeType: assetVersion.mimeType,
        metadata: assetVersion.metadata,
        createdAt: assetVersion.createdAt,
        asset: { // Include essential asset info
          id: assetVersion.asset.id,
          title: assetVersion.asset.title,
          description: assetVersion.asset.description,
          type: assetVersion.asset.type,
          workflowStatus: assetVersion.asset.workflowStatus,
          teamId: assetVersion.asset.teamId,
        },
      },
    };
  }

  async verifyPassword(token: string, password?: string) {
    const shareLink = await this.storage.getShareLinkByToken(token);
    if (!shareLink) return null;

    if (shareLink.expiresAt && new Date() > shareLink.expiresAt) {
        return { error: 'expired' };
    }

    if (shareLink.passwordHash) {
        if (!password) return { error: 'password_required' };
        
        const isValid = await compare(password, shareLink.passwordHash);
        if (!isValid) return { error: 'invalid_password' };
    }

    // Generate a temporary access token for downloading content
    const expiresAt = Date.now() + 1000 * 60 * 60; // 1 hour
    const accessToken = this.signToken({ shareLinkId: shareLink.id, type: 'share_access', exp: expiresAt });

    return { accessToken };
  }

  async getFileStream(token: string, accessToken?: string, type?: string) {
      const shareLink = await this.storage.getShareLinkByToken(token);
      if (!shareLink) return null;

      // Security Check
      if (shareLink.passwordHash) {
          if (!accessToken) return { error: 'unauthorized' };
          const payload = this.verifyToken(accessToken);
          
          if (!payload) return { error: 'unauthorized' };
          if (payload.shareLinkId !== shareLink.id) return { error: 'unauthorized' };
          if (payload.exp < Date.now()) return { error: 'unauthorized' };
      }

      // Fetch asset version with its asset using the shareLink's assetVersionId
      const assetVersion = await this.storage.getAssetVersionById(shareLink.assetVersionId);
    if (!assetVersion || !assetVersion.asset) return null;

    let filePath = assetVersion.url;
    if (type === 'thumbnail' && assetVersion.urlThumbnail) {
      filePath = assetVersion.urlThumbnail;
    } else if (type === 'preview' && assetVersion.urlPreview) {
      filePath = assetVersion.urlPreview;
    }

    let mimeType = assetVersion.mimeType || assetVersion.type;
    if (filePath === assetVersion.urlThumbnail || (filePath === assetVersion.urlPreview && assetVersion.urlPreview !== assetVersion.url)) {
      mimeType = 'image/webp';
    }

      // Return the file path/stream info from the assetVersion
      return {
        path: filePath,
        mimeType,
          fileName: assetVersion.fileName || 'download',
        fileSize: filePath === assetVersion.urlThumbnail ? 0 : (assetVersion.fileSize || 0),
        teamId: assetVersion.asset.teamId,
        shareLinkId: shareLink.id,
        assetVersionId: assetVersion.id
      };
  }

  async addGuestComment(token: string, guestName: string, content: string, accessToken?: string, parentId?: string, xCoord?: number, yCoord?: number, videoTimestamp?: string) {
    const shareLink = await this.storage.getShareLinkByToken(token);
    if (!shareLink || !shareLink.enableCommenting) {
      return { error: 'Commenting not enabled or link invalid' };
    }

    // Security Check for password protected shares
    if (shareLink.passwordHash) {
      if (!accessToken) return { error: 'unauthorized' };
      const payload = this.verifyToken(accessToken);
      
      if (!payload) return { error: 'unauthorized' };
      if (payload.shareLinkId !== shareLink.id) return { error: 'unauthorized' };
      if (payload.exp < Date.now()) return { error: 'unauthorized' };
    }

    // Use shareLink.assetVersionId directly
    const comment = await this.storage.createComment({
      assetVersionId: shareLink.assetVersionId, // Use assetVersionId from shareLink
      guestName,
      content,
      shareLinkId: shareLink.id,
      parentId: parentId || undefined,
      xCoord,
      yCoord,
      videoTimestamp,
    });

    // Notify asset uploader of guest comment
    const assetVersion = await this.storage.getAssetVersionById(shareLink.assetVersionId);
    if (assetVersion && assetVersion.asset) {
      await notificationsService.createNotification({
        userId: assetVersion.asset.uploaderId,
        title: 'Guest Comment',
        message: `${guestName} commented on "${assetVersion.asset.title}": "${content.substring(0, 50)}${content.length > 50 ? '...' : ''}"`,
        type: 'comment',
        link: `/assets/${assetVersion.asset.id}`,
        isRead: false
      });
    }

    return comment;
  }

  async updateAssetStatus(token: string, status: WorkflowStatus, accessToken?: string) {
    const shareLink = await this.storage.getShareLinkByToken(token);
    if (!shareLink || !shareLink.enableReview) {
      return { error: 'Review not enabled or link invalid' };
    }

    // Security Check for password protected shares
    if (shareLink.passwordHash) {
      if (!accessToken) return { error: 'unauthorized' };
      const payload = this.verifyToken(accessToken);
      
      if (!payload) return { error: 'unauthorized' };
      if (payload.shareLinkId !== shareLink.id) return { error: 'unauthorized' };
      if (payload.exp < Date.now()) return { error: 'unauthorized' };
    }

    // Fetch the assetVersion to get the assetId
    const assetVersion = await this.storage.getAssetVersionById(shareLink.assetVersionId);
    if (!assetVersion || !assetVersion.asset) {
      return { error: 'Associated asset not found' };
    }
    // Check if the asset is already approved - if so, lock it down
    if (assetVersion.asset.workflowStatus === WorkflowStatus.Approved) {
      return { error: 'This version is already approved and locked. No further changes can be made.' };
    }

    // Prevent redundant status updates
    if (assetVersion.asset.workflowStatus === status) {
      return { error: `Asset is already in ${status.replace('-', ' ')} status.` };
    }

    // Update the status of the associated asset
    const updatedAsset = await this.storage.updateAsset(assetVersion.asset.id, {
      workflowStatus: status,
    });

    // Notify asset uploader of status change
    await notificationsService.createNotification({
      userId: assetVersion.asset.uploaderId,
      title: 'Status Updated',
      message: `Asset "${assetVersion.asset.title}" status changed to ${status.replace('-', ' ')} via public link.`,
      type: 'status_update',
      link: `/assets/${assetVersion.asset.id}`,
      isRead: false
    });

    return updatedAsset;
  }

  async getCommentsByToken(token: string, accessToken?: string) {
    const shareLink = await this.storage.getShareLinkByToken(token);
    if (!shareLink || !shareLink.enableCommenting) {
      return { error: 'Commenting not enabled or link invalid' };
    }

    // Security Check for password protected shares
    if (shareLink.passwordHash) {
      if (!accessToken) return { error: 'unauthorized' };
      const payload = this.verifyToken(accessToken);
      
      if (!payload) return { error: 'unauthorized' };
      if (payload.shareLinkId !== shareLink.id) return { error: 'unauthorized' };
      if (payload.exp < Date.now()) return { error: 'unauthorized' };
    }

    // Get all comments associated with the asset version (both regular and guest comments)
    // The storage.getComments method already returns nested replies
    const allComments = await this.storage.getComments(shareLink.assetVersionId);

    // Recursive function to format comments and their nested replies
    const formatComment = (comment: any) => ({
      id: comment.id,
      assetVersionId: comment.assetVersionId,
      guestName: comment.guestName || (comment.user ? comment.user.name : 'Anonymous'),
      content: comment.content,
      xCoord: comment.xCoord,
      yCoord: comment.yCoord,
      videoTimestamp: comment.videoTimestamp,
      shareLinkId: comment.shareLinkId || shareLink.id,
      parentId: comment.parentId || null,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt ? comment.updatedAt.toISOString() : comment.createdAt.toISOString(),
      // Recursively format nested replies
      replies: comment.replies ? comment.replies.map(formatComment) : []
    });

    // Format all comments with recursive reply formatting
    const formattedComments = allComments.map(formatComment);

    return formattedComments;
  }

  async recordEgress(data: any) {
    return this.storage.recordEgress(data);
  }
}

export const publicService = new PublicService(createStorage(db));
