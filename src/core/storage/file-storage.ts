import { r2Storage } from './r2-storage';
import { processFile } from '../lib/file-processor';
import fs from 'fs/promises';
import path from 'path';
import { config } from '../../config';

import { AssetMetadata } from '../../types';

export interface UploadResult {
  url: string;
  thumbnailUrl?: string;
  previewUrl?: string;
  hlsUrl?: string;
  metadata?: Partial<AssetMetadata>;
}

export async function uploadAssetFile(file: Express.Multer.File, teamId: string): Promise<UploadResult> {
  const processedPaths = await processFile(file);
  
  if (config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint) {
    // Upload original file
    const originalKey = `original/${teamId}/${file.filename}`;
    const originalUrl = await r2Storage.uploadFile(file.path, originalKey, file.mimetype, false);
    
    let thumbnailUrl: string | undefined;
    let previewUrl: string | undefined;
    let hlsUrl: string | undefined;

    if (processedPaths.thumbnailUrl) {
      const thumbPath = path.join(process.cwd(), processedPaths.thumbnailUrl.startsWith('/') ? processedPaths.thumbnailUrl.substring(1) : processedPaths.thumbnailUrl);
      const thumbKey = `thumbnails/${teamId}/${path.basename(thumbPath)}`;
      thumbnailUrl = await r2Storage.uploadFile(thumbPath, thumbKey, 'image/webp', false);
      await fs.unlink(thumbPath).catch(() => {});
    }

    if (processedPaths.previewUrl && processedPaths.previewUrl !== `/${file.path}`) {
      const previewPath = path.join(process.cwd(), processedPaths.previewUrl.startsWith('/') ? processedPaths.previewUrl.substring(1) : processedPaths.previewUrl);
      const previewKey = `preview/${teamId}/${path.basename(previewPath)}`;
      previewUrl = await r2Storage.uploadFile(previewPath, previewKey, 'image/webp', false);
      await fs.unlink(previewPath).catch(() => {});
    } else if (processedPaths.previewUrl === `/${file.path}`) {
      previewUrl = originalUrl;
    }

    if (processedPaths.hlsUrl) {
      const hlsLocPath = path.join(process.cwd(), processedPaths.hlsUrl.startsWith('/') ? processedPaths.hlsUrl.substring(1) : processedPaths.hlsUrl);
      const hlsDir = path.dirname(hlsLocPath);
      const hlsDirName = path.basename(hlsDir);

      // We assume the hlsUrl points to index.m3u8 inside a folder
      const files = await fs.readdir(hlsDir);

      for (const f of files) {
        const filePath = path.join(hlsDir, f);
        const fileKey = `hls/${teamId}/${hlsDirName}/${f}`;
        const mime = f.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/MP2T';
        await r2Storage.uploadFile(filePath, fileKey, mime, false);
        await fs.unlink(filePath).catch(() => { });
      }
      await fs.rmdir(hlsDir).catch(() => { }); // Remove the empty directory

      // The return URL should point to the playlist
      hlsUrl = `hls/${teamId}/${hlsDirName}/index.m3u8`;
    }

    // Clean up original file
    await fs.unlink(file.path).catch(() => {});

    return {
      url: originalUrl,
      thumbnailUrl,
      previewUrl,
      hlsUrl,
      metadata: processedPaths.metadata
    };
  }

  // Fallback to local
  let hlsUrl: string | undefined;

  const originalDir = path.join(process.cwd(), 'uploads', 'original', teamId);
  await fs.mkdir(originalDir, { recursive: true });
  const localFileName = path.join(originalDir, file.filename);
  await fs.rename(file.path, localFileName).catch(() => {});
  
  // if thumbnail exists
  if (processedPaths.thumbnailUrl) {
    const thumbDir = path.join(process.cwd(), 'uploads', 'thumbnails', teamId);
    await fs.mkdir(thumbDir, { recursive: true });
    
    const thumbFile = path.basename(processedPaths.thumbnailUrl);
    const thumbDest = path.join(thumbDir, thumbFile);
    const thumbSrc = path.join(process.cwd(), processedPaths.thumbnailUrl.startsWith('/') ? processedPaths.thumbnailUrl.substring(1) : processedPaths.thumbnailUrl);
    
    await fs.rename(thumbSrc, thumbDest).catch(() => {});
    processedPaths.thumbnailUrl = `/uploads/thumbnails/${teamId}/${thumbFile}`;
  }
  
  if (processedPaths.previewUrl && processedPaths.previewUrl !== `/${file.path}`) {
     const previewDir = path.join(process.cwd(), 'uploads', 'preview', teamId);
     await fs.mkdir(previewDir, { recursive: true });
     const previewFile = path.basename(processedPaths.previewUrl);
     const previewDest = path.join(previewDir, previewFile);
     const previewSrc = path.join(process.cwd(), processedPaths.previewUrl.startsWith('/') ? processedPaths.previewUrl.substring(1) : processedPaths.previewUrl);
     await fs.rename(previewSrc, previewDest).catch(() => {});
     processedPaths.previewUrl = `/uploads/preview/${teamId}/${previewFile}`;
  } else if (processedPaths.previewUrl === `/${file.path}`) {
     processedPaths.previewUrl = `/uploads/original/${teamId}/${file.filename}`;
  }

  if (processedPaths.hlsUrl) {
    const hlsLocPath = path.join(process.cwd(), processedPaths.hlsUrl.startsWith('/') ? processedPaths.hlsUrl.substring(1) : processedPaths.hlsUrl);
    const hlsDir = path.dirname(hlsLocPath);
    const hlsDirName = path.basename(hlsDir);

    // Create uploads/hls directory if not exists
    const uploadsHlsDir = path.join(process.cwd(), 'uploads', 'hls', teamId, hlsDirName);
    await fs.mkdir(uploadsHlsDir, { recursive: true });

    // Move files
    const files = await fs.readdir(hlsDir);
    for (const f of files) {
      await fs.rename(path.join(hlsDir, f), path.join(uploadsHlsDir, f));
    }
    await fs.rmdir(hlsDir).catch(() => { });

    // Use relative path stored in DB, controller will resovle it
    hlsUrl = `hls/${teamId}/${hlsDirName}/index.m3u8`;
  }

  return {
    url: `/uploads/original/${teamId}/${file.filename}`,
    thumbnailUrl: processedPaths.thumbnailUrl,
    previewUrl: processedPaths.previewUrl,
    hlsUrl,
    metadata: processedPaths.metadata
  };
}

