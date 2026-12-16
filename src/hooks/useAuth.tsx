import { schoolStore } from '@/services/persistence/schoolStore';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { isLocalDemoMode, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { DEFAULT_DEMO_TEACHER_PERMISSIONS, userHasPermission } from '@/lib/permissions';
import { dataService } from '@/services/dataService';
import type { AuthUser, UserRole } from '@/types';
import { CORE_MODULES, OPTIONAL_MODULES } from '@/types';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password?: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, metadata: { full_name: string; role: UserRole }) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  hasRole: (role: UserRole) => boolean;
  setDemoUser: (user: AuthUser) => void;
  loginAsDemo: (role: UserRole) => Promise<{ error?: string }>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const DEMO_USERS: Record<string, AuthUser> = import.meta.env.DEV ? {
  'admin@school.com': {
    id: 'usr-admin',
    email: 'admin@school.com',
    role: 'admin',
    full_name: 'Dr. Rajesh Sharma (Principal & Administrator)',
    avatar_url: null,
    phone: '+91 98765 43200',
    permissions: ['all'],
    enabled_modules: [...CORE_MODULES, ...OPTIONAL_MODULES],
  },
  'teacher@school.com': {
    id: 'usr-teacher-1',
    email: 'teacher@school.com',
    role: 'teacher',
    full_name: 'Ravi Kumar (Faculty)',
    avatar_url: null,
    phone: '+91 98765 43210',
    permissions: DEFAULT_DEMO_TEACHER_PERMISSIONS,
    enabled_modules: [...CORE_MODULES, 'timetable', 'study_materials', 'library', 'staff_leave'],
  },
  'parent@school.com': {
    id: 'usr-parent-preview',
    email: 'parent@school.com',
    role: 'parent',
    full_name: 'Parent Portal Preview',
    avatar_url: null,
    phone: null,
    permissions: [],
    enabled_modules: [],
  },
} : {};

