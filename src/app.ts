import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { resolve } from 'node:path';
import passport from 'passport';
import { InMemorySessionStore } from './auth/adapters/memory/session-store';
import { InMemoryUserStore } from './auth/adapters/memory/user-store';
import { loadConfigFromEnv } from './auth/core/config';
import { AuthService } from './auth/core/service';
import { AppConfig, SessionStore, UserStore } from './auth/core/types';
import { createAuthRouter } from './auth/http/routes';
import { errorHandler, notFoundHandler } from './auth/http/middleware';
import { configureGooglePassport } from './auth/passport/google';

export interface CreateAppOptions {
  config?: AppConfig;
  userStore?: UserStore;
  sessionStore?: SessionStore;
}

export interface CreatedApp {
  app: Express;
  authService: AuthService;
  config: AppConfig;
  userStore: UserStore;
  sessionStore: SessionStore;
}

export function createApp(options: CreateAppOptions = {}): CreatedApp {
  const config = options.config ?? loadConfigFromEnv();
  const userStore = options.userStore ?? new InMemoryUserStore();
  const sessionStore = options.sessionStore ?? new InMemorySessionStore();
  const authService = new AuthService(userStore, sessionStore, config);

  configureGooglePassport(config);

  const app = express();
  const publicDir = resolve(process.cwd(), 'public');
  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.corsAllowedOrigins.length === 0 || config.corsAllowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }

        callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true
    })
  );
  app.use(helmet());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(passport.initialize());
  app.use(express.static(publicDir));

  app.get('/health', (_request, response) => {
    response.status(200).json({ status: 'ok' });
  });

  app.use('/auth', createAuthRouter(config, authService, passport));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return {
    app,
    authService,
    config,
    userStore,
    sessionStore
  };
}
