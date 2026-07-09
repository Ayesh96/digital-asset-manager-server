import { Request, Response, NextFunction } from 'express';
import { oauthService } from './oauth.service';
import { db } from '../../core/db'; // Import db instance
import { eq } from 'drizzle-orm';
import { oauthClients } from '../../core/db/schema';

class OAuthController {
  async authorize(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        client_id,
        redirect_uri,
        response_type,
        scope,
        state
      } = req.query;

      if (!client_id || !redirect_uri || response_type !== 'code') {
        console.error('Invalid request parameters');
        return res.status(400).json({ error: 'Invalid request parameters' });
      }

      const client = await oauthService.getClient(client_id as string);

      if (!client) {
        console.error('Client not found:', client_id);
        return res.status(401).json({ error: 'Client not found' });
      }

      if (!(client.redirectUris as string[]).includes(redirect_uri as string)) {
        console.error('Invalid redirect URI:', redirect_uri, 'Expected:', client.redirectUris);
        return res.status(400).json({ error: 'Invalid redirect URI' });
      }

      if (!req.isAuthenticated() || !req.user) {
        const originalAuthRequestFullUrl = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
        const loginRedirect = `http://localhost:3002/auth?redirect=${encodeURIComponent(originalAuthRequestFullUrl)}`;
        return res.redirect(loginRedirect);
      }

      const userId = (req.user as any).id;

      const { nanoid } = await import('nanoid');
      const authCode = nanoid(32);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

      await oauthService.saveAuthorizationCode(
        authCode,
        client.clientId,
        redirect_uri as string,
        scope as string || null,
        userId,
        expiresAt
      );
      console.log('Generated Auth Code:', authCode);

      const redirectUrl = new URL(redirect_uri as string);
      redirectUrl.searchParams.append('code', authCode);
      if (state) {
        redirectUrl.searchParams.append('state', state as string);
      }
      console.log('Redirecting to:', redirectUrl.toString());
      res.redirect(redirectUrl.toString());

    } catch (error) {
      console.error('Error in authorize:', error);
      next(error);
    }
  }

  async token(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        grant_type,
        client_id,
        client_secret,
        code,
        redirect_uri,
        refresh_token,
      } = req.body;

      // Basic Client Authentication
      if (!client_id || !client_secret) {
        return res.status(400).json({ error: 'Client ID and Secret are required' });
      }

      const client = await oauthService.getClient(client_id as string);

      if (!client || client.clientSecret !== client_secret) {
        return res.status(401).json({ error: 'Invalid client credentials' });
      }

      if (!(client.grants as string[]).includes(grant_type as string)) {
        return res.status(400).json({ error: `Unsupported grant type: ${grant_type}` });
      }

      let accessToken, newRefreshToken, expiresIn, scope, userId;
      const { nanoid } = await import('nanoid');

      if (grant_type === 'authorization_code') {
        if (!code || !redirect_uri) {
          return res.status(400).json({ error: 'Authorization code and redirect URI are required' });
        }

        const authCodeRecord = await oauthService.getAuthorizationCode(code as string);

        if (!authCodeRecord || authCodeRecord.clientId !== client.clientId || authCodeRecord.redirectUri !== redirect_uri || authCodeRecord.expiresAt < new Date()) {
          // If code is invalid or expired, delete it to prevent reuse
          if (authCodeRecord) await oauthService.deleteAuthorizationCode(authCodeRecord.code);
          return res.status(400).json({ error: 'Invalid or expired authorization code' });
        }

        // Delete the authorization code after use
        await oauthService.deleteAuthorizationCode(code as string);

        userId = authCodeRecord.userId;
        scope = authCodeRecord.scope;
        
        accessToken = nanoid(64);
        newRefreshToken = nanoid(64);
        expiresIn = 3600; // 1 hour

        const accessTokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
        const refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

        await oauthService.saveAccessToken(accessToken, client.clientId, userId, accessTokenExpiresAt, scope);
        await oauthService.saveRefreshToken(newRefreshToken, client.clientId, userId, refreshTokenExpiresAt, scope);

      } else if (grant_type === 'refresh_token') {
        if (!refresh_token) {
          return res.status(400).json({ error: 'Refresh token is required' });
        }

        const refreshTokenRecord = await oauthService.getRefreshToken(refresh_token as string);

        if (!refreshTokenRecord || refreshTokenRecord.clientId !== client.clientId || refreshTokenRecord.expiresAt < new Date()) {
          // Invalidate the old refresh token
          if (refreshTokenRecord) await oauthService.deleteRefreshToken(refreshTokenRecord.refreshToken);
          return res.status(400).json({ error: 'Invalid or expired refresh token' });
        }

        // Invalidate the old refresh token (one-time use)
        await oauthService.deleteRefreshToken(refreshTokenRecord.refreshToken);

        userId = refreshTokenRecord.userId;
        scope = refreshTokenRecord.scope;

        accessToken = nanoid(64);
        newRefreshToken = nanoid(64);
        expiresIn = 3600; // 1 hour

        const accessTokenExpiresAt = new Date(Date.now() + expiresIn * 1000);
        const refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

        await oauthService.saveAccessToken(accessToken, client.clientId, userId, accessTokenExpiresAt, scope);
        await oauthService.saveRefreshToken(newRefreshToken, client.clientId, userId, refreshTokenExpiresAt, scope);
      } else {
        return res.status(400).json({ error: 'Unsupported grant type' });
      }

      res.json({
        access_token: accessToken,
        token_type: 'Bearer',
        expires_in: expiresIn,
        refresh_token: newRefreshToken,
        scope: scope,
      });

    } catch (error) {
      next(error);
    }
  }
}

export const oauthController = new OAuthController();
