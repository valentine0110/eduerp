import type { AuthUser, ModuleKey, UserRole } from '@/types';
import { modulePermission, userHasPermission } from '@/lib/permissions';

export function canAccessPaletteModule(
  user: AuthUser | null,
  moduleKey: ModuleKey,
  allowedRoles: UserRole[],
  isModuleEnabled: boolean,
): boolean {
  if (!user || !allowedRoles.includes(user.role)) return false;
  if (user.role === 'parent' && moduleKey === 'dashboard') return true;
  return Boolean(
    isModuleEnabled &&
    userHasPermission(user, modulePermission(moduleKey)),
  );
}