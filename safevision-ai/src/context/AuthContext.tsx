'use client';

// ============================================================
// SafeVision AI — Auth Context (Server-Verified)
// ============================================================
//
// This context manages authentication state across the app.
// It relies strictly on Firebase Auth + FastAPI verification.
// All local storage fallbacks have been removed for security.
// ============================================================

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  apiSignIn, apiSignOut, apiResetPassword, apiSignUp,
  onAuthStateChange
} from '@/lib/firebase';
import { api } from '@/services/dbOperations';
import { logActivity } from '@/services/activityLogger';
import type { User, UserRole } from '@/types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (data: SignUpData) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  clearError: () => void;
}

export interface SignUpData {
  stationName: string;
  officerName: string;
  email: string;
  password: string;
  phone: string;
  address: string;
  district: string;
  state: string;
  city: string;
  stationId: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── Session Initialization ──────────────────────────────────
  useEffect(() => {
    const unsubscribe = onAuthStateChange(async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken(true);
          const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
          
          // Fetch profile securely from FastAPI
          const res = await fetch(apiUrl + '/api/v1/auth/me', {
            headers: { Authorization: 'Bearer ' + token }
          });
          
          if (res.ok) {
            const data = await res.json();
            let stationName: string | undefined;
            if (data.station_id) {
              const { data: station } = await api.stations.getById(data.station_id);
              if (station) stationName = station.station_name;
            }
            setUser({
              uid: data.id,
              email: data.email,
              displayName: data.name,
              role: data.role as UserRole,
              policeStationId: data.station_id || undefined,
              policeStationName: stationName,
              status: data.status,
            });
          } else {
            console.warn('[AuthContext] Supabase profile not found or user suspended.');
            setUser(null);
          }
        } catch (err) {
          console.error('[AuthContext] Error fetching Supabase profile:', err);
          setUser(null);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // ── Sign In ─────────────────────────────────────────────────
  const signIn = useCallback(async (email: string, password: string): Promise<User> => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiSignIn(email, password);
      const token = await result.user.getIdToken(true);
      const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
      const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
      
      // 1. Ask FastAPI to create the secure session cookie
      const sessionRes = await fetch(apiUrl + '/api/v1/auth/session/login', {
        method: 'POST',
        headers,
        credentials: 'include'
      });
      
      if (!sessionRes.ok) {
        throw new Error('Failed to create secure session');
      }

      // 2. Fetch User Profile
      let res = await fetch(apiUrl + '/api/v1/auth/me', { headers });
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || 'Failed to fetch user profile from backend');
      }
      
      let data = await res.json();
      let stationName: string | undefined;

      if (data.role === 'police' && data.station_id) {
        const { data: station } = await api.stations.getById(data.station_id);
        if (station) {
          stationName = station.station_name;
        }
      }

      const userData = {
        uid: data.id,
        email: data.email,
        displayName: data.name,
        role: data.role as UserRole,
        policeStationId: data.station_id || undefined,
        policeStationName: stationName,
        status: data.status,
      };

      setUser(userData);
      
      logActivity({
        action: 'user_login',
        userId: userData.uid,
        targetType: 'system',
        targetId: 'auth',
        details: 'User ' + userData.email + ' logged in',
      });

      return userData;
    } catch (err) {
      let message = err instanceof Error ? err.message : 'Login failed';
      if (message.includes('auth/invalid-credential') || message.includes('auth/user-not-found') || message.includes('auth/wrong-password')) {
        message = 'Invalid email or password.';
      } else if (message.includes('fetch')) {
        message = 'Network error. Please check your connection to the server.';
      }
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Sign Up ─────────────────────────────────────────────────
  const signUp = useCallback(async (data: SignUpData) => {
    setLoading(true);
    setError(null);
    try {
      const cred = await apiSignUp(data.email, data.password, data);

      const { data: station, error: stationError } = await api.stations.insert({
        station_name: data.stationName,
        officer_name: data.officerName,
        email: data.email,
        phone: data.phone,
        address: data.address,
        district: data.district,
        state: data.state,
        city: data.city,
        approval_status: 'pending',
        performance_score: 100
      });

      if (stationError || !station) {
        throw new Error('Failed to create police station profile: ' + (stationError?.message || 'Unknown error'));
      }

      const token = await cred.user.getIdToken(true);
      const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
      const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
      
      const createRes = await fetch(apiUrl + '/api/v1/auth/profile', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: data.officerName,
          email: data.email,
          role: 'police',
          station_id: station.id
        })
      });
      
      if (!createRes.ok) {
        const errText = await createRes.text();
        console.error('[AuthContext] Failed to create user profile via FastAPI:', errText);
        throw new Error('User profile creation failed: ' + errText);
      }

      await apiSignOut();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Registration failed';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Sign Out ────────────────────────────────────────────────
  const signOutFn = useCallback(async () => {
    setLoading(true);
    try {
      if (user) {
        logActivity({
          action: 'user_logout',
          userId: user.uid,
          targetType: 'system',
          targetId: 'auth',
          details: 'User ' + user.email + ' logged out',
        });
      }

      const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8000';
      // Delete the secure session cookie
      await fetch(apiUrl + '/api/v1/auth/session/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
      
      await apiSignOut();
      setUser(null);
    } catch (err) {
      console.error('[AuthContext] Sign out error:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // ── Reset Password ──────────────────────────────────────────
  const resetPassword = useCallback(async (email: string) => {
    setError(null);
    try {
      await apiResetPassword(email);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Password reset failed';
      setError(message);
      throw err;
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        signIn,
        signUp,
        signOut: signOutFn,
        resetPassword,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
