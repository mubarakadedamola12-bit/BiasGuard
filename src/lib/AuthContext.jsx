import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { queryClientInstance } from '@/lib/query-client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);
  const [authError, setAuthError] = useState(null);
  const previousScopeRef = useRef(null);

  const loadProfile = useCallback(async (authUser) => {
    if (!authUser) {
      if (previousScopeRef.current !== null) queryClientInstance.clear();
      previousScopeRef.current = null;
      setUser(null);
      setIsAuthenticated(false);
      setAuthError(null);
      setAuthChecked(true);
      setIsLoadingAuth(false);
      return;
    }
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (error || !profile) {
      setAuthError({
        type: error ? 'profile_error' : 'profile_missing',
        message: error?.message || 'Your account profile was not found. Ask the project administrator to verify the profiles table and signup trigger.',
      });
      setUser(null);
      setIsAuthenticated(false);
    } else {
      const nextScope = `${authUser.id}:${profile.active_organization_id || ''}`;
      if (previousScopeRef.current !== null && previousScopeRef.current !== nextScope) {
        // Prevent cached records from a previously selected organization being shown.
        queryClientInstance.clear();
      }
      previousScopeRef.current = nextScope;
      setAuthError(null);
      setUser({
        ...profile,
        id: authUser.id,
        email: profile.email || authUser.email,
        full_name: profile.full_name || authUser.user_metadata?.full_name || authUser.email?.split('@')[0],
        role: profile.role || 'user',
        created_date: profile.created_date || authUser.created_at,
      });
      setIsAuthenticated(true);
    }
    setAuthChecked(true);
    setIsLoadingAuth(false);
  }, []);

  const checkUserAuth = useCallback(async () => {
    setIsLoadingAuth(true);
    const { data: { user: authUser }, error } = await supabase.auth.getUser();
    if (error) {
      setAuthError({ type: 'auth_error', message: error.message });
      await loadProfile(null);
      return;
    }
    await loadProfile(authUser);
  }, [loadProfile]);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (active) return loadProfile(session?.user ?? null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        // Defer profile loading so the auth event callback can finish first.
        Promise.resolve().then(() => active && loadProfile(session?.user ?? null));
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const logout = useCallback(async (shouldRedirect = true) => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
    setIsAuthenticated(false);
    if (shouldRedirect) window.location.assign('/login');
  }, []);

  const navigateToLogin = useCallback(() => {
    window.location.assign('/login');
  }, []);

  const checkAppState = checkUserAuth;

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings: false,
      authError,
      appPublicSettings: null,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
