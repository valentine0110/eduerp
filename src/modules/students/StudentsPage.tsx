import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  UserPlus,
  FileSpreadsheet,
  FileText,
  Search,
  Filter,
  Eye,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  ChevronLeft,
  X,
  Phone,
  Mail,
  User,
  GraduationCap,
  Camera,
  Upload,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import { useAuth } from '@/hooks/useAuth';
import { modulePermission } from '@/lib/permissions';
import type { StudentRecord, ClassRecord, SectionRecord, ParentRecord } from '@/types';
import { exportToExcel, exportToCSV } from '@/lib/excel';
import { validateUpload } from '@/lib/files';
import StudentBulkImportPanel from './StudentBulkImportPanel';
import {
  Button,
  Input,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  PageHeader,
  StatCard,
  EmptyState
} from '@/components/ui';

export default function StudentsPage() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canEnroll = hasPermission(modulePermission('enrollment', 'create'));
  const canEditStudents = hasPermission(modulePermission('students', 'update'));
  const canDeleteStudents = hasPermission(modulePermission('students', 'delete'));

  // State
  const [students, setStudents] = useState<StudentRecord[]>(() => dataService.getStudents());
  const [classes] = useState<ClassRecord[]>(() => dataService.getClasses());
  const [sections] = useState<SectionRecord[]>(() => dataService.getSections());
  const [parents] = useState<ParentRecord[]>(() => dataService.getParents());
  const [academicYears] = useState(() => dataService.getAcademicYears());

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedGender, setSelectedGender] = useState<string>('all');

  // Enrollment Modal State
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [enrollStep, setEnrollStep] = useState(1);
  const [enrollForm, setEnrollForm] = useState({
    // Step 1: Personal Info
    photoUrl: '',
    firstName: '',
    lastName: '',
    middleName: '',
    dob: '',
    gender: 'male' as 'male' | 'female' | 'other',
    bloodGroup: 'O+',
    rollNumber: '',
    category: 'General',
    // Step 2: Family Info
    fatherName: '',
    motherName: '',
    guardianName: '',
    guardianPhone: '',
    guardianRelationship: 'Father',
    guardianEmail: '',
    linkedParentId: '',
    // Step 3: Academic & Contact
    classId: '',
    sectionId: '',
    academicYearId: academicYears.find(y => y.is_current)?.id || academicYears[0]?.id || '',
    addressLine1: '',
    addressLine2: '',
    district: '',
    pinCode: '',
    // Step 4: Medical
    allergies: '',
    doctorName: '',
    doctorPhone: '',
    medicalCondition: '',
    electiveSubjectIds: [] as string[],
  });

  // Edit Modal State
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Delete Confirmation State
  const [studentToDelete, setStudentToDelete] = useState<StudentRecord | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Notification message
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showFeedback = (message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  const refreshData = () => {
    setStudents(dataService.getStudents());
  };

  // Filtered Students
  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      // Search
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        student.full_name.toLowerCase().includes(q) ||
        student.admission_number.toLowerCase().includes(q) ||
        student.student_id.toLowerCase().includes(q) ||
        (student.roll_number && student.roll_number.toLowerCase().includes(q)) ||
        (student.guardian_name && student.guardian_name.toLowerCase().includes(q)) ||
        (student.guardian_phone && student.guardian_phone.includes(q));

      // Class Filter
      const studentClassId = student.current_enrollment?.class_id;
      const matchesClass = selectedClassId === 'all' || studentClassId === selectedClassId;

      // Status Filter
      const matchesStatus = selectedStatus === 'all' || student.status === selectedStatus;

      // Gender Filter
      const matchesGender = selectedGender === 'all' || student.gender === selectedGender;

      return matchesSearch && matchesClass && matchesStatus && matchesGender;
    });
  }, [students, searchQuery, selectedClassId, selectedStatus, selectedGender]);

  // Statistics
  const totalStudents = students.length;
  const activeStudents = students.filter((s) => s.status === 'active').length;
  const maleCount = students.filter((s) => s.gender === 'male').length;
  const femaleCount = students.filter((s) => s.gender === 'female').length;

  // Next auto student ID preview

  const nextAdmissionNoPreview = `ADM-${String(students.length + 1).padStart(3, '0')}`;

  // Reset Enroll Form
  const resetEnrollForm = () => {
    setEnrollStep(1);
    setEnrollForm({
      photoUrl: '',
      firstName: '',
      lastName: '',
      middleName: '',
      dob: '',
      gender: 'male',
      bloodGroup: 'O+',
      rollNumber: '',
      category: 'General',
      fatherName: '',
      motherName: '',
      guardianName: '',
      guardianPhone: '',
      guardianRelationship: 'Father',
      guardianEmail: '',
      linkedParentId: '',
      classId: classes[0]?.id || '',
      sectionId: '',
      academicYearId: academicYears.find(y => y.is_current)?.id || academicYears[0]?.id || '',
      addressLine1: '',
      addressLine2: '',
      district: '',
      pinCode: '',
      allergies: '',
      doctorName: '',
      doctorPhone: '',
      medicalCondition: '',
      electiveSubjectIds: [],
    });
  };

  // Handle Parent Selection autofill in Step 2
  const handleParentSelect = (parentId: string) => {
    const parent = parents.find((p) => p.id === parentId);
    if (parent) {
      setEnrollForm((prev) => ({
        ...prev,
        linkedParentId: parentId,
        guardianName: parent.name,
        guardianPhone: parent.phone || '',
        guardianEmail: parent.email || '',
        guardianRelationship: parent.relationship || 'Guardian',
        fatherName: parent.relationship === 'Father' ? parent.name : prev.fatherName,
        motherName: parent.relationship === 'Mother' ? parent.name : prev.motherName,
      }));
    } else {
      setEnrollForm((prev) => ({ ...prev, linkedParentId: '' }));
    }
  };

  // Submit Enrollment
  const handleEnrollSubmit = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!canEnroll) {
      showFeedback('You do not have permission to enrol students.', 'error');
      return;
    }
    if (!enrollForm.firstName.trim() || !enrollForm.lastName.trim()) {
      showFeedback('Please provide student first and last name.', 'error');
      setEnrollStep(1);
      return;
    }

    try {
      const studentData: Omit<StudentRecord, 'id' | 'created_at' | 'updated_at' | 'student_id' | 'full_name'> = {
        photo_url: enrollForm.photoUrl || null,
        first_name: enrollForm.firstName.trim(),
        middle_name: enrollForm.middleName.trim() || null,
        last_name: enrollForm.lastName.trim(),
        date_of_birth: enrollForm.dob || null,
        gender: enrollForm.gender,
        blood_group: enrollForm.bloodGroup || null,
        admission_number: nextAdmissionNoPreview,
        admission_date: new Date().toISOString().slice(0, 10),
        roll_number: enrollForm.rollNumber.trim() || null,
        nationality: 'Indian',
        category: enrollForm.category,
        religion: null,
        father_name: enrollForm.fatherName.trim() || null,
        mother_name: enrollForm.motherName.trim() || null,
        guardian_name: enrollForm.guardianName.trim() || enrollForm.fatherName.trim() || null,
        father_phone: null,
        mother_phone: null,
        guardian_phone: enrollForm.guardianPhone.trim() || null,
        father_email: null,
        mother_email: null,
        guardian_email: enrollForm.guardianEmail.trim() || null,
        guardian_relationship: enrollForm.guardianRelationship || null,
        primary_guardian: enrollForm.guardianRelationship || 'Guardian',
        emergency_contact: enrollForm.guardianName.trim() || null,
        emergency_contact_number: enrollForm.guardianPhone.trim() || null,
        emergency_relationship: enrollForm.guardianRelationship || null,
        phone: null,
        email: null,
        address_line1: enrollForm.addressLine1.trim() || null,
        address_line2: enrollForm.addressLine2.trim() || null,
        village_town: null,
        district: enrollForm.district.trim() || null,
        state: 'Karnataka',
        pin_code: enrollForm.pinCode.trim() || null,
        country: 'India',
        medical_condition: enrollForm.medicalCondition.trim() || null,
        allergies: enrollForm.allergies.trim() || null,
        medications: null,
        doctor_name: enrollForm.doctorName.trim() || null,
        doctor_phone: enrollForm.doctorPhone.trim() || null,
        government_id: null,
        previous_school: null,
        previous_class: null,
        scholarship: null,
        remarks: null,
        status: 'active',
        elective_subject_ids: enrollForm.electiveSubjectIds || [],
      };

      const enrollmentParams = enrollForm.classId
        ? {
            class_id: enrollForm.classId,
            section_id: enrollForm.sectionId || undefined,
            academic_year_id: enrollForm.academicYearId || academicYears[0]?.id || 'ay-2025',
          }
        : undefined;

      const created = await dataService.createStudent(studentData, enrollmentParams, enrollForm.linkedParentId || undefined);

      setIsEnrollModalOpen(false);
      resetEnrollForm();
      refreshData();
      showFeedback(`Student "${created.full_name}" enrolled successfully with ID ${created.student_id}!`);
    } catch (err: unknown) {
      showFeedback('Failed to enroll student. Please check input values.', 'error');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Edit Student
  const handleOpenEdit = (student: StudentRecord) => {
    if (!canEditStudents) {
      showFeedback('You do not have permission to edit student records.', 'error');
      return;
    }
    setEditingStudent({ ...student });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!canEditStudents) {
      showFeedback('You do not have permission to edit student records.', 'error');
      return;
    }
    if (!editingStudent) return;

    await dataService.updateStudent(editingStudent.id, {
      photo_url: editingStudent.photo_url || null,
      first_name: editingStudent.first_name,
      middle_name: editingStudent.middle_name,
      last_name: editingStudent.last_name,
      roll_number: editingStudent.roll_number,
      gender: editingStudent.gender,
      blood_group: editingStudent.blood_group,
      date_of_birth: editingStudent.date_of_birth,
      category: editingStudent.category,
      father_name: editingStudent.father_name,
      mother_name: editingStudent.mother_name,
      guardian_name: editingStudent.guardian_name,
      guardian_phone: editingStudent.guardian_phone,
      guardian_relationship: editingStudent.guardian_relationship,
      address_line1: editingStudent.address_line1,
      district: editingStudent.district,
      pin_code: editingStudent.pin_code,
      allergies: editingStudent.allergies,
      doctor_name: editingStudent.doctor_name,
      doctor_phone: editingStudent.doctor_phone,
      status: editingStudent.status,
      elective_subject_ids: editingStudent.elective_subject_ids || [],
    });

    setIsEditModalOpen(false);
    setEditingStudent(null);
    refreshData();
    showFeedback('Student record updated successfully.');

    } catch (error) { reportSchoolError(error); }
  };

  // Delete Student
  const handleDeleteConfirm = async () => {
    try {
    if (!canDeleteStudents) {
      showFeedback('You do not have permission to delete student records.', 'error');
      return;
    }
    if (!studentToDelete) return;
    await dataService.deleteStudent(studentToDelete.id);
    setIsDeleteModalOpen(false);
    setStudentToDelete(null);
    refreshData();
    showFeedback('Student record removed.');

    } catch (error) { reportSchoolError(error); }
  };

  // Exports
  const handleExportExcel = () => {
    const exportData = filteredStudents.map((s) => ({
      'Student ID': s.student_id,
      'Admission No': s.admission_number,
      'Roll No': s.roll_number || '-',
      'Full Name': s.full_name,
      'Class': s.current_enrollment?.class?.name || 'Unassigned',
      'Section': s.current_enrollment?.section?.name || '-',
      'Gender': s.gender.toUpperCase(),
      'DOB': s.date_of_birth || '-',
      'Blood Group': s.blood_group || '-',
      'Category': s.category || 'General',
      'Guardian Name': s.guardian_name || s.father_name || '-',
      'Guardian Phone': s.guardian_phone || '-',
      'Status': s.status.toUpperCase(),
      'Enrolled Date': s.admission_date || '-',
    }));

    exportToExcel(exportData, `Students_List_${new Date().toISOString().slice(0, 10)}`, 'Students');
    showFeedback('Exported students list to Excel.');
  };

  const handleExportCSV = () => {
    const exportData = filteredStudents.map((s) => ({
      'Student ID': s.student_id,
      'Admission No': s.admission_number,
      'Roll No': s.roll_number || '-',
      'Full Name': s.full_name,
      'Class': s.current_enrollment?.class?.name || 'Unassigned',
      'Section': s.current_enrollment?.section?.name || '-',
      'Gender': s.gender.toUpperCase(),
      'DOB': s.date_of_birth || '-',
      'Blood Group': s.blood_group || '-',
      'Category': s.category || 'General',
      'Guardian Name': s.guardian_name || s.father_name || '-',
      'Guardian Phone': s.guardian_phone || '-',
      'Status': s.status.toUpperCase(),
      'Enrolled Date': s.admission_date || '-',
    }));

    exportToCSV(exportData, `Students_List_${new Date().toISOString().slice(0, 10)}`);
    showFeedback('Exported students list to CSV.');
  };

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between p-4 rounded-lg border text-sm animate-in fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <PageHeader
        title="Students Directory"
        description="Manage enrolled student records, demographics, academic class assignments, and family contacts."
        action={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 flex-1 sm:flex-none justify-center"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Export Excel</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 flex-1 sm:flex-none justify-center"
            >
              <FileText className="h-4 w-4 text-blue-600" />
              <span>Export CSV</span>
            </Button>
            {canEnroll && (
              <Button
                onClick={() => {
                  resetEnrollForm();
                  setIsEnrollModalOpen(true);
                }}
                size="sm"
                className="flex items-center gap-1.5 shadow-sm flex-1 sm:flex-none justify-center"
              >
                <UserPlus className="h-4 w-4" />
                <span>Enroll Student</span>
              </Button>
            )}
          </div>
        }
      />

      {canEnroll && <StudentBulkImportPanel onImported={refreshData} />}

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Students"
          value={totalStudents}
          description="Registered school-wide"
          icon={Users}
        />
        <StatCard
          title="Active Students"
          value={activeStudents}
          description="Attending classes currently"
          icon={CheckCircle2}
        />
        <StatCard
          title="Male Students"
          value={maleCount}
          description={`${Math.round((maleCount / (totalStudents || 1)) * 100)}% of total cohort`}
          icon={User}
        />
        <StatCard
          title="Female Students"
          value={femaleCount}
          description={`${Math.round((femaleCount / (totalStudents || 1)) * 100)}% of total cohort`}
          icon={GraduationCap}
        />
      </div>

      {/* Filter & Search Bar */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col lg:flex-row gap-3">
            {/* Search Input */}
            <div className="relative flex-1 w-full min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by student name, ID, admission no, roll no, or guardian..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-full"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-row gap-3 w-full lg:w-auto">
              {/* Class Filter */}
              <div className="w-full lg:w-48">
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All Classes</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div className="w-full lg:w-40">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="transferred">Transferred</option>
                  <option value="graduated">Graduated</option>
                </select>
              </div>

              {/* Gender Filter */}
              <div className="w-full lg:w-36">
                <select
                  value={selectedGender}
                  onChange={(e) => setSelectedGender(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="all">All Genders</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t">
            <span>
              Showing <strong className="text-foreground">{filteredStudents.length}</strong> of{' '}
              <strong className="text-foreground">{students.length}</strong> students
            </span>
            {(searchQuery || selectedClassId !== 'all' || selectedStatus !== 'all' || selectedGender !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedClassId('all');
                  setSelectedStatus('all');
                  setSelectedGender('all');
                }}
                className="text-primary hover:underline font-medium"
              >
                Reset filters
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Students Data Table */}
      <Card>
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          {filteredStudents.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Users}
                title="No students found"
                description={
                  searchQuery || selectedClassId !== 'all'
                    ? 'No students match your selected filters. Try broadening your criteria.'
                    : 'Get started by enrolling the first student into the school directory.'
                }
                actionLabel={canEnroll && !searchQuery && selectedClassId === 'all' ? 'Enroll Student' : undefined}
                onAction={canEnroll ? () => setIsEnrollModalOpen(true) : undefined}
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs sm:text-sm min-w-[720px] sm:min-w-[800px] md:min-w-[850px]">
              <thead className="bg-muted/50 border-b text-xs uppercase font-semibold text-muted-foreground">
                <tr>
                  <th className="py-3.5 px-4">Student ID</th>
                  <th className="py-3.5 px-4">Roll No</th>
                  <th className="py-3.5 px-4">Student Name</th>
                  <th className="py-3.5 px-4">Class & Section</th>
                  <th className="py-3.5 px-4">Guardian / Phone</th>
                  <th className="py-3.5 px-4">Gender</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredStudents.map((student) => {
                  const enrollment = student.current_enrollment;
                  const className = enrollment?.class?.name || 'Not Enrolled';
                  const sectionName = enrollment?.section?.name ? `(${enrollment.section.name})` : '';

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-muted/40 transition-colors group"
                    >
                      {/* Student ID */}
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-primary">
                        {student.student_id}
                        <div className="text-[11px] text-muted-foreground font-sans">
                          Adm: {student.admission_number}
                        </div>
                      </td>

                      {/* Roll Number */}
                      <td className="py-3 px-4 font-medium text-foreground">
                        {student.roll_number ? (
                          <span className="inline-block px-2 py-0.5 rounded bg-muted text-xs font-mono">
                            {student.roll_number}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>

                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {student.photo_url ? (
                            <img
                              src={student.photo_url}
                              alt={student.full_name}
                              className="h-9 w-9 rounded-full object-cover border border-border shadow-xs shrink-0"
                            />
                          ) : (
                            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-xs shrink-0">
                              {student.first_name[0]}
                              {student.last_name[0]}
                            </div>
                          )}
                          <div>
                            <Link
                              to={`/app/students/${student.id}`}
                              className="font-semibold text-foreground hover:text-primary transition-colors hover:underline block"
                            >
                              {student.full_name}
                            </Link>
                            <span className="text-xs text-muted-foreground">
                              {student.category || 'General'} • Blood: {student.blood_group || 'N/A'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Class & Section */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-foreground">
                          {className} {sectionName}
                        </div>
                        {enrollment?.academic_year && (
                          <div className="text-[11px] text-muted-foreground">
                            {enrollment.academic_year.name}
                          </div>
                        )}
                        {student.elective_subject_ids && student.elective_subject_ids.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {dataService.getSubjects().filter((s) => student.elective_subject_ids?.includes(s.id)).map((es) => (
                              <span
                                key={es.id}
                                className="text-[10px] px-1.5 py-0.2 rounded bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200 border border-blue-200 dark:border-blue-900 font-medium"
                              >
                                {es.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      {/* Guardian & Phone */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-foreground">
                          {student.guardian_name || student.father_name || student.mother_name || '—'}
                        </div>
                        {student.guardian_phone ? (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone className="h-3 w-3" />
                            <span>{student.guardian_phone}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">No phone</span>
                        )}
                      </td>

                      {/* Gender Badge */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                            student.gender === 'male'
                              ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                              : student.gender === 'female'
                              ? 'bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300'
                              : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                          }`}
                        >
                          {student.gender}
                        </span>
                      </td>

                      {/* Status Badge */}
                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            student.status === 'active'
                              ? 'success'
                              : student.status === 'transferred'
                              ? 'warning'
                              : 'secondary'
                          }
                          className="capitalize"
                        >
                          {student.status}
                        </Badge>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 w-8 p-0"
                            title="View Full Profile"
                            onClick={() => navigate(`/app/students/${student.id}`)}
                          >
                            <Eye className="h-4 w-4 text-muted-foreground" />
                          </Button>
                          {canEditStudents && (
                            <Button variant="outline" size="sm" className="h-8 w-8 p-0" title="Edit Student" onClick={() => handleOpenEdit(student)}>
                              <Edit2 className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          )}
                          {canDeleteStudents && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 w-8 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40"
                              title="Delete Student"
                              onClick={() => { setStudentToDelete(student); setIsDeleteModalOpen(true); }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Multi-step "Enroll Student" Modal */}
      <Dialog open={isEnrollModalOpen} onOpenChange={setIsEnrollModalOpen}>
        <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center justify-between">
              <span>Enroll New Student</span>
              <span className="text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-mono font-medium">
                Student ID assigned on enrollment
              </span>
            </DialogTitle>
            <DialogDescription>
              Complete the admission wizard steps to register student demographics, family contact, and class enrollment.
            </DialogDescription>
          </DialogHeader>

          {/* Step Progress Indicator */}
          <div className="flex items-center justify-between my-2 border-b pb-4">
            {[
              { num: 1, label: 'Personal' },
              { num: 2, label: 'Family' },
              { num: 3, label: 'Academic & Address' },
              { num: 4, label: 'Medical & Finish' },
            ].map((s) => (
              <button
                key={s.num}
                type="button"
                onClick={() => setEnrollStep(s.num)}
                className={`flex items-center gap-2 text-xs font-semibold transition-colors ${
                  enrollStep === s.num
                    ? 'text-primary'
                    : enrollStep > s.num
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-muted-foreground'
                }`}
              >
                <div
                  className={`h-6 w-6 rounded-full flex items-center justify-center text-xs ${
                    enrollStep === s.num
                      ? 'bg-primary text-primary-foreground font-bold'
                      : enrollStep > s.num
                      ? 'bg-emerald-500 text-white'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {enrollStep > s.num ? '✓' : s.num}
                </div>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleEnrollSubmit} className="space-y-4">
            {/* STEP 1: Personal Info */}
            {enrollStep === 1 && (
              <div className="space-y-4 animate-in fade-in-50">
                <div className="p-3 bg-muted/40 rounded-lg flex items-center justify-between text-xs text-muted-foreground">
                  <span>Admission Number: <strong className="text-foreground">{nextAdmissionNoPreview}</strong></span>
                  <span>Registration Session: <strong className="text-foreground">2025–2026</strong></span>
                </div>

                {/* Optional Student Photo */}
                <div className="flex items-center gap-4 p-3.5 bg-card/70 rounded-2xl border border-border/80">
                  <div className="relative shrink-0">
                    {enrollForm.photoUrl ? (
                      <img
                        src={enrollForm.photoUrl}
                        alt="Student"
                        className="h-16 w-16 rounded-2xl object-cover border-2 border-primary/40 shadow-xs"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                        <Camera className="h-7 w-7" />
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">Student Photograph</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted font-medium text-muted-foreground">
                        Optional
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Upload passport-style student portrait (PNG, JPG, WEBP).
                    </p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold cursor-pointer border border-primary/20 transition-colors">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{enrollForm.photoUrl ? 'Change Photo' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const error = validateUpload(file, 'image');
                              if (error) {
                                reportSchoolError(new Error(error));
                                e.currentTarget.value = '';
                                return;
                              }
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                setEnrollForm({ ...enrollForm, photoUrl: ev.target?.result as string });
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                      {enrollForm.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setEnrollForm({ ...enrollForm, photoUrl: '' })}
                          className="text-xs text-rose-500 hover:text-rose-600 font-medium px-2 py-1"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">First Name *</label>
                    <Input
                      required
                      placeholder="e.g. Aarav"
                      value={enrollForm.firstName}
                      onChange={(e) => setEnrollForm({ ...enrollForm, firstName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Last Name *</label>
                    <Input
                      required
                      placeholder="e.g. Sharma"
                      value={enrollForm.lastName}
                      onChange={(e) => setEnrollForm({ ...enrollForm, lastName: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Middle Name (Optional)</label>
                    <Input
                      placeholder="e.g. Kumar"
                      value={enrollForm.middleName}
                      onChange={(e) => setEnrollForm({ ...enrollForm, middleName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Date of Birth</label>
                    <Input
                      type="date"
                      value={enrollForm.dob}
                      onChange={(e) => setEnrollForm({ ...enrollForm, dob: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Gender *</label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={enrollForm.gender}
                      onChange={(e) => setEnrollForm({ ...enrollForm, gender: e.target.value as 'male' | 'female' | 'other' })}
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Blood Group</label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={enrollForm.bloodGroup}
                      onChange={(e) => setEnrollForm({ ...enrollForm, bloodGroup: e.target.value })}
                    >
                      {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Roll Number (Optional)</label>
                    <Input
                      placeholder="e.g. 1001"
                      value={enrollForm.rollNumber}
                      onChange={(e) => setEnrollForm({ ...enrollForm, rollNumber: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Category</label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={enrollForm.category}
                      onChange={(e) => setEnrollForm({ ...enrollForm, category: e.target.value })}
                    >
                      {['General', 'OBC', 'SC', 'ST', 'EWS'].map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Family Info */}
            {enrollStep === 2 && (
              <div className="space-y-4 animate-in fade-in-50">
                <div className="p-3 bg-primary/10 border border-primary/20 rounded-xl text-xs text-foreground">
                  Provide primary parent or guardian information for student academic communications and emergency contact.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Father Name</label>
                    <Input
                      placeholder="e.g. Rajesh Sharma"
                      value={enrollForm.fatherName}
                      onChange={(e) => setEnrollForm({ ...enrollForm, fatherName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Mother Name</label>
                    <Input
                      placeholder="e.g. Sunita Sharma"
                      value={enrollForm.motherName}
                      onChange={(e) => setEnrollForm({ ...enrollForm, motherName: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Primary Guardian Name</label>
                    <Input
                      placeholder="Guardian full name"
                      value={enrollForm.guardianName}
                      onChange={(e) => setEnrollForm({ ...enrollForm, guardianName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Guardian Phone *</label>
                    <Input
                      placeholder="+91 99887 76655"
                      value={enrollForm.guardianPhone}
                      onChange={(e) => setEnrollForm({ ...enrollForm, guardianPhone: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Relationship</label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={enrollForm.guardianRelationship}
                      onChange={(e) => setEnrollForm({ ...enrollForm, guardianRelationship: e.target.value })}
                    >
                      <option value="Father">Father</option>
                      <option value="Mother">Mother</option>
                      <option value="Grandparent">Grandparent</option>
                      <option value="Legal Guardian">Legal Guardian</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Guardian Email</label>
                  <Input
                    type="email"
                    placeholder="guardian@example.com"
                    value={enrollForm.guardianEmail}
                    onChange={(e) => setEnrollForm({ ...enrollForm, guardianEmail: e.target.value })}
                  />
                </div>
              </div>
            )}

            {/* STEP 3: Academic & Contact */}
            {enrollStep === 3 && (
              <div className="space-y-4 animate-in fade-in-50">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Class *</label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={enrollForm.classId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        const classSections = sections.filter((s) => s.class_id === cid);
                        setEnrollForm({
                          ...enrollForm,
                          classId: cid,
                          sectionId: classSections[0]?.id || '',
                          electiveSubjectIds: [], // Manual selection: start with none selected
                        });
                      }}
                    >
                      <option value="">— Select Class —</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Section</label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={enrollForm.sectionId}
                      onChange={(e) => setEnrollForm({ ...enrollForm, sectionId: e.target.value })}
                    >
                      <option value="">— Select Section —</option>
                      {sections
                        .filter((s) => !enrollForm.classId || s.class_id === enrollForm.classId)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            Section {s.name} ({s.room || 'Room unassigned'})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Academic Year</label>
                    <select
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={enrollForm.academicYearId}
                      onChange={(e) => setEnrollForm({ ...enrollForm, academicYearId: e.target.value })}
                    >
                      {academicYears.map((ay) => (
                        <option key={ay.id} value={ay.id}>
                          {ay.name} {ay.is_current ? '(Current)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Manual Subjects Selection */}
                {enrollForm.classId && (
                  <div className="space-y-3.5 p-4 bg-card/70 backdrop-blur-xs rounded-2xl border border-border/80 shadow-2xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                      <div>
                        <span className="text-xs font-bold text-foreground block">
                          Manual Subject Assignment
                        </span>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          Every subject must be manually chosen. Nothing is selected automatically.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const allSubIds = dataService.getSubjects(enrollForm.classId).map((s) => s.id);
                            setEnrollForm({ ...enrollForm, electiveSubjectIds: allSubIds });
                          }}
                          className="text-[11px] font-bold text-primary hover:underline px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 transition-colors"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEnrollForm({ ...enrollForm, electiveSubjectIds: [] });
                          }}
                          className="text-[11px] font-bold text-muted-foreground hover:text-foreground px-2.5 py-1 rounded-lg bg-secondary/80 border border-border transition-colors"
                        >
                          Clear All
                        </button>
                      </div>
                    </div>

                    {dataService.getSubjects(enrollForm.classId).length === 0 ? (
                      <p className="text-xs text-muted-foreground italic py-3 text-center">
                        No subjects configured for this class yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {dataService.getSubjects(enrollForm.classId).map((sub) => {
                          const isChecked = enrollForm.electiveSubjectIds.includes(sub.id);
                          return (
                            <label
                              key={sub.id}
                              className={`flex items-center justify-between gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-all duration-150 select-none ${
                                isChecked
                                  ? 'border-primary/50 bg-primary/10 shadow-2xs'
                                  : 'border-border/70 bg-card hover:bg-accent/40'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    const next = e.target.checked
                                      ? [...enrollForm.electiveSubjectIds, sub.id]
                                      : enrollForm.electiveSubjectIds.filter((id) => id !== sub.id);
                                    setEnrollForm({ ...enrollForm, electiveSubjectIds: next });
                                  }}
                                  className="rounded text-primary focus:ring-primary h-4 w-4"
                                />
                                <div className="truncate">
                                  <span className="font-bold text-foreground block truncate">{sub.name}</span>
                                  <span className="text-[10px] text-muted-foreground font-mono">
                                    {sub.code || 'NO-CODE'} &bull; Max: {sub.max_marks || 100}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                                  sub.subject_type === 'core'
                                    ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25'
                                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                                }`}
                              >
                                {sub.subject_type}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-1 text-[11px] text-muted-foreground font-medium">
                      <span>
                        Selected:{' '}
                        <strong className="text-foreground">
                          {enrollForm.electiveSubjectIds.length} of {dataService.getSubjects(enrollForm.classId).length}
                        </strong>{' '}
                        subjects
                      </span>
                      {enrollForm.electiveSubjectIds.length === 0 && (
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          ⚠️ No subjects chosen yet
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Address Line 1</label>
                  <Input
                    placeholder="House/Flat No, Apartment, Street"
                    value={enrollForm.addressLine1}
                    onChange={(e) => setEnrollForm({ ...enrollForm, addressLine1: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Address Line 2 (Optional)</label>
                  <Input
                    placeholder="Area, Landmark"
                    value={enrollForm.addressLine2}
                    onChange={(e) => setEnrollForm({ ...enrollForm, addressLine2: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">District / City</label>
                    <Input
                      placeholder="e.g. Bengaluru Urban"
                      value={enrollForm.district}
                      onChange={(e) => setEnrollForm({ ...enrollForm, district: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">PIN Code</label>
                    <Input
                      placeholder="e.g. 560034"
                      value={enrollForm.pinCode}
                      onChange={(e) => setEnrollForm({ ...enrollForm, pinCode: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: Medical & Finish */}
            {enrollStep === 4 && (
              <div className="space-y-4 animate-in fade-in-50">
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300">
                  Medical history ensures safety during sports, lab sessions, and cafeteria meal provisions.
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Known Allergies (Food / Medication)</label>
                  <Input
                    placeholder="e.g. Peanuts, Penicillin, Dust allergy"
                    value={enrollForm.allergies}
                    onChange={(e) => setEnrollForm({ ...enrollForm, allergies: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground">Medical Conditions / Physical Limitations</label>
                  <Input
                    placeholder="e.g. Asthmatic, Spectacles wear, None"
                    value={enrollForm.medicalCondition}
                    onChange={(e) => setEnrollForm({ ...enrollForm, medicalCondition: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Family Physician Name</label>
                    <Input
                      placeholder="Dr. Full Name"
                      value={enrollForm.doctorName}
                      onChange={(e) => setEnrollForm({ ...enrollForm, doctorName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-foreground">Physician Emergency Phone</label>
                    <Input
                      placeholder="+91 80 5544 3322"
                      value={enrollForm.doctorPhone}
                      onChange={(e) => setEnrollForm({ ...enrollForm, doctorPhone: e.target.value })}
                    />
                  </div>
                </div>

                {/* Final Summary Box */}
                <div className="mt-4 p-4 rounded-lg bg-muted/60 border text-xs space-y-2">
                  <h4 className="font-semibold text-foreground text-sm">Enrollment Summary</h4>
                  <div className="grid grid-cols-2 gap-2 text-muted-foreground">
                    <div>Student Name: <strong className="text-foreground">{enrollForm.firstName} {enrollForm.lastName}</strong></div>
                    <div>Gender: <strong className="text-foreground capitalize">{enrollForm.gender}</strong></div>
                    <div>Assigned Class: <strong className="text-foreground">{classes.find(c => c.id === enrollForm.classId)?.name || 'None'}</strong></div>
                    <div>Roll Number: <strong className="text-foreground">{enrollForm.rollNumber || 'Auto'}</strong></div>
                    <div>Guardian: <strong className="text-foreground">{enrollForm.guardianName || enrollForm.fatherName || 'Not Set'}</strong></div>
                    <div>Guardian Phone: <strong className="text-foreground">{enrollForm.guardianPhone || 'Not Set'}</strong></div>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Navigation Buttons */}
            <DialogFooter className="pt-4 border-t flex items-center justify-between">
              <div>
                {enrollStep > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEnrollStep(enrollStep - 1)}
                    className="flex items-center gap-1"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Back
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEnrollModalOpen(false)}
                >
                  Cancel
                </Button>
                {enrollStep < 4 ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      if (enrollStep === 1 && (!enrollForm.firstName.trim() || !enrollForm.lastName.trim())) {
                        showFeedback('First name and Last name are required.', 'error');
                        return;
                      }
                      setEnrollStep(enrollStep + 1);
                    }}
                    className="flex items-center gap-1"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button type="submit" size="sm" className="bg-emerald-600 hover:bg-emerald-700">
                    <UserPlus className="h-4 w-4 mr-1.5" />
                    Confirm & Enroll Student
                  </Button>
                )}
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Student Dialog */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Student: {editingStudent?.full_name}</DialogTitle>
            <DialogDescription>
              Update demographic, contact, or guardian records for ID: {editingStudent?.student_id}
            </DialogDescription>
          </DialogHeader>

          {editingStudent && (
            <form onSubmit={handleEditSubmit} className="space-y-4">
              {/* Student Photo */}
              <div className="flex items-center gap-4 p-3 bg-card/70 rounded-xl border border-border/80">
                <div className="relative shrink-0">
                  {editingStudent.photo_url ? (
                    <img
                      src={editingStudent.photo_url}
                      alt="Student"
                      className="h-14 w-14 rounded-xl object-cover border border-primary/40 shadow-xs"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                      <Camera className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <div className="space-y-1 flex-1 min-w-0">
                  <span className="text-xs font-bold text-foreground block">Student Photo (Optional)</span>
                  <div className="flex items-center gap-2 pt-0.5">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold cursor-pointer border border-primary/20 transition-colors">
                      <Upload className="h-3 w-3" />
                      <span>{editingStudent.photo_url ? 'Change Photo' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const error = validateUpload(file, 'image');
                            if (error) {
                              reportSchoolError(new Error(error));
                              e.currentTarget.value = '';
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = (ev) => {
                              setEditingStudent({ ...editingStudent, photo_url: ev.target?.result as string });
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                    {editingStudent.photo_url && (
                      <button
                        type="button"
                        onClick={() => setEditingStudent({ ...editingStudent, photo_url: null })}
                        className="text-xs text-rose-500 hover:text-rose-600 font-medium px-2 py-1"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">First Name</label>
                  <Input
                    required
                    value={editingStudent.first_name}
                    onChange={(e) => setEditingStudent({ ...editingStudent, first_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Last Name</label>
                  <Input
                    required
                    value={editingStudent.last_name}
                    onChange={(e) => setEditingStudent({ ...editingStudent, last_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Roll Number</label>
                  <Input
                    value={editingStudent.roll_number || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, roll_number: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Status</label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editingStudent.status}
                    onChange={(e) => setEditingStudent({ ...editingStudent, status: e.target.value as any })}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="transferred">Transferred</option>
                    <option value="graduated">Graduated</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Blood Group</label>
                  <Input
                    value={editingStudent.blood_group || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, blood_group: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Guardian Name</label>
                  <Input
                    value={editingStudent.guardian_name || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, guardian_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Guardian Phone</label>
                  <Input
                    value={editingStudent.guardian_phone || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, guardian_phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Address Line</label>
                <Input
                  value={editingStudent.address_line1 || ''}
                  onChange={(e) => setEditingStudent({ ...editingStudent, address_line1: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">District</label>
                  <Input
                    value={editingStudent.district || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, district: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">PIN Code</label>
                  <Input
                    value={editingStudent.pin_code || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, pin_code: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Medical Allergies / Conditions</label>
                <Input
                  value={editingStudent.allergies || ''}
                  placeholder="e.g. Peanuts, Penicillin"
                  onChange={(e) => setEditingStudent({ ...editingStudent, allergies: e.target.value })}
                />
              </div>

              {/* Edit Assigned Subjects */}
              {editingStudent.current_enrollment?.class_id && (
                <div className="space-y-3 p-4 bg-card/70 backdrop-blur-xs rounded-2xl border border-border/80 shadow-2xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-2.5">
                    <div>
                      <span className="text-xs font-bold text-foreground block">
                        Manual Subject Assignment
                      </span>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Manually select each subject assigned to this student.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const allSubIds = dataService.getSubjects(editingStudent.current_enrollment?.class_id).map((s) => s.id);
                          setEditingStudent({ ...editingStudent, elective_subject_ids: allSubIds });
                        }}
                        className="text-[11px] font-bold text-primary hover:underline px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 transition-colors"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStudent({ ...editingStudent, elective_subject_ids: [] });
                        }}
                        className="text-[11px] font-bold text-muted-foreground hover:text-foreground px-2.5 py-1 rounded-lg bg-secondary/80 border border-border transition-colors"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>

                  {dataService.getSubjects(editingStudent.current_enrollment.class_id).length === 0 ? (
                    <p className="text-xs text-muted-foreground italic py-2 text-center">
                      No subjects available for this class.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {dataService.getSubjects(editingStudent.current_enrollment.class_id).map((sub) => {
                        const isChecked = (editingStudent.elective_subject_ids || []).includes(sub.id);
                        return (
                          <label
                            key={sub.id}
                            className={`flex items-center justify-between gap-2 text-xs cursor-pointer p-2.5 rounded-xl border transition-all duration-150 select-none ${
                              isChecked
                                ? 'border-primary/50 bg-primary/10 shadow-2xs'
                                : 'border-border/70 bg-card hover:bg-accent/40'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  const curr = editingStudent.elective_subject_ids || [];
                                  const next = e.target.checked
                                    ? [...curr, sub.id]
                                    : curr.filter((id) => id !== sub.id);
                                  setEditingStudent({ ...editingStudent, elective_subject_ids: next });
                                }}
                                className="rounded text-primary focus:ring-primary h-4 w-4"
                              />
                              <span className="font-bold text-foreground truncate">{sub.name}</span>
                            </div>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                                sub.subject_type === 'core'
                                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/25'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                              }`}
                            >
                              {sub.subject_type}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  <div className="text-[11px] text-muted-foreground font-medium pt-1">
                    {(editingStudent.elective_subject_ids || []).length} subjects assigned.
                  </div>
                </div>
              )}

              <DialogFooter className="pt-4 border-t">
                <Button type="button" variant="ghost" onClick={() => setIsEditModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save Changes</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-600 flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Confirm Student Deletion
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete student record for{' '}
              <strong className="text-foreground">{studentToDelete?.full_name}</strong> (
              {studentToDelete?.student_id})? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm}>
              Delete Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
