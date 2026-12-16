import { reportSchoolError } from '@/services/reportSchoolError';
import { useState } from 'react';
import { schoolService as dataService } from '@/services/dataService';
import { PageHeader, Button, Card, CardHeader, CardTitle, CardContent, Badge, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Input } from '@/components/ui';
import { BookOpen, Plus, GraduationCap, Award, Edit, Trash2 } from 'lucide-react';
import type { SubjectRecord } from '@/types';

export default function SubjectsPage() {
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [subjectList, setSubjectList] = useState<SubjectRecord[]>(() => dataService.getSubjects());
  const classes = dataService.getClasses();
  const teachers = dataService.getTeachers();

  const [openModal, setOpenModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null);
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [maxMarks, setMaxMarks] = useState('100');
  const [passingMarks, setPassingMarks] = useState('35');
  const [subjectType, setSubjectType] = useState<SubjectRecord['subject_type']>('core');

  const displayedSubjects = selectedClassId
    ? subjectList.filter((s) => s.class_id === selectedClassId)
    : subjectList;

  const handleOpenAdd = () => {
    setEditingSubject(null);
    setClassId(selectedClassId || classes[0]?.id || '');
    setName('');
    setCode('');
    setTeacherId('');
    setMaxMarks('100');
    setPassingMarks('35');
    setSubjectType('core');
    setOpenModal(true);
  };

  const handleOpenEdit = (sbj: SubjectRecord) => {
    setEditingSubject(sbj);
    setClassId(sbj.class_id);
    setName(sbj.name);
    setCode(sbj.code || '');
    setTeacherId(sbj.teacher_id || '');
    setMaxMarks(String(sbj.max_marks || 100));
    setPassingMarks(String(sbj.passing_marks || 35));
    setSubjectType(sbj.subject_type);
    setOpenModal(true);
  };

  const handleDelete = async (id: string, subjectName: string) => {
    try {
    if (!confirm(`Are you sure you want to delete "${subjectName}"?`)) return;
    await dataService.deleteSubject(id);
    setSubjectList(dataService.getSubjects());

    } catch (error) { reportSchoolError(error); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!name.trim() || !classId) return;

    if (editingSubject) {
      await dataService.updateSubject(editingSubject.id, {
        class_id: classId,
        name,
        code: code || null,
        teacher_id: teacherId || null,
        max_marks: Number(maxMarks) || 100,
        passing_marks: Number(passingMarks) || 35,
        subject_type: subjectType,
      });
    } else {
      await dataService.createSubject({
        name,
        code: code || null,
        class_id: classId,
        section_id: null,
        teacher_id: teacherId || null,
        max_marks: Number(maxMarks) || 100,
        passing_marks: Number(passingMarks) || 35,
        weightage: 100,
        subject_type: subjectType,
        status: 'active',
      });
    }

    setSubjectList(dataService.getSubjects());
    setOpenModal(false);
    setEditingSubject(null);
    setName('');
    setCode('');
    setTeacherId('');

    } catch (error) { reportSchoolError(error); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subjects Curriculum"
        description="Configure academic subjects, passing criteria, and assigned faculty across all grade levels"
        action={
          <Button onClick={handleOpenAdd} className="gap-1.5 font-bold shadow-md">
            <Plus className="h-4 w-4" /> Add Subject
          </Button>
        }
      />

      {/* Class filter tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b pb-3">
        <button
          onClick={() => setSelectedClassId('')}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
            selectedClassId === '' ? 'bg-primary text-primary-foreground shadow-xs' : 'bg-muted text-muted-foreground hover:bg-accent'
          }`}
        >
          All Classes ({subjectList.length})
        </button>
        {classes.map((c) => {
          const count = subjectList.filter((s) => s.class_id === c.id).length;
          return (
            <button
              key={c.id}
              onClick={() => setSelectedClassId(c.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedClassId === c.id ? 'bg-primary text-primary-foreground shadow-xs' : 'bg-muted text-muted-foreground hover:bg-accent'
              }`}
            >
              {c.name} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {displayedSubjects.map((sbj) => (
          <Card key={sbj.id} className="hover:border-primary/50 transition-colors flex flex-col justify-between">
            <div>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold">{sbj.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">{sbj.code || 'SUB-01'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={sbj.subject_type === 'core' ? 'default' : 'secondary'}>
                    {sbj.subject_type}
                  </Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => handleOpenEdit(sbj)}
                    title="Edit Subject"
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(sbj.id, sbj.name)}
                    title="Delete Subject"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5 pt-2 text-xs">
                <div className="flex items-center justify-between border-t pt-2">
                  <span className="text-muted-foreground">Class Standard</span>
                  <span className="font-semibold text-foreground">{sbj.class?.name || 'Assigned Class'}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Award className="h-3.5 w-3.5" /> Marks Schema
                  </span>
                  <span className="font-medium text-foreground">
                    Max: {sbj.max_marks || 100} (Pass: {sbj.passing_marks || 35})
                  </span>
                </div>

                <div className="flex items-center justify-between border-t pt-2">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <GraduationCap className="h-3.5 w-3.5" /> Assigned Faculty
                  </span>
                  <span className="font-semibold text-foreground">
                    {sbj.teacher ? `${sbj.teacher.first_name} ${sbj.teacher.last_name}` : 'Unassigned'}
                  </span>
                </div>
              </CardContent>
            </div>
          </Card>
        ))}
      </div>

      {/* Add / Edit Subject Modal */}
      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSubject ? 'Edit Subject' : 'Add New Subject'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Select Class *</label>
              <select
                required
                className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Subject Name *</label>
              <Input
                required
                placeholder="e.g. Mathematics, Science, French"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Subject Code</label>
                <Input
                  placeholder="e.g. MATH-10"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Subject Type</label>
                <select
                  className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm"
                  value={subjectType}
                  onChange={(e) => setSubjectType(e.target.value as any)}
                >
                  <option value="core">Core</option>
                  <option value="optional">Optional</option>
                  <option value="practical">Practical</option>
                  <option value="elective">Elective</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Maximum Marks</label>
                <Input
                  type="number"
                  value={maxMarks}
                  onChange={(e) => setMaxMarks(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Passing Marks</label>
                <Input
                  type="number"
                  value={passingMarks}
                  onChange={(e) => setPassingMarks(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Assigned Subject Teacher</label>
              <select
                className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
              >
                <option value="">Select a teacher (optional)</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.first_name} {t.last_name} ({t.department || 'Faculty'})
                  </option>
                ))}
              </select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenModal(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingSubject ? 'Save Changes' : 'Create Subject'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
