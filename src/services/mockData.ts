import type {
  SchoolSettings,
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
  SchoolModule,
  CertificateRecord,
  AdmissionRecord,
  TimetableEntry,
  StudyMaterialRecord,
  DocumentRecord,
  HomeworkSubmission,
  TestResultRecord,
  ExamSubjectRecord,
  ExamResultRecord,
  GradeConfig,
  ClassSubjectNote,
} from '@/types';

export const INITIAL_SETTINGS: SchoolSettings = {
  id: 'set-1',
  name: 'Sunrise Academy',
  logo_url: null,
  school_code: 'SA-2025',
  registration_number: 'REG/2012/8892',
  affiliation_number: 'CBSE/AFF/93021',
  board: 'CBSE',
  address: '123 Education Boulevard, Tech City',
  city: 'Bengaluru',
  state: 'Karnataka',
  country: 'India',
  phone: '+91 80 2345 6789',
  email: 'contact@sunriseacademy.edu',
  website: 'https://sunriseacademy.edu',
  principal_name: 'Dr. Rajesh Sharma',
  vice_principal_name: 'Mrs. Ananya Sen',
  motto: 'Excellence in Education and Character',
  primary_color: '#1e40af',
  secondary_color: '#3b82f6',
  institution_type: 'k12',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const INITIAL_MODULES: SchoolModule[] = [
  { id: 'm-1', module_key: 'dashboard', name: 'Dashboard', description: 'School overview and metrics', is_core: true, is_enabled: true, dependencies: null, icon: 'LayoutDashboard', display_order: 1 },
  { id: 'm-2', module_key: 'students', name: 'Students', description: 'Student records and academic history', is_core: true, is_enabled: true, dependencies: null, icon: 'Users', display_order: 2 },
  { id: 'm-3', module_key: 'teachers', name: 'Teachers', description: 'Staff directory and subject assignments', is_core: true, is_enabled: true, dependencies: null, icon: 'GraduationCap', display_order: 3 },
  { id: 'm-5', module_key: 'classes', name: 'Classes', description: 'Class configuration', is_core: true, is_enabled: true, dependencies: null, icon: 'School', display_order: 4 },
  { id: 'm-6', module_key: 'sections', name: 'Sections', description: 'Section divisions and capacities', is_core: true, is_enabled: true, dependencies: ['classes'], icon: 'LayoutGrid', display_order: 6 },
  { id: 'm-7', module_key: 'subjects', name: 'Subjects', description: 'Subject curriculum and teachers', is_core: true, is_enabled: true, dependencies: ['classes'], icon: 'BookOpen', display_order: 7 },
  { id: 'm-8', module_key: 'academic_years', name: 'Academic Years', description: 'Academic sessions management', is_core: true, is_enabled: true, dependencies: null, icon: 'Calendar', display_order: 8 },
  { id: 'm-9', module_key: 'enrollment', name: 'Enrollment', description: 'Yearly enrollment and promotions', is_core: true, is_enabled: true, dependencies: ['students', 'classes'], icon: 'UserPlus', display_order: 9 },
  { id: 'm-10', module_key: 'attendance', name: 'Attendance', description: 'Daily and period-wise attendance', is_core: true, is_enabled: true, dependencies: ['students', 'classes'], icon: 'CalendarCheck', display_order: 10 },
  { id: 'm-11', module_key: 'homework', name: 'Homework', description: 'Homework assignments and submissions', is_core: true, is_enabled: true, dependencies: ['students', 'teachers', 'subjects'], icon: 'NotebookPen', display_order: 11 },
  { id: 'm-12', module_key: 'tests', name: 'Tests', description: 'Classroom tests and continuous evaluation', is_core: true, is_enabled: true, dependencies: ['students', 'subjects'], icon: 'FileText', display_order: 12 },
  { id: 'm-13', module_key: 'exams', name: 'Exams', description: 'Formal term and annual examinations', is_core: true, is_enabled: true, dependencies: ['students', 'subjects'], icon: 'ClipboardList', display_order: 13 },
  { id: 'm-14', module_key: 'marks', name: 'Marks', description: 'Marks entry and grading', is_core: true, is_enabled: true, dependencies: ['students', 'subjects'], icon: 'PenLine', display_order: 14 },
  { id: 'm-15', module_key: 'results', name: 'Results', description: 'Report cards and compiled results', is_core: true, is_enabled: true, dependencies: ['exams', 'marks'], icon: 'Award', display_order: 15 },
  { id: 'm-16', module_key: 'notices', name: 'Notices', description: 'School announcements and circulars', is_core: true, is_enabled: true, dependencies: null, icon: 'Megaphone', display_order: 16 },
  { id: 'm-17', module_key: 'fees', name: 'Fees & Finance', description: 'Fee structures, collections and receipts', is_core: false, is_enabled: true, dependencies: ['students', 'enrollment'], icon: 'Wallet', display_order: 17 },
  { id: 'm-18', module_key: 'timetable', name: 'Timetable', description: 'Class and teacher weekly schedule', is_core: false, is_enabled: true, dependencies: ['classes', 'subjects', 'teachers'], icon: 'Clock', display_order: 18 },
  { id: 'm-19', module_key: 'study_materials', name: 'Study Materials', description: 'Lesson notes, question papers and links', is_core: false, is_enabled: true, dependencies: ['subjects'], icon: 'FolderOpen', display_order: 19 },
  { id: 'm-20', module_key: 'documents', name: 'Documents', description: 'Student and staff document archives', is_core: false, is_enabled: true, dependencies: null, icon: 'Files', display_order: 20 },
  { id: 'm-21', module_key: 'certificates', name: 'Certificates', description: 'Bonafide, Transfer and Character certificates', is_core: false, is_enabled: true, dependencies: ['students'], icon: 'ScrollText', display_order: 21 },
  { id: 'm-22', module_key: 'admissions', name: 'Admissions', description: 'Online applications and review workflow', is_core: false, is_enabled: true, dependencies: ['classes'], icon: 'ClipboardPlus', display_order: 22 },
  { id: 'm-23', module_key: 'library', name: 'Library', description: 'Book inventory, issues and returns', is_core: false, is_enabled: true, dependencies: ['students'], icon: 'Library', display_order: 23 },
  { id: 'm-24', module_key: 'transport', name: 'Transport', description: 'Buses, routes, pickup stops and tracking', is_core: false, is_enabled: true, dependencies: ['students'], icon: 'Bus', display_order: 24 },
  { id: 'm-25', module_key: 'staff_leave', name: 'Staff Leave', description: 'Teacher leave requests and approvals', is_core: false, is_enabled: true, dependencies: ['teachers'], icon: 'CalendarOff', display_order: 25 },
  { id: 'm-26', module_key: 'reports', name: 'Reports', description: 'Comprehensive student and financial analytics', is_core: false, is_enabled: true, dependencies: null, icon: 'BarChart3', display_order: 26 },
  { id: 'm-27', module_key: 'settings', name: 'Settings', description: 'School profile, branding and module toggles', is_core: false, is_enabled: true, dependencies: null, icon: 'Settings', display_order: 27 },
];

export const INITIAL_YEARS: AcademicYear[] = [
  { id: 'ay-2025', name: '2025–2026', start_date: '2025-04-01', end_date: '2026-03-31', status: 'active', is_current: true, created_at: '2025-01-01T00:00:00Z' },
  { id: 'ay-2024', name: '2024–2025', start_date: '2024-04-01', end_date: '2025-03-31', status: 'completed', is_current: false, created_at: '2024-01-01T00:00:00Z' },
];

export const INITIAL_TEACHERS: TeacherRecord[] = [
  { id: 'tch-1', user_id: 'usr-teacher-1', photo_url: null, first_name: 'Ravi', last_name: 'Kumar', employee_id: 'EMP-01', date_of_birth: '1985-05-12', gender: 'male', phone: '+91 98765 43210', email: 'teacher@school.com', address: '45 Green Park, Bengaluru', joining_date: '2020-06-01', designation: 'Senior Mathematics Teacher', department: 'Mathematics', employment_type: 'full_time', status: 'active', created_at: '2020-06-01T00:00:00Z' },
  { id: 'tch-2', user_id: 'usr-teacher-2', photo_url: null, first_name: 'Priya', last_name: 'Menon', employee_id: 'EMP-02', date_of_birth: '1988-08-20', gender: 'female', phone: '+91 98765 43211', email: 'priya.menon@school.com', address: '12 Palm Meadows, Bengaluru', joining_date: '2021-04-15', designation: 'Science Faculty', department: 'Science', employment_type: 'full_time', status: 'active', created_at: '2021-04-15T00:00:00Z' },
  { id: 'tch-3', user_id: 'usr-teacher-3', photo_url: null, first_name: 'Arjun', last_name: 'Desai', employee_id: 'EMP-03', date_of_birth: '1990-11-15', gender: 'male', phone: '+91 98765 43212', email: 'arjun.desai@school.com', address: '88 Lakeview, Bengaluru', joining_date: '2022-01-10', designation: 'English Teacher', department: 'Languages', employment_type: 'full_time', status: 'active', created_at: '2022-01-10T00:00:00Z' },
  { id: 'tch-4', user_id: 'usr-teacher-4', photo_url: null, first_name: 'Kavita', last_name: 'Joshi', employee_id: 'EMP-04', date_of_birth: '1992-03-30', gender: 'female', phone: '+91 98765 43213', email: 'kavita.joshi@school.com', address: '19 Rose Garden, Bengaluru', joining_date: '2022-06-01', designation: 'Social Science Teacher', department: 'Social Studies', employment_type: 'full_time', status: 'active', created_at: '2022-06-01T00:00:00Z' },
];

export const INITIAL_CLASSES: ClassRecord[] = [
  { id: 'cls-10', name: 'Class 10', code: 'C10', display_order: 10, academic_year_id: 'ay-2025', class_teacher_id: 'tch-1', description: 'Secondary Board Year', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'cls-9', name: 'Class 9', code: 'C9', display_order: 9, academic_year_id: 'ay-2025', class_teacher_id: 'tch-2', description: 'Secondary First Year', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'cls-8', name: 'Class 8', code: 'C8', display_order: 8, academic_year_id: 'ay-2025', class_teacher_id: 'tch-3', description: 'Middle School', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'cls-7', name: 'Class 7', code: 'C7', display_order: 7, academic_year_id: 'ay-2025', class_teacher_id: 'tch-4', description: 'Middle School', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'cls-6', name: 'Class 6', code: 'C6', display_order: 6, academic_year_id: 'ay-2025', class_teacher_id: null, description: 'Middle School Entry', status: 'active', created_at: '2025-01-01T00:00:00Z' },
];

export const INITIAL_SECTIONS: SectionRecord[] = [
  { id: 'sec-10a', class_id: 'cls-10', name: 'A', code: '10-A', class_teacher_id: 'tch-1', room: 'Room 301', capacity: 40, status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'sec-10b', class_id: 'cls-10', name: 'B', code: '10-B', class_teacher_id: 'tch-2', room: 'Room 302', capacity: 40, status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'sec-9a', class_id: 'cls-9', name: 'A', code: '9-A', class_teacher_id: 'tch-3', room: 'Room 201', capacity: 40, status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'sec-8a', class_id: 'cls-8', name: 'A', code: '8-A', class_teacher_id: 'tch-4', room: 'Room 101', capacity: 40, status: 'active', created_at: '2025-01-01T00:00:00Z' },
];

export const INITIAL_SUBJECTS: SubjectRecord[] = [
  { id: 'sbj-1', name: 'Mathematics', code: 'MATH-10', class_id: 'cls-10', section_id: null, teacher_id: 'tch-1', max_marks: 100, passing_marks: 35, weightage: 100, subject_type: 'core', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'sbj-2', name: 'Science', code: 'SCI-10', class_id: 'cls-10', section_id: null, teacher_id: 'tch-2', max_marks: 100, passing_marks: 35, weightage: 100, subject_type: 'core', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'sbj-3', name: 'English', code: 'ENG-10', class_id: 'cls-10', section_id: null, teacher_id: 'tch-3', max_marks: 100, passing_marks: 35, weightage: 100, subject_type: 'core', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'sbj-4', name: 'Social Science', code: 'SST-10', class_id: 'cls-10', section_id: null, teacher_id: 'tch-4', max_marks: 100, passing_marks: 35, weightage: 100, subject_type: 'core', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'sbj-5', name: 'Computer Science', code: 'CS-10', class_id: 'cls-10', section_id: null, teacher_id: 'tch-1', max_marks: 100, passing_marks: 35, weightage: 100, subject_type: 'elective', status: 'active', created_at: '2025-01-01T00:00:00Z' },
  { id: 'sbj-6', name: 'French', code: 'FR-10', class_id: 'cls-10', section_id: null, teacher_id: 'tch-3', max_marks: 100, passing_marks: 35, weightage: 100, subject_type: 'elective', status: 'active', created_at: '2025-01-01T00:00:00Z' },
];

// Parents (Login Accounts)
export const INITIAL_PARENTS: ParentRecord[] = [
  { id: 'prt-1', user_id: 'usr-parent-1', name: 'Sunita Sharma', relationship: 'Mother', phone: '+91 99887 76655', email: 'parent@school.com', address: 'Flat 402, Sunshine Apts, Bengaluru', occupation: 'Software Engineer', primary_contact: true, portal_status: 'active', created_at: '2024-04-01T00:00:00Z' },
  { id: 'prt-2', user_id: 'usr-parent-2', name: 'Vikram Verma', relationship: 'Father', phone: '+91 99887 76656', email: 'vikram.verma@example.com', address: '12 Defence Colony, Bengaluru', occupation: 'Banker', primary_contact: true, portal_status: 'active', created_at: '2024-04-01T00:00:00Z' },
];

// Students (Database records only - NO LOGIN ACCOUNTS)
export const INITIAL_STUDENTS: StudentRecord[] = [
  {
    id: 'std-1',
    photo_url: null,
    first_name: 'Aarav',
    middle_name: null,
    last_name: 'Sharma',
    full_name: 'Aarav Sharma',
    date_of_birth: '2010-06-15',
    gender: 'male',
    blood_group: 'O+',
    student_id: 'STU-2025-001',
    admission_number: 'ADM-001',
    admission_date: '2021-04-05',
    roll_number: '1001',
    nationality: 'Indian',
    category: 'General',
    religion: 'Hindu',
    father_name: 'Rajesh Sharma',
    mother_name: 'Sunita Sharma',
    guardian_name: 'Sunita Sharma',
    father_phone: '+91 99887 76654',
    mother_phone: '+91 99887 76655',
    guardian_phone: '+91 99887 76655',
    father_email: 'rajesh.sharma@example.com',
    mother_email: 'parent@school.com',
    guardian_email: 'parent@school.com',
    guardian_relationship: 'Mother',
    primary_guardian: 'Mother',
    emergency_contact: 'Sunita Sharma',
    emergency_contact_number: '+91 99887 76655',
    emergency_relationship: 'Mother',
    phone: null,
    email: null,
    address_line1: 'Flat 402, Sunshine Apts',
    address_line2: 'Koramangala 4th Block',
    village_town: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    pin_code: '560034',
    country: 'India',
    medical_condition: null,
    allergies: 'Peanuts',
    medications: null,
    doctor_name: 'Dr. C. K. Rao',
    doctor_phone: '+91 80 5544 3322',
    government_id: '9845-1234-5678',
    previous_school: 'City Montessori School',
    previous_class: 'Class 5',
    scholarship: null,
    remarks: 'Consistent academic performer, interested in robotics',
    status: 'active',
    elective_subject_ids: ['sbj-5'],
    created_at: '2021-04-05T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
  {
    id: 'std-2',
    photo_url: null,
    first_name: 'Diya',
    middle_name: null,
    last_name: 'Sharma',
    full_name: 'Diya Sharma',
    date_of_birth: '2013-09-22',
    gender: 'female',
    blood_group: 'B+',
    student_id: 'STU-2025-002',
    admission_number: 'ADM-002',
    admission_date: '2023-04-10',
    roll_number: '801',
    nationality: 'Indian',
    category: 'General',
    religion: 'Hindu',
    father_name: 'Rajesh Sharma',
    mother_name: 'Sunita Sharma',
    guardian_name: 'Sunita Sharma',
    father_phone: '+91 99887 76654',
    mother_phone: '+91 99887 76655',
    guardian_phone: '+91 99887 76655',
    father_email: 'rajesh.sharma@example.com',
    mother_email: 'parent@school.com',
    guardian_email: 'parent@school.com',
    guardian_relationship: 'Mother',
    primary_guardian: 'Mother',
    emergency_contact: 'Sunita Sharma',
    emergency_contact_number: '+91 99887 76655',
    emergency_relationship: 'Mother',
    phone: null,
    email: null,
    address_line1: 'Flat 402, Sunshine Apts',
    address_line2: 'Koramangala 4th Block',
    village_town: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    pin_code: '560034',
    country: 'India',
    medical_condition: null,
    allergies: null,
    medications: null,
    doctor_name: null,
    doctor_phone: null,
    government_id: '9845-1234-9999',
    previous_school: 'Little Angels School',
    previous_class: 'Class 4',
    scholarship: null,
    remarks: 'Active in performing arts and choir',
    status: 'active',
    elective_subject_ids: ['sbj-6'],
    created_at: '2023-04-10T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
  {
    id: 'std-3',
    photo_url: null,
    first_name: 'Ananya',
    middle_name: null,
    last_name: 'Verma',
    full_name: 'Ananya Verma',
    date_of_birth: '2010-03-18',
    gender: 'female',
    blood_group: 'A+',
    student_id: 'STU-2025-003',
    admission_number: 'ADM-003',
    admission_date: '2022-04-12',
    roll_number: '1002',
    nationality: 'Indian',
    category: 'General',
    religion: 'Hindu',
    father_name: 'Vikram Verma',
    mother_name: 'Pooja Verma',
    guardian_name: 'Vikram Verma',
    father_phone: '+91 99887 76656',
    mother_phone: null,
    guardian_phone: '+91 99887 76656',
    father_email: 'vikram.verma@example.com',
    mother_email: null,
    guardian_email: 'vikram.verma@example.com',
    guardian_relationship: 'Father',
    primary_guardian: 'Father',
    emergency_contact: 'Vikram Verma',
    emergency_contact_number: '+91 99887 76656',
    emergency_relationship: 'Father',
    phone: null,
    email: null,
    address_line1: '12 Defence Colony',
    address_line2: 'Indiranagar',
    village_town: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    pin_code: '560038',
    country: 'India',
    medical_condition: null,
    allergies: null,
    medications: null,
    doctor_name: null,
    doctor_phone: null,
    government_id: '7766-5544-3322',
    previous_school: null,
    previous_class: null,
    scholarship: 'Merit 2024',
    remarks: 'House captain candidate',
    status: 'active',
    created_at: '2022-04-12T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
  {
    id: 'std-4',
    photo_url: null,
    first_name: 'Rohan',
    middle_name: null,
    last_name: 'Patel',
    full_name: 'Rohan Patel',
    date_of_birth: '2010-12-05',
    gender: 'male',
    blood_group: 'AB+',
    student_id: 'STU-2025-004',
    admission_number: 'ADM-004',
    admission_date: '2021-04-05',
    roll_number: '1003',
    nationality: 'Indian',
    category: 'OBC',
    religion: 'Hindu',
    father_name: 'Dinesh Patel',
    mother_name: 'Meena Patel',
    guardian_name: 'Dinesh Patel',
    father_phone: '+91 98888 11111',
    mother_phone: null,
    guardian_phone: '+91 98888 11111',
    father_email: 'dinesh.patel@example.com',
    mother_email: null,
    guardian_email: 'dinesh.patel@example.com',
    guardian_relationship: 'Father',
    primary_guardian: 'Father',
    emergency_contact: 'Dinesh Patel',
    emergency_contact_number: '+91 98888 11111',
    emergency_relationship: 'Father',
    phone: null,
    email: null,
    address_line1: '78 Ring Road',
    address_line2: null,
    village_town: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    pin_code: '560078',
    country: 'India',
    medical_condition: null,
    allergies: null,
    medications: null,
    doctor_name: null,
    doctor_phone: null,
    government_id: null,
    previous_school: null,
    previous_class: null,
    scholarship: null,
    remarks: 'Sports representative for athletics',
    status: 'active',
    created_at: '2021-04-05T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
];

// Parent-Student Relationships
export const INITIAL_PARENT_STUDENTS = [
  { parent_id: 'prt-1', student_id: 'std-1', relationship: 'Son' },
  { parent_id: 'prt-1', student_id: 'std-2', relationship: 'Daughter' },
  { parent_id: 'prt-2', student_id: 'std-3', relationship: 'Daughter' },
];

// Enrollments
export const INITIAL_ENROLLMENTS: EnrollmentRecord[] = [
  { id: 'enr-1', student_id: 'std-1', academic_year_id: 'ay-2025', class_id: 'cls-10', section_id: 'sec-10a', roll_number: '1001', admission_type: 'new', house: 'Blue House', status: 'active', created_at: '2025-04-01T00:00:00Z' },
  { id: 'enr-2', student_id: 'std-2', academic_year_id: 'ay-2025', class_id: 'cls-8', section_id: 'sec-8a', roll_number: '801', admission_type: 'new', house: 'Red House', status: 'active', created_at: '2025-04-01T00:00:00Z' },
  { id: 'enr-3', student_id: 'std-3', academic_year_id: 'ay-2025', class_id: 'cls-10', section_id: 'sec-10a', roll_number: '1002', admission_type: 'new', house: 'Green House', status: 'active', created_at: '2025-04-01T00:00:00Z' },
  { id: 'enr-4', student_id: 'std-4', academic_year_id: 'ay-2025', class_id: 'cls-10', section_id: 'sec-10a', roll_number: '1003', admission_type: 'new', house: 'Yellow House', status: 'active', created_at: '2025-04-01T00:00:00Z' },
];

// Attendance Records (last few days)
export const INITIAL_ATTENDANCE: AttendanceRecord[] = [
  { id: 'att-1', student_id: 'std-1', class_id: 'cls-10', section_id: 'sec-10a', date: '2026-10-15', status: 'present', remarks: null, marked_by: 'tch-1', created_at: '2026-10-15T09:00:00Z' },
  { id: 'att-2', student_id: 'std-1', class_id: 'cls-10', section_id: 'sec-10a', date: '2026-10-16', status: 'present', remarks: null, marked_by: 'tch-1', created_at: '2026-10-16T09:00:00Z' },
  { id: 'att-3', student_id: 'std-1', class_id: 'cls-10', section_id: 'sec-10a', date: '2026-10-17', status: 'present', remarks: null, marked_by: 'tch-1', created_at: '2026-10-17T09:00:00Z' },
  { id: 'att-4', student_id: 'std-3', class_id: 'cls-10', section_id: 'sec-10a', date: '2026-10-17', status: 'present', remarks: null, marked_by: 'tch-1', created_at: '2026-10-17T09:00:00Z' },
  { id: 'att-5', student_id: 'std-4', class_id: 'cls-10', section_id: 'sec-10a', date: '2026-10-17', status: 'absent', remarks: 'Sick leave informed', marked_by: 'tch-1', created_at: '2026-10-17T09:00:00Z' },
  { id: 'att-6', student_id: 'std-2', class_id: 'cls-8', section_id: 'sec-8a', date: '2026-10-17', status: 'present', remarks: null, marked_by: 'tch-4', created_at: '2026-10-17T09:00:00Z' },
];

// Homework
export const INITIAL_HOMEWORK: HomeworkRecord[] = [
  { id: 'hw-1', title: 'Quadratic Equations Exercise 4.2', description: 'Solve problems 1 to 10 from NCERT textbook Chapter 4.', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-1', teacher_id: 'tch-1', assigned_date: '2026-10-15', due_date: '2026-10-20', max_marks: 20, attachment_url: null, submission_required: true, status: 'published', created_at: '2026-10-15T10:00:00Z' },
  { id: 'hw-2', title: 'Light Reflection Lab Summary', description: 'Write a 1-page summary of the mirror focal length experiment with ray diagrams.', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-2', teacher_id: 'tch-2', assigned_date: '2026-10-16', due_date: '2026-10-22', max_marks: 15, attachment_url: null, submission_required: false, status: 'published', created_at: '2026-10-16T11:00:00Z' },
  { id: 'hw-3', title: 'Essay: The Impact of Climate Change', description: 'Write an essay of 300 words with focus on local water bodies.', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-3', teacher_id: 'tch-3', assigned_date: '2026-10-14', due_date: '2026-10-19', max_marks: 25, attachment_url: null, submission_required: true, status: 'published', created_at: '2026-10-14T09:00:00Z' },
];

// Tests
export const INITIAL_TESTS: TestRecord[] = [
  { id: 'tst-1', name: 'Math Unit Test - Algebra', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-1', teacher_id: 'tch-1', date: '2026-10-10', max_marks: 25, passing_marks: 10, status: 'completed', created_at: '2026-10-01T00:00:00Z' },
  { id: 'tst-2', name: 'Science Monthly Test - Optics', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-2', teacher_id: 'tch-2', date: '2026-10-12', max_marks: 25, passing_marks: 10, status: 'completed', created_at: '2026-10-01T00:00:00Z' },
];

// Exams
export const INITIAL_EXAMS: ExamRecord[] = [
  { id: 'exm-1', name: 'Mid-Term Examination 2025', exam_type: 'Mid-Term', academic_year_id: 'ay-2025', description: 'Half-yearly comprehensive assessment', start_date: '2025-09-15', end_date: '2025-09-26', status: 'published', created_at: '2025-08-01T00:00:00Z' },
  { id: 'exm-2', name: 'Annual Examination 2026', exam_type: 'Annual', academic_year_id: 'ay-2025', description: 'End of year board preparatory exam', start_date: '2026-03-01', end_date: '2026-03-15', status: 'scheduled', created_at: '2026-01-01T00:00:00Z' },
];

// Fees
export const INITIAL_FEE_CATEGORIES: FeeCategory[] = [
  { id: 'fc-1', name: 'Tuition Fee', description: 'Regular academic tuition', is_active: true },
  { id: 'fc-2', name: 'Transport Fee', description: 'School bus service', is_active: true },
  { id: 'fc-3', name: 'Lab & Computer Fee', description: 'Science and IT laboratory maintenance', is_active: true },
  { id: 'fc-4', name: 'Annual Development Fee', description: 'Infrastructure and library support', is_active: true },
];

export const INITIAL_FEE_STRUCTURES: FeeStructure[] = [
  { id: 'fs-1', academic_year_id: 'ay-2025', class_id: 'cls-10', fee_category_id: 'fc-1', frequency: 'quarterly', amount: 15000, due_date: '2025-04-15', late_fee: 500, discount_allowed: true },
  { id: 'fs-2', academic_year_id: 'ay-2025', class_id: 'cls-10', fee_category_id: 'fc-3', frequency: 'yearly', amount: 4500, due_date: '2025-05-01', late_fee: 200, discount_allowed: false },
  { id: 'fs-3', academic_year_id: 'ay-2025', class_id: 'cls-8', fee_category_id: 'fc-1', frequency: 'quarterly', amount: 12000, due_date: '2025-04-15', late_fee: 500, discount_allowed: true },
];

export const INITIAL_STUDENT_FEES: StudentFee[] = [
  { id: 'sf-1', student_id: 'std-1', academic_year_id: 'ay-2025', fee_structure_id: 'fs-1', amount: 15000, discount: 0, final_amount: 15000, paid: 15000, pending: 0, due_date: '2025-04-15', status: 'paid' },
  { id: 'sf-2', student_id: 'std-1', academic_year_id: 'ay-2025', fee_structure_id: 'fs-2', amount: 4500, discount: 0, final_amount: 4500, paid: 4500, pending: 0, due_date: '2025-05-01', status: 'paid' },
  { id: 'sf-3', student_id: 'std-1', academic_year_id: 'ay-2025', fee_structure_id: 'fs-1', amount: 15000, discount: 0, final_amount: 15000, paid: 0, pending: 15000, due_date: '2026-11-15', status: 'pending' },
  { id: 'sf-4', student_id: 'std-2', academic_year_id: 'ay-2025', fee_structure_id: 'fs-3', amount: 12000, discount: 0, final_amount: 12000, paid: 12000, pending: 0, due_date: '2025-04-15', status: 'paid' },
  { id: 'sf-5', student_id: 'std-3', academic_year_id: 'ay-2025', fee_structure_id: 'fs-1', amount: 15000, discount: 3000, final_amount: 12000, paid: 6000, pending: 6000, due_date: '2025-04-15', status: 'partially_paid' },
];

export const INITIAL_PAYMENTS: Payment[] = [
  { id: 'pay-1', student_id: 'std-1', student_fee_id: 'sf-1', amount: 15000, payment_date: '2025-04-10', payment_method: 'online', reference_number: 'TXN-982143', remarks: 'Q1 Tuition Fee paid online', recorded_by: 'usr-admin' },
  { id: 'pay-2', student_id: 'std-1', student_fee_id: 'sf-2', amount: 4500, payment_date: '2025-04-28', payment_method: 'bank_transfer', reference_number: 'NEFT-883011', remarks: 'Annual Lab fee', recorded_by: 'usr-admin' },
];

export const INITIAL_RECEIPTS: Receipt[] = [
  { id: 'rcp-1', receipt_number: 'REC-2025-001', payment_id: 'pay-1', student_id: 'std-1', amount: 15000, balance: 4500, created_at: '2025-04-10T10:30:00Z' },
  { id: 'rcp-2', receipt_number: 'REC-2025-002', payment_id: 'pay-2', student_id: 'std-1', amount: 4500, balance: 0, created_at: '2025-04-28T14:15:00Z' },
];

// Notices
export const INITIAL_NOTICES: NoticeRecord[] = [
  { id: 'ntc-1', title: 'Parent-Teacher Meeting (PTM) Scheduled for October 25', content: 'Dear Parents, PTM for Classes 6 to 10 will be conducted in person on Saturday, October 25, from 09:00 AM to 01:00 PM. Please adhere to the assigned time slots.', audience: 'everyone', priority: 'important', status: 'published', publish_date: '2026-10-15', expiry_date: '2026-10-26', attachment_url: null, author_id: 'usr-admin', created_at: '2026-10-15T09:00:00Z' },
  { id: 'ntc-2', title: 'Annual Science & Robotics Exhibition 2026', content: 'Students interested in submitting working models for the upcoming science fair must register their project synopsis with their respective science teachers by next Friday.', audience: 'everyone', priority: 'normal', status: 'published', publish_date: '2026-10-12', expiry_date: '2026-11-01', attachment_url: null, author_id: 'usr-admin', created_at: '2026-10-12T10:00:00Z' },
  { id: 'ntc-3', title: 'Staff Meeting: Curriculum Progress Review', content: 'All teaching faculty are requested to assemble in Conference Room 1 at 03:45 PM today for the monthly academic audit.', audience: 'teachers', priority: 'urgent', status: 'published', publish_date: '2026-10-17', expiry_date: '2026-10-18', attachment_url: null, author_id: 'usr-admin', created_at: '2026-10-17T08:00:00Z' },
];

// Timetable
export const INITIAL_TIMETABLE: TimetableEntry[] = [
  { id: 'tt-1', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-1', teacher_id: 'tch-1', day: 'Monday', period: 1, start_time: '08:45', end_time: '09:30', room: 'Room 301' },
  { id: 'tt-2', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-2', teacher_id: 'tch-2', day: 'Monday', period: 2, start_time: '09:30', end_time: '10:15', room: 'Science Lab' },
  { id: 'tt-3', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-3', teacher_id: 'tch-3', day: 'Monday', period: 3, start_time: '10:30', end_time: '11:15', room: 'Room 301' },
  { id: 'tt-4', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-4', teacher_id: 'tch-4', day: 'Monday', period: 4, start_time: '11:15', end_time: '12:00', room: 'Room 301' },
  { id: 'tt-5', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-5', teacher_id: 'tch-1', day: 'Tuesday', period: 1, start_time: '08:45', end_time: '09:30', room: 'Comp Lab 1' },
  { id: 'tt-6', class_id: 'cls-10', section_id: 'sec-10a', subject_id: 'sbj-1', teacher_id: 'tch-1', day: 'Tuesday', period: 2, start_time: '09:30', end_time: '10:15', room: 'Room 301' },
];

// Study Materials
export const INITIAL_MATERIALS: StudyMaterialRecord[] = [
  { id: 'mat-1', title: 'Class 10 Math Chapter 4 Formula Sheet', description: 'Comprehensive formula reference card for quadratic equations and progression.', class_id: 'cls-10', subject_id: 'sbj-1', material_type: 'pdf', file_url: '/files/math_formulas_ch4.pdf', external_url: null, teacher_id: 'tch-1', status: 'published' },
  { id: 'mat-2', title: 'Optics Ray Diagrams & Rules Video Lecture', description: 'Recorded explainer covering concave and convex mirror image formations.', class_id: 'cls-10', subject_id: 'sbj-2', material_type: 'video', file_url: null, external_url: 'https://youtube.com/watch?v=sample-optics', teacher_id: 'tch-2', status: 'published' },
];

// Certificates
export const INITIAL_CERTIFICATES: CertificateRecord[] = [
  { id: 'crt-1', certificate_type: 'bonafide', student_id: 'std-1', certificate_number: 'BONA-2025-042', issue_date: '2025-08-14', purpose: 'Passport Application', remarks: 'Student is currently enrolled in Class 10 A', signatory: 'Dr. Rajesh Sharma, Principal', status: 'issued' },
  { id: 'crt-2', certificate_type: 'study', student_id: 'std-3', certificate_number: 'STDY-2025-089', issue_date: '2025-07-20', purpose: 'Scholarship verification', remarks: 'Good academic standing', signatory: 'Dr. Rajesh Sharma, Principal', status: 'issued' },
];

// Admissions
export const INITIAL_ADMISSIONS: AdmissionRecord[] = [
  { id: 'adm-1', application_number: 'APP-2026-001', student_name: 'Tanvi Patel', date_of_birth: '2011-04-14', gender: 'female', parent_name: 'Mahesh Patel', parent_phone: '+91 97766 55443', parent_email: 'mahesh.p@example.com', previous_school: 'Greenfield Public School', applying_class_id: 'cls-9', application_date: '2026-10-10', status: 'under_review', remarks: 'Transfer from different city' },
  { id: 'adm-2', application_number: 'APP-2026-002', student_name: 'Kabir Sen', date_of_birth: '2015-08-19', gender: 'male', parent_name: 'Siddharth Sen', parent_phone: '+91 97766 55444', parent_email: 'siddharth@example.com', previous_school: 'St. Mary School', applying_class_id: 'cls-6', application_date: '2026-10-14', status: 'pending', remarks: 'Awaiting transfer certificate' },
];

// Library
export const INITIAL_BOOKS: BookRecord[] = [
  { id: 'bk-1', title: 'Concepts of Physics (Vol 1)', isbn: '978-8177091878', author: 'H. C. Verma', publisher: 'Bharati Bhawan', category: 'Science', total_copies: 15, available_copies: 12 },
  { id: 'bk-2', title: 'Mathematics for Class 10', isbn: '978-9352530182', author: 'R. D. Sharma', publisher: 'Dhanpat Rai', category: 'Mathematics', total_copies: 20, available_copies: 16 },
  { id: 'bk-3', title: 'Wings of Fire', isbn: '978-8173711466', author: 'A. P. J. Abdul Kalam', publisher: 'Universities Press', category: 'Biography', total_copies: 10, available_copies: 8 },
  { id: 'bk-4', title: 'Oxford Advanced Learner Dictionary', isbn: '978-0194798792', author: 'A. S. Hornby', publisher: 'Oxford University Press', category: 'Reference', total_copies: 8, available_copies: 7 },
];

export const INITIAL_TRANSACTIONS: LibraryTransaction[] = [
  { id: 'lt-1', student_id: 'std-1', book_id: 'bk-1', issue_date: '2026-10-01', due_date: '2026-10-15', returned_date: '2026-10-14', issued_by: 'usr-admin', status: 'returned', fine: 0, created_at: '2026-10-01T10:00:00Z', updated_at: '2026-10-14T11:00:00Z' },
  { id: 'lt-2', student_id: 'std-1', book_id: 'bk-3', issue_date: '2026-10-14', due_date: '2026-10-28', returned_date: null, issued_by: 'usr-admin', status: 'issued', fine: 0, created_at: '2026-10-14T11:15:00Z', updated_at: '2026-10-14T11:15:00Z' },
  { id: 'lt-3', student_id: 'std-3', book_id: 'bk-2', issue_date: '2026-10-05', due_date: '2026-10-19', returned_date: null, issued_by: 'usr-admin', status: 'issued', fine: 0, created_at: '2026-10-05T12:00:00Z', updated_at: '2026-10-05T12:00:00Z' },
];

// Transport
export const INITIAL_VEHICLES: VehicleRecord[] = [
  { id: 'veh-1', vehicle_number: 'KA-01-EA-1001', vehicle_type: 'Bus (40 Seater)', capacity: 40, driver_name: 'Somanna Gowda', driver_phone: '+91 98450 12345', status: 'active' },
  { id: 'veh-2', vehicle_number: 'KA-01-EA-1002', vehicle_type: 'Mini Bus (25 Seater)', capacity: 25, driver_name: 'M. K. Murthy', driver_phone: '+91 98450 12346', status: 'active' },
];

export const INITIAL_ROUTES: RouteRecord[] = [
  { id: 'rt-1', name: 'Route 1 - Whitefield Express', vehicle_id: 'veh-1', description: 'Covers ITPL, Hope Farm, Hoodi and KR Puram', status: 'active' },
  { id: 'rt-2', name: 'Route 2 - South Ring Road', vehicle_id: 'veh-2', description: 'Covers Koramangala, BTM Layout and HSR', status: 'active' },
];

export const INITIAL_STOPS: StopRecord[] = [
  { id: 'stp-1', route_id: 'rt-2', name: 'Koramangala Sony World', pickup_time: '07:30 AM', drop_time: '04:15 PM', location: 'Sony World Junction', display_order: 1 },
  { id: 'stp-2', route_id: 'rt-2', name: 'BTM Water Tank', pickup_time: '07:45 AM', drop_time: '04:00 PM', location: '2nd Stage Water Tank', display_order: 2 },
  { id: 'stp-3', route_id: 'rt-2', name: 'HSR 27th Main', pickup_time: '08:00 AM', drop_time: '03:45 PM', location: 'Sector 1 Junction', display_order: 3 },
];

export const INITIAL_TRANSPORT_ALLOC: StudentTransport[] = [
  { id: 'st-1', student_id: 'std-1', route_id: 'rt-2', stop_id: 'stp-1', vehicle_id: 'veh-2', start_date: '2025-04-01', end_date: null, status: 'active', created_at: '2025-04-01T00:00:00Z', updated_at: '2025-04-01T00:00:00Z' },
  { id: 'st-2', student_id: 'std-2', route_id: 'rt-2', stop_id: 'stp-1', vehicle_id: 'veh-2', start_date: '2025-04-01', end_date: null, status: 'active', created_at: '2025-04-01T00:00:00Z', updated_at: '2025-04-01T00:00:00Z' },
];

// Leave Requests
export const INITIAL_LEAVE_REQUESTS: LeaveRequestRecord[] = [
  { id: 'lvr-1', user_id: 'usr-teacher-1', leave_type: 'Medical Leave', start_date: '2026-10-22', end_date: '2026-10-23', reason: 'Dental appointment & minor treatment', status: 'approved' },
  { id: 'lvr-2', user_id: 'usr-teacher-3', leave_type: 'Casual Leave', start_date: '2026-11-04', end_date: '2026-11-05', reason: 'Family function out of station', status: 'pending' },
];

// Audit Log
export const INITIAL_AUDIT_LOGS: AuditLogRecord[] = [
  { id: 'aud-1', actor_id: 'usr-admin', action: 'CREATE', entity: 'student', entity_id: 'std-1', metadata: { name: 'Aarav Sharma', admission: 'ADM-001' }, created_at: '2026-10-15T09:30:00Z' },
  { id: 'aud-2', actor_id: 'usr-teacher-1', action: 'MARK_ATTENDANCE', entity: 'attendance', entity_id: 'cls-10', metadata: { date: '2026-10-17', present_count: 38 }, created_at: '2026-10-17T09:05:00Z' },
  { id: 'aud-3', actor_id: 'usr-admin', action: 'RECORD_PAYMENT', entity: 'payment', entity_id: 'pay-1', metadata: { amount: 15000, student: 'Aarav Sharma' }, created_at: '2026-10-10T10:35:00Z' },
];

// Homework Submissions
export const INITIAL_HOMEWORK_SUBMISSIONS: HomeworkSubmission[] = [
  {
    id: 'sub-1',
    homework_id: 'hw-1',
    student_id: 'std-1',
    content: 'Attached handwritten solutions for Exercise 4.2 questions 1 through 10.',
    attachment_url: 'https://example.com/aarav_math_ex4_2.pdf',
    marks: 19,
    feedback: 'Excellent step-by-step working. Minor calculation slip in Q7.',
    status: 'reviewed',
    submitted_at: '2026-10-17T14:30:00Z',
    reviewed_at: '2026-10-17T16:00:00Z',
    created_at: '2026-10-17T14:30:00Z',
  },
  {
    id: 'sub-2',
    homework_id: 'hw-1',
    student_id: 'std-3',
    content: 'Completed all problems including bonus quadratic formula derivation.',
    attachment_url: 'https://example.com/ananya_math_hw1.pdf',
    marks: 20,
    feedback: 'Flawless work and clean layout!',
    status: 'reviewed',
    submitted_at: '2026-10-16T18:00:00Z',
    reviewed_at: '2026-10-17T09:30:00Z',
    created_at: '2026-10-16T18:00:00Z',
  },
  {
    id: 'sub-3',
    homework_id: 'hw-1',
    student_id: 'std-4',
    content: 'Uploaded solutions for questions 1-8. Will submit 9 and 10 tomorrow.',
    attachment_url: null,
    marks: null,
    feedback: null,
    status: 'submitted',
    submitted_at: '2026-10-17T11:00:00Z',
    reviewed_at: null,
    created_at: '2026-10-17T11:00:00Z',
  },
  {
    id: 'sub-4',
    homework_id: 'hw-3',
    student_id: 'std-1',
    content: 'Essay on Bellandur Lake restoration and urban stormwater management.',
    attachment_url: 'https://example.com/aarav_english_essay.pdf',
    marks: 23,
    feedback: 'Good vocabulary and factual context.',
    status: 'reviewed',
    submitted_at: '2026-10-16T20:15:00Z',
    reviewed_at: '2026-10-17T10:00:00Z',
    created_at: '2026-10-16T20:15:00Z',
  },
];

// Test Results
export const INITIAL_TEST_RESULTS: TestResultRecord[] = [
  {
    id: 'tr-1',
    test_id: 'tst-1',
    student_id: 'std-1',
    marks: 24,
    percentage: 96,
    grade: 'A+',
    remarks: 'Outstanding mastery of algebraic expressions',
    status: 'published',
    created_at: '2026-10-11T10:00:00Z',
    updated_at: '2026-10-11T10:00:00Z',
  },
  {
    id: 'tr-2',
    test_id: 'tst-1',
    student_id: 'std-3',
    marks: 23,
    percentage: 92,
    grade: 'A+',
    remarks: 'Clear steps and accurate answers',
    status: 'published',
    created_at: '2026-10-11T10:00:00Z',
    updated_at: '2026-10-11T10:00:00Z',
  },
  {
    id: 'tr-3',
    test_id: 'tst-1',
    student_id: 'std-4',
    marks: 18,
    percentage: 72,
    grade: 'B',
    remarks: 'Good effort, revise factorization techniques',
    status: 'published',
    created_at: '2026-10-11T10:00:00Z',
    updated_at: '2026-10-11T10:00:00Z',
  },
  {
    id: 'tr-4',
    test_id: 'tst-2',
    student_id: 'std-1',
    marks: 22,
    percentage: 88,
    grade: 'A',
    remarks: 'Neat ray diagrams and accurate sign conventions',
    status: 'published',
    created_at: '2026-10-13T10:00:00Z',
    updated_at: '2026-10-13T10:00:00Z',
  },
  {
    id: 'tr-5',
    test_id: 'tst-2',
    student_id: 'std-3',
    marks: 25,
    percentage: 100,
    grade: 'A+',
    remarks: 'Perfect score, exemplary answer key standard',
    status: 'published',
    created_at: '2026-10-13T10:00:00Z',
    updated_at: '2026-10-13T10:00:00Z',
  },
  {
    id: 'tr-6',
    test_id: 'tst-2',
    student_id: 'std-4',
    marks: 19,
    percentage: 76,
    grade: 'B',
    remarks: 'Good understanding of mirror formulas',
    status: 'published',
    created_at: '2026-10-13T10:00:00Z',
    updated_at: '2026-10-13T10:00:00Z',
  },
];

// Exam Subjects / Schedules
export const INITIAL_EXAM_SUBJECTS: ExamSubjectRecord[] = [
  {
    id: 'es-1',
    exam_id: 'exm-1',
    subject_id: 'sbj-1',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    date: '2025-09-15',
    start_time: '09:00',
    end_time: '12:00',
    max_marks: 100,
    passing_marks: 35,
    room: 'Hall A (Room 301)',
    invigilator_id: 'tch-2',
    created_at: '2025-08-10T00:00:00Z',
  },
  {
    id: 'es-2',
    exam_id: 'exm-1',
    subject_id: 'sbj-2',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    date: '2025-09-17',
    start_time: '09:00',
    end_time: '12:00',
    max_marks: 100,
    passing_marks: 35,
    room: 'Science Wing Lab 2',
    invigilator_id: 'tch-1',
    created_at: '2025-08-10T00:00:00Z',
  },
  {
    id: 'es-3',
    exam_id: 'exm-1',
    subject_id: 'sbj-3',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    date: '2025-09-19',
    start_time: '09:00',
    end_time: '12:00',
    max_marks: 100,
    passing_marks: 35,
    room: 'Hall A (Room 301)',
    invigilator_id: 'tch-4',
    created_at: '2025-08-10T00:00:00Z',
  },
  {
    id: 'es-4',
    exam_id: 'exm-1',
    subject_id: 'sbj-4',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    date: '2025-09-22',
    start_time: '09:00',
    end_time: '12:00',
    max_marks: 100,
    passing_marks: 35,
    room: 'Hall B (Room 302)',
    invigilator_id: 'tch-3',
    created_at: '2025-08-10T00:00:00Z',
  },
  {
    id: 'es-5',
    exam_id: 'exm-1',
    subject_id: 'sbj-5',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    date: '2025-09-24',
    start_time: '09:00',
    end_time: '11:00',
    max_marks: 100,
    passing_marks: 35,
    room: 'Computer Lab 1',
    invigilator_id: 'tch-2',
    created_at: '2025-08-10T00:00:00Z',
  },
  {
    id: 'es-6',
    exam_id: 'exm-2',
    subject_id: 'sbj-1',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    date: '2026-03-02',
    start_time: '09:00',
    end_time: '12:00',
    max_marks: 100,
    passing_marks: 35,
    room: 'Auditorium',
    invigilator_id: 'tch-3',
    created_at: '2026-01-10T00:00:00Z',
  },
];

// Exam Results
export const INITIAL_EXAM_RESULTS: ExamResultRecord[] = [
  // Student 1: Aarav Sharma (cls-10)
  { id: 'er-1', exam_id: 'exm-1', student_id: 'std-1', subject_id: 'sbj-1', marks: 92, grade: 'A+', remarks: 'Exceptional in analytical geometry and algebra', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-2', exam_id: 'exm-1', student_id: 'std-1', subject_id: 'sbj-2', marks: 88, grade: 'A', remarks: 'Very thorough practical analysis', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-3', exam_id: 'exm-1', student_id: 'std-1', subject_id: 'sbj-3', marks: 85, grade: 'A', remarks: 'Good creative writing abilities', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-4', exam_id: 'exm-1', student_id: 'std-1', subject_id: 'sbj-4', marks: 90, grade: 'A+', remarks: 'Strong grasp of history and civics', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-5', exam_id: 'exm-1', student_id: 'std-1', subject_id: 'sbj-5', marks: 95, grade: 'A+', remarks: 'Excellent Python programming logic', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },

  // Student 3: Ananya Verma (cls-10)
  { id: 'er-6', exam_id: 'exm-1', student_id: 'std-3', subject_id: 'sbj-1', marks: 96, grade: 'A+', remarks: 'Highest score in class in Mathematics', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-7', exam_id: 'exm-1', student_id: 'std-3', subject_id: 'sbj-2', marks: 94, grade: 'A+', remarks: 'Outstanding work in Physics & Chemistry', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-8', exam_id: 'exm-1', student_id: 'std-3', subject_id: 'sbj-3', marks: 91, grade: 'A+', remarks: 'Expressive comprehension and grammar', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-9', exam_id: 'exm-1', student_id: 'std-3', subject_id: 'sbj-4', marks: 89, grade: 'A', remarks: 'Good presentation of geographical case studies', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-10', exam_id: 'exm-1', student_id: 'std-3', subject_id: 'sbj-5', marks: 98, grade: 'A+', remarks: 'Top scorer in Computer Science practicals', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },

  // Student 4: Rohan Patel (cls-10)
  { id: 'er-11', exam_id: 'exm-1', student_id: 'std-4', subject_id: 'sbj-1', marks: 74, grade: 'B', remarks: 'Good effort, needs practice in trigonometry', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-12', exam_id: 'exm-1', student_id: 'std-4', subject_id: 'sbj-2', marks: 78, grade: 'B', remarks: 'Consistent understanding of core concepts', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-13', exam_id: 'exm-1', student_id: 'std-4', subject_id: 'sbj-3', marks: 80, grade: 'A', remarks: 'Good communication and vocabulary', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-14', exam_id: 'exm-1', student_id: 'std-4', subject_id: 'sbj-4', marks: 75, grade: 'B', remarks: 'Solid performance in Social Studies', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
  { id: 'er-15', exam_id: 'exm-1', student_id: 'std-4', subject_id: 'sbj-5', marks: 82, grade: 'A', remarks: 'Good programming foundation', status: 'published', created_at: '2025-09-30T00:00:00Z', updated_at: '2025-09-30T00:00:00Z' },
];

// Configurable Grading Scale
export const INITIAL_GRADES: GradeConfig[] = [
  { id: 'grd-1', name: 'A+', min_percentage: 90, max_percentage: 100, description: 'Outstanding Performance', is_passing: true, display_order: 1 },
  { id: 'grd-2', name: 'A', min_percentage: 80, max_percentage: 89, description: 'Excellent Performance', is_passing: true, display_order: 2 },
  { id: 'grd-3', name: 'B', min_percentage: 70, max_percentage: 79, description: 'Very Good Performance', is_passing: true, display_order: 3 },
  { id: 'grd-4', name: 'C', min_percentage: 60, max_percentage: 69, description: 'Good Performance', is_passing: true, display_order: 4 },
  { id: 'grd-5', name: 'D', min_percentage: 40, max_percentage: 59, description: 'Satisfactory / Pass', is_passing: true, display_order: 5 },
  { id: 'grd-6', name: 'F', min_percentage: 0, max_percentage: 39, description: 'Needs Improvement / Fail', is_passing: false, display_order: 6 },
];

// Documents
export const INITIAL_DOCUMENTS: DocumentRecord[] = [
  {
    id: 'doc-1',
    name: 'Birth Certificate - Aarav Sharma',
    document_type: 'Birth Certificate',
    owner_type: 'student',
    owner_id: 'std-1',
    file_url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=800',
    issue_date: '2010-05-15',
    expiry_date: null,
    visibility: 'restricted',
    uploaded_by: 'usr-admin',
    created_at: '2025-04-01T09:00:00Z',
    updated_at: '2025-04-01T09:00:00Z',
  },
  {
    id: 'doc-2',
    name: 'Transfer Certificate - Diya Rao',
    document_type: 'Transfer Certificate',
    owner_type: 'student',
    owner_id: 'std-2',
    file_url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=800',
    issue_date: '2025-03-20',
    expiry_date: null,
    visibility: 'restricted',
    uploaded_by: 'usr-admin',
    created_at: '2025-04-02T10:30:00Z',
    updated_at: '2025-04-02T10:30:00Z',
  },
  {
    id: 'doc-3',
    name: 'Government ID Proof - Rohan Verma',
    document_type: 'ID Proof',
    owner_type: 'student',
    owner_id: 'std-3',
    file_url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=800',
    issue_date: '2022-01-10',
    expiry_date: '2032-01-10',
    visibility: 'private',
    uploaded_by: 'usr-admin',
    created_at: '2025-04-05T11:00:00Z',
    updated_at: '2025-04-05T11:00:00Z',
  },
  {
    id: 'doc-4',
    name: 'B.Ed Degree Qualification - R. Ramanujan',
    document_type: 'Degree Certificate',
    owner_type: 'teacher',
    owner_id: 'tch-1',
    file_url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=800',
    issue_date: '2016-06-30',
    expiry_date: null,
    visibility: 'restricted',
    uploaded_by: 'usr-admin',
    created_at: '2025-01-15T08:00:00Z',
    updated_at: '2025-01-15T08:00:00Z',
  },
  {
    id: 'doc-5',
    name: 'Teacher ID Proof - Priya Sharma',
    document_type: 'ID Proof',
    owner_type: 'teacher',
    owner_id: 'tch-2',
    file_url: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=800',
    issue_date: '2020-08-01',
    expiry_date: null,
    visibility: 'public',
    uploaded_by: 'usr-admin',
    created_at: '2025-02-10T14:20:00Z',
    updated_at: '2025-02-10T14:20:00Z',
  },
];

export const INITIAL_CLASS_NOTES: ClassSubjectNote[] = [
  {
    id: 'note-1',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    subject_id: 'sbj-1',
    teacher_id: 'tch-1',
    teacher_name: 'R. Ramanujan',
    title: 'Trigonometry & Calculus Revision Guidelines',
    content: 'Please focus on exercise 8.4 and standard trigonometric identities for the upcoming term examination. Formula sheet is available in study materials.',
    created_at: '2025-03-01T10:00:00Z',
  },
  {
    id: 'note-2',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    subject_id: 'sbj-5',
    teacher_id: 'tch-1',
    teacher_name: 'R. Ramanujan',
    title: 'Computer Science Practical Project Guidelines',
    content: 'All elective students taking Computer Science must submit their Python & SQLite project notebooks by next Friday. Lab exam counts for 25% of final grade.',
    created_at: '2025-03-05T14:30:00Z',
  },
  {
    id: 'note-3',
    class_id: 'cls-10',
    section_id: 'sec-10a',
    subject_id: 'sbj-2',
    teacher_id: 'tch-2',
    teacher_name: 'Priya Sharma',
    title: 'Physics Lab Experiment Review',
    content: 'Ohm’s law and Ray Optics experiments will be evaluated in the class test. Ensure observation notebooks are signed.',
    created_at: '2025-03-08T09:15:00Z',
  },
];
