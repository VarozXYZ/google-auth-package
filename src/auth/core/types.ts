export type AuthProvider = 'google';

export type AuthUserStatus = 'active' | 'disabled';

export interface AuthUser {
  id: string;
  provider: AuthProvider;
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string;
  firstName?: string;
  lastName?: string;
  pictureUrl?: string;
  locale?: string;
  roles: string[];
  status: AuthUserStatus;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date;
}

export interface NormalizedGoogleProfile {
  provider: 'google';
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string;
  firstName?: string;
  lastName?: string;
  pictureUrl?: string;
  locale?: string;
}

export interface AuthenticatedPrincipal {
  sub: string;
  sid: string;
  provider: AuthProvider;
  email: string | null;
  roles: string[];
}

export interface SessionRecord {
  id: string;
  userId: string;
  refreshTokenHash: string;
  previousRefreshTokenHashes: string[];
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
  revokedAt?: Date;
  ipAddress?: string;
  userAgent?: string;
}

export interface SessionContext {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresInSeconds: number;
  refreshTokenExpiresInSeconds: number;
}

export interface CompleteGoogleAuthResult extends AuthTokens {
  user: AuthUser;
  principal: AuthenticatedPrincipal;
}

export interface RefreshSessionResult extends AuthTokens {
  user: AuthUser;
  principal: AuthenticatedPrincipal;
  reuseDetected: boolean;
}

export interface UserStore {
  findByProviderAccount(provider: AuthProvider, providerUserId: string): Promise<AuthUser | null>;
  findById(id: string): Promise<AuthUser | null>;
  upsertFromGoogleProfile(profile: NormalizedGoogleProfile): Promise<AuthUser>;
}

export interface SessionStore {
  createSession(input: {
    id: string;
    userId: string;
    refreshTokenHash: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<SessionRecord>;
  findByRefreshTokenHash(refreshTokenHash: string): Promise<SessionRecord | null>;
  rotateSession(sessionId: string, nextRefreshTokenHash: string, nextExpiresAt: Date): Promise<SessionRecord | null>;
  revokeSession(sessionId: string): Promise<void>;
  revokeAllForUser(userId: string): Promise<void>;
}

export interface AuthCookieConfig {
  name: string;
  secure: boolean;
  sameSite: 'lax' | 'strict' | 'none';
  domain?: string;
}

export interface AuthConfig {
  googleClientId: string;
  googleClientSecret: string;
  googleCallbackUrl: string;
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtIssuer: string;
  jwtAudience: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlSeconds: number;
  cookie: AuthCookieConfig;
  cookieSecret: string;
  allowedRedirectUrls: string[];
  defaultRedirectUrl?: string;
}

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  trustProxy: boolean;
  corsAllowedOrigins: string[];
  auth: AuthConfig;
}

export interface PublicAuthUser {
  id: string;
  provider: AuthProvider;
  email: string | null;
  emailVerified: boolean;
  displayName: string;
  firstName?: string;
  lastName?: string;
  pictureUrl?: string;
  locale?: string;
  roles: string[];
  status: AuthUserStatus;
  lastLoginAt?: string;
}
