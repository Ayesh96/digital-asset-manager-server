import { Request, Response, NextFunction } from 'express';
import { shareService } from './share.service';
import { assetsService } from '../assets/assets.service';


class ShareController {
  async createShareLink(req: Request, res: Response, next: NextFunction) {
    try {
      const { assetVersionId } = req.params; // Changed from assetId to assetVersionId
      const { password, expiresAt, downloadable, enableCommenting, enableReview } = req.body;
      const userId = req.user!.id;

      // 1. Verify AssetVersion ownership/access
      const assetVersionWithAsset = await assetsService.getAssetVersionWithAsset(assetVersionId);
      if (!assetVersionWithAsset) {
        return res.status(404).json({ message: 'Asset version not found' });
      }

      const { asset } = assetVersionWithAsset;
      if (!asset) {
        return res.status(404).json({ message: 'Associated asset not found for this version' });
      }

      // Check if user belongs to the asset's team
      const teamId = req.user!.teamId;
      if (!teamId || teamId !== asset.teamId) {
        return res.status(403).json({ message: 'Unauthorized access to this asset version' });
      }

      // 2. Create Link
      const shareLink = await shareService.createShareLink(assetVersionId, teamId, userId, { // Changed assetId to assetVersionId
        password,
        expiresAt,
        downloadable,
        enableCommenting,
        enableReview
      });

      res.status(201).json(shareLink);
    } catch (error) {
      next(error);
    }
  }

  async getTeamShareLinks(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const teamId = req.user!.teamId;

      if (!teamId) {
        return res.status(400).json({ message: 'User not in a team' });
      }

      const links = await shareService.getShareLinksByTeam(teamId);
      res.json(links);
    } catch (error) {
      next(error);
    }
  }

  async deleteShareLink(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await shareService.deleteShareLink(id);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  }

  async updateShareLink(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { downloadable, enableCommenting, enableReview, password, expiresAt } = req.body;

      const teamId = req.user!.teamId;
      if (!teamId) {
        return res.status(400).json({ message: 'User not in a team' });
      }

      // Validate input
      if (downloadable !== undefined && typeof downloadable !== 'boolean') {
        return res.status(400).json({ message: 'downloadable must be a boolean' });
      }
      if (enableCommenting !== undefined && typeof enableCommenting !== 'boolean') {
        return res.status(400).json({ message: 'enableCommenting must be a boolean' });
      }
      if (enableReview !== undefined && typeof enableReview !== 'boolean') {
        return res.status(400).json({ message: 'enableReview must be a boolean' });
      }

      const updatedLink = await shareService.updateShareLink(id, teamId, {
        downloadable,
        enableCommenting,
        enableReview,
        password,
        expiresAt
      });

      res.json(updatedLink);
    } catch (error) {
      next(error);
    }
  }
}

export const shareController = new ShareController();
