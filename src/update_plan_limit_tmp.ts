
import { db } from './core/db/index';
import { subscriptionPlans } from './core/db/schema';
import { eq } from 'drizzle-orm';

async function updatePlan() {
  await db.update(subscriptionPlans)
    .set({ maxAssets: 60 })
    .where(eq(subscriptionPlans.id, 'free'));
  console.log('Plan limit updated to 60 assets.');
  process.exit(0);
}

updatePlan();
