import { describe, expect, it } from 'vitest';
import { InMemorySessionStore } from '../src/auth/adapters/memory/session-store';
import { InMemoryUserStore } from '../src/auth/adapters/memory/user-store';
import { AuthError } from '../src/auth/core/errors';
import { AuthService } from '../src/auth/core/service';
import { buildTestConfig } from './helpers';

describe('AuthService', () => {
  it('creates a user and a session from a normalized Google profile', async () => {
    const service = new AuthService(new InMemoryUserStore(), new InMemorySessionStore(), buildTestConfig());

    const result = await service.completeGoogleAuth({
      provider: 'google',
      providerUserId: 'google-user-123',
      email: 'user@example.com',
      emailVerified: true,
      displayName: 'Ada Lovelace',
      firstName: 'Ada',
      lastName: 'Lovelace',
      pictureUrl: 'https://example.com/avatar.png',
      locale: 'en'
    });

    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(result.user.providerUserId).toBe('google-user-123');
    expect(result.user.email).toBe('user@example.com');
  });

  it('rotates refresh tokens and detects reuse', async () => {
    const service = new AuthService(new InMemoryUserStore(), new InMemorySessionStore(), buildTestConfig());

    const initial = await service.completeGoogleAuth({
      provider: 'google',
      providerUserId: 'google-user-456',
      email: 'reuse@example.com',
      emailVerified: true,
      displayName: 'Grace Hopper'
    });

    const rotated = await service.refreshSession(initial.refreshToken);
    expect(rotated.refreshToken).not.toBe(initial.refreshToken);

    await expect(service.refreshSession(initial.refreshToken)).rejects.toMatchObject({
      code: 'refresh_token_reuse_detected',
      statusCode: 401
    } satisfies Partial<AuthError>);
  });
});
