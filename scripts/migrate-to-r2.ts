import { db } from '../src/core/db';
import { assetVersions } from '../src/core/db/schema';
import { eq, like, or } from 'drizzle-orm';
import { r2Storage } from '../src/core/storage/r2-storage';
import path from 'path';
import fs from 'fs/promises';

async function migrate() {
  console.log('Starting migration to R2...');

  const versions = await db.select().from(assetVersions).where(
    or(
      like(assetVersions.url, '/uploads/%'),
      like(assetVersions.urlThumbnail, '/uploads/%'),
      like(assetVersions.urlPreview, '/uploads/%')
    )
  );

  console.log(`Found ${versions.length} versions to migrate.`);

  for (const version of versions) {
    console.log(`Migrating version ${version.id}...`);
    const updates: any = {};

    if (version.url?.startsWith('/uploads/')) {
      const localPath = path.join(process.cwd(), version.url.substring(1));
      const key = version.url.substring(9); // remove /uploads/
      try {
        const newUrl = await r2Storage.uploadFile(localPath, key, version.type || 'application/octet-stream');
        updates.url = newUrl;
        console.log(`  Uploaded original: ${newUrl}`);
      } catch (e) {
        console.error(`  Failed to upload original ${localPath}:`, e);
      }
    }

    if (version.urlThumbnail?.startsWith('/uploads/')) {
      const localPath = path.join(process.cwd(), version.urlThumbnail.substring(1));
      const key = `thumbnails/${path.basename(localPath)}`;
      try {
        const newUrl = await r2Storage.uploadFile(localPath, key, 'image/webp');
        updates.urlThumbnail = newUrl;
        console.log(`  Uploaded thumbnail: ${newUrl}`);
      } catch (e) {
        console.error(`  Failed to upload thumbnail ${localPath}:`, e);
      }
    }

    if (version.urlPreview?.startsWith('/uploads/')) {
      const localPath = path.join(process.cwd(), version.urlPreview.substring(1));
      const key = `previews/${path.basename(localPath)}`;
      try {
        const newUrl = await r2Storage.uploadFile(localPath, key, 'image/webp');
        updates.urlPreview = newUrl;
        console.log(`  Uploaded preview: ${newUrl}`);
      } catch (e) {
        console.error(`  Failed to upload preview ${localPath}:`, e);
      }
    }

    if (Object.keys(updates).length > 0) {
      await db.update(assetVersions).set(updates).where(eq(assetVersions.id, version.id));
      console.log(`  Updated database for ${version.id}`);
    }
  }

  console.log('Migration complete!');
  process.exit(0);
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
