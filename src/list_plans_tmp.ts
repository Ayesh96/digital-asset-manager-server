
import { db } from './core/db/index';
import { subscriptionPlans } from './core/db/schema';

async function listPlans() {
  const plans = await db.select().from(subscriptionPlans);
  console.log(JSON.stringify(plans, null, 2));
  process.exit(0);
}

listPlans();
