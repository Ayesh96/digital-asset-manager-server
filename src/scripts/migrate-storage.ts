import { db } from '../core/db';
import { assets, assetVersions } from '../core/db/schema';
import { eq, isNotNull } from 'drizzle-orm';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { config } from '../config';
import { r2Storage } from '../core/storage/r2-storage';
import { CopyObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

async function copyAndMoveS3(client: any, bucket: string, oldKey: string, newKey: string) {
  try {
    // Copy the object
    const copyCommand = new CopyObjectCommand({
      Bucket: bucket,
      CopySource: `${bucket}/${oldKey}`,
      Key: newKey,
    });
    await client.send(copyCommand);

    // Delete the old object
    const deleteCommand = new DeleteObjectCommand({
      Bucket: bucket,
      Key: oldKey,
    });
    await client.send(deleteCommand);
    return true;
  } catch (err: any) {
    console.error(`Error moving S3 object ${oldKey} -> ${newKey}:`, err.message);
    return false;
  }
}

async function startMigration() {
  console.log('Starting Storage Migration...');

  const R2Client = r2Storage.getClient();
  const usingR2 = !!R2Client && !!config.r2.assetBucket;
  const BUCKET = config.r2.assetBucket || '';

  // Fetch all asset versions with their parent asset to get the teamId
  const allVersions = await db
    .select({
      id: assetVersions.id,
      url: assetVersions.url,
      urlThumbnail: assetVersions.urlThumbnail,
      urlPreview: assetVersions.urlPreview,
      teamId: assets.teamId,
    })
    .from(assetVersions)
    .leftJoin(assets, eq(assetVersions.assetId, assets.id));

  let migratedCount = 0;

  for (const version of allVersions) {
    if (!version.teamId) continue;
    
    let updatedUrls = false;
    let url = version.url;
    let urlThumbnail = version.urlThumbnail;
    let urlPreview = version.urlPreview;

    const teamId = version.teamId;

    if (usingR2) {
      // 1. Process URL
      if (url && !url.startsWith('original/') && !url.startsWith('http')) {
        const newKey = `original/${teamId}/${path.basename(url)}`;
        const moved = await copyAndMoveS3(R2Client, BUCKET, url, newKey);
        if (moved) {
          url = newKey;
          updatedUrls = true;
        }
      }

      // 2. Process URL Thumbnail
      if (urlThumbnail && !urlThumbnail.startsWith('thumbnails/') && !urlThumbnail.startsWith('http')) {
        const newKey = `thumbnails/${teamId}/${path.basename(urlThumbnail)}`;
        const moved = await copyAndMoveS3(R2Client, BUCKET, urlThumbnail, newKey);
        if (moved) {
          urlThumbnail = newKey;
          updatedUrls = true;
        }
      }

      // 3. Process URL Preview
      if (urlPreview && !urlPreview.startsWith('preview/') && !urlPreview.startsWith('http')) {
        const newKey = `preview/${teamId}/${path.basename(urlPreview)}`;
        // if old preview was just the original file with no preview folder (it was just the same key)
        const isSameAsOriginal = (version.url === version.urlPreview);
        
        if (isSameAsOriginal && url !== version.url) {
          // It was identical to the original, and we already updated `url` above.
          urlPreview = url;
          updatedUrls = true;
        } else {
          // Specifically handles preview/ folder keys that might have been previews/ earlier or just root
          // But our newly generated ones will go to preview/{teamId}/
          const prevKeyToCopy = version.urlPreview;
          if (prevKeyToCopy) {
            const moved = await copyAndMoveS3(R2Client, BUCKET, prevKeyToCopy, newKey);
            if (moved) {
              urlPreview = newKey;
              updatedUrls = true;
            }
          }
        }
      }
    } else {
      // Local fallback
      const processLocal = async (oldUrl: string, targetFolder: string) => {
        if (!oldUrl || oldUrl.includes(`/${targetFolder}/${teamId}/`)) return oldUrl;
        
        const filename = path.basename(oldUrl);
        const newPathSegment = `/uploads/${targetFolder}/${teamId}/${filename}`;
        
        const oldFilePath = path.join(process.cwd(), oldUrl.startsWith('/') ? oldUrl.substring(1) : oldUrl);
        const newFilePath = path.join(process.cwd(), 'uploads', targetFolder, teamId, filename);
        
        if (fsSync.existsSync(oldFilePath)) {
          await fs.mkdir(path.dirname(newFilePath), { recursive: true });
          await fs.rename(oldFilePath, newFilePath);
          return newPathSegment;
        }
        return oldUrl; // No changes if file doesn't exist
      };

      if (url) {
        const newUrl = await processLocal(url, 'original');
        if (newUrl !== url) {
          url = newUrl;
          updatedUrls = true;
        }
      }

      if (urlThumbnail) {
        const newUrlT = await processLocal(urlThumbnail, 'thumbnails');
        if (newUrlT !== urlThumbnail) {
          urlThumbnail = newUrlT;
          updatedUrls = true;
        }
      }

      if (urlPreview) {
        const isSameAsOriginal = (version.url === version.urlPreview);
        if (isSameAsOriginal && url !== version.url) {
          urlPreview = url;
          updatedUrls = true;
        } else {
          const newUrlP = await processLocal(urlPreview, 'preview');
          if (newUrlP !== urlPreview) {
            urlPreview = newUrlP;
            updatedUrls = true;
          }
        }
      }
    }

    if (updatedUrls) {
      await db
        .update(assetVersions)
        .set({
          url,
          urlThumbnail,
          urlPreview,
        })
        .where(eq(assetVersions.id, version.id));
      
      console.log(`Updated paths in DB for AssetVersion ${version.id}`);
      migratedCount++;
    }
  }

  console.log(`\nMigration completed! Successfully updated paths for ${migratedCount} asset version(s).`);
  process.exit(0);
}

startMigration().catch((error) => {
  console.error('Migration failed:', error);
  process.exit(1);
});
