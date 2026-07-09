import { db } from '@core/db';
import { Folder, folders } from '@core/db/schema';
import { eq, and, isNull } from 'drizzle-orm';
import { nanoid } from 'nanoid';
import { createStorage, IStorage } from '@core/storage';
import { SubscriptionService } from '@api/subscriptions/subscriptions.service';
import { assetsService } from '@api/assets/assets.service';

export class FoldersService {
  private storage: IStorage;
  private subService: SubscriptionService;

  constructor(storage: IStorage) {
    this.storage = storage;
    this.subService = new SubscriptionService(storage);
  }

  async getFolders(teamId: string, parentId?: string | null, getAll?: boolean): Promise<Folder[]> {
    const whereClause = getAll
      ? eq(folders.teamId, teamId)
      : and(
          eq(folders.teamId, teamId),
          parentId === null || parentId === 'null' ? isNull(folders.parentId) : eq(folders.parentId, parentId as string)
        );

    return db.query.folders.findMany({
      where: whereClause,
    });
  }

  async createFolder(name: string, teamId: string, parentId?: string): Promise<Folder> {
    const [newFolder] = await db.insert(folders).values({
      id: nanoid(),
      name,
      teamId,
      parentId,
    }).returning();

    // Increment usage
    await this.subService.incrementUsage(teamId, 'foldersCount');

    return newFolder;
  }

  async getFolderById(id: string): Promise<Folder | undefined> {
    return db.query.folders.findFirst({
      where: eq(folders.id, id),
    });
  }

  async getFolderAncestry(id: string): Promise<Folder[]> {
    const ancestors: Folder[] = [];
    let currentId: string | null | undefined = id;

    while (currentId) {
      const folder = await this.getFolderById(currentId);
      if (!folder) break;
      ancestors.unshift(folder);
      currentId = folder.parentId;

      // Safety break for cycles (though cycles should be prevented on write)
      if (ancestors.length > 20) break;
    }
    return ancestors;
  }

  private async isDescendant(possibleAncestorId: string, possibleDescendantId: string): Promise<boolean> {
    if (possibleAncestorId === possibleDescendantId) {
      return true; // A folder is its own descendant in this context for cycle prevention
    }

    const descendants = await db.query.folders.findMany({
      where: eq(folders.parentId, possibleAncestorId),
    });

    for (const descendant of descendants) {
      if (descendant.id === possibleDescendantId) {
        return true;
      }
      if (await this.isDescendant(descendant.id, possibleDescendantId)) {
        return true;
      }
    }
    return false;
  }

  async updateFolder(id: string, name?: string, parentId?: string): Promise<Folder | undefined> {
    const existingFolder = await this.getFolderById(id);
    if (!existingFolder) {
      return undefined;
    }

    if (parentId !== undefined && parentId !== existingFolder.parentId) {
    // Prevent moving a folder into itself or its descendants (cycle detection)
      if (await this.isDescendant(id, parentId)) {
        throw new Error('Cannot move a folder into itself or one of its descendants.');
      }
    }

    const [updatedFolder] = await db.update(folders)
      .set({
        name: name ?? existingFolder.name,
        parentId: parentId === null ? null : parentId ?? existingFolder.parentId, // Allow setting parentId to null
        updatedAt: new Date(),
      })
      .where(eq(folders.id, id))
      .returning();

    return updatedFolder;
  }

  async deleteFolder(id: string): Promise<boolean> {
    const folder = await this.getFolderById(id);
    if (!folder) return false;

    // 1. Find all assets in this folder
    const assetsInFolder = await this.storage.getAssets({ folderId: id }, folder.teamId);

    // 2. Delete each asset (this will handle R2 deletion and usage decrement)
    for (const asset of assetsInFolder) {
      await assetsService.deleteAsset(asset.id);
    }

    // 3. Find and delete all subfolders recursively
    const subfolders = await this.getFolders(folder.teamId, id);
    for (const sub of subfolders) {
      await this.deleteFolder(sub.id);
    }

    // 4. Finally delete the folder record
    const result = await db.delete(folders).where(eq(folders.id, id)).returning();

    if (result.length > 0) {
      // Decrement usage
      await this.subService.decrementUsage(folder.teamId, 'foldersCount');
      return true;
    }
    return false;
  }
}

export const foldersService = new FoldersService(createStorage(db));

