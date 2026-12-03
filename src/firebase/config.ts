import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_API_KEY = firebaseConfig.apiKey;
export const GOOGLE_OAUTH_CLIENT_ID = firebaseConfig.oAuthClientId;

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
] as const;

export const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const firestoreDb = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testFirestoreConnection();

// Keep user signed in across Chrome / Android WebView restarts
void setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {
  // Fallback safely if persistence is restricted in private mode
});

export function createGoogleAuthProvider(loginHintEmail?: string | null): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  WORKSPACE_SCOPES.forEach((scope) => {
    provider.addScope(scope);
  });
  const trimmedHint = loginHintEmail?.trim() || '';
  const customParams: Record<string, string> = {};
  if (trimmedHint) {
    customParams.login_hint = trimmedHint;
  } else {
    customParams.prompt = 'select_account';
  }
  provider.setCustomParameters(customParams);
  return provider;
}
