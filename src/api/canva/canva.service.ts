import { db } from '../../core/db';
import { assets, assetVersions } from '../../core/db/schema';
import { eq } from 'drizzle-orm';
import { uploadBufferToStorage } from '../../core/storage/file-storage';
import { getUserTeamId } from '../../core/lib/get-user-team-id';

class CanvaService {
  async getAssetsForUser(userId: string) {
    const userAssets = await db.query.assets.findMany({
      where: eq(assets.uploaderId, userId),
      with: {
        versions: {
          orderBy: (versions, { desc }) => [desc(versions.createdAt)],
          limit: 1, // Get only the latest version
        },
      },
    });

    return userAssets.map((asset) => {
      const latestVersion = asset.versions[0];
      return {
        id: asset.id,
        title: asset.title,
        type: asset.type,
        publicUrl: latestVersion?.url || '', // Assuming 'url' is the publicly accessible URL
        thumbnailUrl: latestVersion?.url || '', // For simplicity, using same as publicUrl, can be improved
      };
    });
  }

  async importCanvaDesign(
    userId: string,
    title: string,
    canvaDesignUrl?: string,
    base64ImageData?: string
  ) {
    const teamId = await getUserTeamId(userId);

    if (!teamId) {
      throw new Error("User is not associated with a team.");
    }

    let publicUrl: string | undefined;
    let type: 'file' | 'link';
    let fileName: string | undefined;
    let mimeType: string | undefined;
    let fileSize: number | undefined;

    if (canvaDesignUrl) {
      // If a URL is provided, treat it as a link asset
      type = 'link';
      publicUrl = canvaDesignUrl;
      fileName = canvaDesignUrl.substring(canvaDesignUrl.lastIndexOf('/') + 1);
      mimeType = 'image/png'; // Defaulting for now, can be improved with URL inspection
    } else if (base64ImageData) {
      // If base64 data is provided, save it as a file
      type = 'file';
      const [header, data] = base64ImageData.split(',');
      const fileBuffer = Buffer.from(data, 'base64');

      mimeType = header.match(/data:(.*?);/)?.[1] || 'application/octet-stream';
      fileSize = fileBuffer.length;
      const id = (await import('uuid')).v4();
      fileName = `canva-design-${id}.${mimeType.split('/')[1] || 'png'}`; // Generate unique filename

      publicUrl = await uploadBufferToStorage(fileBuffer, fileName, mimeType, 'canva');
    } else {
      throw new Error('Either canvaDesignUrl or base64ImageData must be provided.');
    }

    // Create a new asset
    const newAsset = await db.insert(assets).values({
      title,
      description: 'Imported from Canva',
      type: type,
      uploaderId: userId,
      teamId: teamId, // Use the provided teamId
      workflowStatus: 'Completed',
    }).returning().then(res => res[0]);

    if (!newAsset) {
      throw new Error('Failed to create new asset');
    }

    // Create a new asset version
    await db.insert(assetVersions).values({
      assetId: newAsset.id,
      version: '1.0',
      type: type,
      url: publicUrl,
      fileName: fileName,
      fileSize: fileSize,
      mimeType: mimeType,
      uploaderId: userId,
    });

    return newAsset;
  }
}

export const canvaService = new CanvaService();