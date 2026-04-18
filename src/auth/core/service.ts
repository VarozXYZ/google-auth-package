import crypto from 'node:crypto';
import { AuthError } from './errors';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from './tokens';
import {
  AppConfig,
  AuthenticatedPrincipal,
  CompleteGoogleAuthResult,
  NormalizedGoogleProfile,
  PublicAuthUser,
  RefreshSessionResult,
  SessionContext,
  SessionStore,
  UserStore
} from './types';

export class AuthService {
  constructor(
    private readonly userStore: UserStore,
    private readonly sessionStore: SessionStore,
    private readonly config: AppConfig
  ) {}

  async completeGoogleAuth(
    profile: NormalizedGoogleProfile,
    context: SessionContext = {}
  ): Promise<CompleteGoogleAuthResult> {
    if (!profile.providerUserId) {
      throw new AuthError('invalid_google_profile', 401, 'Google profile does not include a stable account id');
    }

    const user = await this.userStore.upsertFromGoogleProfile(profile);
    if (user.status !== 'active') {
      throw new AuthError('user_disabled', 403, 'User is disabled');
    }

    const sessionId = crypto.randomUUID();
    const refreshToken = signRefreshToken(user.id, sessionId, this.config.auth);
    const refreshTokenHash = hashToken(refreshToken);
    const expiresAt = new Date(Date.now() + this.config.auth.refreshTokenTtlSeconds * 1000);

    await this.sessionStore.createSession({
      id: sessionId,
      userId: user.id,
      refreshTokenHash,
      expiresAt,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent
    });

    const principal = this.buildPrincipal(user.id, sessionId, user.email, user.roles);

    return {
      accessToken: signAccessToken(principal, this.config.auth),
      refreshToken,
      accessTokenExpiresInSeconds: this.config.auth.accessTokenTtlSeconds,
      refreshTokenExpiresInSeconds: this.config.auth.refreshTokenTtlSeconds,
      user,
      principal
    };
  }

  async refreshSession(refreshToken: string, context: SessionContext = {}): Promise<RefreshSessionResult> {
    const decoded = verifyRefreshToken(refreshToken, this.config.auth);
    const refreshTokenHash = hashToken(refreshToken);
    const session = await this.sessionStore.findByRefreshTokenHash(refreshTokenHash);

    if (!session) {
      throw new AuthError('invalid_refresh_token', 401, 'Refresh token is unknown');
    }

    if (session.userId !== decoded.sub || session.id !== decoded.sid) {
      await this.sessionStore.revokeSession(session.id);
      throw new AuthError('session_mismatch', 401, 'Refresh token does not match the stored session');
    }

    if (session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
      await this.sessionStore.revokeSession(session.id);
      throw new AuthError('session_expired', 401, 'Session is expired or revoked');
    }

    const reuseDetected = session.refreshTokenHash !== refreshTokenHash;
    if (reuseDetected) {
      await this.sessionStore.revokeAllForUser(session.userId);
      throw new AuthError('refresh_token_reuse_detected', 401, 'Refresh token reuse detected');
    }

    const user = await this.userStore.findById(session.userId);
    if (!user || user.status !== 'active') {
      await this.sessionStore.revokeAllForUser(session.userId);
      throw new AuthError('user_unavailable', 401, 'User is no longer available');
    }

    const nextRefreshToken = signRefreshToken(user.id, session.id, this.config.auth);
    const nextRefreshTokenHash = hashToken(nextRefreshToken);
    const nextExpiresAt = new Date(Date.now() + this.config.auth.refreshTokenTtlSeconds * 1000);

    const rotatedSession = await this.sessionStore.rotateSession(session.id, nextRefreshTokenHash, nextExpiresAt);
    if (!rotatedSession) {
      throw new AuthError('session_rotation_failed', 401, 'Could not rotate session');
    }

    const principal = this.buildPrincipal(user.id, rotatedSession.id, user.email, user.roles);

    if (context.ipAddress || context.userAgent) {
      rotatedSession.ipAddress = context.ipAddress ?? rotatedSession.ipAddress;
      rotatedSession.userAgent = context.userAgent ?? rotatedSession.userAgent;
    }

    return {
      accessToken: signAccessToken(principal, this.config.auth),
      refreshToken: nextRefreshToken,
      accessTokenExpiresInSeconds: this.config.auth.accessTokenTtlSeconds,
      refreshTokenExpiresInSeconds: this.config.auth.refreshTokenTtlSeconds,
      user,
      principal,
      reuseDetected: false
    };
  }

  async logout(refreshToken: string | null | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const refreshTokenHash = hashToken(refreshToken);
    const session = await this.sessionStore.findByRefreshTokenHash(refreshTokenHash);
    if (!session) {
      return;
    }

    await this.sessionStore.revokeSession(session.id);
  }

  async getUserById(id: string) {
    return this.userStore.findById(id);
  }

  toPublicUser(user: {
    id: string;
    provider: 'google';
    email: string | null;
    emailVerified: boolean;
    displayName: string;
    firstName?: string;
    lastName?: string;
    pictureUrl?: string;
    locale?: string;
    roles: string[];
    status: 'active' | 'disabled';
    lastLoginAt?: Date;
  }): PublicAuthUser {
    return {
      id: user.id,
      provider: user.provider,
      email: user.email,
      emailVerified: user.emailVerified,
      displayName: user.displayName,
      firstName: user.firstName,
      lastName: user.lastName,
      pictureUrl: user.pictureUrl,
      locale: user.locale,
      roles: user.roles,
      status: user.status,
      lastLoginAt: user.lastLoginAt?.toISOString()
    };
  }

  private buildPrincipal(
    userId: string,
    sessionId: string,
    email: string | null,
    roles: string[]
  ): AuthenticatedPrincipal {
    return {
      sub: userId,
      sid: sessionId,
      provider: 'google',
      email,
      roles
    };
  }
}
