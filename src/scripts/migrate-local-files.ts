import { db } from '../core/db';
import { assets, assetVersions } from '../core/db/schema';
import { eq } from 'drizzle-orm';
import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';

async function migrateLocal() {
  const versions = await db
    .select({
      id: assetVersions.id,
      url: assetVersions.url,
      urlThumbnail: assetVersions.urlThumbnail,
      urlPreview: assetVersions.urlPreview,
      teamId: assets.teamId,
    })
    .from(assetVersions)
    .leftJoin(assets, eq(assetVersions.assetId, assets.id));

  let count = 0;
  const uploadsDir = path.join(process.cwd(), 'uploads');

  for (const v of versions) {
    if (!v.teamId) continue;
    
    // Original
    if (v.url) {
      const filename = path.basename(v.url);
      const oldPath = path.join(uploadsDir, filename);
      const newDir = path.join(uploadsDir, 'original', v.teamId);
      const newPath = path.join(newDir, filename);
      if (fsSync.existsSync(oldPath) && fsSync.statSync(oldPath).isFile()) {
        await fs.mkdir(newDir, { recursive: true });
        await fs.rename(oldPath, newPath);
        count++;
        console.log('Moved', filename, 'to original');
      }
    }

    // Thumbnail
    if (v.urlThumbnail) {
      const filename = path.basename(v.urlThumbnail);
      const oldPath = path.join(uploadsDir, filename);
      const newDir = path.join(uploadsDir, 'thumbnails', v.teamId);
      const newPath = path.join(newDir, filename);
      if (fsSync.existsSync(oldPath) && fsSync.statSync(oldPath).isFile()) {
        await fs.mkdir(newDir, { recursive: true });
        await fs.rename(oldPath, newPath);
        count++;
        console.log('Moved', filename, 'to thumbnails');
      }
    }

    // Preview
    if (v.urlPreview) {
      const filename = path.basename(v.urlPreview);
      const oldPath = path.join(uploadsDir, filename);
      const newDir = path.join(uploadsDir, 'preview', v.teamId);
      const newPath = path.join(newDir, filename);
      if (fsSync.existsSync(oldPath) && fsSync.statSync(oldPath).isFile()) {
        await fs.mkdir(newDir, { recursive: true });
        
        // Ensure we don't accidentally try to move the same file if preview and original point to the exact same file
        if (oldPath !== newPath && fsSync.existsSync(oldPath)) {
            await fs.rename(oldPath, newPath);
            count++;
            console.log('Moved', filename, 'to preview');
        }
      }
    }
  }
  
  console.log('Done moving local files. Total moved:', count);
  process.exit(0);
}

migrateLocal().catch(e => { console.error(e); process.exit(1); });
