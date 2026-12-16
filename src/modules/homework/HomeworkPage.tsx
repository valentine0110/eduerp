import LearningFile from '@/components/LearningFile';
import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import { validateUpload } from '@/lib/files';
import type { HomeworkRecord, HomeworkSubmission, ClassRecord, SectionRecord, SubjectRecord, StudentRecord } from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  NotebookPen,
  Plus,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  ExternalLink,
  Search,
  Filter,
  UserCheck,
  Send,
  Trash2,
  Edit,
  Upload,
} from 'lucide-react';

export default function HomeworkPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isTeacher = user?.role === 'teacher';

  const [activeTab, setActiveTab] = useState<'published' | 'submissions' | 'drafts'>('published');
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [sections, setSections] = useState<SectionRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [homeworkList, setHomeworkList] = useState<HomeworkRecord[]>([]);
  const [submissions, setSubmissions] = useState<HomeworkSubmission[]>([]);

  // Filter state
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Create Homework Modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingHomeworkId, setEditingHomeworkId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    class_id: '',
    section_id: '',
    subject_id: '',
    assigned_date: new Date().toISOString().slice(0, 10),
    due_date: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    max_marks: 20,
    description: '',
    submission_required: true,
    attachment_url: '',
    status: 'published' as 'draft' | 'published',
  });

  // Review Submissions Modal state
  const [selectedHomeworkForReview, setSelectedHomeworkForReview] = useState<HomeworkRecord | null>(null);
  const [reviewMarks, setReviewMarks] = useState<Record<string, { marks: number; feedback: string }>>({});
  const [saveEvaluationMsg, setSaveEvaluationMsg] = useState<string | null>(null);
  const [homeworkToDelete, setHomeworkToDelete] = useState<string | null>(null);

  // Load all initial data
  const loadData = () => {
    const loadedClasses = dataService.getClasses();
    setClasses(loadedClasses);
    setSections(dataService.getSections());
    setSubjects(dataService.getSubjects());
    setHomeworkList(dataService.getHomework());
    setSubmissions(dataService.getHomeworkSubmissions());

    if (!formData.class_id && loadedClasses.length > 0) {
      setFormData((prev) => ({ ...prev, class_id: loadedClasses[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered subjects based on create form class
  const formSubjects = useMemo(() => {
    if (!formData.class_id) return subjects;
    return subjects.filter((s) => s.class_id === formData.class_id);
  }, [subjects, formData.class_id]);

  // Filtered sections based on create form class
  const formSections = useMemo(() => {
    if (!formData.class_id) return sections;
    return sections.filter((s) => s.class_id === formData.class_id);
  }, [sections, formData.class_id]);

  // Update subject default when form class changes
  useEffect(() => {
    if (formSubjects.length > 0 && !formSubjects.some((s) => s.id === formData.subject_id)) {
      setFormData((prev) => ({ ...prev, subject_id: formSubjects[0].id }));
    }
  }, [formSubjects, formData.subject_id]);

  // Filtered Homework list based on active tab and toolbar filters
  const filteredHomework = useMemo(() => {
    return homeworkList.filter((hw) => {
      // Tab filter
      if (activeTab === 'published' && hw.status !== 'published') return false;
      if (activeTab === 'drafts' && hw.status !== 'draft') return false;

      // Class filter
      if (selectedClassId !== 'all' && hw.class_id !== selectedClassId) return false;
      // Section filter
      if (selectedSectionId !== 'all' && hw.section_id && hw.section_id !== selectedSectionId) return false;
      // Subject filter
      if (selectedSubjectId !== 'all' && hw.subject_id !== selectedSubjectId) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = hw.title.toLowerCase().includes(q);
        const matchDesc = hw.description?.toLowerCase().includes(q) ?? false;
        const matchSubj = hw.subject?.name.toLowerCase().includes(q) ?? false;
        if (!matchTitle && !matchDesc && !matchSubj) return false;
      }

      return true;
    });
  }, [homeworkList, activeTab, selectedClassId, selectedSectionId, selectedSubjectId, searchQuery]);

  // Helper for due date countdown calculations
  const getDueStatus = (dueDateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const due = new Date(dueDateStr);
    due.setHours(0, 0, 0, 0);

    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return {
        text: `Overdue (${Math.abs(diffDays)}d ago)`,
        variant: 'destructive' as const,
        isOverdue: true,
        isToday: false,
      };
    }
    if (diffDays === 0) {
      return {
        text: 'Due Today',
        variant: 'warning' as const,
        isOverdue: false,
        isToday: true,
      };
    }
    if (diffDays === 1) {
      return {
        text: 'Due Tomorrow',
        variant: 'info' as const,
        isOverdue: false,
        isToday: false,
      };
    }
    return {
      text: `Due in ${diffDays} days`,
      variant: 'secondary' as const,
      isOverdue: false,
      isToday: false,
    };
  };

  // Create or Update Homework
  const handleSaveHomework = async (publishDirectly: boolean = false) => {
    try {
    if (!formData.title.trim()) return;

    const status = publishDirectly ? 'published' : formData.status;

    if (editingHomeworkId) {
      await dataService.updateHomework(editingHomeworkId, {
        title: formData.title,
        class_id: formData.class_id,
        section_id: formData.section_id || null,
        subject_id: formData.subject_id || null,
        assigned_date: formData.assigned_date,
        due_date: formData.due_date,
        max_marks: Number(formData.max_marks),
        description: formData.description,
        submission_required: formData.submission_required,
        attachment_url: formData.attachment_url || null,
        status,
      });
    } else {
      await dataService.createHomework({
        title: formData.title,
        class_id: formData.class_id,
        section_id: formData.section_id || null,
        subject_id: formData.subject_id || null,
        teacher_id: dataService.getTeachers().find(teacher => teacher.user_id === user?.id)?.id || null,
        assigned_date: formData.assigned_date,
        due_date: formData.due_date,
        max_marks: Number(formData.max_marks),
        description: formData.description,
        submission_required: formData.submission_required,
        attachment_url: formData.attachment_url || null,
        status,
      });
    }

    setIsCreateOpen(false);
    setEditingHomeworkId(null);
    loadData();

    } catch (error) { reportSchoolError(error); }
  };

  // Open Edit modal
  const handleEditHomework = (hw: HomeworkRecord) => {
    setEditingHomeworkId(hw.id);
    setFormData({
      title: hw.title,
      class_id: hw.class_id,
      section_id: hw.section_id || '',
      subject_id: hw.subject_id || '',
      assigned_date: hw.assigned_date,
      due_date: hw.due_date,
      max_marks: hw.max_marks || 20,
      description: hw.description || '',
      submission_required: hw.submission_required,
      attachment_url: hw.attachment_url || '',
      status: hw.status as 'draft' | 'published',
    });
    setIsCreateOpen(true);
  };

  // Delete Homework
  const handleDeleteHomework = (id: string) => {
    setHomeworkToDelete(id);
  };

  // Open Review Submissions Modal
  const handleOpenReview = (hw: HomeworkRecord) => {
    setSelectedHomeworkForReview(hw);
    const existing = dataService.getHomeworkSubmissions(hw.id);
    const initialMap: Record<string, { marks: number; feedback: string }> = {};
    existing.forEach((sub) => {
      initialMap[sub.id] = {
        marks: sub.marks != null ? sub.marks : hw.max_marks || 20,
        feedback: sub.feedback || '',
      };
    });
    setReviewMarks(initialMap);
    setSaveEvaluationMsg(null);
  };

  // Save single submission grade
  const handleSaveGrade = async (submissionId: string) => {
    try {
    const data = reviewMarks[submissionId];
    if (!data) return;
    await dataService.gradeHomeworkSubmission(submissionId, Number(data.marks), data.feedback);
    setSaveEvaluationMsg('Submission marks and feedback updated!');
    loadData();
    setTimeout(() => setSaveEvaluationMsg(null), 3000);

    } catch (error) { reportSchoolError(error); }
  };

  // Submissions for currently viewed homework
  const currentHomeworkSubmissions = useMemo(() => {
    if (!selectedHomeworkForReview) return [];
    return dataService.getHomeworkSubmissions(selectedHomeworkForReview.id);
  }, [selectedHomeworkForReview, submissions]);

  // Enrolled students for selected homework's class to show pending
  const homeworkClassStudents = useMemo(() => {
    if (!selectedHomeworkForReview) return [];
    return dataService.getStudents(undefined, selectedHomeworkForReview.class_id);
  }, [selectedHomeworkForReview]);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Homework & Assignments"
        description="Assign coursework, track student submissions, and record marks and feedback"
        action={
          <Button
            onClick={() => {
              setEditingHomeworkId(null);
              setFormData({
                title: '',
                class_id: classes[0]?.id || '',
                section_id: '',
                subject_id: subjects[0]?.id || '',
                assigned_date: new Date().toISOString().slice(0, 10),
                due_date: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
                max_marks: 20,
                description: '',
                submission_required: true,
                attachment_url: '',
                status: 'published',
              });
              setIsCreateOpen(true);
            }}
            className="gap-2"
          >
            <Plus className="h-4 w-4" />
            Create Homework
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-center">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search homework..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            {/* Class */}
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

            {/* Section */}
            <div>
              <select
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus:outline-none"
              >
                <option value="all">All Sections</option>
                {sections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    Section {sec.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Subject */}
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

      {/* Tabs: Published, Submissions, Drafts */}
      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as any)}>
        <TabsList className="grid w-full sm:w-[480px] grid-cols-3">
          <TabsTrigger value="published" className="gap-2">
            <NotebookPen className="h-4 w-4" />
            Published ({homeworkList.filter((h) => h.status === 'published').length})
          </TabsTrigger>
          <TabsTrigger value="submissions" className="gap-2">
            <UserCheck className="h-4 w-4" />
            Submissions ({submissions.length})
          </TabsTrigger>
          <TabsTrigger value="drafts" className="gap-2">
            <FileText className="h-4 w-4" />
            Drafts ({homeworkList.filter((h) => h.status === 'draft').length})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1 & Tab 3: Published and Drafts Cards */}
        <TabsContent value="published" className="mt-6">
          <HomeworkCardGrid
            homework={filteredHomework}
            submissions={submissions}
            classes={classes}
            onReview={handleOpenReview}
            onEdit={handleEditHomework}
            onDelete={handleDeleteHomework}
            getDueStatus={getDueStatus}
          />
        </TabsContent>

        <TabsContent value="drafts" className="mt-6">
          <HomeworkCardGrid
            homework={filteredHomework}
            submissions={submissions}
            classes={classes}
            onReview={handleOpenReview}
            onEdit={handleEditHomework}
            onDelete={handleDeleteHomework}
            getDueStatus={getDueStatus}
          />
        </TabsContent>

        {/* Tab 2: All Submissions Table */}
        <TabsContent value="submissions" className="mt-6">
          <Card>
            <CardHeader className="pb-4 border-b">
              <CardTitle className="text-lg">Recent Student Submissions</CardTitle>
              <CardDescription>
                Overview of submitted homework across all classes and subjects
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              {submissions.length === 0 ? (
                <EmptyState
                  icon={UserCheck}
                  title="No submissions yet"
                  description="Student submissions will appear here once submitted."
                />
              ) : (
                <div className="border rounded-lg overflow-x-auto">
                  <table className="w-full text-sm text-left min-w-[640px] sm:min-w-[700px]">
                    <thead className="bg-muted/50 text-muted-foreground text-xs uppercase font-semibold">
                      <tr>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Homework Title</th>
                        <th className="px-4 py-3">Submitted On</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Marks</th>
                        <th className="px-4 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y text-xs">
                      {submissions.map((sub) => {
                        const isReviewed = sub.status === 'reviewed';
                        return (
                          <tr key={sub.id} className="hover:bg-muted/30">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-foreground">
                                {sub.student?.full_name || 'Student'}
                              </div>
                              <div className="text-muted-foreground">
                                Roll: {sub.student?.roll_number || '—'}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium">{sub.homework?.title || 'Homework'}</div>
                              <div className="text-muted-foreground">
                                {sub.homework?.subject?.name} • Max: {sub.homework?.max_marks} marks
                              </div>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {sub.submitted_at ? new Date(sub.submitted_at).toLocaleDateString() : '—'}
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                variant={isReviewed ? 'success' : 'info'}
                                className="capitalize text-[10px]"
                              >
                                {sub.status}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 font-bold text-foreground">
                              {sub.marks != null ? `${sub.marks} / ${sub.homework?.max_marks || 20}` : 'Pending'}
                            </td>
                            <td className="px-4 py-3">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => {
                                  if (sub.homework) handleOpenReview(sub.homework);
                                }}
                              >
                                Review
                              </Button>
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
        </TabsContent>
      </Tabs>

      {/* CREATE / EDIT HOMEWORK MODAL */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingHomeworkId ? 'Edit Homework' : 'Create New Homework'}</DialogTitle>
            <DialogDescription>
              Provide assignment details, curriculum instructions, due dates and max marks
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            {/* Title */}
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Title *</label>
              <Input
                placeholder="e.g., Chapter 4: Quadratic Equations Ex 4.2"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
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

            {/* Section */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Section</label>
              <select
                value={formData.section_id}
                onChange={(e) => setFormData({ ...formData, section_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                <option value="">All Sections</option>
                {formSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    Section {sec.name}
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

            {/* Max Marks */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Max Marks</label>
              <Input
                type="number"
                min="1"
                max="100"
                value={formData.max_marks}
                onChange={(e) => setFormData({ ...formData, max_marks: Number(e.target.value) })}
              />
            </div>

            {/* Due Date */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Due Date *</label>
              <Input
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
              />
            </div>

            {/* Assigned Date */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Assigned Date</label>
              <Input
                type="date"
                value={formData.assigned_date}
                onChange={(e) => setFormData({ ...formData, assigned_date: e.target.value })}
              />
            </div>

            {/* Instructions / Description */}
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold">Instructions / Tasks</label>
              <textarea
                rows={3}
                placeholder="Specify requirements, chapter questions, format guidelines..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Attachment Link or Device File */}
            <div className="sm:col-span-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">Assignment Attachment (File or URL)</label>
                <label className="inline-flex items-center gap-1 text-xs text-primary font-bold cursor-pointer hover:underline">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload File from Device</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const error = validateUpload(file, 'document');
                        if (error) {
                          reportSchoolError(new Error(error));
                          e.currentTarget.value = '';
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          setFormData({ ...formData, attachment_url: ev.target?.result as string });
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                </label>
              </div>
              <Input
                placeholder="https://... or click 'Upload File from Device' above"
                value={formData.attachment_url}
                onChange={(e) => setFormData({ ...formData, attachment_url: e.target.value })}
              />
              {formData.attachment_url && formData.attachment_url.startsWith('data:') && (
                <div className="flex items-center justify-between p-2 rounded-lg bg-primary/10 border border-primary/20 text-xs">
                  <span className="font-semibold text-primary">Attachment uploaded from device (Ready)</span>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, attachment_url: '' })}
                    className="text-xs text-rose-500 hover:text-rose-600 font-bold"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            {/* Submission Required Toggle */}
            <div className="sm:col-span-2 flex items-center justify-between p-3 border rounded-lg bg-muted/20">
              <div>
                <p className="text-xs font-semibold text-foreground">Digital Submission Required</p>
                <p className="text-[11px] text-muted-foreground">
                  Allow students to upload digital assignments or files for grading
                </p>
              </div>
              <input
                type="checkbox"
                checked={formData.submission_required}
                onChange={(e) => setFormData({ ...formData, submission_required: e.target.checked })}
                className="h-4 w-4 rounded border-gray-300 accent-primary cursor-pointer"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setFormData((p) => ({ ...p, status: 'draft' }));
                handleSaveHomework(false);
              }}
            >
              Save as Draft
            </Button>
            <Button onClick={() => handleSaveHomework(true)}>
              {editingHomeworkId ? 'Update Homework' : 'Publish Homework'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* REVIEW SUBMISSIONS MODAL */}
      <Dialog
        open={Boolean(selectedHomeworkForReview)}
        onOpenChange={(open) => !open && setSelectedHomeworkForReview(null)}
      >
        <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-primary" />
              Review Submissions: {selectedHomeworkForReview?.title}
            </DialogTitle>
            <DialogDescription>
              {selectedHomeworkForReview?.subject?.name} • Class{' '}
              {selectedHomeworkForReview?.class?.name} • Max Marks: {selectedHomeworkForReview?.max_marks}
            </DialogDescription>
          </DialogHeader>

          {saveEvaluationMsg && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              {saveEvaluationMsg}
            </div>
          )}

          <div className="space-y-4 py-2">
            {homeworkClassStudents.length === 0 ? (
              <p className="text-sm text-muted-foreground">No students enrolled in this class.</p>
            ) : (
              <div className="border rounded-lg overflow-x-auto">
                <table className="w-full text-xs text-left min-w-[640px] sm:min-w-[700px]">
                  <thead className="bg-muted text-muted-foreground font-semibold">
                    <tr>
                      <th className="px-3 py-2.5">Roll</th>
                      <th className="px-3 py-2.5">Student</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5 min-w-[150px]">Student Content</th>
                      <th className="px-3 py-2.5 w-24">Marks</th>
                      <th className="px-3 py-2.5 min-w-[160px]">Feedback</th>
                      <th className="px-3 py-2.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {homeworkClassStudents.map((std) => {
                      const sub = currentHomeworkSubmissions.find((s) => s.student_id === std.id);
                      const isSubmitted = Boolean(sub);
                      const max = selectedHomeworkForReview?.max_marks || 20;

                      return (
                        <tr key={std.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2.5 font-medium text-muted-foreground">
                            {std.roll_number || '—'}
                          </td>
                          <td className="px-3 py-2.5 font-medium">{std.full_name}</td>
                          <td className="px-3 py-2.5">
                            {isSubmitted ? (
                              <Badge
                                variant={sub?.status === 'reviewed' ? 'success' : 'info'}
                                className="capitalize text-[10px]"
                              >
                                {sub?.status}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                Not Submitted
                              </Badge>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {sub ? (
                              <div className="space-y-1">
                                <p className="line-clamp-2 text-foreground font-normal">
                                  {sub.content || 'No text note'}
                                </p>
                                {sub.attachment_url && (
                                  <LearningFile source={sub.attachment_url}
                                    className="text-primary flex items-center gap-1 hover:underline text-[10px]"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    View File
                                  </LearningFile>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground italic">Pending</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {sub ? (
                              <div className="flex items-center gap-1">
                                <Input
                                  type="number"
                                  min="0"
                                  max={max}
                                  value={reviewMarks[sub.id]?.marks ?? sub.marks ?? ''}
                                  onChange={(e) =>
                                    setReviewMarks((prev) => ({
                                      ...prev,
                                      [sub.id]: {
                                        ...prev[sub.id],
                                        marks: Number(e.target.value),
                                        feedback: prev[sub.id]?.feedback || sub.feedback || '',
                                      },
                                    }))
                                  }
                                  className="h-8 w-16 text-xs px-2"
                                />
                                <span className="text-muted-foreground">/{max}</span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {sub ? (
                              <Input
                                placeholder="Feedback..."
                                value={reviewMarks[sub.id]?.feedback ?? sub.feedback ?? ''}
                                onChange={(e) =>
                                  setReviewMarks((prev) => ({
                                    ...prev,
                                    [sub.id]: {
                                      ...prev[sub.id],
                                      marks: prev[sub.id]?.marks ?? sub.marks ?? max,
                                      feedback: e.target.value,
                                    },
                                  }))
                                }
                                className="h-8 text-xs"
                              />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            {sub && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs"
                                onClick={() => handleSaveGrade(sub.id)}
                              >
                                Save
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedHomeworkForReview(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!homeworkToDelete}
        onOpenChange={(open) => !open && setHomeworkToDelete(null)}
        title="Delete Homework Assignment"
        description="Are you sure you want to delete this homework assignment? Any submissions submitted by students will also be deleted."
        confirmLabel="Delete Homework"
        variant="destructive"
        onConfirm={async () => {
    try {
          if (homeworkToDelete) {
            await dataService.deleteHomework(homeworkToDelete);
            loadData();
            setHomeworkToDelete(null);
          }

    } catch (error) { reportSchoolError(error); }
  }}
      />
    </div>
  );
}

// Subcomponent: Grid of Homework Cards
interface HomeworkCardGridProps {
  homework: HomeworkRecord[];
  submissions: HomeworkSubmission[];
  classes: ClassRecord[];
  onReview: (hw: HomeworkRecord) => void;
  onEdit: (hw: HomeworkRecord) => void;
  onDelete: (id: string) => void;
  getDueStatus: (dueDate: string) => { text: string; variant: 'destructive' | 'warning' | 'info' | 'secondary'; isOverdue: boolean; isToday: boolean };
}

function HomeworkCardGrid({
  homework,
  submissions,
  onReview,
  onEdit,
  onDelete,
  getDueStatus,
}: HomeworkCardGridProps) {
  if (homework.length === 0) {
    return (
      <EmptyState
        icon={NotebookPen}
        title="No homework assignments"
        description="No assignments found matching the selected filter criteria."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {homework.map((hw) => {
        const dueStatus = getDueStatus(hw.due_date);
        const hwSubs = submissions.filter((s) => s.homework_id === hw.id);
        const reviewedCount = hwSubs.filter((s) => s.status === 'reviewed').length;

        return (
          <Card key={hw.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <Badge variant="secondary" className="font-semibold text-xs">
                  {hw.subject?.name || 'General'}
                </Badge>
                <Badge
                  variant={hw.status === 'published' ? 'success' : 'outline'}
                  className="capitalize text-[11px]"
                >
                  {hw.status}
                </Badge>
              </div>

              <CardTitle className="text-base line-clamp-1 mt-2">{hw.title}</CardTitle>
              <CardDescription className="text-xs">
                Class {hw.class?.name || 'Class'}
                {hw.section_id && ` • Section ${hw.section_id.replace('sec-', '').toUpperCase()}`}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3 pb-3">
              {/* Due Date Indicator */}
              <div className="flex items-center justify-between text-xs p-2 rounded-md bg-muted/40">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Due: {new Date(hw.due_date).toLocaleDateString()}</span>
                </div>
                <Badge variant={dueStatus.variant} className="font-semibold text-[10px]">
                  {dueStatus.text}
                </Badge>
              </div>

              {/* Instructions preview */}
              {hw.description && (
                <p className="text-xs text-muted-foreground line-clamp-2">{hw.description}</p>
              )}

              {/* Attachment link if present */}
              {hw.attachment_url && (
                <LearningFile source={hw.attachment_url}
                  className="text-xs text-primary flex items-center gap-1 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  Attachment Link
                </LearningFile>
              )}

              {/* Submissions & Marks Count */}
              <div className="flex items-center justify-between text-xs pt-2 border-t text-muted-foreground">
                <span>Max Marks: <strong className="text-foreground">{hw.max_marks || 20}</strong></span>
                <span>
                  Submissions: <strong className="text-foreground">{hwSubs.length}</strong> ({reviewedCount} graded)
                </span>
              </div>
            </CardContent>

            <CardFooter className="pt-2 border-t flex items-center justify-between gap-2">
              <Button
                variant="default"
                size="sm"
                className="text-xs flex-1"
                onClick={() => onReview(hw)}
              >
                Review ({hwSubs.length})
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                onClick={() => onEdit(hw)}
                title="Edit"
              >
                <Edit className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                onClick={() => onDelete(hw.id)}
                title="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}
