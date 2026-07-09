import { db } from '../../core/db';
import { users, updateUserSchema, changePasswordSchema, User } from '../../core/db/schema';
import { hash, compare } from 'bcryptjs';
import { IStorage } from '../../core/storage';
import { assetsService } from '../assets/assets.service';
import { teams, teamMembers, users as usersTable, assets, comments, egressTracking, oauthAccessTokens, oauthRefreshTokens } from '../../core/db/schema';
import { eq, inArray } from 'drizzle-orm';

export class UsersService {
  private storage: IStorage;

  constructor(storage: IStorage) {
    this.storage = storage;
  }

  async getAllUsers() {
    return await this.storage.getAllUsers();
  }

  async updateUser(id: string, data: any) {
    const parsedBody = updateUserSchema.safeParse(data);
    if (!parsedBody.success) {
      throw { status: 400, message: 'Invalid update data', errors: parsedBody.error.issues };
    }

    const { name, avatar } = parsedBody.data;
    const [updatedUser] = await db.update(users)
      .set({ name, avatar, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    return updatedUser;
  }

  async changePassword(id: string, data: any) {
    const parsedBody = changePasswordSchema.safeParse(data);
    if (!parsedBody.success) {
      throw { status: 400, message: 'Invalid password data', errors: parsedBody.error.issues };
    }

    const { currentPassword, newPassword } = parsedBody.data;

    const user = await db.query.users.findFirst({
      where: eq(users.id, id),
    });

    if (!user) {
      throw { status: 404, message: 'User not found' };
    }

    if (!user.hashedPassword) {
      throw { status: 400, message: 'User has no password set' };
    }

    const isPasswordValid = await compare(currentPassword, user.hashedPassword);
    if (!isPasswordValid) {
      throw { status: 401, message: 'Invalid current password' };
    }

    const hashedPassword = await hash(newPassword, 10);
    const [updatedUser] = await db.update(users)
      .set({ hashedPassword, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    return updatedUser;
  }

  async updateAvatar(id: string, avatarUrl: string) {
    const [updatedUser] = await db.update(usersTable)
      .set({ avatar: avatarUrl, updatedAt: new Date() })
      .where(eq(usersTable.id, id))
      .returning();

    return updatedUser;
  }

  async deleteAccount(userId: string) {
    // 1. Find all teams owned by the user
    const ownedTeams = await db.select().from(teams).where(eq(teams.ownerId, userId));
    
    for (const team of ownedTeams) {
      // 2. Fetch all assets for this team to delete them from storage
      const teamAssets = await assetsService.getAssets({}, team.id);
      for (const asset of teamAssets.assets) {
        await assetsService.deleteAsset(asset.id);
      }
      
      // 3. Delete team-related data that doesn't cascade in schema
      // Team members, folders, subscriptions, usage metrics etc.
      // (Note: some might already have cascades, but we're being thorough)
      await db.delete(teamMembers).where(eq(teamMembers.teamId, team.id));
      await db.delete(teams).where(eq(teams.id, team.id));
    }

    // 4. Handle cases where the user is just a member (not owner)
    await db.delete(teamMembers).where(eq(teamMembers.userId, userId));

    // 5. Finally delete the user (cascades to notifications, api_keys, oauth tokens)
    await this.storage.deleteUser(userId);
    
    return { success: true, message: 'Account and all associated data deleted successfully' };
  }

  async exportUserData(userId: string) {
    const user = await this.storage.getUser(userId);
    if (!user) throw { status: 404, message: 'User not found' };

    const [userTeams, ownedTeams, userAssets, userComments, egressLogs, oauthTokens, refreshTokens] = await Promise.all([
      db.select().from(teamMembers).where(eq(teamMembers.userId, userId)),
      db.select().from(teams).where(eq(teams.ownerId, userId)),
      db.select().from(assets).where(eq(assets.uploaderId, userId)),
      db.select().from(comments).where(eq(comments.userId, userId)),
      db.select().from(egressTracking).where(eq(egressTracking.userId, userId)),
      db.select().from(oauthAccessTokens).where(eq(oauthAccessTokens.userId, userId)),
      db.select().from(oauthRefreshTokens).where(eq(oauthRefreshTokens.userId, userId)),
    ]);

    return {
      profile: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt,
      },
      teams: {
        owned: ownedTeams.map(t => ({ id: t.id, name: t.name, createdAt: t.createdAt })),
        memberships: userTeams.map(m => ({ teamId: m.teamId, role: m.role, joinedAt: m.createdAt })),
      },
      assets: userAssets.map(a => ({
        id: a.id,
        title: a.title,
        type: a.type,
        createdAt: a.createdAt,
      })),
      comments: userComments.map(c => ({
        id: c.id,
        content: c.content,
        createdAt: c.createdAt,
      })),
      accessLogs: egressLogs.map(e => ({
        assetVersionId: e.assetVersionId,
        accessType: e.accessType,
        fileName: e.fileName,
        bytesTransferred: e.bytesTransferred,
        transferredAt: e.transferredAt,
      })),
      connectedApps: {
        activeTokens: oauthTokens.map(t => ({
          clientId: t.clientId,
          scope: t.scope,
          expiresAt: t.expiresAt,
          createdAt: t.createdAt,
        })),
        refreshTokens: refreshTokens.map(t => ({
          clientId: t.clientId,
          scope: t.scope,
          expiresAt: t.expiresAt,
          createdAt: t.createdAt,
        })),
      },
      exportDate: new Date().toISOString(),
    };
  }
}
