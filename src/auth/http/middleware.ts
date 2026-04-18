import { NextFunction, Request, Response } from 'express';
import { AuthError, isAuthError } from '../core/errors';
import { verifyAccessToken } from '../core/tokens';
import { AppConfig } from '../core/types';

export function createRequireAuth(config: AppConfig) {
  return (request: Request, _response: Response, next: NextFunction) => {
    try {
      const header = request.headers.authorization;
      if (!header) {
        throw new AuthError('missing_authorization_header', 401, 'Authorization header is required');
      }

      const [scheme, token] = header.split(' ');
      if (scheme !== 'Bearer' || !token) {
        throw new AuthError('invalid_authorization_header', 401, 'Authorization header must use Bearer token');
      }

      request.auth = verifyAccessToken(token, config.auth);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function notFoundHandler(_request: Request, response: Response): void {
  response.status(404).json({
    error: 'not_found',
    message: 'Resource not found'
  });
}

export function errorHandler(error: unknown, _request: Request, response: Response, _next: NextFunction): void {
  if (isAuthError(error)) {
    response.status(error.statusCode).json({
      error: error.code,
      message: error.message
    });
    return;
  }

  response.status(500).json({
    error: 'internal_server_error',
    message: error instanceof Error ? error.message : 'Unexpected error'
  });
}
