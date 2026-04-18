import { Request, Router } from 'express';
import { PassportStatic } from 'passport';
import { AuthError } from '../core/errors';
import { AuthService } from '../core/service';
import { AppConfig, NormalizedGoogleProfile } from '../core/types';
import {
  clearOAuthFlowCookie,
  clearRefreshCookie,
  generateOAuthState,
  readOAuthFlowCookie,
  setOAuthFlowCookie,
  setRefreshCookie
} from './cookies';
import { createRequireAuth } from './middleware';

function getRequestContext(request: Request) {
  return {
    ipAddress: request.ip,
    userAgent: request.get('user-agent') ?? undefined
  };
}

function buildRedirectUrl(baseUrl: string, params: Record<string, string>): string {
  const url = new URL(baseUrl);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  return url.toString();
}

function resolveRedirectUrl(request: Request, config: AppConfig): string | undefined {
  const redirectTo = typeof request.query.redirectTo === 'string' ? request.query.redirectTo : undefined;
  const finalRedirect = redirectTo ?? config.auth.defaultRedirectUrl;

  if (!finalRedirect) {
    return undefined;
  }

  if (!config.auth.allowedRedirectUrls.includes(finalRedirect)) {
    throw new AuthError('invalid_redirect_url', 400, 'redirectTo is not allow-listed');
  }

  return finalRedirect;
}

export function createAuthRouter(
  config: AppConfig,
  authService: AuthService,
  passport: PassportStatic
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(config);

  router.get('/google', (request, response, next) => {
    try {
      const state = generateOAuthState();
      const redirectTo = resolveRedirectUrl(request, config);
      setOAuthFlowCookie(response, config, { state, redirectTo });

      passport.authenticate('google', {
        session: false,
        scope: ['profile', 'email'],
        state
      })(request, response, next);
    } catch (error) {
      next(error);
    }
  });

  router.get('/google/callback', (request, response, next) => {
    const fail = (errorCode: string, message: string) => {
      clearRefreshCookie(response, config);

      let redirectTo: string | undefined;
      try {
        redirectTo = readOAuthFlowCookie(request, config).redirectTo ?? config.auth.defaultRedirectUrl;
      } catch {
        redirectTo = config.auth.defaultRedirectUrl;
      }

      clearOAuthFlowCookie(response, config);

      if (redirectTo) {
        return response.redirect(buildRedirectUrl(redirectTo, { status: 'error', error: errorCode }));
      }

      return response.status(401).json({ error: errorCode, message });
    };

    let flow: { state: string; redirectTo?: string };
    try {
      flow = readOAuthFlowCookie(request, config);
      const returnedState = typeof request.query.state === 'string' ? request.query.state : '';
      if (!returnedState || returnedState !== flow.state) {
        return fail('invalid_oauth_state', 'OAuth state validation failed');
      }
    } catch (error) {
      return next(error);
    }

    passport.authenticate(
      'google',
      {
        session: false
      },
      async (error: unknown, user?: unknown | false) => {
        if (error || !user) {
          return fail('google_auth_failed', 'Google authentication failed');
        }

        try {
          const result = await authService.completeGoogleAuth(
            user as NormalizedGoogleProfile,
            getRequestContext(request)
          );
          setRefreshCookie(response, config, result.refreshToken);
          clearOAuthFlowCookie(response, config);

          if (flow.redirectTo) {
            return response.redirect(buildRedirectUrl(flow.redirectTo, { status: 'success' }));
          }

          return response.status(200).json({
            accessToken: result.accessToken,
            expiresIn: result.accessTokenExpiresInSeconds,
            user: authService.toPublicUser(result.user)
          });
        } catch (authError) {
          return next(authError);
        }
      }
    )(request, response, next);
  });

  router.post('/refresh', async (request, response, next) => {
    try {
      const refreshToken = request.cookies?.[config.auth.cookie.name];
      if (!refreshToken || typeof refreshToken !== 'string') {
        throw new AuthError('missing_refresh_token', 401, 'Refresh token cookie is required');
      }

      const result = await authService.refreshSession(refreshToken, getRequestContext(request));
      setRefreshCookie(response, config, result.refreshToken);

      response.status(200).json({
        accessToken: result.accessToken,
        expiresIn: result.accessTokenExpiresInSeconds,
        user: authService.toPublicUser(result.user)
      });
    } catch (error) {
      clearRefreshCookie(response, config);
      next(error);
    }
  });

  router.post('/logout', async (request, response, next) => {
    try {
      const refreshToken = request.cookies?.[config.auth.cookie.name];
      await authService.logout(typeof refreshToken === 'string' ? refreshToken : undefined);
      clearRefreshCookie(response, config);
      response.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', requireAuth, async (request, response, next) => {
    try {
      if (!request.auth) {
        throw new AuthError('unauthenticated', 401, 'Authentication required');
      }

      const user = await authService.getUserById(request.auth.sub);
      if (!user) {
        throw new AuthError('user_not_found', 404, 'Authenticated user was not found');
      }

      response.status(200).json({
        user: authService.toPublicUser(user)
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
