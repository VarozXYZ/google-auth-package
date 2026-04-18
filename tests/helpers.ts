import { AppConfig } from '../src/auth/core/types';

export function buildTestConfig(): AppConfig {
  return {
    nodeEnv: 'test',
    port: 3000,
    trustProxy: false,
    corsAllowedOrigins: ['http://localhost:5173'],
    auth: {
      googleClientId: 'test-google-client-id',
      googleClientSecret: 'test-google-client-secret',
      googleCallbackUrl: 'http://localhost:3000/auth/google/callback',
      jwtAccessSecret: 'access-secret-access-secret-access-secret!',
      jwtRefreshSecret: 'refresh-secret-refresh-secret-refresh!',
      jwtIssuer: 'google-auth-starter-tests',
      jwtAudience: 'web-tests',
      accessTokenTtlSeconds: 900,
      refreshTokenTtlSeconds: 3600,
      cookie: {
        name: 'refresh_token',
        secure: false,
        sameSite: 'lax'
      },
      cookieSecret: 'cookie-secret-cookie-secret-cookie-secret!',
      allowedRedirectUrls: ['http://localhost:5173/auth/callback'],
      defaultRedirectUrl: 'http://localhost:5173/auth/callback'
    }
  };
}
