import { validateWeek, schoolWeek, scheduleError } from '@/lib/schoolWeek';
import { isSupabaseConfigured } from '@/lib/supabase';
import { schoolStore } from './persistence/schoolStore';
import * as fixtures from './mockData';
const {
  INITIAL_SETTINGS,
  INITIAL_MODULES,
  INITIAL_YEARS,
  INITIAL_TEACHERS,
  INITIAL_CLASSES,
  INITIAL_SECTIONS,
  INITIAL_SUBJECTS,
  INITIAL_PARENTS,
  INITIAL_STUDENTS,
  INITIAL_PARENT_STUDENTS,
  INITIAL_ENROLLMENTS,
  INITIAL_ATTENDANCE,
  INITIAL_HOMEWORK,
  INITIAL_TESTS,
  INITIAL_EXAMS,
  INITIAL_FEE_CATEGORIES,
  INITIAL_FEE_STRUCTURES,
  INITIAL_STUDENT_FEES,
  INITIAL_PAYMENTS,
  INITIAL_RECEIPTS,
  INITIAL_NOTICES,
  INITIAL_TIMETABLE,
  INITIAL_MATERIALS,
  INITIAL_CERTIFICATES,
  INITIAL_ADMISSIONS,
  INITIAL_BOOKS,
  INITIAL_TRANSACTIONS,
  INITIAL_VEHICLES,
  INITIAL_ROUTES,
  INITIAL_STOPS,
  INITIAL_TRANSPORT_ALLOC,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_AUDIT_LOGS,
  INITIAL_DOCUMENTS,
  INITIAL_HOMEWORK_SUBMISSIONS,
  INITIAL_TEST_RESULTS,
  INITIAL_EXAM_SUBJECTS,
  INITIAL_EXAM_RESULTS,
  INITIAL_GRADES,
  INITIAL_CLASS_NOTES,
} = import.meta.env.DEV ? fixtures : {} as typeof fixtures;
import type {
  SchoolSettings,
  SchoolModule,
  ModuleKey,
  AcademicYear,
  ClassRecord,
  SectionRecord,
  SubjectRecord,
  StudentRecord,
  ParentRecord,
  TeacherRecord,
  EnrollmentRecord,
  AttendanceRecord,
  HomeworkRecord,
  TestRecord,
  ExamRecord,
  NoticeRecord,
  FeeCategory,
  FeeStructure,
  StudentFee,
  Payment,
  Receipt,
  BookRecord,
  LibraryTransaction,
  VehicleRecord,
  RouteRecord,
  StopRecord,
  StudentTransport,
  LeaveRequestRecord,
  AuditLogRecord,
  CertificateRecord,
  AdmissionRecord,
  TimetableEntry,
  PeriodDefinition,
  StudyMaterialRecord,
  DocumentRecord,
  HomeworkSubmission,
  TestResultRecord,
  ExamSubjectRecord,
  ExamResultRecord,
  GradeConfig,
  ClassSubjectNote,
  StudentAcademicSummary,
  LeaderboardEntry,
  UserRole,
} from '@/types';

type AuthorizationContext = {
  id: string;
  role: UserRole;
  permissions: string[];
};

type ProtectedAction = {
  module: ModuleKey;
  action: 'create' | 'update' | 'delete' | 'approve' | 'manage';
};

// ==========================================
// SANITIZATION & VALIDATION HELPERS
// ==========================================

export function sanitizeString(val?: string | null): string {
  if (typeof val !== 'string') return '';
  return val
    .trim()
    .replace(/[<>]/g, ''); // Basic XSS prevention by stripping angle brackets
}

export function sanitizeEmail(email?: string | null): string {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

export function sanitizePhone(phone?: string | null): string {
  if (typeof phone !== 'string') return '';
  return phone.trim().replace(/[^\d+()\s-]/g, '');
}

export function isValidEmail(email?: string | null): boolean {
  if (!email) return true; // Optional email
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function isValidPhone(phone?: string | null): boolean {
  if (!phone) return true; // Optional phone
  const phoneRegex = /^\+?\d{7,15}$/;
  return phoneRegex.test(phone.replace(/[()\s-]/g, ''));
}

// ==========================================
// LOCALSTORAGE SAFETY HELPERS
// ==========================================

function getStorage<T>(key: string, initial: T): T {
  if (isSupabaseConfigured) return schoolStore.read(key, initial);
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return initial;
    }
    const item = localStorage.getItem(`erp_${key}`);
    if (!item) return initial;
    const parsed = JSON.parse(item);
    if (Array.isArray(initial) && !Array.isArray(parsed)) {
      return initial;
    }
    return parsed as T;
  } catch (error) {
    console.warn(`Failed to load storage for key "erp_${key}", falling back to initial data:`, error);
    return initial;
  }
}

function setStorage<T>(key: string, value: T): void {
  if (isSupabaseConfigured) { schoolStore.write(key, value); return; }
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    localStorage.setItem(`erp_${key}`, JSON.stringify(value));
    window.dispatchEvent(new Event('erp-data-change'));
  } catch (error) {
    console.warn(`Failed to save storage for key "erp_${key}":`, error);
    if (error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22)) {
      console.error('LocalStorage quota exceeded! Unable to persist data.');
      throw new Error('Storage quota exceeded. Please clear old logs or data.');
    }
  }
}

// ==========================================
// DATASERVICE CLASS
// ==========================================

class DataService {
  private authorizationContext: AuthorizationContext | null = null;

  /**
   * The browser demo layer is not a security boundary, but this prevents UI
   * paths from silently ignoring the staff action matrix while the server data
   * migration is completed. Production enforcement remains Supabase RLS.
   */
  setAuthorizationContext(context: AuthorizationContext | null): void {
    this.authorizationContext = context;
  }

  assertOperation(operation: ProtectedAction): void {
    const actor = this.authorizationContext;
    // Unit tests and isolated data helpers deliberately run without a session.
    if (!actor || actor.role === 'admin' || actor.permissions.includes('all')) return;

    const exactKey = `module.${operation.module}.${operation.action}`;
    const manageKey = `module.${operation.module}.manage`;
    if (actor.permissions.includes(exactKey) || actor.permissions.includes(manageKey)) return;

    throw new Error(`Access denied: your account cannot ${operation.action} records in ${operation.module}.`);
  }

  // Settings
  getSettings(): SchoolSettings {
    try {
      const settings = getStorage<SchoolSettings>('settings', INITIAL_SETTINGS);
      return isSupabaseConfigured ? settings : settings ? { ...INITIAL_SETTINGS, ...settings } : INITIAL_SETTINGS;
    } catch (error) {
      console.warn('Error loading settings, using defaults:', error);
      return INITIAL_SETTINGS;
    }
  }

