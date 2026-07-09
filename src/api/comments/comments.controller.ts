import { Request, Response, NextFunction } from 'express';
import { commentsService } from './comments.service';


class CommentsController {
  async getComments(req: Request, res: Response, next: NextFunction) {
    try {
      const comments = await commentsService.getComments(req.params.assetVersionId);
      res.json(comments);
    } catch (error) {
      next(error);
    }
  }

  async createComment(req: Request, res: Response, next: NextFunction) {
    try {
      const { content, parentId, xCoord, yCoord, videoTimestamp } = req.body;

      // Verify user belongs to the same team as the asset
      const userTeamId = req.user!.teamId;
      if (!userTeamId) {
        return res.status(401).json({ message: 'User not part of any team' });
      }

      const assetTeamId = await commentsService.getAssetTeamId(req.params.assetVersionId);
      if (!assetTeamId || assetTeamId !== userTeamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const comment = await commentsService.createComment(
        req.params.assetVersionId,
        req.user!.id,
        content,
        parentId,
        xCoord,
        yCoord,
        videoTimestamp
      );
      res.status(201).json(comment);
    } catch (error) {
      next(error);
    }
  }
}

export const commentsController = new CommentsController();