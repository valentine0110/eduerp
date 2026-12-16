import React, { useState, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import type { StudentRecord, ClassRecord, StudentAcademicSummary, ExamRecord, ExamResultRecord } from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Download,
  GraduationCap,
  Printer,
  Search,
  Sparkles,
  User,
  ArrowRight,
  School,
  ClipboardList,
} from 'lucide-react';

export default function ReportCardPage() {
  const { user } = useAuth();
  const classes = useMemo(() => dataService.getClasses(), []);
  const allStudents = useMemo(() => dataService.getStudents(), []);
  const exams = useMemo(() => dataService.getExams(), []);
  const settings = useMemo(() => dataService.getSettings(), []);
  const activeAcademicYear = useMemo(
    () => dataService.getAcademicYears().find((year) => year.is_current),
    []
  );

  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeStudentId, setActiveStudentId] = useState<string>(allStudents[0]?.id || '');

  const filteredStudents = useMemo(() => {
    return allStudents.filter((s) => {
      if (selectedClassId && s.current_enrollment?.class_id !== selectedClassId) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const nameMatch = s.full_name?.toLowerCase().includes(q);
        const rollMatch = s.roll_number?.toLowerCase().includes(q);
        const admMatch = s.admission_number?.toLowerCase().includes(q);
        return nameMatch || rollMatch || admMatch;
      }
      return true;
    });
  }, [allStudents, selectedClassId, searchQuery]);

  const currentStudent = useMemo(() => {
    if (!activeStudentId && filteredStudents.length > 0) return filteredStudents[0];
    return allStudents.find((s) => s.id === activeStudentId) || filteredStudents[0] || allStudents[0];
  }, [activeStudentId, filteredStudents, allStudents]);

  const academicSummary: StudentAcademicSummary | null = useMemo(() => {
    if (!currentStudent) return null;
    try {
      return dataService.getStudentAcademicSummary(currentStudent.id);
    } catch {
      return null;
    }
  }, [currentStudent]);

  const studentExamResults = useMemo(() => {
    if (!currentStudent) return [];
    const results = dataService.getExamResults();
    return Array.isArray(results) ? results.filter((er) => er.student_id === currentStudent.id) : [];
  }, [currentStudent]);

  const classNotes = useMemo(() => {
    if (!currentStudent?.current_enrollment?.class_id) return [];
    return dataService.getClassSubjectNotes(currentStudent.current_enrollment.class_id);
  }, [currentStudent]);

  const handlePrint = () => {
    window.print();
  };

  const schoolName = settings.name || 'School ERP';
  const recordReference = currentStudent
    ? `RPT-${activeAcademicYear?.name.replace(/[^0-9]/g, '') || 'CURRENT'}-${currentStudent.admission_number}`
    : 'RPT-PENDING';

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Academic Records & Report Cards"
        description="Review a student record and prepare a structured multi-term report-card preview. Institutional release and verification require the server-backed workflow."
        className="no-print"
      />

      {/* Top Selector Bar */}
      <Card className="no-print shadow-xs">
        <CardContent className="p-4 flex flex-col xl:flex-row items-center gap-4 justify-between">
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full xl:w-auto">
            <div className="w-full sm:w-48">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Filter by Class
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-full sm:w-64">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Search Student
              </label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Name or roll number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 text-xs h-9"
                />
              </div>
            </div>
          </div>

          <div className="w-full xl:w-auto flex items-center gap-2">
            <div className="flex-1 xl:w-64">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Select Student ({filteredStudents.length})
              </label>
              <select
                value={currentStudent?.id || ''}
                onChange={(e) => setActiveStudentId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring font-semibold"
              >
                {filteredStudents.length === 0 ? (
                  <option value="">No students in class</option>
                ) : (
                  filteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} (Roll: {s.roll_number || s.admission_number})
                    </option>
                  ))
                )}
              </select>
            </div>

            <Button
              variant="default"
              size="sm"
              onClick={handlePrint}
              className="gap-1.5 mt-5 h-9 shrink-0 font-semibold"
              disabled={!currentStudent}
            >
              <Printer className="h-4 w-4" />
              <span>Print Report Card</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Local report-card preview; issuing requires a secured server workflow. */}
      {academicSummary && currentStudent ? (
        <div id="report-card-print" className="report-card-document bg-card border border-border/80 rounded-2xl shadow-lg p-6 sm:p-10 max-w-5xl mx-auto space-y-7 print:shadow-none print:border-none print:p-0 print:bg-white">
          <div className="report-card-keep-together rounded-xl bg-primary/10 border border-primary/20 px-3 py-2 flex items-center justify-between text-[10px] uppercase tracking-[0.14em] font-bold text-primary print:bg-white print:border-slate-300">
            <span>Student academic record preview</span>
            <span className="hidden sm:block text-muted-foreground">Reference: {recordReference}</span>
          </div>

          {/* School Header */}
          <div className="report-card-keep-together border-b border-border/80 pb-6 flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
            <div className="flex items-center gap-4">
              {settings.logo_url ? (
                <img src={settings.logo_url} alt={`${schoolName} crest`} className="h-16 w-16 rounded-2xl object-contain border border-border/80 bg-card p-1 shadow-md" />
              ) : (
                <div className="h-16 w-16 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shadow-md">
                  <School className="h-8 w-8" />
                </div>
              )}
              <div>
                <h1 className="text-2xl font-black tracking-tight text-foreground">
                  {schoolName}
                </h1>
                <p className="text-xs text-muted-foreground font-medium mt-0.5">
                  {settings.affiliation_number ? `Affiliation: ${settings.affiliation_number}` : 'Institutional academic records'} &bull; Academic session {activeAcademicYear?.name || 'Current'}
                </p>
                <p className="text-[11px] text-muted-foreground font-semibold uppercase tracking-wider mt-1">
                  Consolidated student report card
                </p>
              </div>
            </div>

            <div className="text-right hidden sm:block">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold text-xs border border-emerald-500/25">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Preview only</span>
              </div>
              <p className="text-[10px] text-muted-foreground mt-1 leading-relaxed">
                Issued: {new Date().toLocaleDateString()}<br />
                Ref: {recordReference}
              </p>
            </div>
          </div>

          {/* Student Biodata Dossier */}
          <div className="report-card-keep-together grid grid-cols-1 sm:grid-cols-4 gap-4 bg-muted/40 p-5 rounded-xl border border-border/80 print:bg-white print:border-slate-300">
            <div className="sm:col-span-2 flex items-center gap-4">
              <div className="h-14 w-14 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xl border">
                {academicSummary.student.first_name[0]}
                {academicSummary.student.last_name[0]}
              </div>
              <div className="space-y-0.5">
                <h2 className="font-extrabold text-lg text-foreground">
                  {academicSummary.student.full_name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Admission No: <strong className="text-foreground">{academicSummary.student.admission_number}</strong> &bull; Roll No: <strong className="text-foreground">{academicSummary.roll_number}</strong>
                </p>
                <p className="text-xs text-muted-foreground">
                  Class: <strong className="text-foreground">{academicSummary.class_name} &bull; Section {academicSummary.section_name}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-center border-t sm:border-t-0 sm:border-l sm:pl-4 pt-3 sm:pt-0">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Overall Aggregate
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-black text-primary">
                  {academicSummary.overall_percentage}%
                </span>
                <Badge className="font-bold text-xs bg-primary text-primary-foreground">
                  {academicSummary.overall_grade}
                </Badge>
              </div>
            </div>

            <div className="flex flex-col justify-center border-t sm:border-t-0 sm:border-l sm:pl-4 pt-3 sm:pt-0">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Attendance Record
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-emerald-600">
                  {academicSummary.attendance_percentage}%
                </span>
                <span className="text-xs text-muted-foreground">
                  ({academicSummary.attendance_present_days}/{academicSummary.attendance_total_days} days)
                </span>
              </div>
            </div>
          </div>

          <div className="report-card-keep-together grid grid-cols-2 sm:grid-cols-4 overflow-hidden rounded-xl border border-border/80 divide-x divide-border/70 bg-card print:border-slate-300">
            <div className="p-3">
              <p className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground">Record status</p>
              <p className="text-xs font-bold text-amber-600 dark:text-amber-400 mt-1">Awaiting institutional release</p>
            </div>
            <div className="p-3">
              <p className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground">Terms recorded</p>
              <p className="text-xs font-bold text-foreground mt-1">{exams.length} assessments</p>
            </div>
            <div className="p-3">
              <p className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground">Subjects registered</p>
              <p className="text-xs font-bold text-foreground mt-1">{academicSummary.core_subjects.length + academicSummary.elective_subjects.length} subjects</p>
            </div>
            <div className="p-3">
              <p className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground">Attendance standing</p>
              <p className="text-xs font-bold text-foreground mt-1">{academicSummary.attendance_percentage >= 75 ? 'Compliant' : 'Review required'}</p>
            </div>
          </div>

          {/* Enrolled Electives Banner */}
          {academicSummary.elective_subjects.length > 0 && (
            <div className="report-card-keep-together flex items-center gap-2 px-4 py-2.5 bg-blue-50/70 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-900 text-xs">
              <Sparkles className="h-4 w-4 text-blue-600 shrink-0" />
              <span>
                <strong className="text-blue-900 dark:text-blue-300">Enrolled Electives:</strong>{' '}
                {academicSummary.elective_subjects.map((es) => es.name).join(', ')}
              </span>
            </div>
          )}

          {/* DEDICATED TABLE FOR EACH EXAM */}
          <div className="report-card-exam-ledger space-y-8">
            <div className="report-card-ledger-heading flex items-center gap-2 border-b pb-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              <h3 className="text-base font-extrabold text-foreground uppercase tracking-wider">
                Dedicated Examination Performance Records
              </h3>
            </div>

            {exams.map((exam) => {
              const resultsForThisExam = studentExamResults.filter((er) => er.exam_id === exam.id);
              const classSubjects = dataService.getSubjects(currentStudent.current_enrollment?.class_id || '');
              const electiveSubjects = academicSummary.elective_subjects;
              const assignedSubjects = [...classSubjects.filter((s) => s.subject_type === 'core'), ...electiveSubjects];

              let examTotalObtained = 0;
              let examTotalMax = 0;

              return (
                <div key={exam.id} className="report-card-exam space-y-3 bg-muted/20 p-5 rounded-2xl border shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge className="bg-primary text-primary-foreground font-bold text-xs uppercase">
                          {exam.exam_type || 'Examination'}
                        </Badge>
                        <h4 className="font-extrabold text-base text-foreground">
                          {exam.name}
                        </h4>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {exam.description || 'Official academic term assessment'} &bull; Scheduled: {exam.start_date || 'N/A'} to {exam.end_date || 'N/A'}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs font-semibold">
                      Subject-wise mark scale
                    </Badge>
                  </div>

                  <div className="border rounded-xl overflow-x-auto bg-card shadow-xs">
                    <table className="w-full min-w-[620px] text-xs text-left">
                      <thead className="bg-muted text-muted-foreground font-bold border-b text-[11px] uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-4">Subject Name</th>
                          <th className="py-2.5 px-3">Type</th>
                          <th className="py-2.5 px-3 text-right">Score</th>
                          <th className="py-2.5 px-3 text-center">Grade</th>
                          <th className="py-2.5 px-4">Teacher Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {assignedSubjects.map((sub) => {
                          const res = resultsForThisExam.find((r) => r.subject_id === sub.id);
                          const marks = res?.marks ?? null;
                          const maxMarks = sub.max_marks || 100;
                          if (marks !== null && marks !== undefined) {
                            examTotalObtained += marks;
                            examTotalMax += maxMarks;
                          }

                          let grade = res?.grade || '—';
                          if (marks !== null && marks !== undefined && !res?.grade) {
                            const pct = Math.round((marks / maxMarks) * 100);
                            if (pct >= 90) grade = 'A+';
                            else if (pct >= 80) grade = 'A';
                            else if (pct >= 70) grade = 'B';
                            else if (pct >= 60) grade = 'C';
                            else if (pct >= 40) grade = 'D';
                            else grade = 'F';
                          }

                          return (
                            <tr key={sub.id} className="hover:bg-muted/30">
                              <td className="py-2.5 px-4 font-bold text-foreground">
                                {sub.name}
                                {sub.code && (
                                  <span className="block text-[10px] text-muted-foreground font-normal">
                                    {sub.code}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3">
                                <Badge
                                  variant="secondary"
                                  className={
                                    sub.subject_type === 'elective'
                                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200 text-[10px]'
                                      : 'text-[10px]'
                                  }
                                >
                                  {sub.subject_type === 'elective' ? 'Elective' : 'Core'}
                                </Badge>
                              </td>
                              <td className="py-2.5 px-3 text-right font-extrabold text-foreground text-sm">
                                {marks !== null && marks !== undefined ? `${marks}/${maxMarks}` : '—'}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                {marks !== null && marks !== undefined ? (
                                  <span className="inline-block px-2 py-0.5 rounded font-bold text-xs bg-primary/10 text-primary">
                                    {grade}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-muted-foreground italic text-[11px]">
                                {res?.remarks || (marks === null ? 'Assessment pending' : 'Recorded')}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-muted/60 font-bold border-t">
                        {examTotalMax > 0 ? (
                          <tr>
                            <td colSpan={2} className="py-2.5 px-4 text-foreground uppercase tracking-wider text-xs">
                              Exam Total ({exam.name})
                            </td>
                            <td className="py-2.5 px-3 text-right text-primary text-sm font-extrabold">
                              {examTotalObtained}/{examTotalMax}
                            </td>
                            <td colSpan={2} className="py-2.5 px-4 text-right text-xs text-muted-foreground font-medium">
                              Percentage:{' '}
                              <strong className="text-foreground">
                                {Math.round((examTotalObtained / examTotalMax) * 100 * 10) / 10}%
                              </strong>
                            </td>
                          </tr>
                        ) : (
                          <tr>
                            <td colSpan={5} className="py-3 px-4 text-center text-xs font-medium text-muted-foreground">
                              Results have not been recorded for this assessment.
                            </td>
                          </tr>
                        )}
                      </tfoot>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Teacher Remarks & Notes */}
          {classNotes.length > 0 && (
            <div className="report-card-faculty-notes space-y-3 pt-2 border-t">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Award className="h-4 w-4 text-primary" />
                Faculty Remarks &amp; Subject Observations
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {classNotes.slice(0, 4).map((note) => (
                  <div key={note.id} className="p-3 bg-muted/40 rounded-xl border text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-foreground">{note.title}</span>
                      <span className="text-[10px] text-muted-foreground">{note.teacher_name}</span>
                    </div>
                    <p className="text-muted-foreground text-[11px] line-clamp-2">{note.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Signatures & Verification */}
          <div className="report-card-signatures grid grid-cols-3 gap-6 pt-12 border-t text-center text-xs">
            <div className="space-y-2">
              <div className="border-b border-foreground/30 pb-2 font-mono text-muted-foreground text-[11px]">
                Class Teacher Signature
              </div>
              <p className="font-semibold text-foreground">Class Teacher</p>
            </div>
            <div className="space-y-2">
              <div className="border-b border-foreground/30 pb-2 font-mono text-muted-foreground text-[11px]">
                Parent / Guardian Signature
              </div>
              <p className="font-semibold text-foreground">Parent / Guardian acknowledgement</p>
            </div>
            <div className="space-y-2">
              <div className="border-b border-foreground/30 pb-2 font-mono text-muted-foreground text-[11px]">
                Principal Seal &amp; Signature
              </div>
              <p className="font-semibold text-primary">Principal, {schoolName}</p>
            </div>
          </div>
        </div>
      ) : (
        <Card className="p-12 text-center text-muted-foreground">
          Select a valid class and student to generate their dedicated report card.
        </Card>
      )}
    </div>
  );
}