  updateSettings(data: Partial<SchoolSettings>): SchoolSettings {
    if (!data || typeof data !== 'object') {
      throw new Error('Invalid settings update data');
    }
    const current = this.getSettings();
    const sanitizedData: Partial<SchoolSettings> = { ...data };
    if (sanitizedData.working_days !== undefined) {
      sanitizedData.working_days = validateWeek(sanitizedData.working_days ?? []);
    }
    if (sanitizedData.name) sanitizedData.name = sanitizeString(sanitizedData.name);
    if (sanitizedData.email) {
      const cleanEmail = sanitizeEmail(sanitizedData.email);
      if (!isValidEmail(cleanEmail)) throw new Error('Invalid school email format');
      sanitizedData.email = cleanEmail;
    }
    if (sanitizedData.phone) {
      const cleanPhone = sanitizePhone(sanitizedData.phone);
      if (!isValidPhone(cleanPhone)) throw new Error('Invalid school phone format');
      sanitizedData.phone = cleanPhone;
    }

    const updated: SchoolSettings = {
      ...current,
      ...sanitizedData,
      updated_at: new Date().toISOString(),
    };
    setStorage('settings', updated);
    this.logAudit('UPDATE', 'settings', current.id, sanitizedData);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('erp-school-settings-change'));
    }
    return updated;
  }

  // Modules
  getModules(): SchoolModule[] {
    const modules = getStorage<SchoolModule[]>('modules', INITIAL_MODULES);
    const list = Array.isArray(modules) ? modules : INITIAL_MODULES;
    return list.filter((m) => (m.module_key as string) !== 'parents');
  }

  toggleModule(moduleKey: ModuleKey, enable: boolean): { success: boolean; message?: string } {
    if (!moduleKey) {
      return { success: false, message: 'Module key is required' };
    }
    const modules = this.getModules();
    const target = modules.find((m) => m.module_key === moduleKey);
    if (!target) return { success: false, message: 'Module not found' };
    if (target.is_core) return { success: false, message: 'Core modules cannot be disabled' };

    if (!enable) {
      const dependent = modules.find(
        (m) => m.is_enabled && m.dependencies && m.dependencies.includes(moduleKey)
      );
      if (dependent) {
        return {
          success: false,
          message: `Cannot disable ${target.name} because active module "${dependent.name}" depends on it.`,
        };
      }
    }

    const updated = modules.map((m) => (m.module_key === moduleKey ? { ...m, is_enabled: enable } : m));
    setStorage('modules', updated);
    this.logAudit('TOGGLE_MODULE', 'module', moduleKey, { is_enabled: enable });
    return { success: true };
  }

  // Academic Years
  getAcademicYears(): AcademicYear[] {
    const years = getStorage<AcademicYear[]>('academic_years', INITIAL_YEARS);
    return Array.isArray(years) ? years : INITIAL_YEARS;
  }

  createAcademicYear(year: Omit<AcademicYear, 'id' | 'created_at'>): AcademicYear {
    if (!year || !year.name) {
      throw new Error('Academic year name is required');
    }
    const years = this.getAcademicYears();
    const cleanName = sanitizeString(year.name);
    const newYear: AcademicYear = {
      ...year,
      name: cleanName,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    let updatedYears = years;
    if (newYear.is_current) {
      updatedYears = years.map((y) => ({ ...y, is_current: false }));
    }
    const updated = [newYear, ...updatedYears];
    setStorage('academic_years', updated);
    this.logAudit('CREATE', 'academic_year', newYear.id, { name: cleanName });
    return newYear;
  }

  setCurrentAcademicYear(id: string): void {
    if (!id) return;
    const years = this.getAcademicYears().map((y) => ({
      ...y,
      is_current: y.id === id,
    }));
    setStorage('academic_years', years);
    this.logAudit('SET_CURRENT_YEAR', 'academic_year', id, {});
  }

  updateAcademicYear(id: string, updates: Partial<AcademicYear>): AcademicYear | null {
    if (!id) return null;
    const years = this.getAcademicYears();
    const idx = years.findIndex((y) => y.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<AcademicYear> = { ...updates };
    if (sanitizedUpdates.name) sanitizedUpdates.name = sanitizeString(sanitizedUpdates.name);

    let updatedYears = [...years];
    if (sanitizedUpdates.is_current) {
      updatedYears = updatedYears.map((y) => ({ ...y, is_current: false }));
    }
    updatedYears[idx] = { ...updatedYears[idx], ...sanitizedUpdates };
    setStorage('academic_years', updatedYears);
    this.logAudit('UPDATE', 'academic_year', id, sanitizedUpdates);
    return updatedYears[idx];
  }

  deleteAcademicYear(id: string): { success: boolean; message?: string } {
    if (!id) return { success: false, message: 'Invalid ID' };
    const years = this.getAcademicYears();
    const target = years.find((y) => y.id === id);
    if (!target) return { success: false, message: 'Academic year not found' };
    if (target.is_current) {
      return { success: false, message: 'Cannot delete the currently active academic year. Switch active year first.' };
    }
    const filtered = years.filter((y) => y.id !== id);
    setStorage('academic_years', filtered);
    this.logAudit('DELETE', 'academic_year', id, {});
    return { success: true };
  }

  // System Database Backup, Restore & Reset
  exportDatabase(): string {
    if (isSupabaseConfigured) return schoolStore.exportSnapshot();
    const keys = [
      'settings', 'modules', 'academic_years', 'teachers', 'classes', 'sections',
      'subjects', 'students', 'enrollments', 'attendance', 'homework', 'homework_submissions',
      'tests', 'test_results', 'exams', 'exam_results', 'exam_subjects', 'grades',
      'fee_categories', 'fee_structures', 'student_fees', 'payments', 'receipts',
      'notices', 'timetable', 'period_schedule', 'class_notes', 'materials',
      'documents', 'certificates', 'admissions', 'books', 'library_transactions',
      'vehicles', 'routes', 'stops', 'leave_requests', 'audit_logs'
    ];
    const data: Record<string, unknown> = {
      _export_version: '2.0',
      _export_date: new Date().toISOString(),
      _institution: this.getSettings().name || 'EduERP Academy',
    };
    keys.forEach((k) => {
      try {
        const item = typeof window !== 'undefined' ? localStorage.getItem(`erp_${k}`) : null;
        if (item) {
          data[k] = JSON.parse(item);
        }
      } catch (e) {
        console.warn(`Export failed for key erp_${k}:`, e);
      }
    });
    return JSON.stringify(data, null, 2);
  }

  importDatabase(jsonString: string): { success: boolean; message?: string } {
    if (isSupabaseConfigured) throw new Error('Server databases are managed by your service provider. Browser backup restore/reset is available only in local preview.');
    try {
      if (!jsonString || typeof jsonString !== 'string') {
        return { success: false, message: 'Invalid or empty backup data file.' };
      }
      const parsed = JSON.parse(jsonString);
      if (typeof parsed !== 'object' || parsed === null) {
        return { success: false, message: 'Backup file does not contain valid JSON data.' };
      }

      const keys = [
        'settings', 'modules', 'academic_years', 'teachers', 'classes', 'sections',
        'subjects', 'students', 'enrollments', 'attendance', 'homework', 'homework_submissions',
        'tests', 'test_results', 'exams', 'exam_results', 'exam_subjects', 'grades',
        'fee_categories', 'fee_structures', 'student_fees', 'payments', 'receipts',
        'notices', 'timetable', 'period_schedule', 'class_notes', 'materials',
        'documents', 'certificates', 'admissions', 'books', 'library_transactions',
        'vehicles', 'routes', 'stops', 'leave_requests', 'audit_logs'
      ];

      let importedCount = 0;
      keys.forEach((k) => {
        if (parsed[k] !== undefined && parsed[k] !== null) {
          try {
            if (typeof window !== 'undefined') {
              localStorage.setItem(`erp_${k}`, JSON.stringify(parsed[k]));
              importedCount++;
            }
          } catch (e) {
            console.warn(`Failed to import key erp_${k}:`, e);
          }
        }
      });

      this.logAudit('IMPORT_DATABASE', 'system', 'all', { keys_imported: importedCount });
      return { success: true, message: `Successfully restored ${importedCount} data collections.` };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Failed to parse and import backup file.' };
    }
  }

  resetDatabaseToDefaults(): void {
    if (isSupabaseConfigured) throw new Error('Server databases are managed by your service provider. Browser backup restore/reset is available only in local preview.');
    if (typeof window === 'undefined') return;
    const keys = [
      'settings', 'modules', 'academic_years', 'teachers', 'classes', 'sections',
      'subjects', 'students', 'enrollments', 'attendance', 'homework', 'homework_submissions',
      'tests', 'test_results', 'exams', 'exam_results', 'exam_subjects', 'grades',
      'fee_categories', 'fee_structures', 'student_fees', 'payments', 'receipts',
      'notices', 'timetable', 'period_schedule', 'class_notes', 'materials',
      'documents', 'certificates', 'admissions', 'books', 'library_transactions',
      'vehicles', 'routes', 'stops', 'leave_requests', 'audit_logs'
    ];
    keys.forEach((k) => localStorage.removeItem(`erp_${k}`));
    this.logAudit('RESET_DATABASE', 'system', 'defaults', {});
  }

  initializeBlankInstitution(institutionName?: string): void {
    if (isSupabaseConfigured) throw new Error('Server databases are managed by your service provider. Browser backup restore/reset is available only in local preview.');
    if (typeof window === 'undefined') return;
    const name = institutionName ? sanitizeString(institutionName) : 'New Educational Institution';
    const cleanSettings: SchoolSettings = {
      ...INITIAL_SETTINGS,
      name,
      motto: 'Knowledge, Integrity, Excellence',
      school_code: 'SCH-01',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    localStorage.setItem('erp_settings', JSON.stringify(cleanSettings));
    localStorage.setItem('erp_students', JSON.stringify([]));
    localStorage.setItem('erp_enrollments', JSON.stringify([]));
    localStorage.setItem('erp_attendance', JSON.stringify([]));
    localStorage.setItem('erp_homework', JSON.stringify([]));
    localStorage.setItem('erp_homework_submissions', JSON.stringify([]));
    localStorage.setItem('erp_tests', JSON.stringify([]));
    localStorage.setItem('erp_test_results', JSON.stringify([]));
    localStorage.setItem('erp_exams', JSON.stringify([]));
    localStorage.setItem('erp_exam_results', JSON.stringify([]));
    localStorage.setItem('erp_student_fees', JSON.stringify([]));
    localStorage.setItem('erp_payments', JSON.stringify([]));
    localStorage.setItem('erp_receipts', JSON.stringify([]));
    localStorage.setItem('erp_timetable', JSON.stringify([]));
    localStorage.setItem('erp_class_notes', JSON.stringify([]));
    localStorage.setItem('erp_materials', JSON.stringify([]));
    localStorage.setItem('erp_notices', JSON.stringify([]));
    this.logAudit('INITIALIZE_BLANK_INSTITUTION', 'system', 'institution', { name });
  }

  // Classes & Sections
  getClasses(): ClassRecord[] {
    const classes = getStorage<ClassRecord[]>('classes', INITIAL_CLASSES);
    const teachers = this.getTeachers();
    const sections = getStorage<SectionRecord[]>('sections', INITIAL_SECTION_FALLBACK());
    const enrollments = getStorage<EnrollmentRecord[]>('enrollments', INITIAL_ENROLLMENTS);

    const safeClasses = Array.isArray(classes) ? classes : INITIAL_CLASSES;
    const safeSections = Array.isArray(sections) ? sections : [];
    const safeEnrollments = Array.isArray(enrollments) ? enrollments : [];

    return safeClasses.map((c) => ({
      ...c,
      class_teacher: teachers.find((t) => t.id === c.class_teacher_id),
      sections: safeSections.filter((s) => s.class_id === c.id),
      _count: {
        sections: safeSections.filter((s) => s.class_id === c.id).length,
        enrollments: safeEnrollments.filter((e) => e.class_id === c.id && e.status === 'active').length,
      },
    }));
  }

  createClass(data: { name: string; code?: string; academic_year_id: string; class_teacher_id?: string; description?: string }): ClassRecord {
    if (!data || !data.name || !data.academic_year_id) {
      throw new Error('Class name and academic year ID are required');
    }
    const classes = getStorage<ClassRecord[]>('classes', INITIAL_CLASSES);
    const safeClasses = Array.isArray(classes) ? classes : INITIAL_CLASSES;
    const cleanName = sanitizeString(data.name);
    const cleanCode = data.code ? sanitizeString(data.code) : null;
    const cleanDesc = data.description ? sanitizeString(data.description) : null;

    const newClass: ClassRecord = {
      id: crypto.randomUUID(),
      name: cleanName,
      code: cleanCode,
      display_order: safeClasses.length + 1,
      academic_year_id: data.academic_year_id,
      class_teacher_id: data.class_teacher_id || null,
      description: cleanDesc,
      status: 'active',
      created_at: new Date().toISOString(),
    };
    const updated = [...safeClasses, newClass];
    setStorage('classes', updated);
    this.logAudit('CREATE', 'class', newClass.id, { name: cleanName });
    return newClass;
  }

  updateClass(id: string, updates: Partial<ClassRecord>): ClassRecord | null {
    if (!id) return null;
    const classes = getStorage<ClassRecord[]>('classes', INITIAL_CLASSES);
    const safeClasses = Array.isArray(classes) ? classes : INITIAL_CLASSES;
    const idx = safeClasses.findIndex((c) => c.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<ClassRecord> = { ...updates };
    if (sanitizedUpdates.name) sanitizedUpdates.name = sanitizeString(sanitizedUpdates.name);
    if (sanitizedUpdates.code) sanitizedUpdates.code = sanitizeString(sanitizedUpdates.code);
    if (sanitizedUpdates.description) sanitizedUpdates.description = sanitizeString(sanitizedUpdates.description);

    safeClasses[idx] = { ...safeClasses[idx], ...sanitizedUpdates };
    setStorage('classes', safeClasses);
    this.logAudit('UPDATE', 'class', id, sanitizedUpdates);
    return safeClasses[idx];
  }

  deleteClass(id: string): void {
    if (!id) return;
    const classes = getStorage<ClassRecord[]>('classes', INITIAL_CLASSES);
    const safeClasses = Array.isArray(classes) ? classes : INITIAL_CLASSES;
    const filtered = safeClasses.filter((c) => c.id !== id);
    setStorage('classes', filtered);
    this.logAudit('DELETE', 'class', id, {});
  }

  getSections(): SectionRecord[] {
    const sections = getStorage<SectionRecord[]>('sections', INITIAL_SECTIONS);
    const classes = getStorage<ClassRecord[]>('classes', INITIAL_CLASSES);
    const teachers = this.getTeachers();

    const safeSections = Array.isArray(sections) ? sections : INITIAL_SECTIONS;
    const safeClasses = Array.isArray(classes) ? classes : INITIAL_CLASSES;

    return safeSections.map((s) => ({
      ...s,
      class: safeClasses.find((c) => c.id === s.class_id),
      class_teacher: teachers.find((t) => t.id === s.class_teacher_id),
    }));
  }

  createSection(data: { class_id: string; name: string; room?: string; capacity?: number; class_teacher_id?: string }): SectionRecord {
    if (!data || !data.class_id || !data.name) {
      throw new Error('Class ID and section name are required');
    }
    const sections = getStorage<SectionRecord[]>('sections', INITIAL_SECTIONS);
    const safeSections = Array.isArray(sections) ? sections : INITIAL_SECTIONS;
    const cleanName = sanitizeString(data.name);
    const cleanRoom = data.room ? sanitizeString(data.room) : null;
    const capacity = typeof data.capacity === 'number' && data.capacity > 0 ? data.capacity : 40;

    const newSection: SectionRecord = {
      id: crypto.randomUUID(),
      class_id: data.class_id,
      name: cleanName,
      code: cleanName,
      room: cleanRoom,
      capacity,
      class_teacher_id: data.class_teacher_id || null,
      status: 'active',
      created_at: new Date().toISOString(),
    };
    const updated = [...safeSections, newSection];
    setStorage('sections', updated);
    this.logAudit('CREATE', 'section', newSection.id, { name: cleanName, class_id: data.class_id });
    return newSection;
  }

  updateSection(id: string, updates: Partial<SectionRecord>): SectionRecord | null {
    if (!id) return null;
    const sections = getStorage<SectionRecord[]>('sections', INITIAL_SECTIONS);
    const safeSections = Array.isArray(sections) ? sections : INITIAL_SECTIONS;
    const idx = safeSections.findIndex((s) => s.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<SectionRecord> = { ...updates };
    if (sanitizedUpdates.name) sanitizedUpdates.name = sanitizeString(sanitizedUpdates.name);
    if (sanitizedUpdates.room) sanitizedUpdates.room = sanitizeString(sanitizedUpdates.room);

    safeSections[idx] = { ...safeSections[idx], ...sanitizedUpdates };
    setStorage('sections', safeSections);
    this.logAudit('UPDATE', 'section', id, sanitizedUpdates);
    return safeSections[idx];
  }

  deleteSection(id: string): void {
    if (!id) return;
    const sections = getStorage<SectionRecord[]>('sections', INITIAL_SECTIONS);
    const safeSections = Array.isArray(sections) ? sections : INITIAL_SECTIONS;
    const filtered = safeSections.filter((s) => s.id !== id);
    setStorage('sections', filtered);
    this.logAudit('DELETE', 'section', id, {});
  }

  // Subjects
  getSubjects(classId?: string): SubjectRecord[] {
    const subjects = getStorage<SubjectRecord[]>('subjects', INITIAL_SUBJECTS);
    const teachers = this.getTeachers();
    const classes = this.getClasses();

    const safeSubjects = Array.isArray(subjects) ? subjects : INITIAL_SUBJECTS;

    const mapped = safeSubjects.map((s) => ({
      ...s,
      teacher: teachers.find((t) => t.id === s.teacher_id),
      class: classes.find((c) => c.id === s.class_id),
    }));

    return classId ? mapped.filter((s) => s.class_id === classId) : mapped;
  }

  createSubject(data: Omit<SubjectRecord, 'id' | 'created_at'>): SubjectRecord {
    if (!data || !data.name || !data.class_id) {
      throw new Error('Subject name and class ID are required');
    }
    const subjects = getStorage<SubjectRecord[]>('subjects', INITIAL_SUBJECTS);
    const safeSubjects = Array.isArray(subjects) ? subjects : INITIAL_SUBJECTS;
    const cleanName = sanitizeString(data.name);
    const cleanCode = data.code ? sanitizeString(data.code) : null;

    const newSubject: SubjectRecord = {
      ...data,
      name: cleanName,
      code: cleanCode,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    const updated = [...safeSubjects, newSubject];
    setStorage('subjects', updated);
    this.logAudit('CREATE', 'subject', newSubject.id, { name: cleanName });
    return newSubject;
  }

  updateSubject(id: string, updates: Partial<SubjectRecord>): SubjectRecord | null {
    if (!id) return null;
    const subjects = getStorage<SubjectRecord[]>('subjects', INITIAL_SUBJECTS);
    const safeSubjects = Array.isArray(subjects) ? subjects : INITIAL_SUBJECTS;
    const idx = safeSubjects.findIndex((s) => s.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<SubjectRecord> = { ...updates };
    if (sanitizedUpdates.name) sanitizedUpdates.name = sanitizeString(sanitizedUpdates.name);
    if (sanitizedUpdates.code) sanitizedUpdates.code = sanitizeString(sanitizedUpdates.code);

    safeSubjects[idx] = { ...safeSubjects[idx], ...sanitizedUpdates };
    setStorage('subjects', safeSubjects);
    this.logAudit('UPDATE', 'subject', id, sanitizedUpdates);
    return safeSubjects[idx];
  }

  deleteSubject(id: string): void {
    if (!id) return;
    const subjects = getStorage<SubjectRecord[]>('subjects', INITIAL_SUBJECTS);
    const safeSubjects = Array.isArray(subjects) ? subjects : INITIAL_SUBJECTS;
    const filtered = safeSubjects.filter((s) => s.id !== id);
    setStorage('subjects', filtered);
    this.logAudit('DELETE', 'subject', id, {});
  }

  // Teacher Subject Assignment Authorization
  canTeacherEnterMarks(teacherId: string, classId: string, subjectId: string): boolean {
    if (!teacherId || !classId || !subjectId) return false;
    const subjects = this.getSubjects(classId);
    const subject = subjects.find((s) => s.id === subjectId);
    if (!subject) return false;
    return subject.teacher_id === teacherId;
  }

  // Class & Subject Notes
  getClassSubjectNotes(classId?: string, subjectId?: string): ClassSubjectNote[] {
    const notes = getStorage<ClassSubjectNote[]>('class_notes', INITIAL_CLASS_NOTES);
    const safeNotes = Array.isArray(notes) ? notes : INITIAL_CLASS_NOTES;
    let filtered = safeNotes;
    if (classId) {
      filtered = filtered.filter((n) => n.class_id === classId);
    }
    if (subjectId) {
      filtered = filtered.filter((n) => n.subject_id === subjectId);
    }
    return filtered;
  }

  createClassSubjectNote(data: Omit<ClassSubjectNote, 'id' | 'created_at'>): ClassSubjectNote {
    if (!data || !data.title || !data.class_id) {
      throw new Error('Note title and class ID are required');
    }
    const notes = getStorage<ClassSubjectNote[]>('class_notes', INITIAL_CLASS_NOTES);
    const safeNotes = Array.isArray(notes) ? notes : INITIAL_CLASS_NOTES;
    const cleanTitle = sanitizeString(data.title);
    const cleanContent = sanitizeString(data.content);

    const newNote: ClassSubjectNote = {
      ...data,
      title: cleanTitle,
      content: cleanContent,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setStorage('class_notes', [newNote, ...safeNotes]);
    this.logAudit('CREATE', 'class_note', newNote.id, { title: cleanTitle, class_id: newNote.class_id });
    return newNote;
  }

  deleteClassSubjectNote(id: string): void {
    if (!id) return;
    const notes = getStorage<ClassSubjectNote[]>('class_notes', INITIAL_CLASS_NOTES);
    const safeNotes = Array.isArray(notes) ? notes : INITIAL_CLASS_NOTES;
    setStorage('class_notes', safeNotes.filter((n) => n.id !== id));
    this.logAudit('DELETE', 'class_note', id, {});
  }

  // Teachers
  getTeachers(): TeacherRecord[] {
    const teachers = getStorage<TeacherRecord[]>('teachers', INITIAL_TEACHERS);
    return Array.isArray(teachers) ? teachers : INITIAL_TEACHERS;
  }

  createTeacher(teacher: Omit<TeacherRecord, 'id' | 'created_at' | 'employee_id'>): TeacherRecord {
    if (!teacher || !teacher.first_name || !teacher.last_name) {
      throw new Error('Teacher first name and last name are required');
    }
    if (teacher.email) {
      const cleanEmail = sanitizeEmail(teacher.email);
      if (!isValidEmail(cleanEmail)) throw new Error('Invalid teacher email format');
    }
    if (teacher.phone) {
      const cleanPhone = sanitizePhone(teacher.phone);
      if (!isValidPhone(cleanPhone)) throw new Error('Invalid teacher phone format');
    }

    const teachers = this.getTeachers();
    const cleanFirstName = sanitizeString(teacher.first_name);
    const cleanLastName = sanitizeString(teacher.last_name);

    const newTeacher: TeacherRecord = {
      ...teacher,
      first_name: cleanFirstName,
      last_name: cleanLastName,
      email: teacher.email ? sanitizeEmail(teacher.email) : null,
      phone: teacher.phone ? sanitizePhone(teacher.phone) : null,
      id: crypto.randomUUID(),
      employee_id: `EMP-${String(teachers.length + 1).padStart(2, '0')}`,
      created_at: new Date().toISOString(),
    };
    const updated = [...teachers, newTeacher];
    setStorage('teachers', updated);
    this.logAudit('CREATE', 'teacher', newTeacher.id, { name: `${cleanFirstName} ${cleanLastName}` });
    return newTeacher;
  }

  updateTeacher(id: string, updates: Partial<TeacherRecord>): TeacherRecord | null {
    if (!id) return null;
    const teachers = this.getTeachers();
    const idx = teachers.findIndex((t) => t.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<TeacherRecord> = { ...updates };
    if (sanitizedUpdates.first_name) sanitizedUpdates.first_name = sanitizeString(sanitizedUpdates.first_name);
    if (sanitizedUpdates.last_name) sanitizedUpdates.last_name = sanitizeString(sanitizedUpdates.last_name);
    if (sanitizedUpdates.email) {
      sanitizedUpdates.email = sanitizeEmail(sanitizedUpdates.email);
      if (!isValidEmail(sanitizedUpdates.email)) throw new Error('Invalid email format');
    }
    if (sanitizedUpdates.phone) {
      sanitizedUpdates.phone = sanitizePhone(sanitizedUpdates.phone);
      if (!isValidPhone(sanitizedUpdates.phone)) throw new Error('Invalid phone format');
    }

    teachers[idx] = { ...teachers[idx], ...sanitizedUpdates };
    setStorage('teachers', teachers);
    this.logAudit('UPDATE', 'teacher', id, sanitizedUpdates);
    return teachers[idx];
  }

  deleteTeacher(id: string): void {
    if (!id) return;
    const teachers = this.getTeachers().filter((t) => t.id !== id);
    setStorage('teachers', teachers);
    this.logAudit('DELETE', 'teacher', id, {});
  }

  // Students
  getStudents(search?: string, classId?: string): StudentRecord[] {
    const rawStudents = getStorage<StudentRecord[]>('students', INITIAL_STUDENTS);
    let students = Array.isArray(rawStudents) ? rawStudents : INITIAL_STUDENTS;
    const enrollments = this.getEnrollments();

    const active = new Map(enrollments.filter(e => e.status === 'active').map(e => [e.student_id, e]));
    students = students.map((s) => ({
      ...s,
      current_enrollment: active.get(s.id),
    }));

    if (search && typeof search === 'string') {
      const q = search.toLowerCase().trim();
      if (q) {
        students = students.filter(
          (s) =>
            s.full_name?.toLowerCase().includes(q) ||
            s.admission_number?.toLowerCase().includes(q) ||
            s.student_id?.toLowerCase().includes(q) ||
            s.roll_number?.toLowerCase().includes(q)
        );
      }
    }

    if (classId) {
      students = students.filter((s) => s.current_enrollment?.class_id === classId);
    }

    return students;
  }

  getStudentById(id: string): StudentRecord | null {
    if (!id) return null;
    const student = this.getStudents().find((s) => s.id === id);
    return student || null;
  }

  createStudent(
    studentData: Partial<Omit<StudentRecord, 'id' | 'created_at' | 'updated_at' | 'student_id' | 'full_name'>> & {
      first_name: string;
      last_name: string;
      admission_number: string;
      gender?: 'male' | 'female' | 'other';
    },
    enrollment?: { class_id: string; section_id?: string; academic_year_id: string },
    parentId?: string
  ): StudentRecord {
    if (!studentData || !studentData.first_name || !studentData.last_name || !studentData.admission_number) {
      throw new Error('First name, last name, and admission number are required');
    }

    const normalizedAdmission = sanitizeString(studentData.admission_number);
    if (!normalizedAdmission) {
      throw new Error('Admission number is required');
    }

    if (studentData.email) {
      const cleanEmail = sanitizeEmail(studentData.email);
      if (!isValidEmail(cleanEmail)) throw new Error('Invalid student email format');
    }
    if (studentData.phone) {
      const cleanPhone = sanitizePhone(studentData.phone);
      if (!isValidPhone(cleanPhone)) throw new Error('Invalid student phone format');
    }

    const students = getStorage<StudentRecord[]>('students', INITIAL_STUDENTS);
    const safeStudents = Array.isArray(students) ? students : INITIAL_STUDENTS;
    const duplicate = safeStudents.find(
      (s) => s.admission_number?.trim().toLowerCase() === normalizedAdmission.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`A student with admission number "${studentData.admission_number}" already exists`);
    }

    const student_id = 'STU-' + new Date().getFullYear() + '-' + crypto.randomUUID().slice(0, 8).toUpperCase();
    const cleanFirst = sanitizeString(studentData.first_name);
    const cleanMiddle = studentData.middle_name ? sanitizeString(studentData.middle_name) : null;
    const cleanLast = sanitizeString(studentData.last_name);
    const full_name = `${cleanFirst}${cleanMiddle ? ' ' + cleanMiddle : ''} ${cleanLast}`;

    const newStudent: StudentRecord = {
      id: crypto.randomUUID(),
      student_id,
      full_name,
      photo_url: studentData.photo_url || null,
      first_name: cleanFirst,
      middle_name: cleanMiddle,
      last_name: cleanLast,
      date_of_birth: studentData.date_of_birth || null,
      gender: studentData.gender || 'other',
      blood_group: studentData.blood_group ? sanitizeString(studentData.blood_group) : null,
      admission_number: normalizedAdmission,
      admission_date: studentData.admission_date || new Date().toISOString().slice(0, 10),
      roll_number: studentData.roll_number ? sanitizeString(studentData.roll_number) : null,
      nationality: studentData.nationality ? sanitizeString(studentData.nationality) : 'Indian',
      category: studentData.category ? sanitizeString(studentData.category) : null,
      religion: studentData.religion ? sanitizeString(studentData.religion) : null,
      father_name: studentData.father_name ? sanitizeString(studentData.father_name) : null,
      mother_name: studentData.mother_name ? sanitizeString(studentData.mother_name) : null,
      guardian_name: studentData.guardian_name ? sanitizeString(studentData.guardian_name) : null,
      father_phone: studentData.father_phone ? sanitizePhone(studentData.father_phone) : null,
      mother_phone: studentData.mother_phone ? sanitizePhone(studentData.mother_phone) : null,
      guardian_phone: studentData.guardian_phone ? sanitizePhone(studentData.guardian_phone) : null,
      father_email: studentData.father_email ? sanitizeEmail(studentData.father_email) : null,
      mother_email: studentData.mother_email ? sanitizeEmail(studentData.mother_email) : null,
      guardian_email: studentData.guardian_email ? sanitizeEmail(studentData.guardian_email) : null,
      guardian_relationship: studentData.guardian_relationship ? sanitizeString(studentData.guardian_relationship) : null,
      primary_guardian: studentData.primary_guardian || null,
      emergency_contact: studentData.emergency_contact ? sanitizeString(studentData.emergency_contact) : null,
      emergency_contact_number: studentData.emergency_contact_number ? sanitizePhone(studentData.emergency_contact_number) : null,
      emergency_relationship: studentData.emergency_relationship ? sanitizeString(studentData.emergency_relationship) : null,
      phone: studentData.phone ? sanitizePhone(studentData.phone) : null,
      email: studentData.email ? sanitizeEmail(studentData.email) : null,
      address_line1: studentData.address_line1 ? sanitizeString(studentData.address_line1) : null,
      address_line2: studentData.address_line2 ? sanitizeString(studentData.address_line2) : null,
      village_town: studentData.village_town ? sanitizeString(studentData.village_town) : null,
      district: studentData.district ? sanitizeString(studentData.district) : null,
      state: studentData.state ? sanitizeString(studentData.state) : null,
      pin_code: studentData.pin_code ? sanitizeString(studentData.pin_code) : null,
      country: studentData.country ? sanitizeString(studentData.country) : 'India',
      medical_condition: studentData.medical_condition ? sanitizeString(studentData.medical_condition) : null,
      allergies: studentData.allergies ? sanitizeString(studentData.allergies) : null,
      medications: studentData.medications ? sanitizeString(studentData.medications) : null,
      doctor_name: studentData.doctor_name ? sanitizeString(studentData.doctor_name) : null,
      doctor_phone: studentData.doctor_phone ? sanitizePhone(studentData.doctor_phone) : null,
      government_id: studentData.government_id ? sanitizeString(studentData.government_id) : null,
      previous_school: studentData.previous_school ? sanitizeString(studentData.previous_school) : null,
      previous_class: studentData.previous_class ? sanitizeString(studentData.previous_class) : null,
      scholarship: studentData.scholarship ? sanitizeString(studentData.scholarship) : null,
      remarks: studentData.remarks ? sanitizeString(studentData.remarks) : null,
      status: studentData.status || 'active',
      elective_subject_ids: studentData.elective_subject_ids || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const updated = [newStudent, ...safeStudents];
    setStorage('students', updated);

    if (enrollment && enrollment.class_id && enrollment.academic_year_id) {
      try {
        this.createEnrollment({
          student_id: newStudent.id,
          academic_year_id: enrollment.academic_year_id,
          class_id: enrollment.class_id,
          section_id: enrollment.section_id || null,
          roll_number: newStudent.roll_number,
          admission_type: 'new',
          house: null,
          status: 'active',
        });
      } catch (err) {
        if (isSupabaseConfigured) throw err;
        console.warn('Failed to create initial enrollment for student:', err);
      }
    }

    if (parentId) {
      const links = getStorage<Array<{parent_id: string; student_id: string}>>('parent_students', INITIAL_PARENT_STUDENTS);
      setStorage('parent_students', [...links, { id: crypto.randomUUID(), parent_id: parentId, student_id: newStudent.id, relationship: 'Child' }]);
    }
    this.logAudit('CREATE', 'student', newStudent.id, { name: full_name, admission: normalizedAdmission });
    return newStudent;
  }

  updateStudent(id: string, updates: Partial<StudentRecord>): StudentRecord | null {
    if (!id) return null;
    const students = getStorage<StudentRecord[]>('students', INITIAL_STUDENTS);
    const safeStudents = Array.isArray(students) ? students : INITIAL_STUDENTS;
    const index = safeStudents.findIndex((s) => s.id === id);
    if (index === -1) return null;

    const current = safeStudents[index];
    const sanitizedUpdates: Partial<StudentRecord> = { ...updates };
    if (sanitizedUpdates.first_name) sanitizedUpdates.first_name = sanitizeString(sanitizedUpdates.first_name);
    if (sanitizedUpdates.middle_name) sanitizedUpdates.middle_name = sanitizeString(sanitizedUpdates.middle_name);
    if (sanitizedUpdates.last_name) sanitizedUpdates.last_name = sanitizeString(sanitizedUpdates.last_name);
    if (sanitizedUpdates.email) {
      sanitizedUpdates.email = sanitizeEmail(sanitizedUpdates.email);
      if (!isValidEmail(sanitizedUpdates.email)) throw new Error('Invalid email format');
    }
    if (sanitizedUpdates.phone) {
      sanitizedUpdates.phone = sanitizePhone(sanitizedUpdates.phone);
      if (!isValidPhone(sanitizedUpdates.phone)) throw new Error('Invalid phone format');
    }

    const full_name = sanitizedUpdates.first_name || sanitizedUpdates.last_name
      ? `${sanitizedUpdates.first_name || current.first_name}${sanitizedUpdates.middle_name || current.middle_name ? ' ' + (sanitizedUpdates.middle_name || current.middle_name) : ''} ${sanitizedUpdates.last_name || current.last_name}`
      : current.full_name;

    const updated: StudentRecord = {
      ...current,
      ...sanitizedUpdates,
      full_name,
      updated_at: new Date().toISOString(),
    };

    safeStudents[index] = updated;
    setStorage('students', safeStudents);
    this.logAudit('UPDATE', 'student', id, sanitizedUpdates);
    return updated;
  }

  deleteStudent(id: string): void {
    if (!id) return;
    const students = getStorage<StudentRecord[]>('students', INITIAL_STUDENTS);
    const safeStudents = Array.isArray(students) ? students : INITIAL_STUDENTS;
    const filtered = safeStudents.filter((s) => s.id !== id);
    setStorage('students', filtered);
    this.logAudit('DELETE', 'student', id, {});
  }

  // Parents
  getParents(): ParentRecord[] {
    const parents = getStorage<ParentRecord[]>('parents', INITIAL_PARENTS);
    const relationships = getStorage<{ parent_id: string; student_id: string; relationship?: string }[]>('parent_students', INITIAL_PARENT_STUDENTS);
    const allStudents = this.getStudents();

    const safeParents = Array.isArray(parents) ? parents : INITIAL_PARENTS;
    const safeRelations = Array.isArray(relationships) ? relationships : INITIAL_PARENT_STUDENTS;

    return safeParents.map((p) => {
      const childLinks = safeRelations.filter((r) => r.parent_id === p.id);
      const children = childLinks
        .map((l) => allStudents.find((s) => s.id === l.student_id))
        .filter(Boolean) as StudentRecord[];
      return { ...p, children };
    });
  }

  getParentByEmail(email: string): ParentRecord | null {
    if (!email) return null;
    const parents = this.getParents();
    const cleanEmail = sanitizeEmail(email);
    return parents.find((p) => p.email?.toLowerCase() === cleanEmail) || null;
  }

  createParent(parent: Omit<ParentRecord, 'id' | 'created_at'>, linkedStudentIds: string[] = []): ParentRecord {
    if (!parent || !parent.name) {
      throw new Error('Parent name is required');
    }
    if (parent.email) {
      const cleanEmail = sanitizeEmail(parent.email);
      if (!isValidEmail(cleanEmail)) throw new Error('Invalid parent email format');
    }
    if (parent.phone) {
      const cleanPhone = sanitizePhone(parent.phone);
      if (!isValidPhone(cleanPhone)) throw new Error('Invalid parent phone format');
    }

    const parents = getStorage<ParentRecord[]>('parents', INITIAL_PARENTS);
    const safeParents = Array.isArray(parents) ? parents : INITIAL_PARENTS;
    const cleanName = sanitizeString(parent.name);

    const newParent: ParentRecord = {
      ...parent,
      name: cleanName,
      email: parent.email ? sanitizeEmail(parent.email) : null,
      phone: parent.phone ? sanitizePhone(parent.phone) : null,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setStorage('parents', [...safeParents, newParent]);

    if (Array.isArray(linkedStudentIds) && linkedStudentIds.length > 0) {
      const relations = getStorage<{ parent_id: string; student_id: string; relationship?: string }[]>('parent_students', INITIAL_PARENT_STUDENTS);
      const safeRelations = Array.isArray(relations) ? relations : INITIAL_PARENT_STUDENTS;
      const newLinks = linkedStudentIds.map((sid) => ({
        parent_id: newParent.id,
        student_id: sid,
        relationship: 'Child',
      }));
      setStorage('parent_students', [...safeRelations, ...newLinks]);
    }

    this.logAudit('CREATE', 'parent', newParent.id, { name: cleanName });
    return newParent;
  }

  updateParent(id: string, updates: Partial<ParentRecord>, linkedStudentIds?: string[]): ParentRecord | null {
    if (!id) return null;
    const parents = getStorage<ParentRecord[]>('parents', INITIAL_PARENTS);
    const safeParents = Array.isArray(parents) ? parents : INITIAL_PARENTS;
    const idx = safeParents.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<ParentRecord> = { ...updates };
    if (sanitizedUpdates.name) sanitizedUpdates.name = sanitizeString(sanitizedUpdates.name);
    if (sanitizedUpdates.email) {
      sanitizedUpdates.email = sanitizeEmail(sanitizedUpdates.email);
      if (!isValidEmail(sanitizedUpdates.email)) throw new Error('Invalid email format');
    }
    if (sanitizedUpdates.phone) {
      sanitizedUpdates.phone = sanitizePhone(sanitizedUpdates.phone);
      if (!isValidPhone(sanitizedUpdates.phone)) throw new Error('Invalid phone format');
    }

    safeParents[idx] = { ...safeParents[idx], ...sanitizedUpdates };
    setStorage('parents', safeParents);

    if (linkedStudentIds !== undefined && Array.isArray(linkedStudentIds)) {
      let relations = getStorage<{ parent_id: string; student_id: string; relationship?: string }[]>('parent_students', INITIAL_PARENT_STUDENTS);
      let safeRelations = Array.isArray(relations) ? relations : INITIAL_PARENT_STUDENTS;
      safeRelations = safeRelations.filter((r) => r.parent_id !== id);
      const newLinks = linkedStudentIds.map((sid) => ({
        parent_id: id,
        student_id: sid,
        relationship: 'Child',
      }));
      setStorage('parent_students', [...safeRelations, ...newLinks]);
    }

    this.logAudit('UPDATE', 'parent', id, sanitizedUpdates);
    return safeParents[idx];
  }

  toggleParentPortal(id: string): ParentRecord | null {
    if (!id) return null;
    const parents = getStorage<ParentRecord[]>('parents', INITIAL_PARENTS);
    const safeParents = Array.isArray(parents) ? parents : INITIAL_PARENTS;
    const idx = safeParents.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const current = safeParents[idx].portal_status;
    safeParents[idx].portal_status = current === 'active' ? 'inactive' : 'active';
    setStorage('parents', safeParents);
    this.logAudit('TOGGLE_PORTAL', 'parent', id, { portal_status: safeParents[idx].portal_status });
    return safeParents[idx];
  }

  deleteParent(id: string): void {
    if (!id) return;
    const parents = getStorage<ParentRecord[]>('parents', INITIAL_PARENTS);
    const safeParents = Array.isArray(parents) ? parents : INITIAL_PARENTS;
    setStorage('parents', safeParents.filter((p) => p.id !== id));

    let relations = getStorage<{ parent_id: string; student_id: string; relationship?: string }[]>('parent_students', INITIAL_PARENT_STUDENTS);
    let safeRelations = Array.isArray(relations) ? relations : INITIAL_PARENT_STUDENTS;
    setStorage('parent_students', safeRelations.filter((r) => r.parent_id !== id));
    this.logAudit('DELETE', 'parent', id, {});
  }

  isStudentLinkedToParent(parentId: string, studentId: string): boolean {
    if (!parentId || !studentId) return false;
    const relationships = getStorage<{ parent_id: string; student_id: string }[]>('parent_students', INITIAL_PARENT_STUDENTS);
    const safeRelations = Array.isArray(relationships) ? relationships : INITIAL_PARENT_STUDENTS;
    return safeRelations.some((r) => r.parent_id === parentId && r.student_id === studentId);
  }

  getStudentFeesForParent(parentId: string, studentId: string): StudentFee[] {
    if (!parentId || !studentId) {
      throw new Error('Parent ID and Student ID are required');
    }
    if (!this.isStudentLinkedToParent(parentId, studentId)) {
      throw new Error(`Access Denied: Student ${studentId} is not linked to parent ${parentId}`);
    }
    return this.getStudentFees(studentId);
  }

  getStudentAttendanceForParent(parentId: string, studentId: string): AttendanceRecord[] {
    if (!parentId || !studentId) {
      throw new Error('Parent ID and Student ID are required');
    }
    if (!this.isStudentLinkedToParent(parentId, studentId)) {
      throw new Error(`Access Denied: Student ${studentId} is not linked to parent ${parentId}`);
    }
    return this.getAttendance({ student_id: studentId });
  }

  getStudentExamResultsForParent(parentId: string, studentId: string): ExamResultRecord[] {
    if (!parentId || !studentId) {
      throw new Error('Parent ID and Student ID are required');
    }
    if (!this.isStudentLinkedToParent(parentId, studentId)) {
      throw new Error(`Access Denied: Student ${studentId} is not linked to parent ${parentId}`);
    }
    const results = this.getExamResults();
    return Array.isArray(results) ? results.filter((r) => r.student_id === studentId) : [];
  }

  // Enrollments & Promotions
  getEnrollments(studentId?: string): EnrollmentRecord[] {
    const enrollments = getStorage<EnrollmentRecord[]>('enrollments', INITIAL_ENROLLMENTS);
    const classes = getStorage<ClassRecord[]>('classes', INITIAL_CLASSES);
    const sections = getStorage<SectionRecord[]>('sections', INITIAL_SECTIONS);
    const years = this.getAcademicYears();

    const safeEnrollments = Array.isArray(enrollments) ? enrollments : INITIAL_ENROLLMENTS;
    const safeClasses = Array.isArray(classes) ? classes : INITIAL_CLASSES;
    const safeSections = Array.isArray(sections) ? sections : INITIAL_SECTIONS;

    const mapped = safeEnrollments.map((e) => ({
      ...e,
      class: safeClasses.find((c) => c.id === e.class_id),
      section: safeSections.find((s) => s.id === e.section_id),
      academic_year: years.find((y) => y.id === e.academic_year_id),
    }));

    return studentId ? mapped.filter((e) => e.student_id === studentId) : mapped;
  }

  createEnrollment(enrollment: Omit<EnrollmentRecord, 'id' | 'created_at'>): EnrollmentRecord {
    if (!enrollment || !enrollment.student_id || !enrollment.class_id || !enrollment.academic_year_id) {
      throw new Error('Student ID, class ID, and academic year ID are required for enrollment');
    }
    const enrollments = getStorage<EnrollmentRecord[]>('enrollments', INITIAL_ENROLLMENTS);
    const safeEnrollments = Array.isArray(enrollments) ? enrollments : INITIAL_ENROLLMENTS;
    const newEnrollment: EnrollmentRecord = {
      ...enrollment,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setStorage('enrollments', [...safeEnrollments, newEnrollment]);
    this.logAudit('ENROLL', 'enrollment', newEnrollment.id, { student_id: enrollment.student_id, class_id: enrollment.class_id });
    return newEnrollment;
  }

  promoteStudents(studentIds: string[], targetClassId: string, targetSectionId: string, targetYearId: string): void {
    if (!Array.isArray(studentIds) || studentIds.length === 0 || !targetClassId || !targetYearId) {
      throw new Error('Valid student IDs, target class ID, and target year ID are required for promotion');
    }
    const enrollments = getStorage<EnrollmentRecord[]>('enrollments', INITIAL_ENROLLMENTS);
    const safeEnrollments = Array.isArray(enrollments) ? enrollments : INITIAL_ENROLLMENTS;

    const updated = safeEnrollments.map((e) => {
      if (studentIds.includes(e.student_id) && e.status === 'active') {
        return { ...e, status: 'promoted' as const };
      }
      return e;
    });

    studentIds.forEach((sid) => {
      updated.push({
        id: crypto.randomUUID(),
        student_id: sid,
        academic_year_id: targetYearId,
        class_id: targetClassId,
        section_id: targetSectionId || null,
        roll_number: null,
        admission_type: 'transfer',
        house: null,
        status: 'active',
        created_at: new Date().toISOString(),
      });
    });

    setStorage('enrollments', updated);
    this.logAudit('PROMOTE_STUDENTS', 'enrollment', targetClassId, { count: studentIds.length });
  }

  // Attendance
  getAttendance(filters?: { class_id?: string; section_id?: string; date?: string; student_id?: string }): AttendanceRecord[] {
    const rawAttendance = getStorage<AttendanceRecord[]>('attendance', INITIAL_ATTENDANCE);
    let attendance = Array.isArray(rawAttendance) ? rawAttendance : INITIAL_ATTENDANCE;
    const byStudent = new Map(this.getStudents().map(student => [student.id, student]));

    if (filters?.class_id) attendance = attendance.filter((a) => a.class_id === filters.class_id);
    if (filters?.section_id) attendance = attendance.filter((a) => a.section_id === filters.section_id);
    if (filters?.date) attendance = attendance.filter((a) => a.date === filters.date);
    if (filters?.student_id) attendance = attendance.filter((a) => a.student_id === filters.student_id);

    attendance = attendance.map((a) => ({
      ...a,
      student: byStudent.get(a.student_id),
    }));

    return attendance;
  }

  markAttendance(records: { student_id: string; class_id: string; section_id?: string; date: string; status: AttendanceRecord['status']; remarks?: string }[], marked_by: string): void {
    if (!Array.isArray(records) || records.length === 0) {
      throw new Error('Attendance records list is required');
    }
    const existing = getStorage<AttendanceRecord[]>('attendance', INITIAL_ATTENDANCE);
    const updated = Array.isArray(existing) ? [...existing] : [];

    const dailyIndex = new Map<string, number>();
    updated.forEach((entry, index) => {
      if (!entry.subject_id && entry.period == null) dailyIndex.set(entry.student_id + ':' + entry.date, index);
    });
    records.forEach((rec) => {
      if (!rec || !rec.student_id || !rec.date) return;
      const key = rec.student_id + ':' + rec.date;
      const idx = dailyIndex.get(key) ?? -1;
      const cleanRemarks = rec.remarks === undefined ? updated[idx]?.remarks ?? null : sanitizeString(rec.remarks) || null;
      if (idx < 0) dailyIndex.set(key, updated.length);
      const entry: AttendanceRecord = {
        id: idx >= 0 ? updated[idx].id : crypto.randomUUID(),
        student_id: rec.student_id,
        class_id: rec.class_id,
        section_id: rec.section_id || null,
        date: rec.date,
        status: rec.status,
        remarks: cleanRemarks,
        marked_by: marked_by || 'admin',
        created_at: new Date().toISOString(),
      };

      if (idx >= 0) {
        updated[idx] = entry;
      } else {
        updated.push(entry);
      }
    });

    setStorage('attendance', updated);
    this.logAudit('MARK_ATTENDANCE', 'attendance', records[0]?.class_id || '', { date: records[0]?.date, count: records.length });
  }

  // Homework
  getHomework(classId?: string): HomeworkRecord[] {
    const homework = getStorage<HomeworkRecord[]>('homework', INITIAL_HOMEWORK);
    const classes = this.getClasses();
    const subjects = this.getSubjects();

    const safeHomework = Array.isArray(homework) ? homework : INITIAL_HOMEWORK;

    const mapped = safeHomework.map((h) => ({
      ...h,
      class: classes.find((c) => c.id === h.class_id),
      subject: subjects.find((s) => s.id === h.subject_id),
    }));

    return classId ? mapped.filter((h) => h.class_id === classId) : mapped;
  }

  createHomework(hw: Omit<HomeworkRecord, 'id' | 'created_at'>): HomeworkRecord {
    if (!hw || !hw.title || !hw.class_id) {
      throw new Error('Homework title and class ID are required');
    }
    const homework = getStorage<HomeworkRecord[]>('homework', INITIAL_HOMEWORK);
    const safeHomework = Array.isArray(homework) ? homework : INITIAL_HOMEWORK;
    const cleanTitle = sanitizeString(hw.title);
    const cleanDesc = sanitizeString(hw.description);

    const newHw: HomeworkRecord = {
      ...hw,
      title: cleanTitle,
      description: cleanDesc,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setStorage('homework', [newHw, ...safeHomework]);
    this.logAudit('CREATE', 'homework', newHw.id, { title: cleanTitle });
    return newHw;
  }

  updateHomework(id: string, updates: Partial<HomeworkRecord>): HomeworkRecord | null {
    if (!id) return null;
    const list = getStorage<HomeworkRecord[]>('homework', INITIAL_HOMEWORK);
    const safeList = Array.isArray(list) ? list : INITIAL_HOMEWORK;
    const idx = safeList.findIndex((h) => h.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<HomeworkRecord> = { ...updates };
    if (sanitizedUpdates.title) sanitizedUpdates.title = sanitizeString(sanitizedUpdates.title);
    if (sanitizedUpdates.description) sanitizedUpdates.description = sanitizeString(sanitizedUpdates.description);

    safeList[idx] = { ...safeList[idx], ...sanitizedUpdates };
    setStorage('homework', safeList);
    this.logAudit('UPDATE', 'homework', id, sanitizedUpdates);
    return safeList[idx];
  }

  deleteHomework(id: string): void {
    if (!id) return;
    const list = getStorage<HomeworkRecord[]>('homework', INITIAL_HOMEWORK);
    const safeList = Array.isArray(list) ? list : INITIAL_HOMEWORK;
    setStorage('homework', safeList.filter((h) => h.id !== id));
    this.logAudit('DELETE', 'homework', id, {});
  }

  getHomeworkSubmissions(homeworkId?: string): HomeworkSubmission[] {
    const subs = getStorage<HomeworkSubmission[]>('homework_submissions', INITIAL_HOMEWORK_SUBMISSIONS);
    const byStudent = new Map(this.getStudents().map(student => [student.id, student]));
    const homeworkList = this.getHomework();

    const safeSubs = Array.isArray(subs) ? subs : INITIAL_HOMEWORK_SUBMISSIONS;

    const mapped = safeSubs.map((s) => ({
      ...s,
      student: byStudent.get(s.student_id),
      homework: homeworkList.find((h) => h.id === s.homework_id),
    }));
    return homeworkId ? mapped.filter((s) => s.homework_id === homeworkId) : mapped;
  }

  gradeHomeworkSubmission(submissionId: string, marks: number, feedback: string): HomeworkSubmission | null {
    if (!submissionId) return null;
    if (typeof marks !== 'number' || isNaN(marks) || marks < 0) {
      throw new Error('Valid marks are required');
    }
    const subs = getStorage<HomeworkSubmission[]>('homework_submissions', INITIAL_HOMEWORK_SUBMISSIONS);
    const safeSubs = Array.isArray(subs) ? subs : INITIAL_HOMEWORK_SUBMISSIONS;
    const idx = safeSubs.findIndex((s) => s.id === submissionId);
    if (idx === -1) return null;

    const cleanFeedback = sanitizeString(feedback);
    safeSubs[idx] = {
      ...safeSubs[idx],
      marks,
      feedback: cleanFeedback,
      status: 'reviewed',
      reviewed_at: new Date().toISOString(),
    };
    setStorage('homework_submissions', safeSubs);
    this.logAudit('GRADE_SUBMISSION', 'homework_submission', submissionId, { marks });
    return safeSubs[idx];
  }

  // Tests & Exams
  getTests(classId?: string): TestRecord[] {
    const tests = getStorage<TestRecord[]>('tests', INITIAL_TESTS);
    const classes = this.getClasses();
    const subjects = this.getSubjects();

    const safeTests = Array.isArray(tests) ? tests : INITIAL_TESTS;

    const mapped = safeTests.map((t) => ({
      ...t,
      class: classes.find((c) => c.id === t.class_id),
      subject: subjects.find((s) => s.id === t.subject_id),
    }));

    return classId ? mapped.filter((t) => t.class_id === classId) : mapped;
  }

  createTest(test: Omit<TestRecord, 'id' | 'created_at'>): TestRecord {
    if (!test || !test.name || !test.class_id) {
      throw new Error('Test name and class ID are required');
    }
    const tests = getStorage<TestRecord[]>('tests', INITIAL_TESTS);
    const safeTests = Array.isArray(tests) ? tests : INITIAL_TESTS;
    const cleanName = sanitizeString(test.name);

    const newTest: TestRecord = {
      ...test,
      name: cleanName,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setStorage('tests', [newTest, ...safeTests]);
    this.logAudit('CREATE', 'test', newTest.id, { name: cleanName });
    return newTest;
  }

  updateTest(id: string, updates: Partial<TestRecord>): TestRecord | null {
    if (!id) return null;
    const tests = getStorage<TestRecord[]>('tests', INITIAL_TESTS);
    const safeTests = Array.isArray(tests) ? tests : INITIAL_TESTS;
    const idx = safeTests.findIndex((t) => t.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<TestRecord> = { ...updates };
    if (sanitizedUpdates.name) sanitizedUpdates.name = sanitizeString(sanitizedUpdates.name);

    safeTests[idx] = { ...safeTests[idx], ...sanitizedUpdates };
    setStorage('tests', safeTests);
    this.logAudit('UPDATE', 'test', id, sanitizedUpdates);
    return safeTests[idx];
  }

  deleteTest(id: string): void {
    if (!id) return;
    const tests = getStorage<TestRecord[]>('tests', INITIAL_TESTS);
    const safeTests = Array.isArray(tests) ? tests : INITIAL_TESTS;
    setStorage('tests', safeTests.filter((t) => t.id !== id));
    this.logAudit('DELETE', 'test', id, {});
  }

  getTestResults(testId?: string): TestResultRecord[] {
    const results = getStorage<TestResultRecord[]>('test_results', INITIAL_TEST_RESULTS);
    const byStudent = new Map(this.getStudents().map(student => [student.id, student]));
    const tests = this.getTests();

    const safeResults = Array.isArray(results) ? results : INITIAL_TEST_RESULTS;

    const mapped = safeResults.map((r) => ({
      ...r,
      student: byStudent.get(r.student_id),
      test: tests.find((t) => t.id === r.test_id),
    }));
    return testId ? mapped.filter((r) => r.test_id === testId) : mapped;
  }

  saveTestMarks(testId: string, marksList: { student_id: string; marks: number | null; percentage: number | null; grade: string | null; remarks?: string }[]): void {
    if (!testId || !Array.isArray(marksList)) {
      throw new Error('Test ID and marks list are required');
    }
    const tests = this.getTests();
    const testRecord = tests.find((t) => t.id === testId);
    const maxMarks = testRecord?.max_marks || 25;

    const existing = getStorage<TestResultRecord[]>('test_results', INITIAL_TEST_RESULTS);
    const updated = Array.isArray(existing) ? [...existing] : [];

    marksList.forEach((m) => {
      if (!m || !m.student_id) return;
      if (m.marks !== null && m.marks !== undefined) {
        if (typeof m.marks !== 'number' || isNaN(m.marks)) {
          throw new Error('Marks must be a valid number');
        }
        if (m.marks < 0) {
          throw new Error('Marks cannot be negative');
        }
        if (m.marks > maxMarks) {
          throw new Error(`Marks cannot exceed maximum (${maxMarks})`);
        }
      }

      const cleanRemarks = m.remarks ? sanitizeString(m.remarks) : null;
      const idx = updated.findIndex((r) => r.test_id === testId && r.student_id === m.student_id);
      const entry: TestResultRecord = {
        id: idx >= 0 ? updated[idx].id : crypto.randomUUID(),
        test_id: testId,
        student_id: m.student_id,
        marks: m.marks !== undefined ? m.marks : null,
        percentage: m.percentage !== undefined ? m.percentage : null,
        grade: m.grade || null,
        remarks: cleanRemarks,
        status: 'published',
        created_at: idx >= 0 ? updated[idx].created_at : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (idx >= 0) {
        updated[idx] = entry;
      } else {
        updated.push(entry);
      }
    });
    setStorage('test_results', updated);
    this.updateTest(testId, { status: 'completed' });
    this.logAudit('SAVE_MARKS', 'test', testId, { count: marksList.length });
  }

  getExams(): ExamRecord[] {
    const exams = getStorage<ExamRecord[]>('exams', INITIAL_EXAMS);
    return Array.isArray(exams) ? exams : INITIAL_EXAMS;
  }

  createExam(exam: Omit<ExamRecord, 'id' | 'created_at'>): ExamRecord {
    if (!exam || !exam.name) {
      throw new Error('Exam name is required');
    }
    const exams = this.getExams();
    const cleanName = sanitizeString(exam.name);
    const cleanDesc = sanitizeString(exam.description);

    const newExam: ExamRecord = {
      ...exam,
      name: cleanName,
      description: cleanDesc,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setStorage('exams', [newExam, ...exams]);
    this.logAudit('CREATE', 'exam', newExam.id, { name: cleanName });
    return newExam;
  }

  updateExam(id: string, updates: Partial<ExamRecord>): ExamRecord | null {
    if (!id) return null;
    const exams = this.getExams();
    const idx = exams.findIndex((e) => e.id === id);
    if (idx === -1) return null;

    const sanitizedUpdates: Partial<ExamRecord> = { ...updates };
    if (sanitizedUpdates.name) sanitizedUpdates.name = sanitizeString(sanitizedUpdates.name);
    if (sanitizedUpdates.description) sanitizedUpdates.description = sanitizeString(sanitizedUpdates.description);

    exams[idx] = { ...exams[idx], ...sanitizedUpdates };
    setStorage('exams', exams);
    this.logAudit('UPDATE', 'exam', id, sanitizedUpdates);
    return exams[idx];
  }

  deleteExam(id: string): void {
    if (!id) return;
    const exams = this.getExams();
    setStorage('exams', exams.filter((e) => e.id !== id));
    this.logAudit('DELETE', 'exam', id, {});
  }

  getExamSchedules(examId?: string): ExamSubjectRecord[] {
    const list = getStorage<ExamSubjectRecord[]>('exam_subjects', INITIAL_EXAM_SUBJECTS);
    const subjects = this.getSubjects();
    const teachers = this.getTeachers();
    const classes = this.getClasses();

    const safeList = Array.isArray(list) ? list : INITIAL_EXAM_SUBJECTS;

    const mapped = safeList.map((es) => ({
      ...es,
      subject: subjects.find((s) => s.id === es.subject_id),
      invigilator: teachers.find((t) => t.id === es.invigilator_id),
      class: classes.find((c) => c.id === es.class_id),
    }));
    return examId ? mapped.filter((es) => es.exam_id === examId) : mapped;
  }

  createExamSchedule(data: Omit<ExamSubjectRecord, 'id' | 'created_at'>): ExamSubjectRecord {
    if (!data || !data.exam_id || !data.subject_id) {
      throw new Error('Exam ID and subject ID are required for exam schedule');
    }
    const list = getStorage<ExamSubjectRecord[]>('exam_subjects', INITIAL_EXAM_SUBJECTS);
    const safeList = Array.isArray(list) ? list : INITIAL_EXAM_SUBJECTS;
    const newEntry: ExamSubjectRecord = {
      ...data,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setStorage('exam_subjects', [...safeList, newEntry]);
    this.logAudit('CREATE', 'exam_subject', newEntry.id, { exam_id: data.exam_id, subject_id: data.subject_id });
    return newEntry;
  }

  updateExamSchedule(id: string, updates: Partial<ExamSubjectRecord>): ExamSubjectRecord | null {
    if (!id) return null;
    const list = getStorage<ExamSubjectRecord[]>('exam_subjects', INITIAL_EXAM_SUBJECTS);
    const safeList = Array.isArray(list) ? list : INITIAL_EXAM_SUBJECTS;
    const idx = safeList.findIndex((es) => es.id === id);
    if (idx === -1) return null;
    safeList[idx] = { ...safeList[idx], ...updates };
    setStorage('exam_subjects', safeList);
    this.logAudit('UPDATE', 'exam_subject', id, updates);
    return safeList[idx];
  }

  deleteExamSchedule(id: string): void {
    if (!id) return;
    const list = getStorage<ExamSubjectRecord[]>('exam_subjects', INITIAL_EXAM_SUBJECTS);
    const safeList = Array.isArray(list) ? list : INITIAL_EXAM_SUBJECTS;
    setStorage('exam_subjects', safeList.filter((es) => es.id !== id));
    this.logAudit('DELETE', 'exam_subject', id, {});
  }

  // Exam Results & Grading Scale
  getExamResults(examId?: string, classId?: string): ExamResultRecord[] {
    const list = getStorage<ExamResultRecord[]>('exam_results', INITIAL_EXAM_RESULTS);
    const byStudent = new Map(this.getStudents().map(student => [student.id, student]));
    const subjects = this.getSubjects();

    const safeList = Array.isArray(list) ? list : INITIAL_EXAM_RESULTS;

    let mapped = safeList.map((er) => ({
      ...er,
      student: byStudent.get(er.student_id),
      subject: subjects.find((s) => s.id === er.subject_id),
    }));
    if (examId) mapped = mapped.filter((er) => er.exam_id === examId);
    if (classId) mapped = mapped.filter((er) => er.student?.current_enrollment?.class_id === classId);
    return mapped;
  }

  saveExamMarks(examId: string, results: { student_id: string; subject_id: string; marks: number | null; grade: string | null; remarks?: string }[]): void {
    if (!examId || !Array.isArray(results)) {
      throw new Error('Exam ID and results list are required');
    }
    const existing = getStorage<ExamResultRecord[]>('exam_results', INITIAL_EXAM_RESULTS);
    const updated = Array.isArray(existing) ? [...existing] : [];
    const gradingScales = this.getGradingScales();

    results.forEach((res) => {
      if (!res || !res.student_id || !res.subject_id) return;
      if (res.marks !== null && res.marks !== undefined) {
        if (typeof res.marks !== 'number' || isNaN(res.marks)) {
          throw new Error('Marks must be a valid number');
        }
        if (res.marks < 0) {
          throw new Error('Marks cannot be negative');
        }
        if (res.marks > 100) {
          throw new Error('Marks cannot exceed maximum (100)');
        }
      }

      let derivedGrade = res.grade;
      if (!derivedGrade && res.marks !== null && res.marks !== undefined) {
        const matched = gradingScales.find((g) => res.marks! >= g.min_percentage && res.marks! <= g.max_percentage);
        derivedGrade = matched ? matched.name : 'F';
      }

      const cleanRemarks = res.remarks ? sanitizeString(res.remarks) : null;
      const idx = updated.findIndex((r) => r.exam_id === examId && r.student_id === res.student_id && r.subject_id === res.subject_id);
      const entry: ExamResultRecord = {
        id: idx >= 0 ? updated[idx].id : crypto.randomUUID(),
        exam_id: examId,
        student_id: res.student_id,
        subject_id: res.subject_id,
        marks: res.marks !== undefined ? res.marks : null,
        grade: derivedGrade || null,
        remarks: cleanRemarks,
        status: 'published',
        created_at: idx >= 0 ? updated[idx].created_at : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (idx >= 0) {
        updated[idx] = entry;
      } else {
        updated.push(entry);
      }
    });
    setStorage('exam_results', updated);
    this.logAudit('SAVE_EXAM_MARKS', 'exam_result', examId, { count: results.length });
  }

  publishExamResults(examId: string): void {
    if (!examId) return;
    this.updateExam(examId, { status: 'published' });
    const results = getStorage<ExamResultRecord[]>('exam_results', INITIAL_EXAM_RESULTS);
    const safeResults = Array.isArray(results) ? results : INITIAL_EXAM_RESULTS;
    const updated = safeResults.map((r) => (r.exam_id === examId ? { ...r, status: 'published' as const } : r));
    setStorage('exam_results', updated);
    this.logAudit('PUBLISH_RESULTS', 'exam', examId, {});
  }

  getGradingScales(): GradeConfig[] {
    const grades = getStorage<GradeConfig[]>('grades', INITIAL_GRADES);
    const safeGrades = Array.isArray(grades) ? grades : INITIAL_GRADES;
    return [...safeGrades].sort((a, b) => a.display_order - b.display_order);
  }

  updateGradingScales(scales: GradeConfig[]): void {
    if (!Array.isArray(scales)) {
      throw new Error('Valid grading scales array is required');
    }
    setStorage('grades', scales);
    this.logAudit('UPDATE_GRADING_SCALES', 'grades', 'scale', { count: scales.length });
  }

  // Academic Summary & Leaderboard
  getStudentAcademicSummary(studentId: string): StudentAcademicSummary {
    if (!studentId) {
      throw new Error('Student ID is required');
    }
    return this.academicSummaryReader()(studentId);
  }

  academicSummaryReader() {
    const byId = new Map(this.getStudents().map(student => [student.id, student]));
    const classes = this.getClasses();
    const sections = this.getSections();
    const gradingScales = this.getGradingScales();
    const subjects = this.getSubjects();
    const allExams = this.getExams();
    function group<T extends { student_id: string }>(rows: T[]) {
      const index = new Map<string, T[]>();
      for (const row of rows) {
        const group = index.get(row.student_id) || [];
        group.push(row);
        index.set(row.student_id, group);
      }
      return index;
    }
    const tests = group(this.getTestResults());
    const results = group(this.getExamResults());
    const attendance = group(getStorage<AttendanceRecord[]>('attendance', INITIAL_ATTENDANCE));
    return (studentId: string): StudentAcademicSummary => {
    const student = byId.get(studentId);
    if (!student) throw new Error('Student not found');
    const classId = student.current_enrollment?.class_id || '';
    const sectionId = student.current_enrollment?.section_id || null;

    const matchedClass = classes.find((c) => c.id === classId);
    const matchedSection = sections.find((sec) => sec.id === sectionId);

    const class_name = matchedClass?.name || 'Unassigned';
    const section_name = matchedSection?.name || '—';
    const roll_number = student.roll_number || student.current_enrollment?.roll_number || student.admission_number || 'N/A';

    const classSubjects = subjects.filter(subject => subject.class_id === classId);
    const hasCoreInSelections = Array.isArray(student.elective_subject_ids) &&
      student.elective_subject_ids.some((id) => classSubjects.some((s) => s.id === id && s.subject_type === 'core'));
    const allAssignedSubjects = hasCoreInSelections
      ? classSubjects.filter((s) => student.elective_subject_ids?.includes(s.id))
      : [...classSubjects.filter((s) => s.subject_type === 'core'), ...classSubjects.filter((s) => student.elective_subject_ids?.includes(s.id))];
    const core_subjects = allAssignedSubjects.filter((s) => s.subject_type === 'core');
    const elective_subjects = allAssignedSubjects.filter((s) => s.subject_type !== 'core');

    const studentTestResults = tests.get(studentId) || [];
    const studentExamResults = results.get(studentId) || [];
    const unitTestExams = allExams.filter((e) => e.exam_type === 'unit_test').map((e) => e.id);
    const quarterlyExams = allExams.filter((e) => e.exam_type === 'quarterly').map((e) => e.id);
    const midTermExams = allExams.filter((e) => e.exam_type === 'mid_term' || e.exam_type === 'Mid-Term').map((e) => e.id);
    const preFinalExams = allExams.filter((e) => e.exam_type === 'pre_final').map((e) => e.id);
    const finalExams = allExams.filter((e) => e.exam_type === 'final' || e.exam_type === 'Annual').map((e) => e.id);

    let test_total_obtained = 0;
    let test_total_max = 0;
    let exam_total_obtained = 0;
    let exam_total_max = 0;

    const subject_breakdowns = allAssignedSubjects.map((sub) => {
      const subTests = studentTestResults.filter((tr) => tr.test?.subject_id === sub.id);
      let sTestObtained = 0;
      let sTestMax = 0;
      subTests.forEach((tr) => {
        if (tr.marks !== null && tr.marks !== undefined && typeof tr.marks === 'number') {
          sTestObtained += tr.marks;
          sTestMax += tr.test?.max_marks || 25;
        }
      });

      const subExams = studentExamResults.filter((er) => er.subject_id === sub.id);
      const unitTestRes = subExams.find((er) => unitTestExams.includes(er.exam_id));
      const quarterlyRes = subExams.find((er) => quarterlyExams.includes(er.exam_id));
      const midTermRes = subExams.find((er) => midTermExams.includes(er.exam_id));
      const preFinalRes = subExams.find((er) => preFinalExams.includes(er.exam_id));
      const finalRes = subExams.find((er) => finalExams.includes(er.exam_id));

      let sExamObtained = 0;
      let sExamMax = 0;
      subExams.forEach((er) => {
        if (er.marks !== null && er.marks !== undefined && typeof er.marks === 'number') {
          sExamObtained += er.marks;
          sExamMax += 100;
        }
      });

      test_total_obtained += sTestObtained;
      test_total_max += sTestMax;
      exam_total_obtained += sExamObtained;
      exam_total_max += sExamMax;

      const subObtained = sTestObtained + sExamObtained;
      const subMax = sTestMax + sExamMax;
      const subPct = subMax > 0 ? Math.round((subObtained / subMax) * 100 * 10) / 10 : 0;

      let subGrade = 'N/A';
      if (subMax > 0) {
        const matched = gradingScales.find((g) => subPct >= g.min_percentage && subPct <= g.max_percentage);
        subGrade = matched ? matched.name : 'F';
      }

      return {
        subject_id: sub.id,
        subject_name: sub.name,
        subject_code: sub.code,
        subject_type: sub.subject_type,
        teacher_name: sub.teacher ? `${sub.teacher.first_name} ${sub.teacher.last_name}` : undefined,
        test_marks_obtained: sTestObtained,
        test_max_marks: sTestMax,
        unit_test_marks: unitTestRes?.marks ?? null,
        quarterly_marks: quarterlyRes?.marks ?? null,
        mid_term_marks: midTermRes?.marks ?? null,
        pre_final_marks: preFinalRes?.marks ?? null,
        final_marks: finalRes?.marks ?? null,
        exam_marks_obtained: sExamObtained,
        exam_max_marks: sExamMax,
        total_obtained: subObtained,
        total_max: subMax,
        percentage: subPct,
        grade: subGrade,
      };
    });

    const test_percentage = test_total_max > 0 ? Math.round((test_total_obtained / test_total_max) * 100 * 10) / 10 : 0;
    const exam_percentage = exam_total_max > 0 ? Math.round((exam_total_obtained / exam_total_max) * 100 * 10) / 10 : 0;

    const totalObtained = test_total_obtained + exam_total_obtained;
    const totalMax = test_total_max + exam_total_max;
    const overall_percentage = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100 * 10) / 10 : 0;

    let overall_grade = 'N/A';
    if (totalMax > 0) {
      const matched = gradingScales.find((g) => overall_percentage >= g.min_percentage && overall_percentage <= g.max_percentage);
      overall_grade = matched ? matched.name : 'F';
    }

    const attendanceRecords = attendance.get(studentId) || [];
    const attendance_total_days = attendanceRecords.length;
    const attendance_present_days = attendanceRecords.filter((a) => a.status === 'present' || a.status === 'half_day').length;
    const attendance_percentage = attendance_total_days > 0
      ? Math.round((attendance_present_days / attendance_total_days) * 100 * 10) / 10
      : 0;

    return {
      student_id: student.id,
      student,
      class_name,
      section_name,
      roll_number,
      core_subjects,
      elective_subjects,
      test_total_obtained,
      test_total_max,
      test_percentage,
      exam_total_obtained,
      exam_total_max,
      exam_percentage,
      overall_percentage,
      overall_grade,
      attendance_total_days,
      attendance_present_days,
      attendance_percentage,
      rank_in_class: 1,
      rank_in_school: 1,
      subject_breakdowns,
    };
    };
  }

  getLeaderboard(options?: { classId?: string; sortBy?: 'marks' | 'attendance'; search?: string }): LeaderboardEntry[] {
    const students = this.getStudents().filter((s) => s.status === 'active');
    let targetStudents = students;

    if (options?.classId) {
      targetStudents = targetStudents.filter((s) => s.current_enrollment?.class_id === options.classId);
    }

    const readSummary = this.academicSummaryReader();
    const entries: LeaderboardEntry[] = targetStudents.map((s) => {
      try {
        const summary = readSummary(s.id);
        return {
          rank: 0,
          student_id: s.id,
          student_name: s.full_name || 'Unknown Student',
          roll_number: summary.roll_number,
          class_id: s.current_enrollment?.class_id || '',
          class_name: summary.class_name,
          section_name: summary.section_name,
          photo_url: s.photo_url,
          elective_names: summary.elective_subjects.map((es) => es.name),
          attendance_percentage: summary.attendance_percentage,
          overall_percentage: summary.overall_percentage,
          overall_grade: summary.overall_grade,
          total_marks_obtained: summary.test_total_obtained + summary.exam_total_obtained,
          total_max_marks: summary.test_total_max + summary.exam_total_max,
        };
      } catch (err) {
        console.warn(`Failed to compute academic summary for student ${s.id}:`, err);
        return {
          rank: 0,
          student_id: s.id,
          student_name: s.full_name || 'Unknown Student',
          roll_number: s.roll_number || s.admission_number || 'N/A',
          class_id: s.current_enrollment?.class_id || '',
          class_name: 'N/A',
          section_name: 'N/A',
          photo_url: s.photo_url,
          elective_names: [],
          attendance_percentage: 0,
          overall_percentage: 0,
          overall_grade: 'N/A',
          total_marks_obtained: 0,
          total_max_marks: 0,
        };
      }
    });

    if (options?.sortBy === 'attendance') {
      entries.sort((a, b) => b.attendance_percentage - a.attendance_percentage || b.overall_percentage - a.overall_percentage);
    } else {
      entries.sort((a, b) => b.overall_percentage - a.overall_percentage || b.attendance_percentage - a.attendance_percentage);
    }

    entries.forEach((e, idx) => {
      e.rank = idx + 1;
    });

    if (options?.search && typeof options.search === 'string' && options.search.trim()) {
      const q = options.search.trim().toLowerCase();
      return entries.filter(
        (e) => e.student_name?.toLowerCase().includes(q) || e.roll_number?.toLowerCase().includes(q)
      );
    }

    return entries;
  }

  // Fees & Receipts
  getFeeCategories(): FeeCategory[] {
    const cats = getStorage<FeeCategory[]>('fee_categories', INITIAL_FEE_CATEGORIES);
    return Array.isArray(cats) ? cats : INITIAL_FEE_CATEGORIES;
  }

  createFeeCategory(category: Omit<FeeCategory, 'id'>): FeeCategory {
    if (!category.name || !category.name.trim()) {
      throw new Error('Category name is required');
    }
    const cats = this.getFeeCategories();
    const newCat: FeeCategory = {
      ...category,
      id: crypto.randomUUID(),
    };
    const updated = [...cats, newCat];
    setStorage('fee_categories', updated);
    this.logAudit('CREATE', 'fee_category', newCat.id, { name: newCat.name });
    return newCat;
  }

  updateFeeCategory(id: string, updates: Partial<FeeCategory>): FeeCategory {
    const cats = this.getFeeCategories();
    const index = cats.findIndex((c) => c.id === id);
    if (index === -1) {
      throw new Error(`Fee category ${id} not found`);
    }
    const updated = { ...cats[index], ...updates };
    cats[index] = updated;
    setStorage('fee_categories', cats);
    this.logAudit('UPDATE', 'fee_category', id, updates);
    return updated;
  }

  getFeeStructures(): FeeStructure[] {
    const structs = getStorage<FeeStructure[]>('fee_structures', INITIAL_FEE_STRUCTURES);
    return Array.isArray(structs) ? structs : INITIAL_FEE_STRUCTURES;
  }

  createFeeStructure(structure: Omit<FeeStructure, 'id'>): FeeStructure {
    if (!structure || !structure.fee_category_id || typeof structure.amount !== 'number' || structure.amount < 0) {
      throw new Error('Fee category ID and valid amount are required');
    }
    const structures = this.getFeeStructures();
    const newStructure: FeeStructure = {
      ...structure,
      id: crypto.randomUUID(),
    };
    const updated = [...structures, newStructure];
    setStorage('fee_structures', updated);
    this.logAudit('CREATE', 'fee_structure', newStructure.id, { amount: newStructure.amount });
    return newStructure;
  }

  updateFeeStructure(id: string, updates: Partial<FeeStructure>): FeeStructure {
    const structures = this.getFeeStructures();
    const index = structures.findIndex((s) => s.id === id);
    if (index === -1) {
      throw new Error(`Fee structure ${id} not found`);
    }
    if (updates.amount !== undefined && (typeof updates.amount !== 'number' || updates.amount < 0)) {
      throw new Error('Valid fee amount is required');
    }
    const updated = { ...structures[index], ...updates };
    structures[index] = updated;
    setStorage('fee_structures', structures);
    this.logAudit('UPDATE', 'fee_structure', id, updates);
    return updated;
  }

  deleteFeeStructure(id: string): void {
    const structures = this.getFeeStructures();
    const filtered = structures.filter((s) => s.id !== id);
    if (filtered.length === structures.length) {
      throw new Error(`Fee structure ${id} not found`);
    }
    setStorage('fee_structures', filtered);
    this.logAudit('DELETE', 'fee_structure', id, {});
  }

  applyFeeStructureToAllClasses(data: Omit<FeeStructure, 'id' | 'class_id'>): FeeStructure[] {
    const classes = this.getClasses().filter(c => c.academic_year_id === data.academic_year_id && c.status === 'active');
    const created: FeeStructure[] = [];
    for (const cls of classes) {
      const struct = this.createFeeStructure({
        ...data,
        class_id: cls.id,
      });
      created.push(struct);
    }
    return created;
  }

  getStudentFees(studentId?: string): StudentFee[] {
    const fees = getStorage<StudentFee[]>('student_fees', INITIAL_STUDENT_FEES);
    const byStudent = new Map(this.getStudents().map(student => [student.id, student]));

    const safeFees = Array.isArray(fees) ? fees : INITIAL_STUDENT_FEES;

    const mapped = safeFees.map((f) => ({
      ...f,
      student: byStudent.get(f.student_id),
    }));

    return studentId ? mapped.filter((f) => f.student_id === studentId) : mapped;
  }

  createStudentFee(feeData: {
    student_id: string;
    fee_structure_id: string;
    academic_year_id: string;
    amount: number;
    discount?: number;
    due_date?: string | null;
  }): StudentFee {
    if (!feeData || !feeData.student_id || !feeData.fee_structure_id || typeof feeData.amount !== 'number' || feeData.amount < 0) {
      throw new Error('Student ID, fee structure ID, and valid amount are required');
    }
    const fees = getStorage<StudentFee[]>('student_fees', INITIAL_STUDENT_FEES);
    const safeFees = Array.isArray(fees) ? fees : INITIAL_STUDENT_FEES;
    const discount = feeData.discount && feeData.discount >= 0 ? feeData.discount : 0;
    const finalAmount = Math.max(0, feeData.amount - discount);
    const newFee: StudentFee = {
      id: crypto.randomUUID(),
      student_id: feeData.student_id,
      fee_structure_id: feeData.fee_structure_id,
      academic_year_id: feeData.academic_year_id,
      amount: feeData.amount,
      discount,
      final_amount: finalAmount,
      paid: 0,
      pending: finalAmount,
      due_date: feeData.due_date || new Date().toISOString().slice(0, 10),
      status: 'pending',
    };
    const updated = [newFee, ...safeFees];
    setStorage('student_fees', updated);
    this.logAudit('CREATE_STUDENT_FEE', 'fee', newFee.id, { student_id: feeData.student_id, final_amount: finalAmount });
    return newFee;
  }

  updateStudentFee(id: string, updates: Partial<StudentFee>): StudentFee {
    const fees = getStorage<StudentFee[]>('student_fees', INITIAL_STUDENT_FEES);
    const safeFees = Array.isArray(fees) ? fees : INITIAL_STUDENT_FEES;
    const index = safeFees.findIndex((f) => f.id === id);
    if (index === -1) {
      throw new Error(`Student fee invoice ${id} not found`);
    }
    const current = safeFees[index];
    const amount = updates.amount !== undefined ? updates.amount : current.amount;
    const discount = updates.discount !== undefined ? updates.discount : current.discount;
    const finalAmount = Math.max(0, amount - discount);
    const paid = updates.paid !== undefined ? updates.paid : current.paid;
    const pending = Math.max(0, finalAmount - paid);
    let status: StudentFee['status'] = current.status;
    if (updates.status) {
      status = updates.status;
    } else if (pending === 0 && finalAmount > 0) {
      status = 'paid';
    } else if (paid > 0 && pending > 0) {
      status = 'partially_paid';
    } else {
      status = 'pending';
    }

    const updated: StudentFee = {
      ...current,
      ...updates,
      amount,
      discount,
      final_amount: finalAmount,
      paid,
      pending,
      status,
    };
    safeFees[index] = updated;
    setStorage('student_fees', safeFees);
    this.logAudit('UPDATE_STUDENT_FEE', 'fee', id, updates);
    return updated;
  }

  deleteStudentFee(id: string): void {
    const fees = getStorage<StudentFee[]>('student_fees', INITIAL_STUDENT_FEES);
    const safeFees = Array.isArray(fees) ? fees : INITIAL_STUDENT_FEES;
    const filtered = safeFees.filter((f) => f.id !== id);
    if (filtered.length === safeFees.length) {
      throw new Error(`Student fee invoice ${id} not found`);
    }
    setStorage('student_fees', filtered);
    this.logAudit('DELETE_STUDENT_FEE', 'fee', id, {});
  }

  generateClassFees(classId: string, feeStructureId: string, academicYearId?: string): { generatedCount: number; studentCount: number } {
    const structures = this.getFeeStructures();
    const struct = structures.find((s) => s.id === feeStructureId);
    if (!struct) {
      throw new Error(`Fee structure ${feeStructureId} not found`);
    }

    const targetYearId = academicYearId || struct.academic_year_id || this.getAcademicYears().find((y) => y.is_current)?.id || 'ay-2025';
    const allStudents = this.getStudents();
    const enrolledStudents = allStudents.filter((s) => {
      const enrollment = s.current_enrollment;
      return s.status === 'active' && enrollment?.academic_year_id === targetYearId &&
        enrollment.class_id === struct.class_id && (classId === 'all' || enrollment.class_id === classId);
    });

    const existingFees = getStorage<StudentFee[]>('student_fees', INITIAL_STUDENT_FEES);
    const safeExisting = Array.isArray(existingFees) ? existingFees : INITIAL_STUDENT_FEES;

    let generatedCount = 0;
    for (const student of enrolledStudents) {
      const exists = safeExisting.some(
        (f) => f.student_id === student.id && f.fee_structure_id === feeStructureId && f.academic_year_id === targetYearId
      );
      if (!exists) {
        this.createStudentFee({
          student_id: student.id,
          fee_structure_id: feeStructureId,
          academic_year_id: targetYearId,
          amount: struct.amount,
          discount: 0,
          due_date: struct.due_date || new Date().toISOString().slice(0, 10),
        });
        generatedCount++;
      }
    }
    return { generatedCount, studentCount: enrolledStudents.length };
  }

  recordPayment(
    studentId: string,
    feeId: string,
    amount: number,
    method: Payment['payment_method'],
    recordedBy: string,
    referenceNumber?: string,
    remarks?: string
  ): { payment: Payment; receipt: Receipt } {
    if (!studentId || !feeId) {
      throw new Error('Student ID and fee ID are required for recording payment');
    }
    if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) {
      throw new Error('Payment amount must be greater than zero');
    }

    const fees = getStorage<StudentFee[]>('student_fees', INITIAL_STUDENT_FEES);
    const payments = getStorage<Payment[]>('payments', INITIAL_PAYMENTS);
    const receipts = getStorage<Receipt[]>('receipts', INITIAL_RECEIPTS);

    const safeFees = Array.isArray(fees) ? fees : INITIAL_STUDENT_FEES;
    const safePayments = Array.isArray(payments) ? payments : INITIAL_PAYMENTS;
    const safeReceipts = Array.isArray(receipts) ? receipts : INITIAL_RECEIPTS;

    const feeIndex = safeFees.findIndex((f) => f.id === feeId);
    if (feeIndex === -1) {
      throw new Error(`Fee invoice not found (ID: ${feeId})`);
    }

    const fee = safeFees[feeIndex];
    if (fee.student_id !== studentId) throw new Error('Invoice does not belong to this student');
    if (amount > fee.pending) {
      throw new Error(`Payment amount (₹${amount}) exceeds pending balance (₹${fee.pending})`);
    }

    const newPaid = fee.paid + amount;
    const newPending = fee.pending - amount;
    safeFees[feeIndex] = {
      ...fee,
      paid: newPaid,
      pending: newPending,
      status: newPending === 0 ? 'paid' : 'partially_paid',
    };
    setStorage('student_fees', safeFees);

    const cleanRef = referenceNumber ? sanitizeString(referenceNumber) : `TXN-${Date.now().toString().slice(-6)}`;
    const cleanRemarks = remarks ? sanitizeString(remarks) : 'Payment recorded via School ERP';

    const newPayment: Payment = {
      id: crypto.randomUUID(),
      student_id: studentId,
      student_fee_id: feeId,
      amount,
      payment_date: new Date().toISOString().slice(0, 10),
      payment_method: method,
      reference_number: cleanRef,
      remarks: cleanRemarks,
      recorded_by: recordedBy || 'admin',
    };
    setStorage('payments', [newPayment, ...safePayments]);

    const year = new Date().getFullYear();
    const receiptSeq = safeReceipts.length + 1;
    const newReceipt: Receipt = {
      id: crypto.randomUUID(),
      receipt_number: `REC-${year}-${String(receiptSeq).padStart(4, '0')}`,
      payment_id: newPayment.id,
      student_id: studentId,
      amount,
      balance: newPending,
      created_at: new Date().toISOString(),
    };
    setStorage('receipts', [newReceipt, ...safeReceipts]);

    this.logAudit('RECORD_PAYMENT', 'fee', feeId, { student_id: studentId, amount, receipt_number: newReceipt.receipt_number });
    return { payment: newPayment, receipt: newReceipt };
  }

  getInvoiceReceipts(fee: StudentFee): Receipt[] {
    const payments = getStorage<Payment[]>('payments', INITIAL_PAYMENTS);
    const ids = new Set(payments.filter(p => p.student_id === fee.student_id && p.student_fee_id === fee.id).map(p => p.id));
    return this.getReceipts(fee.student_id).filter(r => ids.has(r.payment_id))
      .sort((a,b) => b.created_at.localeCompare(a.created_at));
  }

  getReceipts(studentId?: string): Receipt[] {
    const receipts = getStorage<Receipt[]>('receipts', INITIAL_RECEIPTS);
    const safeReceipts = Array.isArray(receipts) ? receipts : INITIAL_RECEIPTS;
    return studentId ? safeReceipts.filter((r) => r.student_id === studentId) : safeReceipts;
  }

  // Notices
  getNotices(audienceRole?: 'admin' | 'teacher' | 'parent'): NoticeRecord[] {
    const notices = getStorage<NoticeRecord[]>('notices', INITIAL_NOTICES);
    const safeNotices = Array.isArray(notices) ? notices : INITIAL_NOTICES;
    if (!audienceRole || audienceRole === 'admin') return safeNotices;
    return safeNotices.filter((n) => n.audience === 'everyone' || (audienceRole === 'teacher' && n.audience === 'teachers') || (audienceRole === 'parent' && n.audience === 'parents'));
  }

  createNotice(notice: Omit<NoticeRecord, 'id' | 'created_at'>): NoticeRecord {
    if (!notice || !notice.title) {
      throw new Error('Notice title is required');
    }
    const notices = getStorage<NoticeRecord[]>('notices', INITIAL_NOTICES);
    const safeNotices = Array.isArray(notices) ? notices : INITIAL_NOTICES;
    const cleanTitle = sanitizeString(notice.title);
    const cleanContent = sanitizeString(notice.content);

    const newNotice: NoticeRecord = {
      ...notice,
      author_id: this.authorizationContext?.id || notice.author_id,
      title: cleanTitle,
      content: cleanContent,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setStorage('notices', [newNotice, ...safeNotices]);
    this.logAudit('CREATE', 'notice', newNotice.id, { title: cleanTitle });
    return newNotice;
  }

  deleteNotice(id: string): void {
    if (!id) return;
    const notices = getStorage<NoticeRecord[]>('notices', INITIAL_NOTICES);
    const safeNotices = Array.isArray(notices) ? notices : INITIAL_NOTICES;
    const filtered = safeNotices.filter((n) => n.id !== id);
    setStorage('notices', filtered);
    this.logAudit('DELETE', 'notice', id, {});
  }

  togglePinNotice(id: string): NoticeRecord | null {
    if (!id) return null;
    const notices = getStorage<NoticeRecord[]>('notices', INITIAL_NOTICES);
    const safeNotices = Array.isArray(notices) ? notices : INITIAL_NOTICES;
    const index = safeNotices.findIndex((n) => n.id === id);
    if (index === -1) return null;
    const current = safeNotices[index];
    const newPriority = current.priority === 'urgent' ? 'normal' : 'urgent';
    const updated = { ...current, priority: newPriority as 'normal' | 'urgent' };
    safeNotices[index] = updated;
    setStorage('notices', safeNotices);
    this.logAudit('PIN_NOTICE', 'notice', id, { priority: newPriority });
    return updated;
  }

  // Timetable
  getPeriodSchedule(): PeriodDefinition[] {
    const DEFAULT_SCHEDULE: PeriodDefinition[] = [
      { period: 1, label: 'Period 1', startTime: '08:30', endTime: '09:15' },
      { period: 2, label: 'Period 2', startTime: '09:15', endTime: '10:00' },
      { period: 3, label: 'Period 3', startTime: '10:15', endTime: '11:00' },
      { period: 4, label: 'Period 4', startTime: '11:00', endTime: '11:45' },
      { period: 5, label: 'Period 5', startTime: '12:30', endTime: '13:15' },
      { period: 6, label: 'Period 6', startTime: '13:15', endTime: '14:00' },
      { period: 7, label: 'Period 7', startTime: '14:10', endTime: '14:55' },
      { period: 8, label: 'Period 8', startTime: '14:55', endTime: '15:40' },
    ];
    const saved = getStorage<PeriodDefinition[]>('period_schedule', DEFAULT_SCHEDULE);
    return Array.isArray(saved) && saved.length > 0 ? saved : DEFAULT_SCHEDULE;
  }

  savePeriodSchedule(schedule: PeriodDefinition[]): PeriodDefinition[] {
    const error = scheduleError(schedule);
    if (error) throw new Error(error);
    setStorage('period_schedule', schedule);
    return schedule;
  }

  getTimetable(classId?: string, teacherId?: string): TimetableEntry[] {
    const entries = getStorage<TimetableEntry[]>('timetable', INITIAL_TIMETABLE);
    const subjects = this.getSubjects();
    const teachers = this.getTeachers();

    const safeEntries = Array.isArray(entries) ? entries : INITIAL_TIMETABLE;

    const mapped = safeEntries.map((e) => ({
      ...e,
      subject: subjects.find((s) => s.id === e.subject_id),
      teacher: teachers.find((t) => t.id === e.teacher_id),
    }));

    if (classId) return mapped.filter((e) => e.class_id === classId);
    if (teacherId) return mapped.filter((e) => e.teacher_id === teacherId);
    return mapped;
  }

  createTimetableSlot(slot: Omit<TimetableEntry, 'id'>): { success: boolean; error?: string; entry?: TimetableEntry } {
    if (!slot || !slot.class_id || !slot.day || !slot.period) {
      return { success: false, error: 'Class ID, day, and period are required for timetable slot' };
    }
    if (!schoolWeek(this.getSettings().working_days).includes(slot.day)) {
      return { success: false, error: 'Choose a working day from the school week.' };
    }
    const entries = this.getTimetable();

    if (slot.teacher_id) {
      const teacherClash = entries.find(
        (e) =>
          e.teacher_id === slot.teacher_id &&
          e.day === slot.day &&
          e.period === slot.period
      );
      if (teacherClash) {
        return { success: false, error: 'Teacher is already scheduled with another class at this period.' };
      }
    }

    const classClash = entries.find(
      (e) =>
        e.class_id === slot.class_id &&
        (slot.section_id && e.section_id ? e.section_id === slot.section_id : true) &&
        e.day === slot.day &&
        e.period === slot.period
    );
    if (classClash) {
      return { success: false, error: 'This class already has a subject scheduled for this period.' };
    }

    if (slot.room) {
      const cleanRoom = sanitizeString(slot.room);
      const roomClash = entries.find(
        (e) => e.room === cleanRoom && e.day === slot.day && e.period === slot.period
      );
      if (roomClash) {
        return { success: false, error: 'Room is already occupied during this period.' };
      }
    }

    const newEntry: TimetableEntry = {
      ...slot,
      academic_year_id: this.getClasses().find(item => item.id === slot.class_id)?.academic_year_id,
      room: slot.room ? sanitizeString(slot.room) : null,
      id: crypto.randomUUID(),
    };
    const rawEntries = getStorage<TimetableEntry[]>('timetable', INITIAL_TIMETABLE);
    const safeEntries = Array.isArray(rawEntries) ? rawEntries : INITIAL_TIMETABLE;
    const updated = [...safeEntries, newEntry];
    setStorage('timetable', updated);
    this.logAudit('CREATE', 'timetable', newEntry.id, { class_id: slot.class_id, day: slot.day, period: slot.period });
    return { success: true, entry: newEntry };
  }

  deleteTimetableSlot(id: string): void {
    if (!id) return;
    const list = getStorage<TimetableEntry[]>('timetable', INITIAL_TIMETABLE);
    const safeList = Array.isArray(list) ? list : INITIAL_TIMETABLE;
    setStorage('timetable', safeList.filter((t) => t.id !== id));
    this.logAudit('DELETE', 'timetable', id, {});
  }

  // Study Materials
  getMaterials(classId?: string): StudyMaterialRecord[] {
    const materials = getStorage<StudyMaterialRecord[]>('study_materials', INITIAL_MATERIALS);
    const safeMaterials = Array.isArray(materials) ? materials : INITIAL_MATERIALS;
    return classId ? safeMaterials.filter((m) => m.class_id === classId) : safeMaterials;
  }

  createMaterial(mat: Omit<StudyMaterialRecord, 'id'>): StudyMaterialRecord {
    if (!mat || !mat.title || !mat.class_id) {
      throw new Error('Material title and class ID are required');
    }
    const materials = this.getMaterials();
    const cleanTitle = sanitizeString(mat.title);
    const cleanDesc = sanitizeString(mat.description);

    const newMat: StudyMaterialRecord = {
      ...mat,
      title: cleanTitle,
      description: cleanDesc,
      id: crypto.randomUUID(),
    };
    setStorage('study_materials', [newMat, ...materials]);
    this.logAudit('CREATE', 'study_material', newMat.id, { title: cleanTitle });
    return newMat;
  }

  deleteMaterial(id: string): void {
    if (!id) return;
    const materials = getStorage<StudyMaterialRecord[]>('study_materials', INITIAL_MATERIALS);
    const safeMaterials = Array.isArray(materials) ? materials : INITIAL_MATERIALS;
    const filtered = safeMaterials.filter((m) => m.id !== id);
    setStorage('study_materials', filtered);
    this.logAudit('DELETE', 'study_material', id, {});
  }

  // Certificates
  getCertificates(): CertificateRecord[] {
    const certs = getStorage<CertificateRecord[]>('certificates', INITIAL_CERTIFICATES);
    const byStudent = new Map(this.getStudents().map(student => [student.id, student]));
    const safeCerts = Array.isArray(certs) ? certs : INITIAL_CERTIFICATES;
    return safeCerts.map((c) => ({
      ...c,
      student: byStudent.get(c.student_id),
    }));
  }

  issueCertificate(cert: Omit<CertificateRecord, 'id' | 'certificate_number'>): CertificateRecord {
    if (!cert || !cert.student_id || !cert.certificate_type) {
      throw new Error('Student ID and certificate type are required');
    }
    const certs = getStorage<CertificateRecord[]>('certificates', INITIAL_CERTIFICATES);
    const safeCerts = Array.isArray(certs) ? certs : INITIAL_CERTIFICATES;
    const newCert: CertificateRecord = {
      ...cert,
      id: crypto.randomUUID(),
      certificate_number: `CERT-${new Date().getFullYear()}-${String(safeCerts.length + 1).padStart(3, '0')}`,
    };
    setStorage('certificates', [newCert, ...safeCerts]);
    this.logAudit('ISSUE_CERTIFICATE', 'certificate', newCert.id, { student_id: cert.student_id, type: cert.certificate_type });
    return newCert;
  }

  // Admissions
  getAdmissions(): AdmissionRecord[] {
    const admissions = getStorage<AdmissionRecord[]>('admissions', INITIAL_ADMISSIONS);
    return Array.isArray(admissions) ? admissions : INITIAL_ADMISSIONS;
  }

  createAdmission(adm: Omit<AdmissionRecord, 'id' | 'application_number' | 'application_date'>): AdmissionRecord {
    if (!adm || !adm.student_name) {
      throw new Error('Student name is required for admission');
    }
    if (adm.parent_email) {
      const cleanEmail = sanitizeEmail(adm.parent_email);
      if (!isValidEmail(cleanEmail)) throw new Error('Invalid parent email format');
    }
    if (adm.parent_phone) {
      const cleanPhone = sanitizePhone(adm.parent_phone);
      if (!isValidPhone(cleanPhone)) throw new Error('Invalid parent phone format');
    }

    const admissions = this.getAdmissions();
    const cleanStudentName = sanitizeString(adm.student_name);
    const cleanParentName = sanitizeString(adm.parent_name);

    const newAdm: AdmissionRecord = {
      ...adm,
      student_name: cleanStudentName,
      parent_name: cleanParentName,
      parent_email: adm.parent_email ? sanitizeEmail(adm.parent_email) : null,
      parent_phone: adm.parent_phone ? sanitizePhone(adm.parent_phone) : null,
      id: crypto.randomUUID(),
      application_number: `APP-2026-${String(admissions.length + 1).padStart(3, '0')}`,
      application_date: new Date().toISOString().slice(0, 10),
    };
    setStorage('admissions', [newAdm, ...admissions]);
    this.logAudit('CREATE', 'admission', newAdm.id, { name: cleanStudentName });
    return newAdm;
  }

  updateAdmissionStatus(id: string, status: AdmissionRecord['status']): void {
    if (!id) return;
    const admissions = this.getAdmissions().map((a) => (a.id === id ? { ...a, status } : a));
    setStorage('admissions', admissions);
    this.logAudit('UPDATE_STATUS', 'admission', id, { status });
  }

  acceptAdmission(id: string, targetClassId?: string): { success: boolean; student?: StudentRecord; error?: string } {
    if (!id) return { success: false, error: 'Admission ID is required' };
    const admissions = this.getAdmissions();
    const admission = admissions.find((a) => a.id === id);
    if (!admission) return { success: false, error: 'Admission application not found' };

    const classId = targetClassId || admission.applying_class_id || 'cls-10';
    const academicYears = this.getAcademicYears();
    const currentYear = academicYears.find((y) => y.is_current) || academicYears[0];

    const nameParts = (admission.student_name || 'Unknown Student').trim().split(' ');
    const firstName = nameParts[0] || 'Unknown';
    const lastName = nameParts.slice(1).join(' ') || 'Student';

    try {
      const student = this.createStudent(
        {
          admission_number: `ADM-${Date.now().toString().slice(-4)}`,
          first_name: firstName,
          middle_name: null,
          last_name: lastName,
          gender: (admission.gender as 'male' | 'female' | 'other') || 'other',
          date_of_birth: admission.date_of_birth || null,
          father_name: admission.parent_name || null,
          father_phone: admission.parent_phone || null,
          father_email: admission.parent_email || null,
          phone: admission.parent_phone || null,
          email: admission.parent_email || null,
          status: 'active',
          photo_url: null,
          blood_group: null,
          admission_date: new Date().toISOString().slice(0, 10),
          roll_number: null,
          nationality: 'Indian',
          category: 'General',
          religion: null,
          mother_name: null,
          guardian_name: null,
          mother_phone: null,
          guardian_phone: null,
          mother_email: null,
          guardian_email: null,
          guardian_relationship: null,
          primary_guardian: 'father',
          emergency_contact: admission.parent_name || null,
          emergency_contact_number: admission.parent_phone || null,
          emergency_relationship: 'Parent',
          address_line1: null,
          address_line2: null,
          village_town: null,
          district: null,
          state: null,
          pin_code: null,
          country: 'India',
          medical_condition: null,
          allergies: null,
          medications: null,
          doctor_name: null,
          doctor_phone: null,
          government_id: null,
          previous_school: admission.previous_school || null,
          previous_class: null,
          scholarship: null,
          remarks: admission.remarks || null,
        },
        currentYear
          ? {
              class_id: classId,
              academic_year_id: currentYear.id,
            }
          : undefined
      );

      this.updateAdmissionStatus(id, 'accepted');
      return { success: true, student };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error during admission acceptance';
      return { success: false, error: errorMessage };
    }
  }

  // Library
  getBooks(): BookRecord[] {
    const books = getStorage<BookRecord[]>('books', INITIAL_BOOKS);
    return Array.isArray(books) ? books : INITIAL_BOOKS;
  }

  createBook(book: Omit<BookRecord, 'id'>): BookRecord {
    if (!book || !book.title || typeof book.available_copies !== 'number' || book.available_copies < 0) {
      throw new Error('Book title and valid available copies are required');
    }
    const books = this.getBooks();
    const cleanTitle = sanitizeString(book.title);
    const cleanAuthor = sanitizeString(book.author);

    const newBook: BookRecord = {
      ...book,
      title: cleanTitle,
      author: cleanAuthor,
      id: crypto.randomUUID(),
    };
    const updated = [...books, newBook];
    setStorage('books', updated);
    this.logAudit('CREATE', 'book', newBook.id, { title: cleanTitle });
    return newBook;
  }

  getLibraryTransactions(studentId?: string): (LibraryTransaction & { student?: StudentRecord; book?: BookRecord })[] {
    const txns = getStorage<LibraryTransaction[]>('library_transactions', INITIAL_TRANSACTIONS);
    const byStudent = new Map(this.getStudents().map(student => [student.id, student]));
    const books = this.getBooks();

    const safeTxns = Array.isArray(txns) ? txns : INITIAL_TRANSACTIONS;

    const mapped = safeTxns.map((t) => ({
      ...t,
      student: byStudent.get(t.student_id),
      book: books.find((b) => b.id === t.book_id),
    }));

    return studentId ? mapped.filter((t) => t.student_id === studentId) : mapped;
  }

  issueBook(studentId: string, bookId: string, issuedBy: string): { success: boolean; error?: string } {
    if (!studentId || !bookId) {
      return { success: false, error: 'Student ID and book ID are required' };
    }
    const books = this.getBooks();
    const book = books.find((b) => b.id === bookId);
    if (!book || book.available_copies <= 0) return { success: false, error: 'No copies available for issue.' };

    book.available_copies -= 1;
    setStorage('books', books);

    const txns = getStorage<LibraryTransaction[]>('library_transactions', INITIAL_TRANSACTIONS);
    const safeTxns = Array.isArray(txns) ? txns : INITIAL_TRANSACTIONS;
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 14);

    const newTxn: LibraryTransaction = {
      id: crypto.randomUUID(),
      student_id: studentId,
      book_id: bookId,
      issue_date: new Date().toISOString().slice(0, 10),
      due_date: dueDate.toISOString().slice(0, 10),
      returned_date: null,
      issued_by: this.authorizationContext?.id || issuedBy || null,
      status: 'issued',
      fine: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    setStorage('library_transactions', [newTxn, ...safeTxns]);
    this.logAudit('ISSUE_BOOK', 'library', newTxn.id, { student_id: studentId, book_id: bookId });
    return { success: true };
  }

  returnBook(txnId: string): void {
    if (!txnId) return;
    const txns = getStorage<LibraryTransaction[]>('library_transactions', INITIAL_TRANSACTIONS);
    const safeTxns = Array.isArray(txns) ? txns : INITIAL_TRANSACTIONS;
    const txn = safeTxns.find((t) => t.id === txnId);
    if (!txn || txn.returned_date) return;

    txn.returned_date = new Date().toISOString().slice(0, 10);
    txn.status = 'returned';
    setStorage('library_transactions', safeTxns);

    const books = this.getBooks();
    const book = books.find((b) => b.id === txn.book_id);
    if (book) {
      book.available_copies += 1;
      setStorage('books', books);
    }
    this.logAudit('RETURN_BOOK', 'library', txnId, {});
  }

  // Transport
  getVehicles(): VehicleRecord[] {
    const vehicles = getStorage<VehicleRecord[]>('vehicles', INITIAL_VEHICLES);
    return Array.isArray(vehicles) ? vehicles : INITIAL_VEHICLES;
  }

  createVehicle(vehicle: Omit<VehicleRecord, 'id'>): VehicleRecord {
    if (!vehicle || !vehicle.vehicle_number) {
      throw new Error('Vehicle number is required');
    }
    const vehicles = this.getVehicles();
    const cleanNum = sanitizeString(vehicle.vehicle_number);

    const newVehicle: VehicleRecord = {
      ...vehicle,
      vehicle_number: cleanNum,
      id: crypto.randomUUID(),
    };
    setStorage('vehicles', [...vehicles, newVehicle]);
    this.logAudit('CREATE', 'vehicle', newVehicle.id, { vehicle_number: cleanNum });
    return newVehicle;
  }

  getRoutes(): RouteRecord[] {
    const routes = getStorage<RouteRecord[]>('routes', INITIAL_ROUTES);
    const stops = getStorage<StopRecord[]>('stops', INITIAL_STOPS);

    const safeRoutes = Array.isArray(routes) ? routes : INITIAL_ROUTES;
    const safeStops = Array.isArray(stops) ? stops : INITIAL_STOPS;

    return safeRoutes.map((r) => ({
      ...r,
      stops: safeStops.filter((s) => s.route_id === r.id).sort((a, b) => a.display_order - b.display_order),
    }));
  }

  createRoute(route: Omit<RouteRecord, 'id' | 'stops'>): RouteRecord {
    if (!route || !route.name) {
      throw new Error('Route name is required');
    }
    const routes = getStorage<RouteRecord[]>('routes', INITIAL_ROUTES);
    const safeRoutes = Array.isArray(routes) ? routes : INITIAL_ROUTES;
    const cleanName = sanitizeString(route.name);

    const newRoute: RouteRecord = {
      ...route,
      name: cleanName,
      id: crypto.randomUUID(),
    };
    setStorage('routes', [...safeRoutes, newRoute]);
    this.logAudit('CREATE', 'route', newRoute.id, { name: cleanName });
    return newRoute;
  }

  getStops(routeId?: string): StopRecord[] {
    const stops = getStorage<StopRecord[]>('stops', INITIAL_STOPS);
    const safeStops = Array.isArray(stops) ? stops : INITIAL_STOPS;
    return routeId ? safeStops.filter((s) => s.route_id === routeId) : safeStops;
  }

  createStop(stop: Omit<StopRecord, 'id'>): StopRecord {
    if (!stop || !stop.name || !stop.route_id) {
      throw new Error('Stop name and route ID are required');
    }
    const stops = getStorage<StopRecord[]>('stops', INITIAL_STOPS);
    const safeStops = Array.isArray(stops) ? stops : INITIAL_STOPS;
    const cleanName = sanitizeString(stop.name);

    const newStop: StopRecord = {
      ...stop,
      name: cleanName,
      id: crypto.randomUUID(),
    };
    setStorage('stops', [...safeStops, newStop]);
    this.logAudit('CREATE', 'stop', newStop.id, { name: cleanName, route_id: stop.route_id });
    return newStop;
  }

  getStudentTransport(): (StudentTransport & { student?: StudentRecord; route?: RouteRecord; stop?: StopRecord })[] {
    const allocs = getStorage<StudentTransport[]>('student_transport', INITIAL_TRANSPORT_ALLOC);
    const byStudent = new Map(this.getStudents().map(student => [student.id, student]));
    const routes = this.getRoutes();
    const stops = this.getStops();

    const safeAllocs = Array.isArray(allocs) ? allocs : INITIAL_TRANSPORT_ALLOC;

    return safeAllocs.map((a) => ({
      ...a,
      student: byStudent.get(a.student_id),
      route: routes.find((r) => r.id === a.route_id),
      stop: stops.find((s) => s.id === a.stop_id),
    }));
  }

  allocateStudentTransport(alloc: Omit<StudentTransport, 'id' | 'created_at' | 'updated_at'>): StudentTransport {
    if (!alloc || !alloc.student_id || !alloc.route_id) {
      throw new Error('Student ID and route ID are required for transport allocation');
    }
    const allocs = getStorage<StudentTransport[]>('student_transport', INITIAL_TRANSPORT_ALLOC);
    const safeAllocs = Array.isArray(allocs) ? allocs : INITIAL_TRANSPORT_ALLOC;
    const newAlloc: StudentTransport = {
      ...alloc,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setStorage('student_transport', [newAlloc, ...safeAllocs]);
    this.logAudit('ALLOCATE_TRANSPORT', 'student_transport', newAlloc.id, { student_id: alloc.student_id, route_id: alloc.route_id });
    return newAlloc;
  }

  // Documents Archive
  getDocuments(ownerType?: 'student' | 'teacher' | 'staff', ownerId?: string): (DocumentRecord & { owner_name?: string })[] {
    const docs = getStorage<DocumentRecord[]>('documents', INITIAL_DOCUMENTS);
    const students = this.getStudents();
    const teachers = this.getTeachers();

    const safeDocs = Array.isArray(docs) ? docs : INITIAL_DOCUMENTS;

    const mapped = safeDocs.map((d) => {
      let owner_name = 'Unknown';
      if (d.owner_type === 'student') {
        const s = students.find((std) => std.id === d.owner_id);
        if (s) owner_name = s.full_name;
      } else if (d.owner_type === 'teacher') {
        const t = teachers.find((tch) => tch.id === d.owner_id || tch.user_id === d.owner_id);
        if (t) owner_name = `${t.first_name} ${t.last_name}`;
      }
      return { ...d, owner_name };
    });

    let filtered = mapped;
    if (ownerType) filtered = filtered.filter((d) => d.owner_type === ownerType);
    if (ownerId) filtered = filtered.filter((d) => d.owner_id === ownerId);
    return filtered;
  }

  createDocument(doc: Omit<DocumentRecord, 'id' | 'created_at' | 'updated_at'>): DocumentRecord {
    if (!doc || !doc.name || !doc.owner_id) {
      throw new Error('Document name and owner ID are required');
    }
    const docs = getStorage<DocumentRecord[]>('documents', INITIAL_DOCUMENTS);
    const safeDocs = Array.isArray(docs) ? docs : INITIAL_DOCUMENTS;
    const cleanName = sanitizeString(doc.name);

    const newDoc: DocumentRecord = {
      ...doc,
      uploaded_by: this.authorizationContext?.id || doc.uploaded_by,
      name: cleanName,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setStorage('documents', [newDoc, ...safeDocs]);
    this.logAudit('CREATE', 'document', newDoc.id, { name: cleanName, owner_type: newDoc.owner_type });
    return newDoc;
  }

  deleteDocument(id: string): void {
    if (!id) return;
    const docs = getStorage<DocumentRecord[]>('documents', INITIAL_DOCUMENTS);
    const safeDocs = Array.isArray(docs) ? docs : INITIAL_DOCUMENTS;
    const filtered = safeDocs.filter((d) => d.id !== id);
    setStorage('documents', filtered);
    this.logAudit('DELETE', 'document', id, {});
  }

  // Staff Leave
  getLeaveRequests(userId?: string): (LeaveRequestRecord & { teacher?: TeacherRecord })[] {
    const leaves = getStorage<LeaveRequestRecord[]>('leave_requests', INITIAL_LEAVE_REQUESTS);
    const teachers = this.getTeachers();

    const safeLeaves = Array.isArray(leaves) ? leaves : INITIAL_LEAVE_REQUESTS;

    const mapped = safeLeaves.map((l) => ({
      ...l,
      teacher: teachers.find((t) => t.user_id === l.user_id),
    }));

    return userId ? mapped.filter((l) => l.user_id === userId) : mapped;
  }

  submitLeaveRequest(
    leave: Omit<LeaveRequestRecord, 'id' | 'status'>,
    requester: { id: string; role: UserRole },
  ): LeaveRequestRecord {
    if (!leave || !leave.user_id || !leave.leave_type) {
      throw new Error('User ID and leave type are required');
    }
    if (!requester?.id) {
      throw new Error('An authenticated requester is required');
    }
    if (requester.role !== 'admin' && leave.user_id !== requester.id) {
      throw new Error('Access denied: staff may only submit their own leave request');
    }
    const leaves = getStorage<LeaveRequestRecord[]>('leave_requests', INITIAL_LEAVE_REQUESTS);
    const safeLeaves = Array.isArray(leaves) ? leaves : INITIAL_LEAVE_REQUESTS;
    const cleanReason = sanitizeString(leave.reason);

    const newLeave: LeaveRequestRecord = {
      ...leave,
      reason: cleanReason,
      id: crypto.randomUUID(),
      status: 'pending',
    };
    setStorage('leave_requests', [newLeave, ...safeLeaves]);
    this.logAudit('SUBMIT_LEAVE', 'leave', newLeave.id, { leave_type: leave.leave_type, requester_id: requester.id });
    return newLeave;
  }

  updateLeaveStatus(
    id: string,
    status: Extract<LeaveRequestRecord['status'], 'approved' | 'rejected'>,
    approver: { id: string; role: UserRole },
  ): void {
    if (!id) return;
    if (approver?.role !== 'admin' || !approver.id) {
      throw new Error('Access denied: only administrators can approve or reject leave requests');
    }
    const leaves = getStorage<LeaveRequestRecord[]>('leave_requests', INITIAL_LEAVE_REQUESTS);
    const safeLeaves = Array.isArray(leaves) ? leaves : INITIAL_LEAVE_REQUESTS;
    const updated = safeLeaves.map((l) =>
      l.id === id ? { ...l, status, approved_by: approver.id } : l
    );
    setStorage('leave_requests', updated);
    this.logAudit('UPDATE_LEAVE_STATUS', 'leave', id, { status, approver_id: approver.id });
  }

  cancelLeaveRequest(id: string, requester: { id: string; role: UserRole }): void {
    if (!id || !requester?.id) return;
    const leaves = getStorage<LeaveRequestRecord[]>('leave_requests', INITIAL_LEAVE_REQUESTS);
    const safeLeaves = Array.isArray(leaves) ? leaves : INITIAL_LEAVE_REQUESTS;
    const request = safeLeaves.find((leave) => leave.id === id);

    if (!request) throw new Error('Leave request not found');
    if (request.status !== 'pending') throw new Error('Only pending leave requests can be withdrawn');
    if (requester.role !== 'admin' && request.user_id !== requester.id) {
      throw new Error('Access denied: staff may only withdraw their own leave request');
    }

    setStorage('leave_requests', safeLeaves.map((leave) => (
      leave.id === id ? { ...leave, status: 'cancelled' } : leave
    )));
    this.logAudit('CANCEL_LEAVE', 'leave', id, { requester_id: requester.id });
  }

  // Audit Log & System Health
  getAuditLogs(): AuditLogRecord[] {
    const logs = getStorage<AuditLogRecord[]>('audit_logs', INITIAL_AUDIT_LOGS);
    return Array.isArray(logs) ? logs : INITIAL_AUDIT_LOGS;
  }

  getSystemHealth(): { status: string; storageAvailable: boolean; totalStudents: number; totalTeachers: number } {
    if (isSupabaseConfigured) return { status: schoolStore.getState().error ? 'degraded' : 'connected', storageAvailable: schoolStore.getState().phase === 'ready', totalStudents: this.getStudents().length, totalTeachers: this.getTeachers().length };
    let storageAvailable = true;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const testKey = `erp_health_test_${Date.now()}`;
        localStorage.setItem(testKey, 'test');
        localStorage.removeItem(testKey);
      }
    } catch {
      storageAvailable = false;
    }

    const students = this.getStudents();
    const teachers = this.getTeachers();

    return {
      status: storageAvailable ? 'healthy' : 'degraded',
      storageAvailable,
      totalStudents: students.length,
      totalTeachers: teachers.length,
    };
  }

  private logAudit(action: string, entity: string, entity_id: string, metadata: Record<string, unknown>): void {
    if (isSupabaseConfigured) return; // Database triggers write durable, authenticated audit events.
    try {
      const logs = this.getAuditLogs();
      const newLog: AuditLogRecord = {
        id: crypto.randomUUID(),
        actor_id: this.authorizationContext?.id || 'system-demo',
        action,
        entity,
        entity_id,
        metadata: metadata || {},
        created_at: new Date().toISOString(),
      };
      setStorage('audit_logs', [newLog, ...logs].slice(0, 200));
    } catch (error) {
      console.warn('Failed to write audit log:', error);
    }
  }
}

function INITIAL_SECTION_FALLBACK(): SectionRecord[] {
  return INITIAL_SECTIONS || [];
}

/** Maps every local mutation to the same action model shown in Staff Access. */
const OPERATION_PERMISSIONS = {
  promoteStudents: { module: 'enrollment', action: 'update' },
  publishExamResults: { module: 'results', action: 'update' },
  updateSettings: { module: 'settings', action: 'update' },
  toggleModule: { module: 'settings', action: 'update' },
  createAcademicYear: { module: 'academic_years', action: 'create' },
  setCurrentAcademicYear: { module: 'academic_years', action: 'update' },
  updateAcademicYear: { module: 'academic_years', action: 'update' },
  deleteAcademicYear: { module: 'academic_years', action: 'delete' },
  importDatabase: { module: 'settings', action: 'manage' },
  resetDatabaseToDefaults: { module: 'settings', action: 'manage' },
  initializeBlankInstitution: { module: 'settings', action: 'manage' },
  createClass: { module: 'classes', action: 'create' }, updateClass: { module: 'classes', action: 'update' }, deleteClass: { module: 'classes', action: 'delete' },
  createSection: { module: 'sections', action: 'create' }, updateSection: { module: 'sections', action: 'update' }, deleteSection: { module: 'sections', action: 'delete' },
  createSubject: { module: 'subjects', action: 'create' }, updateSubject: { module: 'subjects', action: 'update' }, deleteSubject: { module: 'subjects', action: 'delete' },
  createClassSubjectNote: { module: 'homework', action: 'create' }, deleteClassSubjectNote: { module: 'homework', action: 'delete' },
  createTeacher: { module: 'teachers', action: 'create' }, updateTeacher: { module: 'teachers', action: 'update' }, deleteTeacher: { module: 'teachers', action: 'delete' },
  createStudent: { module: 'enrollment', action: 'create' }, updateStudent: { module: 'students', action: 'update' }, deleteStudent: { module: 'students', action: 'delete' },
  createParent: { module: 'students', action: 'update' }, updateParent: { module: 'students', action: 'update' }, toggleParentPortal: { module: 'students', action: 'update' }, deleteParent: { module: 'students', action: 'delete' },
  createEnrollment: { module: 'enrollment', action: 'create' }, markAttendance: { module: 'attendance', action: 'create' },
  createHomework: { module: 'homework', action: 'create' }, updateHomework: { module: 'homework', action: 'update' }, deleteHomework: { module: 'homework', action: 'delete' }, gradeHomeworkSubmission: { module: 'homework', action: 'update' },
  createTest: { module: 'tests', action: 'create' }, updateTest: { module: 'tests', action: 'update' }, deleteTest: { module: 'tests', action: 'delete' }, saveTestMarks: { module: 'marks', action: 'create' },
  createExam: { module: 'exams', action: 'create' }, updateExam: { module: 'exams', action: 'update' }, deleteExam: { module: 'exams', action: 'delete' }, createExamSchedule: { module: 'exams', action: 'create' }, updateExamSchedule: { module: 'exams', action: 'update' }, deleteExamSchedule: { module: 'exams', action: 'delete' }, saveExamMarks: { module: 'marks', action: 'create' },
  updateGradingScales: { module: 'settings', action: 'update' },
  createFeeCategory: { module: 'fees', action: 'create' }, updateFeeCategory: { module: 'fees', action: 'update' }, createFeeStructure: { module: 'fees', action: 'create' }, updateFeeStructure: { module: 'fees', action: 'update' }, deleteFeeStructure: { module: 'fees', action: 'delete' }, applyFeeStructureToAllClasses: { module: 'fees', action: 'create' }, createStudentFee: { module: 'fees', action: 'create' }, updateStudentFee: { module: 'fees', action: 'update' }, deleteStudentFee: { module: 'fees', action: 'delete' }, generateClassFees: { module: 'fees', action: 'create' }, recordPayment: { module: 'fees', action: 'create' },
  createNotice: { module: 'notices', action: 'create' }, deleteNotice: { module: 'notices', action: 'delete' }, togglePinNotice: { module: 'notices', action: 'update' },
  savePeriodSchedule: { module: 'timetable', action: 'update' }, createTimetableSlot: { module: 'timetable', action: 'create' }, deleteTimetableSlot: { module: 'timetable', action: 'delete' },
  createMaterial: { module: 'study_materials', action: 'create' }, deleteMaterial: { module: 'study_materials', action: 'delete' }, issueCertificate: { module: 'certificates', action: 'create' },
  createAdmission: { module: 'admissions', action: 'create' }, updateAdmissionStatus: { module: 'admissions', action: 'update' }, acceptAdmission: { module: 'enrollment', action: 'create' },
  createBook: { module: 'library', action: 'create' }, issueBook: { module: 'library', action: 'create' }, returnBook: { module: 'library', action: 'update' },
  createVehicle: { module: 'transport', action: 'create' }, createRoute: { module: 'transport', action: 'create' }, createStop: { module: 'transport', action: 'create' }, allocateStudentTransport: { module: 'transport', action: 'create' },
  createDocument: { module: 'documents', action: 'create' }, deleteDocument: { module: 'documents', action: 'delete' },
  submitLeaveRequest: { module: 'staff_leave', action: 'create' }, updateLeaveStatus: { module: 'staff_leave', action: 'approve' }, cancelLeaveRequest: { module: 'staff_leave', action: 'update' },
} satisfies Record<string, ProtectedAction>;

const rawDataService = new DataService();

export const dataService = new Proxy(rawDataService, {
  get(target, property, receiver) {
    const value = Reflect.get(target, property, receiver);
    if (typeof property !== 'string' || typeof value !== 'function' || !OPERATION_PERMISSIONS[property as keyof typeof OPERATION_PERMISSIONS]) return value;
    return (...args: unknown[]) => {
      target.assertOperation(OPERATION_PERMISSIONS[property as keyof typeof OPERATION_PERMISSIONS]);
      return value.apply(target, args);
    };
  },
}) as DataService;


/** UI writes always resolve after persistence; synchronous reads use the authenticated memory snapshot. */
type MutationKey = keyof typeof OPERATION_PERMISSIONS;
type SchoolService = { [K in keyof DataService]: K extends MutationKey
  ? DataService[K] extends (...args: infer A) => infer R ? (...args: A) => Promise<R> : DataService[K]
  : DataService[K] };
export const schoolService = new Proxy(dataService, {
  get(target, property, receiver) {
    const value = Reflect.get(target, property, receiver);
    if (typeof property !== 'string' || typeof value !== 'function' || !(property in OPERATION_PERMISSIONS)) return typeof value === 'function' ? value.bind(target) : value;
    return async (...args: unknown[]) => {
      if (!isSupabaseConfigured) return value.apply(target, args);
      if (property === 'recordPayment') return schoolStore.recordPayment(args);
      return schoolStore.mutate(property, () => value.apply(target, args));
    };
  },
}) as unknown as SchoolService;
