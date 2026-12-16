import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import type {
  ExamRecord,
  ExamSubjectRecord,
  AcademicYear,
  ClassRecord,
  SectionRecord,
  SubjectRecord,
  TeacherRecord,
  StudentRecord,
  GradeConfig,
} from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  ClipboardList,
  Plus,
  Calendar,
  Clock,
  DoorOpen,
  UserCheck,
  CheckCircle2,
  CalendarRange,
  Edit,
  Trash2,
  BookOpen,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  Award,
  PenTool,
  Save,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

const STATUS_VARIANTS: Record<
  ExamRecord['status'],
  { label: string; variant: 'info' | 'warning' | 'success' | 'secondary' | 'default' }
> = {
  scheduled: { label: 'Scheduled', variant: 'info' },
  in_progress: { label: 'In Progress', variant: 'warning' },
  completed: { label: 'Completed', variant: 'success' },
  published: { label: 'Published', variant: 'default' },
  draft: { label: 'Draft', variant: 'secondary' },
};

export default function ExamsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [sections, setSections] = useState<SectionRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);

  // Selected exam for schedule management
  const [selectedExam, setSelectedExam] = useState<ExamRecord | null>(null);
  const [schedules, setSchedules] = useState<ExamSubjectRecord[]>([]);
  const [examToDelete, setExamToDelete] = useState<string | null>(null);
  const [scheduleToDelete, setScheduleToDelete] = useState<string | null>(null);

  // Create / Edit Exam Modal
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [examFormData, setExamFormData] = useState({
    name: '',
    exam_type: 'Mid-Term',
    academic_year_id: '',
    description: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    status: 'scheduled' as ExamRecord['status'],
  });

  // Create / Edit Subject Schedule Modal
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [scheduleFormData, setScheduleFormData] = useState({
    subject_id: '',
    class_id: '',
    section_id: '',
    date: new Date().toISOString().slice(0, 10),
    start_time: '09:00',
    end_time: '12:00',
    max_marks: 100,
    passing_marks: 35,
    room: 'Hall A (Room 301)',
    invigilator_id: '',
  });

  // Teacher Scoping
  const currentTeacher = useMemo(() => {
    return dataService.getTeachers().find((t) => t.user_id === user?.id || t.email === user?.email);
  }, [user]);

  const isTeacher = user?.role === 'teacher' || (!isAdmin && !!currentTeacher);
  const [filterMyAssignedOnly, setFilterMyAssignedOnly] = useState(false);

  // Allowed subjects & classes for teacher
  const allowedSubjects = useMemo(() => {
    if (isAdmin || !currentTeacher) return subjects;
    return subjects.filter((s) => s.teacher_id === currentTeacher.id);
  }, [subjects, isAdmin, currentTeacher]);

  const availableClasses = useMemo(() => {
    if (isAdmin || !currentTeacher) return classes;
    const teacherClassIds = new Set(allowedSubjects.map((s) => s.class_id));
    return classes.filter((c) => teacherClassIds.has(c.id));
  }, [classes, isAdmin, currentTeacher, allowedSubjects]);

  // Exam Marks Entry Modal State
  const [selectedScheduleForMarks, setSelectedScheduleForMarks] = useState<ExamSubjectRecord | null>(null);
  const [marksClassStudents, setMarksClassStudents] = useState<StudentRecord[]>([]);
  const [marksState, setMarksState] = useState<
    Record<
      string,
      {
        marks: string;
        remarks: string;
      }
    >
  >({});
  const [gradingScales, setGradingScales] = useState<GradeConfig[]>([]);

  const loadData = () => {
    const loadedExams = dataService.getExams();
    setExams(loadedExams);
    const loadedYears = dataService.getAcademicYears();
    setAcademicYears(loadedYears);
    const loadedClasses = dataService.getClasses();
    setClasses(loadedClasses);
    setSections(dataService.getSections());
    setSubjects(dataService.getSubjects());
    const loadedTeachers = dataService.getTeachers();
    setTeachers(loadedTeachers);
    setGradingScales(dataService.getGradingScales());

    if (loadedExams.length > 0 && !selectedExam) {
      setSelectedExam(loadedExams[0]);
    }

    if (selectedExam) {
      setSchedules(dataService.getExamSchedules(selectedExam.id));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Update schedules whenever selected exam changes
  useEffect(() => {
    if (selectedExam) {
      setSchedules(dataService.getExamSchedules(selectedExam.id));
    }
  }, [selectedExam]);

  // Form filtered subjects for schedule
  const formSubjects = useMemo(() => {
    if (!scheduleFormData.class_id) return allowedSubjects;
    return allowedSubjects.filter((s) => s.class_id === scheduleFormData.class_id);
  }, [allowedSubjects, scheduleFormData.class_id]);

  useEffect(() => {
    if (formSubjects.length > 0 && !formSubjects.some((s) => s.id === scheduleFormData.subject_id)) {
      setScheduleFormData((prev) => ({ ...prev, subject_id: formSubjects[0].id }));
    }
  }, [formSubjects, scheduleFormData.subject_id]);

  // Filtered schedules for view
  const filteredSchedules = useMemo(() => {
    if (!isTeacher || !filterMyAssignedOnly || !currentTeacher) return schedules;
    return schedules.filter(
      (item) => item.subject?.teacher_id === currentTeacher.id || item.invigilator_id === currentTeacher.id
    );
  }, [schedules, isTeacher, filterMyAssignedOnly, currentTeacher]);

  const handleOpenMarksModal = (item: ExamSubjectRecord) => {
    if (isTeacher && currentTeacher) {
      const canEnter = dataService.canTeacherEnterMarks(currentTeacher.id, item.class_id, item.subject_id);
      if (!canEnter) {
        toast.error('You are only authorized to enter marks for your assigned subjects.');
        return;
      }
    }

    const students = dataService.getStudents(undefined, item.class_id);
    setMarksClassStudents(students);

    const existingResults = dataService
      .getExamResults(item.exam_id, item.class_id)
      .filter((r) => r.subject_id === item.subject_id);

    const initialMarks: Record<string, { marks: string; remarks: string }> = {};
    students.forEach((std) => {
      const match = existingResults.find((r) => r.student_id === std.id);
      initialMarks[std.id] = {
        marks: match?.marks !== null && match?.marks !== undefined ? String(match.marks) : '',
        remarks: match?.remarks || '',
      };
    });

    setMarksState(initialMarks);
    setSelectedScheduleForMarks(item);
  };

  const calculateGrade = (marksVal: number, maxMarks: number): string => {
    if (maxMarks <= 0) return '—';
    const pct = Math.round((marksVal / maxMarks) * 100);
    const matched = gradingScales.find((g) => pct >= g.min_percentage && pct <= g.max_percentage);
    if (matched) return matched.name;
    if (pct >= 90) return 'A+';
    if (pct >= 80) return 'A';
    if (pct >= 70) return 'B';
    if (pct >= 60) return 'C';
    if (pct >= 40) return 'D';
    return 'F';
  };

  const handleSaveExamMarks = async () => {
    try {
    if (!selectedExam || !selectedScheduleForMarks) return;

    if (isTeacher && currentTeacher) {
      const canEnter = dataService.canTeacherEnterMarks(
        currentTeacher.id,
        selectedScheduleForMarks.class_id,
        selectedScheduleForMarks.subject_id
      );
      if (!canEnter) {
        toast.error('Unauthorized: you cannot enter marks for unassigned subjects.');
        return;
      }
    }

    const max = selectedScheduleForMarks.max_marks || 100;
    const entries: {
      student_id: string;
      subject_id: string;
      marks: number | null;
      grade: string | null;
      remarks?: string;
    }[] = [];

    for (const std of marksClassStudents) {
      const entry = marksState[std.id];
      if (!entry || entry.marks.trim() === '') {
        entries.push({
          student_id: std.id,
          subject_id: selectedScheduleForMarks.subject_id,
          marks: null,
          grade: null,
          remarks: entry?.remarks || undefined,
        });
      } else {
        const num = Number(entry.marks);
        if (isNaN(num) || num < 0 || num > max) {
          toast.error(`Invalid marks for ${std.full_name}: Must be between 0 and ${max}.`);
          return;
        }
        entries.push({
          student_id: std.id,
          subject_id: selectedScheduleForMarks.subject_id,
          marks: num,
          grade: calculateGrade(num, max),
          remarks: entry.remarks.trim() || undefined,
        });
      }
    }

    try {
      await dataService.saveExamMarks(selectedExam.id, entries);
      toast.success(`Exam marks saved for ${selectedScheduleForMarks.subject?.name || 'subject'}!`);
      setSelectedScheduleForMarks(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save marks.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Save / Update Exam
  const handleSaveExam = async () => {
    try {
    if (!examFormData.name.trim()) return;

    if (editingExamId) {
      await dataService.updateExam(editingExamId, {
        name: examFormData.name,
        exam_type: examFormData.exam_type,
        academic_year_id: examFormData.academic_year_id || academicYears[0]?.id || '',
        description: examFormData.description,
        start_date: examFormData.start_date,
        end_date: examFormData.end_date,
        status: examFormData.status,
      });
    } else {
      const created = await dataService.createExam({
        name: examFormData.name,
        exam_type: examFormData.exam_type,
        academic_year_id: examFormData.academic_year_id || academicYears[0]?.id || '',
        description: examFormData.description,
        start_date: examFormData.start_date,
        end_date: examFormData.end_date,
        status: examFormData.status,
      });
      setSelectedExam(created);
    }

    setIsExamModalOpen(false);
    setEditingExamId(null);
    loadData();

    } catch (error) { reportSchoolError(error); }
  };

  const handleEditExam = (exam: ExamRecord) => {
    setEditingExamId(exam.id);
    setExamFormData({
      name: exam.name,
      exam_type: exam.exam_type || 'Mid-Term',
      academic_year_id: exam.academic_year_id,
      description: exam.description || '',
      start_date: exam.start_date || new Date().toISOString().slice(0, 10),
      end_date: exam.end_date || new Date().toISOString().slice(0, 10),
      status: exam.status,
    });
    setIsExamModalOpen(true);
  };

  const handleDeleteExam = (id: string) => {
    setExamToDelete(id);
  };

  // Quick status toggle
  const handleAdvanceStatus = async (exam: ExamRecord) => {
    try {
    const cycle: Record<ExamRecord['status'], ExamRecord['status']> = {
      draft: 'scheduled',
      scheduled: 'in_progress',
      in_progress: 'completed',
      completed: 'published',
      published: 'scheduled',
    };
    const nextStatus = cycle[exam.status];
    await dataService.updateExam(exam.id, { status: nextStatus });
    loadData();

    } catch (error) { reportSchoolError(error); }
  };

  // Save / Update Subject Schedule
  const handleSaveSchedule = async () => {
    try {
    if (!selectedExam || !scheduleFormData.subject_id || !scheduleFormData.class_id) return;

    if (editingScheduleId) {
      await dataService.updateExamSchedule(editingScheduleId, {
        subject_id: scheduleFormData.subject_id,
        class_id: scheduleFormData.class_id,
        section_id: scheduleFormData.section_id || null,
        date: scheduleFormData.date,
        start_time: scheduleFormData.start_time,
        end_time: scheduleFormData.end_time,
        max_marks: Number(scheduleFormData.max_marks),
        passing_marks: Number(scheduleFormData.passing_marks),
        room: scheduleFormData.room,
        invigilator_id: scheduleFormData.invigilator_id || null,
      });
    } else {
      await dataService.createExamSchedule({
        exam_id: selectedExam.id,
        subject_id: scheduleFormData.subject_id,
        class_id: scheduleFormData.class_id,
        section_id: scheduleFormData.section_id || null,
        date: scheduleFormData.date,
        start_time: scheduleFormData.start_time,
        end_time: scheduleFormData.end_time,
        max_marks: Number(scheduleFormData.max_marks),
        passing_marks: Number(scheduleFormData.passing_marks),
        room: scheduleFormData.room,
        invigilator_id: scheduleFormData.invigilator_id || null,
      });
    }

    setIsScheduleModalOpen(false);
    setEditingScheduleId(null);
    setSchedules(dataService.getExamSchedules(selectedExam.id));

    } catch (error) { reportSchoolError(error); }
  };

  const handleEditSchedule = (es: ExamSubjectRecord) => {
    setEditingScheduleId(es.id);
    setScheduleFormData({
      subject_id: es.subject_id,
      class_id: es.class_id,
      section_id: es.section_id || '',
      date: es.date || new Date().toISOString().slice(0, 10),
      start_time: es.start_time || '09:00',
      end_time: es.end_time || '12:00',
      max_marks: es.max_marks,
      passing_marks: es.passing_marks || Math.round(es.max_marks * 0.35),
      room: es.room || 'Room 301',
      invigilator_id: es.invigilator_id || '',
    });
    setIsScheduleModalOpen(true);
  };

  const handleDeleteSchedule = (id: string) => {
    setScheduleToDelete(id);
  };

  // Summary counts
  const stats = useMemo(() => {
    const total = exams.length;
    const scheduled = exams.filter((e) => e.status === 'scheduled').length;
    const inProgress = exams.filter((e) => e.status === 'in_progress').length;
    const published = exams.filter((e) => e.status === 'published').length;
    return { total, scheduled, inProgress, published };
  }, [exams]);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Formal Examinations"
        description="Term examinations, annual assessments, timetable date-sheets, halls and invigilator rosters"
        action={
          <Button
            onClick={() => {
              setEditingExamId(null);
              setExamFormData({
                name: '',
                exam_type: 'Mid-Term',
                academic_year_id: academicYears[0]?.id || '',
                description: '',
                start_date: new Date().toISOString().slice(0, 10),
                end_date: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
                status: 'scheduled',
              });
              setIsExamModalOpen(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            Create Exam
          </Button>
        }
      />

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Exams" value={stats.total} description="Academic cycles" icon={ClipboardList} />
        <StatCard title="Scheduled" value={stats.scheduled} description="Upcoming date-sheets" icon={CalendarRange} />
        <StatCard title="In Progress" value={stats.inProgress} description="Currently active" icon={Clock} />
        <StatCard title="Published" value={stats.published} description="Results released" icon={CheckCircle2} />
      </div>

      {/* Main Layout: Exams List & Schedule Manager */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Exams List (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-foreground">Examination Sessions</h2>
            <span className="text-xs text-muted-foreground">{exams.length} total</span>
          </div>

          <div className="space-y-3">
            {exams.map((exam) => {
              const isSelected = selectedExam?.id === exam.id;
              const statusCfg = STATUS_VARIANTS[exam.status] || STATUS_VARIANTS.scheduled;
              const examSchedules = dataService.getExamSchedules(exam.id);

              return (
                <div
                  key={exam.id}
                  onClick={() => setSelectedExam(exam)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-primary/5 border-primary shadow-sm ring-1 ring-primary/30'
                      : 'bg-card hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-foreground text-sm">{exam.name}</h3>
                        {exam.exam_type && (
                          <Badge variant="outline" className="text-[10px]">
                            {exam.exam_type}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        {exam.description || 'Formal assessment session'}
                      </p>
                    </div>

                    <Badge variant={statusCfg.variant} className="capitalize text-[10px]">
                      {statusCfg.label}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-3 border-t text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>
                        {exam.start_date ? new Date(exam.start_date).toLocaleDateString() : '—'} –{' '}
                        {exam.end_date ? new Date(exam.end_date).toLocaleDateString() : '—'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <span className="font-semibold text-foreground">{examSchedules.length}</span>
                      <span>Subjects</span>
                      <ChevronRight className={`h-4 w-4 ml-1 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-between mt-3 pt-2 border-t text-xs">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAdvanceStatus(exam);
                      }}
                      className="text-primary hover:underline font-medium text-[11px] flex items-center gap-1"
                    >
                      <Sparkles className="h-3 w-3" />
                      Status: {statusCfg.label} → Next
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditExam(exam);
                        }}
                        className="p-1 hover:text-foreground text-muted-foreground"
                        title="Edit exam"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteExam(exam.id);
                        }}
                        className="p-1 hover:text-rose-600 text-muted-foreground"
                        title="Delete exam"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Subject Schedule Manager for Selected Exam (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {selectedExam ? (
            <Card>
              <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-lg">{selectedExam.name}</CardTitle>
                    <Badge variant={STATUS_VARIANTS[selectedExam.status].variant} className="capitalize text-xs">
                      {selectedExam.status}
                    </Badge>
                    {isTeacher && (
                      <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-300 text-[10px]">
                        Assigned Subjects Scoped
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="text-xs mt-1">
                    Subject Date-Sheet & Invigilation Roster ({schedules.length} total papers)
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                  {isTeacher && currentTeacher && (
                    <div className="flex items-center gap-1 bg-muted p-1 rounded-md text-xs">
                      <button
                        type="button"
                        onClick={() => setFilterMyAssignedOnly(true)}
                        className={`px-2 py-0.5 rounded font-medium transition-colors ${
                          filterMyAssignedOnly ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        Assigned ({schedules.filter((item) => item.subject?.teacher_id === currentTeacher.id || item.invigilator_id === currentTeacher.id).length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilterMyAssignedOnly(false)}
                        className={`px-2 py-0.5 rounded font-medium transition-colors ${
                          !filterMyAssignedOnly ? 'bg-background shadow-xs text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        All ({schedules.length})
                      </button>
                    </div>
                  )}

                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingScheduleId(null);
                      setScheduleFormData({
                        subject_id: allowedSubjects[0]?.id || subjects[0]?.id || '',
                        class_id: availableClasses[0]?.id || classes[0]?.id || '',
                        section_id: '',
                        date: selectedExam.start_date || new Date().toISOString().slice(0, 10),
                        start_time: '09:00',
                        end_time: '12:00',
                        max_marks: 100,
                        passing_marks: 35,
                        room: 'Hall A (Room 301)',
                        invigilator_id: teachers[0]?.id || '',
                      });
                      setIsScheduleModalOpen(true);
                    }}
                    className="gap-1.5 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Paper
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="p-4 sm:p-6">
                {filteredSchedules.length === 0 ? (
                  <EmptyState
                    icon={ClipboardList}
                    title={filterMyAssignedOnly ? "No assigned papers found" : "No papers scheduled yet"}
                    description={
                      filterMyAssignedOnly
                        ? "You have no scheduled papers assigned to you in this exam session. Switch to 'All' to view other papers."
                        : "Click 'Add Paper' to create date-sheet entries with room numbers and invigilators."
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    {filteredSchedules.map((item) => {
                      const isAssigned =
                        !isTeacher ||
                        (currentTeacher &&
                          dataService.canTeacherEnterMarks(currentTeacher.id, item.class_id, item.subject_id));

                      return (
                        <div
                          key={item.id}
                          className="p-3.5 rounded-lg border bg-card hover:bg-muted/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          {/* Subject & Class */}
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-foreground">
                                {item.subject?.name || 'Subject'}
                              </span>
                              <Badge variant="secondary" className="text-[10px]">
                                {item.class?.name || 'Class'}
                              </Badge>
                              {(item.subject?.subject_type === 'elective' || item.subject?.subject_type === 'optional') && (
                                <Badge variant="outline" className="text-[9px] bg-purple-50 text-purple-700 border-purple-200">
                                  Elective
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                {item.date ? new Date(item.date).toLocaleDateString() : '—'}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" />
                                {item.start_time} – {item.end_time}
                              </span>
                            </div>
                          </div>

                          {/* Room & Invigilator */}
                          <div className="space-y-1 sm:text-right">
                            <div className="flex items-center sm:justify-end gap-1.5 text-muted-foreground">
                              <DoorOpen className="h-3.5 w-3.5" />
                              <span className="font-medium text-foreground">{item.room || 'Room TBA'}</span>
                            </div>
                            <div className="flex items-center sm:justify-end gap-1.5 text-muted-foreground">
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>
                                Invigilator:{' '}
                                <strong className="text-foreground">
                                  {item.invigilator ? `${item.invigilator.first_name} ${item.invigilator.last_name}` : 'TBA'}
                                </strong>
                              </span>
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              Max: {item.max_marks} | Pass: {item.passing_marks || 35}
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1.5 sm:border-l sm:pl-3">
                            <Button
                              variant="outline"
                              size="sm"
                              className={`h-7 px-2.5 text-xs gap-1 font-medium ${
                                isAssigned
                                  ? 'text-primary hover:text-primary hover:bg-primary/10 border-primary/30'
                                  : 'text-muted-foreground opacity-60 cursor-not-allowed'
                              }`}
                              onClick={() => handleOpenMarksModal(item)}
                              title={isAssigned ? 'Enter Examination Marks' : 'Not assigned to enter marks for this subject'}
                              disabled={!isAssigned}
                            >
                              <PenTool className="h-3.5 w-3.5" />
                              <span>Marks</span>
                            </Button>

                            {(isAdmin || (currentTeacher && (item.subject?.teacher_id === currentTeacher.id || item.invigilator_id === currentTeacher.id))) && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                  onClick={() => handleEditSchedule(item)}
                                  title="Edit Paper"
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                </Button>
                                {isAdmin && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                                    onClick={() => handleDeleteSchedule(item.id)}
                                    title="Delete Paper"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title="Select an examination"
              description="Choose an examination from the left panel to manage its subject schedule."
            />
          )}
        </div>
      </div>

      {/* CREATE / EDIT EXAM MODAL */}
      <Dialog open={isExamModalOpen} onOpenChange={setIsExamModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingExamId ? 'Edit Examination' : 'Create Examination'}</DialogTitle>
            <DialogDescription>
              Configure the overall examination term, dates, and publication status
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Exam Name *</label>
              <Input
                placeholder="e.g. Mid-Term Examination 2025"
                value={examFormData.name}
                onChange={(e) => setExamFormData({ ...examFormData, name: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Exam Type</label>
              <select
                value={examFormData.exam_type}
                onChange={(e) => setExamFormData({ ...examFormData, exam_type: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                <option value="Mid-Term">Mid-Term</option>
                <option value="Annual">Annual Exam</option>
                <option value="Pre-Board">Pre-Board</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Unit Exam">Unit Exam</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Academic Year</label>
              <select
                value={examFormData.academic_year_id}
                onChange={(e) => setExamFormData({ ...examFormData, academic_year_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {academicYears.map((ay) => (
                  <option key={ay.id} value={ay.id}>
                    {ay.name} {ay.is_current ? '(Current)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Start Date</label>
              <Input
                type="date"
                value={examFormData.start_date}
                onChange={(e) => setExamFormData({ ...examFormData, start_date: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">End Date</label>
              <Input
                type="date"
                value={examFormData.end_date}
                onChange={(e) => setExamFormData({ ...examFormData, end_date: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Initial Status</label>
              <select
                value={examFormData.status}
                onChange={(e) => setExamFormData({ ...examFormData, status: e.target.value as any })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Description / Notes</label>
              <textarea
                rows={2}
                placeholder="Comprehensive semester assessment across all subjects..."
                value={examFormData.description}
                onChange={(e) => setExamFormData({ ...examFormData, description: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsExamModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveExam}>
              {editingExamId ? 'Update Exam' : 'Save Exam'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CREATE / EDIT SUBJECT SCHEDULE MODAL */}
      <Dialog open={isScheduleModalOpen} onOpenChange={setIsScheduleModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingScheduleId ? 'Edit Subject Paper' : 'Schedule Subject Paper'}
            </DialogTitle>
            <DialogDescription>
              Assign paper date, time window, hall number, and supervising faculty
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Class *</label>
              <select
                value={scheduleFormData.class_id}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, class_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {availableClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Subject *</label>
              <select
                value={scheduleFormData.subject_id}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, subject_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {formSubjects.map((sbj) => (
                  <option key={sbj.id} value={sbj.id}>
                    {sbj.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Paper Date *</label>
              <Input
                type="date"
                value={scheduleFormData.date}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, date: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Room / Hall *</label>
              <Input
                placeholder="e.g. Hall A (Room 301)"
                value={scheduleFormData.room}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, room: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Start Time</label>
              <Input
                type="time"
                value={scheduleFormData.start_time}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, start_time: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">End Time</label>
              <Input
                type="time"
                value={scheduleFormData.end_time}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, end_time: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Max Marks</label>
              <Input
                type="number"
                min="10"
                max="200"
                value={scheduleFormData.max_marks}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, max_marks: Number(e.target.value) })}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">Passing Marks</label>
              <Input
                type="number"
                min="1"
                max={scheduleFormData.max_marks}
                value={scheduleFormData.passing_marks}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, passing_marks: Number(e.target.value) })}
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Invigilator Teacher</label>
              <select
                value={scheduleFormData.invigilator_id}
                onChange={(e) => setScheduleFormData({ ...scheduleFormData, invigilator_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                <option value="">Select Faculty Invigilator...</option>
                {teachers.map((tch) => (
                  <option key={tch.id} value={tch.id}>
                    {tch.first_name} {tch.last_name} ({tch.employee_id}) - {tch.department}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsScheduleModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveSchedule}>
              {editingScheduleId ? 'Update Paper Slot' : 'Add to Schedule'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ENTER MARKS MODAL */}
      <Dialog
        open={!!selectedScheduleForMarks}
        onOpenChange={(open) => !open && setSelectedScheduleForMarks(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <DialogTitle className="flex items-center gap-2 text-base">
                  <PenTool className="h-5 w-5 text-primary" />
                  Enter Examination Marks
                </DialogTitle>
                <DialogDescription className="text-xs mt-1">
                  {selectedExam?.name} • {selectedScheduleForMarks?.subject?.name} • Class {selectedScheduleForMarks?.class?.name} (Max Marks: {selectedScheduleForMarks?.max_marks || 100})
                </DialogDescription>
              </div>
              {isTeacher && (
                <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-300 text-[10px] w-fit">
                  Faculty Scoped
                </Badge>
              )}
            </div>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto py-2">
            {marksClassStudents.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No students found"
                description="No students enrolled in this class."
              />
            ) : (
              <div className="border rounded-lg overflow-x-auto">
                <table className="w-full text-xs min-w-[650px]">
                  <thead className="bg-muted text-muted-foreground font-semibold">
                    <tr>
                      <th className="px-3 py-2.5 text-left w-16">Roll</th>
                      <th className="px-3 py-2.5 text-left">Student Name</th>
                      <th className="px-3 py-2.5 text-center w-32">
                        Marks (Max {selectedScheduleForMarks?.max_marks || 100})
                      </th>
                      <th className="px-3 py-2.5 text-center w-20">Grade</th>
                      <th className="px-3 py-2.5 text-left">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {marksClassStudents.map((std) => {
                      const entry = marksState[std.id] || { marks: '', remarks: '' };
                      const numVal = entry.marks.trim() !== '' ? Number(entry.marks) : null;
                      const max = selectedScheduleForMarks?.max_marks || 100;
                      const isValid = numVal !== null && !isNaN(numVal) && numVal >= 0 && numVal <= max;
                      const grade = isValid ? calculateGrade(numVal, max) : '—';
                      const isPassing = isValid && numVal >= (selectedScheduleForMarks?.passing_marks || 35);

                      return (
                        <tr key={std.id} className="hover:bg-muted/20">
                          <td className="px-3 py-2 font-mono text-muted-foreground">
                            {std.roll_number || '—'}
                          </td>
                          <td className="px-3 py-2 font-medium text-foreground">
                            {std.full_name}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <Input
                              type="number"
                              min="0"
                              max={max}
                              placeholder="0"
                              value={entry.marks}
                              onChange={(e) =>
                                setMarksState((prev) => ({
                                  ...prev,
                                  [std.id]: {
                                    ...prev[std.id],
                                    marks: e.target.value,
                                    remarks: prev[std.id]?.remarks || '',
                                  },
                                }))
                              }
                              className={`h-8 w-24 text-center font-semibold text-xs mx-auto ${
                                entry.marks.trim() !== '' && (!isValid || !isPassing)
                                  ? 'border-rose-400 text-rose-600'
                                  : ''
                              }`}
                            />
                          </td>
                          <td className="px-3 py-2 text-center">
                            {isValid ? (
                              <Badge
                                variant={isPassing ? 'default' : 'destructive'}
                                className="text-[10px]"
                              >
                                {grade}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <Input
                              placeholder="Optional remark..."
                              value={entry.remarks}
                              onChange={(e) =>
                                setMarksState((prev) => ({
                                  ...prev,
                                  [std.id]: {
                                    ...prev[std.id],
                                    marks: prev[std.id]?.marks || '',
                                    remarks: e.target.value,
                                  },
                                }))
                              }
                              className="h-8 text-xs"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0 mt-3 pt-3 border-t">
            <Button
              variant="outline"
              onClick={() => setSelectedScheduleForMarks(null)}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveExamMarks} className="gap-2">
              <Save className="h-4 w-4" />
              Save Examination Marks
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Exam Deletion */}
      <ConfirmDialog
        open={!!examToDelete}
        onOpenChange={(open) => !open && setExamToDelete(null)}
        title="Delete Examination"
        description="Are you sure you want to delete this examination? All schedules and recorded marks for this exam will also be removed."
        confirmLabel="Delete Examination"
        variant="destructive"
        onConfirm={async () => {
    try {
          if (examToDelete) {
            await dataService.deleteExam(examToDelete);
            loadData();
            setExamToDelete(null);
          }

    } catch (error) { reportSchoolError(error); }
  }}
      />

      {/* Confirm Subject Slot Deletion */}
      <ConfirmDialog
        open={!!scheduleToDelete}
        onOpenChange={(open) => !open && setScheduleToDelete(null)}
        title="Remove Exam Slot"
        description="Are you sure you want to remove this paper slot from the exam schedule?"
        confirmLabel="Remove Slot"
        variant="destructive"
        onConfirm={async () => {
    try {
          if (scheduleToDelete) {
            await dataService.deleteExamSchedule(scheduleToDelete);
            if (selectedExam) {
              setSchedules(dataService.getExamSchedules(selectedExam.id));
            }
            setScheduleToDelete(null);
          }

    } catch (error) { reportSchoolError(error); }
  }}
      />
    </div>
  );
}
