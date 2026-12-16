import type { AuthUser, ModuleKey } from '@/types';

export const PERMISSION_ACTIONS = ['view', 'create', 'update', 'delete', 'approve', 'manage'] as const;
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type PermissionDefinition = {
  key: string;
  module: ModuleKey;
  action: PermissionAction;
  label: string;
  description: string;
};

const moduleLabels: Record<ModuleKey, string> = {
  dashboard: 'Dashboard',
  students: 'Student directory',
  teachers: 'Faculty & staff',
  classes: 'Classes',
  sections: 'Sections',
  subjects: 'Subjects',
  academic_years: 'Academic years',
  enrollment: 'Student enrolment',
  attendance: 'Attendance',
  tests: 'Class tests',
  exams: 'Examinations',
  marks: 'Marks entry',
  results: 'Results & records',
  homework: 'Homework',
  notices: 'Notices',
  fees: 'Fees & invoicing',
  timetable: 'Timetable',
  study_materials: 'Study materials',
  documents: 'Documents',
  certificates: 'Certificates',
  admissions: 'Admissions',
  library: 'Library',
  transport: 'Transport',
  staff_leave: 'Staff leave',
  messaging: 'Messaging',
  reports: 'Reports',
  settings: 'Institution settings',
};

const actionLabels: Record<PermissionAction, string> = {
  view: 'View',
  create: 'Create',
  update: 'Edit',
  delete: 'Delete',
  approve: 'Approve',
  manage: 'Full control',
};

export const modulePermission = (module: ModuleKey, action: PermissionAction = 'view') =>
  `module.${module}.${action}`;

/** A complete action matrix that an administrator can assign per staff account. */
export const PERMISSION_CATALOG: PermissionDefinition[] = (Object.keys(moduleLabels) as ModuleKey[]).flatMap((module) =>
  PERMISSION_ACTIONS.map((action) => ({
    key: modulePermission(module, action),
    module,
    action,
    label: `${actionLabels[action]} ${moduleLabels[module]}`,
    description: action === 'manage'
      ? `Full administrative control of ${moduleLabels[module].toLowerCase()}.`
      : `${actionLabels[action]} ${moduleLabels[module].toLowerCase()} records.`,
  })),
);

/** Sensible baseline for the local faculty demo. Live accounts receive only what an admin assigns. */
export const DEFAULT_DEMO_TEACHER_PERMISSIONS = [
  modulePermission('dashboard'),
  modulePermission('students'),
  modulePermission('classes'),
  modulePermission('subjects'),
  modulePermission('attendance'),
  modulePermission('attendance', 'create'),
  modulePermission('attendance', 'update'),
  modulePermission('homework'),
  modulePermission('homework', 'create'),
  modulePermission('homework', 'update'),
  modulePermission('tests'),
  modulePermission('tests', 'create'),
  modulePermission('tests', 'update'),
  modulePermission('exams'),
  modulePermission('marks'),
  modulePermission('marks', 'create'),
  modulePermission('marks', 'update'),
  modulePermission('results'),
  modulePermission('timetable'),
  modulePermission('study_materials'),
  modulePermission('study_materials', 'create'),
  modulePermission('library'),
  modulePermission('staff_leave'),
  modulePermission('staff_leave', 'create'),
  'attendance.mark',
  'homework.manage',
  'tests.manage',
  'materials.upload',
  'marks.entry',
];

export function userHasPermission(user: AuthUser | null | undefined, permission: string): boolean {
  return Boolean(user && (user.role === 'admin' || user.permissions.includes('all') || user.permissions.includes(permission)));
}
