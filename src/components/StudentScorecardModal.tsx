import React, { useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { schoolService as dataService } from '@/services/dataService';
import {
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Printer,
  Sparkles,
  ClipboardList,
  ShieldCheck,
  School,
  Star,
  BarChart3,
  FileCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface StudentScorecardModalProps {
  studentId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const StudentScorecardModal: React.FC<StudentScorecardModalProps> = ({
  studentId,
  open,
  onOpenChange,
}) => {
  const summary = useMemo(() => {
    if (!studentId) return null;
    try {
      return dataService.getStudentAcademicSummary(studentId);
    } catch {
      return null;
    }
  }, [studentId]);

  const exams = useMemo(() => dataService.getExams(), []);
  const settings = useMemo(() => dataService.getSettings(), []);
  const activeAcademicYear = useMemo(
    () => dataService.getAcademicYears().find((year) => year.is_current),
    []
  );

  const studentExamResults = useMemo(() => {
    if (!studentId) return [];
    const results = dataService.getExamResults();
    return Array.isArray(results) ? results.filter((er) => er.student_id === studentId) : [];
  }, [studentId]);

  if (!summary) return null;

  const assignedSubjects = [...summary.core_subjects, ...summary.elective_subjects];
  const recordReference = `AR-${activeAcademicYear?.name.replace(/[^0-9]/g, '') || 'CURRENT'}-${summary.student.admission_number}`;
  const resultStatus = summary.overall_percentage >= 35 ? 'Academic standing: satisfactory' : 'Academic support recommended';

  const handlePrint = () => {
    window.print();
  };

  const getGradeBadge = (grade: string) => {
    switch (grade) {
      case 'A+':
        return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-black shadow-xs shadow-emerald-500/10';
      case 'A':
        return 'border-teal-500/30 bg-teal-500/15 text-teal-600 dark:text-teal-400 font-bold';
      case 'B+':
      case 'B':
        return 'border-blue-500/30 bg-blue-500/15 text-blue-600 dark:text-blue-400 font-bold';
      case 'C':
        return 'border-amber-500/30 bg-amber-500/15 text-amber-600 dark:text-amber-400 font-bold';
      case 'D':
        return 'border-orange-500/30 bg-orange-500/15 text-orange-600 dark:text-orange-400 font-bold';
      default:
        return 'border-rose-500/30 bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold';
    }
  };

  const isHonors = summary.overall_percentage >= 85;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-0.75rem)] max-w-[96vw] sm:max-w-3xl lg:max-w-5xl max-h-[calc(100dvh-0.75rem)] sm:max-h-[92vh] overflow-y-auto overflow-x-hidden print:max-w-none print:m-0 print:p-0 print:border-none p-3 sm:p-6 md:p-8 rounded-2xl sm:rounded-3xl border border-border/80 bg-card/95 backdrop-blur-2xl shadow-2xl">
        {/* Formal academic-record header */}
        <div className="rounded-xl sm:rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/15 via-primary/5 to-transparent px-2.5 sm:px-3 py-2 text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.11em] sm:tracking-[0.14em] text-primary flex items-center justify-between gap-2 print:bg-white print:border-slate-300">
          <span className="flex min-w-0 items-center gap-1.5 truncate"><FileCheck className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">Academic record statement</span></span>
          <span className="hidden sm:inline shrink-0 text-muted-foreground">Reference: {recordReference}</span>
        </div>

        <DialogHeader className="border-b border-border/70 pb-3 sm:pb-5 pt-2.5 sm:pt-3">
          <div className="flex items-start sm:items-center justify-between gap-2.5 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
              <div className="relative flex h-10 w-10 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br from-primary via-indigo-600 to-indigo-800 text-white shadow-lg shadow-primary/25 ring-2 ring-white/20 print:ring-0">
                <School className="h-5 w-5 sm:h-7 sm:w-7" />
                <div className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                  <CheckCircle2 className="h-3 w-3 stroke-[3]" />
                </div>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <DialogTitle className="text-base sm:text-2xl font-black tracking-tight text-foreground truncate">
                    Student Academic Record
                  </DialogTitle>
                  <span className="hidden min-[460px]:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                    <ShieldCheck className="h-3 w-3" />
                    Record preview
                  </span>
                </div>
                <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5 truncate font-medium">
                  {settings.name || 'School ERP'} &bull; Academic session {activeAcademicYear?.name || 'Current'} &bull; {settings.affiliation_number || 'Institutional record'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 print:hidden shrink-0 self-start sm:self-auto">
              <Button
                variant="default"
                size="sm"
                className="gap-1.5 font-bold text-[11px] sm:text-xs shadow-md shadow-primary/25 h-8 sm:h-9 px-2.5 sm:px-3"
                onClick={handlePrint}
              >
                <Printer className="h-4 w-4" />
                <span className="hidden min-[460px]:inline">Print Record</span>
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Student identity and verified academic metrics */}
        <div className="grid grid-cols-2 md:grid-cols-12 gap-3 sm:gap-4 bg-gradient-to-br from-card via-card/90 to-accent/20 p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border border-border/80 shadow-xs relative overflow-hidden print:bg-white print:border-slate-300">
          {/* Subtle ambient corner light */}
          <div className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-primary/10 blur-2xl" />

          {/* Student Avatar & Basic Identity (col-span-6) */}
          <div className="col-span-2 md:col-span-6 flex items-center gap-3 sm:gap-4 min-w-0">
            <div className="relative shrink-0">
              {summary.student.photo_url ? (
                <img
                  src={summary.student.photo_url}
                  alt={summary.student.full_name}
                  className="h-14 w-14 sm:h-20 sm:w-20 rounded-xl sm:rounded-2xl object-cover border-2 border-primary/40 shadow-md ring-2 ring-background"
                />
              ) : (
                <div className="flex h-14 w-14 sm:h-20 sm:w-20 items-center justify-center rounded-xl sm:rounded-2xl bg-gradient-to-br from-indigo-500/20 via-primary/20 to-purple-500/20 text-primary border border-primary/30 font-black text-xl sm:text-2xl shadow-md ring-2 ring-background">
                  {summary.student.first_name[0]}
                  {summary.student.last_name[0]}
                </div>
              )}
              {isHonors && (
                <div className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-white shadow-md border-2 border-background" title="Academic Honors Scholar">
                  <Star className="h-3.5 w-3.5 fill-white" />
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <h3 className="font-black text-base sm:text-xl text-foreground truncate">
                  {summary.student.full_name}
                </h3>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                <span className="font-semibold text-foreground bg-muted/60 px-2 py-0.5 rounded-md border border-border/60">
                  Roll: {summary.roll_number}
                </span>
                <span className="font-semibold text-foreground bg-muted/60 px-2 py-0.5 rounded-md border border-border/60">
                  Adm: {summary.student.admission_number}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="font-bold text-primary">{summary.class_name}</span>
                <span>&bull;</span>
                <span className="font-medium text-foreground">Section {summary.section_name}</span>
              </div>
            </div>
          </div>

          {/* Academic aggregate (col-span-3) */}
          <div className="col-span-1 md:col-span-3 flex flex-col justify-center border-t md:border-t-0 md:border-l md:border-border/70 md:pl-5 pt-3 md:pt-0">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <BarChart3 className="h-3 w-3 text-amber-500" />
              <span>Academic aggregate</span>
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-primary tabular-nums">
                {summary.overall_percentage}%
              </span>
              <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold border', getGradeBadge(summary.overall_grade))}>
                {summary.overall_grade}
              </span>
            </div>
            {/* Visual mini-gauge */}
            <div className="w-full bg-muted/60 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-indigo-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, summary.overall_percentage)}%` }}
              />
            </div>
          </div>

          {/* Attendance Compliance (col-span-3) */}
          <div className="col-span-1 md:col-span-3 flex flex-col justify-center border-t md:border-t-0 md:border-l md:border-border/70 md:pl-5 pt-3 md:pt-0">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
              <CalendarCheck className="h-3 w-3 text-emerald-500" />
              <span>Attendance Rate</span>
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {summary.attendance_percentage}%
              </span>
              <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                {summary.attendance_percentage >= 75 ? 'Compliant' : 'Warning'}
              </span>
            </div>
            {/* Visual mini-gauge */}
            <div className="w-full bg-muted/60 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all duration-500',
                  summary.attendance_percentage >= 75 ? 'bg-emerald-500' : 'bg-amber-500'
                )}
                style={{ width: `${Math.min(100, summary.attendance_percentage)}%` }}
              />
            </div>
              <span className="text-[10px] text-muted-foreground font-medium mt-1">
                {summary.attendance_present_days} of {summary.attendance_total_days} days present
              </span>
          </div>
        </div>

        {/* Official record metadata */}
        <div className="grid grid-cols-2 sm:grid-cols-4 rounded-xl sm:rounded-2xl border border-border/80 divide-x divide-border/70 overflow-hidden bg-muted/20 print:border-slate-300">
          <div className="p-2.5 sm:p-3 space-y-1 min-w-0">
            <span className="block truncate text-[8px] sm:text-[9px] uppercase tracking-wider font-bold text-muted-foreground">Record status</span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400"><CheckCircle2 className="h-3.5 w-3.5" /> Awaiting institutional release</span>
          </div>
          <div className="p-2.5 sm:p-3 space-y-1 min-w-0">
            <span className="block truncate text-[8px] sm:text-[9px] uppercase tracking-wider font-bold text-muted-foreground">Assessment terms</span>
            <span className="block text-[11px] sm:text-xs leading-tight font-bold text-foreground">{exams.length} on record</span>
          </div>
          <div className="p-2.5 sm:p-3 space-y-1 min-w-0">
            <span className="block truncate text-[8px] sm:text-[9px] uppercase tracking-wider font-bold text-muted-foreground">Registered subjects</span>
            <span className="block text-[11px] sm:text-xs leading-tight font-bold text-foreground">{assignedSubjects.length} subjects</span>
          </div>
          <div className="p-2.5 sm:p-3 space-y-1 min-w-0">
            <span className="block truncate text-[8px] sm:text-[9px] uppercase tracking-wider font-bold text-muted-foreground">Standing</span>
            <span className="block text-[11px] sm:text-xs font-bold text-foreground leading-tight">{resultStatus}</span>
          </div>
        </div>

        {/* Registered subjects */}
        <div className="rounded-xl sm:rounded-2xl border border-primary/20 bg-primary/5 p-3 sm:p-3.5 space-y-2 print:bg-white print:border-slate-300">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary shrink-0" />
              <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                Registered Subjects ({assignedSubjects.length})
              </span>
            </div>
            <span className="hidden sm:inline text-[10px] text-muted-foreground font-medium">
              Curriculum registration
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {summary.core_subjects.map((sub) => (
              <span
                key={sub.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-card border border-border/80 text-xs font-semibold text-foreground shadow-2xs"
              >
                <BookOpen className="h-3 w-3 text-primary" />
                <span>{sub.name}</span>
                <span className="text-[9px] font-bold uppercase text-primary/80 bg-primary/10 px-1 rounded">Core</span>
              </span>
            ))}
            {summary.elective_subjects.map((sub) => (
              <span
                key={sub.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-purple-500/10 border border-purple-500/25 text-xs font-semibold text-purple-700 dark:text-purple-300 shadow-2xs"
              >
                <Sparkles className="h-3 w-3 text-purple-500" />
                <span>{sub.name}</span>
                <span className="text-[9px] font-bold uppercase text-purple-600 bg-purple-500/20 px-1 rounded">Elective</span>
              </span>
            ))}
          </div>
        </div>

        {/* Examination performance ledger */}
        <div className="space-y-6 mt-1">
          <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-2.5">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" />
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
                Examination Performance Ledger
              </h4>
            </div>
            <span className="hidden sm:inline text-[11px] text-muted-foreground">Subject-specific maximum marks</span>
          </div>

          {exams.map((exam) => {
            const resultsForThisExam = studentExamResults.filter((er) => er.exam_id === exam.id);
            let examTotalObtained = 0;
            let examTotalMax = 0;

            return (
              <div key={exam.id} className="space-y-3 bg-card/60 backdrop-blur-xs p-3.5 sm:p-5 rounded-2xl border border-border/70 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border/60 pb-2.5">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Badge className="bg-primary/15 text-primary border-primary/25 font-bold text-[10px] uppercase">
                      {exam.exam_type || 'Term assessment'}
                    </Badge>
                    <span className="font-bold text-sm sm:text-base text-foreground">
                      {exam.name}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground font-medium">
                    {resultsForThisExam.length} result{resultsForThisExam.length === 1 ? '' : 's'} recorded
                  </span>
                </div>

                <div className="overflow-x-auto -mx-3.5 sm:mx-0 rounded-xl border border-border/60 bg-background/50">
                  <table className="w-full text-xs text-left min-w-[540px]">
                    <thead className="bg-muted/60 text-muted-foreground font-bold border-b border-border/60 text-[10px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3.5">Subject</th>
                        <th className="py-2.5 px-3.5">Category</th>
                        <th className="py-2.5 px-3.5 text-right">Score</th>
                        <th className="py-2.5 px-3.5 text-center">Grade</th>
                        <th className="py-2.5 px-3.5">Assessment Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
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
                          <tr key={sub.id} className="hover:bg-accent/40 transition-colors">
                            <td className="py-2.5 px-3.5 font-bold text-foreground">
                              {sub.name}
                            </td>
                            <td className="py-2.5 px-3.5 capitalize text-muted-foreground">
                              {sub.subject_type}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-extrabold text-foreground tabular-nums">
                              {marks !== null ? (
                                <div className="inline-flex items-center gap-2">
                                  <span>{marks}/{maxMarks}</span>
                                  <div className="w-12 bg-muted/60 h-1.5 rounded-full overflow-hidden inline-block">
                                    <div
                                      className={cn(
                                        'h-full rounded-full',
                                        marks >= 80 ? 'bg-emerald-500' : marks >= 60 ? 'bg-primary' : 'bg-amber-500'
                                      )}
                                      style={{ width: `${Math.min(100, (marks / maxMarks) * 100)}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-2.5 px-3.5 text-center">
                              <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold border', getGradeBadge(grade))}>
                                {grade}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 text-muted-foreground text-[11px]">
                              {res?.remarks || (marks === null ? 'Assessment pending' : 'Recorded')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {examTotalMax > 0 && (
                  <div className="flex items-center justify-between pt-2 px-1 text-xs">
                    <span className="font-semibold text-muted-foreground">Term Aggregate:</span>
                    <span className="font-extrabold text-foreground">
                      {examTotalObtained} / {examTotalMax} pts ({Math.round((examTotalObtained / examTotalMax) * 100)}%)
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Printable Official Stamp & Authorization Footer */}
        <div className="border-t border-border/70 pt-6 mt-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-muted-foreground">
            <div className="text-center sm:text-left space-y-1">
              <div className="flex items-center gap-2 justify-center sm:justify-start text-foreground font-bold">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                <span>Academic record preview</span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Generated from the institutional academic records system &bull; Reference: {recordReference}
              </p>
            </div>

            {/* Official Seal Watermark Stamp */}
            <div className="watermark-seal h-16 w-16 flex flex-col items-center justify-center text-center p-1 border-amber-500/40 text-amber-600 dark:text-amber-400">
              <School className="h-5 w-5" />
              <span className="text-[8px] font-black uppercase tracking-tighter">Preview</span>
            </div>

            <div className="text-center sm:text-right space-y-3">
              <div className="w-36 border-b border-border/80 mx-auto sm:ml-auto"></div>
              <span className="text-[10px] font-semibold text-muted-foreground block">
                Authorised signatory &bull; Controller of examinations
              </span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
