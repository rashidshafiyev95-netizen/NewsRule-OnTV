import {
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  Timestamp,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  SignInProviderId,
  auth,
  createAuthProvider,
  db,
  handleFirestoreError,
} from '../lib/firebase';
import {
  CursorSettings,
  ProfileOverride,
  RegionEdition,
  TemperatureUnit,
  TextScale,
  TimeFormat,
  TimeZoneSetting,
  WeatherLocation,
} from '../types/news';
import { AppLanguage } from './i18n';

export interface SyncedUserPreferences {
  language: AppLanguage;
  theme: 'dark' | 'white-contrast';
  profileMode: ProfileOverride;
  regionEdition: RegionEdition;
  timeFormat: TimeFormat;
  timeZone: TimeZoneSetting;
  tempUnit: TemperatureUnit;
  weatherLocation: WeatherLocation;
  cursorSettings: CursorSettings;
  textScale: TextScale;
  reduceMotion: boolean;
  showTicker: boolean;
  startupEnabled: boolean;
  startupCalmNoise: boolean;
  soundFxEnabled: boolean;
  voiceRate: number;
  screensaverTimeoutSec: number;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

function clamp(val: number, min: number, max: number, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.min(Math.max(val, min), max)
    : fallback;
}

function sanitizeString(val: string | undefined | null, maxLen: number, fallback: string): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export interface SignInProviderMeta {
  id: SignInProviderId;
  label: string;
  subtitle: string;
  firebaseProviderId: string;
  consoleNote: string;
}

export const SIGN_IN_PROVIDERS: SignInProviderMeta[] = [
  {
    id: 'google',
    label: 'Google',
    subtitle: 'Ready to use',
    firebaseProviderId: 'google.com',
    consoleNote: 'Already enabled automatically for this project.',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    subtitle: 'Facebook Login',
    firebaseProviderId: 'facebook.com',
    consoleNote: 'Enable Facebook under Authentication → Sign-in method with your Meta App ID & Secret.',
  },
  {
    id: 'meta',
    label: 'Meta',
    subtitle: 'Meta Account (via Facebook Login)',
    firebaseProviderId: 'facebook.com',
    consoleNote: 'Uses the same Meta / Facebook Login provider enabled under Authentication → Sign-in method.',
  },
  {
    id: 'apple',
    label: 'Apple',
    subtitle: 'Sign in with Apple',
    firebaseProviderId: 'apple.com',
    consoleNote: 'Enable Apple under Authentication → Sign-in method with your Apple Services ID, Team ID, Key ID & private key.',
  },
  {
    id: 'outlook',
    label: 'Outlook',
    subtitle: 'Microsoft / Hotmail / Live',
    firebaseProviderId: 'microsoft.com',
    consoleNote: 'Enable Microsoft under Authentication → Sign-in method using your Microsoft Entra / Azure App ID & Secret.',
  },
  {
    id: 'yahoo',
    label: 'Yahoo',
    subtitle: 'Yahoo Mail / Yahoo ID',
    firebaseProviderId: 'yahoo.com',
    consoleNote: 'Enable Yahoo under Authentication → Sign-in method using your Yahoo Developer Client ID & Client Secret.',
  },
  {
    id: 'samsung',
    label: 'Samsung',
    subtitle: 'Samsung Account (OIDC)',
    firebaseProviderId: 'oidc.samsung',
    consoleNote: 'Add a custom OpenID Connect provider with Provider ID "oidc.samsung" using your Samsung Account Developer credentials.',
  },
  {
    id: 'yandex',
    label: 'Yandex',
    subtitle: 'Yandex ID (OIDC)',
    firebaseProviderId: 'oidc.yandex',
    consoleNote: 'Add a custom OpenID Connect provider with Provider ID "oidc.yandex" using your Yandex OAuth / ID credentials.',
  },
];

export function getProviderDisplayLabel(providerId?: string | null): string {
  switch (providerId) {
    case 'facebook.com':
      return 'Facebook / Meta';
    case 'apple.com':
      return 'Apple';
    case 'microsoft.com':
      return 'Outlook (Microsoft)';
    case 'yahoo.com':
      return 'Yahoo';
    case 'oidc.samsung':
      return 'Samsung';
    case 'oidc.yandex':
      return 'Yandex';
    case 'password':
      return 'Email & Password';
    case 'google.com':
    default:
      return 'Google';
  }
}

export function formatAuthErrorMessage(err: unknown, providerId: SignInProviderId | 'email'): string | null {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const label =
    providerId === 'email'
      ? 'Email'
      : SIGN_IN_PROVIDERS.find((p) => p.id === providerId)?.label || 'This provider';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return null;
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups and try again.';
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
    return `${label} sign-in is not enabled yet in Firebase Console. Open the "Provider Setup Guide" below for the exact steps.`;
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account with that email already exists using a different sign-in provider. Sign in with the original provider first.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This preview domain is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Please check your details and try again.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Choose a stronger password (at least 6 characters).';
  }
  if (code === 'auth/user-disabled') {
    return 'This account has been disabled.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting the sign-in service. Check your connection and try again.';
  }
  return `Could not complete ${label} sign-in. Please verify the provider is enabled and try again.`;
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithProvider(
  providerId: SignInProviderId,
  loginHint?: string
): Promise<User> {
  const provider = createAuthProvider(providerId, loginHint);
  const credential = await signInWithPopup(auth, provider);
  const user = credential.user;
  await ensureUserProfile(user);
  return user;
}

export async function signInWithEmailAccount(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const user = credential.user;
  await ensureUserProfile(user);
  return user;
}

export async function signUpWithEmailAccount(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const user = credential.user;
  const safeName = sanitizeString(displayName, 120, '');
  if (safeName) {
    try {
      await updateProfile(user, { displayName: safeName });
    } catch {
      // Non-fatal profile name update error
    }
  }
  try {
    await sendEmailVerification(user);
  } catch {
    // Non-fatal verification email send error
  }
  await ensureUserProfile(user);
  return user;
}

export async function sendPasswordResetForEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function signInWithGoogleAccount(): Promise<User> {
  return signInWithProvider('google');
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const safeDisplayName = sanitizeString(
    user.displayName || user.email?.split('@')[0],
    120,
    'NewsRule Viewer'
  );
  const safeEmail = user.email ? user.email.trim().slice(0, 200) : '';
  const safePhoto = user.photoURL ? user.photoURL.trim().slice(0, 500) : '';

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName: safeDisplayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safeEmail) {
        payload.email = safeEmail;
      }
      if (safePhoto) {
        payload.photoURL = safePhoto;
      }
      await setDoc(ref, payload);
      return {
        uid: user.uid,
        displayName: safeDisplayName,
        email: safeEmail,
        photoURL: safePhoto || undefined,
      };
    }

    const existing = snap.data() as Partial<UserProfileRecord>;
    const needsUpdate =
      existing.displayName !== safeDisplayName ||
      (safeEmail && existing.email !== safeEmail) ||
      (safePhoto && existing.photoURL !== safePhoto);

    if (needsUpdate) {
      const patch: Record<string, unknown> = {
        displayName: safeDisplayName,
        updatedAt: serverTimestamp(),
      };
      if (safeEmail) {
        patch.email = safeEmail;
      }
      if (safePhoto) {
        patch.photoURL = safePhoto;
      }
      await updateDoc(ref, patch);
    }

    return {
      uid: user.uid,
      displayName: safeDisplayName,
      email: safeEmail || existing.email || '',
      photoURL: safePhoto || existing.photoURL,
      createdAt: existing.createdAt ?? null,
      updatedAt: existing.updatedAt ?? null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserPreferences(
  user: User,
  prefs: SyncedUserPreferences
): Promise<void> {
  // Ensure parent user document exists first (Master Gate invariant)
  await ensureUserProfile(user);

  const path = `users/${user.uid}/preferences/settings`;
  const ref = doc(db, 'users', user.uid, 'preferences', 'settings');

  const payload: Record<string, unknown> = {
    ownerId: user.uid,
    language: sanitizeString(prefs.language, 16, 'en'),
    theme: prefs.theme === 'white-contrast' ? 'white-contrast' : 'dark',
    profileMode:
      prefs.profileMode === 'LEGACY' || prefs.profileMode === 'MODERN' ? prefs.profileMode : 'AUTO',
    regionEdition: sanitizeString(prefs.regionEdition, 64, 'Global'),
    timeFormat: prefs.timeFormat === '12h' ? '12h' : '24h',
    timeZone: sanitizeString(prefs.timeZone, 64, 'auto'),
    tempUnit: prefs.tempUnit === 'F' || prefs.tempUnit === 'K' ? prefs.tempUnit : 'C',
    weatherLocationId: sanitizeString(prefs.weatherLocation.id, 120, 'baku-az'),
    weatherCity: sanitizeString(prefs.weatherLocation.city, 120, 'Baku'),
    weatherCountry: sanitizeString(prefs.weatherLocation.country, 120, 'Azerbaijan'),
    weatherLat: clamp(prefs.weatherLocation.lat, -90, 90, 40.4093),
    weatherLon: clamp(prefs.weatherLocation.lon, -180, 180, 49.8671),
    cursorEnabled: Boolean(prefs.cursorSettings.enabled),
    cursorSpeed: Math.round(clamp(prefs.cursorSettings.speed, 0.5, 2.5, 1.0) * 10) / 10,
    cursorSize:
      prefs.cursorSettings.size === 'small' || prefs.cursorSettings.size === 'large'
        ? prefs.cursorSettings.size
        : 'medium',
    textScale: prefs.textScale === 'large' ? 'large' : 'standard',
    reduceMotion: Boolean(prefs.reduceMotion),
    showTicker: Boolean(prefs.showTicker),
    startupEnabled: Boolean(prefs.startupEnabled),
    startupCalmNoise: Boolean(prefs.startupCalmNoise),
    soundFxEnabled: Boolean(prefs.soundFxEnabled),
    voiceRate: Math.round(clamp(prefs.voiceRate, 0.5, 2.0, 1.0) * 10) / 10,
    screensaverTimeoutSec: Math.round(clamp(prefs.screensaverTimeoutSec, 0, 3600, 60)),
    updatedAt: serverTimestamp(),
  };

  if (prefs.weatherLocation.countryCode) {
    payload.weatherCountryCode = sanitizeString(prefs.weatherLocation.countryCode, 10, 'AZ');
  }

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserPreferences(
  user: User
): Promise<Partial<SyncedUserPreferences> | null> {
  const path = `users/${user.uid}/preferences/settings`;
  const ref = doc(db, 'users', user.uid, 'preferences', 'settings');

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;

    const result: Partial<SyncedUserPreferences> = {};
    if (typeof d.language === 'string') result.language = d.language as AppLanguage;
    if (d.theme === 'dark' || d.theme === 'white-contrast') result.theme = d.theme;
    if (d.profileMode === 'AUTO' || d.profileMode === 'LEGACY' || d.profileMode === 'MODERN') {
      result.profileMode = d.profileMode;
    }
    if (typeof d.regionEdition === 'string') result.regionEdition = d.regionEdition as RegionEdition;
    if (d.timeFormat === '12h' || d.timeFormat === '24h') result.timeFormat = d.timeFormat;
    if (typeof d.timeZone === 'string') result.timeZone = d.timeZone;
    if (d.tempUnit === 'C' || d.tempUnit === 'F' || d.tempUnit === 'K') result.tempUnit = d.tempUnit;

    if (
      typeof d.weatherLocationId === 'string' &&
      typeof d.weatherCity === 'string' &&
      typeof d.weatherCountry === 'string' &&
      typeof d.weatherLat === 'number' &&
      typeof d.weatherLon === 'number'
    ) {
      result.weatherLocation = {
        id: d.weatherLocationId,
        city: d.weatherCity,
        country: d.weatherCountry,
        countryCode: typeof d.weatherCountryCode === 'string' ? d.weatherCountryCode : '',
        lat: d.weatherLat,
        lon: d.weatherLon,
      };
    }

    if (
      typeof d.cursorEnabled === 'boolean' &&
      typeof d.cursorSpeed === 'number' &&
      (d.cursorSize === 'small' || d.cursorSize === 'medium' || d.cursorSize === 'large')
    ) {
      result.cursorSettings = {
        enabled: d.cursorEnabled,
        speed: clamp(d.cursorSpeed, 0.5, 2.5, 1.0),
        size: d.cursorSize,
      };
    }

    if (d.textScale === 'standard' || d.textScale === 'large') result.textScale = d.textScale;
    if (typeof d.reduceMotion === 'boolean') result.reduceMotion = d.reduceMotion;
    if (typeof d.showTicker === 'boolean') result.showTicker = d.showTicker;
    if (typeof d.startupEnabled === 'boolean') result.startupEnabled = d.startupEnabled;
    if (typeof d.startupCalmNoise === 'boolean') result.startupCalmNoise = d.startupCalmNoise;
    if (typeof d.soundFxEnabled === 'boolean') result.soundFxEnabled = d.soundFxEnabled;
    if (typeof d.voiceRate === 'number') result.voiceRate = clamp(d.voiceRate, 0.5, 2.0, 1.0);
    if (typeof d.screensaverTimeoutSec === 'number') {
      result.screensaverTimeoutSec = Math.round(clamp(d.screensaverTimeoutSec, 0, 3600, 60));
    }

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteAccountDataAndSignOut(user: User): Promise<void> {
  const prefPath = `users/${user.uid}/preferences/settings`;
  const profilePath = `users/${user.uid}`;

  try {
    const prefRef = doc(db, 'users', user.uid, 'preferences', 'settings');
    await deleteDoc(prefRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, prefPath);
  }

  try {
    const profileRef = doc(db, 'users', user.uid);
    await deleteDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, profilePath);
  }

  try {
    await deleteUser(user);
  } catch {
    // If Firebase requires recent login to delete Auth user, still sign out cleanly after wiping Firestore data.
    await signOut(auth);
  }
}
