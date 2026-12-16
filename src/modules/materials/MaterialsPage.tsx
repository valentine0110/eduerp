import { attachmentHref } from '@/lib/attachment';
import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
import {
  PageHeader,
  StatCard,
  Badge,
  Button,
  Input,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  EmptyState,
  ConfirmDialog,
} from '@/components/ui';
import {
  FolderOpen,
  FileText,
  Video,
  FileCode,
  Link as LinkIcon,
  Plus,
  Search,
  ExternalLink,
  BookOpen,
  User,
  Trash2,
  Upload,
  Download,
  Paperclip,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import { validateUpload } from '@/lib/files';
import type { StudyMaterialRecord } from '@/types';

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<StudyMaterialRecord[]>(() => dataService.getMaterials());
  const classes = useMemo(() => dataService.getClasses(), []);
  const subjects = useMemo(() => dataService.getSubjects(), []);
  const teachers = useMemo(() => dataService.getTeachers(), []);

  // Filter states
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Upload modal state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [materialType, setMaterialType] = useState<'pdf' | 'video' | 'link' | 'document' | 'question_paper'>('pdf');
  const [fileUrl, setFileUrl] = useState('');
  const [uploadSource, setUploadSource] = useState<'device' | 'link'>('device');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [teacherId, setTeacherId] = useState(teachers[0]?.id || '');
  const [materialToDelete, setMaterialToDelete] = useState<string | null>(null);

  // Stats
  const pdfCount = useMemo(() => materials.filter((m) => m.material_type === 'pdf' || m.material_type === 'document').length, [materials]);
  const videoCount = useMemo(() => materials.filter((m) => m.material_type === 'video').length, [materials]);
  const qpCount = useMemo(() => materials.filter((m) => m.material_type === 'question_paper').length, [materials]);

  // Filtered materials
  const filteredMaterials = useMemo(() => {
    return materials.filter((mat) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = !q || mat.title.toLowerCase().includes(q) || (mat.description && mat.description.toLowerCase().includes(q));
      const matchesClass = selectedClass === 'all' || mat.class_id === selectedClass;
      const matchesSubject = selectedSubject === 'all' || mat.subject_id === selectedSubject;
      const matchesType = selectedType === 'all' || mat.material_type === selectedType;
      return matchesSearch && matchesClass && matchesSubject && matchesType;
    });
  }, [materials, searchQuery, selectedClass, selectedSubject, selectedType]);

  const handleUpload = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!title.trim()) {
      alert('Please enter a title for the study material.');
      return;
    }

    const newMat = await dataService.createMaterial({
      title: title.trim(),
      description: description.trim() || null,
      class_id: classId || null,
      subject_id: subjectId || null,
      material_type: materialType,
      file_url: fileUrl.trim() || '/files/sample-doc.pdf',
      external_url: materialType === 'video' || materialType === 'link' ? fileUrl.trim() : null,
      teacher_id: teacherId || null,
      status: 'published',
    });

    setMaterials([newMat, ...materials]);
    setIsUploadOpen(false);
    // Reset form
    setTitle('');
    setDescription('');
    setFileUrl('');

    } catch (error) { reportSchoolError(error); }
  };

  const handleDelete = (id: string) => {
    setMaterialToDelete(id);
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'video':
        return <Video className="h-5 w-5 text-red-500" />;
      case 'pdf':
        return <FileText className="h-5 w-5 text-blue-500" />;
      case 'link':
        return <LinkIcon className="h-5 w-5 text-indigo-500" />;
      case 'question_paper':
        return <FileCode className="h-5 w-5 text-emerald-500" />;
      default:
        return <FileText className="h-5 w-5 text-gray-500" />;
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'video':
        return <Badge variant="destructive">Video Lecture</Badge>;
      case 'pdf':
        return <Badge variant="info">PDF Document</Badge>;
      case 'link':
        return <Badge variant="secondary">Web Link</Badge>;
      case 'question_paper':
        return <Badge variant="success">Question Paper</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Study Materials & Resources"
        description="Central digital library for class notes, recorded video lectures, question papers, and study guides."
        action={
          <Button onClick={() => setIsUploadOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Upload Material
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Repository"
          value={materials.length}
          description="Active learning assets"
          icon={FolderOpen}
        />
        <StatCard
          title="Notes & PDFs"
          value={pdfCount}
          description="Downloadable documents"
          icon={FileText}
        />
        <StatCard
          title="Video Lectures"
          value={videoCount}
          description="Interactive explanations"
          icon={Video}
        />
        <StatCard
          title="Question Papers"
          value={qpCount}
          description="Exam preparation sets"
          icon={FileCode}
        />
      </div>

      {/* Filters Bar */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search topic, title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Class Filter */}
            <div>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Subject Filter */}
            <div>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Type Filter */}
            <div>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">All Material Types</option>
                <option value="pdf">PDF Notes</option>
                <option value="video">Video Lectures</option>
                <option value="question_paper">Question Papers</option>
                <option value="link">Reference Links</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Materials Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredMaterials.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={FolderOpen}
              title="No Study Materials Found"
              description="No resources match the selected class or subject filters. Upload one to get started!"
              actionLabel="Upload First Material"
              onAction={() => setIsUploadOpen(true)}
            />
          </div>
        ) : (
          filteredMaterials.map((mat) => {
            const cls = classes.find((c) => c.id === mat.class_id);
            const sbj = subjects.find((s) => s.id === mat.subject_id);
            const tch = teachers.find((t) => t.id === mat.teacher_id);
            const targetUrl = mat.file_url || mat.external_url || '#';

            return (
              <Card key={mat.id} className="flex flex-col justify-between hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="p-2.5 rounded-lg bg-muted/60">
                      {getTypeIcon(mat.material_type)}
                    </div>
                    <div className="flex items-center gap-1">
                      {getTypeBadge(mat.material_type)}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        title="Delete material"
                        onClick={() => handleDelete(mat.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <CardTitle className="text-base font-bold mt-2 line-clamp-1">
                    {mat.title}
                  </CardTitle>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground pt-1">
                    <span className="font-semibold text-primary">{cls?.name || 'Class 10'}</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <BookOpen className="h-3 w-3" /> {sbj?.name || 'General Subject'}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-0">
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {mat.description || 'Comprehensive curriculum study material provided by faculty.'}
                  </p>

                  <div className="pt-3 border-t flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{tch ? `${tch.first_name} ${tch.last_name}` : 'Subject Faculty'}</span>
                    </div>

                    <a
                      href={attachmentHref(targetUrl)}
                      download={targetUrl?.startsWith('data:') || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      <span>{mat.material_type === 'video' ? 'Watch Video' : 'Open Resource'}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Upload Material Modal */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Study Material</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Material Title *</label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 4 Trigonometry Notes"
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of topics covered..."
                className="mt-1 w-full rounded-md border border-input bg-background p-2.5 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Class *</label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Subject *</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Material Type *</label>
                <select
                  value={materialType}
                  onChange={(e) => setMaterialType(e.target.value as any)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="pdf">PDF Document</option>
                  <option value="video">Video Lecture</option>
                  <option value="question_paper">Question Paper</option>
                  <option value="document">General Document</option>
                  <option value="link">Web Reference Link</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Assigned Teacher</label>
                <select
                  value={teacherId}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.first_name} {t.last_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Attachment Source: Device vs Web Link */}
            <div className="space-y-2 p-3 bg-muted/40 rounded-xl border border-border/70">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Paperclip className="h-3.5 w-3.5 text-primary" />
                  <span>Resource File / URL *</span>
                </label>
                <div className="flex items-center gap-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setUploadSource('device')}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                      uploadSource === 'device'
                        ? 'bg-primary text-primary-foreground font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Upload from Device
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadSource('link')}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                      uploadSource === 'link'
                        ? 'bg-primary text-primary-foreground font-bold'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Web Link
                  </button>
                </div>
              </div>

              {uploadSource === 'device' ? (
                <div className="space-y-2">
                  <label className="flex flex-col items-center justify-center p-3.5 border-2 border-dashed border-border rounded-xl cursor-pointer hover:border-primary/50 hover:bg-card/50 transition-colors">
                    <Upload className="h-5 w-5 text-muted-foreground mb-1" />
                    <span className="text-xs font-bold text-foreground">Click to upload from device</span>
                    <span className="text-[10px] text-muted-foreground mt-0.5">
                      PDF, DOCX, Video, Images (Max 10MB)
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const error = validateUpload(file, 'learning-resource');
                          if (error) {
                            reportSchoolError(new Error(error));
                            e.currentTarget.value = '';
                            return;
                          }
                          setUploadedFileName(file.name);
                          const reader = new FileReader();
                          reader.onload = (ev) => {
                            setFileUrl(ev.target?.result as string);
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                  {uploadedFileName && (
                    <div className="flex items-center justify-between p-2 rounded-lg bg-primary/10 border border-primary/20 text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <FileText className="h-4 w-4 text-primary shrink-0" />
                        <span className="font-semibold text-foreground truncate">{uploadedFileName}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFileName('');
                          setFileUrl('');
                        }}
                        className="text-xs text-rose-500 hover:text-rose-600 font-bold ml-2 shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Input
                  required
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  placeholder="https://... or /files/notes.pdf"
                  className="mt-1"
                />
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsUploadOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Upload Resource</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!materialToDelete}
        onOpenChange={(open) => !open && setMaterialToDelete(null)}
        title="Delete Study Material"
        description="Are you sure you want to delete this study material resource? Students and teachers will no longer be able to download or view it."
        confirmLabel="Delete Material"
        variant="destructive"
        onConfirm={async () => {
    try {
          if (materialToDelete) {
            await dataService.deleteMaterial(materialToDelete);
            setMaterials((prev) => prev.filter((m) => m.id !== materialToDelete));
            setMaterialToDelete(null);
          }

    } catch (error) { reportSchoolError(error); }
  }}
      />
    </div>
  );
}
