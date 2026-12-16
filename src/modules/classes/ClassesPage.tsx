import { reportSchoolError } from '@/services/reportSchoolError';
import { useState } from 'react';
import { schoolService as dataService } from '@/services/dataService';
import { PageHeader, Button, Card, CardHeader, CardTitle, CardContent, Badge, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Input } from '@/components/ui';
import { School, Plus, Users, Layers, UserCheck, Edit, Trash2 } from 'lucide-react';
import type { ClassRecord } from '@/types';

export default function ClassesPage() {
  const [classes, setClasses] = useState<ClassRecord[]>(dataService.getClasses());
  const teachers = dataService.getTeachers();
  const academicYears = dataService.getAcademicYears();
  const currentYear = academicYears.find((y) => y.is_current) || academicYears[0];

  const [openModal, setOpenModal] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRecord | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [description, setDescription] = useState('');

  const handleOpenAdd = () => {
    setEditingClass(null);
    setName('');
    setCode('');
    setTeacherId('');
    setDescription('');
    setOpenModal(true);
  };

  const handleOpenEdit = (cls: ClassRecord) => {
    setEditingClass(cls);
    setName(cls.name);
    setCode(cls.code || '');
    setTeacherId(cls.class_teacher_id || '');
    setDescription(cls.description || '');
    setOpenModal(true);
  };

  const handleDelete = async (id: string, className: string) => {
    try {
    if (!confirm(`Are you sure you want to delete "${className}"? This will also remove associated section allocations.`)) return;
    await dataService.deleteClass(id);
    setClasses(dataService.getClasses());

    } catch (error) { reportSchoolError(error); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!name.trim()) return;

    if (editingClass) {
      await dataService.updateClass(editingClass.id, {
        name,
        code: code || undefined,
        class_teacher_id: teacherId || undefined,
        description: description || undefined,
      });
    } else {
      await dataService.createClass({
        name,
        code: code || undefined,
        academic_year_id: currentYear.id,
        class_teacher_id: teacherId || undefined,
        description: description || undefined,
      });
    }

    setClasses(dataService.getClasses());
    setOpenModal(false);
    setEditingClass(null);
    setName('');
    setCode('');
    setTeacherId('');
    setDescription('');

    } catch (error) { reportSchoolError(error); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Classes Management"
        description="Configure academic grades, homeroom teachers, and class divisions across your institution"
        action={
          <Button onClick={handleOpenAdd} className="gap-1.5 font-bold shadow-md">
            <Plus className="h-4 w-4" /> Add Class
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((cls) => (
          <Card key={cls.id} className="hover:border-primary/50 transition-colors flex flex-col justify-between">
            <div>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <School className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-bold">{cls.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">{cls.code || 'Grade Standard'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={cls.status === 'active' ? 'success' : 'secondary'}>
                    {cls.status}
                  </Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                    onClick={() => handleOpenEdit(cls)}
                    title="Edit Class"
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                    onClick={() => handleDelete(cls.id, cls.name)}
                    title="Delete Class"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pt-2">
                {cls.description && (
                  <p className="text-xs text-muted-foreground">{cls.description}</p>
                )}

                <div className="grid grid-cols-2 gap-2 text-xs border-t pt-3">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Layers className="h-3.5 w-3.5" />
                    <span>{cls._count?.sections || 0} Sections</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Users className="h-3.5 w-3.5" />
                    <span>{cls._count?.enrollments || 0} Students</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs border-t pt-2 text-foreground">
                  <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>
                    Homeroom: <strong>{cls.class_teacher ? `${cls.class_teacher.first_name} ${cls.class_teacher.last_name}` : 'Unassigned'}</strong>
                  </span>
                </div>
              </CardContent>
            </div>
          </Card>
        ))}
      </div>

      {/* Add / Edit Class Modal */}
      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingClass ? 'Edit Class' : 'Add New Class'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Class Name *</label>
              <Input
                required
                placeholder="e.g. Class 11, Grade 5, Year 9, Nursery"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Class Code</label>
              <Input
                placeholder="e.g. C11, G5, Y9"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Homeroom Class Teacher</label>
              <select
                className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
              >
                <option value="">Select a teacher (optional)</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.first_name} {t.last_name} ({t.designation})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Description</label>
              <Input
                placeholder="Brief notes or description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenModal(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingClass ? 'Save Changes' : 'Create Class'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
