import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import type { TestRecord, TestResultRecord, ClassRecord, SubjectRecord, StudentRecord, GradeConfig } from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  FileText,
  Plus,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  Edit,
  Trash2,
  Award,
  PenTool,
  Save,
  Check,
  TrendingUp,
} from 'lucide-react';

export default function TestsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tests, setTests] = useState<TestRecord[]>([]);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [grades, setGrades] = useState<GradeConfig[]>([]);

  // Filters
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Create / Edit Test Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTestId, setEditingTestId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    class_id: '',
    section_id: '',
    subject_id: '',
    date: new Date().toISOString().slice(0, 10),
    max_marks: 25,
    passing_marks: 10,
    duration_minutes: 45,
    instructions: '',
    status: 'published' as 'draft' | 'published' | 'completed',
  });

  // Enter Marks Modal state
  const [selectedTestForMarks, setSelectedTestForMarks] = useState<TestRecord | null>(null);
  const [marksState, setMarksState] = useState<
    Record<
      string,
      {
        marks: string; // string to allow clean typing
        remarks: string;
      }
    >
  >({});
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [testToDelete, setTestToDelete] = useState<string | null>(null);

  // Load Data
  const loadData = () => {
    const loadedClasses = dataService.getClasses();
    setClasses(loadedClasses);
    setSubjects(dataService.getSubjects());
    setTests(dataService.getTests());
    setGrades(dataService.getGradingScales());

    if (!formData.class_id && loadedClasses.length > 0) {
      setFormData((prev) => ({ ...prev, class_id: loadedClasses[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const currentTeacher = useMemo(() => {
    return dataService.getTeachers().find((t) => t.user_id === user?.id || t.email === user?.email);
  }, [user]);

  const isTeacher = user?.role === 'teacher' || (!isAdmin && !!currentTeacher);

  // Allowed subjects for the current user
  const allowedSubjects = useMemo(() => {
    if (isAdmin || !currentTeacher) return subjects;
    return subjects.filter((s) => s.teacher_id === currentTeacher.id);
  }, [subjects, isAdmin, currentTeacher]);

  // Form filtered subjects
  const formSubjects = useMemo(() => {
    if (!formData.class_id) return allowedSubjects;
    return allowedSubjects.filter((s) => s.class_id === formData.class_id);
  }, [allowedSubjects, formData.class_id]);

  useEffect(() => {
    if (formSubjects.length > 0 && !formSubjects.some((s) => s.id === formData.subject_id)) {
      setFormData((prev) => ({ ...prev, subject_id: formSubjects[0].id }));
    }
  }, [formSubjects, formData.subject_id]);

  // Filtered test list
  const filteredTests = useMemo(() => {
    return tests.filter((t) => {
      if (isTeacher && currentTeacher) {
        const isAssigned = t.subject?.teacher_id === currentTeacher.id || t.teacher_id === currentTeacher.id;
        if (!isAssigned) return false;
      }
      if (selectedClassId !== 'all' && t.class_id !== selectedClassId) return false;
      if (selectedSubjectId !== 'all' && t.subject_id !== selectedSubjectId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = t.name.toLowerCase().includes(q);
        const matchSubject = t.subject?.name.toLowerCase().includes(q) ?? false;
        if (!matchName && !matchSubject) return false;
      }
      return true;
    });
  }, [tests, selectedClassId, selectedSubjectId, searchQuery, isTeacher, currentTeacher]);

  // Grade calculator helper
  const calculateGrade = (percentage: number): string => {
    const matched = grades.find((g) => percentage >= g.min_percentage && percentage <= g.max_percentage);
    if (matched) return matched.name;
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B';
    if (percentage >= 60) return 'C';
    if (percentage >= 40) return 'D';
    return 'F';
  };

  // Save / Create test handler
  const handleSaveTest = async () => {
    try {
    if (!formData.name.trim()) return;

    if (editingTestId) {
      await dataService.updateTest(editingTestId, {
        name: formData.name,
        class_id: formData.class_id,
        section_id: formData.section_id || null,
        subject_id: formData.subject_id || null,
        date: formData.date,
        max_marks: Number(formData.max_marks),
        passing_marks: Number(formData.passing_marks),
        status: formData.status,
      });
    } else {
      await dataService.createTest({
        name: formData.name,
        class_id: formData.class_id,
        section_id: formData.section_id || null,
        subject_id: formData.subject_id || null,
        teacher_id: dataService.getTeachers().find(teacher => teacher.user_id === user?.id)?.id || null,
        date: formData.date,
        max_marks: Number(formData.max_marks),
        passing_marks: Number(formData.passing_marks),
        status: formData.status,
      });
    }

    setIsCreateOpen(false);
    setEditingTestId(null);
    loadData();

    } catch (error) { reportSchoolError(error); }
  };

  const handleEditTest = (test: TestRecord) => {
    setEditingTestId(test.id);
    setFormData({
      name: test.name,
      class_id: test.class_id,
      section_id: test.section_id || '',
      subject_id: test.subject_id || '',
      date: test.date || new Date().toISOString().slice(0, 10),
      max_marks: test.max_marks,
      passing_marks: test.passing_marks || Math.round(test.max_marks * 0.4),
      duration_minutes: 45,
      instructions: '',
      status: test.status as any,
    });
    setIsCreateOpen(true);
  };

  const handleDeleteTest = (id: string) => {
    setTestToDelete(id);
  };

  // Open "Enter Marks" modal
  const handleOpenEnterMarks = (test: TestRecord) => {
    setSelectedTestForMarks(test);
    const existingResults = dataService.getTestResults(test.id);
    const studentsInClass = dataService.getStudents(undefined, test.class_id);

    const initialMap: Record<string, { marks: string; remarks: string }> = {};
    studentsInClass.forEach((std) => {
      const res = existingResults.find((r) => r.student_id === std.id);
      if (res && res.marks != null) {
        initialMap[std.id] = {
          marks: String(res.marks),
          remarks: res.remarks || '',
        };
      } else {
        initialMap[std.id] = {
          marks: '',
          remarks: '',
        };
      }
    });

    setMarksState(initialMap);
    setSaveSuccessMsg(null);
  };

  // Students for the active test modal
  const activeTestStudents = useMemo(() => {
    if (!selectedTestForMarks) return [];
    return dataService.getStudents(undefined, selectedTestForMarks.class_id);
  }, [selectedTestForMarks]);

  // Save marks evaluation
  const handleSaveMarks = async () => {
    try {
    if (!selectedTestForMarks) return;

    const max = selectedTestForMarks.max_marks;
    const recordsToSave = activeTestStudents
      .map((std) => {
        const entry = marksState[std.id];
        if (!entry || entry.marks === '') return null;
        const numMarks = Number(entry.marks);
        if (isNaN(numMarks) || numMarks < 0 || numMarks > max) return null;

        const percentage = Math.round((numMarks / max) * 100);
        const grade = calculateGrade(percentage);

        return {
          student_id: std.id,
          marks: numMarks,
          percentage,
          grade,
          remarks: entry.remarks || undefined,
        };
      })
      .filter(Boolean) as { student_id: string; marks: number; percentage: number; grade: string; remarks?: string }[];

    await dataService.saveTestMarks(selectedTestForMarks.id, recordsToSave);
    setSaveSuccessMsg(`Marks saved successfully for ${recordsToSave.length} students!`);
    loadData();
    setTimeout(() => {
      setSaveSuccessMsg(null);
    }, 3000);

    } catch (error) { reportSchoolError(error); }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Classroom Tests"
        description="Continuous evaluation, formative assessments, marks grading, and classroom performance tracking"
        action={
          <div className="flex items-center gap-2">
            {isTeacher && (
              <Badge variant="outline" className="border-blue-300 text-blue-700 bg-blue-50 font-medium">
                Assigned Subjects Only ({allowedSubjects.length})
              </Badge>
            )}
            <Button
              onClick={() => {
                setEditingTestId(null);
                setFormData({
                  name: '',
                  class_id: classes[0]?.id || '',
                  section_id: '',
                  subject_id: allowedSubjects[0]?.id || subjects[0]?.id || '',
                  date: new Date().toISOString().slice(0, 10),
                  max_marks: 25,
                  passing_marks: 10,
                  duration_minutes: 45,
                  instructions: '',
                  status: 'published',
                });
                setIsCreateOpen(true);
              }}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              Create Test
            </Button>
          </div>
        }
      />

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search tests..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            {/* Class filter */}
            <div>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus:outline-none"
              >
                <option value="all">All Classes</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Subject filter */}
            <div>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus:outline-none"
              >
                <option value="all">All Subjects</option>
                {subjects.map((sbj) => (
                  <option key={sbj.id} value={sbj.id}>
                    {sbj.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Test List Cards */}
      {filteredTests.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No classroom tests found"
          description="Create tests to record continuous evaluation scores for your students."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTests.map((test) => {
            const results = dataService.getTestResults(test.id);
            const totalStudents = dataService.getStudents(undefined, test.class_id).length;
            const evaluatedCount = results.length;
            const passMark = test.passing_marks || Math.round(test.max_marks * 0.4);
            const passedCount = results.filter((r) => (r.marks || 0) >= passMark).length;
            const passRate = evaluatedCount > 0 ? Math.round((passedCount / evaluatedCount) * 100) : 0;
            const avgScore =
              evaluatedCount > 0
                ? Math.round(results.reduce((acc, r) => acc + (r.marks || 0), 0) / evaluatedCount)
                : 0;

            return (
              <Card key={test.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="secondary" className="font-semibold text-xs">
                      {test.subject?.name || 'Subject'}
                    </Badge>
                    <Badge
                      variant={test.status === 'completed' ? 'success' : test.status === 'published' ? 'info' : 'outline'}
                      className="capitalize text-[10px]"
                    >
                      {test.status}
                    </Badge>
                  </div>
                  <CardTitle className="text-base line-clamp-1 mt-2">{test.name}</CardTitle>
                  <CardDescription className="text-xs">
                    Class {test.class?.name || 'Class'}
                    {test.section_id && ` • Sec ${test.section_id.replace('sec-', '').toUpperCase()}`}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 pb-3">
                  <div className="grid grid-cols-2 gap-2 text-xs p-2.5 rounded-lg bg-muted/40">
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Date</span>
                      <span className="font-semibold">{test.date ? new Date(test.date).toLocaleDateString() : '—'}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[11px]">Max / Passing</span>
                      <span className="font-semibold">
                        {test.max_marks} / {test.passing_marks || Math.round(test.max_marks * 0.4)}
                      </span>
                    </div>
                  </div>

                  {/* Evaluation Summary */}
                  <div className="pt-2 border-t space-y-1.5 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <span>Evaluated:</span>
                      <strong className="text-foreground">
                        {evaluatedCount} / {totalStudents} Students
                      </strong>
                    </div>
                    {evaluatedCount > 0 && (
                      <>
                        <div className="flex items-center justify-between">
                          <span>Average Score:</span>
                          <strong className="text-foreground">
                            {avgScore} / {test.max_marks} ({Math.round((avgScore / test.max_marks) * 100)}%)
                          </strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Pass Rate:</span>
                          <Badge variant={passRate >= 75 ? 'success' : 'warning'} className="text-[10px]">
                            {passRate}%
                          </Badge>
                        </div>
                      </>
                    )}
                  </div>
                </CardContent>

                <CardFooter className="pt-2 border-t flex items-center justify-between gap-2">
                  <Button
                    variant="default"
                    size="sm"
                    className="text-xs flex-1 gap-1.5"
                    onClick={() => handleOpenEnterMarks(test)}
                  >
                    <PenTool className="h-3.5 w-3.5" />
                    Enter Marks ({evaluatedCount})
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    onClick={() => handleEditTest(test)}
                    title="Edit"
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                    onClick={() => handleDeleteTest(test.id)}
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT TEST MODAL */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingTestId ? 'Edit Test' : 'Create Classroom Test'}</DialogTitle>
            <DialogDescription>
              Configure test parameters, max marks, passing criteria, and schedule
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            {/* Test Name */}
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Test Name *</label>
              <Input
                placeholder="e.g. Unit Test 2 - Quadratic Equations"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            {/* Class */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Class *</label>
              <select
                value={formData.class_id}
                onChange={(e) => setFormData({ ...formData, class_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Subject */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Subject *</label>
              <select
                value={formData.subject_id}
                onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {formSubjects.map((sbj) => (
                  <option key={sbj.id} value={sbj.id}>
                    {sbj.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Test Date */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Test Date</label>
              <Input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>

            {/* Duration (minutes) */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Duration (Minutes)</label>
              <Input
                type="number"
                min="10"
                max="180"
                value={formData.duration_minutes}
                onChange={(e) => setFormData({ ...formData, duration_minutes: Number(e.target.value) })}
              />
            </div>

            {/* Max Marks */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Max Marks *</label>
              <Input
                type="number"
                min="1"
                max="100"
                value={formData.max_marks}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setFormData({
                    ...formData,
                    max_marks: val,
                    passing_marks: Math.round(val * 0.4),
                  });
                }}
              />
            </div>

            {/* Passing Marks */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Passing Marks</label>
              <Input
                type="number"
                min="1"
                max={formData.max_marks}
                value={formData.passing_marks}
                onChange={(e) => setFormData({ ...formData, passing_marks: Number(e.target.value) })}
              />
            </div>

            {/* Instructions */}
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Syllabus / Instructions</label>
              <textarea
                rows={3}
                placeholder="Chapter 4 sections 1-3. Calculators not permitted."
                value={formData.instructions}
                onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveTest}>
              {editingTestId ? 'Update Test' : 'Create Test'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ENTER MARKS MODAL / TABLE */}
      <Dialog
        open={Boolean(selectedTestForMarks)}
        onOpenChange={(open) => !open && setSelectedTestForMarks(null)}
      >
        <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PenTool className="h-5 w-5 text-primary" />
              Enter Marks: {selectedTestForMarks?.name}
            </DialogTitle>
            <DialogDescription>
              {selectedTestForMarks?.subject?.name} • Class {selectedTestForMarks?.class?.name} • Max Marks:{' '}
              <strong>{selectedTestForMarks?.max_marks}</strong> | Passing Marks:{' '}
              <strong>{selectedTestForMarks?.passing_marks}</strong>
            </DialogDescription>
          </DialogHeader>

          {saveSuccessMsg && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {saveSuccessMsg}
            </div>
          )}

          <div className="space-y-4 py-2">
            {activeTestStudents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No students enrolled in this class.</p>
            ) : (
              <div className="border rounded-lg overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full text-xs text-left">
                  <thead className="bg-muted text-muted-foreground font-semibold">
                    <tr>
                      <th className="px-3 py-2.5 w-16">Roll</th>
                      <th className="px-3 py-2.5 min-w-[160px]">Student Name</th>
                      <th className="px-3 py-2.5 min-w-[140px]">
                        Marks (Max: {selectedTestForMarks?.max_marks})
                      </th>
                      <th className="px-3 py-2.5 w-24">Percentage</th>
                      <th className="px-3 py-2.5 w-20">Grade</th>
                      <th className="px-3 py-2.5 w-20">Status</th>
                      <th className="px-3 py-2.5 min-w-[180px]">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {activeTestStudents.map((std) => {
                      const entry = marksState[std.id] || { marks: '', remarks: '' };
                      const max = selectedTestForMarks?.max_marks || 25;
                      const passMark = selectedTestForMarks?.passing_marks || Math.round(max * 0.4);

                      const numMarks = entry.marks !== '' ? Number(entry.marks) : null;
                      const isOutOfRange = numMarks != null && (numMarks < 0 || numMarks > max);
                      const percentage = numMarks != null && !isOutOfRange ? Math.round((numMarks / max) * 100) : null;
                      const grade = percentage != null ? calculateGrade(percentage) : '—';
                      const isPass = numMarks != null && !isOutOfRange ? numMarks >= passMark : null;

                      return (
                        <tr key={std.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2.5 font-medium text-muted-foreground">
                            {std.roll_number || '—'}
                          </td>
                          <td className="px-3 py-2.5 font-medium">
                            <div>{std.full_name}</div>
                            <div className="text-[10px] text-muted-foreground">{std.admission_number}</div>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <Input
                                  type="number"
                                  min="0"
                                  max={max}
                                  placeholder="Marks"
                                  value={entry.marks}
                                  onChange={(e) =>
                                    setMarksState((prev) => ({
                                      ...prev,
                                      [std.id]: {
                                        ...prev[std.id],
                                        marks: e.target.value,
                                      },
                                    }))
                                  }
                                  className={`h-8 w-20 text-xs px-2 ${
                                    isOutOfRange ? 'border-destructive focus-visible:ring-destructive' : ''
                                  }`}
                                />
                                <span className="text-muted-foreground font-semibold">/{max}</span>
                              </div>
                              {isOutOfRange && (
                                <p className="text-[10px] text-destructive">Must be 0 to {max}</p>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-foreground">
                            {percentage != null ? `${percentage}%` : '—'}
                          </td>
                          <td className="px-3 py-2.5 font-bold text-primary">{grade}</td>
                          <td className="px-3 py-2.5">
                            {isPass != null ? (
                              <Badge
                                variant={isPass ? 'success' : 'destructive'}
                                className="text-[10px] font-bold"
                              >
                                {isPass ? 'PASS' : 'FAIL'}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <Input
                              placeholder="e.g. Good concept grasp"
                              value={entry.remarks}
                              onChange={(e) =>
                                setMarksState((prev) => ({
                                  ...prev,
                                  [std.id]: {
                                    ...prev[std.id],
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

          <DialogFooter className="flex items-center justify-between sm:justify-between w-full pt-2 border-t">
            <div className="text-xs text-muted-foreground">
              Students entered:{' '}
              <strong className="text-foreground">
                {Object.values(marksState).filter((v) => v.marks !== '').length} / {activeTestStudents.length}
              </strong>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setSelectedTestForMarks(null)}>
                Close
              </Button>
              <Button onClick={handleSaveMarks} className="gap-2">
                <Save className="h-4 w-4" />
                Save Marks
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!testToDelete}
        onOpenChange={(open) => !open && setTestToDelete(null)}
        title="Delete Test Assessment"
        description="Are you sure you want to delete this test? All recorded marks and evaluation data for this test will also be deleted."
        confirmLabel="Delete Test"
        variant="destructive"
        onConfirm={async () => {
    try {
          if (testToDelete) {
            await dataService.deleteTest(testToDelete);
            loadData();
            setTestToDelete(null);
          }

    } catch (error) { reportSchoolError(error); }
  }}
      />
    </div>
  );
}
