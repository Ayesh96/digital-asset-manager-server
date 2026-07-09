import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, jsonb, integer, boolean, foreignKey, index, bigint } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { AssetMetadata, PlanFeatures, WorkflowStatus } from "../../types"; // Import from central types

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  hashedPassword: text("hashed_password"),
  name: text("name").notNull(),
  role: text("role").notNull().default("user"),
  avatar: text("avatar"),
  isVerified: boolean("is_verified").default(false).notNull(),
  verificationToken: text("verification_token"),
  verificationTokenExpiresAt: timestamp("verification_token_expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const teams = pgTable("teams", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  ownerId: varchar("owner_id").notNull().references(() => users.id),
  brandingConfig: jsonb("branding_config").$type<{
    logoUrl?: string;
    primaryColor?: string;
    allowDownload?: boolean;
  }>(),

  // Subscription status fields (for grace periods/read-only)
  assetReadOnly: boolean("asset_read_only").default(false).notNull(),
  assetReadOnlyReason: text("asset_read_only_reason"),
  assetReadOnlyUntil: timestamp("asset_read_only_until"),
  storageReadOnly: boolean("storage_read_only").default(false).notNull(),
  storageReadOnlyUntil: timestamp("storage_read_only_until"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const teamMembers = pgTable("team_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  role: text("role", { enum: ["owner", "admin", "member"] }).notNull(),
  status: text("status").notNull().default("accepted"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type PlanId = "free" | "pro" | "pro_trial" | "enterprise";
export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "paused";

export const subscriptions = pgTable("subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),

  // Plan details
  planId: text("plan_id", { enum: ["free", "pro", "pro_trial", "enterprise"] as [string, ...string[]] }).notNull().default("free"),
  billingCycle: text("billing_cycle", { enum: ["monthly", "annual"] }).notNull().default("monthly"),

  // Status
  status: text("status", {
    enum: ["trialing", "active", "past_due", "canceled", "paused"]
  }).notNull().default("trialing"),

  // Pricing (in cents)
  amount: integer("amount").notNull().default(0),
  currency: text("currency").notNull().default("USD"),

  // Dates
  startDate: timestamp("start_date").notNull().defaultNow(),
  currentPeriodStart: timestamp("current_period_start").notNull().defaultNow(),
  currentPeriodEnd: timestamp("current_period_end").notNull(),
  trialStart: timestamp("trial_start"),
  trialEnd: timestamp("trial_end"),
  canceledAt: timestamp("canceled_at"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),

  // Payment gateway (nullable for manual management)
  paymentGateway: text("payment_gateway"), // 'stripe', 'paypal', etc.
  gatewayCustomerId: text("gateway_customer_id"),
  gatewaySubscriptionId: text("gateway_subscription_id"),

  // Coupon tracking
  appliedCouponId: varchar("applied_coupon_id"),
  discountAmount: integer("discount_amount").default(0),

  // Scheduled changes
  scheduledPlanId: text("scheduled_plan_id"),
  scheduledDowngradeAt: timestamp("scheduled_downgrade_at"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  teamIdIdx: index("subscriptions_team_id_idx").on(table.teamId),
  statusIdx: index("subscriptions_status_idx").on(table.status),
  gatewaySubIdIdx: index("subscriptions_gateway_sub_id_idx").on(table.gatewaySubscriptionId),
}));

export const invitations = pgTable("invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id),
  email: text("email").notNull(),
  token: text("token").notNull().unique(),
  role: text("role", { enum: ["admin", "member"] }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const apiKeys = pgTable("api_keys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at"),
});

export const oauthClients = pgTable("oauth_clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: text("client_id").notNull().unique(),
  clientSecret: text("client_secret").notNull(),
  redirectUris: jsonb("redirect_uris").notNull().default([]), // array of strings
  grants: jsonb("grants").notNull().default([]), // array of strings, e.g., 'authorization_code', 'refresh_token'
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }), // Optional: if a client is user-specific
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const oauthAuthorizationCodes = pgTable("oauth_authorization_codes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  redirectUri: text("redirect_uri").notNull(),
  scope: text("scope"),
  clientId: varchar("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const oauthAccessTokens = pgTable("oauth_access_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  accessToken: text("access_token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  scope: text("scope"),
  clientId: varchar("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const oauthRefreshTokens = pgTable("oauth_refresh_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  refreshToken: text("refresh_token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  scope: text("scope"),
  clientId: varchar("client_id").notNull().references(() => oauthClients.clientId, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});


export const folders = pgTable(
  "folders",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    name: text("name").notNull(),
    parentId: varchar("parent_id"),
    teamId: varchar("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => {
    return {
      parentReference: foreignKey({
        columns: [table.parentId],
        foreignColumns: [table.id],
      }).onDelete("cascade"),
    };
  }
);


export const assets = pgTable('assets', {
  id: varchar('id')
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  teamId: varchar('team_id').notNull().references(() => teams.id),
  folderId: varchar('folder_id').references(() => folders.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description'),
  type: text('type'), // 'file' or 'link' or 'placeholder'
  workflowStatus: text('workflow_status', { enum: Object.values(WorkflowStatus) as [string, ...string[]] }).notNull().default(WorkflowStatus.Draft), // New workflow status
  uploaderId: varchar('uploader_id')
    .notNull()
    .references(() => users.id),
  dueDate: timestamp('due_date'),
  priority: text('priority').default('medium'), // low, medium, high
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const assetVersions = pgTable("asset_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  assetId: varchar("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  version: text("version").notNull(),
  type: text("type").notNull(),
  url: text("url"), // URL for the original file
  urlThumbnail: text("url_thumbnail"), // URL for the thumbnail
  urlPreview: text("url_preview"), // URL for the preview
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),
  changes: text("changes"),
  metadata: jsonb("metadata").$type<AssetMetadata>(),
  uploaderId: varchar("uploader_id").notNull().references(() => users.id),
  assigneeId: varchar("assignee_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => {
  return {
    metadataIdx: index("asset_versions_metadata_idx").using("gin", table.metadata),
  };
});

export const comments = pgTable("comments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  assetVersionId: varchar("asset_version_id").notNull().references(() => assetVersions.id, { onDelete: "cascade" }),
  userId: varchar("user_id").references(() => users.id), // Nullable for guests
  shareLinkId: varchar("share_link_id").references(() => shareLinks.id),
  guestName: text("guest_name"),
  content: text("content").notNull(),
  xCoord: integer("x_coord"), // Percentage 0-100
  yCoord: integer("y_coord"), // Percentage 0-100
  videoTimestamp: text("video_timestamp"), // Using text for flexibility or float if preferred
  parentId: varchar("parent_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => {
  return {
    parentReference: foreignKey({
      columns: [table.parentId],
      foreignColumns: [table.id]
    })
  }
});

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: text("type").notNull().default("system"), // e.g., 'comment', 'status_update', 'mention'
  isRead: boolean("is_read").default(false).notNull(),
  link: text("link"), // Optional URL to redirect when clicked
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  userIdIdx: index("notifications_user_id_idx").on(table.userId),
  createdAtIndex: index("notifications_created_at_idx").on(table.createdAt),
}));

export const commentMentions = pgTable("comment_mentions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  commentId: varchar("comment_id").notNull().references(() => comments.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const shareLinks = pgTable("share_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  assetVersionId: varchar("asset_version_id").notNull().references(() => assetVersions.id, { onDelete: "cascade" }),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  passwordHash: text("password_hash"),
  expiresAt: timestamp("expires_at"),
  viewCount: integer("view_count").default(0).notNull(),
  downloadCount: integer("download_count").default(0).notNull(),
  lastAccessedAt: timestamp("last_accessed_at"),
  egressBytesTotal: bigint("egress_bytes_total", { mode: "number" }).default(0).notNull(),
  downloadable: boolean("downloadable").default(true).notNull(),
  enableCommenting: boolean("enable_commenting").default(true).notNull(),
  enableReview: boolean("enable_review").default(true).notNull(),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const assetWorkflowAudit = pgTable("asset_workflow_audit", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  assetId: varchar("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  assetVersionId: varchar("asset_version_id").references(() => assetVersions.id, { onDelete: "cascade" }),
  fromStatus: text("from_status"), // Can be null for initial status
  toStatus: text("to_status").notNull(),
  changedBy: varchar("changed_by").references(() => users.id),
  changedAt: timestamp("changed_at").defaultNow().notNull(),
  reason: text("reason"), // Optional reason for status change
  metadata: jsonb("metadata"), // Optional additional context
});

export const contactQueries = pgTable("contact_queries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull(),
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status", { enum: ["open", "in-progress", "closed"] }).notNull().default("open"),
  repliedAt: timestamp("replied_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  consentedAt: timestamp("consented_at"),
});

export const subscriptionPlans = pgTable("subscription_plans", {
  id: text("id").primaryKey(), // 'free', 'pro', 'enterprise'
  name: text("name").notNull(),
  description: text("description"),

  // Pricing (in cents)
  monthlyPrice: integer("monthly_price").notNull(),
  annualPrice: integer("annual_price"),
  currency: text("currency").notNull().default("USD"),

  // Limits
  maxTeamMembers: integer("max_team_members").notNull(), // -1 = unlimited
  maxStorageBytes: bigint("max_storage_bytes", { mode: "number" }).notNull(),
  maxAssets: integer("max_assets").notNull(),
  maxShareLinks: integer("max_share_links").notNull(),
  maxFolders: integer("max_folders").notNull(),
  maxFileSize: bigint("max_file_size", { mode: "number" }).notNull(),
  maxEgressBytesMonth: bigint("max_egress_bytes_month", { mode: "number" }).notNull(),
  maxPublicLinkViewsMonth: integer("max_public_link_views_month").notNull(),

  // Features (JSONB for flexibility)
  features: jsonb("features").notNull(),

  // Display
  displayOrder: integer("display_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  isPublic: boolean("is_public").notNull().default(true),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const foundingMembers = pgTable("founding_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company"),
  role: text("role"),
  bottleneck: text("bottleneck"),
  source: text("source"),
  subject: text("subject").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  consentedAt: timestamp("consented_at"),
});

export const coupons = pgTable("coupons", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(),

  // Discount
  discountType: text("discount_type", { enum: ["percentage", "fixed"] }).notNull(),
  discountValue: integer("discount_value").notNull(),

  // Applicability
  applicablePlans: jsonb("applicable_plans"), // e.g. ["pro", "enterprise"]

  // Limits
  maxRedemptions: integer("max_redemptions"),
  redemptionsCount: integer("redemptions_count").notNull().default(0),

  // Duration
  durationMonths: integer("duration_months"),

  // Validity
  validFrom: timestamp("valid_from").notNull().defaultNow(),
  validUntil: timestamp("valid_until"),

  // Status
  isActive: boolean("is_active").notNull().default(true),
  description: text("description"),
  createdBy: varchar("created_by").references(() => users.id),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const couponRedemptions = pgTable("coupon_redemptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  couponId: varchar("coupon_id").notNull().references(() => coupons.id),
  subscriptionId: varchar("subscription_id").notNull().references(() => subscriptions.id),
  teamId: varchar("team_id").notNull().references(() => teams.id),
  discountAmount: integer("discount_amount").notNull(),
  redeemedAt: timestamp("redeemed_at").defaultNow().notNull(),
}, (table) => ({
  couponIdx: index("coupon_redemptions_coupon_idx").on(table.couponId),
  subscriptionIdx: index("coupon_redemptions_subscription_idx").on(table.subscriptionId),
}));

export const usageMetrics = pgTable("usage_metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),

  // Current usage
  storageUsedBytes: bigint("storage_used_bytes", { mode: "number" }).notNull().default(0),
  assetsCount: integer("assets_count").notNull().default(0),
  teamMembersCount: integer("team_members_count").notNull().default(0),
  shareLinksCount: integer("share_links_count").notNull().default(0),
  foldersCount: integer("folders_count").notNull().default(0),
  apiCallsCount: integer("api_calls_count").notNull().default(0),
  egressBytesMonth: bigint("egress_bytes_month", { mode: "number" }).notNull().default(0),
  egressBytesTotal: bigint("egress_bytes_total", { mode: "number" }).notNull().default(0),
  publicLinkViewsMonth: integer("public_link_views_month").notNull().default(0),
  publicLinkDownloadsMonth: integer("public_link_downloads_month").notNull().default(0),

  // Period tracking
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),

  // Cached limits
  cachedPlanId: text("cached_plan_id"),
  cachedLimits: jsonb("cached_limits"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  teamPeriodIdx: index("usage_metrics_team_period_idx").on(table.teamId, table.periodStart),
}));

export const egressTracking = pgTable("egress_tracking", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").notNull().references(() => teams.id, { onDelete: "cascade" }),
  shareLinkId: varchar("share_link_id").references(() => shareLinks.id, { onDelete: "set null" }),
  assetVersionId: varchar("asset_version_id").references(() => assetVersions.id, { onDelete: "set null" }),
  accessType: text("access_type", {
    enum: ["authenticated", "public_link", "api", "direct_download"]
  }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  guestIdentifier: text("guest_identifier"),
  bytesTransferred: bigint("bytes_transferred", { mode: "number" }).notNull(),
  fileName: text("file_name"),
  mimeType: text("mime_type"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  referer: text("referer"),
  transferredAt: timestamp("transferred_at").defaultNow().notNull(),
  periodMonth: text("period_month").notNull(),
}, (table) => ({
  teamPeriodIdx: index("egress_tracking_team_period_idx").on(table.teamId, table.periodMonth),
  shareLinkIdx: index("egress_tracking_share_link_idx").on(table.shareLinkId),
  transferredAtIdx: index("egress_tracking_transferred_at_idx").on(table.transferredAt),
}));

export const subscriptionHistory = pgTable("subscription_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  subscriptionId: varchar("subscription_id").notNull().references(() => subscriptions.id, { onDelete: "cascade" }),
  teamId: varchar("team_id").notNull().references(() => teams.id),
  action: text("action", {
    enum: ['created', 'trial_started', 'upgraded', 'downgraded', 'canceled', 'reactivated', 'expired']
  }).notNull(),
  fromPlan: text("from_plan"),
  toPlan: text("to_plan"),
  changedBy: varchar("changed_by").references(() => users.id),
  reason: text("reason"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  subscriptionIdx: index("subscription_history_subscription_idx").on(table.subscriptionId),
  teamIdx: index("subscription_history_team_idx").on(table.teamId),
}));

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  uploadedAssets: many(assets, { relationName: "uploader" }),
  assignedAssets: many(assets, { relationName: "assignee" }),
  comments: many(comments),
  assetVersions: many(assetVersions),
  commentMentions: many(commentMentions),
}));

export const foldersRelations = relations(folders, ({ one, many }) => ({
  parent: one(folders, {
    fields: [folders.parentId],
    references: [folders.id],
    relationName: "children",
  }),
  children: many(folders, { relationName: "children" }),
  team: one(teams, {
    fields: [folders.teamId],
    references: [teams.id],
  }),
  assets: many(assets),
}));

export const assetsRelations = relations(assets, ({ one, many }) => ({
  uploader: one(users, {
    fields: [assets.uploaderId],
    references: [users.id],
    relationName: "uploader",
  }),
  folder: one(folders, {
    fields: [assets.folderId],
    references: [folders.id],
  }),
  versions: many(assetVersions),
}));

export const assetVersionsRelations = relations(assetVersions, ({ one, many }) => ({
  asset: one(assets, {
    fields: [assetVersions.assetId],
    references: [assets.id],
  }),
  uploader: one(users, {
    fields: [assetVersions.uploaderId],
    references: [users.id],
  }),
  comments: many(comments),
  shareLinks: many(shareLinks), // Added this relation
}));

export const commentsRelations = relations(comments, ({ one, many }) => ({
  assetVersion: one(assetVersions, {
    fields: [comments.assetVersionId],
    references: [assetVersions.id],
  }),

  user: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),

  shareLink: one(shareLinks, {
    fields: [comments.shareLinkId],
    references: [shareLinks.id],
  }),

  parent: one(comments, {
    fields: [comments.parentId],
    references: [comments.id],
    relationName: "comment_parent",
  }),

  replies: many(comments, {
    relationName: "comment_parent",
  }),

  commentMentions: many(commentMentions),
}));

export const commentMentionsRelations = relations(commentMentions, ({ one }) => ({
  comment: one(comments, {
    fields: [commentMentions.commentId],
    references: [comments.id],
  }),
  user: one(users, {
    fields: [commentMentions.userId],
    references: [users.id],
  }),
}));

export const shareLinksRelations = relations(shareLinks, ({ one }) => ({
  assetVersion: one(assetVersions, { // Changed from asset to assetVersion
    fields: [shareLinks.assetVersionId], // Changed from assetId to assetVersionId
    references: [assetVersions.id], // Changed from assets.id to assetVersions.id
  }),
  team: one(teams, {
    fields: [shareLinks.teamId],
    references: [teams.id],
  }),
  creator: one(users, {
    fields: [shareLinks.createdBy],
    references: [users.id],
  }),
}));

export const teamsRelations = relations(teams, ({ one, many }) => ({
  owner: one(users, {
    fields: [teams.ownerId],
    references: [users.id],
  }),
  members: many(teamMembers),
  subscriptions: many(subscriptions),
  invitations: many(invitations),
  assets: many(assets),
  folders: many(folders),
  shareLinks: many(shareLinks),
}));

export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  team: one(teams, {
    fields: [teamMembers.teamId],
    references: [teams.id],
  }),
  user: one(users, {
    fields: [teamMembers.userId],
    references: [users.id],
  }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  team: one(teams, {
    fields: [subscriptions.teamId],
    references: [teams.id],
  }),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
  team: one(teams, {
    fields: [invitations.teamId],
    references: [teams.id],
  }),
}));

