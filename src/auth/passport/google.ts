import passport from 'passport';
import { Profile, Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { NormalizedGoogleProfile } from '../core/types';
import { AppConfig } from '../core/types';
import { AuthError } from '../core/errors';

function takeString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function normalizeGoogleProfile(profile: Profile): NormalizedGoogleProfile {
  const raw = (profile._json ?? {}) as Record<string, unknown>;
  const providerUserId = takeString(profile.id);

  if (!providerUserId) {
    throw new AuthError('invalid_google_profile', 401, 'Google profile did not include a stable id');
  }

  const firstName = takeString(profile.name?.givenName);
  const lastName = takeString(profile.name?.familyName);
  const displayName =
    takeString(profile.displayName) ??
    ([firstName, lastName].filter(Boolean).join(' ') || 'Google user');

  return {
    provider: 'google',
    providerUserId,
    email: takeString(profile.emails?.[0]?.value) ?? takeString(raw.email) ?? null,
    emailVerified: raw.email_verified === true,
    displayName,
    firstName,
    lastName,
    pictureUrl: takeString(profile.photos?.[0]?.value),
    locale: takeString(raw.locale)
  };
}

export function configureGooglePassport(config: AppConfig) {
  passport.use(
    'google',
    new GoogleStrategy(
      {
        clientID: config.auth.googleClientId,
        clientSecret: config.auth.googleClientSecret,
        callbackURL: config.auth.googleCallbackUrl
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const normalized = normalizeGoogleProfile(profile);
          return done(null, normalized);
        } catch (error) {
          return done(error as Error);
        }
      }
    )
  );

  return passport;
}
