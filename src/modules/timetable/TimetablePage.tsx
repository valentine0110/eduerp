import { WEEK, schoolWeek, scheduleError } from '@/lib/schoolWeek';
import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import type { TimetableEntry, ClassRecord, SectionRecord, SubjectRecord, TeacherRecord, PeriodDefinition } from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Clock,
  Plus,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  School,
  GraduationCap,
  DoorOpen,
  Printer,
  Sparkles,
  Settings,
  Sliders,
} from 'lucide-react';


const SUBJECT_COLORS = [
  'bg-blue-50 border-blue-200 text-blue-900 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-300',
  'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300',
  'bg-purple-50 border-purple-200 text-purple-900 dark:bg-purple-950/40 dark:border-purple-800 dark:text-purple-300',
  'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300',
  'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300',
  'bg-cyan-50 border-cyan-200 text-cyan-900 dark:bg-cyan-950/40 dark:border-cyan-800 dark:text-cyan-300',
];

export default function TimetablePage() {
  const workingDays = schoolWeek(dataService.getSettings().working_days);
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [viewMode, setViewMode] = useState<'class' | 'teacher'>('class');
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [sections, setSections] = useState<SectionRecord[]>([]);
  const [subjects, setSubjects] = useState<SubjectRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [allTimetable, setAllTimetable] = useState<TimetableEntry[]>([]);

  // Selection filters
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');

  // Bell Schedule and Custom Periods state
  const [periodSchedule, setPeriodSchedule] = useState<PeriodDefinition[]>(() => dataService.getPeriodSchedule());
  const [isBellScheduleOpen, setIsBellScheduleOpen] = useState(false);
  const [bellScheduleDraft, setBellScheduleDraft] = useState<PeriodDefinition[]>(() => dataService.getPeriodSchedule());
  const [isCustomTiming, setIsCustomTiming] = useState(false);

  // Add Timetable Slot Modal state
  const [isSlotModalOpen, setIsSlotModalOpen] = useState(false);
  const [slotToDelete, setSlotToDelete] = useState<string | null>(null);
  const [modalFeedback, setModalFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const [slotFormData, setSlotFormData] = useState({
    day: workingDays[0],
    period: 1,
    start_time: '08:30',
    end_time: '09:15',
    class_id: '',
    section_id: '',
    subject_id: '',
    teacher_id: '',
    room: 'Room 301',
  });

  const handleApplyPresetStart = (startHour: string, durationMin = 45) => {
    const [startH, startM] = startHour.split(':').map(Number);
    let currentMinutes = startH * 60 + startM;
    const newSchedule: PeriodDefinition[] = [];

    for (let p = 1; p <= 8; p++) {
      const pStartH = Math.floor(currentMinutes / 60);
      const pStartM = currentMinutes % 60;
      const startStr = `${String(pStartH).padStart(2, '0')}:${String(pStartM).padStart(2, '0')}`;

      currentMinutes += durationMin;
      const pEndH = Math.floor(currentMinutes / 60);
      const pEndM = currentMinutes % 60;
      const endStr = `${String(pEndH).padStart(2, '0')}:${String(pEndM).padStart(2, '0')}`;

      newSchedule.push({
        period: p,
        label: `Period ${p}`,
        startTime: startStr,
        endTime: endStr,
      });

      // Recess after period 4
      if (p === 4) {
        currentMinutes += 45;
      }
    }

    setBellScheduleDraft(newSchedule);
  };

  const handleSaveBellSchedule = async () => {
    try {
    const saved = await dataService.savePeriodSchedule(bellScheduleDraft);
    setPeriodSchedule(saved);
    setIsBellScheduleOpen(false);

    } catch (error) { reportSchoolError(error); }
  };

  const loadData = () => {
    const loadedClasses = dataService.getClasses();
    const loadedSections = dataService.getSections();
    const loadedSubjects = dataService.getSubjects();
    const loadedTeachers = dataService.getTeachers();
    const loadedTimetable = dataService.getTimetable();

    setClasses(loadedClasses);
    setSections(loadedSections);
    setSubjects(loadedSubjects);
    setTeachers(loadedTeachers);
    setAllTimetable(loadedTimetable);

    if (loadedClasses.length > 0 && !selectedClassId) {
      setSelectedClassId(loadedClasses[0].id);
    }
    if (loadedTeachers.length > 0 && !selectedTeacherId) {
      setSelectedTeacherId(loadedTeachers[0].id);
    }

    if (!slotFormData.class_id && loadedClasses.length > 0) {
      setSlotFormData((prev) => ({
        ...prev,
        class_id: loadedClasses[0].id,
        teacher_id: loadedTeachers[0]?.id || '',
      }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered sections for chosen class
  const classSections = useMemo(() => {
    return sections.filter((s) => s.class_id === selectedClassId);
  }, [sections, selectedClassId]);

  // Filtered subjects for modal class
  const modalSubjects = useMemo(() => {
    if (!slotFormData.class_id) return subjects;
    return subjects.filter((s) => s.class_id === slotFormData.class_id);
  }, [subjects, slotFormData.class_id]);

  useEffect(() => {
    if (modalSubjects.length > 0 && !modalSubjects.some((s) => s.id === slotFormData.subject_id)) {
      setSlotFormData((prev) => ({ ...prev, subject_id: modalSubjects[0].id }));
    }
  }, [modalSubjects, slotFormData.subject_id]);

  // Timetable entries displayed in the matrix based on viewMode
  const displayedEntries = useMemo(() => {
    if (viewMode === 'class') {
      let filtered = allTimetable.filter((t) => t.class_id === selectedClassId);
      if (selectedSectionId && selectedSectionId !== 'all') {
        filtered = filtered.filter((t) => t.section_id === selectedSectionId || !t.section_id);
      }
      return filtered;
    } else {
      return allTimetable.filter((t) => t.teacher_id === selectedTeacherId);
    }
  }, [allTimetable, viewMode, selectedClassId, selectedSectionId, selectedTeacherId]);

  const visibleDays = WEEK.filter(day => workingDays.includes(day) || displayedEntries.some(entry => entry.day === day));
  const bellError = scheduleError(bellScheduleDraft);

  // Helper to get entry at specific day & period
  const getSlotEntry = (day: string, period: number) => {
    return displayedEntries.find((e) => e.day === day && e.period === period);
  };

  // Conflict Detection Logic in Add Slot Modal
  const currentConflict = useMemo(() => {
    if (!isSlotModalOpen) return null;

    const { day, period, teacher_id, room, class_id } = slotFormData;

    // 1. Check if Teacher is already scheduled at this day and period
    if (teacher_id) {
      const clash = allTimetable.find(
        (e) => e.day === day && e.period === period && e.teacher_id === teacher_id
      );
      if (clash) {
        const teacherObj = teachers.find((t) => t.id === teacher_id);
        const clashClass = classes.find((c) => c.id === clash.class_id);
        return {
          type: 'teacher',
          message: `Teacher Conflict: ${teacherObj ? `${teacherObj.first_name} ${teacherObj.last_name}` : 'Teacher'} is already scheduled with ${clashClass?.name || 'another class'} during ${day} Period ${period}.`,
        };
      }
    }

    // 2. Check if Room is already occupied at this day and period
    if (room.trim()) {
      const roomNormalized = room.trim().toLowerCase();
      const clash = allTimetable.find(
        (e) => e.day === day && e.period === period && e.room && e.room.toLowerCase() === roomNormalized
      );
      if (clash) {
        const clashClass = classes.find((c) => c.id === clash.class_id);
        return {
          type: 'room',
          message: `Room Conflict: "${room}" is already occupied by ${clashClass?.name || 'another class'} during ${day} Period ${period}.`,
        };
      }
    }

    // 3. Check if Class already has a period assigned
    if (class_id) {
      const clash = allTimetable.find(
        (e) => e.day === day && e.period === period && e.class_id === class_id
      );
      if (clash) {
        const subj = subjects.find((s) => s.id === clash.subject_id);
        return {
          type: 'class',
          message: `Class Conflict: This class is already scheduled for "${subj?.name || 'another subject'}" during ${day} Period ${period}. Adding will replace or double-book.`,
        };
      }
    }

    return null;
  }, [slotFormData, allTimetable, isSlotModalOpen, teachers, classes, subjects]);

  // Open modal with preset day & period
  const handleQuickAddSlot = (day: string, period: number) => {
    const periodObj = periodSchedule.find((p) => p.period === period);
    setSlotFormData({
      day,
      period,
      start_time: periodObj?.startTime || '08:30',
      end_time: periodObj?.endTime || '09:15',
      class_id: selectedClassId || classes[0]?.id || '',
      section_id: selectedSectionId !== 'all' ? selectedSectionId : '',
      subject_id: modalSubjects[0]?.id || subjects[0]?.id || '',
      teacher_id: viewMode === 'teacher' ? selectedTeacherId : teachers[0]?.id || '',
      room: 'Room 301',
    });
    setIsCustomTiming(false);
    setModalFeedback(null);
    setIsSlotModalOpen(true);
  };

  // Save new timetable slot
  const handleSaveSlot = async () => {
    try {
    setModalFeedback(null);

    const result = await dataService.createTimetableSlot({
      class_id: slotFormData.class_id,
      section_id: slotFormData.section_id || null,
      subject_id: slotFormData.subject_id || null,
      teacher_id: slotFormData.teacher_id || null,
      day: slotFormData.day,
      period: Number(slotFormData.period),
      start_time: slotFormData.start_time,
      end_time: slotFormData.end_time,
      room: slotFormData.room || null,
    });

    if (!result.success) {
      setModalFeedback({ type: 'error', text: result.error || 'Conflict detected during slot creation.' });
      return;
    }

    setIsSlotModalOpen(false);
    loadData();

    } catch (error) { reportSchoolError(error); }
  };

  // Delete slot
  const handleDeleteSlot = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSlotToDelete(id);
  };

  // Print timetable
  const handlePrint = () => {
    window.print();
  };

  const selectedClassObj = classes.find((c) => c.id === selectedClassId);
  const selectedTeacherObj = teachers.find((t) => t.id === selectedTeacherId);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Weekly Schedule & Timetable"
        description="Comprehensive period matrix with intelligent conflict detection for teachers and examination rooms"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Button
                variant="outline"
                onClick={() => {
                  setBellScheduleDraft([...periodSchedule]);
                  setIsBellScheduleOpen(true);
                }}
                className="gap-2 text-xs"
              >
                <Clock className="h-4 w-4 text-primary" />
                <span>Configure Bell Schedule</span>
              </Button>
            )}
            <Button variant="outline" onClick={handlePrint} className="gap-2 text-xs">
              <Printer className="h-4 w-4" />
              Print Timetable
            </Button>
            <Button
              onClick={() => {
                handleQuickAddSlot(workingDays[0], 1);
              }}
              className="gap-2 text-xs"
            >
              <Plus className="h-4 w-4" />
              Add Timetable Slot
            </Button>
          </div>
        }
      />

      {/* Mode Selector & Filter Toolbar */}
      <Card>
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b">
            {/* View Mode Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground mr-1">View Schedule By:</span>
              <div className="inline-flex rounded-lg border bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('class')}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all ${
                    viewMode === 'class'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <School className="h-3.5 w-3.5" />
                  Class Timetable
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('teacher')}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-all ${
                    viewMode === 'teacher'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <GraduationCap className="h-3.5 w-3.5" />
                  Teacher Timetable
                </button>
              </div>
            </div>

            {/* Sub-label */}
            <div className="text-xs text-muted-foreground">
              {viewMode === 'class' ? (
                <span>
                  Showing weekly schedule for{' '}
                  <strong className="text-foreground">{selectedClassObj?.name || 'Class'}</strong>
                </span>
              ) : (
                <span>
                  Showing workload for{' '}
                  <strong className="text-foreground">
                    {selectedTeacherObj ? `${selectedTeacherObj.first_name} ${selectedTeacherObj.last_name}` : 'Faculty'}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* Dynamic Selectors depending on viewMode */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {viewMode === 'class' ? (
              <>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Class
                  </label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
                  >
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Section
                  </label>
                  <select
                    value={selectedSectionId}
                    onChange={(e) => setSelectedSectionId(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
                  >
                    <option value="all">All Sections</option>
                    {classSections.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        Section {sec.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <div className="p-2.5 rounded-lg bg-muted/40 w-full text-xs text-muted-foreground">
                    Total Scheduled Slots:{' '}
                    <strong className="text-foreground">{displayedEntries.length} periods</strong>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                    Faculty Member
                  </label>
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => setSelectedTeacherId(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
                  >
                    {teachers.map((tch) => (
                      <option key={tch.id} value={tch.id}>
                        {tch.first_name} {tch.last_name} ({tch.employee_id}) — {tch.department}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <div className="p-2.5 rounded-lg bg-muted/40 w-full text-xs text-muted-foreground">
                    Teaching Workload:{' '}
                    <strong className="text-foreground">{displayedEntries.length} periods/week</strong>
                  </div>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* WEEKLY TIMETABLE MATRIX */}
      <Card>
        <CardHeader className="pb-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg">
              {viewMode === 'class'
                ? `Weekly Matrix: ${selectedClassObj?.name || 'Class'}`
                : `Faculty Matrix: ${selectedTeacherObj?.first_name} ${selectedTeacherObj?.last_name}`}
            </CardTitle>
            <CardDescription className="text-xs">
              {periodSchedule.length} periods per day · {workingDays.map(day => day.slice(0, 3)).join(' · ')}
              {visibleDays.length > workingDays.length && <span className="block">Off-day lessons are still shown. Move or remove them to clear those columns.</span>}
            </CardDescription>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
              Scheduled Slot
            </span>
            <span className="flex items-center gap-1 ml-2">
              <span className="w-2.5 h-2.5 rounded-full bg-muted border inline-block" />
              Empty Period (Click to add)
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          <div className="border rounded-lg overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full text-xs border-collapse min-w-[800px] sm:min-w-[850px]">
              <thead>
                <tr className="bg-muted text-muted-foreground font-semibold">
                  <th className="p-3 border-r min-w-[110px] sm:min-w-[120px] text-left">Period / Time</th>
                  {visibleDays.map((day) => (
                    <th scope="col" key={day} className="p-3 border-r min-w-[160px] text-center font-bold">
                      {day}{!workingDays.includes(day) && ' (off)'}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {periodSchedule.map((pDef) => (
                  <React.Fragment key={pDef.period}>
                    {/* Insert Lunch Break Banner after period 4 */}
                    {pDef.period === 5 && (
                      <tr className="bg-muted/60 border-y">
                        <td
                          colSpan={visibleDays.length + 1}
                          className="py-2 px-4 text-center font-bold text-xs text-muted-foreground tracking-wider uppercase"
                        >
                          🍱 Recess &amp; Lunch Break
                        </td>
                      </tr>
                    )}

                    <tr className="hover:bg-muted/20">
                      {/* Period Header Column */}
                      <td className="p-3 border-r font-medium bg-muted/30">
                        <div className="font-bold text-foreground text-xs">{pDef.label}</div>
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5 font-mono">
                          <Clock className="h-3 w-3 shrink-0" />
                          {pDef.startTime} – {pDef.endTime}
                        </div>
                      </td>

                      {/* Day Columns */}
                      {visibleDays.map((day) => {
                        const entry = getSlotEntry(day, pDef.period);

                        if (entry) {
                          const colorIndex = (entry.subject?.name.charCodeAt(0) || 0) % SUBJECT_COLORS.length;
                          const colorClass = SUBJECT_COLORS[colorIndex];

                          return (
                            <td key={day} className="p-2 border-r align-top group relative">
                              <div
                                className={`p-2.5 rounded-lg border transition-all h-full flex flex-col justify-between ${colorClass}`}
                              >
                                <div className="space-y-1">
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-bold text-xs leading-tight">
                                      {entry.subject?.name || 'Subject'}
                                    </span>
                                    {isAdmin && (
                                      <button
                                        type="button"
                                        onClick={(e) => handleDeleteSlot(entry.id, e)}
                                        className="opacity-0 group-hover:opacity-100 hover:text-rose-600 transition-opacity p-0.5"
                                        title="Delete slot"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    )}
                                  </div>

                                  {viewMode === 'class' ? (
                                    <div className="text-[11px] flex items-center gap-1 text-inherit opacity-90">
                                      <GraduationCap className="h-3 w-3 flex-shrink-0" />
                                      <span className="truncate">
                                        {entry.teacher ? `${entry.teacher.first_name} ${entry.teacher.last_name}` : 'Teacher TBA'}
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="text-[11px] flex items-center gap-1 text-inherit opacity-90">
                                      <School className="h-3 w-3 flex-shrink-0" />
                                      <span>
                                        {classes.find((c) => c.id === entry.class_id)?.name || 'Class'}
                                        {entry.section_id && ` (${entry.section_id.replace('sec-', '').toUpperCase()})`}
                                      </span>
                                    </div>
                                  )}
                                </div>

                                <div className="mt-2 pt-1 border-t border-current/20 flex items-center justify-between text-[10px] opacity-80">
                                  <span className="flex items-center gap-1 truncate">
                                    <DoorOpen className="h-2.5 w-2.5 shrink-0" />
                                    <span className="truncate">{entry.room || 'Room TBA'}</span>
                                  </span>
                                  <span className="font-mono text-[9px] font-semibold shrink-0">
                                    {entry.start_time || pDef.startTime}–{entry.end_time || pDef.endTime}
                                  </span>
                                </div>
                              </div>
                            </td>
                          );
                        }

                        if (!workingDays.includes(day)) return <td key={day} className="border-r bg-muted/50" />;
                        // Empty cell
                        return (
                          <td
                            key={day}
                            onClick={() => handleQuickAddSlot(day, pDef.period)}
                            className="p-2 border-r text-center align-middle hover:bg-muted/40 cursor-pointer transition-colors group"
                            title={`Click to schedule slot on ${day} ${pDef.label}`}
                          >
                            <span className="text-[11px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1 font-medium">
                              <Plus className="h-3 w-3" />
                              Add
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* ADD TIMETABLE SLOT MODAL WITH CONFLICT DETECTION */}
      <Dialog open={isSlotModalOpen} onOpenChange={setIsSlotModalOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add Timetable Schedule Slot</DialogTitle>
            <DialogDescription>
              Assign subject, faculty and room with instant conflict collision detection
            </DialogDescription>
          </DialogHeader>

          {/* Conflict Banner if detected */}
          {currentConflict && (
            <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 rounded-lg text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 flex-shrink-0 text-rose-600 mt-0.5" />
              <div>
                <strong className="font-bold block mb-0.5">Scheduling Conflict Alert</strong>
                <p>{currentConflict.message}</p>
              </div>
            </div>
          )}

          {modalFeedback && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                modalFeedback.type === 'error'
                  ? 'bg-rose-500/15 border-rose-500/30 text-rose-800'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800'
              }`}
            >
              {modalFeedback.type === 'error' ? (
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
              {modalFeedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            {/* Day */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Day of Week *</label>
              <select
                value={slotFormData.day}
                onChange={(e) => setSlotFormData({ ...slotFormData, day: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {workingDays.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            {/* Period Slot with Custom Timing Option */}
            <div className="space-y-2 p-3 rounded-xl bg-card/60 border border-border/80">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">Period Slot *</label>
                <label className="flex items-center gap-1.5 text-xs text-primary font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCustomTiming}
                    onChange={(e) => setIsCustomTiming(e.target.checked)}
                    className="rounded text-primary focus:ring-primary h-3.5 w-3.5"
                  />
                  <span>Custom Hours / Time</span>
                </label>
              </div>

              <select
                value={slotFormData.period}
                onChange={(e) => {
                  const pNum = Number(e.target.value);
                  const pObj = periodSchedule.find((p) => p.period === pNum);
                  setSlotFormData({
                    ...slotFormData,
                    period: pNum,
                    start_time: isCustomTiming ? slotFormData.start_time : (pObj?.startTime || '08:30'),
                    end_time: isCustomTiming ? slotFormData.end_time : (pObj?.endTime || '09:15'),
                  });
                }}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {periodSchedule.map((p) => (
                  <option key={p.period} value={p.period}>
                    {p.label} ({p.startTime} – {p.endTime})
                  </option>
                ))}
              </select>

              {/* Start & End Time Inputs */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="text-[11px] text-muted-foreground font-medium block mb-1">
                    Start Time {isCustomTiming ? <span className="text-primary font-bold">(Custom)</span> : ''}
                  </label>
                  <Input
                    type="time"
                    value={slotFormData.start_time}
                    onChange={(e) => {
                      setIsCustomTiming(true);
                      setSlotFormData({ ...slotFormData, start_time: e.target.value });
                    }}
                    className="h-8 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-muted-foreground font-medium block mb-1">
                    End Time {isCustomTiming ? <span className="text-primary font-bold">(Custom)</span> : ''}
                  </label>
                  <Input
                    type="time"
                    value={slotFormData.end_time}
                    onChange={(e) => {
                      setIsCustomTiming(true);
                      setSlotFormData({ ...slotFormData, end_time: e.target.value });
                    }}
                    className="h-8 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Class */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Class *</label>
              <select
                value={slotFormData.class_id}
                onChange={(e) => setSlotFormData({ ...slotFormData, class_id: e.target.value })}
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
                value={slotFormData.section_id}
                onChange={(e) => setSlotFormData({ ...slotFormData, section_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                <option value="">All Sections</option>
                {sections
                  .filter((s) => s.class_id === slotFormData.class_id)
                  .map((sec) => (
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
                value={slotFormData.subject_id}
                onChange={(e) => setSlotFormData({ ...slotFormData, subject_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {modalSubjects.map((sbj) => (
                  <option key={sbj.id} value={sbj.id}>
                    {sbj.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Teacher */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Teacher *</label>
              <select
                value={slotFormData.teacher_id}
                onChange={(e) => setSlotFormData({ ...slotFormData, teacher_id: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none"
              >
                {teachers.map((tch) => (
                  <option key={tch.id} value={tch.id}>
                    {tch.first_name} {tch.last_name} ({tch.employee_id})
                  </option>
                ))}
              </select>
            </div>

            {/* Room */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Room / Laboratory</label>
              <Input
                placeholder="e.g. Room 301, Science Lab"
                value={slotFormData.room}
                onChange={(e) => setSlotFormData({ ...slotFormData, room: e.target.value })}
              />
            </div>

            {/* Time Slot Preview */}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Assigned Time Slot</label>
              <div className="h-9 px-3 py-2 rounded-md bg-muted/50 text-xs font-medium text-foreground flex items-center">
                {slotFormData.start_time} – {slotFormData.end_time}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsSlotModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveSlot}
              disabled={Boolean(currentConflict && currentConflict.type !== 'class')}
            >
              Add Schedule Slot
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bell Schedule Configuration Dialog */}
      <Dialog open={isBellScheduleOpen} onOpenChange={setIsBellScheduleOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              <span>Configure School Bell Schedule & Timings</span>
            </DialogTitle>
            <DialogDescription>
              Customize standard period start and end times to match your school hours (e.g. 8:00 AM, 9:00 AM).
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Quick Presets */}
            <div className="p-3.5 bg-card/70 border rounded-xl space-y-2.5">
              <label className="text-xs font-bold text-foreground block">Quick Hour Presets</label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => handleApplyPresetStart('08:00', 45)}
                >
                  8:00 AM Opening (45m periods)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => handleApplyPresetStart('08:30', 45)}
                >
                  8:30 AM Opening (Standard)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => handleApplyPresetStart('09:00', 45)}
                >
                  9:00 AM Opening (45m periods)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => handleApplyPresetStart('09:00', 40)}
                >
                  9:00 AM Opening (40m periods)
                </Button>
              </div>
            </div>

            {/* Individual Period Timings */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-foreground block">Period Breakdown</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {bellScheduleDraft.map((p, idx) => (
                  <div key={p.period} className="flex items-center gap-2 p-2.5 rounded-lg border bg-card/50 text-xs">
                    <span className="font-bold text-foreground w-16">{p.label}</span>
                    <Input
                      type="time"
                      value={p.startTime}
                      onChange={(e) => {
                        const next = [...bellScheduleDraft];
                        next[idx] = { ...next[idx], startTime: e.target.value };
                        setBellScheduleDraft(next);
                      }}
                      className="h-7 text-xs font-mono w-24"
                    />
                    <span className="text-muted-foreground">–</span>
                    <Input
                      type="time"
                      value={p.endTime}
                      onChange={(e) => {
                        const next = [...bellScheduleDraft];
                        next[idx] = { ...next[idx], endTime: e.target.value };
                        setBellScheduleDraft(next);
                      }}
                      className="h-7 text-xs font-mono w-24"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsBellScheduleOpen(false)}>
              Cancel
            </Button>
            {bellError && <span role="alert" className="mr-auto text-xs text-destructive">{bellError}</span>}
            <Button disabled={!!bellError} onClick={handleSaveBellSchedule}>
              Save Bell Schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!slotToDelete}
        onOpenChange={(open) => !open && setSlotToDelete(null)}
        title="Remove Timetable Slot"
        description="Are you sure you want to remove this timetable slot? This action will free up the period for rescheduling."
        confirmLabel="Remove Slot"
        variant="destructive"
        onConfirm={async () => {
    try {
          if (slotToDelete) {
            await dataService.deleteTimetableSlot(slotToDelete);
            loadData();
            setSlotToDelete(null);
          }

    } catch (error) { reportSchoolError(error); }
  }}
      />
    </div>
  );
}
