// Auth types
export type UserRole = 'admin' | 'teacher' | 'parent';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  full_name: string;
  avatar_url?: string | null;
  phone?: string | null;
  permissions: string[];
  enabled_modules: string[];
}

// Module keys
export type ModuleKey =
  | 'dashboard' | 'students' | 'teachers'
  | 'classes' | 'sections' | 'subjects' | 'academic_years'
  | 'enrollment' | 'attendance' | 'tests' | 'exams'
  | 'marks' | 'results' | 'homework' | 'notices'
  | 'fees' | 'timetable' | 'study_materials' | 'documents'
  | 'certificates' | 'admissions' | 'library' | 'transport'
  | 'staff_leave' | 'messaging' | 'reports' | 'settings';

export const CORE_MODULES: ModuleKey[] = [
  'dashboard', 'students', 'teachers', 'classes', 'sections',
  'subjects', 'academic_years', 'enrollment', 'attendance', 'tests',
  'exams', 'marks', 'results', 'homework', 'notices'
];

export const OPTIONAL_MODULES: ModuleKey[] = [
  'fees', 'timetable', 'study_materials', 'documents', 'certificates',
  'admissions', 'library', 'transport', 'staff_leave', 'messaging', 'reports'
];

export const MODULE_INFO: Record<ModuleKey, { name: string; description: string; icon: string; dependencies?: ModuleKey[] }> = {
  dashboard: { name: 'Dashboard', description: 'School overview and analytics', icon: 'LayoutDashboard' },
  students: { name: 'Students', description: 'Student records and profiles', icon: 'Users' },
  teachers: { name: 'Teachers', description: 'Teacher profiles and assignments', icon: 'GraduationCap' },
  classes: { name: 'Classes', description: 'Class management', icon: 'School' },
  sections: { name: 'Sections', description: 'Section management', icon: 'LayoutGrid' },
  subjects: { name: 'Subjects', description: 'Subject configuration', icon: 'BookOpen' },
  academic_years: { name: 'Academic Years', description: 'Academic year management', icon: 'Calendar' },
  enrollment: { name: 'Enrollment', description: 'Student enrollment and promotion', icon: 'UserPlus', dependencies: ['students', 'classes'] },
  attendance: { name: 'Attendance', description: 'Daily attendance tracking', icon: 'CalendarCheck', dependencies: ['students', 'classes'] },
  tests: { name: 'Tests', description: 'Test management and marks', icon: 'FileText', dependencies: ['students', 'subjects'] },
  exams: { name: 'Exams', description: 'Examination management', icon: 'ClipboardList', dependencies: ['students', 'subjects'] },
  marks: { name: 'Marks', description: 'Marks entry and management', icon: 'PenLine', dependencies: ['students', 'subjects'] },
  results: { name: 'Results', description: 'Result compilation and report cards', icon: 'Award', dependencies: ['students', 'subjects', 'exams', 'marks'] },
  homework: { name: 'Homework', description: 'Homework assignments', icon: 'NotebookPen', dependencies: ['students', 'teachers', 'classes', 'subjects'] },
  notices: { name: 'Notices', description: 'School notices and announcements', icon: 'Megaphone' },
  fees: { name: 'Fees', description: 'Fee management and payments', icon: 'Wallet', dependencies: ['students', 'enrollment'] },
  timetable: { name: 'Timetable', description: 'Class and teacher timetables', icon: 'Clock', dependencies: ['classes', 'subjects', 'teachers'] },
  study_materials: { name: 'Study Materials', description: 'Notes, PDFs and resources', icon: 'FolderOpen', dependencies: ['classes', 'subjects'] },
  documents: { name: 'Documents', description: 'Document management', icon: 'Files' },
  certificates: { name: 'Certificates', description: 'Certificate generation', icon: 'ScrollText', dependencies: ['students'] },
  admissions: { name: 'Admissions', description: 'Admission applications', icon: 'ClipboardPlus' },
  library: { name: 'Library', description: 'Library management', icon: 'Library', dependencies: ['students'] },
  transport: { name: 'Transport', description: 'Transport routes and vehicles', icon: 'Bus', dependencies: ['students'] },
  staff_leave: { name: 'Staff Leave', description: 'Leave management', icon: 'CalendarOff' },
  messaging: { name: 'Messaging', description: 'Internal messaging', icon: 'MessageSquare' },
  reports: { name: 'Reports', description: 'Advanced reports and analytics', icon: 'BarChart3' },
  settings: { name: 'Settings', description: 'School configuration', icon: 'Settings' },
};

