/**
 * @fileoverview Firebase SDK Initialization, Google Auth Provider & Structured Firestore Error Handling.
 *
 * Initializes the client-side Firebase App, Firebase Authentication (Google Sign-In via popup),
 * and Cloud Firestore bound to the provisioned named database (`firebaseConfig.firestoreDatabaseId`)
 * from `/firebase-applet-config.json`.
 *
 * Capabilities:
 * 1. **Startup Connectivity Check (`testConnection`)**: Verifies live Firestore reachability on
 *    boot using `getDocFromServer` to surface configuration or offline errors immediately.
 * 2. **Structured Permission Error Handler (`handleFirestoreError`)**: Formats every Firestore
 *    failure with `operationType`, `path`, and current `authInfo` as JSON before throwing so
 *    security rule denials are cleanly diagnosable and caught by `ErrorBoundary`.
 *
 * Use Cases:
 * - Imported by `cloudProgressService.ts` and `useAuthAndProfile.ts` for Google Sign-In,
 *   cross-device cloud saving, and Singapore local leaderboard queries.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { logFunctionCall } from './utils/logger.ts';

interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
}

/**
 * Resolves Firebase web configuration from `VITE_FIREBASE_*` environment variables first,
 * falling back to the local git-ignored `firebase-applet-config.json` when present.
 * This keeps real API keys out of GitHub while preserving seamless local and AI Studio runs.
 *
 * @returns Normalized Firebase client configuration object.
 */
function resolveFirebaseConfig(): FirebaseAppletConfig {
  const localModules = import.meta.glob<{ default: FirebaseAppletConfig }>(
    '../firebase-applet-config.json',
    { eager: true },
  );
  const localConfig = localModules['../firebase-applet-config.json']?.default;

  return {
    apiKey: (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined) || localConfig?.apiKey || '',
    authDomain:
      (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined) ||
      localConfig?.authDomain ||
      '',
    projectId:
      (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined) ||
      localConfig?.projectId ||
      '',
    storageBucket:
      (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined) ||
      localConfig?.storageBucket ||
      '',
    messagingSenderId:
      (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined) ||
      localConfig?.messagingSenderId ||
      '',
    appId: (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined) || localConfig?.appId || '',
    firestoreDatabaseId:
      (import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID as string | undefined) ||
      localConfig?.firestoreDatabaseId ||
      '(default)',
  };
}

const firebaseConfig = resolveFirebaseConfig();
const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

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

/**
 * Logs and throws a structured JSON error payload whenever a Firestore operation fails,
 * capturing authenticated user metadata, operation type, and collection/document path.
 *
 * @param error - Raw error caught from the Firebase Firestore SDK.
 * @param operationType - Standardized Firestore CRUD operation identifier.
 * @param path - Target Firestore document or collection path.
 * @throws Error containing serialized `FirestoreErrorInfo` JSON.
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Runs a single lightweight startup probe against Firestore to detect offline or misconfigured
 * database endpoints early without consuming unnecessary reads.
 */
async function testConnection(): Promise<void> {
  logFunctionCall('firebase.testConnection', {
    projectId: firebaseConfig.projectId,
    databaseId: firebaseConfig.firestoreDatabaseId,
  });
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
