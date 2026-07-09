import { Request, Response, NextFunction } from 'express';
import { canvaService } from './canva.service';

class CanvaController {
  async getCanvaAssets(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Unauthorized: User not identified' });
      }

      const userId = req.user.id;
      const assets = await canvaService.getAssetsForUser(userId);
      res.json(assets);
    } catch (error) {
      next(error);
    }
  }

  async importCanvaDesign(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Unauthorized: User not identified' });
      }

      const userId = req.user.id;
      const { title, canvaDesignUrl, base64ImageData } = req.body;

      if (!title || (!canvaDesignUrl && !base64ImageData)) {
        return res.status(400).json({ message: 'Title and either canvaDesignUrl or base64ImageData are required' });
      }

      const newAsset = await canvaService.importCanvaDesign(
        userId,
        title,
        canvaDesignUrl,
        base64ImageData
      );

      res.status(201).json({ message: 'Canva design imported successfully', asset: newAsset });
    } catch (error) {
      next(error);
    }
  }
}

export const canvaController = new CanvaController();
