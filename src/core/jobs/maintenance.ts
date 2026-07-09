import { cleanupService } from './cleanup.service';

export class MaintenanceJobsService {
  private interval: NodeJS.Timeout | null = null;

  /**
   * Start the maintenance jobs
   * Runs once a day by default
   */
  start(intervalMs: number = 24 * 60 * 60 * 1000) {
    if (this.interval) return;

    console.log('Starting General Maintenance Cleanup Jobs...');
    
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
    await cleanupService.runCleanup();
  }
}

export const maintenanceJobs = new MaintenanceJobsService();