// Database record types
export interface SchoolSettings {
  id: string;
  name: string;
  logo_url: string | null;
  school_code: string | null;
  registration_number: string | null;
  affiliation_number: string | null;
  board: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  principal_name: string | null;
  vice_principal_name: string | null;
  motto: string | null;
  primary_color: string;
  secondary_color: string;
  working_days?: string[] | null;
  currency_symbol?: string;
  currency_code?: string;
  date_format?: string;
  institution_type?: string;
  created_at: string;
  updated_at: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: 'draft' | 'active' | 'completed' | 'archived';
  is_current: boolean;
  created_at: string;
}

export interface ClassRecord {
  id: string;
  name: string;
  code: string | null;
  display_order: number;
  academic_year_id: string;
  class_teacher_id: string | null;
  description: string | null;
  status: 'active' | 'inactive';
  created_at: string;
  // joined
  academic_year?: AcademicYear;
  class_teacher?: TeacherRecord;
  sections?: SectionRecord[];
  _count?: { sections?: number; enrollments?: number };
}

export interface SectionRecord {
  id: string;
  class_id: string;
  name: string;
  code: string | null;
  class_teacher_id: string | null;
  room: string | null;
  capacity: number | null;
  status: 'active' | 'inactive';
  created_at: string;
  class?: ClassRecord;
  class_teacher?: TeacherRecord;
}

export interface SubjectRecord {
  id: string;
  name: string;
  code: string | null;
  class_id: string;
  section_id: string | null;
  teacher_id: string | null;
  max_marks: number | null;
  passing_marks: number | null;
  weightage: number | null;
  subject_type: 'core' | 'optional' | 'practical' | 'elective';
  status: 'active' | 'inactive';
  created_at: string;
  class?: ClassRecord;
  teacher?: TeacherRecord;
}

export interface StudentRecord {
  id: string;
  photo_url: string | null;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  full_name: string;
  date_of_birth: string | null;
  gender: 'male' | 'female' | 'other';
  blood_group: string | null;
  student_id: string;
  admission_number: string;
  admission_date: string | null;
  roll_number: string | null;
  nationality: string | null;
  category: string | null;
  religion: string | null;
  father_name: string | null;
  mother_name: string | null;
  guardian_name: string | null;
  father_phone: string | null;
  mother_phone: string | null;
  guardian_phone: string | null;
  father_email: string | null;
  mother_email: string | null;
  guardian_email: string | null;
  guardian_relationship: string | null;
  primary_guardian: string | null;
  emergency_contact: string | null;
  emergency_contact_number: string | null;
  emergency_relationship: string | null;
  phone: string | null;
  email: string | null;
  address_line1: string | null;
  address_line2: string | null;
  village_town: string | null;
  district: string | null;
  state: string | null;
  pin_code: string | null;
  country: string | null;
  medical_condition: string | null;
  allergies: string | null;
  medications: string | null;
  doctor_name: string | null;
  doctor_phone: string | null;
  government_id: string | null;
  previous_school: string | null;
  previous_class: string | null;
  scholarship: string | null;
  remarks: string | null;
  status: 'active' | 'inactive' | 'transferred' | 'graduated' | 'withdrawn';
  elective_subject_ids?: string[];
  created_at: string;
  updated_at: string;
  // joined
  current_enrollment?: EnrollmentRecord;
}

