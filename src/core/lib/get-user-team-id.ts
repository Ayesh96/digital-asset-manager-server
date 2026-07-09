import { eq } from 'drizzle-orm';
import { db } from '../db';
import { teamMembers } from '../db/schema';

export async function getUserTeamId(userId: string): Promise<string | null> {
  const member = await db.query.teamMembers.findFirst({
    where: eq(teamMembers.userId, userId),
    columns: { teamId: true },
  });
  return member?.teamId || null;
}
