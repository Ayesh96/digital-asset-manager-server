
import { Request, Response, NextFunction } from 'express';
import { IStorage } from '../../core/storage';

import { WorkflowStatus } from "../../types/enums";

class AnalyticsController {
  private storage: IStorage;

  constructor(storage: IStorage) {
    this.storage = storage;
  }

  private getTeamId(req: Request, res: Response): string | null {
    const teamId = req.user?.teamId ?? null;
    if (!teamId) {
      res.status(400).json({ message: 'User does not belong to a team' });
      return null;
    }
    return teamId;
  }

  async getAssetStats(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = await this.getTeamId(req, res);
      if (!teamId) return;
      const stats = await this.storage.getAssetStats(teamId);
      // Ensure all stats are numbers, default to 0 if null/undefined
      res.json({
        totalAssets: stats?.totalAssets || 0,
        pendingReviewAssets: stats?.pendingReviewAssets || 0,
        approvedAssets: stats?.approvedAssets || 0,
        approvedLastMonth: stats?.approvedLastMonth || 0,
        approvedPreviousMonth: stats?.approvedPreviousMonth || 0,
        rejectedAssets: stats?.rejectedAssets || 0,
        draftAssets: stats?.draftAssets || 0,
        completedAssets: stats?.completedAssets || 0,
        changesRequestedAssets: stats?.changesRequestedAssets || 0,
        inRevisionAssets: stats?.inRevisionAssets || 0,
        archivedAssets: stats?.archivedAssets || 0,
      });
    } catch (error) {
      next(error);
    }
  }

  async getUploadTrends(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = await this.getTeamId(req, res);
      if (!teamId) return;
      const trends = await this.storage.getUploadTrends(teamId);
      res.json(trends || []);
    } catch (error) {
      next(error);
    }
  }

  async getReviewPerformance(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = await this.getTeamId(req, res);
      if (!teamId) return;
      const performance = await this.storage.getReviewPerformance(teamId);
      res.json({ avgReviewTime: performance?.avgReviewTime || 0 });
    } catch (error) {
      next(error);
    }
  }

  async getAssetTypeDistribution(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const teamId = await this.getTeamId(req, res);
      if (!teamId) return;
      const distribution = await this.storage.getAssetTypeDistribution(teamId);
      res.json(distribution || []);
    } catch (error) {
      next(error);
    }
  }

  async getTeamPerformance(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = await this.getTeamId(req, res);
      if (!teamId) return;
      const performance = await this.storage.getTeamPerformance(teamId);
      res.json({
        topUploaders: performance?.topUploaders || [],
        topReviewers: performance?.topReviewers || [],
      });
    } catch (error) {
      next(error);
    }
  }

  async getAssetVersioningStats(
    req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const teamId = await this.getTeamId(req, res);
      if (!teamId) return;
      const stats = await this.storage.getAssetVersioningStats(teamId);
      res.json({ avgVersions: stats?.avgVersions || 0 });
    } catch (error) {
      next(error);
    }
  }

  async getCommentStats(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = await this.getTeamId(req, res);
      if (!teamId) return;
      const stats = await this.storage.getCommentStats(teamId);
      res.json({
        totalComments: stats?.totalComments || 0,
        avgCommentsPerAsset: stats?.avgCommentsPerAsset || 0,
      });
    } catch (error) {
      next(error);
    }
  }

  async getWorkflowAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const teamId = await this.getTeamId(req, res);
      if (!teamId) return;
      const analytics = await this.storage.getWorkflowAnalytics(teamId);
      res.json(analytics);
    } catch (error) {
      next(error);
    }
  }
}

export function createAnalyticsController(storage: IStorage) {
  return new AnalyticsController(storage);
}

