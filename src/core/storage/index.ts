import {
  users,
  assetVersions,
  comments,
  teams,
  teamMembers,
  invitations,
  type User,
  type InsertUser,
  type Asset,
  type InsertAsset,
  type AssetVersion,
  type InsertAssetVersion,
  type Comment,
  type InsertComment,
  type AssetWithRelations,
  type CommentWithUser,
  type Team,
  type InsertTeam,
  type TeamMember,
  type InsertTeamMember,
  type Invitation,
  type InsertInvitation,
  type InvitationWithTeam,
  type CommentMention,
  type InsertCommentMention,
  commentMentions,
  shareLinks,
  type ShareLink,
  assets,
  type InsertShareLink,
  assetWorkflowAudit,
  type AssetWorkflowAudit,
  subscriptions,
  type Subscription,
  subscriptionPlans,
  type SubscriptionPlan,
  coupons,
  type Coupon,
  couponRedemptions,
  type CouponRedemption,
  usageMetrics,
  type UsageMetrics,
  egressTracking,
  type EgressTracking,
  subscriptionHistory,
  type SubscriptionHistory,
} from '../db/schema';
import { db, pool } from '../db';
import { eq, desc, and, ilike, or, inArray, isNull, SQLWrapper, sql, lte } from 'drizzle-orm';
import session from 'express-session';
import connectPg from 'connect-pg-simple';
import { WorkflowStatus, AssetMetadata, PlanFeatures } from "../../types";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User>;
  getUserByVerificationToken(token: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  deleteUser(id: string): Promise<void>;

  // Teams
  createTeam(team: InsertTeam): Promise<Team>;
  createTeamMember(teamMember: InsertTeamMember): Promise<TeamMember>;
  getTeamById(teamId: string): Promise<Team | undefined>;
  getTeamByUserId(userId: string): Promise<Team | undefined>;
  getTeamMember(
    userId: string,
    teamId: string
  ): Promise<TeamMember | undefined>;
  getInvitationByEmail(
    email: string,
    teamId: string
  ): Promise<Invitation | undefined>;
  createInvitation(invitation: InsertInvitation): Promise<Invitation>;
  getInvitationByToken(token: string): Promise<InvitationWithTeam | undefined>;
  getInvitationById(id: string): Promise<Invitation | undefined>;
  getPendingInvitations(teamId: string): Promise<Invitation[]>;
  updateInvitation(id: string, updates: Partial<InsertInvitation>): Promise<Invitation | undefined>;
  deleteInvitation(token: string): Promise<void>;
  deleteInvitationById(id: string): Promise<void>;
  getTeamMembers(teamId: string): Promise<(TeamMember & { user: User; status: string })[]>;
  removeTeamMember(userId: string, teamId: string): Promise<void>;
  getTeamIdByUserId(userId: string): Promise<string | null>;

  getAssets(
    filters?: {
      workflowStatus?: string;
      type?: string;
      search?: string;
      uploaderId?: string;
      metadata?: Partial<AssetMetadata>;
      folderId?: string;
    },
    teamId?: string
  ): Promise<AssetWithRelations[]>;

  // Assets
  getAssetWithAllVersions(id: string): Promise<AssetWithRelations | undefined>;
  createAsset(asset: InsertAsset): Promise<Asset>;
  updateAsset(id: string, updates: Partial<InsertAsset>, userId?: string): Promise<Asset | undefined>;
  deleteAsset(id: string): Promise<boolean>;

  // Asset versions
  createAssetVersion(version: InsertAssetVersion): Promise<AssetVersion>;
  updateAssetVersion(
    id: string,
    updates: Partial<InsertAssetVersion>
  ): Promise<AssetVersion | undefined>;
  getAssetVersions(
    assetId: string
  ): Promise<(AssetVersion & { uploader?: User })[]>;

  getAssetVersionById(id: string): Promise<(AssetVersion & { asset: Asset }) | undefined>;

  // Comments
  createComment(comment: InsertComment): Promise<Comment>;
  getComments(assetVersionId: string): Promise<CommentWithUser[]>;
  createCommentMentions(commentId: string, userIds: string[]): Promise<void>;

  // Analytics
  getAssetStats(teamId: string): Promise<{
    totalAssets: number;
    pendingReviewAssets: number;
    approvedAssets: number;
    approvedLastMonth: number;
    approvedPreviousMonth: number;
    rejectedAssets: number;
    draftAssets: number;
    completedAssets: number;
    changesRequestedAssets: number;
    inRevisionAssets: number;
    archivedAssets: number;
  }>;

  getUploadTrends(teamId: string): Promise<{ date: string; count: number }[]>;

  getReviewPerformance(teamId: string): Promise<{ avgReviewTime: number }>;
  getAssetTypeDistribution(
    teamId: string
  ): Promise<{ type: string; count: number }[]>;
  getTeamPerformance(
    teamId: string
  ): Promise<{
    topUploaders: { userId: string; count: number; user: User }[];
    topReviewers: { userId: string; count: number; user: User }[];
  }>;
  getAssetVersioningStats(teamId: string): Promise<{ avgVersions: number }>;
  getCommentStats(
    teamId: string
  ): Promise<{ totalComments: number; avgCommentsPerAsset: number }>;

  sessionStore: session.Store;

  // Share Links
  createShareLink(shareLink: InsertShareLink): Promise<ShareLink>;
  getShareLinkById(id: string): Promise<ShareLink | undefined>;
  getShareLinkByToken(token: string): Promise<ShareLink | undefined>;
  getShareLinksByTeam(teamId: string): Promise<(ShareLink & { assetVersion: AssetVersion & { asset: Asset } })[]>; // Updated
  deleteShareLink(id: string): Promise<void>;
  updateShareLink(id: string, updates: Partial<Pick<ShareLink, 'downloadable' | 'enableCommenting' | 'enableReview'>>): Promise<ShareLink>;
  incrementShareLinkView(id: string): Promise<void>;

  // Comments
  getCommentsByShareLink(shareLinkId: string): Promise<Comment[]>;

  // Workflow Audit
  logWorkflowChange(params: {
    assetId: string;
    fromStatus?: string;
    toStatus: string;
    changedBy?: string;
    reason?: string;
    assetVersionId?: string;
  }): Promise<AssetWorkflowAudit>;
  getWorkflowHistory(assetId: string): Promise<AssetWorkflowAudit[]>;
  getWorkflowAnalytics(teamId: string): Promise<{
    rejectionRate: number;
    averageRevisions: number;
    resolutionTimeByStatus: Record<string, number>;
    statusTransitionPatterns: Array<{
      from: string;
      to: string;
      count: number;
      avgTime: number;
    }>;
  }>;

  // Subscriptions & Plans
  getSubscription(teamId: string): Promise<Subscription | undefined>;
  createSubscription(subscription: any): Promise<Subscription>;
  updateSubscription(id: string, updates: Partial<Subscription>): Promise<Subscription>;
  getPlan(planId: string): Promise<SubscriptionPlan | undefined>;
  getAllPlans(): Promise<SubscriptionPlan[]>;
  getSubscriptionHistory(subscriptionId: string): Promise<SubscriptionHistory[]>;
  logSubscriptionHistory(history: any): Promise<SubscriptionHistory>;

  // Maintenance
  getExpiredTrials(now: Date): Promise<Subscription[]>;
  getExpiredSubscriptions(now: Date): Promise<Subscription[]>;
  getAllTeams(): Promise<Team[]>;
  updateTeam(id: string, updates: Partial<Team>): Promise<Team>;

  // Coupons
  getCouponByCode(code: string): Promise<Coupon | undefined>;
  getCouponRedemption(teamId: string, couponId: string): Promise<CouponRedemption | undefined>;
  createCouponRedemption(redemption: any): Promise<CouponRedemption>;
  incrementCouponRedemptions(id: string): Promise<void>;

  // Usage & Egress
  getUsage(teamId: string): Promise<UsageMetrics | undefined>;
  updateUsage(teamId: string, updates: Partial<UsageMetrics>): Promise<UsageMetrics>;
  createUsage(usage: any): Promise<UsageMetrics>;
  recordEgress(egress: any): Promise<EgressTracking>;
  getEgressStats(teamId: string, periodMonth: string): Promise<EgressTracking[]>;
}

