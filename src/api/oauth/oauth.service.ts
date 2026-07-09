import { db } from '../../core/db';
import {
  oauthClients,
  oauthAuthorizationCodes,
  oauthAccessTokens,
  oauthRefreshTokens,
  users,
} from '../../core/db/schema';
import { eq } from 'drizzle-orm';

class OAuthService {
  async getClient(clientId: string) {
    return db.query.oauthClients.findFirst({
      where: eq(oauthClients.clientId, clientId),
    });
  }

  async saveAuthorizationCode(
    code: string,
    clientId: string,
    redirectUri: string,
    scope: string | null,
    userId: string,
    expiresAt: Date
  ) {
    await db.insert(oauthAuthorizationCodes).values({
      code,
      clientId,
      redirectUri,
      scope,
      userId,
      expiresAt,
    });
  }

  async getAuthorizationCode(code: string) {
    return db.query.oauthAuthorizationCodes.findFirst({
      where: eq(oauthAuthorizationCodes.code, code),
    });
  }

  async deleteAuthorizationCode(code: string) {
    await db.delete(oauthAuthorizationCodes).where(eq(oauthAuthorizationCodes.code, code));
  }

  async saveAccessToken(
    accessToken: string,
    clientId: string,
    userId: string,
    expiresAt: Date,
    scope: string | null
  ) {
    await db.insert(oauthAccessTokens).values({
      accessToken,
      clientId,
      userId,
      expiresAt,
      scope,
    });
  }

  async getAccessToken(accessToken: string) {
    return db.query.oauthAccessTokens.findFirst({
      where: eq(oauthAccessTokens.accessToken, accessToken),
    });
  }

  async saveRefreshToken(
    refreshToken: string,
    clientId: string,
    userId: string,
    expiresAt: Date,
    scope: string | null
  ) {
    await db.insert(oauthRefreshTokens).values({
      refreshToken,
      clientId,
      userId,
      expiresAt,
      scope,
    });
  }

  async getRefreshToken(refreshToken: string) {
    return db.query.oauthRefreshTokens.findFirst({
      where: eq(oauthRefreshTokens.refreshToken, refreshToken),
    });
  }

  async deleteRefreshToken(refreshToken: string) {
    await db.delete(oauthRefreshTokens).where(eq(oauthRefreshTokens.refreshToken, refreshToken));
  }

  async getUserById(userId: string) {
    return db.query.users.findFirst({
      where: eq(users.id, userId),
    });
  }
}

export const oauthService = new OAuthService();