import { db } from '../core/db';
import { assets, assetVersions, usageMetrics, folders, teamMembers, teams } from '../core/db/schema';
import { eq, sql } from 'drizzle-orm';

async function recalculateUsage(teamId: string) {
  console.log(`Recalculating usage for team: ${teamId}`);

  // 1. Calculate Assets Count
  const [assetCountResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(assets)
    .where(eq(assets.teamId, teamId));
  
  const assetCount = Number(assetCountResult?.count || 0);

  // 2. Calculate Storage Used
  const [storageResult] = await db
    .select({ totalSize: sql<number>`sum(COALESCE(file_size, 0))` })
    .from(assetVersions)
    .innerJoin(assets, eq(assetVersions.assetId, assets.id))
    .where(eq(assets.teamId, teamId));

  const storageUsed = Number(storageResult?.totalSize || 0);

  // 3. Calculate Folders Count
  const [folderCountResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(folders)
    .where(eq(folders.teamId, teamId));

  const folderCount = Number(folderCountResult?.count || 0);

  // 4. Calculate Team Members Count
  const [memberCountResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, teamId));

  const memberCount = Number(memberCountResult?.count || 0);

  console.log(`- Assets: ${assetCount}`);
  console.log(`- Storage: ${storageUsed} bytes`);
  console.log(`- Folders: ${folderCount}`);
  console.log(`- Members: ${memberCount}`);

  // Update usage_metrics
  await db
    .update(usageMetrics)
    .set({
      assetsCount: assetCount,
      storageUsedBytes: storageUsed,
      foldersCount: folderCount,
      teamMembersCount: memberCount,
      updatedAt: new Date(),
    })
    .where(eq(usageMetrics.teamId, teamId));

  console.log('Usage metrics updated successfully.');
}

async function run() {
  const teamId = process.argv[2];
  if (!teamId) {
    console.log('Usage: npx ts-node server/src/scripts/recalculate-usage.ts <teamId>');
    
    // Fallback: list all teams if none provided
    const allTeams = await db.select().from(teams);
    console.log('\nAvailable Teams:');
    allTeams.forEach(t => console.log(`${t.id} - ${t.name}`));
    process.exit(1);
  }

  try {
    await recalculateUsage(teamId);
    process.exit(0);
  } catch (error) {
    console.error('Error during recalculation:', error);
    process.exit(1);
  }
}

run();
