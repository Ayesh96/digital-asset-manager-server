import { SubscriptionService } from './subscriptions.service';

export class SubscriptionJobsService {
  private subService: SubscriptionService;
  private interval: NodeJS.Timeout | null = null;

  constructor(subService: SubscriptionService) {
    this.subService = subService;
  }

  /**
   * Start the maintenance jobs
   * Runs every 6 hours by default
   */
  start(intervalMs: number = 6 * 60 * 60 * 1000) {
    if (this.interval) return;

    console.log('Starting Subscription Maintenance Jobs...');
    
    // Run immediately on start
    this.runJobs();

    this.interval = setInterval(() => {
      this.runJobs();
    }, intervalMs);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  private async runJobs() {
    console.log(`[${new Date().toISOString()}] Running subscription maintenance...`);
    try {
      // 1. Process expired trials and subscriptions
      await this.subService.processExpiredSubscriptions();

      // 2. Enforce limits and grace periods
      await this.subService.enforceLimits();

      console.log(`[${new Date().toISOString()}] Subscription maintenance completed successfully.`);
    } catch (error) {
      console.error(`[${new Date().toISOString()}] Subscription maintenance failed:`, error);
    }
  }
}
