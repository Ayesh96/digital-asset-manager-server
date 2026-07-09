
import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';

class AuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, username, email, password, teamName } = req.body; // Destructure from req.body
      const user = await authService.register(name, username, email, password, teamName); // Pass as separate arguments
      req.logIn(user, (err) => {
        if (err) {
          return next(err);
        }
        return res.status(201).json(user);
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction) {
    req.logOut((err) => {
      if (err) {
        return next(err);
      }
      req.session.destroy((err) => {
        if (err) {
          return next(err);
        }
        res.clearCookie('connect.sid');
        res.status(200).json({ message: 'Logged out successfully' });
      });
    });
  }

  async getUser(req: Request, res: Response, next: NextFunction) {
    if (req.isAuthenticated() && req.user) {
      const user = req.user;
      // Check if user has placeholder password
      const needsPasswordReset = user.hashedPassword === 'placeholder_password';
      res.json({ ...user, needsPasswordReset });
    } else {
      res.status(401).json({ message: 'Unauthorized' });
    }
  }

  async setPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const { name, username, password, token } = req.body;
      await authService.setPassword(name, username, password, token);
      res.status(200).json({ message: 'Password set successfully' });
    } catch (error) {
      next(error);
    }
  }

  async verifyEmail(req: Request, res: Response, next: NextFunction) {
    try {
      const { token } = req.query;
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: 'Token is required' });
      }
      await authService.verifyEmail(token);
      res.status(200).json({ message: 'Email verified successfully' });
    } catch (error) {
      next(error);
    }
  }

  async firebaseLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const { idToken } = req.body;
      if (!idToken) {
        return res.status(400).json({ message: 'idToken is required' });
      }

      const user = await authService.verifyFirebaseTokenAndGetUser(idToken);

      req.logIn(user, (err) => {
        if (err) {
          return next(err);
        }
        return res.status(200).json(user);
      });
    } catch (error) {
      next(error);
    }
  }
}


export const authController = new AuthController();
