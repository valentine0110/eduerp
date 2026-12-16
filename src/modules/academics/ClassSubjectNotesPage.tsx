import LearningFile from '@/components/LearningFile';
import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import { validateUpload } from '@/lib/files';
import type { ClassSubjectNote, ClassRecord, SubjectRecord } from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import {
  BookOpen,
  Plus,
  Search,
  Trash2,
  Calendar,
  User,
  GraduationCap,
  Sparkles,
  Award,
  Paperclip,
  Download,
  FileText,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';

export default function ClassSubjectNotesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [notes, setNotes] = useState<ClassSubjectNote[]>(() =>
    dataService.getClassSubjectNotes()
  );
  const [classes] = useState<ClassRecord[]>(() => dataService.getClasses());
  const [subjects] = useState<SubjectRecord[]>(() => dataService.getSubjects());

  // Filters
  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Note Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    class_id: classes[0]?.id || '',
    subject_id: '',
    title: '',
    content: '',
    attachment_url: '',
    attachment_name: '',
    attachment_size: null as number | null,
    attachment_source: 'upload' as 'upload' | 'link',
  });

  const currentTeacher = useMemo(() => {
    return dataService
      .getTeachers()
      .find((t) => t.user_id === user?.id || t.email === user?.email);
  }, [user]);

  const isTeacher = user?.role === 'teacher' || (!isAdmin && !!currentTeacher);

  // Allowed subjects for the current user
  const allowedSubjects = useMemo(() => {
    if (isAdmin || !currentTeacher) return subjects;
    return subjects.filter((s) => s.teacher_id === currentTeacher.id);
  }, [subjects, isAdmin, currentTeacher]);

  // Subjects for the modal based on selected class
  const modalSubjects = useMemo(() => {
    if (!formData.class_id) return allowedSubjects;
    return allowedSubjects.filter((s) => s.class_id === formData.class_id);
  }, [allowedSubjects, formData.class_id]);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (selectedClassId !== 'all' && n.class_id !== selectedClassId) return false;
      if (selectedSubjectId !== 'all' && n.subject_id !== selectedSubjectId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = n.title.toLowerCase().includes(q);
        const matchContent = n.content.toLowerCase().includes(q);
        const matchTeacher = n.teacher_name.toLowerCase().includes(q);
        if (!matchTitle && !matchContent && !matchTeacher) return false;
      }
      return true;
    });
  }, [notes, selectedClassId, selectedSubjectId, searchQuery]);

  const handleOpenCreate = () => {
    const initClassId = classes[0]?.id || '';
    const classSubs = allowedSubjects.filter((s) => s.class_id === initClassId);
    setFormData({
      class_id: initClassId,
      subject_id: classSubs[0]?.id || allowedSubjects[0]?.id || '',
      title: '',
      content: '',
      attachment_url: '',
      attachment_name: '',
      attachment_size: null,
      attachment_source: 'upload',
    });
    setIsCreateOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!formData.class_id || !formData.subject_id || !formData.title.trim() || !formData.content.trim()) {
      toast.error('Please complete all required fields.');
      return;
    }

    const teacherName = currentTeacher
      ? `${currentTeacher.first_name} ${currentTeacher.last_name}`
      : user?.full_name || 'Administrator';

    const teacherId = currentTeacher?.id || '';

    const created = await dataService.createClassSubjectNote({
      class_id: formData.class_id,
      subject_id: formData.subject_id,
      teacher_id: teacherId,
      teacher_name: teacherName,
      title: formData.title.trim(),
      content: formData.content.trim(),
      attachment_url: formData.attachment_url || null,
      attachment_name: formData.attachment_name || null,
      attachment_size: formData.attachment_size || null,
    });

    setNotes(dataService.getClassSubjectNotes());
    setIsCreateOpen(false);
    toast.success(`Note "${created.title}" published successfully.`);

    } catch (error) { reportSchoolError(error); }
  };

  const handleDeleteConfirm = async () => {
    try {
    if (!noteToDelete) return;
    await dataService.deleteClassSubjectNote(noteToDelete);
    setNotes(dataService.getClassSubjectNotes());
    setNoteToDelete(null);
    toast.success('Note removed successfully.');

    } catch (error) { reportSchoolError(error); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Class & Subject Academic Notes"
        description="Share revision tips, assignment guidelines, and syllabus notes directly with classes."
        action={
          <div className="flex items-center gap-2">
            {isTeacher && (
              <Badge variant="outline" className="border-blue-300 text-blue-700 bg-blue-50 font-medium">
                Teacher View ({allowedSubjects.length} Assigned Subjects)
              </Badge>
            )}
            <Button onClick={handleOpenCreate} size="sm" className="gap-1.5 shadow-xs">
              <Plus className="h-4 w-4" />
              <span>Post New Note</span>
            </Button>
          </div>
        }
      />

      {/* Filter Toolbar */}
      <div className="bg-card p-4 rounded-xl border border-border shadow-xs flex flex-col md:flex-row items-center gap-3 justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search notes or teachers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-xs h-9"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="text-xs h-9 rounded-md border border-input bg-background px-3 py-1 shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring w-full md:w-auto"
          >
            <option value="all">All Classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.name}
              </option>
            ))}
          </select>

          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="text-xs h-9 rounded-md border border-input bg-background px-3 py-1 shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring w-full md:w-auto"
          >
            <option value="all">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name} ({sub.code || 'Core'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Academic Notes Found"
          description="Post subject notes and guidance for students to access on the portal."
          actionLabel="Post New Note"
          onAction={handleOpenCreate}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotes.map((note) => {
            const cls = classes.find((c) => c.id === note.class_id);
            const sub = subjects.find((s) => s.id === note.subject_id);

            return (
              <Card key={note.id} className="shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="outline" className="text-[10px] font-bold border-primary/20 text-primary bg-primary/5">
                          {cls?.name || 'Class'}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className={
                            sub?.subject_type === 'elective'
                              ? 'text-[10px] bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                              : 'text-[10px]'
                          }
                        >
                          {sub?.name || 'Subject'}
                        </Badge>
                      </div>
                      <h4 className="font-bold text-base text-foreground leading-snug">
                        {note.title}
                      </h4>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      onClick={() => setNoteToDelete(note.id)}
                      title="Delete note"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
                    {note.content}
                  </p>

                  {/* Attachment Chip */}
                  {note.attachment_url && (
                    <div className="pt-1">
                      <LearningFile source={note.attachment_url} filename={note.attachment_name || undefined}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 text-xs font-bold transition-colors shadow-2xs"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate max-w-[220px]">{note.attachment_name || 'Download Attachment'}</span>
                        {note.attachment_size && (
                          <span className="text-[10px] opacity-75 font-normal">
                            ({Math.round(note.attachment_size / 1024)} KB)
                          </span>
                        )}
                      </LearningFile>
                    </div>
                  )}

                  <div className="pt-3 border-t border-border flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {note.teacher_name}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(note.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create Note Modal */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Post Class &amp; Subject Note</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Target Class *</label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs"
                  value={formData.class_id}
                  onChange={(e) => {
                    const cid = e.target.value;
                    const subs = allowedSubjects.filter((s) => s.class_id === cid);
                    setFormData({
                      ...formData,
                      class_id: cid,
                      subject_id: subs[0]?.id || '',
                    });
                  }}
                  required
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Subject *</label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs"
                  value={formData.subject_id}
                  onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                  required
                >
                  {modalSubjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.subject_type})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Note Title *</label>
              <Input
                placeholder="e.g. Calculus Midterm Study Guidelines"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                required
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Content &amp; Study Instructions *</label>
              <textarea
                rows={4}
                placeholder="Write revision guidance, essential questions, or formula references..."
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                required
                className="w-full text-xs rounded-md border border-input bg-background p-2.5 shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>

            {/* Document / File Attachment */}
            <div className="space-y-2 p-3 bg-muted/40 rounded-xl border border-border/70">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Paperclip className="h-3.5 w-3.5 text-primary" />
                  <span>Attach Document or File</span>
                </label>
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, attachment_source: 'upload' })}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                      formData.attachment_source === 'upload'
                        ? 'bg-primary text-primary-foreground font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Upload File
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, attachment_source: 'link' })}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                      formData.attachment_source === 'link'
                        ? 'bg-primary text-primary-foreground font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Web Link
                  </button>
                </div>
              </div>

              {formData.attachment_source === 'upload' ? (
                <div className="space-y-2">
                  <label className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/50 hover:bg-card/50 transition-colors">
                    <Upload className="h-5 w-5 text-muted-foreground mb-1" />
                    <span className="text-xs font-bold text-foreground">Click to upload from device</span>
                    <span className="text-[10px] text-muted-foreground mt-0.5">
                      PDF, DOCX, TXT, PNG, JPG (Max 5MB)
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const error = validateUpload(file, 'document');
                          if (error) {
                            toast.error(error);
                            e.currentTarget.value = '';
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            setFormData({
                              ...formData,
                              attachment_url: ev.target?.result as string,
                              attachment_name: file.name,
                              attachment_size: file.size,
                            });
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                  {formData.attachment_name && (
                    <div className="flex items-center justify-between p-2 rounded-lg bg-primary/10 border border-primary/20 text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="h-4 w-4 text-primary shrink-0" />
                        <span className="font-semibold text-foreground truncate">{formData.attachment_name}</span>
                        {formData.attachment_size && (
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            ({Math.round(formData.attachment_size / 1024)} KB)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({ ...formData, attachment_url: '', attachment_name: '', attachment_size: null })
                        }
                        className="text-xs text-rose-500 hover:text-rose-600 font-bold ml-2 shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Input
                  placeholder="https://example.com/notes.pdf"
                  value={formData.attachment_url}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      attachment_url: e.target.value,
                      attachment_name: e.target.value.split('/').pop() || 'Web Resource',
                      attachment_size: null,
                    })
                  }
                  className="text-xs"
                />
              )}
            </div>

            <DialogFooter className="pt-2 border-t">
              <Button type="button" variant="ghost" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Post Note</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={!!noteToDelete}
        onOpenChange={(open) => !open && setNoteToDelete(null)}
        title="Delete Academic Note"
        description="Are you sure you want to remove this academic note? It will no longer be visible on student scorecards."
        confirmLabel="Delete Note"
        onConfirm={handleDeleteConfirm}
        variant="destructive"
      />
    </div>
  );
}
