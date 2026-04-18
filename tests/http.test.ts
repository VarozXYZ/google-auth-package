import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { buildTestConfig } from './helpers';

describe('HTTP auth starter', () => {
  it('starts the Google flow and stores the oauth state cookie', async () => {
    const { app } = createApp({ config: buildTestConfig() });

    const response = await request(app)
      .get('/auth/google')
      .query({ redirectTo: 'http://localhost:5173/auth/callback' });

    expect(response.status).toBe(302);
    expect(response.headers.location).toContain('accounts.google.com');
    expect(response.headers['set-cookie'][0]).toContain('oauth_flow=');
  });

  it('serves the login test page', async () => {
    const { app } = createApp({ config: buildTestConfig() });

    const response = await request(app).get('/login-test.html');

    expect(response.status).toBe(200);
    expect(response.text).toContain('Google Auth Starter Test Page');
    expect(response.text).toContain('/login-test.js');
  });

  it('serves the login test script', async () => {
    const { app } = createApp({ config: buildTestConfig() });

    const response = await request(app).get('/login-test.js');

    expect(response.status).toBe(200);
    expect(response.text).toContain("setStatus('Ready')");
    expect(response.text).toContain('/auth/refresh');
  });

  it('rejects /auth/me when no bearer token is present', async () => {
    const { app } = createApp({ config: buildTestConfig() });

    const response = await request(app).get('/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error).toBe('missing_authorization_header');
  });

  it('refreshes and logs out using the refresh cookie', async () => {
    const { app, authService, config } = createApp({ config: buildTestConfig() });

    const login = await authService.completeGoogleAuth({
      provider: 'google',
      providerUserId: 'google-user-789',
      email: 'cookie@example.com',
      emailVerified: true,
      displayName: 'Katherine Johnson'
    });

    const refreshResponse = await request(app)
      .post('/auth/refresh')
      .set('Cookie', `${config.auth.cookie.name}=${login.refreshToken}`);

    expect(refreshResponse.status).toBe(200);
    expect(refreshResponse.body.accessToken).toBeTruthy();
    expect(refreshResponse.headers['set-cookie'][0]).toContain(`${config.auth.cookie.name}=`);

    const accessToken = refreshResponse.body.accessToken as string;
    const meResponse = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(meResponse.status).toBe(200);
    expect(meResponse.body.user.email).toBe('cookie@example.com');

    const logoutResponse = await request(app)
      .post('/auth/logout')
      .set('Cookie', `${config.auth.cookie.name}=${login.refreshToken}`);

    expect(logoutResponse.status).toBe(204);
    expect(logoutResponse.headers['set-cookie'][0]).toContain(`${config.auth.cookie.name}=;`);
  });
});