export interface ParentRecord {
  id: string;
  user_id: string;
  name: string;
  relationship: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  occupation: string | null;
  primary_contact: boolean;
  portal_status: 'active' | 'inactive';
  created_at: string;
  children?: StudentRecord[];
}

export interface TeacherRecord {
  id: string;
  user_id: string;
  photo_url: string | null;
  first_name: string;
  last_name: string;
  employee_id: string;
  date_of_birth: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  joining_date: string | null;
  designation: string | null;
  department: string | null;
  employment_type: 'full_time' | 'part_time' | 'contract';
  status: 'active' | 'inactive';
  created_at: string;
}

export interface EnrollmentRecord {
  id: string;
  student_id: string;
  academic_year_id: string;
  class_id: string;
  section_id: string | null;
  roll_number: string | null;
  admission_type: 'new' | 'transfer' | 're_admission';
  house: string | null;
  status: 'active' | 'promoted' | 'transferred' | 'graduated' | 'withdrawn';
  created_at: string;
  academic_year?: AcademicYear;
  class?: ClassRecord;
  section?: SectionRecord;
  student?: StudentRecord;
}

export interface AttendanceRecord {
  subject_id?: string | null;
  period?: number | null;
  id: string;
  student_id: string;
  class_id: string;
  section_id: string | null;
  date: string;
  status: 'present' | 'absent' | 'late' | 'half_day' | 'leave' | 'excused';
  remarks: string | null;
  marked_by: string | null;
  created_at: string;
  student?: StudentRecord;
}

export interface HomeworkRecord {
  id: string;
  title: string;
  description: string | null;
  class_id: string;
  section_id: string | null;
  subject_id: string | null;
  teacher_id: string | null;
  assigned_date: string;
  due_date: string;
  max_marks: number | null;
  attachment_url: string | null;
  submission_required: boolean;
  status: 'draft' | 'published' | 'closed';
  created_at: string;
  class?: ClassRecord;
  subject?: SubjectRecord;
}

export interface TestRecord {
  id: string;
  name: string;
  class_id: string;
  section_id: string | null;
  subject_id: string | null;
  teacher_id: string | null;
  date: string | null;
  max_marks: number;
  passing_marks: number | null;
  status: 'draft' | 'published' | 'completed' | 'archived';
  created_at: string;
  class?: ClassRecord;
  subject?: SubjectRecord;
}

export interface ExamRecord {
  id: string;
  name: string;
  exam_type: string | null;
  academic_year_id: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  status: 'draft' | 'scheduled' | 'in_progress' | 'completed' | 'published';
  created_at: string;
}

export interface HomeworkSubmission {
  id: string;
  homework_id: string;
  student_id: string;
  content: string | null;
  attachment_url: string | null;
  marks: number | null;
  feedback: string | null;
  status: 'pending' | 'submitted' | 'late' | 'reviewed';
  submitted_at: string | null;
  reviewed_at: string | null;
  created_at: string;
  student?: StudentRecord;
  homework?: HomeworkRecord;
}

export interface TestResultRecord {
  id: string;
  test_id: string;
  student_id: string;
  marks: number | null;
  percentage: number | null;
  grade: string | null;
  remarks: string | null;
  status: 'draft' | 'submitted' | 'published';
  created_at: string;
  updated_at: string;
  student?: StudentRecord;
  test?: TestRecord;
}

export interface ExamSubjectRecord {
  id: string;
  exam_id: string;
  subject_id: string;
  class_id: string;
  section_id: string | null;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  max_marks: number;
  passing_marks: number | null;
  room: string | null;
  invigilator_id: string | null;
  created_at: string;
  subject?: SubjectRecord;
  invigilator?: TeacherRecord;
  class?: ClassRecord;
}

export interface ExamResultRecord {
  id: string;
  exam_id: string;
  student_id: string;
  subject_id: string;
  marks: number | null;
  grade: string | null;
  remarks: string | null;
  status: 'draft' | 'submitted' | 'published';
  created_at: string;
  updated_at: string;
  student?: StudentRecord;
  subject?: SubjectRecord;
}

