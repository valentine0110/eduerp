import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
import {
  GraduationCap,
  UserPlus,
  Search,
  Filter,
  LayoutGrid,
  Table as TableIcon,
  Phone,
  Mail,
  Calendar,
  Briefcase,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  BookOpen,
  Award,
  Camera,
  Upload,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import { validateUpload } from '@/lib/files';
import type { TeacherRecord, SubjectRecord, ClassRecord } from '@/types';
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

export default function TeachersPage() {
  const [teachers, setTeachers] = useState<TeacherRecord[]>(() => dataService.getTeachers());
  const [subjects] = useState<SubjectRecord[]>(() => dataService.getSubjects());
  const [classes] = useState<ClassRecord[]>(() => dataService.getClasses());

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Add Teacher Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    photoUrl: '',
    firstName: '',
    lastName: '',
    dob: '',
    gender: 'female',
    phone: '',
    email: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    designation: 'Senior Faculty',
    department: 'Mathematics',
    employmentType: 'full_time' as 'full_time' | 'part_time' | 'contract',
    address: '',
  });

  // Edit Teacher Modal
  const [editingTeacher, setEditingTeacher] = useState<TeacherRecord | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Delete Confirmation
  const [teacherToDelete, setTeacherToDelete] = useState<TeacherRecord | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Notifications
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showFeedback = (message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  const refreshTeachers = () => {
    setTeachers(dataService.getTeachers());
  };

  // Distinct Departments
  const departments = useMemo(() => {
    const set = new Set<string>();
    teachers.forEach((t) => {
      if (t.department) set.add(t.department);
    });
    return Array.from(set);
  }, [teachers]);

  // Filtered list
  const filteredTeachers = useMemo(() => {
    return teachers.filter((teacher) => {
      const q = searchQuery.toLowerCase().trim();
      const fullName = `${teacher.first_name} ${teacher.last_name}`.toLowerCase();
      const matchesSearch =
        !q ||
        fullName.includes(q) ||
        teacher.employee_id.toLowerCase().includes(q) ||
        (teacher.email && teacher.email.toLowerCase().includes(q)) ||
        (teacher.phone && teacher.phone.includes(q)) ||
        (teacher.designation && teacher.designation.toLowerCase().includes(q));

      const matchesDept = selectedDept === 'all' || teacher.department === selectedDept;
      const matchesType = selectedType === 'all' || teacher.employment_type === selectedType;

      return matchesSearch && matchesDept && matchesType;
    });
  }, [teachers, searchQuery, selectedDept, selectedType]);

  // Statistics
  const totalCount = teachers.length;
  const activeCount = teachers.filter((t) => t.status === 'active').length;
  const fullTimeCount = teachers.filter((t) => t.employment_type === 'full_time').length;
  const deptsCount = departments.length;

  // Add Teacher Handler
  const handleAddSubmit = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!addForm.firstName.trim() || !addForm.lastName.trim()) {
      showFeedback('Please provide teacher first and last name.', 'error');
      return;
    }

    try {
      const newTeacher = await dataService.createTeacher({
        user_id: '',
        photo_url: addForm.photoUrl || null,
        first_name: addForm.firstName.trim(),
        last_name: addForm.lastName.trim(),
        date_of_birth: addForm.dob || null,
        gender: addForm.gender,
        phone: addForm.phone.trim() || null,
        email: addForm.email.trim() || null,
        address: addForm.address.trim() || null,
        joining_date: addForm.joiningDate || null,
        designation: addForm.designation.trim() || null,
        department: addForm.department,
        employment_type: addForm.employmentType,
        status: 'active',
      });

      setIsAddModalOpen(false);
      setAddForm({
        photoUrl: '',
        firstName: '',
        lastName: '',
        dob: '',
        gender: 'female',
        phone: '',
        email: '',
        joiningDate: new Date().toISOString().slice(0, 10),
        designation: 'Senior Faculty',
        department: 'Mathematics',
        employmentType: 'full_time',
        address: '',
      });
      refreshTeachers();
      showFeedback(`Teacher "${newTeacher.first_name} ${newTeacher.last_name}" added with ID ${newTeacher.employee_id}!`);
    } catch {
      showFeedback('Failed to register teacher.', 'error');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Edit Teacher Handler
  const handleEditSubmit = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!editingTeacher) return;

    await dataService.updateTeacher(editingTeacher.id, {
      photo_url: editingTeacher.photo_url || null,
      first_name: editingTeacher.first_name,
      last_name: editingTeacher.last_name,
      date_of_birth: editingTeacher.date_of_birth,
      gender: editingTeacher.gender,
      phone: editingTeacher.phone,
      email: editingTeacher.email,
      address: editingTeacher.address,
      joining_date: editingTeacher.joining_date,
      designation: editingTeacher.designation,
      department: editingTeacher.department,
      employment_type: editingTeacher.employment_type,
      status: editingTeacher.status,
    });

    setIsEditModalOpen(false);
    setEditingTeacher(null);
    refreshTeachers();
    showFeedback('Teacher profile updated successfully.');

    } catch (error) { reportSchoolError(error); }
  };

  // Delete Teacher Handler
  const handleDeleteConfirm = async () => {
    try {
    if (!teacherToDelete) return;
    await dataService.deleteTeacher(teacherToDelete.id);
    setIsDeleteModalOpen(false);
    setTeacherToDelete(null);
    refreshTeachers();
    showFeedback('Teacher record removed from staff directory.');

    } catch (error) { reportSchoolError(error); }
  };

  // Helper to get assigned subjects and classes
  const getTeacherAssignments = (teacherId: string) => {
    const teacherSubjects = subjects.filter((s) => s.teacher_id === teacherId);
    const assignedClasses = classes.filter((c) => c.class_teacher_id === teacherId);
    return { teacherSubjects, assignedClasses };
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

      {/* Header */}
      <PageHeader
        title="Teachers & Staff Directory"
        description="Faculty profiles, subject assignments, department designations, and employment records."
        action={
          <Button
            size="sm"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 shadow-sm"
          >
            <UserPlus className="h-4 w-4" />
            <span>Add Teacher</span>
          </Button>
        }
      />

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Faculty"
          value={totalCount}
          description="Registered teaching faculty"
          icon={GraduationCap}
        />
        <StatCard
          title="Active Teachers"
          value={activeCount}
          description="Currently taking sessions"
          icon={CheckCircle2}
        />
        <StatCard
          title="Full-Time Faculty"
          value={fullTimeCount}
          description="Permanent teaching staff"
          icon={Briefcase}
        />
        <StatCard
          title="Academic Depts"
          value={deptsCount}
          description="Curriculum departments"
          icon={Award}
        />
      </div>

      {/* Filters and View Switcher */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search teacher by name, EMP ID, department, or phone..."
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

            {/* Department Filter */}
            <div className="w-full md:w-52">
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All Departments</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            {/* Employment Type Filter */}
            <div className="w-full md:w-44">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="all">All Types</option>
                <option value="full_time">Full Time</option>
                <option value="part_time">Part Time</option>
                <option value="contract">Contract</option>
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-1 border rounded-md p-1 bg-muted/30 self-start md:self-auto">
              <Button
                variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setViewMode('grid')}
                title="Grid Cards"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-8 w-8 p-0"
                onClick={() => setViewMode('table')}
                title="Table View"
              >
                <TableIcon className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t">
            <span>
              Showing <strong className="text-foreground">{filteredTeachers.length}</strong> of{' '}
              <strong className="text-foreground">{teachers.length}</strong> staff members
            </span>
            {(searchQuery || selectedDept !== 'all' || selectedType !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedDept('all');
                  setSelectedType('all');
                }}
                className="text-primary hover:underline font-medium"
              >
                Reset filters
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Teachers Directory Body */}
      {filteredTeachers.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            icon={GraduationCap}
            title="No teachers found"
            description={
              searchQuery || selectedDept !== 'all'
                ? 'No staff members match the specified filters.'
                : 'Get started by adding the first teaching faculty member.'
            }
            actionLabel={searchQuery || selectedDept !== 'all' ? undefined : 'Add Teacher'}
            onAction={searchQuery || selectedDept !== 'all' ? undefined : () => setIsAddModalOpen(true)}
          />
        </Card>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTeachers.map((teacher) => {
            const { teacherSubjects, assignedClasses } = getTeacherAssignments(teacher.id);

            return (
              <Card key={teacher.id} className="overflow-hidden hover:shadow-md transition-shadow">
                <CardHeader className="p-5 pb-3 border-b bg-muted/20">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {teacher.photo_url ? (
                        <img
                          src={teacher.photo_url}
                          alt={`${teacher.first_name} ${teacher.last_name}`}
                          className="h-12 w-12 rounded-xl object-cover border border-border shadow-xs shrink-0"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-base shadow-xs shrink-0">
                          {teacher.first_name[0]}
                          {teacher.last_name[0]}
                        </div>
                      )}
                      <div>
                        <h3 className="font-bold text-foreground text-base">
                          {teacher.first_name} {teacher.last_name}
                        </h3>
                        <p className="text-xs text-muted-foreground">{teacher.designation || 'Faculty'}</p>
                        <span className="font-mono text-[11px] text-primary font-semibold">
                          {teacher.employee_id}
                        </span>
                      </div>
                    </div>
                    <Badge variant={teacher.status === 'active' ? 'success' : 'secondary'} className="capitalize text-[11px]">
                      {teacher.status}
                    </Badge>
                  </div>
                </CardHeader>

                <CardContent className="p-5 space-y-3.5 text-xs">
                  {/* Department & Employment Type */}
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Department</span>
                    <Badge variant="outline" className="font-medium text-foreground">
                      {teacher.department || 'General'}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Employment Type</span>
                    <span className="font-medium capitalize text-foreground">
                      {teacher.employment_type?.replace('_', ' ') || 'Full Time'}
                    </span>
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-1.5 pt-2 border-t text-muted-foreground">
                    {teacher.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-foreground">{teacher.phone}</span>
                      </div>
                    )}
                    {teacher.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-foreground truncate">{teacher.email}</span>
                      </div>
                    )}
                  </div>

                  {/* Assigned Classes and Subjects */}
                  <div className="pt-2 border-t space-y-1.5">
                    <span className="text-muted-foreground block text-[11px] font-semibold uppercase">
                      Assigned Subjects & Classes:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {teacherSubjects.length > 0 ? (
                        teacherSubjects.map((s) => (
                          <span
                            key={s.id}
                            className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[11px] font-medium"
                          >
                            {s.name} ({s.class?.name || 'Class'})
                          </span>
                        ))
                      ) : (
                        <span className="text-muted-foreground text-[11px] italic">No active subject allocated</span>
                      )}
                      {assignedClasses.map((c) => (
                        <span
                          key={c.id}
                          className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-medium"
                        >
                          CT: {c.name}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="pt-3 border-t flex items-center justify-end gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs gap-1"
                      onClick={() => {
                        setEditingTeacher({ ...teacher });
                        setIsEditModalOpen(true);
                      }}
                    >
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40"
                      onClick={() => {
                        setTeacherToDelete(teacher);
                        setIsDeleteModalOpen(true);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <Card>
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-left text-sm min-w-[850px]">
              <thead className="bg-muted/50 border-b text-xs uppercase font-semibold text-muted-foreground">
                <tr>
                  <th className="py-3 px-4">EMP ID</th>
                  <th className="py-3 px-4">Teacher Name</th>
                  <th className="py-3 px-4">Designation</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Assigned Subjects</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {filteredTeachers.map((teacher) => {
                  const { teacherSubjects } = getTeacherAssignments(teacher.id);

                  return (
                    <tr key={teacher.id} className="hover:bg-muted/40 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-primary">{teacher.employee_id}</td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {teacher.photo_url ? (
                            <img
                              src={teacher.photo_url}
                              alt=""
                              className="h-8 w-8 rounded-full object-cover border border-border shadow-xs shrink-0"
                            />
                          ) : (
                            <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs shrink-0">
                              {teacher.first_name[0]}
                              {teacher.last_name[0]}
                            </div>
                          )}
                          <div>
                            <span className="font-semibold text-foreground block">
                              {teacher.first_name} {teacher.last_name}
                            </span>
                            <span className="text-[11px] text-muted-foreground capitalize">
                              {teacher.employment_type?.replace('_', ' ')}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-foreground">{teacher.designation || 'Faculty'}</td>
                      <td className="py-3 px-4">
                        <Badge variant="outline">{teacher.department || 'General'}</Badge>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground">
                        <div>{teacher.phone || '—'}</div>
                        <div className="text-[11px] truncate max-w-[150px]">{teacher.email || '—'}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {teacherSubjects.length > 0 ? (
                            teacherSubjects.map((s) => (
                              <span
                                key={s.id}
                                className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-medium"
                              >
                                {s.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-muted-foreground text-[11px]">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={teacher.status === 'active' ? 'success' : 'secondary'} className="capitalize">
                          {teacher.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 w-7 p-0"
                            onClick={() => {
                              setEditingTeacher({ ...teacher });
                              setIsEditModalOpen(true);
                            }}
                          >
                            <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 w-7 p-0 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            onClick={() => {
                              setTeacherToDelete(teacher);
                              setIsDeleteModalOpen(true);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Add Teacher Dialog */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Teacher / Staff Member</DialogTitle>
            <DialogDescription>
              Register faculty credentials, academic department assignment, and appointment details.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddSubmit} className="space-y-4 text-xs">
            {/* Optional Teacher Photo */}
            <div className="flex items-center gap-4 p-3.5 bg-card/70 rounded-2xl border border-border/80">
              <div className="relative shrink-0">
                {addForm.photoUrl ? (
                  <img
                    src={addForm.photoUrl}
                    alt="Teacher"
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
                  <span className="text-xs font-bold text-foreground">Faculty Photograph</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted font-medium text-muted-foreground">
                    Optional
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Upload portrait photo for faculty profile and timetable display.
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold cursor-pointer border border-primary/20 transition-colors">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{addForm.photoUrl ? 'Change Photo' : 'Upload Photo'}</span>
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
                            setAddForm({ ...addForm, photoUrl: ev.target?.result as string });
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                  {addForm.photoUrl && (
                    <button
                      type="button"
                      onClick={() => setAddForm({ ...addForm, photoUrl: '' })}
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
                <label className="font-medium text-foreground">First Name *</label>
                <Input
                  required
                  placeholder="e.g. Ramesh"
                  value={addForm.firstName}
                  onChange={(e) => setAddForm({ ...addForm, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Last Name *</label>
                <Input
                  required
                  placeholder="e.g. Rao"
                  value={addForm.lastName}
                  onChange={(e) => setAddForm({ ...addForm, lastName: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Date of Birth</label>
                <Input
                  type="date"
                  value={addForm.dob}
                  onChange={(e) => setAddForm({ ...addForm, dob: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Gender</label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={addForm.gender}
                  onChange={(e) => setAddForm({ ...addForm, gender: e.target.value })}
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Phone Number</label>
                <Input
                  placeholder="+91 98765 43210"
                  value={addForm.phone}
                  onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Email Address</label>
                <Input
                  type="email"
                  placeholder="faculty@school.com"
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Department *</label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={addForm.department}
                  onChange={(e) => setAddForm({ ...addForm, department: e.target.value })}
                >
                  <option value="Mathematics">Mathematics</option>
                  <option value="Science">Science</option>
                  <option value="Languages">Languages</option>
                  <option value="Social Studies">Social Studies</option>
                  <option value="Computer Science">Computer Science</option>
                  <option value="Physical Education">Physical Education</option>
                  <option value="Arts">Arts & Music</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Designation</label>
                <Input
                  placeholder="e.g. Senior Faculty"
                  value={addForm.designation}
                  onChange={(e) => setAddForm({ ...addForm, designation: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Employment Type</label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={addForm.employmentType}
                  onChange={(e) => setAddForm({ ...addForm, employmentType: e.target.value as any })}
                >
                  <option value="full_time">Full Time</option>
                  <option value="part_time">Part Time</option>
                  <option value="contract">Contract</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Joining Date</label>
                <Input
                  type="date"
                  value={addForm.joiningDate}
                  onChange={(e) => setAddForm({ ...addForm, joiningDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="font-medium text-foreground">Residential Address</label>
                <Input
                  placeholder="City, Area"
                  value={addForm.address}
                  onChange={(e) => setAddForm({ ...addForm, address: e.target.value })}
                />
              </div>
            </div>

            <DialogFooter className="pt-4 border-t">
              <Button type="button" variant="ghost" onClick={() => setIsAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Register Teacher</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Teacher Dialog */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Edit Teacher: {editingTeacher?.first_name} {editingTeacher?.last_name}
            </DialogTitle>
            <DialogDescription>EMP ID: {editingTeacher?.employee_id}</DialogDescription>
          </DialogHeader>

          {editingTeacher && (
            <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
              {/* Faculty Photo */}
              <div className="flex items-center gap-4 p-3 bg-card/70 rounded-xl border border-border/80">
                <div className="relative shrink-0">
                  {editingTeacher.photo_url ? (
                    <img
                      src={editingTeacher.photo_url}
                      alt="Teacher"
                      className="h-14 w-14 rounded-xl object-cover border border-primary/40 shadow-xs"
                    />
                  ) : (
                    <div className="h-14 w-14 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                      <Camera className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <div className="space-y-1 flex-1 min-w-0">
                  <span className="text-xs font-bold text-foreground block">Faculty Photo (Optional)</span>
                  <div className="flex items-center gap-2 pt-0.5">
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-semibold cursor-pointer border border-primary/20 transition-colors">
                      <Upload className="h-3 w-3" />
                      <span>{editingTeacher.photo_url ? 'Change Photo' : 'Upload Photo'}</span>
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
                              setEditingTeacher({ ...editingTeacher, photo_url: ev.target?.result as string });
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                    {editingTeacher.photo_url && (
                      <button
                        type="button"
                        onClick={() => setEditingTeacher({ ...editingTeacher, photo_url: null })}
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
                  <label className="font-medium">First Name</label>
                  <Input
                    required
                    value={editingTeacher.first_name}
                    onChange={(e) => setEditingTeacher({ ...editingTeacher, first_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-medium">Last Name</label>
                  <Input
                    required
                    value={editingTeacher.last_name}
                    onChange={(e) => setEditingTeacher({ ...editingTeacher, last_name: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-medium">Phone</label>
                  <Input
                    value={editingTeacher.phone || ''}
                    onChange={(e) => setEditingTeacher({ ...editingTeacher, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-medium">Email</label>
                  <Input
                    value={editingTeacher.email || ''}
                    onChange={(e) => setEditingTeacher({ ...editingTeacher, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="font-medium">Department</label>
                  <Input
                    value={editingTeacher.department || ''}
                    onChange={(e) => setEditingTeacher({ ...editingTeacher, department: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-medium">Designation</label>
                  <Input
                    value={editingTeacher.designation || ''}
                    onChange={(e) => setEditingTeacher({ ...editingTeacher, designation: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-medium">Status</label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editingTeacher.status}
                    onChange={(e) => setEditingTeacher({ ...editingTeacher, status: e.target.value as any })}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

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
              <AlertCircle className="h-5 w-5" /> Confirm Staff Deletion
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to remove{' '}
              <strong className="text-foreground">
                {teacherToDelete?.first_name} {teacherToDelete?.last_name}
              </strong>{' '}
              ({teacherToDelete?.employee_id})?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteConfirm}>
              Delete Teacher
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
