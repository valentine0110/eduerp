import { reportSchoolError } from '@/services/reportSchoolError';
import { useState } from 'react';
import { schoolService as dataService } from '@/services/dataService';
import { PageHeader, Button, Card, CardHeader, CardTitle, CardContent, Badge, Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, Input } from '@/components/ui';
import { LayoutGrid, Plus, Users, DoorOpen, Edit, Trash2 } from 'lucide-react';
import type { SectionRecord } from '@/types';

export default function SectionsPage() {
  const [sections, setSections] = useState<SectionRecord[]>(dataService.getSections());
  const classes = dataService.getClasses();
  const teachers = dataService.getTeachers();

  const [openModal, setOpenModal] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionRecord | null>(null);
  const [classId, setClassId] = useState(classes[0]?.id || '');
  const [name, setName] = useState('');
  const [room, setRoom] = useState('');
  const [capacity, setCapacity] = useState('40');
  const [teacherId, setTeacherId] = useState('');

  const handleOpenAdd = () => {
    setEditingSection(null);
    setClassId(classes[0]?.id || '');
    setName('');
    setRoom('');
    setCapacity('40');
    setTeacherId('');
    setOpenModal(true);
  };

  const handleOpenEdit = (sec: SectionRecord) => {
    setEditingSection(sec);
    setClassId(sec.class_id);
    setName(sec.name);
    setRoom(sec.room || '');
    setCapacity(String(sec.capacity || 40));
    setTeacherId(sec.class_teacher_id || '');
    setOpenModal(true);
  };

  const handleDelete = async (id: string, sectionName: string) => {
    try {
    if (!confirm(`Are you sure you want to delete Section "${sectionName}"?`)) return;
    await dataService.deleteSection(id);
    setSections(dataService.getSections());

    } catch (error) { reportSchoolError(error); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!name.trim() || !classId) return;

    if (editingSection) {
      await dataService.updateSection(editingSection.id, {
        class_id: classId,
        name,
        room: room || undefined,
        capacity: Number(capacity) || 40,
        class_teacher_id: teacherId || undefined,
      });
    } else {
      await dataService.createSection({
        class_id: classId,
        name,
        room: room || undefined,
        capacity: Number(capacity) || 40,
        class_teacher_id: teacherId || undefined,
      });
    }

    setSections(dataService.getSections());
    setOpenModal(false);
    setEditingSection(null);
    setName('');
    setRoom('');
    setTeacherId('');

    } catch (error) { reportSchoolError(error); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sections Management"
        description="Configure class sections, student capacities, and assigned classrooms across your campus"
        action={
          <Button onClick={handleOpenAdd} className="gap-1.5 font-bold shadow-md">
            <Plus className="h-4 w-4" /> Add Section
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((sec) => {
          const parentClass = classes.find((c) => c.id === sec.class_id);
          const teacher = teachers.find((t) => t.id === sec.class_teacher_id);
          return (
            <Card key={sec.id} className="hover:border-primary/50 transition-colors flex flex-col justify-between">
              <div>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <LayoutGrid className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold">
                        {parentClass?.name || 'Class'} - Section {sec.name}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground">{sec.code || `Sec ${sec.name}`}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={sec.status === 'active' ? 'success' : 'secondary'}>
                      {sec.status}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                      onClick={() => handleOpenEdit(sec)}
                      title="Edit Section"
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDelete(sec.id, `${parentClass?.name || 'Class'} - ${sec.name}`)}
                      title="Delete Section"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5 pt-2 text-xs">
                  <div className="flex items-center justify-between border-t pt-2.5">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <DoorOpen className="h-3.5 w-3.5" /> Room
                    </span>
                    <span className="font-semibold text-foreground">{sec.room || 'Room 101'}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <Users className="h-3.5 w-3.5" /> Capacity
                    </span>
                    <span className="font-semibold text-foreground">{sec.capacity || 40} seats</span>
                  </div>

                  <div className="flex items-center justify-between border-t pt-2">
                    <span className="text-muted-foreground">Section Teacher</span>
                    <span className="font-medium text-foreground">
                      {teacher ? `${teacher.first_name} ${teacher.last_name}` : 'Unassigned'}
                    </span>
                  </div>
                </CardContent>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Add / Edit Section Dialog */}
      <Dialog open={openModal} onOpenChange={setOpenModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingSection ? 'Edit Section' : 'Add New Section'}</DialogTitle>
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
              <label className="text-xs font-medium">Section Name *</label>
              <Input
                required
                placeholder="e.g. A, B, C or Blue, Green, North"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Room Number / Lab</label>
                <Input
                  placeholder="e.g. Room 204"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium">Max Capacity</label>
                <Input
                  type="number"
                  placeholder="40"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Section Homeroom Teacher</label>
              <select
                className="w-full rounded-md border border-input bg-transparent px-3 py-1.5 text-sm"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
              >
                <option value="">Select a teacher (optional)</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.first_name} {t.last_name}
                  </option>
                ))}
              </select>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpenModal(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingSection ? 'Save Changes' : 'Create Section'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
