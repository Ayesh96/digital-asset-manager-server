import { Request, Response, NextFunction } from 'express';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { Readable } from 'stream';
import { config } from '../../config';
import { assetsService } from './assets.service';

import { r2Storage } from '../../core/storage/r2-storage';
import { SubscriptionService } from '../subscriptions/subscriptions.service';
import { createStorage } from '../../core/storage';
import { db } from '../../core/db';

class AssetsController {
  async getAssets(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const { workflowStatus, type, search, tags, colors, platforms, orientation, campaign, folderId, page = '1', limit = '50' } = req.query;
      const teamId = req.user.teamId;

      if (!teamId) {
        return res
          .status(400)
          .json({ message: 'User does not belong to a team' });
      }

      const pageNum = Math.max(1, parseInt(page as string) || 1);
      const pageSize = Math.min(100, Math.max(1, parseInt(limit as string) || 50));
      const offset = (pageNum - 1) * pageSize;

      const filters: any = {
        workflowStatus: workflowStatus as string,
        type: type as string,
        search: search as string,
        folderId: folderId as string,
        limit: pageSize,
        offset,
      };

      const metadata: any = {};
      if (tags) metadata.tags = (tags as string).split(',');
      if (colors) metadata.colors = (colors as string).split(',');
      if (platforms) metadata.platforms = (platforms as string).split(',');
      if (orientation) metadata.orientation = orientation as string;
      if (campaign) metadata.campaign = campaign as string;

      if (Object.keys(metadata).length > 0) {
        filters.metadata = metadata;
      }

      const { assets, total } = await assetsService.getAssets(filters, teamId);
      res.json({
        data: assets,
        total,
        page: pageNum,
        limit: pageSize,
        hasMore: offset + pageSize < total,
      });
    } catch (error) {
      next(error);
    }
  }
  async createAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = req.user!.teamId;
      if (!teamId) {
        return res
          .status(400)
          .json({ message: 'User does not belong to a team' });
      }
      const { folderId, ...assetData } = req.body; // Extract folderId and the rest of the body
      const asset = await assetsService.createAsset(
        assetData, // Pass the rest of the body
        req.file,
        req.user!.id,
        teamId,
        folderId // Pass folderId separately
      );
      res.status(201).json(asset);
    } catch (error) {
      next(error);
    }
  }

  async getAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const asset = await assetsService.getAsset(req.params.id);
      if (!asset) {
        return res.status(404).json({ message: 'Asset not found' });
      }

      // Check permissions to prevent cross-team access
      if (req.user) {
        const teamId = req.user!.teamId;
        if (teamId && asset.teamId !== teamId) {
          return res.status(403).json({ message: 'Access denied' });
        }
      }

      res.json(asset);
    } catch (error) {
      next(error);
    }
  }

  async deleteAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const asset = await assetsService.getAsset(req.params.id);
      if (!asset) {
        return res.status(404).json({ message: 'Asset not found' });
      }

      const teamId = req.user!.teamId;
      if (!teamId || asset.teamId !== teamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      await assetsService.deleteAsset(req.params.id);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  }

  async createAssetVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const version = await assetsService.createAssetVersion(
        req.params.id,
        req.body,
        req.file,
        req.user!.id
      );
      res.status(201).json(version);
    } catch (error) {
      next(error);
    }
  }

  async getAssetVersions(req: Request, res: Response, next: NextFunction) {
    try {
      const versions = await assetsService.getAssetVersions(req.params.id);
      res.json(versions);
    } catch (error) {
      next(error);
    }
  }

  async updateAsset(req: Request, res: Response, next: NextFunction) {
    try {
      const existingAsset = await assetsService.getAsset(req.params.id);
      if (!existingAsset) {
        return res.status(404).json({ message: 'Asset not found' });
      }

      const teamId = req.user!.teamId;
      if (!teamId || existingAsset.teamId !== teamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const asset = await assetsService.updateAsset(req.params.id, req.body);
      res.json(asset);
    } catch (error) {
      next(error);
    }
  }

  async updateAssetVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const assetVersion = await assetsService.updateAssetVersion(
        req.params.id,
        req.body
      );
      if (!assetVersion) {
        return res.status(404).json({ message: 'Asset version not found' });
      }
      res.json(assetVersion);
    } catch (error) {
      next(error);
    }
  }

  async getFile(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

      const assetVersion = await assetsService.getAssetVersionWithAsset(req.params.id);
      if (!assetVersion || !assetVersion.asset) {
        return res.status(404).json({ message: 'File not found' });
      }

      // Check permissions
      const teamId = req.user!.teamId;
      if (teamId !== assetVersion.asset.teamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const { type } = req.query;
      let fileUrl = assetVersion.url;
      if (type === 'thumbnail' && assetVersion.urlThumbnail) {
        fileUrl = assetVersion.urlThumbnail;
      } else if (type === 'preview' && assetVersion.urlPreview) {
        fileUrl = assetVersion.urlPreview;
      }

      const fileName = assetVersion.fileName || 'download';
      const fileSize = (fileUrl === assetVersion.urlThumbnail) ? 0 : assetVersion.fileSize || 0;

      let mimeType = assetVersion.mimeType || 'application/octet-stream';
      // Only force image/webp if it's a generated thumbnail or a dedicated preview file (not the original)
      if (fileUrl === assetVersion.urlThumbnail || (fileUrl === assetVersion.urlPreview && assetVersion.urlPreview !== assetVersion.url)) {
        mimeType = 'image/webp';
      }

      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Accept-Ranges', 'bytes');
      // Cache locally (private) for 1 year; do not cache in shared proxies
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');

      // Record egress
      if (teamId && fileSize) {
        const subService = new SubscriptionService(createStorage(db));
        await subService.incrementUsage(teamId, 'egressBytesMonth', fileSize);
        await subService.incrementUsage(teamId, 'egressBytesTotal', fileSize);

        // Record detailed egress tracking
        await createStorage(db).recordEgress({
          id: (await import('nanoid')).nanoid(),
          teamId: teamId,
          assetVersionId: assetVersion.id,
          accessType: 'authenticated',
          userId: req.user.id,
          bytesTransferred: fileSize,
          fileName: fileName,
          mimeType: mimeType,
          userAgent: req.headers['user-agent'],
          ipAddress: req.ip,
          periodMonth: new Date().toISOString().slice(0, 7),
          transferredAt: new Date()
        });
      }

      const r2Configured = !!(config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint);

      if (fileUrl && (r2Configured || fileUrl.startsWith('http'))) {
        try {
          // Stream from R2 if configured or if it's an external URL
          let key = fileUrl;
          let isExternal = false;

          if (fileUrl.startsWith('http')) {
            try {
              const url = new URL(fileUrl);
              // If it's a full URL, we extract the key. 
              // We assume our R2 keys don't include the bucket name in the path if used with custom domains.
              key = url.pathname.substring(1);
              isExternal = !r2Configured;
            } catch (e) {
              isExternal = true;
            }
          }

          if (r2Configured && !isExternal) {
            const r2Client = r2Storage.getClient();
            if (r2Client) {
              const command = new GetObjectCommand({
                Bucket: config.r2.assetBucket,
                Key: key,
                Range: req.headers.range as string | undefined, // Forward Range header for video seeking
              });
              const response = await r2Client.send(command);

              if (response.$metadata.httpStatusCode === 206) {
                res.status(206);
              } else {
                res.status(200);
              }

              if (response.ContentRange) res.setHeader('Content-Range', response.ContentRange);
              if (response.ContentLength) res.setHeader('Content-Length', response.ContentLength);

              if (response.Body) {
                (response.Body as Readable).pipe(res);
                return;
              }
            }
          }

          if (fileUrl.startsWith('http')) {
            return res.redirect(fileUrl);
          }
        } catch (r2Error) {
          console.error('R2 streaming error, falling back to local:', r2Error);
          // If R2 fails, we continue to local fallback
        }
      }

      if (fileUrl) {
        // Local fallback
        const fs = await import('fs');
        const pathModule = await import('path');
        const cleanPath = fileUrl.replace(/^\//, '');

        // Try paths: 1. cleanPath directly, 2. uploads/basename, 3. process.cwd()/cleanPath
        const possiblePaths = [
          pathModule.resolve(process.cwd(), cleanPath),
          pathModule.resolve(process.cwd(), 'uploads', pathModule.basename(cleanPath)),
          pathModule.resolve(process.cwd(), 'uploads', cleanPath)
        ];

        for (const absolutePath of possiblePaths) {
          if (fs.existsSync(absolutePath) && fs.statSync(absolutePath).isFile()) {
            // sendFile natively handles HTTP 206 Partial Content and Range headers perfectly for video scrubbing.
            res.sendFile(absolutePath);
            return;
          }
        }

        res.status(404).json({ message: 'File not found on storage or server' });
      } else {
        res.status(404).json({ message: 'File path not found' });
      }
    } catch (error) {
      next(error);
    }
  }
  async getHlsFile(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) return res.status(401).json({ message: 'Unauthorized' });

      const assetVersion = await assetsService.getAssetVersionWithAsset(req.params.id);
      if (!assetVersion || !assetVersion.asset) {
        return res.status(404).json({ message: 'File not found' });
      }

      // Check permissions
      const teamId = req.user!.teamId;
      if (teamId !== assetVersion.asset.teamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const hlsUrl = assetVersion.metadata?.hlsUrl;
      if (!hlsUrl) {
        return res.status(404).json({ message: 'HLS stream not available' });
      }

      const requestedFile = req.params.file;
      const pathModule = await import('path');
      const hlsDir = pathModule.dirname(hlsUrl);
      const fileKey = pathModule.join(hlsDir, requestedFile);

      const fileName = requestedFile;
      const mimeType = requestedFile.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/MP2T';

      // Headers
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      // res.setHeader('Access-Control-Allow-Origin', '*'); // Removed to avoid conflict with credentials
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');

      const r2Configured = !!(config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint);

      if (r2Configured) {
        try {
          // Stream from R2
          // Ensure key uses forward slashes
          const key = fileKey.replace(/\\/g, '/');

          const r2Client = r2Storage.getClient();
          if (r2Client) {
            const command = new GetObjectCommand({
              Bucket: config.r2.assetBucket,
              Key: key,
            });
            const response = await r2Client.send(command);
            if (response.Body) {
              (response.Body as Readable).pipe(res);
              return;
            }
          }
        } catch (r2Error) {
          console.error('R2 streaming error, falling back to local:', r2Error);
        }
      }

      // Local fallback
      const fs = await import('fs');

      // HLS files are stored in `uploads/hls/{assetDir}/{file}` or similar.
      // If `hlsUrl` is `hls/dirname/index.m3u8`, then `fileKey` constructed earlier is `hls/dirname/segment.ts`
      // We need to resolve this relative to the `uploads` directory OR `process.cwd()`.

      const localPath = pathModule.resolve(process.cwd(), fileKey.startsWith('/') ? fileKey.substring(1) : fileKey);

      // Also check if it's in the uploads directory directly if the path doesn't include 'uploads'
      const uploadsPath = pathModule.resolve(process.cwd(), 'uploads', fileKey);

      if (fs.existsSync(localPath) && fs.statSync(localPath).isFile()) {
        fs.createReadStream(localPath).pipe(res);
        return;
      }

      if (fs.existsSync(uploadsPath) && fs.statSync(uploadsPath).isFile()) {
        fs.createReadStream(uploadsPath).pipe(res);
        return;
      }

      console.warn(`HLS file not found. Checked: ${localPath} and ${uploadsPath}`);
      res.status(404).json({ message: 'File not found on storage' });

    } catch (error) {
      next(error);
    }
  }
}

export const assetsController = new AssetsController();
