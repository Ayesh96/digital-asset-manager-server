
import { db } from './core/db/index';
import { assets, assetVersions } from './core/db/schema';
import { WorkflowStatus } from './types/enums';

async function seedAssets() {
  const teamId = '5ba1ee4b-3d05-44f4-a1d6-51c9891d6eae';
  const uploaderId = '27dda44e-677e-4065-9e46-a9831b696e3a';

  console.log('Seeding 60 assets...');

  for (let i = 1; i <= 60; i++) {
    const [asset] = await db.insert(assets).values({
      teamId,
      uploaderId,
      title: `Test Asset ${i}`,
      description: `Description for asset ${i}`,
      type: 'file',
      workflowStatus: WorkflowStatus.Draft,
    }).returning();

    await db.insert(assetVersions).values({
      assetId: asset.id,
      version: '1.0.0',
      type: 'image',
      url: 'https://picsum.photos/200/300',
      fileName: `asset_${i}.jpg`,
      fileSize: 1024 * 1024,
      mimeType: 'image/jpeg',
      uploaderId,
    });
  }

  console.log('Seeding complete!');
  process.exit(0);
}

seedAssets();
