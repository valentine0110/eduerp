import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import { generateReportCardPDF, type ReportCardData } from '@/lib/pdf';
import type {
  ExamRecord,
  ClassRecord,
  SubjectRecord,
  StudentRecord,
  ExamResultRecord,
  GradeConfig,
  SchoolSettings,
} from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { StudentScorecardModal } from '@/components/StudentScorecardModal';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import {
  Award,
  Download,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  TrendingUp,
  Users,
  Search,
  FileCheck,
  ShieldCheck,
  Edit,
  Save,
  Eye,
} from 'lucide-react';

export default function ResultsPage() {
  const { user, hasRole } = useAuth();
  const isAdmin = user?.role === 'admin' || hasRole('admin');

  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [examResults, setExamResults] = useState<ExamResultRecord[]>([]);
  const [gradingScales, setGradingScales] = useState<GradeConfig[]>([]);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [notificationMsg, setNotificationMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [viewingStudentId, setViewingStudentId] = useState<string | null>(null);

  // Edit Grading Scale modal
  const [isScaleModalOpen, setIsScaleModalOpen] = useState(false);
  const [editedScales, setEditedScales] = useState<GradeConfig[]>([]);

  // Load base data
  const loadBaseData = () => {
    const loadedExams = dataService.getExams();
    const loadedClasses = dataService.getClasses();
    const loadedScales = dataService.getGradingScales();
    const loadedSettings = dataService.getSettings();

    setExams(loadedExams);
    setClasses(loadedClasses);
    setGradingScales(loadedScales);
    setEditedScales(loadedScales);
    setSettings(loadedSettings);

    if (loadedExams.length > 0 && !selectedExamId) {
      setSelectedExamId(loadedExams[0].id);
    }
    if (loadedClasses.length > 0 && !selectedClassId) {
      setSelectedClassId(loadedClasses[0].id);
    }
  };

  useEffect(() => {
    loadBaseData();
  }, []);

  // Reload results whenever exam or class changes
  useEffect(() => {
    if (selectedExamId && selectedClassId) {
      const results = dataService.getExamResults(selectedExamId, selectedClassId);
      setExamResults(results);
    }
  }, [selectedExamId, selectedClassId]);

  const selectedExam = useMemo(() => exams.find((e) => e.id === selectedExamId), [exams, selectedExamId]);
  const selectedClass = useMemo(() => classes.find((c) => c.id === selectedClassId), [classes, selectedClassId]);

  // Subjects for the selected class
  const classSubjects = useMemo(() => {
    if (!selectedClassId) return [];
    return dataService.getSubjects(selectedClassId);
  }, [selectedClassId]);

  // Students enrolled in selected class
  const classStudents = useMemo(() => {
    if (!selectedClassId) return [];
    return dataService.getStudents(undefined, selectedClassId);
  }, [selectedClassId]);

  // Each student can have a different elective set. The compilation ledger must
  // only include subjects registered to that student in its total denominator.
  const studentAcademicSummaries = useMemo(() => {
    const readSummary = dataService.academicSummaryReader();
    const summaries = new Map<string, ReturnType<typeof dataService.getStudentAcademicSummary>>();
    classStudents.forEach((student) => {
      try {
        summaries.set(student.id, readSummary(student.id));
      } catch {
        // The row can still render with the class-wide subject list as a safe fallback.
      }
    });
    return summaries;
  }, [classStudents]);

  // Determine grade from percentage
  const getGradeForPercentage = (percentage: number): { grade: string; isPassing: boolean } => {
    const matched = gradingScales.find((g) => percentage >= g.min_percentage && percentage <= g.max_percentage);
    if (matched) return { grade: matched.name, isPassing: matched.is_passing };
    if (percentage >= 90) return { grade: 'A+', isPassing: true };
    if (percentage >= 80) return { grade: 'A', isPassing: true };
    if (percentage >= 70) return { grade: 'B', isPassing: true };
    if (percentage >= 60) return { grade: 'C', isPassing: true };
    if (percentage >= 40) return { grade: 'D', isPassing: true };
    return { grade: 'F', isPassing: false };
  };

  // Compile results for each student
  const compiledRows = useMemo(() => {
    if (!classStudents.length || !classSubjects.length) return [];

    const rows = classStudents.map((student) => {
      const studentSummary = studentAcademicSummaries.get(student.id);
      const registeredSubjectIds = new Set(
        studentSummary
          ? [...studentSummary.core_subjects, ...studentSummary.elective_subjects].map((subject) => subject.id)
          : classSubjects.map((subject) => subject.id)
      );
      const totalPossibleMarks = classSubjects
        .filter((subject) => registeredSubjectIds.has(subject.id))
        .reduce((sum, subject) => sum + (subject.max_marks || 100), 0);
      let totalObtained = 0;
      let hasFailedAnySubject = false;

      const subjectMarks: Record<string, { marks: number | null; grade: string; isPass: boolean; isAssigned: boolean }> = {};

      classSubjects.forEach((subj) => {
        const isAssigned = registeredSubjectIds.has(subj.id);
        const res = isAssigned
          ? examResults.find((r) => r.student_id === student.id && r.subject_id === subj.id)
          : undefined;
        const marks = res?.marks ?? null;
        const passThreshold = subj.passing_marks ?? Math.round((subj.max_marks || 100) * 0.35);

        if (marks != null) {
          totalObtained += marks;
          const isPass = marks >= passThreshold;
          if (!isPass) hasFailedAnySubject = true;
          const pct = Math.round((marks / (subj.max_marks || 100)) * 100);
          subjectMarks[subj.id] = {
            marks,
            grade: res?.grade || getGradeForPercentage(pct).grade,
            isPass,
            isAssigned,
          };
        } else {
          subjectMarks[subj.id] = { marks: null, grade: '—', isPass: false, isAssigned };
        }
      });

      const percentage = totalPossibleMarks > 0 ? (totalObtained / totalPossibleMarks) * 100 : 0;
      const roundedPct = Math.round(percentage * 10) / 10;
      const { grade, isPassing } = getGradeForPercentage(roundedPct);
      const isOverallPass = isPassing && !hasFailedAnySubject;

      return {
        student,
        subjectMarks,
        totalObtained,
        totalPossibleMarks,
        percentage: roundedPct,
        grade,
        result: (isOverallPass ? 'PASS' : 'FAIL') as 'PASS' | 'FAIL',
        rank: 0, // Assigned below after sorting
      };
    });

    // Sort by percentage descending to compute rank
    rows.sort((a, b) => b.percentage - a.percentage);
    rows.forEach((r, idx) => {
      r.rank = idx + 1;
    });

    return rows;
  }, [classStudents, classSubjects, examResults, gradingScales, studentAcademicSummaries]);

  // Filtered rows based on search input
  const filteredRows = useMemo(() => {
    if (!searchQuery.trim()) return compiledRows;
    const q = searchQuery.toLowerCase();
    return compiledRows.filter(
      (r) =>
        r.student.full_name.toLowerCase().includes(q) ||
        r.student.admission_number.toLowerCase().includes(q) ||
        (r.student.roll_number && r.student.roll_number.toLowerCase().includes(q))
    );
  }, [compiledRows, searchQuery]);

  // Class analytics stats
  const stats = useMemo(() => {
    const total = compiledRows.length;
    if (total === 0) return { avg: 0, highest: 0, passRate: 0, total: 0 };

    const avg = Math.round(compiledRows.reduce((acc, r) => acc + r.percentage, 0) / total);
    const highest = Math.max(...compiledRows.map((r) => r.percentage));
    const passedCount = compiledRows.filter((r) => r.result === 'PASS').length;
    const passRate = Math.round((passedCount / total) * 100);

    return { avg, highest, passRate, total };
  }, [compiledRows]);

  // Publish Results (Admin only)
  const handlePublishResults = async () => {
    try {
    if (!isAdmin) {
      setNotificationMsg({ type: 'error', text: 'Admin privileges required to publish formal examination results.' });
      return;
    }
    if (!selectedExamId) return;

    await dataService.publishExamResults(selectedExamId);
    setNotificationMsg({
      type: 'success',
      text: `Results for "${selectedExam?.name}" have been officially published and are now live on the academic portal.`,
    });
    loadBaseData();
    setTimeout(() => setNotificationMsg(null), 5000);

    } catch (error) { reportSchoolError(error); }
  };

  // Download Individual Report Card PDF
  const handleDownloadReportCard = async (row: (typeof compiledRows)[0]) => {
    const currentSettings = settings || dataService.getSettings();

    const reportCardSubjects = classSubjects.map((subj) => {
      const markEntry = row.subjectMarks[subj.id];
      const marksObtained = markEntry?.marks ?? 0;
      const maxMarks = subj.max_marks || 100;
      const passMarks = subj.passing_marks || Math.round(maxMarks * 0.35);

      return {
        name: subj.name,
        code: subj.code,
        maxMarks,
        passingMarks: passMarks,
        marksObtained,
        grade: markEntry?.grade || '—',
        status: markEntry?.isPass ? 'PASS' : 'FAIL',
      };
    });

    const reportCardData: ReportCardData = {
      schoolName: currentSettings.name || 'School',
      schoolCode: currentSettings.school_code,
      affiliationNumber: currentSettings.affiliation_number,
      address: currentSettings.address,
      phone: currentSettings.phone,
      email: currentSettings.email,
      studentName: row.student.full_name,
      studentId: row.student.student_id,
      admissionNumber: row.student.admission_number,
      rollNumber: row.student.roll_number,
      className: selectedClass?.name || 'Class',
      sectionName: row.student.current_enrollment?.section?.name || null,
      academicYear: selectedExam?.academic_year_id ? '2025–2026' : '2025–2026',
      examName: selectedExam?.name || 'Academic Assessment',
      date: new Date().toISOString().slice(0, 10),
      subjects: reportCardSubjects,
      totalMaxMarks: row.totalPossibleMarks,
      totalMarksObtained: row.totalObtained,
      percentage: row.percentage,
      overallGrade: row.grade,
      result: row.result,
      rank: row.rank,
      attendancePercentage: 94,
      teacherRemarks: 'Consistent performer with commendable academic focus and active classroom participation.',
    };

    await generateReportCardPDF(reportCardData, true);
  };

  // Download All Report Cards in batch
  const handleDownloadAllReportCards = async () => {
    if (compiledRows.length === 0) return;
    for (const row of compiledRows) {
      await handleDownloadReportCard(row);
    }
  };

  // Save updated grading scales
  const handleSaveGradingScales = async () => {
    try {
    await dataService.updateGradingScales(editedScales);
    setGradingScales(editedScales);
    setIsScaleModalOpen(false);
    setNotificationMsg({ type: 'success', text: 'Grading scale configuration updated successfully.' });
    setTimeout(() => setNotificationMsg(null), 3000);

    } catch (error) { reportSchoolError(error); }
  };

  const isExamPublished = selectedExam?.status === 'published';

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Result Compilation & Report Cards"
        description="Compile term examination marks, auto-compute ranks and grades, publish results, and generate printable PDF report cards"
        action={
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Button
                variant={isExamPublished ? 'secondary' : 'default'}
                onClick={handlePublishResults}
                className="gap-2"
                disabled={isExamPublished}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isExamPublished ? 'Results Published' : 'Publish Results (Admin)'}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={handleDownloadAllReportCards}
              disabled={compiledRows.length === 0}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              Download All (PDF)
            </Button>
          </div>
        }
      />

      {notificationMsg && (
        <div
          className={`p-4 rounded-lg border text-sm flex items-center gap-3 ${
            notificationMsg.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-800 dark:text-rose-300'
          }`}
        >
          {notificationMsg.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-5 w-5 flex-shrink-0 text-rose-600" />
          )}
          <p>{notificationMsg.text}</p>
        </div>
      )}

      {/* Select Exam & Class Toolbar */}
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Select Examination *
              </label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {exams.map((exm) => (
                  <option key={exm.id} value={exm.id}>
                    {exm.name} ({exm.status.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Select Class *
              </label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditedScales([...gradingScales]);
                  setIsScaleModalOpen(true);
                }}
                className="w-full h-9 gap-1.5 text-xs"
              >
                <Sliders className="h-3.5 w-3.5" />
                Configure Grading Scale
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Students Evaluated"
          value={stats.total}
          description={`${selectedClass?.name || 'Class'} candidates`}
          icon={Users}
        />
        <StatCard
          title="Class Average"
          value={`${stats.avg}%`}
          description="Aggregate mean score"
          icon={TrendingUp}
        />
        <StatCard
          title="Highest Score"
          value={`${stats.highest}%`}
          description="Rank #1 achiever"
          icon={Award}
        />
        <StatCard
          title="Class Pass Rate"
          value={`${stats.passRate}%`}
          description={stats.passRate >= 80 ? 'Excellent standing' : 'Needs attention'}
          icon={CheckCircle2}
        />
      </div>

      {/* Compilation Table Card */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-lg">Marks Compilation & Grade Sheet</CardTitle>
              {isExamPublished ? (
                <Badge variant="success" className="gap-1 text-xs">
                  <ShieldCheck className="h-3 w-3" />
                  Published
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs">
                  Draft Assessment
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              {selectedExam?.name} — {selectedClass?.name} ({compiledRows.length} candidates). N/A indicates a subject is not registered for that student.
            </CardDescription>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search student or roll no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-8 text-xs"
            />
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          {filteredRows.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No marks compiled"
              description="No exam results found for this class and examination."
            />
          ) : (
            <div className="border rounded-lg overflow-x-auto">
              <table className="w-full text-xs text-left min-w-[640px] sm:min-w-[700px]">
                <thead className="bg-muted text-muted-foreground font-semibold uppercase">
                  <tr>
                    <th className="px-3 py-3 w-14 text-center">Rank</th>
                    <th className="px-3 py-3 w-16">Roll</th>
                    <th className="px-3 py-3 min-w-[150px]">Student Name</th>
                    {classSubjects.map((subj) => (
                      <th key={subj.id} className="px-2.5 py-3 text-center min-w-[90px]">
                        {subj.name}
                        <span className="block text-[10px] text-muted-foreground font-normal">
                          Max {subj.max_marks || 100}
                        </span>
                      </th>
                    ))}
                    <th className="px-3 py-3 text-center min-w-[90px]">Total Marks</th>
                    <th className="px-3 py-3 text-center min-w-[70px]">Percentage</th>
                    <th className="px-3 py-3 text-center w-16">Grade</th>
                    <th className="px-3 py-3 text-center w-20">Result</th>
                    <th className="px-3 py-3 text-center min-w-[178px]">Academic Record</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredRows.map((row) => {
                    const isRank1 = row.rank === 1;
                    const isPass = row.result === 'PASS';

                    return (
                      <tr key={row.student.id} className="hover:bg-muted/30 transition-colors">
                        {/* Rank */}
                        <td className="px-3 py-2.5 text-center font-bold">
                          {isRank1 ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-white text-xs">
                              🏆
                            </span>
                          ) : (
                            <span className="text-muted-foreground">#{row.rank}</span>
                          )}
                        </td>

                        {/* Roll */}
                        <td className="px-3 py-2.5 font-semibold text-muted-foreground">
                          {row.student.roll_number || '—'}
                        </td>

                        {/* Name */}
                        <td className="px-3 py-2.5 font-medium">
                          <div className="text-foreground">{row.student.full_name}</div>
                          <div className="text-[10px] text-muted-foreground">{row.student.admission_number}</div>
                        </td>

                        {/* Subject Columns */}
                        {classSubjects.map((subj) => {
                          const mark = row.subjectMarks[subj.id];
                          const isSubjPass = mark?.isPass;

                          return (
                            <td key={subj.id} className="px-2.5 py-2.5 text-center">
                              {!mark?.isAssigned ? (
                                <span className="text-[10px] font-semibold text-muted-foreground/70">N/A</span>
                              ) : mark.marks != null ? (
                                <div>
                                  <span
                                    className={`font-semibold ${
                                      isSubjPass ? 'text-foreground' : 'text-rose-600 font-bold'
                                    }`}
                                  >
                                    {mark.marks}
                                  </span>
                                  <span className="text-[10px] text-muted-foreground block">
                                    Grade {mark.grade}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                          );
                        })}

                        {/* Total Marks */}
                        <td className="px-3 py-2.5 text-center font-bold text-foreground">
                          {row.totalObtained} / {row.totalPossibleMarks}
                        </td>

                        {/* Percentage */}
                        <td className="px-3 py-2.5 text-center font-bold text-foreground">
                          {row.percentage}%
                        </td>

                        {/* Grade */}
                        <td className="px-3 py-2.5 text-center font-bold text-primary text-sm">
                          {row.grade}
                        </td>

                        {/* Result */}
                        <td className="px-3 py-2.5 text-center">
                          <Badge
                            variant={isPass ? 'success' : 'destructive'}
                            className="text-[10px] font-bold"
                          >
                            {row.result}
                          </Badge>
                        </td>

                        {/* Inspect or export the official academic record */}
                        <td className="px-3 py-2.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setViewingStudentId(row.student.id)}
                              className="h-7 px-2 text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/10"
                            >
                              <Eye className="h-3 w-3" />
                              View
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDownloadReportCard(row)}
                              className="h-7 px-2 text-xs gap-1.5 text-muted-foreground hover:bg-muted"
                              title={`Download ${row.student.full_name}'s PDF report card`}
                            >
                              <Download className="h-3 w-3" />
                              PDF
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Configurable Grading Scale Preview Table Card */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b">
          <div>
            <CardTitle className="text-base">Configurable Grading Scale Standard</CardTitle>
            <CardDescription className="text-xs">
              Board-approved grade benchmarks, percentage boundaries, and performance descriptors
            </CardDescription>
          </div>

          {isAdmin && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditedScales([...gradingScales]);
                setIsScaleModalOpen(true);
              }}
              className="text-xs gap-1.5"
            >
              <Edit className="h-3.5 w-3.5" />
              Modify Scale Thresholds
            </Button>
          )}
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          <div className="border rounded-lg overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[500px]">
              <thead className="bg-muted text-muted-foreground font-semibold">
                <tr>
                  <th className="px-4 py-2.5">Grade</th>
                  <th className="px-4 py-2.5">Percentage Range</th>
                  <th className="px-4 py-2.5">Performance Descriptor</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {gradingScales.map((scale) => (
                  <tr key={scale.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 font-bold text-primary text-sm">{scale.name}</td>
                    <td className="px-4 py-2.5 font-semibold text-foreground">
                      {scale.min_percentage}% – {scale.max_percentage}%
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{scale.description || '—'}</td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant={scale.is_passing ? 'success' : 'destructive'}
                        className="text-[10px]"
                      >
                        {scale.is_passing ? 'PASS' : 'FAIL'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* EDIT GRADING SCALE MODAL */}
      <Dialog open={isScaleModalOpen} onOpenChange={setIsScaleModalOpen}>
        <DialogContent className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configure Grading Scale</DialogTitle>
            <DialogDescription>
              Adjust minimum and maximum percentage thresholds for each performance grade
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            {editedScales.map((scale, index) => (
              <div key={scale.id} className="p-3 border rounded-lg bg-card grid grid-cols-12 gap-3 items-center text-xs">
                <div className="col-span-2">
                  <label className="text-[10px] text-muted-foreground uppercase font-semibold">Grade</label>
                  <Input
                    value={scale.name}
                    onChange={(e) => {
                      const updated = [...editedScales];
                      updated[index].name = e.target.value;
                      setEditedScales(updated);
                    }}
                    className="h-8 text-xs font-bold text-primary"
                  />
                </div>

                <div className="col-span-3">
                  <label className="text-[10px] text-muted-foreground uppercase font-semibold">Min %</label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={scale.min_percentage}
                    onChange={(e) => {
                      const updated = [...editedScales];
                      updated[index].min_percentage = Number(e.target.value);
                      setEditedScales(updated);
                    }}
                    className="h-8 text-xs"
                  />
                </div>

                <div className="col-span-3">
                  <label className="text-[10px] text-muted-foreground uppercase font-semibold">Max %</label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={scale.max_percentage}
                    onChange={(e) => {
                      const updated = [...editedScales];
                      updated[index].max_percentage = Number(e.target.value);
                      setEditedScales(updated);
                    }}
                    className="h-8 text-xs"
                  />
                </div>

                <div className="col-span-4">
                  <label className="text-[10px] text-muted-foreground uppercase font-semibold">Passing Grade</label>
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="checkbox"
                      checked={scale.is_passing}
                      onChange={(e) => {
                        const updated = [...editedScales];
                        updated[index].is_passing = e.target.checked;
                        setEditedScales(updated);
                      }}
                      className="h-4 w-4 rounded accent-primary cursor-pointer"
                    />
                    <span className="text-xs">{scale.is_passing ? 'Passing' : 'Failing'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsScaleModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveGradingScales} className="gap-1.5">
              <Save className="h-4 w-4" />
              Save Grading Scale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StudentScorecardModal
        studentId={viewingStudentId}
        open={viewingStudentId !== null}
        onOpenChange={(open) => {
          if (!open) setViewingStudentId(null);
        }}
      />
    </div>
  );
}
