import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'aasim.mohamed153@gmail.com';

export function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function extractAuthErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

export function formatAuthError(
  error: unknown,
  hostname?: string
): { code: string; message: string; canTryRedirect: boolean } {
  const code = extractAuthErrorCode(error);
  const host = hostname || (typeof window !== 'undefined' ? window.location.hostname : 'this domain');

  switch (code) {
    case 'auth/unauthorized-domain':
      return {
        code,
        message: `This domain (${host}) is not authorized for Google Sign-In in Firebase yet. Add "${host}" in Firebase Console (${firebaseConfig.projectId}) under Authentication → Settings → Authorized domains, then refresh and try again.`,
        canTryRedirect: false,
      };
    case 'auth/popup-blocked':
      return {
        code,
        message:
          'The Google Sign-In popup was blocked by your browser. Allow popups for this site or use Redirect Sign-In below.',
        canTryRedirect: true,
      };
    case 'auth/operation-not-supported-in-this-environment':
      return {
        code,
        message:
          'Popup sign-in is not supported in this browser environment. Try Redirect Sign-In below or open the site in Chrome/Safari.',
        canTryRedirect: true,
      };
    case 'auth/popup-closed-by-user':
      return {
        code,
        message: 'Google Sign-In popup was closed before completing login. Click again to sign in.',
        canTryRedirect: true,
      };
    case 'auth/cancelled-popup-request':
      return {
        code,
        message: 'A previous sign-in popup was cancelled because another request started. Please try once more.',
        canTryRedirect: true,
      };
    case 'auth/operation-not-allowed':
      return {
        code,
        message: `Google Sign-In is disabled in Firebase project ${firebaseConfig.projectId}. Enable the Google provider under Authentication → Sign-in method.`,
        canTryRedirect: false,
      };
    case 'auth/network-request-failed':
      return {
        code,
        message: 'Network error contacting Google Sign-In. Check your internet connection and try again.',
        canTryRedirect: false,
      };
    case 'auth/web-storage-unsupported':
      return {
        code,
        message:
          'Browser storage or third-party cookies appear to be disabled. Enable cookies/storage and retry.',
        canTryRedirect: false,
      };
    case 'auth/account-exists-with-different-credential':
      return {
        code,
        message:
          'An account already exists with this email using another sign-in method. Sign in using your existing method first.',
        canTryRedirect: false,
      };
    case 'auth/user-disabled':
      return {
        code,
        message: 'This account has been disabled in Firebase Authentication.',
        canTryRedirect: false,
      };
    default: {
      const raw = error instanceof Error ? error.message : 'Unable to complete Google Sign-In right now.';
      return {
        code: code || 'auth/unknown',
        message: raw,
        canTryRedirect: true,
      };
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

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

export function formatFirebaseQuotaMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('Quota exceeded')) {
    return 'Daily database limit reached. Please retry after midnight Pacific or review your Firestore plan.';
  }
  return message;
}
