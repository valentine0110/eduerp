import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Loader2, LockKeyhole } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useModules } from '@/hooks/useModules';
import type { ModuleKey, UserRole } from '@/types';
import { modulePermission } from '@/lib/permissions';

type ModuleGuardProps = {
  children: ReactNode;
  moduleKey: ModuleKey;
  roles: UserRole[];
};

/**
 * Enforces the same role and module rules for direct URLs as the sidebar.
 * Navigation visibility alone is not an access-control boundary.
 */
export default function ModuleGuard({ children, moduleKey, roles }: ModuleGuardProps) {
  const { user, loading, hasPermission } = useAuth();
  const { isModuleEnabled } = useModules();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[400px] w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth/login" replace state={{ from: location }} />;

  const mayViewModule = user.role === 'admin' || hasPermission(modulePermission(moduleKey));

  if (roles.includes(user.role) && isModuleEnabled(moduleKey) && mayViewModule) return <>{children}</>;

  return (
    <div className="mx-auto flex min-h-[400px] max-w-lg flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <LockKeyhole className="h-6 w-6" />
      </div>
      <h1 className="text-xl font-bold text-foreground">Access restricted</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This area is not available for your role or is currently disabled by your institution.
      </p>
      <Link
        to="/app/dashboard"
        className="mt-5 inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
      >
        Return to dashboard
      </Link>
    </div>
  );
}
