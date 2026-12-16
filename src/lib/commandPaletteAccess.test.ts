import { describe, expect, it } from 'vitest';
import type { AuthUser } from '@/types';
import { canAccessPaletteModule } from './commandPaletteAccess';

const admin: AuthUser = {
  id: 'admin',
  email: 'admin@example.test',
  role: 'admin',
  full_name: 'Admin',
  permissions: [],
  enabled_modules: ['students', 'teachers'],
};

const teacher: AuthUser = {
  id: 'teacher',
  email: 'teacher@example.test',
  role: 'teacher',
  full_name: 'Teacher',
  permissions: ['module.students.view'],
  enabled_modules: ['students'],
};

const parent: AuthUser = {
  id: 'parent',
  email: 'parent@example.test',
  role: 'parent',
  full_name: 'Parent',
  permissions: [],
  enabled_modules: [],
};

describe('command palette access', () => {
  it('allows an admin to access an enabled module', () => {
    expect(canAccessPaletteModule(admin, 'students', ['admin'], true)).toBe(true);
  });

  it('allows a teacher only when the role and view grant match', () => {
    expect(canAccessPaletteModule(teacher, 'students', ['admin', 'teacher'], true)).toBe(true);
    expect(canAccessPaletteModule(teacher, 'teachers', ['admin'], true)).toBe(false);
    expect(canAccessPaletteModule(teacher, 'attendance', ['admin', 'teacher'], true)).toBe(false);
  });

  it('denies parent access to staff and student directories', () => {
    expect(canAccessPaletteModule(parent, 'students', ['admin', 'teacher'], true)).toBe(false);
    expect(canAccessPaletteModule(parent, 'teachers', ['admin'], true)).toBe(false);
  });

  it('keeps the parent dashboard available as the sole parent destination', () => {
    expect(canAccessPaletteModule(parent, 'dashboard', ['admin', 'teacher', 'parent'], true)).toBe(true);
    expect(canAccessPaletteModule(parent, 'dashboard', ['admin', 'teacher'], true)).toBe(false);
  });

  it('denies access when the module is disabled', () => {
    expect(canAccessPaletteModule(admin, 'students', ['admin'], false)).toBe(false);
  });
});