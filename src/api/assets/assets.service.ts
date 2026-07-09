import { db } from '../../core/db';
import { createStorage, IStorage } from '../../core/storage';
import {
  Asset,
  insertAssetSchema,
  insertAssetVersionSchema,
} from '../../core/db/schema';
import { WorkflowStatus, AssetMetadata } from "../../types";
import { processFile } from '../../core/lib/file-processor';
import { uploadAssetFile, deleteAssetFile } from '../../core/storage/file-storage';

import { SubscriptionService } from '../subscriptions/subscriptions.service';

// Helper function to format bytes into human-readable format
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

class AssetsService {
  private storage: IStorage;
  private subService: SubscriptionService;

  constructor(storage: IStorage) {
    this.storage = storage;
    this.subService = new SubscriptionService(storage);
  }

  async getAssets(
    filters: {
      workflowStatus?: string;
      type?: string;
      search?: string;
      metadata?: Partial<AssetMetadata>;
      folderId?: string;
      limit?: number;
      offset?: number;
    },
    teamId: string
  ) {
    const assets = await this.storage.getAssets(filters, teamId);
    const total = assets.length;
    const paginated = filters.limit
      ? assets.slice(filters.offset || 0, (filters.offset || 0) + filters.limit)
      : assets;

    return {
      assets: paginated,
      total,
    };
  }

  async createAsset(
    body: any,
    file: Express.Multer.File | undefined,
    uploaderId: string,
    teamId: string,
    folderId?: string
  ) {
    const { nanoid } = await import('nanoid');

    // Check asset count limit
    const limitCheck = await this.subService.checkLimit(teamId, 'assetsCount');
    if (!limitCheck.allowed) {
      throw new Error(limitCheck.message);
    }

    // Check storage limit BEFORE uploading: current usage + file size
    if (file) {
      const subscription = await this.storage.getSubscription(teamId);
      if (subscription) {
        const plan = await this.storage.getPlan(subscription.planId);
        const usage = await this.storage.getUsage(teamId);

        if (plan && usage && plan.maxStorageBytes !== -1) {
          const currentStorage = BigInt(usage.storageUsedBytes || 0);
          const fileSize = BigInt(file.size);
          const limit = BigInt(plan.maxStorageBytes);

          if (currentStorage + fileSize > limit) {
            // Clean up the temp file
            const fs = await import('fs');
            if (file.path && fs.existsSync(file.path)) {
              fs.unlinkSync(file.path);
            }
            throw new Error(`Storage limit exceeded. You have ${formatBytes(Number(limit - currentStorage))} remaining, but file is ${formatBytes(file.size)}.`);
          }
        }
      }
    }

    const now = new Date();
    let assetData: Asset = {
      id: nanoid(),
      uploaderId,
      teamId,
      folderId: folderId || null,
      createdAt: now,
      updatedAt: now,
      title: body.title,
      description: body.description,
      workflowStatus: WorkflowStatus.Draft,
      type: file ? 'file' : body.url ? 'link' : 'placeholder',
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      priority: body.priority ?? 'medium',
    };
    let versionData: any = {};

    if (file || body.url) {
      versionData = {
        id: nanoid(),
        version: '1.0',
        uploaderId,
        createdAt: new Date(),
      };

      let parsedMetadata = {};
      if (body.metadata && typeof body.metadata === 'string') {
        try {
          parsedMetadata = JSON.parse(body.metadata);
        } catch (e) {
          console.error("Failed to parse metadata", e);
        }
      } else if (body.metadata && typeof body.metadata === 'object') {
        parsedMetadata = body.metadata;
      }

      if (file) {
        const uploadResult = await uploadAssetFile(file, teamId);
        versionData.url = uploadResult.url;
        versionData.urlThumbnail = uploadResult.thumbnailUrl;
        versionData.urlPreview = uploadResult.previewUrl;
        versionData.type = file.mimetype;
        versionData.fileName = file.originalname;
        versionData.fileSize = file.size;
        versionData.mimeType = file.mimetype;

        const fileMetadata = uploadResult.metadata || {};
        if (uploadResult.hlsUrl) {
          fileMetadata.hlsUrl = uploadResult.hlsUrl;
        }

        versionData.metadata = {
          ...normalizeMetadata(parsedMetadata),
          ...fileMetadata
        };
      } else if (body.url) {
        versionData.url = body.url;
        versionData.type = 'link';
        versionData.mimeType = 'link';
        versionData.metadata = normalizeMetadata(parsedMetadata) || {};
      }
    }

    const validatedAssetData = insertAssetSchema.parse(assetData);
    const asset = await this.storage.createAsset(validatedAssetData);

    // Increment assets count
    await this.subService.incrementUsage(teamId, 'assetsCount');

    if (file || body.url) {
      versionData.assetId = asset.id;
      const validatedVersionData = insertAssetVersionSchema.parse(versionData);
      const version = await this.storage.createAssetVersion(
        validatedVersionData
      );

      // Increment storage usage if file
      if (file) {
        await this.subService.incrementUsage(teamId, 'storageUsedBytes', file.size);
      }

      return { asset, version };
    } else {
      return { asset };
    }
  }

  async getAssetVersionWithAsset(id: string) {
    return this.storage.getAssetVersionById(id);
  }

  async getAsset(id: string) {
    return this.storage.getAssetWithAllVersions(id);
  }