const DEMO_PASSWORDS: Record<string, string> = import.meta.env.DEV ? {
  'admin@school.com': 'admin123',
  'teacher@school.com': 'teacher123',
  'parent@school.com': 'parent123',
} : {};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchProfile = useCallback(async (userId: string, email: string) => {
    try {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, email, full_name, avatar_url, phone, role, is_active')
        .eq('id', userId)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile || !profile.is_active) return null;
      if (!['admin', 'teacher', 'parent'].includes(String(profile.role))) return null;

      // Treat permission/module query errors as an invalid authorization context.
      // Silently dropping failed permission lookups can lock out legitimate staff
      // or make the UI's access model differ from the server's RLS policies.
      const [userRolesResult, directPermissionsResult, modulesResult] = await Promise.all([
        supabase.from('user_roles').select('role_id').eq('user_id', userId),
        supabase.from('user_permissions').select('permission_id, permissions(key)').eq('user_id', userId),
        supabase.from('school_modules').select('module_key').eq('is_enabled', true),
      ]);

      if (userRolesResult.error || directPermissionsResult.error || modulesResult.error) return undefined;

      const roleIds = (userRolesResult.data || []).map((row) => row.role_id);
      let permissions: string[] = [];
      if (roleIds.length > 0) {
        const { data: rolePerms, error: rolePermsError } = await supabase
          .from('role_permissions')
          .select('permission_id')
          .in('role_id', roleIds);
        if (rolePermsError) return undefined;

        const permissionIds = (rolePerms || []).map((row) => row.permission_id);
        if (permissionIds.length > 0) {
          const { data: rolePermissionKeys, error: permissionError } = await supabase
            .from('permissions')
            .select('key')
            .in('id', permissionIds);
          if (permissionError) return undefined;
          permissions = (rolePermissionKeys || []).map((row) => row.key);
        }
      }

      const directKeys = (directPermissionsResult.data || [])
        .map((permission) => {
          const linked = permission.permissions as unknown as { key?: string } | null;
          return linked?.key;
        })
        .filter((key): key is string => Boolean(key));
      permissions = Array.from(new Set([...permissions, ...directKeys]));

      return {
        id: userId,
        email: profile.email || email,
        role: profile.role as UserRole,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        phone: profile.phone,
        permissions,
        enabled_modules: (modulesResult.data || []).map((module) => module.module_key),
      } satisfies AuthUser;
    } catch {
      return undefined;
    }
  }, []);

  useEffect(() => {
    // Development-only demo sessions never run in a production build and are
    // kept in session storage so closing the browser clears them.
    if (isLocalDemoMode) {
      try {
        const savedDemoEmail = sessionStorage.getItem('erp_demo_session');
        if (savedDemoEmail && DEMO_USERS[savedDemoEmail]) setUser(DEMO_USERS[savedDemoEmail]);
      } catch {
        // Demo mode remains usable even if session storage is unavailable.
      }
      setLoading(false);
      return;
    }

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    let profileRequestVersion = 0;
    let retry: number | undefined;
    let deferred: number | undefined;

    const hydrateSession = async (session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session']) => {
      if (!active) return;
      window.clearTimeout(retry);
      const requestVersion = ++profileRequestVersion;
      if (!session?.user) {
        if (active && requestVersion === profileRequestVersion) {
          setUser(null);
          setLoading(false);
        }
        return;
      }

      const profile = await fetchProfile(session.user.id, session.user.email || '');
      if (!active || requestVersion !== profileRequestVersion) return;

      if (profile === undefined) {
        // Keep the Auth session for recovery, but hide records until access is verified.
        schoolStore.clear();
        setUser(null);
        setLoading(true);
        retry = window.setTimeout(() => { void hydrateSession(session); }, 10000);
        return;
      }
      if (profile) {
        schoolStore.authorize(profile.id, profile.role, profile.permissions);
        setUser(profile);
        setLoading(false);
        return;
      }

      setUser(null);
      setLoading(false);
      // Run signOut outside the auth-state callback to avoid re-entrant auth locks.
      void supabase.auth.signOut().catch(() => undefined);
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      window.clearTimeout(deferred);
      if (event === 'SIGNED_OUT') {
        window.clearTimeout(retry);
        schoolStore.clear();
        profileRequestVersion += 1;
        setUser(null);
        setLoading(false);
        return;
      }

      if (session?.user && ['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED'].includes(event)) {
        // Supabase recommends keeping its auth-state callback synchronous.
        // Defer database lookups until after the callback has returned.
        deferred = window.setTimeout(() => { void hydrateSession(session); }, 0);
      }
    });

    void supabase.auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        return hydrateSession(data.session);
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setLoading(false);
        }
      });

    return () => {
      active = false;
      window.clearTimeout(deferred);
      window.clearTimeout(retry);
      profileRequestVersion += 1;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  useEffect(() => {
    dataService.setAuthorizationContext(user ? {
      id: user.id,
      role: user.role,
      permissions: user.permissions,
    } : null);
  }, [user]);

  const signIn = async (email: string, password?: string) => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return { error: 'Enter a valid email address.' };
    }

    // Demo credentials are intentionally unavailable in deployed builds.
    if (isLocalDemoMode && DEMO_USERS[cleanEmail]) {
      if (!password || password !== DEMO_PASSWORDS[cleanEmail]) {
        return { error: 'Incorrect demo password.' };
      }
      const demo = DEMO_USERS[cleanEmail];
      setUser(demo);
      try {
        sessionStorage.setItem('erp_demo_session', cleanEmail);
      } catch {
        // The current development-only session still works in memory.
      }
      return {};
    }

    if (!isSupabaseConfigured) {
      return { error: 'Secure sign-in is not configured. Add Supabase credentials before deploying this portal.' };
    }

    if (!password) return { error: 'Enter your password.' };

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error || !data.user) {
        return { error: 'Sign-in failed. Check your email and password, then try again.' };
      }

      const profile = await fetchProfile(data.user.id, data.user.email || '');
      if (profile === undefined) return { error: 'Could not check school access. Reconnecting…' };
      if (!profile) {
        await supabase.auth.signOut();
        setUser(null);
        return { error: 'This account is inactive or has no valid SchoolERP profile. Contact the school administrator.' };
      }

      schoolStore.authorize(profile.id, profile.role, profile.permissions);
      setUser(profile);
      return {};
    } catch {
      return { error: 'The authentication service is unavailable. Please try again.' };
    }
  };

  const signUp = async (_email: string, _password: string, _metadata: { full_name: string; role: UserRole }) => {
    return { error: 'Self-service registration is disabled. Ask an administrator to send a secure invitation.' };
  };

  const signOut = async () => {
    schoolStore.clear();
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore network error on sign out
    }
    setUser(null);
    try {
      sessionStorage.removeItem('erp_demo_session');
    } catch {
      // No stored demo session to remove.
    }
    navigate('/auth/login');
  };

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return;
    const idleLimit = 15 * 60 * 1000;
    let lastActivity = Date.now();
    const check = () => {
      if (Date.now() - lastActivity < idleLimit) return;
      window.clearInterval(timer);
      schoolStore.clear();
      setUser(null);
      void supabase.auth.signOut({ scope: 'local' });
      navigate('/auth/login', { replace: true });
    };
    const activity = () => {
      check();
      lastActivity = Date.now();
    };
    const timer = window.setInterval(check, 10000);
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach(event => window.addEventListener(event, activity, true));
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      events.forEach(event => window.removeEventListener(event, activity, true));
      document.removeEventListener('visibilitychange', check);
    };
  }, [user?.id, navigate]);

  const setDemoUser = (demoUser: AuthUser) => {
    if (!isLocalDemoMode) return;
    setUser(demoUser);
    try {
      sessionStorage.setItem('erp_demo_session', demoUser.email);
    } catch {
      // Development-only session remains in memory.
    }
  };

  const hasPermission = (permission: string) => {
    return userHasPermission(user, permission);
  };

  const hasRole = (role: UserRole) => {
    return user?.role === role;
  };

  const loginAsDemo = async (role: UserRole) => {
    if (!isLocalDemoMode) {
      return { error: 'Demo access is available only during local development.' };
    }
    const email = role === 'admin'
      ? 'admin@school.com'
      : role === 'teacher'
        ? 'teacher@school.com'
        : 'parent@school.com';
    const demo = DEMO_USERS[email];
    if (demo) {
      setUser(demo);
      try {
        sessionStorage.setItem('erp_demo_session', email);
      } catch {
        // Development-only session remains in memory.
      }
      return {};
    }
    return { error: 'Demo user not found' };
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, hasPermission, hasRole, setDemoUser, loginAsDemo }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
