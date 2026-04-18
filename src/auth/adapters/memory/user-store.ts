import crypto from 'node:crypto';
import { AuthUser, AuthProvider, NormalizedGoogleProfile, UserStore } from '../../core/types';

export class InMemoryUserStore implements UserStore {
  private readonly usersById = new Map<string, AuthUser>();
  private readonly userIdsByProviderAccount = new Map<string, string>();

  async findByProviderAccount(provider: AuthProvider, providerUserId: string): Promise<AuthUser | null> {
    const id = this.userIdsByProviderAccount.get(this.providerKey(provider, providerUserId));
    if (!id) {
      return null;
    }

    return this.usersById.get(id) ?? null;
  }

  async findById(id: string): Promise<AuthUser | null> {
    return this.usersById.get(id) ?? null;
  }

  async upsertFromGoogleProfile(profile: NormalizedGoogleProfile): Promise<AuthUser> {
    const existing = await this.findByProviderAccount(profile.provider, profile.providerUserId);
    const now = new Date();

    if (existing) {
      const updated: AuthUser = {
        ...existing,
        email: profile.email,
        emailVerified: profile.emailVerified,
        displayName: profile.displayName,
        firstName: profile.firstName,
        lastName: profile.lastName,
        pictureUrl: profile.pictureUrl,
        locale: profile.locale,
        updatedAt: now,
        lastLoginAt: now
      };
      this.usersById.set(updated.id, updated);
      return updated;
    }

    const created: AuthUser = {
      id: crypto.randomUUID(),
      provider: 'google',
      providerUserId: profile.providerUserId,
      email: profile.email,
      emailVerified: profile.emailVerified,
      displayName: profile.displayName,
      firstName: profile.firstName,
      lastName: profile.lastName,
      pictureUrl: profile.pictureUrl,
      locale: profile.locale,
      roles: [],
      status: 'active',
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now
    };

    this.usersById.set(created.id, created);
    this.userIdsByProviderAccount.set(this.providerKey('google', profile.providerUserId), created.id);

    return created;
  }

  private providerKey(provider: AuthProvider, providerUserId: string): string {
    return `${provider}:${providerUserId}`;
  }
}
