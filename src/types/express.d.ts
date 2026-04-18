import type { AuthenticatedPrincipal } from '../auth/core/types';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedPrincipal;
    }
  }
}

export {};
