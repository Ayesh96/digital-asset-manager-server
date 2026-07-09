import { Request, Response, NextFunction } from 'express';
import { oauthService } from '../../api/oauth/oauth.service';
import { users } from '../../core/db/schema';
import { getUserTeamId } from '../lib/get-user-team-id';

// Extend the Request type to include a 'user' property for authenticated users
declare global {
  namespace Express {
    interface User {
      teamId?: string;
    }
  }
}

export async function authenticateOAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const accessToken = authHeader.split(' ')[1];
    const accessTokenRecord = await oauthService.getAccessToken(accessToken);

    if (!accessTokenRecord) {
      return res.status(401).json({ message: 'Unauthorized: Invalid access token' });
    }

    if (accessTokenRecord.expiresAt < new Date()) {
      return res.status(401).json({ message: 'Unauthorized: Access token expired' });
    }

    // Attach user information to the request
    const user = await oauthService.getUserById(accessTokenRecord.userId);
    if (!user) {
      return res.status(401).json({ message: 'Unauthorized: User not found for token' });
    }

    req.user = {
      ...user,
      teamId: await getUserTeamId(user.id) ?? undefined,
    };

    next();
  } catch (error) {
    console.error('Error in authenticateOAuth middleware:', error);
    res.status(500).json({ message: 'Internal server error during authentication' });
  }
}
