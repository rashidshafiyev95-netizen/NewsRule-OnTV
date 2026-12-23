import type { User } from 'firebase/auth';
import type { SignInProviderId } from '../lib/firebase';
import type { SyncedUserPreferences } from './accountService';

const FAMILY_ENTRIES_KEY = 'newsrule_family_entries_v1';
const ACTIVE_LOCAL_PROFILE_KEY = 'newsrule_active_local_profile_v1';

export const FAMILY_ACCENT_SWATCHES = [
  '#F59E0B', // amber
  '#06B6D4', // cyan
  '#10B981', // emerald
  '#F43F5E', // rose
  '#6366F1', // indigo
  '#F97316', // orange
];

export interface SavedFamilyEntry {
  id: string;
  kind: 'cloud' | 'local';
  displayName: string;
  email?: string;
  photoURL?: string;
  providerId?: SignInProviderId;
  firebaseProviderId?: string;
  firebaseUid?: string;
  accentColor: string;
  lastUsedAt: string;
  prefsSnapshot?: Partial<SyncedUserPreferences>;
}

function mapFirebaseProviderToId(firebaseProviderId?: string): SignInProviderId {
  switch (firebaseProviderId) {
    case 'facebook.com':
      return 'facebook';
    case 'apple.com':
      return 'apple';
    case 'microsoft.com':
      return 'outlook';
    case 'yahoo.com':
      return 'yahoo';
    case 'oidc.samsung':
      return 'samsung';
    case 'oidc.yandex':
      return 'yandex';
    default:
      return 'google';
  }
}

function pickColorForKey(key: string): string {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return FAMILY_ACCENT_SWATCHES[hash % FAMILY_ACCENT_SWATCHES.length];
}

export function getFamilyEntries(): SavedFamilyEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FAMILY_ENTRIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Never load or retain any sensitive credential fields if ever present
    return parsed
      .filter(
        (item): item is SavedFamilyEntry =>
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          (item.kind === 'cloud' || item.kind === 'local') &&
          typeof item.displayName === 'string'
      )
      .slice(0, 12);
  } catch {
    return [];
  }
}

function saveFamilyEntries(entries: SavedFamilyEntry[]): SavedFamilyEntry[] {
  const capped = entries.slice(0, 12);
  try {
    localStorage.setItem(FAMILY_ENTRIES_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage quota errors
  }
  return capped;
}

export function getActiveLocalProfileId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(ACTIVE_LOCAL_PROFILE_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveLocalProfileId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_LOCAL_PROFILE_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_LOCAL_PROFILE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Records non-sensitive metadata for a signed-in Firebase account so family members
 * can see and switch back to their profile on this TV. Zero tokens or passwords stored.
 */
export function upsertCloudFamilyEntry(
  user: User,
  providerHint?: SignInProviderId | 'email',
  prefsSnapshot?: Partial<SyncedUserPreferences>
): SavedFamilyEntry[] {
  const entries = getFamilyEntries();
  const id = `cloud:${user.uid}`;
  const firebaseProviderId = user.providerData?.[0]?.providerId || 'google.com';
  const existing = entries.find((e) => e.id === id);

  const nextEntry: SavedFamilyEntry = {
    id,
    kind: 'cloud',
    displayName: (user.displayName || user.email?.split('@')[0] || 'Family Member')
      .trim()
      .slice(0, 60),
    email: user.email ? user.email.trim().slice(0, 200) : existing?.email,
    photoURL: user.photoURL ? user.photoURL.trim().slice(0, 500) : existing?.photoURL,
    firebaseProviderId,
    providerId:
      providerHint && providerHint !== 'email'
        ? providerHint
        : firebaseProviderId === 'password'
        ? undefined
        : mapFirebaseProviderToId(firebaseProviderId),
    firebaseUid: user.uid,
    accentColor: existing?.accentColor || pickColorForKey(user.uid),
    lastUsedAt: new Date().toISOString(),
    prefsSnapshot: prefsSnapshot ?? existing?.prefsSnapshot,
  };

  const merged = [nextEntry, ...entries.filter((e) => e.id !== id)];
  return saveFamilyEntries(merged);
}

export function createLocalFamilyProfile(
  displayName: string,
  accentColor: string,
  initialPrefs: Partial<SyncedUserPreferences>
): { entries: SavedFamilyEntry[]; created: SavedFamilyEntry } {
  const entries = getFamilyEntries();
  const safeName = displayName.trim().slice(0, 40) || 'Family Member';
  const id = `local:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const created: SavedFamilyEntry = {
    id,
    kind: 'local',
    displayName: safeName,
    accentColor: FAMILY_ACCENT_SWATCHES.includes(accentColor)
      ? accentColor
      : FAMILY_ACCENT_SWATCHES[0],
    lastUsedAt: new Date().toISOString(),
    prefsSnapshot: initialPrefs,
  };
  const updated = saveFamilyEntries([created, ...entries]);
  return { entries: updated, created };
}

export function savePrefsSnapshotForEntry(
  entryId: string,
  prefsSnapshot: Partial<SyncedUserPreferences>
): SavedFamilyEntry[] {
  const entries = getFamilyEntries();
  const updated = entries.map((e) =>
    e.id === entryId
      ? { ...e, prefsSnapshot, lastUsedAt: new Date().toISOString() }
      : e
  );
  return saveFamilyEntries(updated);
}

export function removeFamilyEntry(entryId: string): SavedFamilyEntry[] {
  const entries = getFamilyEntries();
  const updated = entries.filter((e) => e.id !== entryId);
  if (getActiveLocalProfileId() === entryId) {
    setActiveLocalProfileId(null);
  }
  return saveFamilyEntries(updated);
}

export function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