export const assetWorkflowAuditRelations = relations(assetWorkflowAudit, ({ one }) => ({
  asset: one(assets, {
    fields: [assetWorkflowAudit.assetId],
    references: [assets.id],
  }),
  assetVersion: one(assetVersions, {
    fields: [assetWorkflowAudit.assetVersionId],
    references: [assetVersions.id],
  }),
  user: one(users, {
    fields: [assetWorkflowAudit.changedBy],
    references: [users.id],
  }),
}));


export const contactQueriesRelations = relations(contactQueries, ({ one }) => ({
  // Add relations here if needed in the future
}));

export const foundingMembersRelations = relations(foundingMembers, ({ one }) => ({
  // Add relations here if needed in the future
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users)
  .omit({
    id: true,
    createdAt: true,
  })
  .extend({
    email: z.string().email(),
    hashedPassword: z.string().min(6).optional(),
    avatar: z.string().optional().nullable(),
  });

export const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  avatar: z.string().optional().nullable(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters long"),
});

export const insertAssetSchema = createInsertSchema(assets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAssetVersionSchema = createInsertSchema(assetVersions).omit({
  id: true,
  createdAt: true,
});

export const insertAssetWorkflowAuditSchema = createInsertSchema(assetWorkflowAudit).omit({
  id: true,
  changedAt: true,
});

export const insertCommentSchema = createInsertSchema(comments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertShareLinkSchema = createInsertSchema(shareLinks).omit({
  id: true,
  createdAt: true,
  viewCount: true,
  downloadCount: true,
  lastAccessedAt: true,
  egressBytesTotal: true,
});

export const insertContactQuerySchema = createInsertSchema(contactQueries).omit({
  id: true,
  status: true,
  repliedAt: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFoundingMemberSchema = createInsertSchema(foundingMembers).omit({
  id: true,
  createdAt: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect & { avatar?: string | null };
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Asset = typeof assets.$inferSelect;
export type InsertAsset = z.infer<typeof insertAssetSchema>;
export type AssetVersion = typeof assetVersions.$inferSelect;
export type InsertAssetVersion = z.infer<typeof insertAssetVersionSchema>;
export type Comment = typeof comments.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;
export type CommentMention = typeof commentMentions.$inferSelect;
export type InsertCommentMention = typeof commentMentions.$inferInsert;
export type Team = typeof teams.$inferSelect;
export type InsertTeam = typeof teams.$inferInsert;
export type TeamMember = typeof teamMembers.$inferSelect;
export type InsertTeamMember = typeof teamMembers.$inferInsert;
export type Invitation = typeof invitations.$inferSelect;
export type InsertInvitation = typeof invitations.$inferInsert;
export type ShareLink = typeof shareLinks.$inferSelect;
export type InsertShareLink = z.infer<typeof insertShareLinkSchema>;
export type AssetWorkflowAudit = typeof assetWorkflowAudit.$inferSelect;
export type InsertAssetWorkflowAudit = z.infer<typeof insertAssetWorkflowAuditSchema>;
export type InsertContactQuery = z.infer<typeof insertContactQuerySchema>;
export type InsertFoundingMember = z.infer<typeof insertFoundingMemberSchema>;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type InvitationWithTeam = Invitation & { team: Team };
export type Folder = typeof folders.$inferSelect;
export type ContactQuery = typeof contactQueries.$inferSelect;
export type FoundingMember = typeof foundingMembers.$inferSelect;

export type Subscription = typeof subscriptions.$inferSelect;
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;
export type Coupon = typeof coupons.$inferSelect;
export type CouponRedemption = typeof couponRedemptions.$inferSelect;
export type UsageMetrics = typeof usageMetrics.$inferSelect;
export type EgressTracking = typeof egressTracking.$inferSelect;
export type SubscriptionHistory = typeof subscriptionHistory.$inferSelect;

// Extended types with relations
export type AssetWithRelations = Asset & {
  assignee?: User | null;
  // Removed versions: (AssetVersion & { uploader: User })[] | [];
};

export type CommentWithUser = Comment & {
  user: User | null;
  replies?: CommentWithUser[];
};


