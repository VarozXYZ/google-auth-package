import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { AuthError } from '../core/errors';
import { AppConfig } from '../core/types';
import { signFlowToken, verifyFlowToken } from '../core/tokens';

const OAUTH_FLOW_COOKIE_NAME = 'oauth_flow';

function baseCookieOptions(config: AppConfig) {
  return {
    httpOnly: true,
    secure: config.auth.cookie.secure,
    sameSite: config.auth.cookie.sameSite,
    domain: config.auth.cookie.domain,
    path: '/'
  } as const;
}

export function generateOAuthState(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function setRefreshCookie(response: Response, config: AppConfig, refreshToken: string): void {
  response.cookie(config.auth.cookie.name, refreshToken, {
    ...baseCookieOptions(config),
    maxAge: config.auth.refreshTokenTtlSeconds * 1000
  });
}

export function clearRefreshCookie(response: Response, config: AppConfig): void {
  response.clearCookie(config.auth.cookie.name, baseCookieOptions(config));
}

export function setOAuthFlowCookie(
  response: Response,
  config: AppConfig,
  flow: { state: string; redirectTo?: string }
): void {
  response.cookie(OAUTH_FLOW_COOKIE_NAME, signFlowToken(flow, config.auth), {
    ...baseCookieOptions(config),
    maxAge: 10 * 60 * 1000
  });
}

export function clearOAuthFlowCookie(response: Response, config: AppConfig): void {
  response.clearCookie(OAUTH_FLOW_COOKIE_NAME, baseCookieOptions(config));
}

export function readOAuthFlowCookie(request: Request, config: AppConfig): { state: string; redirectTo?: string } {
  const value = request.cookies?.[OAUTH_FLOW_COOKIE_NAME];
  if (!value || typeof value !== 'string') {
    throw new AuthError('missing_oauth_flow', 401, 'OAuth flow cookie is missing');
  }

  return verifyFlowToken(value, config.auth);
}