export interface NoticeRecord {
  id: string;
  title: string;
  content: string;
  audience: 'everyone' | 'teachers' | 'parents' | 'class' | 'section';
  priority: 'normal' | 'important' | 'urgent';
  status: 'draft' | 'published' | 'archived';
  publish_date: string | null;
  expiry_date: string | null;
  attachment_url: string | null;
  author_id: string | null;
  created_at: string;
}

export interface FeeCategory {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

export interface FeeStructure {
  id: string;
  academic_year_id: string;
  class_id: string;
  fee_category_id: string;
  frequency: 'one_time' | 'monthly' | 'quarterly' | 'half_yearly' | 'yearly';
  amount: number;
  due_date: string | null;
  late_fee: number | null;
  discount_allowed: boolean;
}

export interface StudentFee {
  id: string;
  student_id: string;
  academic_year_id: string;
  fee_structure_id: string;
  amount: number;
  discount: number;
  final_amount: number;
  paid: number;
  pending: number;
  due_date: string | null;
  status: 'paid' | 'partially_paid' | 'pending' | 'overdue' | 'waived';
  student?: StudentRecord;
}

export interface Payment {
  id: string;
  student_id: string;
  student_fee_id: string;
  amount: number;
  payment_date: string;
  payment_method: 'cash' | 'cheque' | 'bank_transfer' | 'online' | 'other';
  reference_number: string | null;
  remarks: string | null;
  recorded_by: string | null;
}

export interface Receipt {
  id: string;
  receipt_number: string;
  payment_id: string;
  student_id: string;
  amount: number;
  balance: number;
  created_at: string;
}

export interface LibraryTransaction {
  id: string;
  student_id: string;
  book_id: string;
  issue_date: string;
  due_date: string;
  returned_date: string | null;
  issued_by: string | null;
  status: 'issued' | 'returned' | 'overdue' | 'lost' | 'damaged';
  fine: number;
  created_at?: string;
  updated_at?: string;
}

export interface StudentTransport {
  id: string;
  student_id: string;
  route_id: string;
  stop_id: string | null;
  vehicle_id: string | null;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'inactive';
  created_at?: string;
  updated_at?: string;
}

export interface BookRecord {
  id: string;
  title: string;
  isbn: string | null;
  author: string | null;
  publisher: string | null;
  category: string | null;
  total_copies: number;
  available_copies: number;
}

export interface VehicleRecord {
  id: string;
  vehicle_number: string;
  vehicle_type: string | null;
  capacity: number | null;
  driver_name: string | null;
  driver_phone: string | null;
  status: 'active' | 'inactive' | 'maintenance';
}

export interface RouteRecord {
  id: string;
  name: string;
  vehicle_id: string | null;
  description: string | null;
  status: 'active' | 'inactive';
  stops?: StopRecord[];
}

export interface StopRecord {
  id: string;
  route_id: string;
  name: string;
  pickup_time: string | null;
  drop_time: string | null;
  location: string | null;
  display_order: number;
}

export interface LeaveRequestRecord {
  id: string;
  user_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
}

export interface AuditLogRecord {
  id: string;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface SchoolModule {
  id: string;
  module_key: ModuleKey;
  name: string;
  description: string | null;
  is_core: boolean;
  is_enabled: boolean;
  dependencies: string[] | null;
  icon: string | null;
  display_order: number;
}

export interface GradeConfig {
  id: string;
  name: string;
  min_percentage: number;
  max_percentage: number;
  description: string | null;
  is_passing: boolean;
  display_order: number;
}

export interface CertificateRecord {
  id: string;
  certificate_type: 'bonafide' | 'character' | 'study' | 'transfer' | 'custom';
  student_id: string;
  certificate_number: string;
  issue_date: string;
  purpose: string | null;
  remarks: string | null;
  signatory: string | null;
  status: 'draft' | 'issued' | 'revoked';
  student?: StudentRecord;
}

export interface AdmissionRecord {
  id: string;
  application_number: string;
  student_name: string;
  date_of_birth: string | null;
  gender: string | null;
  parent_name: string | null;
  parent_phone: string | null;
  parent_email: string | null;
  previous_school: string | null;
  applying_class_id: string | null;
  application_date: string;
  status: 'pending' | 'under_review' | 'accepted' | 'rejected' | 'waitlisted';
  remarks: string | null;
}

export interface TimetableEntry {
  academic_year_id?: string;
  id: string;
  class_id: string;
  section_id: string | null;
  subject_id: string | null;
  teacher_id: string | null;
  day: string;
  period: number;
  start_time: string;
  end_time: string;
  room: string | null;
  subject?: SubjectRecord;
  teacher?: TeacherRecord;
}

export interface StudyMaterialRecord {
  id: string;
  title: string;
  description: string | null;
  class_id: string | null;
  subject_id: string | null;
  material_type: string;
  file_url: string | null;
  external_url: string | null;
  teacher_id: string | null;
  status: 'draft' | 'published' | 'archived';
}

export interface DocumentRecord {
  id: string;
  name: string;
  document_type: string;
  owner_type: 'student' | 'teacher' | 'staff';
  owner_id: string;
  file_url: string;
  issue_date: string | null;
  expiry_date: string | null;
  visibility: 'public' | 'private' | 'restricted';
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
  owner_name?: string;
}

export interface StudentSubjectMark {
  subject_id: string;
  subject_name: string;
  code: string;
  max_marks: number;
  passing_marks: number;
  marks_obtained: number;
  grade: string;
  remarks: string;
}

export interface StudentReportCard {
  exam_id: string;
  exam_name: string;
  academic_year: string;
  student_id: string;
  marks: StudentSubjectMark[];
  total_obtained: number;
  total_max: number;
  percentage: number;
  grade: string;
  rank: number;
  result_status: 'Pass' | 'Fail';
  attendance_percentage: number;
  teacher_remarks: string;
}

export interface PeriodDefinition {
  period: number;
  label: string;
  startTime: string;
  endTime: string;
  isBreak?: boolean;
}

export interface ClassSubjectNote {
  id: string;
  class_id: string;
  section_id?: string | null;
  subject_id: string;
  teacher_id: string;
  teacher_name: string;
  title: string;
  content: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  attachment_size?: number | null;
  created_at: string;
  class?: ClassRecord;
  subject?: SubjectRecord;
}

export interface StudentAcademicSummary {
  student_id: string;
  student: StudentRecord;
  class_name: string;
  section_name: string;
  roll_number: string;
  core_subjects: SubjectRecord[];
  elective_subjects: SubjectRecord[];
  test_total_obtained: number;
  test_total_max: number;
  test_percentage: number;
  exam_total_obtained: number;
  exam_total_max: number;
  exam_percentage: number;
  overall_percentage: number;
  overall_grade: string;
  attendance_total_days: number;
  attendance_present_days: number;
  attendance_percentage: number;
  rank_in_class: number;
  rank_in_school: number;
  subject_breakdowns: {
    subject_id: string;
    subject_name: string;
    subject_code: string | null;
    subject_type: 'core' | 'optional' | 'practical' | 'elective';
    teacher_name?: string;
    test_marks_obtained: number;
    test_max_marks: number;
    unit_test_marks: number | null;
    quarterly_marks: number | null;
    mid_term_marks: number | null;
    pre_final_marks: number | null;
    final_marks: number | null;
    exam_marks_obtained: number;
    exam_max_marks: number;
    total_obtained: number;
    total_max: number;
    percentage: number;
    grade: string;
  }[];
}

export interface LeaderboardEntry {
  rank: number;
  student_id: string;
  student_name: string;
  roll_number: string;
  class_id: string;
  class_name: string;
  section_name: string;
  photo_url?: string | null;
  elective_names: string[];
  attendance_percentage: number;
  overall_percentage: number;
  overall_grade: string;
  total_marks_obtained: number;
  total_max_marks: number;
}
