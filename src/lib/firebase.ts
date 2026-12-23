import { initializeApp } from 'firebase/app';
import {
  AuthProvider,
  FacebookAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  getAuth,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export type SignInProviderId =
  | 'google'
  | 'facebook'
  | 'meta'
  | 'apple'
  | 'samsung'
  | 'outlook'
  | 'yahoo'
  | 'yandex';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_DOMAIN = firebaseConfig.authDomain;
export const googleProvider = new GoogleAuthProvider();

export function createAuthProvider(
  providerId: SignInProviderId,
  loginHint?: string
): AuthProvider {
  const safeHint = loginHint ? loginHint.trim().slice(0, 200) : '';
  switch (providerId) {
    case 'facebook':
    case 'meta': {
      // Meta accounts authenticate via Meta / Facebook Login in Firebase Auth.
      const provider = new FacebookAuthProvider();
      provider.addScope('email');
      provider.addScope('public_profile');
      provider.setCustomParameters({ display: 'popup' });
      return provider;
    }
    case 'apple': {
      const provider = new OAuthProvider('apple.com');
      provider.addScope('email');
      provider.addScope('name');
      return provider;
    }
    case 'outlook': {
      const provider = new OAuthProvider('microsoft.com');
      provider.addScope('openid');
      provider.addScope('profile');
      provider.addScope('email');
      provider.setCustomParameters(
        safeHint
          ? { prompt: 'select_account', login_hint: safeHint }
          : { prompt: 'select_account' }
      );
      return provider;
    }
    case 'yahoo': {
      const provider = new OAuthProvider('yahoo.com');
      provider.addScope('email');
      provider.addScope('profile');
      provider.setCustomParameters(
        safeHint ? { prompt: 'login', login_hint: safeHint } : { prompt: 'login' }
      );
      return provider;
    }
    case 'samsung': {
      // Configured in Firebase Console as custom OpenID Connect provider: oidc.samsung
      const provider = new OAuthProvider('oidc.samsung');
      provider.addScope('openid');
      provider.addScope('profile');
      provider.addScope('email');
      return provider;
    }
    case 'yandex': {
      // Configured in Firebase Console as custom OpenID Connect provider: oidc.yandex
      const provider = new OAuthProvider('oidc.yandex');
      provider.addScope('login:email');
      provider.addScope('login:info');
      return provider;
    }
    case 'google':
    default: {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters(
        safeHint
          ? { prompt: 'select_account', login_hint: safeHint }
          : { prompt: 'select_account' }
      );
      return provider;
    }
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
