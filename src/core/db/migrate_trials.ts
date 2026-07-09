/**
 * Migration Script: Migrate existing trial users to new pro_trial plan
 * 
 * This script updates all existing subscriptions that are:
 * - On 'pro' plan with 'trialing' status
 * 
 * And changes them to:
 * - 'pro_trial' plan (Pro features, Free tier limits)
 * - 10-day trial period from now
 * 
 * Run with: npx tsx src/core/db/migrate_trials.ts
 */

import { db, pool } from './index';
import { subscriptions, subscriptionPlans } from './schema';
import { eq, and } from 'drizzle-orm';

async function migrateTrials() {
  console.log('Starting migration of trial users to pro_trial plan...\n');

  // First, ensure the pro_trial plan exists
  const [proTrialPlan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, 'pro_trial'));
  
  if (!proTrialPlan) {
    console.log('❌ Error: pro_trial plan does not exist. Please run seed_plans.ts first.');
    console.log('   Run: npx tsx src/core/db/seed_plans.ts');
    await pool.end();
    process.exit(1);
  }

  console.log('✅ Found pro_trial plan:', proTrialPlan.name);

  // Find all existing trial subscriptions on 'pro' plan
  const existingTrials = await db
    .select()
    .from(subscriptions)
    .where(
      and(
        eq(subscriptions.status, 'trialing'),
        eq(subscriptions.planId, 'pro')
      )
    );

  console.log(`\n📋 Found ${existingTrials.length} subscriptions to migrate:\n`);

  if (existingTrials.length === 0) {
    console.log('No trial subscriptions to migrate.');
    await pool.end();
    return;
  }

  // Migrate each subscription
  const now = new Date();
  const newTrialEnd = new Date();
  newTrialEnd.setDate(now.getDate() + 10); // 10 days from now

  let successCount = 0;
  let errorCount = 0;

  for (const sub of existingTrials) {
    try {
      console.log(`  - Migrating team ${sub.teamId}...`);
      
      await db
        .update(subscriptions)
        .set({
          planId: 'pro_trial',
          trialStart: now,
          trialEnd: newTrialEnd,
          currentPeriodStart: now,
          currentPeriodEnd: newTrialEnd,
          updatedAt: now,
        })
        .where(eq(subscriptions.id, sub.id));

      console.log(`    ✅ Migrated successfully (new trial ends: ${newTrialEnd.toISOString().split('T')[0]})`);
      successCount++;
    } catch (error) {
      console.log(`    ❌ Error migrating: ${error instanceof Error ? error.message : error}`);
      errorCount++;
    }
  }

  console.log('\n========================================');
  console.log('Migration Complete!');
  console.log(`  ✅ Successfully migrated: ${successCount}`);
  console.log(`  ❌ Errors: ${errorCount}`);
  console.log('========================================\n');

  await pool.end();
}

migrateTrials().catch((err) => {
  console.error('Migration failed!', err);
  process.exit(1);
});
