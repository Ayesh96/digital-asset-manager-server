import { IStorage } from '../../core/storage';
import { Subscription, SubscriptionPlan, UsageMetrics } from '../../core/db/schema';
import { PlanFeatures } from '../../types';

export class SubscriptionService {
  private storage: IStorage;

  constructor(storage: IStorage) {
    this.storage = storage;
  }

  async getTeamSubscription(teamId: string) {
    const subscription = await this.storage.getSubscription(teamId);
    if (!subscription) return null;

    const plan = await this.storage.getPlan(subscription.planId);
    return {
      ...subscription,
      plan,
    };
  }

  async checkLimit(teamId: string, metric: keyof UsageMetrics) {
    const subscription = await this.storage.getSubscription(teamId);
    if (!subscription) return { allowed: false, message: 'No active subscription' };

    const plan = await this.storage.getPlan(subscription.planId);
    if (!plan) return { allowed: false, message: 'Plan not found' };

    const usage = await this.storage.getUsage(teamId);
    if (!usage) return { allowed: false, message: 'Usage metrics not found' };

    const currentUsage = usage[metric];
    const limit = plan[metric as keyof SubscriptionPlan];

    if (typeof limit === 'number' && limit !== -1 && (currentUsage as number) >= limit) {
      return {
        allowed: false,
        current: currentUsage,
        limit,
        message: `${metric} limit reached`,
      };
    }

    return { allowed: true, current: currentUsage, limit };
  }

  async hasFeature(teamId: string, feature: string) {
    const subscription = await this.storage.getSubscription(teamId);
    if (!subscription) return false;

    const plan = await this.storage.getPlan(subscription.planId);
    if (!plan || !plan.features) return false;

    return (plan.features as any)[feature] === true;
  }

  async incrementUsage(teamId: string, metric: keyof UsageMetrics, amount: number = 1) {
    const usage = await this.storage.getUsage(teamId);
    if (!usage) return;

    const currentAmount = (usage[metric] as number) || 0;
    await this.storage.updateUsage(teamId, {
      [metric]: currentAmount + amount,
    });
  }

  async decrementUsage(teamId: string, metric: keyof UsageMetrics, amount: number = 1) {
    const usage = await this.storage.getUsage(teamId);
    if (!usage) return;

    const currentAmount = (usage[metric] as any) || 0;
    const finalAmount = typeof currentAmount === 'bigint' 
      ? (currentAmount > BigInt(amount) ? currentAmount - BigInt(amount) : BigInt(0))
      : Math.max(0, (currentAmount as number) - amount);

    await this.storage.updateUsage(teamId, {
      [metric]: finalAmount,
    });
  }

  // Map metric to plan limit field
  private getLimitField(metric: keyof UsageMetrics): keyof SubscriptionPlan | null {
    const map: Partial<Record<keyof UsageMetrics, keyof SubscriptionPlan>> = {
      assetsCount: 'maxAssets',
      storageUsedBytes: 'maxStorageBytes',
      teamMembersCount: 'maxTeamMembers',
      shareLinksCount: 'maxShareLinks',
      foldersCount: 'maxFolders',
      publicLinkViewsMonth: 'maxPublicLinkViewsMonth',
    };
    return map[metric] || null;
  }

  async downgradeTeam(teamId: string, targetPlanId: string, reason: string = 'Subscription expired') {
    const currentSub = await this.storage.getSubscription(teamId);
    if (!currentSub) return;

    const targetPlan = await this.storage.getPlan(targetPlanId);
    if (!targetPlan) return;

    // Update subscription
    await this.storage.updateSubscription(currentSub.id, {
      planId: targetPlanId,
      status: 'active',
      trialEnd: null,
      cancelAtPeriodEnd: false,
      canceledAt: null,
      updatedAt: new Date(),
    });

    // Log history
    await this.storage.logSubscriptionHistory({
      id: (await import('nanoid')).nanoid(),
      subscriptionId: currentSub.id,
      teamId,
      action: 'downgraded',
      fromPlan: currentSub.planId,
      toPlan: targetPlanId,
      reason,
      createdAt: new Date(),
    });

    // Check for limit violations
    const usage = await this.storage.getUsage(teamId);
    if (!usage) return;

    const gracePeriodDays = 30;
    const gracePeriodEnd = new Date();
    gracePeriodEnd.setDate(gracePeriodEnd.getDate() + gracePeriodDays);

    const updates: any = {};

    // Check Assets Limit
    if (targetPlan.maxAssets !== -1 && (usage.assetsCount || 0) > targetPlan.maxAssets) {
      updates.assetReadOnly = true;
      updates.assetReadOnlyReason = 'limit_exceeded';
      updates.assetReadOnlyUntil = gracePeriodEnd;
    }

    // Check Storage Limit
    if (targetPlan.maxStorageBytes !== -1 && BigInt(usage.storageUsedBytes || 0) > BigInt(targetPlan.maxStorageBytes)) {
      updates.storageReadOnly = true;
      updates.storageReadOnlyUntil = gracePeriodEnd;
    }

    if (Object.keys(updates).length > 0) {
      await (this.storage as any).updateTeam(teamId, updates);
    }
  }

