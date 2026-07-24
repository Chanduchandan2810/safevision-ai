// ============================================================
// SafeVision AI — Firebase Configuration (Proxy, Role-Based)
// ============================================================
//
// This module handles Firebase Auth initialization.
// If Firebase env vars are missing, it falls back to mock auth.
//
// Feature flag: NEXT_PUBLIC_ENABLE_FIREBASE must be "true"
// for real Firebase auth to be used.
// ============================================================

import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
  sendPasswordResetEmail,
  onAuthStateChanged as fbOnAuthStateChanged,
  type Auth,
  type User as FirebaseUser,
  type Unsubscribe
} from 'firebase/auth';


const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

/**
 * Whether Firebase credentials are present in the environment.
 */
export const hasFirebaseConfig = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

/**
 * Whether the Firebase feature flag is explicitly enabled.
 */
export const isFirebaseEnabled =
  hasFirebaseConfig &&
  process.env.NEXT_PUBLIC_ENABLE_FIREBASE === 'true';

export const app = hasFirebaseConfig && getApps().length === 0
  ? initializeApp(firebaseConfig)
  : getApps().length > 0 ? getApps()[0] : null;

export const auth: Auth | null = app ? getAuth(app) : null;

// ==========================================
// 1. Mock Authentication Fallback Layer
// ==========================================

export interface MockAuthResult {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'police' | 'public';
  policeStationId?: string;
}

export const mockSignIn = async (email: string, password: string): Promise<MockAuthResult> => {
  if (email === 'admin@safevision.ai' && password === 'admin123') {
    return { uid: 'admin-uid-001', email, displayName: 'Admin User', role: 'admin' };
  }

  const station: any = null;
  if (station) {
    if (password.length < 6) throw new Error('Invalid password.');
    if (station.status === 'pending') throw new Error('Your station registration is pending admin approval.');
    if (station.status === 'rejected') throw new Error('Your station registration was rejected.');
    return {
      uid: `police-uid-${station.id}`,
      email,
      displayName: station.officerName,
      role: 'police',
      policeStationId: station.id,
    };
  }

  if (email.endsWith('@police.safevision.ai') && password.length >= 6) {
    return {
      uid: 'police-uid-' + Math.random().toString(36).substring(7),
      email,
      displayName: email.split('@')[0],
      role: 'police',
      policeStationId: 'ps_001',
    };
  }

  if (email.endsWith('@safevision.ai') && password.length >= 6) {
    return {
      uid: 'admin-uid-' + Math.random().toString(36).substring(7),
      email,
      displayName: email.split('@')[0],
      role: 'admin',
    };
  }

  throw new Error('Invalid credentials. Check email and password.');
};

export const mockSignUp = async (data: any): Promise<void> => {
  if (!data.email || !data.password) throw new Error('Fields missing.');
  if (data.password.length < 6) throw new Error('Password too short.');
};

export const mockSignOut = async (): Promise<void> => {};

export const mockResetPassword = async (email: string): Promise<void> => {
  if (!email || !email.includes('@')) throw new Error('Invalid email.');
};

// ==========================================
// 2. Dynamic Routing API (Proxy)
// ==========================================
// These functions check isFirebaseEnabled (not just hasFirebaseConfig)
// so that the feature flag controls whether real Firebase is used.

export const apiSignIn = async (email: string, pass: string): Promise<any> => {
  if (isFirebaseEnabled && auth) {
    return await signInWithEmailAndPassword(auth, email, pass);
  }
  return await mockSignIn(email, pass);
};

export const apiSignUp = async (email: string, pass: string, data: any): Promise<any> => {
  if (isFirebaseEnabled && auth) {
    return await createUserWithEmailAndPassword(auth, email, pass);
  }
  return await mockSignUp(data);
};

export const apiSignOut = async (): Promise<void> => {
  if (isFirebaseEnabled && auth) {
    await fbSignOut(auth);
  } else {
    await mockSignOut();
  }
};

export const apiResetPassword = async (email: string): Promise<void> => {
  if (isFirebaseEnabled && auth) {
    await sendPasswordResetEmail(auth, email);
  } else {
    await mockResetPassword(email);
  }
};

/**
 * Subscribe to Firebase auth state changes.
 * Returns an unsubscribe function. Only works when Firebase is enabled.
 * When using mock auth, this is a no-op.
 */
export const onAuthStateChange = (callback: (user: FirebaseUser | null) => void): Unsubscribe => {
  if (isFirebaseEnabled && auth) {
    return fbOnAuthStateChanged(auth, callback);
  }
  // Mock mode: no-op subscriber
  return () => {};
};
