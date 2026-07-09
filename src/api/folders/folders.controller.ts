import { Request, Response, NextFunction } from 'express';
import { foldersService } from './folders.service';

class FoldersController {
  async getFolders(req: Request, res: Response, next: NextFunction) {
    try {
      const { parentId, getAll } = req.query;
      const teamId = req.user!.teamId;

      if (!teamId) {
        return res.status(400).json({ message: 'Team ID is required.' });
      }

      const folders = await foldersService.getFolders(
        teamId,
        parentId as string | undefined,
        getAll === 'true'
      );
      res.json(folders);
    } catch (error) {
      next(error);
    }
  }

  async createFolder(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, parentId } = req.body;
      const teamId = req.user!.teamId;

      if (!name || !teamId) {
        return res.status(400).json({ message: 'Folder name and Team ID are required.' });
      }

      const folder = await foldersService.createFolder(name, teamId, parentId);
      res.status(201).json(folder);
    } catch (error) {
      next(error);
    }
  }

  async getFolderById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const folder = await foldersService.getFolderById(id);
      if (!folder) {
        return res.status(404).json({ message: 'Folder not found' });
      }

      const teamId = req.user!.teamId;
      if (!teamId || folder.teamId !== teamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      res.json(folder);
    } catch (error) {
      next(error);
    }
  }

  async updateFolder(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { name, parentId } = req.body;

      if (!name && !parentId) {
        return res.status(400).json({ message: 'Name or parentId is required for update.' });
      }

      const folder = await foldersService.getFolderById(id);
      if (!folder) {
        return res.status(404).json({ message: 'Folder not found' });
      }

      const teamId = req.user!.teamId;
      if (!teamId || folder.teamId !== teamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const updatedFolder = await foldersService.updateFolder(id, name, parentId);
      res.json(updatedFolder);
    } catch (error) {
      next(error);
    }
  }

  async deleteFolder(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const folder = await foldersService.getFolderById(id);
      if (!folder) {
        return res.status(404).json({ message: 'Folder not found' });
      }

      const teamId = req.user!.teamId;
      if (!teamId || folder.teamId !== teamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      await foldersService.deleteFolder(id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  async getFolderAncestry(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const folder = await foldersService.getFolderById(id);
      if (!folder) {
        return res.status(404).json({ message: 'Folder not found' });
      }

      const teamId = req.user!.teamId;
      if (!teamId || folder.teamId !== teamId) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const ancestry = await foldersService.getFolderAncestry(id);
      res.json(ancestry);
    } catch (error) {
      next(error);
    }
  }
}

export const foldersController = new FoldersController();