  async processExpiredSubscriptions() {
    const now = new Date();
    // 1. Process expired trials
    const expiredTrials = await (this.storage as any).getExpiredTrials(now);
    for (const sub of expiredTrials) {
      await this.downgradeTeam(sub.teamId, 'free', 'Trial ended');
    }

    // 2. Process expired paid subscriptions
    const expiredPaid = await (this.storage as any).getExpiredSubscriptions(now);
    for (const sub of expiredPaid) {
      await this.downgradeTeam(sub.teamId, 'free', 'Subscription expired');
    }
  }

  async enforceLimits() {
    const teams = await (this.storage as any).getAllTeams();
    for (const team of teams) {
      const sub = await this.getTeamSubscription(team.id);
      if (!sub || !sub.plan) continue;

      const usage = await this.storage.getUsage(team.id);
      if (!usage) continue;

      const updates: any = {};
      const now = new Date();

      // Enforce Assets Limit
      if (sub.plan.maxAssets !== -1 && (usage.assetsCount || 0) > sub.plan.maxAssets) {
        if (!team.assetReadOnly) {
          updates.assetReadOnly = true;
          updates.assetReadOnlyReason = 'limit_exceeded';
          const graceEnd = new Date();
          graceEnd.setDate(graceEnd.getDate() + 30);
          updates.assetReadOnlyUntil = graceEnd;
        } else if (team.assetReadOnlyUntil && team.assetReadOnlyUntil < now) {
          console.log(`Grace period ended for team ${team.id} assets`);
        }
      } else if (team.assetReadOnly && team.assetReadOnlyReason === 'limit_exceeded') {
        updates.assetReadOnly = false;
        updates.assetReadOnlyReason = null;
        updates.assetReadOnlyUntil = null;
      }

      if (Object.keys(updates).length > 0) {
        await (this.storage as any).updateTeam(team.id, updates);
      }
    }
  }

  async validateCoupon(code: string, teamId: string, planId?: string) {
    const coupon = await this.storage.getCouponByCode(code);
    if (!coupon) {
      return { valid: false, message: 'Invalid coupon code' };
    }

    if (!coupon.isActive) {
      return { valid: false, message: 'Coupon is no longer active' };
    }

    const now = new Date();
    if (coupon.validFrom > now) {
      return { valid: false, message: 'Coupon is not yet valid' };
    }

    if (coupon.validUntil && coupon.validUntil < now) {
      return { valid: false, message: 'Coupon has expired' };
    }

    if (coupon.maxRedemptions && (coupon.redemptionsCount || 0) >= coupon.maxRedemptions) {
      return { valid: false, message: 'Coupon redemption limit reached' };
    }

    if (planId && coupon.applicablePlans) {
      const plans = coupon.applicablePlans as string[];
      if (!plans.includes(planId)) {
        return { valid: false, message: 'Coupon not applicable to this plan' };
      }
    }

    const existingRedemption = await this.storage.getCouponRedemption(teamId, coupon.id);
    if (existingRedemption) {
      return { valid: false, message: 'Coupon has already been applied to this team' };
    }

    return { valid: true, coupon };
  }

  async applyCoupon(code: string, teamId: string, subscriptionId: string) {
    const sub = await this.storage.getSubscription(teamId);
    if (!sub || sub.id !== subscriptionId) {
      throw new Error('Subscription not found');
    }

    const { valid, coupon, message } = await this.validateCoupon(code, teamId);
    if (!valid || !coupon) {
      throw new Error(message || 'Invalid coupon');
    }

    // Apply discount logic here (simplified for now)
    // In a real app, you'd calculate the new amount based on discountType
    let discountAmount = 0;
    if (coupon.discountType === 'percentage') {
      discountAmount = Math.floor((sub.amount * coupon.discountValue) / 100);
    } else {
      discountAmount = coupon.discountValue;
    }
    // Check if we need to upgrade them to founder
    let targetPlanId = sub.planId;
    if (coupon.applicablePlans) {
        const plans = coupon.applicablePlans as string[];
        if (plans.length === 1 && plans[0] === 'founder') {
           targetPlanId = 'founder';
        }
    }

    const updates: any = {
      appliedCouponId: coupon.id,
      discountAmount: discountAmount,
      planId: targetPlanId,
    };

    // If coupon has a duration, extend the current period
    if (coupon.durationMonths) {
        const currentEnd = new Date(sub.currentPeriodEnd);
        currentEnd.setMonth(currentEnd.getMonth() + coupon.durationMonths);
        updates.currentPeriodEnd = currentEnd;
        
        // Also update usage metrics period end to stay in sync
        try {
            await this.storage.updateUsage(teamId, { periodEnd: currentEnd });
        } catch (e) {
            console.error('Failed to update usage metrics period end', e);
        }
    }

    await this.storage.updateSubscription(subscriptionId, updates);

    await this.storage.createCouponRedemption({
      couponId: coupon.id,
      teamId,
      subscriptionId,
      discountAmount,
      redeemedAt: new Date(),
    });

    await this.storage.incrementCouponRedemptions(coupon.id);

    return { success: true, discountAmount };
  }
}
