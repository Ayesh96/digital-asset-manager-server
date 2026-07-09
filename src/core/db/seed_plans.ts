import { db, pool } from './index';
import { subscriptionPlans, coupons } from './schema';
import { eq } from 'drizzle-orm';

async function seedPlans() {
  console.log('Seeding subscription plans...');
  
  const plans = [
    {
      id: 'free',
      name: 'Free',
      description: 'Perfect for individuals and small projects',
      monthlyPrice: 0,
      annualPrice: 0,
      currency: 'USD',
      maxTeamMembers: 5,
      maxStorageBytes: 5 * 1024 * 1024 * 1024, // 5 GB
      maxAssets: 100,
      maxShareLinks: 20,
      maxFolders: 5,
      maxFileSize: 50 * 1024 * 1024, // 50 MB
      maxEgressBytesMonth: 10 * 1024 * 1024 * 1024, // 10 GB
      maxPublicLinkViewsMonth: 500,
      features: {
        passwordProtectedShares: false,
        shareLinkExpiry: false,
        advancedMetadata: false,
        analyticsExport: false,
        apiAccess: false,
        apiRateLimit: 0,
        bulkOperations: false,
        bulkUploadLimit: 0,
        advancedPermissions: false,
        auditLogs: false,
        dataExport: false,
        supportLevel: 'email',
        supportResponseTime: '72hr',
      },
      displayOrder: 1,
      isActive: true,
      isPublic: true,
    },
    {
      id: 'pro_trial',
      name: 'Pro Trial',
      description: '10-day trial with Pro features and starter limits',
      monthlyPrice: 0,
      annualPrice: 0,
      currency: 'USD',
      // Free tier limits - so no data deletion needed on downgrade
      maxTeamMembers: 5,
      maxStorageBytes: 5 * 1024 * 1024 * 1024, // 5 GB
      maxAssets: 100,
      maxShareLinks: 20,
      maxFolders: 5,
      maxFileSize: 50 * 1024 * 1024, // 50 MB
      maxEgressBytesMonth: 10 * 1024 * 1024 * 1024, // 10 GB
      maxPublicLinkViewsMonth: 500,
      // Pro features - users get to experience premium functionality
      features: {
        passwordProtectedShares: true,
        shareLinkExpiry: true,
        advancedMetadata: true,
        analyticsExport: true,
        apiAccess: true,
        apiRateLimit: 1000,
        bulkOperations: true,
        bulkUploadLimit: 50,
        advancedPermissions: false,
        auditLogs: false,
        dataExport: true,
        supportLevel: 'priority',
        supportResponseTime: '24hr',
      },
      displayOrder: 0, // Show before free in internal lists
      isActive: true,
      isPublic: false, // Don't show in pricing page - only for new signups
    },
    {
      id: 'pro',
      name: 'Pro',
      description: 'For growing teams and professionals',
      monthlyPrice: 2900, // $29.00
      annualPrice: 29000, // $290.00
      currency: 'USD',
      maxTeamMembers: 15,
      maxStorageBytes: 50 * 1024 * 1024 * 1024, // 50 GB
      maxAssets: 1000,
      maxShareLinks: -1, // unlimited
      maxFolders: -1,
      maxFileSize: 500 * 1024 * 1024, // 500 MB
      maxEgressBytesMonth: 100 * 1024 * 1024 * 1024, // 100 GB
      maxPublicLinkViewsMonth: 5000,
      features: {
        passwordProtectedShares: true,
        shareLinkExpiry: true,
        advancedMetadata: true,
        analyticsExport: true,
        apiAccess: true,
        apiRateLimit: 1000,
        bulkOperations: true,
        bulkUploadLimit: 50,
        advancedPermissions: false,
        auditLogs: false,
        dataExport: true,
        supportLevel: 'priority',
        supportResponseTime: '24hr',
      },
      displayOrder: 2,
      isActive: true,
      isPublic: true,
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      description: 'For large organizations',
      monthlyPrice: 9900, // $99.00
      annualPrice: 99000, // $990.00
      currency: 'USD',
      maxTeamMembers: -1, // unlimited
      maxStorageBytes: 500 * 1024 * 1024 * 1024, // 500 GB
      maxAssets: -1,
      maxShareLinks: -1,
      maxFolders: -1,
      maxFileSize: 2 * 1024 * 1024 * 1024, // 2 GB
      maxEgressBytesMonth: 500 * 1024 * 1024 * 1024, // 500 GB
      maxPublicLinkViewsMonth: -1, // unlimited
      features: {
        passwordProtectedShares: true,
        shareLinkExpiry: true,
        advancedMetadata: true,
        analyticsExport: true,
        apiAccess: true,
        apiRateLimit: 10000,
        bulkOperations: true,
        bulkUploadLimit: -1, // unlimited
        advancedPermissions: true,
        auditLogs: true,
        dataExport: true,
        supportLevel: 'dedicated',
        supportResponseTime: '4hr',
      },
      displayOrder: 3,
      isActive: true,
      isPublic: true,
    },
    {
      id: 'founder',
      name: 'Founder',
      description: 'Exclusive plan for founding members',
      monthlyPrice: 2900,
      annualPrice: 29000,
      currency: 'USD',
      maxTeamMembers: 25,
      maxStorageBytes: 250 * 1024 * 1024 * 1024, // 250 GB
      maxAssets: -1, // unlimited
      maxShareLinks: -1, // unlimited
      maxFolders: -1,
      maxFileSize: 500 * 1024 * 1024, // 500 MB
      maxEgressBytesMonth: 250 * 1024 * 1024 * 1024, // 250 GB
      maxPublicLinkViewsMonth: -1, // unlimited
      features: {
        passwordProtectedShares: true,
        shareLinkExpiry: true,
        advancedMetadata: true,
        analyticsExport: true,
        apiAccess: true,
        apiRateLimit: 10000,
        bulkOperations: true,
        bulkUploadLimit: -1, // unlimited
        advancedPermissions: true,
        auditLogs: true,
        dataExport: true,
        supportLevel: 'priority',
        supportResponseTime: '24hr',
      },
      displayOrder: 4,
      isActive: true,
      isPublic: false,
    },
  ];

  for (const plan of plans) {
    try {
      const existing = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, plan.id)).limit(1);
      
      if (existing.length > 0) {
        console.log(`Updating plan: ${plan.id}`);
        await db.update(subscriptionPlans).set({
          ...plan,
          updatedAt: new Date(),
        }).where(eq(subscriptionPlans.id, plan.id));
      } else {
        console.log(`Inserting plan: ${plan.id}`);
        await db.insert(subscriptionPlans).values(plan);
      }
    } catch (error) {
      console.error(`Error seeding plan ${plan.id}:`, error);
    }
  }

  console.log('Seeding coupons...');
  const founderCoupon = {
    code: 'EARLY-FOUNDER',
    discountType: 'percentage' as const,
    discountValue: 100,
    applicablePlans: ['founder'],
    maxRedemptions: null,
    isActive: true,
    description: '100% off forever for founding members',
  };

  try {
    const existingCoupon = await db.select().from(coupons).where(eq(coupons.code, founderCoupon.code)).limit(1);
    if (existingCoupon.length > 0) {
      console.log(`Updating coupon: ${founderCoupon.code}`);
      await db.update(coupons).set({
        ...founderCoupon,
        updatedAt: new Date(),
      }).where(eq(coupons.code, founderCoupon.code));
    } else {
      console.log(`Inserting coupon: ${founderCoupon.code}`);
      await db.insert(coupons).values(founderCoupon);
    }
  } catch (error) {
    console.error(`Error seeding coupon ${founderCoupon.code}:`, error);
  }

  console.log('Seeding complete!');
  await pool.end();
}

seedPlans().catch((err) => {
  console.error('Seed failed!', err);
  process.exit(1);
});