export class DatabaseStorage implements IStorage {
  private db: typeof db;
  sessionStore: session.Store;

  constructor(dbInstance: typeof db) {
    this.db = dbInstance;
    this.sessionStore = new PostgresSessionStore({
      pool: pool,
      createTableIfMissing: true,
    });
  }

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await this.db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User> {
    const [user] = await this.db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async getUserByVerificationToken(token: string): Promise<User | undefined> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.verificationToken, token));
    return user || undefined;
  }

  async getAllUsers(): Promise<User[]> {
    return await this.db.select().from(users);
  }

  async deleteUser(id: string): Promise<void> {
    await this.db.delete(users).where(eq(users.id, id));
  }

  async createTeam(insertTeam: InsertTeam): Promise<Team> {
    const [team] = await this.db.insert(teams).values(insertTeam).returning();
    return team;
  }

  async createTeamMember(
    insertTeamMember: InsertTeamMember
  ): Promise<TeamMember> {
    const [teamMember] = await this.db
      .insert(teamMembers)
      .values(insertTeamMember)
      .returning();
    return teamMember;
  }

  async getTeamById(teamId: string): Promise<Team | undefined> {
    const [team] = await this.db
      .select()
      .from(teams)
      .where(eq(teams.id, teamId));
    return team || undefined;
  }

  async getTeamByUserId(userId: string): Promise<Team | undefined> {
    const [teamMember] = await this.db
      .select()
      .from(teamMembers)
      .where(eq(teamMembers.userId, userId));
    if (!teamMember) {
      return undefined;
    }
    const [team] = await this.db
      .select()
      .from(teams)
      .where(eq(teams.id, teamMember.teamId));
    return team || undefined;
  }

  async getTeamMember(
    userId: string,
    teamId: string
  ): Promise<TeamMember | undefined> {
    const [teamMember] = await this.db
      .select()
      .from(teamMembers)
      .where(
        and(eq(teamMembers.userId, userId), eq(teamMembers.teamId, teamId))
      );
    return teamMember || undefined;
  }

  async getInvitationByEmail(
    email: string,
    teamId: string
  ): Promise<Invitation | undefined> {
    const [invitation] = await this.db
      .select()
      .from(invitations)
      .where(and(eq(invitations.email, email), eq(invitations.teamId, teamId)));
    return invitation || undefined;
  }

  async getInvitationByToken(token: string): Promise<InvitationWithTeam | undefined> {
    const result = await this.db.query.invitations.findFirst({
      where: eq(invitations.token, token),
      with: {
        team: true,
      },
    });
    return result as InvitationWithTeam | undefined;
  }

  async deleteInvitation(token: string): Promise<void> {
    await this.db.delete(invitations).where(eq(invitations.token, token));
  }

  async deleteInvitationById(id: string): Promise<void> {
    await this.db.delete(invitations).where(eq(invitations.id, id));
  }

  async getTeamMembers(
    teamId: string
  ): Promise<(TeamMember & { user: User })[]> {
    const results = await this.db
      .select({
        id: teamMembers.id,
        teamId: teamMembers.teamId,
        userId: teamMembers.userId,
        role: teamMembers.role,
        status: teamMembers.status,
        createdAt: teamMembers.createdAt,
        updatedAt: teamMembers.updatedAt,
        user: {
          id: users.id,
          username: users.username,
          email: users.email,
          name: users.name,
          role: users.role,
          avatar: users.avatar,
          createdAt: users.createdAt,
        },
      })
      .from(teamMembers)
      .leftJoin(users, eq(teamMembers.userId, users.id))
      .where(eq(teamMembers.teamId, teamId));

    // Filter out any results where user is null (shouldn't happen with inner join, but leftJoin is used)
    return results.filter((row) => row.user !== null) as (TeamMember & {
      user: User;
    })[];
  }

  async getTeamIdByUserId(userId: string): Promise<string | null> {
    const team = await this.db
      .select()
      .from(teamMembers)
      .where(eq(teamMembers.userId, userId))
      .limit(1);
    return team.length > 0 ? team[0].teamId : null;
  }

  async removeTeamMember(userId: string, teamId: string): Promise<void> {
    await this.db
      .delete(teamMembers)
      .where(
        and(eq(teamMembers.userId, userId), eq(teamMembers.teamId, teamId))
      );
  }

  async createInvitation(
    insertInvitation: InsertInvitation
  ): Promise<Invitation> {
    const [invitation] = await this.db
      .insert(invitations)
      .values(insertInvitation)
      .returning();
    return invitation;
  }

  async getInvitationById(id: string): Promise<Invitation | undefined> {
    const [invitation] = await this.db
      .select()
      .from(invitations)
      .where(eq(invitations.id, id));
    return invitation || undefined;
  }

  async getPendingInvitations(teamId: string): Promise<Invitation[]> {
    return await this.db
      .select()
      .from(invitations)
      .where(eq(invitations.teamId, teamId));
  }

  async updateInvitation(
    id: string,
    updates: Partial<InsertInvitation>
  ): Promise<Invitation | undefined> {
    const [updatedInvitation] = await this.db
      .update(invitations)
      .set(updates)
      .where(eq(invitations.id, id))
      .returning();
    return updatedInvitation || undefined;
  }

  async getAssetWithAllVersions(
    id: string
  ): Promise<AssetWithRelations | undefined> {
    const result = await this.db.query.assets.findFirst({
      where: eq(assets.id, id),
      with: {
        versions: {
          with: {
            uploader: true,
            comments: {
              with: {
                user: true,
              },
            },
          },
          orderBy: [desc(assetVersions.createdAt)],
        },
      },
    });
    return result as AssetWithRelations | undefined;
  }

  async createAsset(insertAsset: InsertAsset): Promise<Asset> {
    const [newAsset] = await this.db
      .insert(assets)
      .values({ ...insertAsset, workflowStatus: WorkflowStatus.Draft }) // Initialize workflowStatus
      .returning();
    return newAsset as Asset;
  }

  async updateAsset(id: string, updates: Partial<InsertAsset>, userId?: string): Promise<Asset | undefined> {
    // Get current asset to compare status
    const currentAsset = await this.db
      .select()
      .from(assets)
      .where(eq(assets.id, id))
      .limit(1);

    if (!currentAsset[0]) return undefined;

    const [updatedAsset] = await this.db
      .update(assets)
      .set(updates)
      .where(eq(assets.id, id))
      .returning();

    // If workflow status changed, log it in history
    if (updates.workflowStatus && currentAsset[0].workflowStatus !== updates.workflowStatus) {
      await this.logWorkflowChange({
        assetId: id,
        fromStatus: currentAsset[0].workflowStatus,
        toStatus: updates.workflowStatus,
        changedBy: userId,
      });
    }

    return updatedAsset || undefined;
  }

  async getAssets(
    filters: {
      workflowStatus?: string;
      type?: string;
      search?: string;
      uploaderId?: string;
      metadata?: Partial<AssetMetadata>;
      folderId?: string | null;
    } = {},
    teamId?: string
  ): Promise<AssetWithRelations[]> {
    const mainConditions: (SQLWrapper | undefined)[] = [];
    if (teamId) {
      mainConditions.push(eq(assets.teamId, teamId));
    }
    if (filters.workflowStatus) {
      mainConditions.push(eq(assets.workflowStatus, filters.workflowStatus));
    }
    if (filters.search) {
      mainConditions.push(
        or(
          ilike(assets.title, `%${filters.search}%`),
          ilike(assets.description, `%${filters.search}%`)
        )
      );
    }


    // Add folderId filter
    if (filters.folderId !== undefined) {
      if (filters.folderId === null) {
        mainConditions.push(isNull(assets.folderId));
      } else {
        mainConditions.push(eq(assets.folderId, filters.folderId));
      }
    } else {
      mainConditions.push(isNull(assets.folderId));
    }

    const metadataConditions: (SQLWrapper | undefined)[] = [];
    if (filters.metadata) {
      const { tags, colors, platforms, orientation, campaign, dimensions } = filters.metadata;

      if (colors && colors.length > 0) {
        metadataConditions.push(
          or(...colors.map((c: string) => sql`${assetVersions.metadata} @> ${JSON.stringify({ colors: [c.toLowerCase()] })}`))
        );
      }
      if (platforms && platforms.length > 0) {
        metadataConditions.push(
          or(...platforms.map((p: string) => sql`${assetVersions.metadata} @> ${JSON.stringify({ platforms: [p.toLowerCase()] })}`))
        );
      }
      if (tags && tags.length > 0) {
        metadataConditions.push(
          or(...tags.map((t: string) => sql`${assetVersions.metadata} @> ${JSON.stringify({ tags: [t.toLowerCase()] })}`))
        );
      }
      if (orientation) {
        metadataConditions.push(sql`${assetVersions.metadata} @> ${JSON.stringify({ orientation: orientation.toLowerCase() })}`);
      }
      if (campaign) {
        metadataConditions.push(sql`lower(${assetVersions.metadata}->>'campaign') = ${campaign.toLowerCase()}`);
      }
      if (dimensions) {
        // Example for dimensions, assuming you want to filter by width/height range
        // This is a placeholder for more complex dimension queries
        if (dimensions.width) {
          metadataConditions.push(sql`(${assetVersions.metadata} -> 'dimensions' ->> 'width')::int >= ${dimensions.width}`);
        }
        if (dimensions.height) {
          metadataConditions.push(sql`(${assetVersions.metadata} -> 'dimensions' ->> 'height')::int >= ${dimensions.height}`);
        }
      }
    }

    const combinedConditions = [
      ...mainConditions,
      ...metadataConditions,
      filters.type ? eq(assetVersions.type, filters.type) : undefined,
      filters.uploaderId ? eq(assetVersions.uploaderId, filters.uploaderId) : undefined,
    ].filter(Boolean) as SQLWrapper[]; // Filter out undefined and cast
    mainConditions
    const assetIdQuery = this.db
      .selectDistinct({ id: assets.id, createdAt: assets.createdAt })
      .from(assets)
      .leftJoin(assetVersions, eq(assets.id, assetVersions.assetId))
      .where(and(...combinedConditions))
      .orderBy(desc(assets.createdAt));


    const matchingAssetIds = (await assetIdQuery).map(row => row.id);

    if (matchingAssetIds.length === 0) {
      return [];
    }

    const result = await this.db.query.assets.findMany({
      where: inArray(assets.id, matchingAssetIds),
      orderBy: [desc(assets.createdAt)],
      with: {
        versions: {
          with: {
            uploader: true,
          },
          orderBy: [desc(assetVersions.createdAt)],
        },
      },
    });

    return result as AssetWithRelations[];
  }

  async updateAssetVersion(
    id: string,
    updates: Partial<InsertAssetVersion>
  ): Promise<AssetVersion | undefined> {
    const [updatedVersion] = await this.db
      .update(assetVersions)
      .set(updates)
      .where(eq(assetVersions.id, id))
      .returning();
    return updatedVersion as AssetVersion | undefined;
  }

  async deleteAsset(id: string): Promise<boolean> {
    // The database schema is set up with ON DELETE CASCADE,
    // so deleting the asset will automatically delete its versions and their comments.
    const result = await this.db.delete(assets).where(eq(assets.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async createAssetVersion(
    insertVersion: InsertAssetVersion
  ): Promise<AssetVersion> {
    const [newVersion] = await this.db
      .insert(assetVersions)
      .values(insertVersion)
      .returning();
    return newVersion;
  }

  async getAssetVersions(
    assetId: string
  ): Promise<(AssetVersion & { uploader?: User })[]> {
    const result = await this.db.query.assetVersions.findMany({
      where: eq(assetVersions.assetId, assetId),
      with: {
        uploader: true,
      },
      orderBy: [desc(assetVersions.createdAt)],
    });

    // Filter out versions with null uploaders and cast the result
    return result.filter(
      (version) => version.uploader !== null
    ) as (AssetVersion & { uploader: User })[];
  }

  async createComment(comment: InsertComment): Promise<Comment> {
    const [newComment] = await this.db
      .insert(comments)
      .values(comment)
      .returning();
    return newComment;
  }

  async getComments(assetVersionId: string): Promise<CommentWithUser[]> {
    // Get all comments for the specific asset version with their relations
    const allComments = await this.db.query.comments.findMany({
      where: eq(comments.assetVersionId, assetVersionId),
      with: {
        user: true,
        shareLink: true,
      },
    });

    // Build the nested structure manually to ensure proper hierarchy
    const commentMap = new Map();
    const rootComments: any[] = [];

    // Initialize all comments with empty replies array
    allComments.forEach(comment => {
      commentMap.set(comment.id, {
        ...comment,
        replies: []
      });
    });

    // Build the tree structure
    allComments.forEach(comment => {
      const commentWithReplies = commentMap.get(comment.id);
      if (comment.parentId) {
        // This is a reply, add it to its parent's replies
        const parent = commentMap.get(comment.parentId);
        if (parent) {
          parent.replies.push(commentWithReplies);
        }
      } else {
        // This is a root comment
        rootComments.push(commentWithReplies);
      }
    });

    // Sort root comments by creation date (newest first)
    rootComments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return rootComments as CommentWithUser[];
  }

  async createCommentMentions(commentId: string, userIds: string[]): Promise<void> {
    const mentionsToInsert = userIds.map(userId => ({
      commentId,
      userId,
    }));
    if (mentionsToInsert.length > 0) {
      await this.db.insert(commentMentions).values(mentionsToInsert);
    }
  }

  async getAssetStats(teamId: string): Promise<{
    totalAssets: number;
    pendingReviewAssets: number;
    approvedAssets: number;
    approvedLastMonth: number;
    approvedPreviousMonth: number;
    rejectedAssets: number;
    draftAssets: number;
    completedAssets: number;
    changesRequestedAssets: number;
    inRevisionAssets: number;
    archivedAssets: number;
  }> {
    const [stats] = await this.db
      .select({
        totalAssets: sql<number>`count(*)`,
        pendingReviewAssets: sql<number>`count(CASE WHEN "workflow_status" = ${sql.param(
          WorkflowStatus.PendingReview
        )} THEN 1 ELSE NULL END)`,
        approvedAssets: sql<number>`count(CASE WHEN "workflow_status" = ${sql.param(
          WorkflowStatus.Approved
        )} THEN 1 ELSE NULL END)`,
        rejectedAssets: sql<number>`count(CASE WHEN "workflow_status" = ${sql.param(
          WorkflowStatus.Rejected
        )} THEN 1 ELSE NULL END)`,
        draftAssets: sql<number>`count(CASE WHEN "workflow_status" = ${sql.param(
          WorkflowStatus.Draft
        )} THEN 1 ELSE NULL END)`,
        completedAssets: sql<number>`count(CASE WHEN "workflow_status" = ${sql.param(
          WorkflowStatus.Completed
        )} THEN 1 ELSE NULL END)`,
        changesRequestedAssets: sql<number>`count(CASE WHEN "workflow_status" = ${sql.param(
          WorkflowStatus.ChangesRequested
        )} THEN 1 ELSE NULL END)`,
        inRevisionAssets: sql<number>`count(CASE WHEN "workflow_status" = ${sql.param(
          WorkflowStatus.InRevision
        )} THEN 1 ELSE NULL END)`,
        archivedAssets: sql<number>`count(CASE WHEN "workflow_status" = ${sql.param(
          WorkflowStatus.Archived
        )} THEN 1 ELSE NULL END)`,
      })
      .from(assets)
      .where(eq(assets.teamId, teamId));

    // Calculate monthly changes for approvals
    const last30Days = new Date();
    last30Days.setDate(last30Days.getDate() - 30);
    const previous30Days = new Date();
    previous30Days.setDate(previous30Days.getDate() - 60);

    const [monthlyStats] = await this.db
      .select({
        approvedLastMonth: sql<number>`count(CASE WHEN ${assetWorkflowAudit.toStatus} = ${WorkflowStatus.Approved} AND ${assetWorkflowAudit.changedAt} >= ${last30Days} THEN 1 ELSE NULL END)`,
        approvedPreviousMonth: sql<number>`count(CASE WHEN ${assetWorkflowAudit.toStatus} = ${WorkflowStatus.Approved} AND ${assetWorkflowAudit.changedAt} >= ${previous30Days} AND ${assetWorkflowAudit.changedAt} < ${last30Days} THEN 1 ELSE NULL END)`,
      })
      .from(assetWorkflowAudit)
      .innerJoin(assets, eq(assetWorkflowAudit.assetId, assets.id))
      .where(eq(assets.teamId, teamId));

    return {
      totalAssets: Number(stats.totalAssets),
      pendingReviewAssets: Number(stats.pendingReviewAssets),
      approvedAssets: Number(stats.approvedAssets),
      approvedLastMonth: Number(monthlyStats.approvedLastMonth || 0),
      approvedPreviousMonth: Number(monthlyStats.approvedPreviousMonth || 0),
      rejectedAssets: Number(stats.rejectedAssets),
      draftAssets: Number(stats.draftAssets),
      completedAssets: Number(stats.completedAssets),
      changesRequestedAssets: Number(stats.changesRequestedAssets),
      inRevisionAssets: Number(stats.inRevisionAssets),
      archivedAssets: Number(stats.archivedAssets),
    };
  }

  async getUploadTrends(
    teamId: string
  ): Promise<{ date: string; count: number }[]> {
    const result = await this.db
      .select({
        date: sql<string>`date(asset_versions.created_at)`,
        count: sql<number>`count(*)`,
      })
      .from(assetVersions)
      .leftJoin(assets, eq(assetVersions.assetId, assets.id))
      .where(
        and(
          sql`asset_versions.created_at >= current_date - interval '30 days'`,
          eq(assets.teamId, teamId)
        )
      )
      .groupBy(sql`date(asset_versions.created_at)`)
      .orderBy(sql`date(asset_versions.created_at)`);

    return result.map((row) => ({
      date: row.date,
      count: Number(row.count),
    }));
  }

  async getReviewPerformance(
    teamId: string
  ): Promise<{ avgReviewTime: number }> {
    const audits = await this.db
      .select({
        assetId: assetWorkflowAudit.assetId,
        toStatus: assetWorkflowAudit.toStatus,
        changedAt: assetWorkflowAudit.changedAt,
      })
      .from(assetWorkflowAudit)
      .innerJoin(assets, eq(assets.id, assetWorkflowAudit.assetId))
      .where(eq(assets.teamId, teamId))
      .orderBy(assetWorkflowAudit.assetId, assetWorkflowAudit.changedAt);

    let totalReviewTimeSec = 0;
    let completedReviews = 0;
    
    let pendingStartTime: number | null = null;
    let currentAssetId: string | null = null;

    for (const row of audits) {
      // Reset tracker when switching to a different asset's history
      if (row.assetId !== currentAssetId) {
        currentAssetId = row.assetId;
        pendingStartTime = null;
      }

      if (row.toStatus === WorkflowStatus.PendingReview) {
        // The asset has entered the review queue
        pendingStartTime = row.changedAt.getTime();
      } else if (pendingStartTime !== null) {
        // The asset has moved OUT of the review queue (e.g. Approved, Rejected, ChangesRequested)
        const durationSec = (row.changedAt.getTime() - pendingStartTime) / 1000;
        
        // We only count meaningful review bounds avoiding immediate rapid accidental clicks (e.g. > 1 second)
        if (durationSec > 0) {
           totalReviewTimeSec += durationSec;
           completedReviews++;
        }
        
        pendingStartTime = null; // Reset for the next review cycle
      }
    }

    const avgReviewTime = completedReviews > 0 ? totalReviewTimeSec / completedReviews : 0;

    return { avgReviewTime };
  }

  async getAssetTypeDistribution(
    teamId: string
  ): Promise<{ type: string; count: number }[]> {
    const result = await this.db
      .select({
        type: assetVersions.type,
        count: sql<number>`count(*)`,
      })
      .from(assetVersions)
      .leftJoin(assets, eq(assetVersions.assetId, assets.id))
      .where(eq(assets.teamId, teamId))
      .groupBy(assetVersions.type);

    return result.map((row) => ({
      type: row.type || 'Unknown',
      count: Number(row.count),
    }));
  }

  async getTeamPerformance(
    teamId: string
  ): Promise<{
    topUploaders: { userId: string; count: number; user: User }[];
    topReviewers: { userId: string; count: number; user: User }[];
  }> {
    const uploaders = await this.db
      .select({
        userId: assetVersions.uploaderId,
        count: sql<number>`count(*)`,
        user: users,
      })
      .from(assetVersions)
      .leftJoin(users, eq(assetVersions.uploaderId, users.id))
      .leftJoin(assets, eq(assetVersions.assetId, assets.id))
      .where(eq(assets.teamId, teamId))
      .groupBy(assetVersions.uploaderId, users.id)
      .orderBy(desc(sql`count(*)`))
      .limit(5);

    // For reviewers, we'll use assigneeId from assetVersions
    // In a real system, we'd track who actually performed the review action
    const reviewers = await this.db
      .select({
        userId: assetVersions.assigneeId,
        count: sql<number>`count(DISTINCT ${assets.id})`,
        user: users,
      })
      .from(assets)
      .leftJoin(assetVersions, eq(assets.id, assetVersions.assetId))
      .leftJoin(users, eq(assetVersions.assigneeId, users.id))
      .where(
        and(
          or(
            eq(assets.workflowStatus, WorkflowStatus.Approved),
            eq(assets.workflowStatus, WorkflowStatus.Rejected),
            eq(assets.workflowStatus, WorkflowStatus.Completed),
            eq(assets.workflowStatus, WorkflowStatus.ChangesRequested),
            eq(assets.workflowStatus, WorkflowStatus.InRevision),
            eq(assets.workflowStatus, WorkflowStatus.Archived)
          ),
          sql`${assetVersions.assigneeId} IS NOT NULL`,
          eq(assets.teamId, teamId)
        )
      )
      .groupBy(assetVersions.assigneeId, users.id)
      .orderBy(desc(sql`count(DISTINCT ${assets.id})`))
      .limit(5);

    return {
      topUploaders: uploaders.map((u) => ({
        userId: u.userId,
        count: Number(u.count),
        user: u.user!,
      })),
      topReviewers: reviewers.map((r) => ({
        userId: r.userId!,
        count: Number(r.count),
        user: r.user!,
      })),
    };
  }

  async getAssetVersioningStats(
    teamId: string
  ): Promise<{ avgVersions: number }> {
    const result = await this.db.execute(sql`
      SELECT AVG(version_count) as avg_versions
      FROM (
        SELECT asset_id, COUNT(*) as version_count
        FROM asset_versions
        LEFT JOIN assets ON asset_versions.asset_id = assets.id
        WHERE assets.team_id = ${teamId}
        GROUP BY asset_id
      ) as subquery
    `);

    // Drizzle execute returns an object with rows in postgres
    const rows = result.rows as any[];
    return {
      avgVersions: Number(rows[0]?.avg_versions || 0),
    };
  }

  async getCommentStats(
    teamId: string
  ): Promise<{ totalComments: number; avgCommentsPerAsset: number }> {
    const [total] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(comments)
      .leftJoin(assetVersions, eq(comments.assetVersionId, assetVersions.id))
      .leftJoin(assets, eq(assetVersions.assetId, assets.id))
      .where(eq(assets.teamId, teamId));

    const avgResult = await this.db.execute(sql`
      SELECT AVG(comment_count) as avg_comments
      FROM (
        SELECT asset_version_id, COUNT(*) as comment_count
        FROM comments
        LEFT JOIN asset_versions ON comments.asset_version_id = asset_versions.id
        LEFT JOIN assets ON asset_versions.asset_id = assets.id
        WHERE assets.team_id = ${teamId}
        GROUP BY asset_version_id
      ) as subquery
    `);

    const rows = avgResult.rows as any[];
    return {
      totalComments: Number(total.count),
      avgCommentsPerAsset: Number(rows[0]?.avg_comments || 0),
    };
  }

  // Share Links
  async createShareLink(shareLink: InsertShareLink): Promise<ShareLink> {
    const [newLink] = await this.db.insert(shareLinks).values(shareLink).returning();
    return newLink;
  }

  async getShareLinkByToken(token: string): Promise<ShareLink | undefined> {
    const [link] = await this.db
      .select()
      .from(shareLinks)
      .where(eq(shareLinks.token, token));
    return link || undefined;
  }

  async getShareLinkById(id: string): Promise<ShareLink | undefined> {
    const [link] = await this.db
      .select()
      .from(shareLinks)
      .where(eq(shareLinks.id, id));
    return link || undefined;
  }

  async getShareLinksByTeam(teamId: string): Promise<(ShareLink & { assetVersion: AssetVersion & { asset: Asset } })[]> {
    const results = await this.db.query.shareLinks.findMany({
      where: eq(shareLinks.teamId, teamId),
      orderBy: [desc(shareLinks.createdAt)],
      with: {
        assetVersion: {
          with: {
            asset: true,
          },
        },
      },
    });

    return results.map(r => ({
      ...r, // r is already a ShareLink
      assetVersion: r.assetVersion!, // assetVersion should not be null due to schema definition
    }));
  }

  async getAssetVersionById(id: string): Promise<(AssetVersion & { asset: Asset }) | undefined> {
    const result = await this.db.query.assetVersions.findFirst({
      where: eq(assetVersions.id, id),
      with: {
        asset: true,
      },
    });
    return result as (AssetVersion & { asset: Asset }) | undefined;
  }

  async deleteShareLink(id: string): Promise<void> {
    // Clear the shareLinkId from comments safely to respect foreign constraints without explicit schema cascade.
    await this.db.update(comments).set({ shareLinkId: null }).where(eq(comments.shareLinkId, id));
    await this.db.delete(shareLinks).where(eq(shareLinks.id, id));
  }

  async updateShareLink(id: string, updates: any): Promise<ShareLink> {
    const [updatedLink] = await this.db
      .update(shareLinks)
      .set(updates)
      .where(eq(shareLinks.id, id))
      .returning();

    return updatedLink;
  }

  async incrementShareLinkView(id: string): Promise<void> {
    await this.db
      .update(shareLinks)
      .set({ viewCount: sql`${shareLinks.viewCount} + 1` })
      .where(eq(shareLinks.id, id));
  }

  async getCommentsByShareLink(shareLinkId: string): Promise<Comment[]> {
    const result = await this.db
      .select()
      .from(comments)
      .where(eq(comments.shareLinkId, shareLinkId))
      .orderBy(desc(comments.createdAt));

    return result;
  }

  async logWorkflowChange(params: {
    assetId: string;
    fromStatus?: string;
    toStatus: string;
    changedBy?: string;
    reason?: string;
    assetVersionId?: string;
  }): Promise<AssetWorkflowAudit> {
    const [auditRecord] = await this.db
      .insert(assetWorkflowAudit)
      .values({
        assetId: params.assetId,
        fromStatus: params.fromStatus,
        toStatus: params.toStatus,
        changedBy: params.changedBy,
        reason: params.reason,
        assetVersionId: params.assetVersionId,
      })
      .returning();

    return auditRecord;
  }

  async getWorkflowHistory(assetId: string): Promise<AssetWorkflowAudit[]> {
    const result = await this.db
      .select()
      .from(assetWorkflowAudit)
      .where(eq(assetWorkflowAudit.assetId, assetId))
      .orderBy(desc(assetWorkflowAudit.changedAt));

    return result;
  }

  async getWorkflowAnalytics(teamId: string): Promise<{
    rejectionRate: number;
    averageRevisions: number;
    resolutionTimeByStatus: Record<string, number>;
    statusTransitionPatterns: Array<{
      from: string;
      to: string;
      count: number;
      avgTime: number;
    }>;
  }> {
    // Get all assets for the team to calculate analytics
    const teamAssets = await this.db
      .select({ id: assets.id })
      .from(assets)
      .where(eq(assets.teamId, teamId));

    // Get all workflow audits for these assets
    const audits = await this.db
      .select()
      .from(assetWorkflowAudit)
      .where(inArray(assetWorkflowAudit.assetId, teamAssets.map(a => a.id)))
      .orderBy(assetWorkflowAudit.changedAt);

    // Calculate rejection rate: assets that ever had 'rejected' status
    const assetIds = new Set(teamAssets.map(a => a.id));
    const rejectedAudits = audits.filter(audit => audit.toStatus === WorkflowStatus.Rejected);
    const rejectedAssetIds = new Set(rejectedAudits.map(audit => audit.assetId));
    const rejectionRate = assetIds.size > 0 ? (rejectedAssetIds.size / assetIds.size) * 100 : 0;

    // Calculate average number of revisions per asset
    // Count transitions to 'changes-requested' status as revision requests
    const changesRequestedAudits = audits.filter(audit => audit.toStatus === WorkflowStatus.ChangesRequested);
    const revisionCounts: Record<string, number> = {};
    changesRequestedAudits.forEach(audit => {
      revisionCounts[audit.assetId] = (revisionCounts[audit.assetId] || 0) + 1;
    });

    const totalRevisions = Object.values(revisionCounts).reduce((sum, count) => sum + count, 0);
    const averageRevisions = assetIds.size > 0 ? totalRevisions / assetIds.size : 0;

    // Calculate resolution time by status
    const resolutionTimeByStatus: Record<string, number> = {};
    const statusStartTime: Record<string, Record<string, Date>> = {}; // assetId -> status -> startTime

    audits.forEach(audit => {
      const assetId = audit.assetId;
      const toStatus = audit.toStatus;
      const timestamp = audit.changedAt;

      // Track when an asset entered a status
      statusStartTime[assetId] = statusStartTime[assetId] || {};
      statusStartTime[assetId][toStatus] = timestamp;

      // If this asset was previously in this status, calculate time spent
      // For simplicity, we'll calculate average time between status transitions
    });

    // Calculate status transition patterns
    const transitionMap: Record<string, Record<string, { count: number; totalTime: number }>> = {};
    const groupedAudits: Record<string, AssetWorkflowAudit[]> = {};

    // Group audits by assetId
    audits.forEach(audit => {
      if (!groupedAudits[audit.assetId]) {
        groupedAudits[audit.assetId] = [];
      }
      groupedAudits[audit.assetId].push(audit);
    });

    // Process each asset's audit trail to find transitions
    Object.entries(groupedAudits).forEach(([assetId, assetAudits]) => {
      // Sort by timestamp to ensure chronological order
      assetAudits.sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());

      // Find consecutive status changes
      for (let i = 1; i < assetAudits.length; i++) {
        const prevAudit = assetAudits[i - 1];
        const currAudit = assetAudits[i];

        const fromStatus = prevAudit.toStatus; // Previous 'to' becomes current 'from'
        const toStatus = currAudit.toStatus;

        // Initialize transition map if needed
        if (!transitionMap[fromStatus]) {
          transitionMap[fromStatus] = {};
        }
        if (!transitionMap[fromStatus][toStatus]) {
          transitionMap[fromStatus][toStatus] = { count: 0, totalTime: 0 };
        }

        // Increment count
        transitionMap[fromStatus][toStatus].count++;

        // Calculate time between transitions
        const timeDiff = currAudit.changedAt.getTime() - prevAudit.changedAt.getTime();
        transitionMap[fromStatus][toStatus].totalTime += timeDiff;
      }
    });

    // Convert transition map to the required format
    const statusTransitionPatterns = Object.entries(transitionMap).flatMap(([fromStatus, toTransitions]) =>
      Object.entries(toTransitions).map(([toStatus, data]) => ({
        from: fromStatus,
        to: toStatus,
        count: data.count,
        avgTime: data.count > 0 ? data.totalTime / data.count / 1000 / 60 / 60 : 0, // Convert ms to hours
      }))
    );

    return {
      rejectionRate,
      averageRevisions,
      resolutionTimeByStatus,
      statusTransitionPatterns,
    };
  }

  async getSubscription(teamId: string): Promise<Subscription | undefined> {
    const [subscription] = await this.db.select().from(subscriptions).where(eq(subscriptions.teamId, teamId));
    return subscription || undefined;
  }

  async createSubscription(insertSubscription: any): Promise<Subscription> {
    const [subscription] = await this.db.insert(subscriptions).values(insertSubscription).returning();
    return subscription;
  }

  async updateSubscription(id: string, updates: Partial<Subscription>): Promise<Subscription> {
    const [subscription] = await this.db.update(subscriptions).set({ ...updates, updatedAt: new Date() }).where(eq(subscriptions.id, id)).returning();
    return subscription;
  }

  async getPlan(planId: string): Promise<SubscriptionPlan | undefined> {
    const [plan] = await this.db.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, planId));
    return plan || undefined;
  }

  async getAllPlans(): Promise<SubscriptionPlan[]> {
    return await this.db.select().from(subscriptionPlans).orderBy(subscriptionPlans.displayOrder);
  }

  async getSubscriptionHistory(subscriptionId: string): Promise<SubscriptionHistory[]> {
    return await this.db.select().from(subscriptionHistory).where(eq(subscriptionHistory.subscriptionId, subscriptionId)).orderBy(desc(subscriptionHistory.createdAt));
  }

  async logSubscriptionHistory(history: any): Promise<SubscriptionHistory> {
    const [record] = await this.db.insert(subscriptionHistory).values(history).returning();
    return record;
  }

  async getUsage(teamId: string): Promise<UsageMetrics | undefined> {
    const [metrics] = await this.db.select().from(usageMetrics).where(eq(usageMetrics.teamId, teamId)).orderBy(desc(usageMetrics.periodStart)).limit(1);
    return metrics || undefined;
  }

  async updateUsage(teamId: string, updates: Partial<UsageMetrics>): Promise<UsageMetrics> {
    const latest = await this.getUsage(teamId);
    if (!latest) throw new Error("No usage record found for team");
    const [metrics] = await this.db.update(usageMetrics).set({ ...updates, updatedAt: new Date() }).where(eq(usageMetrics.id, latest.id)).returning();
    return metrics;
  }

  async createUsage(usage: any): Promise<UsageMetrics> {
    const [record] = await this.db.insert(usageMetrics).values(usage).returning();
    return record;
  }

  async recordEgress(egress: any): Promise<EgressTracking> {
    const [record] = await this.db.insert(egressTracking).values(egress).returning();
    // Also update usage metrics
    const latest = await this.getUsage(egress.teamId);
    if (latest) {
      await this.updateUsage(egress.teamId, {
        egressBytesMonth: latest.egressBytesMonth + egress.bytesTransferred,
        egressBytesTotal: latest.egressBytesTotal + egress.bytesTransferred,
      });
    }
    return record;
  }

  async getEgressStats(teamId: string, periodMonth: string): Promise<EgressTracking[]> {
    return await this.db.select().from(egressTracking).where(and(eq(egressTracking.teamId, teamId), eq(egressTracking.periodMonth, periodMonth)));
  }

  // Maintenance Methods
  async getExpiredTrials(now: Date): Promise<Subscription[]> {
    return this.db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.status, 'trialing'), lte(subscriptions.trialEnd, now)));
  }

  async getExpiredSubscriptions(now: Date): Promise<Subscription[]> {
    return this.db
      .select()
      .from(subscriptions)
      .where(
        and(
          eq(subscriptions.status, 'active'),
          eq(subscriptions.cancelAtPeriodEnd, true),
          lte(subscriptions.currentPeriodEnd, now)
        )
      );
  }

  async getAllTeams(): Promise<Team[]> {
    return this.db.select().from(teams);
  }

  async updateTeam(id: string, updates: Partial<Team>): Promise<Team> {
    const [updatedTeam] = await this.db
      .update(teams)
      .set(updates)
      .where(eq(teams.id, id))
      .returning();
    return updatedTeam;
  }

  // Coupon Methods
  async getCouponByCode(code: string): Promise<Coupon | undefined> {
    const [coupon] = await this.db.select().from(coupons).where(eq(coupons.code, code));
    return coupon || undefined;
  }

  async getCouponRedemption(teamId: string, couponId: string): Promise<CouponRedemption | undefined> {
    const [redemption] = await this.db
      .select()
      .from(couponRedemptions)
      .where(and(eq(couponRedemptions.teamId, teamId), eq(couponRedemptions.couponId, couponId)));
    return redemption || undefined;
  }

  async createCouponRedemption(redemption: any): Promise<CouponRedemption> {
    const [record] = await this.db.insert(couponRedemptions).values(redemption).returning();
    return record;
  }

  async incrementCouponRedemptions(id: string): Promise<void> {
    await this.db
      .update(coupons)
      .set({ redemptionsCount: sql`${coupons.redemptionsCount} + 1` })
      .where(eq(coupons.id, id));
  }
}

export function createStorage(dbInstance: typeof db): IStorage {
  return new DatabaseStorage(dbInstance);
}
