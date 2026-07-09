import { Request, Response, NextFunction } from 'express';
import { db } from '../../core/db';
import { createStorage } from '../../core/storage';
import { UsersService } from './users.service';
import { uploadSimpleFile } from '../../core/storage/file-storage';

class UsersController {
  private usersService: UsersService;

  constructor(usersService: UsersService) {
    this.usersService = usersService;
  }

  async getAllUsers(req: Request, res: Response, next: NextFunction) {
    try {
      const users = await this.usersService.getAllUsers();
      res.json(users);
    } catch (error) {
      next(error);
    }
  }

  async updateUser(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updatedUser = await this.usersService.updateUser(id, req.body);
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      res.json(updatedUser);
    } catch (error) {
      next(error);
    }
  }

  async changePassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await this.usersService.changePassword(id, req.body);
      res.json({ message: 'Password updated successfully' });
    } catch (error) {
      next(error);
    }
  }

  async uploadAvatar(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded.' });
      }

      const avatarUrl = await uploadSimpleFile(req.file, 'avatars');
      const updatedUser = await this.usersService.updateAvatar(id, avatarUrl);

      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found.' });
      }

      res.json(updatedUser);
    } catch (error) {
      next(error);
    }
  }

  async deleteAccount(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const result = await this.usersService.deleteAccount(userId);
      
      // Clear the session/cookie
      req.session.destroy((err) => {
        if (err) {
          console.error('Failed to destroy session during account deletion:', err);
        }
        res.clearCookie('sid'); // Assuming session cookie is 'sid'
        res.json(result);
      });
    } catch (error) {
      next(error);
    }
  }

  async exportUserData(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const data = await this.usersService.exportUserData(userId);
      
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=data-export-${userId}.json`);
      res.json(data);
    } catch (error) {
      next(error);
    }
  }
}

export const usersController = new UsersController(new UsersService(createStorage(db)));