export async function uploadSimpleFile(file: Express.Multer.File, folder: string = 'general'): Promise<string> {
  if (config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint) {
    const key = `${folder}/${file.filename}`;
    await r2Storage.uploadFile(file.path, key, file.mimetype, true);
    await fs.unlink(file.path).catch(() => {});
    const publicUrl = config.r2.publicUrl?.replace(/\/$/, '') ?? '';
    return `${publicUrl}/${key}`;
  }
  return `/uploads/${file.filename}`;
}

export async function uploadBufferToStorage(buffer: Buffer, filename: string, mimeType: string, folder: string = 'general', isPublic: boolean = false): Promise<string> {
  if (config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint) {
    const key = `${folder}/${filename}`;
    return await r2Storage.uploadBuffer(buffer, key, mimeType, isPublic);
  }
  
  // Local fallback
  const filePath = path.join('uploads', filename);
  await fs.writeFile(filePath, buffer);
  return `/uploads/${filename}`;
}

export async function deleteAssetFile(url: string, thumbnailUrl?: string | null, previewUrl?: string | null, hlsUrl?: string | null) {
  if (config.r2.accessKeyId && config.r2.secretAccessKey && config.r2.endpoint) {
    await r2Storage.deleteFile(url);
    if (thumbnailUrl) await r2Storage.deleteFile(thumbnailUrl);
    if (previewUrl && previewUrl !== url) await r2Storage.deleteFile(previewUrl);
    
    // Delete HLS directory
    if (hlsUrl) {
      const hlsDir = path.dirname(hlsUrl);
      await r2Storage.deleteDirectory(hlsDir);
    }
  } else {
    // Local delete
    const paths = [url, thumbnailUrl, previewUrl].filter(Boolean) as string[];
    for (const p of paths) {
      const fullPath = path.join(process.cwd(), p.startsWith('/') ? p.substring(1) : p);
      await fs.unlink(fullPath).catch(() => {});
    }

    // Delete HLS directory locally
    if (hlsUrl) {
      const hlsDir = path.join(process.cwd(), 'uploads', path.dirname(hlsUrl));
      await fs.rm(hlsDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}
