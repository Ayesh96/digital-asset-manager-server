import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { publicService } from './public.service';
import path from 'path';
import fs from 'fs';
import { WorkflowStatus } from "../../types/enums";
import { config } from '../../config';
import { r2Storage } from '../../core/storage/r2-storage';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { Readable } from 'stream';

const guestCommentSchema = z.object({
  guestName: z.string().min(1, 'Name required').max(100, 'Name too long'),
  content: z.string().min(1, 'Comment required').max(5000, 'Comment too long'),
  parentId: z.string().optional(),
  xCoord: z.number().min(0).max(100).optional(),
  yCoord: z.number().min(0).max(100).optional(),
  videoTimestamp: z.string().optional(),
});

class PublicController {
  async getShareInfo(req: Request, res: Response, next: NextFunction) {
    try {
      const { token } = req.params;
      const result = await publicService.getShareLinkInfo(token);

      if (!result) {
        return res.status(404).json({ message: 'Share link not found or invalid' });
      }

      if ('error' in result && result.error === 'expired') {
          return res.status(410).json({ message: 'Share link expired' });
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async verifyPassword(req: Request, res: Response, next: NextFunction) {
    try {
        const { token } = req.params;
        const { password } = req.body;
        
        const result = await publicService.verifyPassword(token, password);
        
        if (!result) {
            return res.status(404).json({ message: 'Share link not found' });
        }
        
        if (result.error === 'expired') return res.status(410).json({ message: 'Expired' });
        if (result.error === 'password_required') return res.status(401).json({ message: 'Password required' });
        if (result.error === 'invalid_password') return res.status(401).json({ message: 'Invalid password' });

        res.json(result);
    } catch (error) {
        next(error);
    }
  }

  async getFileContent(req: Request, res: Response, next: NextFunction) {
      try {
          const { token } = req.params;
          const accessToken = req.query.token as string;
        const type = req.query.type as string;
        const action = req.query.action as string;

        // Before streaming, let's verify if they have download right
        const shareLinkInfo = await publicService.getShareLinkInfo(token);
        if (!shareLinkInfo || ('error' in shareLinkInfo)) return res.status(404).json({ message: 'Share link not found or expired' });

        const isDownloadRequest = action === 'download';
        const fetchDest = req.headers['sec-fetch-dest'] as string;

        // If they are explicitly trying to download, block if not permitted
        if (isDownloadRequest && !shareLinkInfo.downloadable) {
          return res.status(403).json({ message: 'Downloading this asset is disabled by the owner.' });
        }

        // If they paste the URL in the browser (document) but didn't click the download button, block if not permitted
        if (!isDownloadRequest && !shareLinkInfo.downloadable && fetchDest === 'document') {
          return res.status(403).json({ message: 'Direct URL viewing/downloading is disabled.' });
        }

        const result = await publicService.getFileStream(token, accessToken, type);

          if (!result) return res.status(404).json({ message: 'File not found' });
          if ('error' in result) {
              return res.status(403).json({ message: 'Access denied' });
          }

          // Serve file
          // Note: latestVersion.url in DB is stored as '/uploads/filename.ext'
        // We need to resolve this to the actual file system path
          res.setHeader('Content-Type', result.mimeType);
        const disposition = isDownloadRequest ? 'attachment' : 'inline';
        res.setHeader('Content-Disposition', `${disposition}; filename="${result.fileName}"`);
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');

        // Record egress
        if (result.teamId && result.fileSize) {
          await publicService.recordEgress({
            id: (await import('nanoid')).nanoid(),
            teamId: result.teamId,
            shareLinkId: result.shareLinkId,
            assetVersionId: result.assetVersionId,
            accessType: 'public_link',
            bytesTransferred: result.fileSize,
            fileName: result.fileName,
            mimeType: result.mimeType,
            userAgent: req.headers['user-agent'],
            ipAddress: req.ip,
            periodMonth: new Date().toISOString().slice(0, 7), // YYYY-MM
            transferredAt: new Date()
          });
        }

        const r2Configured = !!(config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint);

        if (result.path && (r2Configured || result.path.startsWith('http'))) {
          try {
            // Stream from R2 if configured or if it's an external URL
            let key = result.path;
            let isExternal = false;

            if (result.path.startsWith('http')) {
              try {
                const url = new URL(result.path);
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

            if (result.path.startsWith('http')) {
              return res.redirect(result.path);
            }
          } catch (r2Error) {
            console.error('Public R2 streaming error, falling back to local:', r2Error);
          }
        }

        if (result.path) {
          // Local fallback
          const fs = await import('fs');
          const pathModule = await import('path');
          const cleanPath = result.path.replace(/^\//, '');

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

  async addGuestComment(req: Request, res: Response, next: NextFunction) {
    try {
      const { token } = req.params;

      const validation = guestCommentSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          message: 'Invalid input',
          errors: validation.error.flatten().fieldErrors,
        });
      }

      const { guestName, content, parentId, xCoord, yCoord, videoTimestamp } = validation.data;
      const accessToken = req.query.token as string;

      const result = await publicService.addGuestComment(token, guestName, content, accessToken, parentId, xCoord, yCoord, videoTimestamp);

      if ('error' in result) {
        return res.status(403).json({ message: result.error });
      }

      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  async updateAssetStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const { token } = req.params;
      const { status } = req.body;
      const accessToken = req.query.token as string;

      // Validate status against WorkflowStatus enum
      const validStatuses = Object.values(WorkflowStatus);
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ message: 'Invalid status provided.' });
      }

      const result = await publicService.updateAssetStatus(token, status, accessToken);

      if (!result) {
        return res.status(404).json({ message: 'Asset not found' });
      }

      if ('error' in result) {
        return res.status(403).json({ message: result.error });
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async getComments(req: Request, res: Response, next: NextFunction) {
    try {
      const { token } = req.params;
      const accessToken = req.query.token as string;

      const result = await publicService.getCommentsByToken(token, accessToken);

      if ('error' in result) {
        return res.status(403).json({ message: result.error });
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async getSimpleFile(req: Request, res: Response, next: NextFunction) {
    try {
      const { folder, filename } = req.params;

      // Prevent downloading assets directly without token validation
      if (folder === 'uploads') {
        return res.status(403).json({ message: 'Direct access to raw uploads is strictly forbidden.' });
      }

      const key = `${folder}/${filename}`;

      if (config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint) {
        const command = new GetObjectCommand({
          Bucket: config.r2.publicBucket || config.r2.assetBucket,
          Key: key,
        });
        const r2Client = r2Storage.getClient();
        if (r2Client) {
          const response = await r2Client.send(command);
          if (response.Body) {
            // For simple files like avatars, we don't necessarily need strict egress tracking per user 
            // but we could add it if needed. For now, just stream.
            res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
            res.setHeader('Accept-Ranges', 'bytes');
            res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
            (response.Body as Readable).pipe(res);
            return;
          }
        }
      }

      // Local fallback
      const absolutePath = path.resolve(process.cwd(), 'uploads', filename);
      if (fs.existsSync(absolutePath)) {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
        fs.createReadStream(absolutePath).pipe(res);
      } else {
        res.status(404).json({ message: 'File not found' });
      }
    } catch (error) {
      next(error);
    }
  }
}

export const publicController = new PublicController();
