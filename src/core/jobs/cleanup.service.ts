import { db } from '../db';
import { egressTracking, invitations, notifications } from '../db/schema';
import { lte, and, eq } from 'drizzle-orm';

export class CleanupService {
  /**
   * Run all maintenance and cleanup jobs
   */
  async runCleanup() {
    console.log(`[${new Date().toISOString()}] Starting GDPR cleanup jobs...`);
    
    try {
      await this.anonymizeIPs();
      await this.purgeExpiredInvitations();
      await this.purgeOldNotifications();
      
      console.log(`[${new Date().toISOString()}] GDPR cleanup jobs completed successfully.`);
    } catch (error) {
      console.error(`[${new Date().toISOString()}] GDPR cleanup jobs failed:`, error);
    }
  }

  /**
   * Anonymize IP addresses older than 30 days in egress tracking
   */
  private async anonymizeIPs() {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Any record where ip_address is not null and transferred_at is older than 30 days
    await db.update(egressTracking)
      .set({ ipAddress: null })
      .where(lte(egressTracking.transferredAt, thirtyDaysAgo));
    
    console.log('Anonymized IPs older than 30 days.');
  }

  /**
   * Delete invitations that expired more than 30 days ago
   */
  private async purgeExpiredInvitations() {
    const thirtyDaysAfterExpiry = new Date();
    thirtyDaysAfterExpiry.setDate(thirtyDaysAfterExpiry.getDate() - 30);

    await db.delete(invitations)
      .where(lte(invitations.expiresAt, thirtyDaysAfterExpiry));
      
    console.log('Purged invitations that expired more than 30 days ago.');
  }

  /**
   * Delete read notifications older than 90 days
   */
  private async purgeOldNotifications() {
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    await db.delete(notifications)
      .where(and(
        eq(notifications.isRead, true),
        lte(notifications.createdAt, ninetyDaysAgo)
      ));
      
    console.log('Purged read notifications older than 90 days.');
  }
}

export const cleanupService = new CleanupService();