  async deleteAsset(id: string) {
    const asset = await this.storage.getAssetWithAllVersions(id);
    if (!asset) return false;

    // Calculate total storage to reclaim
    const totalSize = (asset as any).versions?.reduce((acc: number, v: any) => acc + (Number(v.fileSize) || 0), 0) || 0;

    const success = await this.storage.deleteAsset(id);

    if (success) {
      // Delete files from storage
      for (const version of (asset as any).versions || []) {
        await deleteAssetFile(version.url, version.urlThumbnail, version.urlPreview, version.metadata?.hlsUrl);
      }

      // Decrement usage
      await this.subService.decrementUsage(asset.teamId, 'assetsCount');
      if (totalSize > 0) {
        await this.subService.decrementUsage(asset.teamId, 'storageUsedBytes', totalSize);
      }
    }
    return success;
  }

  async createAssetVersion(
    assetId: string,
    body: any,
    file: Express.Multer.File | undefined,
    uploaderId: string
  ) {
    const { nanoid } = await import('nanoid');

    // Get the asset first to find the teamId
    const asset = await this.storage.getAssetWithAllVersions(assetId);
    if (!asset) {
      throw new Error('Asset not found');
    }

    // Check storage limit BEFORE uploading: current usage + file size
    if (file) {
      const subscription = await this.storage.getSubscription(asset.teamId);
      if (subscription) {
        const plan = await this.storage.getPlan(subscription.planId);
        const usage = await this.storage.getUsage(asset.teamId);

        if (plan && usage && plan.maxStorageBytes !== -1) {
          const currentStorage = BigInt(usage.storageUsedBytes || 0);
          const fileSize = BigInt(file.size);
          const limit = BigInt(plan.maxStorageBytes);

          if (currentStorage + fileSize > limit) {
            // Clean up the temp file
            const fs = await import('fs');
            if (file.path && fs.existsSync(file.path)) {
              fs.unlinkSync(file.path);
            }
            throw new Error(`Storage limit exceeded. You have ${formatBytes(Number(limit - currentStorage))} remaining, but file is ${formatBytes(file.size)}.`);
          }
        }
      }
    }

    const versionData: any = {
      id: nanoid(),
      assetId,
      version: body.version,
      uploaderId,
      createdAt: new Date(),
      type: body.type,
      changes: body.changes,
    };

    let parsedMetadata = {};
    if (body.metadata && typeof body.metadata === 'string') {
      try {
        parsedMetadata = JSON.parse(body.metadata);
      } catch (e) {
        console.error("Failed to parse metadata", e);
      }
    } else if (body.metadata && typeof body.metadata === 'object') {
      parsedMetadata = body.metadata;
    }

    if (file) {
      const uploadResult = await uploadAssetFile(file, asset.teamId);
      versionData.url = uploadResult.url;
      versionData.urlThumbnail = uploadResult.thumbnailUrl;
      versionData.urlPreview = uploadResult.previewUrl;
      versionData.fileName = file.originalname;
      versionData.fileSize = file.size;
      versionData.mimeType = file.mimetype;

      const fileMetadata = uploadResult.metadata || {};
      if (uploadResult.hlsUrl) {
        fileMetadata.hlsUrl = uploadResult.hlsUrl;
      }

      versionData.metadata = {
        ...normalizeMetadata(parsedMetadata),
        ...fileMetadata
      };
    } else if (body.url) {
      versionData.url = body.url;
      versionData.mimeType = 'link';
      versionData.metadata = normalizeMetadata(parsedMetadata) || {};
    } else {
      throw new Error('Either a file or a URL is required');
    }

    const validatedData = insertAssetVersionSchema.parse(versionData);
    const version = await this.storage.createAssetVersion(validatedData);

    // Increment storage usage if file
    if (file) {
      await this.subService.incrementUsage(asset.teamId, 'storageUsedBytes', file.size);
    }

    return version;
  }

  async updateAsset(
    assetId: string,
    updates: { workflowStatus?: WorkflowStatus; title?: string; description?: string },
  ) {
    return this.storage.updateAsset(assetId, updates);
  }

  async getAssetVersions(assetId: string) {
    return this.storage.getAssetVersions(assetId);
  }

  async updateAssetVersion(id: string, updates: any) {
    if (updates.metadata) {
      updates.metadata = normalizeMetadata(updates.metadata);
    }
    if (updates.dueDate) {
      updates.dueDate = new Date(updates.dueDate);
    }
    return this.storage.updateAssetVersion(id, updates);
  }
}

function normalizeMetadata(metadata: any): AssetMetadata | undefined {
  if (!metadata || typeof metadata !== 'object') return undefined;

  const newMeta: AssetMetadata = {};

  if (Array.isArray(metadata.tags)) {
    newMeta.tags = metadata.tags.map((t: any) => String(t).toLowerCase().trim()).filter(Boolean);
  }
  if (Array.isArray(metadata.colors)) {
    newMeta.colors = metadata.colors.map((c: any) => String(c).toLowerCase().trim()).filter(Boolean);
  }
  if (Array.isArray(metadata.platforms)) {
    newMeta.platforms = metadata.platforms.map((p: any) => String(p).toLowerCase().trim()).filter(Boolean);
  }
  if (typeof metadata.orientation === 'string') {
    newMeta.orientation = metadata.orientation.toLowerCase().trim() as AssetMetadata['orientation'];
  }
  if (typeof metadata.campaign === 'string') {
    newMeta.campaign = metadata.campaign.toLowerCase().trim();
  }
  if (metadata.dimensions) {
    newMeta.dimensions = metadata.dimensions;
  }

  if (metadata.frameRate) {
    newMeta.frameRate = Number(metadata.frameRate);
  }
  if (metadata.videoBitrate) { // Assuming input might have different casing or names
    newMeta.bitrate = Number(metadata.videoBitrate);
  }
  if (metadata.hlsUrl) {
    newMeta.hlsUrl = String(metadata.hlsUrl);
  }

  return newMeta;
}

export const assetsService = new AssetsService(createStorage(db));
