import { schoolWeek, weekday } from '@/lib/schoolWeek';
import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import type { AttendanceRecord, ClassRecord, SectionRecord, StudentRecord } from '@/types';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { EmptyState } from '@/components/ui/empty-state';
import {
  CalendarCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Download,
  Search,
  Save,
  Users,
  ShieldAlert,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  CheckCheck,
  Sparkles,
} from 'lucide-react';

type AttendanceStatus = AttendanceRecord['status'];

const STATUS_CONFIG: Record<
  AttendanceStatus,
  { label: string; short: string; color: string; activeClass: string; badgeVariant: 'success' | 'destructive' | 'warning' | 'info' | 'secondary' }
> = {
  present: {
    label: 'Present',
    short: 'P',
    color: 'text-emerald-700 bg-emerald-50 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700',
    badgeVariant: 'success',
  },
  absent: {
    label: 'Absent',
    short: 'A',
    color: 'text-rose-700 bg-rose-50 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400',
    activeClass: 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700',
    badgeVariant: 'destructive',
  },
  late: {
    label: 'Late',
    short: 'L',
    color: 'text-amber-700 bg-amber-50 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400',
    activeClass: 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600',
    badgeVariant: 'warning',
  },
  half_day: {
    label: 'Half Day',
    short: 'HD',
    color: 'text-orange-700 bg-orange-50 border-orange-300 dark:bg-orange-950/40 dark:text-orange-400',
    activeClass: 'bg-orange-500 text-white border-orange-500 hover:bg-orange-600',
    badgeVariant: 'warning',
  },
  leave: {
    label: 'Leave',
    short: 'LV',
    color: 'text-blue-700 bg-blue-50 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400',
    activeClass: 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700',
    badgeVariant: 'info',
  },
  excused: {
    label: 'Excused',
    short: 'EX',
    color: 'text-purple-700 bg-purple-50 border-purple-300 dark:bg-purple-950/40 dark:text-purple-400',
    activeClass: 'bg-purple-600 text-white border-purple-600 hover:bg-purple-700',
    badgeVariant: 'secondary',
  },
};

export default function AttendancePage() {
  const workingDays = useMemo(() => schoolWeek(dataService.getSettings().working_days), []);
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isTeacher = user?.role === 'teacher';

  const [activeTab, setActiveTab] = useState<'daily' | 'monthly'>('daily');
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [sections, setSections] = useState<SectionRecord[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(() => new Date().toLocaleDateString('sv-SE'));
  const [selectedMonth, setSelectedMonth] = useState<string>(() => new Date().toLocaleDateString('sv-SE').slice(0, 7));
  const [warningThreshold, setWarningThreshold] = useState<number>(75);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Attendance state for current daily roster: { [studentId]: { status, remarks } }
  const [attendanceMap, setAttendanceMap] = useState<Record<string, { status: AttendanceStatus; remarks: string }>>({});
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  // Attendance state for interactive monthly matrix editing: { [`${studentId}_${dateStr}`]: status }
  const [monthlyEditMap, setMonthlyEditMap] = useState<Record<string, AttendanceStatus | null>>({});
  const hasUnsavedMonthlyChanges = Object.keys(monthlyEditMap).length > 0;

  const changeRoster = (change: () => void) => {
    if ((hasUnsavedChanges || hasUnsavedMonthlyChanges) &&
        !window.confirm('Discard unsaved attendance edits and continue?')) return;
    setMonthlyEditMap({});
    setHasUnsavedChanges(false);
    change();
  };

  const selectDay = (date: string) => {
    if (date && date !== selectedDate) changeRoster(() => setSelectedDate(date));
  };
  const selectMonth = (month: string) => {
    if (month && month !== selectedMonth) changeRoster(() => setSelectedMonth(month));
  };
  const moveDay = (offset: number) => {
    const date = new Date(selectedDate);
    date.setUTCDate(date.getUTCDate() + offset);
    selectDay(date.toISOString().slice(0, 10));
  };
  const moveMonth = (offset: number) => {
    const date = new Date(selectedMonth + '-01');
    date.setUTCMonth(date.getUTCMonth() + offset);
    selectMonth(date.toISOString().slice(0, 7));
  };

  // Load classes & sections on mount
  useEffect(() => {
    const loadedClasses = dataService.getClasses();
    setClasses(loadedClasses);

    // If teacher, find teacher's assigned classes or default to first
    let defaultClass = loadedClasses[0]?.id || '';
    if (isTeacher && user) {
      const teachers = dataService.getTeachers();
      const currentTeacher = teachers.find((t) => t.user_id === user.id || t.email === user.email);
      if (currentTeacher) {
        const assignedClass = loadedClasses.find((c) => c.class_teacher_id === currentTeacher.id);
        if (assignedClass) {
          defaultClass = assignedClass.id;
        }
      }
    }
    setSelectedClassId(defaultClass);

    const loadedSections = dataService.getSections();
    setSections(loadedSections);
  }, [isTeacher, user]);

  // Available sections for chosen class
  const classSections = useMemo(() => {
    return sections.filter((s) => s.class_id === selectedClassId);
  }, [sections, selectedClassId]);

  // Check if current user is permitted to mark/edit attendance for this class
  const canEditClass = useMemo(() => {
    if (isAdmin) return true;
    if (!isTeacher || !user) return false;
    const teachers = dataService.getTeachers();
    const currentTeacher = teachers.find((t) => t.user_id === user.id || t.email === user.email);
    if (!currentTeacher) return false;

    const currentClass = classes.find((c) => c.id === selectedClassId);
    if (currentClass?.class_teacher_id === currentTeacher.id) return true;

    // Check if teacher is assigned to selected section
    if (selectedSectionId !== 'all') {
      const sec = sections.find((s) => s.id === selectedSectionId);
      if (sec?.class_teacher_id === currentTeacher.id) return true;
    }

    return false;
  }, [isAdmin, isTeacher, user, classes, selectedClassId, selectedSectionId, sections]);

  // Students enrolled in selected class & section
  const enrolledStudents = useMemo(() => {
    if (!selectedClassId) return [];
    let students = dataService.getStudents(undefined, selectedClassId);
    if (selectedSectionId && selectedSectionId !== 'all') {
      students = students.filter((s) => s.current_enrollment?.section_id === selectedSectionId);
    }
    return students;
  }, [selectedClassId, selectedSectionId]);

  // Historical attendance for calculating individual attendance rates
  const allHistoricalAttendance = useMemo(() => {
    return dataService.getAttendance({ class_id: selectedClassId }).filter(r => !r.subject_id && r.period == null);
  }, [selectedClassId, saveSuccessMsg]);

  // Calculate student overall attendance percentage
  const studentRates = useMemo(() => {
    const rates: Record<string, { total: number; present: number; percentage: number }> = {};
    for (const student of enrolledStudents) rates[student.id] = { total: 0, present: 0, percentage: 100 };
    for (const record of allHistoricalAttendance) {
      const rate = rates[record.student_id];
      if (!rate) continue;
      rate.total++;
      if (['present', 'late', 'half_day'].includes(record.status)) rate.present++;
    }
    for (const rate of Object.values(rates)) {
      if (rate.total) rate.percentage = Math.round(rate.present * 100 / rate.total);
    }
    return rates;
  }, [enrolledStudents, allHistoricalAttendance]);

  // Load existing attendance for selected date whenever date/class/section changes
  useEffect(() => {
    if (activeTab !== 'daily' || !selectedClassId || !selectedDate) return;

    const filters: { class_id?: string; section_id?: string; date?: string } = {
      class_id: selectedClassId,
      date: selectedDate,
    };
    if (selectedSectionId && selectedSectionId !== 'all') {
      filters.section_id = selectedSectionId;
    }

    const existingRecords = new Map(dataService.getAttendance(filters)
      .filter(r => !r.subject_id && r.period == null).map(r => [r.student_id, r]));
    const newMap: Record<string, { status: AttendanceStatus; remarks: string }> = {};

    enrolledStudents.forEach((std) => {
      const found = existingRecords.get(std.id);
      if (found) {
        newMap[std.id] = { status: found.status, remarks: found.remarks || '' };
      } else {
        // Default to present if not marked yet
        newMap[std.id] = { status: 'present', remarks: '' };
      }
    });

    setAttendanceMap(newMap);
    setSaveSuccessMsg(null);
  }, [selectedClassId, selectedSectionId, selectedDate, enrolledStudents, activeTab]);

  // Handler for individual status change
  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    if (!canEditClass) return;
    setHasUnsavedChanges(true);
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        status,
      },
    }));
  };

  // Handler for remarks change
  const handleRemarksChange = (studentId: string, remarks: string) => {
    if (!canEditClass) return;
    setHasUnsavedChanges(true);
    setAttendanceMap((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        remarks,
      },
    }));
  };

  // Quick Action: Mark All Present
  const handleMarkAllPresent = () => {
    if (!canEditClass) return;
    setHasUnsavedChanges(true);
    const updated: Record<string, { status: AttendanceStatus; remarks: string }> = {};
    enrolledStudents.forEach((std) => {
      updated[std.id] = {
        status: 'present',
        remarks: attendanceMap[std.id]?.remarks || '',
      };
    });
    setAttendanceMap(updated);
  };

  // Quick Action: Mark All Absent
  const handleMarkAllAbsent = () => {
    if (!canEditClass) return;
    setHasUnsavedChanges(true);
    const updated: Record<string, { status: AttendanceStatus; remarks: string }> = {};
    enrolledStudents.forEach((std) => {
      updated[std.id] = {
        status: 'absent',
        remarks: attendanceMap[std.id]?.remarks || '',
      };
    });
    setAttendanceMap(updated);
  };

  // Save Attendance to dataService
  const handleSaveAttendance = async () => {
    try {
    if (!canEditClass || enrolledStudents.length === 0) return;

    const recordsToSave = enrolledStudents.map((std) => {
      const state = attendanceMap[std.id] || { status: 'present', remarks: '' };
      return {
        student_id: std.id,
        class_id: selectedClassId,
        section_id: std.current_enrollment?.section_id || undefined,
        date: selectedDate,
        status: state.status,
        remarks: state.remarks || undefined,
      };
    });

    await dataService.markAttendance(recordsToSave, user?.id || 'usr-admin');
    setHasUnsavedChanges(false);
    setSaveSuccessMsg(`Attendance saved successfully for ${recordsToSave.length} students on ${selectedDate}.`);
    setTimeout(() => setSaveSuccessMsg(null), 4000);

    } catch (error) { reportSchoolError(error); }
  };

  // Filtered roster for display
  const filteredRoster = useMemo(() => {
    return enrolledStudents.filter((std) => {
      const matchSearch =
        std.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        std.admission_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (std.roll_number && std.roll_number.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!matchSearch) return false;

      if (statusFilter === 'all') return true;
      if (statusFilter === 'low_attendance') {
        const rate = studentRates[std.id]?.percentage ?? 100;
        return rate < warningThreshold;
      }
      return attendanceMap[std.id]?.status === statusFilter;
    });
  }, [enrolledStudents, searchTerm, statusFilter, attendanceMap, studentRates, warningThreshold]);

  // Daily statistics
  const stats = useMemo(() => {
    const total = enrolledStudents.length;
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let otherCount = 0;

    enrolledStudents.forEach((std) => {
      const st = attendanceMap[std.id]?.status;
      if (st === 'present') presentCount++;
      else if (st === 'absent') absentCount++;
      else if (st === 'late') lateCount++;
      else otherCount++;
    });

    const rate = total > 0 ? Math.round(((presentCount + lateCount * 0.5) / total) * 100) : 0;
    const lowAttendanceCount = Object.values(studentRates).filter((r) => r.percentage < warningThreshold).length;

    return { total, presentCount, absentCount, lateCount, otherCount, rate, lowAttendanceCount };
  }, [enrolledStudents, attendanceMap, studentRates, warningThreshold]);

  // Monthly Matrix Data Calculation
  const monthlyData = useMemo(() => {
    if (!selectedMonth || !selectedClassId) return { days: [], rows: [] };

    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const daysInMonth = new Date(year, month, 0).getDate();

    const daysList = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const dateStr = `${selectedMonth}-${String(dayNum).padStart(2, '0')}`;

      return {
        day: dayNum,
        dateStr,
        isClosed: !workingDays.includes(weekday(dateStr)),
      };
    });

    // Fetch month records for this class
    const monthRecords = new Map(allHistoricalAttendance
      .filter(a => a.date.startsWith(selectedMonth) && !a.subject_id && a.period == null)
      .map(a => [a.student_id + '_' + a.date, a.status]));

    const rows = enrolledStudents.map((std) => {
      let present = 0;
      let absent = 0;
      let late = 0;
      let other = 0;

      const dayStatusMap: Record<number, AttendanceStatus | null> = {};
      daysList.forEach((d) => {
        const editKey = `${std.id}_${d.dateStr}`;
        const effectiveStatus = monthlyEditMap[editKey] ?? monthRecords.get(editKey) ?? null;

        dayStatusMap[d.day] = effectiveStatus;
        if (effectiveStatus === 'present') present++;
        else if (effectiveStatus === 'absent') absent++;
        else if (effectiveStatus === 'late') late++;
        else if (effectiveStatus === 'half_day') {
          present += 0.5;
          late += 0.5;
        } else if (effectiveStatus === 'leave' || effectiveStatus === 'excused') {
          other++;
        }
      });

      const recordedDays = present + absent + late + other;
      const percentage = recordedDays > 0 ? Math.round(((present + late * 0.5) / recordedDays) * 100) : 100;

      return {
        student: std,
        dayStatusMap,
        present: Math.round(present * 10) / 10,
        absent,
        late,
        recordedDays,
        percentage,
      };
    });

    return { days: daysList, rows, monthRecords };
  }, [selectedMonth, selectedClassId, allHistoricalAttendance, enrolledStudents, monthlyEditMap, workingDays]);

  // Monthly interactive cell editing: cycle status on click
  const handleMonthlyCellClick = (studentId: string, dateStr: string) => {
    if (!canEditClass) return;
    const editKey = `${studentId}_${dateStr}`;
    const original = monthlyData.monthRecords?.get(editKey) ?? null;
    const current = monthlyEditMap[editKey] ?? original;
    const cycle: (AttendanceStatus | null)[] = [null, 'present', 'absent', 'late', 'half_day', 'leave', 'excused'];
    const next = cycle[(cycle.indexOf(current) + 1) % cycle.length];
    const edits = { ...monthlyEditMap };
    if (!next || next === original) delete edits[editKey];
    else edits[editKey] = next;
    setMonthlyEditMap(edits);
  };

  const handleFillMonthWorkingDaysPresent = () => {
    if (!canEditClass) return;
    const updated = { ...monthlyEditMap };
    const today = new Date().toLocaleDateString('sv-SE');
    for (const day of monthlyData.days) {
      if (day.isClosed || day.dateStr > today) continue;
      for (const row of monthlyData.rows) {
        if (!row.dayStatusMap[day.day]) updated[row.student.id + '_' + day.dateStr] = 'present';
      }
    }
    setMonthlyEditMap(updated);
  };

  // Save Monthly Attendance changes
  const handleSaveMonthlyAttendance = async () => {
    try {
    if (!canEditClass || Object.keys(monthlyEditMap).length === 0) return;

    const recordsToSave: {
      student_id: string;
      class_id: string;
      section_id?: string;
      date: string;
      status: AttendanceStatus;
    }[] = [];

    Object.entries(monthlyEditMap).forEach(([key, status]) => {
      if (!status) return;
      const studentId = key.slice(0, -11);
      const dateStr = key.slice(-10);
      const std = enrolledStudents.find((s) => s.id === studentId);
      if (!std) return;

      recordsToSave.push({
        student_id: studentId,
        class_id: selectedClassId,
        section_id: std.current_enrollment?.section_id || undefined,
        date: dateStr,
        status,
      });
    });

    if (recordsToSave.length > 0) {
      await dataService.markAttendance(recordsToSave, user?.id || 'usr-admin');
    }

    setMonthlyEditMap({});
    setSaveSuccessMsg(`Saved ${recordsToSave.length} monthly attendance entries for ${selectedMonth}.`);
    setTimeout(() => setSaveSuccessMsg(null), 4000);

    } catch (error) { reportSchoolError(error); }
  };

  // Export Monthly Report to CSV
  const handleExportCSV = () => {
    if (monthlyData.rows.length === 0) return;

    const headers = [
      'Roll No',
      'Student Name',
      'Admission No',
      ...monthlyData.days.map((d) => `Day ${d.day}`),
      'Total Present',
      'Total Absent',
      'Attendance %',
      'Alert Status',
    ];

    const csvRows: string[][] = [headers];

    monthlyData.rows.forEach((row) => {
      const dayValues = monthlyData.days.map((d) => {
        const st = row.dayStatusMap[d.day];
        if (!st) return d.isClosed ? 'OFF' : '-';
        return STATUS_CONFIG[st]?.short || st;
      });

      const alertStatus = row.percentage < warningThreshold ? 'LOW ATTENDANCE WARNING' : 'NORMAL';

      csvRows.push([
        row.student.roll_number || '—',
        `"${row.student.full_name}"`,
        row.student.admission_number,
        ...dayValues,
        String(row.present),
        String(row.absent),
        `${row.percentage}%`,
        alertStatus,
      ]);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const selectedClassObj = classes.find((c) => c.id === selectedClassId);
    const className = selectedClassObj?.name.replace(/\s+/g, '_') || 'Class';
    link.setAttribute('download', `Monthly_Attendance_${className}_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const selectedClassObj = classes.find((c) => c.id === selectedClassId);

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Student Attendance"
        description="Daily roster marking, low attendance threshold monitoring, and monthly compliance matrix"
        action={
          <div className="flex items-center gap-2">
            {activeTab === 'monthly' && (
              <Button variant="outline" onClick={handleExportCSV} className="gap-2">
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            )}
            {activeTab === 'daily' && (
              <Button
                onClick={handleSaveAttendance}
                disabled={!canEditClass || enrolledStudents.length === 0}
                className="gap-2"
              >
                <Save className="h-4 w-4" />
                Save Attendance
              </Button>
            )}
          </div>
        }
      />

      {/* Role Scoped Permission Banner */}
      {!canEditClass && (
        <div className="flex items-center gap-3 p-4 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-800 dark:text-amber-300 text-sm">
          <ShieldAlert className="h-5 w-5 flex-shrink-0 text-amber-600" />
          <p>
            <strong>Read-Only Mode:</strong> You are viewing attendance for <strong>{selectedClassObj?.name || 'this class'}</strong>. As a teacher, you can only record and correct attendance for your officially assigned classes. Administrators can modify all classes.
          </p>
        </div>
      )}

      {saveSuccessMsg && (
        <div className="flex items-center gap-3 p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-lg text-emerald-800 dark:text-emerald-300 text-sm">
          <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-emerald-600" />
          <p>{saveSuccessMsg}</p>
        </div>
      )}

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 items-end">
            <div className="min-w-0">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Class
              </label>
              <select
                value={selectedClassId}
                onChange={e => changeRoster(() => {
                  setSelectedClassId(e.target.value);
                  setSelectedSectionId('all');
                })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Section
              </label>
              <select
                value={selectedSectionId}
                onChange={e => changeRoster(() => setSelectedSectionId(e.target.value))}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="all">All Sections</option>
                {classSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    Section {sec.name}
                  </option>
                ))}
              </select>
            </div>

            {activeTab === 'daily' ? (
              <div className="sm:col-span-2 min-w-0">
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  Attendance Date
                </label>
                <div className="flex items-center gap-1 flex-wrap">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => moveDay(-1)}
                    className="h-9 px-2 text-xs"
                    title="Previous Day"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => selectDay(new Date().toLocaleDateString('sv-SE'))}
                    className="h-9 px-2 text-xs font-semibold"
                  >
                    Today
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => moveDay(1)}
                    className="h-9 px-2 text-xs"
                    title="Next Day"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Input
                    type="date"
                    value={selectedDate}
                    onChange={e => selectDay(e.target.value)}
                    className="h-9 text-xs w-full sm:w-auto flex-1 min-w-0"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  Select Month &bull; Quick Jump
                </label>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => moveMonth(-1)}
                    className="h-9 px-2 text-xs"
                    title="Previous Month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => selectMonth(new Date().toLocaleDateString('sv-SE').slice(0, 7))}
                    className="h-9 px-2 text-xs font-semibold"
                  >
                    This Month
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => moveMonth(1)}
                    className="h-9 px-2 text-xs"
                    title="Next Month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Input
                    type="month"
                    value={selectedMonth}
                    onChange={e => selectMonth(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center justify-between mb-1.5">
                <span>Alert Threshold</span>
                <span className="text-primary font-bold">{warningThreshold}%</span>
              </label>
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
                <input
                  type="range"
                  min="50"
                  max="90"
                  step="5"
                  value={warningThreshold}
                  onChange={(e) => setWarningThreshold(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Mode Tabs */}
      <Tabs value={activeTab} onValueChange={val => changeRoster(() => setActiveTab(val as 'daily' | 'monthly'))}>
        <TabsList className="grid w-full sm:w-[400px] grid-cols-2">
          <TabsTrigger value="daily" className="gap-2">
            <CalendarCheck className="h-4 w-4" />
            Daily Marking
          </TabsTrigger>
          <TabsTrigger value="monthly" className="gap-2">
            <Users className="h-4 w-4" />
            Monthly Matrix
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Daily Marking */}
        <TabsContent value="daily" className="space-y-6 mt-6">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Total Enrolled"
              value={stats.total}
              description={`Students in ${selectedClassObj?.name || 'class'}`}
              icon={Users}
            />
            <StatCard
              title="Present Today"
              value={stats.presentCount}
              description={`${stats.rate}% Attendance Rate`}
              icon={CheckCircle2}
            />
            <StatCard
              title="Absent Today"
              value={stats.absentCount}
              description={`${stats.lateCount} late or on leave`}
              icon={XCircle}
            />
            <StatCard
              title="Low Attendance Alert"
              value={stats.lowAttendanceCount}
              description={`Below ${warningThreshold}% overall threshold`}
              icon={AlertTriangle}
            />
          </div>

          {/* Roster Table Card */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b">
              <div>
                <CardTitle className="text-lg">Student Roster</CardTitle>
                <CardDescription>
                  {selectedDate && !workingDays.includes(weekday(selectedDate)) && <strong className="block text-amber-700 dark:text-amber-300">Off day · Record attendance only if class was held.</strong>}
                  Mark daily attendance for {selectedDate} ({enrolledStudents.length} students)
                </CardDescription>
              </div>

              {canEditClass && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleMarkAllPresent}
                    className="text-xs font-bold gap-1.5 border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Mark All Present</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleMarkAllAbsent}
                    className="text-xs font-bold gap-1.5 border-rose-500/40 text-rose-600 hover:bg-rose-500/10"
                  >
                    <XCircle className="h-3.5 w-3.5 text-rose-600" />
                    <span>Mark All Absent</span>
                  </Button>
                </div>
              )}
            </CardHeader>

            <CardContent className="p-4 sm:p-6 space-y-4">
              {/* Search & Status Filters */}
              <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by name or roll no..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9 h-9"
                  />
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <label className="text-xs text-muted-foreground font-medium">Filter:</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-sm focus:outline-none"
                  >
                    <option value="all">All Statuses</option>
                    <option value="present">Present Only</option>
                    <option value="absent">Absent Only</option>
                    <option value="late">Late Only</option>
                    <option value="low_attendance">⚠️ Low Attendance (&lt; {warningThreshold}%)</option>
                  </select>
                </div>
              </div>

              {/* Student Table */}
              {filteredRoster.length === 0 ? (
                <EmptyState
                  icon={CalendarCheck}
                  title="No students found"
                  description="No students match the current filters or selection."
                />
              ) : (
                <div className="border rounded-lg overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full text-sm text-left min-w-[720px] sm:min-w-[850px]">
                    <thead className="bg-muted/50 text-muted-foreground text-xs uppercase font-semibold">
                      <tr>
                        <th className="px-4 py-3 w-16">Roll</th>
                        <th className="px-4 py-3 min-w-[180px]">Student Details</th>
                        <th className="px-4 py-3 min-w-[120px]">Overall Rate</th>
                        <th className="px-4 py-3 min-w-[340px]">Mark Attendance</th>
                        <th className="px-4 py-3 min-w-[200px]">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {filteredRoster.map((student) => {
                        const currentStatus = attendanceMap[student.id]?.status || 'present';
                        const currentRemarks = attendanceMap[student.id]?.remarks || '';
                        const rate = studentRates[student.id]?.percentage ?? 100;
                        const isLow = rate < warningThreshold;

                        const rowClass =
                          currentStatus === 'absent'
                            ? 'bg-rose-500/10 dark:bg-rose-950/25 border-l-4 border-l-rose-500'
                            : currentStatus === 'late'
                            ? 'bg-amber-500/10 dark:bg-amber-950/25 border-l-4 border-l-amber-500'
                            : currentStatus === 'half_day'
                            ? 'bg-orange-500/10 dark:bg-orange-950/25 border-l-4 border-l-orange-500'
                            : currentStatus === 'leave'
                            ? 'bg-blue-500/10 dark:bg-blue-950/25 border-l-4 border-l-blue-500'
                            : 'hover:bg-muted/30 transition-colors';

                        return (
                          <tr key={student.id} className={`${rowClass} transition-colors`}>
                            {/* Roll No */}
                            <td className="px-4 py-3 font-mono font-bold text-xs text-muted-foreground">
                              {student.roll_number || '—'}
                            </td>

                            {/* Name & Avatar */}
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                {student.photo_url ? (
                                  <img
                                    src={student.photo_url}
                                    alt={student.full_name}
                                    className="h-9 w-9 rounded-full object-cover border border-border shadow-xs shrink-0"
                                  />
                                ) : (
                                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold shadow-xs shrink-0">
                                    {student.first_name[0]}
                                    {student.last_name[0]}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="font-bold text-foreground text-xs sm:text-sm truncate">{student.full_name}</div>
                                  <div className="text-[11px] text-muted-foreground font-mono">
                                    {student.admission_number}
                                    {student.current_enrollment?.section && ` • Sec ${student.current_enrollment.section.name}`}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Overall Rate + Low Warning Badge */}
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className={`font-bold text-xs ${isLow ? 'text-amber-600 dark:text-amber-400' : 'text-foreground'}`}>
                                  {rate}%
                                </span>
                                {isLow && (
                                  <Badge variant="warning" className="gap-1 text-[9px] px-1.5 py-0 font-bold uppercase">
                                    <AlertTriangle className="h-2.5 w-2.5" />
                                    Low &lt;{warningThreshold}%
                                  </Badge>
                                )}
                              </div>
                              <div className="w-20 bg-muted/80 rounded-full h-1.5 mt-1 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-300 ${
                                    isLow ? 'bg-amber-500' : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${rate}%` }}
                                />
                              </div>
                            </td>

                            {/* Status Segmented Buttons */}
                            <td className="px-4 py-3">
                              <div className="inline-flex items-center p-1 rounded-xl bg-card border border-border/80 shadow-2xs gap-1">
                                {(Object.keys(STATUS_CONFIG) as AttendanceStatus[]).map((st) => {
                                  const cfg = STATUS_CONFIG[st];
                                  const isSelected = currentStatus === st;
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      disabled={!canEditClass}
                                      onClick={() => handleStatusChange(student.id, st)}
                                      className={`px-2.5 py-1 text-xs rounded-lg font-bold transition-all flex items-center gap-1 ${
                                        isSelected
                                          ? `${cfg.activeClass} shadow-xs scale-105`
                                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                                      } ${!canEditClass ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}
                                      title={cfg.label}
                                    >
                                      <span>{cfg.short}</span>
                                      <span className="hidden lg:inline">{cfg.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </td>

                            {/* Remarks Input */}
                            <td className="px-4 py-3">
                              <Input
                                placeholder="Note (e.g. sick, bus delay)..."
                                value={currentRemarks}
                                disabled={!canEditClass}
                                onChange={(e) => handleRemarksChange(student.id, e.target.value)}
                                className="h-8 text-xs bg-background/60"
                              />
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

        {/* Tab 2: Monthly Matrix Report & Interactive Editor */}
        <TabsContent value="monthly" className="space-y-6 mt-6">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b gap-3">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <span>Monthly Attendance Matrix &amp; Editor</span>
                  {hasUnsavedMonthlyChanges && (
                    <Badge variant="warning" className="text-[10px] animate-pulse">
                      Unsaved Edits
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  Day-by-day attendance for {selectedClassObj?.name} in {selectedMonth}. Click a cell to change its status.
                  <br />Bulk fill covers blank working days through today ({workingDays.map(d => d.slice(0, 3)).join(', ')}).
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEditClass && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleFillMonthWorkingDaysPresent}
                      className="text-xs font-bold gap-1.5 border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
                    >
                      <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Mark blank days present</span>
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      disabled={!hasUnsavedMonthlyChanges} onClick={() => setMonthlyEditMap({})}
                      className="text-xs font-bold gap-1.5 border-slate-400 text-muted-foreground hover:bg-muted"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Discard edits</span>
                    </Button>

                    {hasUnsavedMonthlyChanges && (
                      <Button
                        size="sm"
                        onClick={handleSaveMonthlyAttendance}
                        className="text-xs font-bold gap-1.5 bg-primary text-white shadow-md animate-pulse"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>Save Monthly Edits</span>
                      </Button>
                    )}
                  </>
                )}

                <Button variant="outline" size="sm" onClick={handleExportCSV} className="gap-1.5 text-xs">
                  <Download className="h-3.5 w-3.5" />
                  <span>Export CSV</span>
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-4 sm:p-6 space-y-4">
              {/* Legend & Instructions */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-muted/40 rounded-xl text-xs border border-border/60">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-semibold text-muted-foreground mr-1">Legend:</span>
                  <span className="flex items-center gap-1">
                    <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-emerald-500 text-white text-[11px]">
                      P
                    </span>
                    Present
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-rose-500 text-white text-[11px]">
                      A
                    </span>
                    Absent
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-amber-500 text-white text-[11px]">
                      L
                    </span>
                    Late
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-orange-500 text-white text-[11px]">
                      HD
                    </span>
                    Half Day
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-blue-500 text-white text-[11px]">
                      LV
                    </span>
                    Leave / Excused
                  </span>
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <span className="w-5 h-5 rounded flex items-center justify-center font-bold bg-muted border text-[11px]">
                      -
                    </span>
                    Not recorded / Off day
                  </span>
                </div>

                <div className="text-[11px] text-muted-foreground italic flex items-center gap-1">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Interactive: Click any day cell to cycle status (P &rarr; A &rarr; L &rarr; HD &rarr; LV &rarr; EX &rarr; -)</span>
                </div>
              </div>

              {monthlyData.rows.length === 0 ? (
                <EmptyState
                  icon={CalendarCheck}
                  title="No attendance data"
                  description="No records found for the selected month."
                />
              ) : (
                <div className="border rounded-xl overflow-x-auto -mx-4 sm:mx-0 max-h-[600px] shadow-2xs">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-muted sticky top-0 z-10 text-muted-foreground font-semibold">
                      <tr>
                        <th className="px-3 py-2 border-r min-w-[60px] sticky left-0 bg-muted z-20">Roll</th>
                        <th className="px-3 py-2 border-r min-w-[150px] sticky left-[60px] bg-muted z-20">
                          Student Name
                        </th>
                        {monthlyData.days.map((d) => (
                          <th
                            key={d.day}
                            className={`px-1 py-2 text-center border-r min-w-[30px] ${
                              d.isClosed ? 'bg-red-50 dark:bg-red-950/20 text-red-600' : ''
                            }`}
                          >
                            <div>{d.day}</div>
                            <div className="text-[9px] font-normal opacity-70">
                              {weekday(d.dateStr).slice(0, 3)}
                            </div>
                          </th>
                        ))}
                        <th className="px-2 py-2 border-r text-center min-w-[40px] font-bold text-emerald-600">P</th>
                        <th className="px-2 py-2 border-r text-center min-w-[40px] font-bold text-rose-600">A</th>
                        <th className="px-3 py-2 text-center min-w-[70px]">Rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {monthlyData.rows.map((row) => {
                        const isLow = row.percentage < warningThreshold;
                        return (
                          <tr key={row.student.id} className="hover:bg-muted/30">
                            {/* Roll */}
                            <td className="px-3 py-2 border-r font-medium text-muted-foreground sticky left-0 bg-background z-10">
                              {row.student.roll_number || '—'}
                            </td>

                            {/* Name */}
                            <td className="px-3 py-2 border-r font-medium sticky left-[60px] bg-background z-10 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span>{row.student.full_name}</span>
                                {isLow && (
                                  <span title="Low attendance warning">
                                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500 flex-shrink-0" />
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Days - Editable Cells */}
                            {monthlyData.days.map((d) => {
                              const st = row.dayStatusMap[d.day];
                              let badgeContent = '-';
                              let cellClass = 'text-muted-foreground';

                              if (st === 'present') {
                                badgeContent = 'P';
                                cellClass = 'bg-emerald-100 text-emerald-800 font-bold dark:bg-emerald-900/60 dark:text-emerald-300';
                              } else if (st === 'absent') {
                                badgeContent = 'A';
                                cellClass = 'bg-rose-100 text-rose-800 font-bold dark:bg-rose-900/60 dark:text-rose-300';
                              } else if (st === 'late') {
                                badgeContent = 'L';
                                cellClass = 'bg-amber-100 text-amber-800 font-bold dark:bg-amber-900/60 dark:text-amber-300';
                              } else if (st === 'half_day') {
                                badgeContent = 'HD';
                                cellClass = 'bg-orange-100 text-orange-800 font-bold dark:bg-orange-900/60 dark:text-orange-300';
                              } else if (st === 'leave') {
                                badgeContent = 'LV';
                                cellClass = 'bg-blue-100 text-blue-800 font-bold dark:bg-blue-900/60 dark:text-blue-300';
                              } else if (st === 'excused') {
                                badgeContent = 'EX';
                                cellClass = 'bg-purple-100 text-purple-800 font-bold dark:bg-purple-900/60 dark:text-purple-300';
                              } else if (d.isClosed) {
                                badgeContent = '–';
                                cellClass = 'bg-red-50 dark:bg-red-950/20 text-red-400 font-medium';
                              }

                              const isDirty = monthlyEditMap[`${row.student.id}_${d.dateStr}`] !== undefined;

                              return (
                                <td
                                  key={d.day}
                                  onClick={() => handleMonthlyCellClick(row.student.id, d.dateStr)}
                                  className={`px-1 py-1 text-center border-r transition-all select-none ${
                                    canEditClass
                                      ? 'cursor-pointer hover:brightness-110 hover:ring-2 hover:ring-primary/60 hover:z-10'
                                      : ''
                                  } ${cellClass} ${isDirty ? 'ring-2 ring-primary ring-inset font-black' : ''}`}
                                  title={`${d.dateStr}: ${st || (d.isClosed ? 'Off day' : 'Not recorded')} — Click to change`}
                                >
                                  <span className="inline-block w-6 h-6 leading-6 text-center rounded text-[11px] font-bold">
                                    {badgeContent}
                                  </span>
                                </td>
                              );
                            })}

                            {/* Total Present */}
                            <td className="px-2 py-2 border-r text-center font-bold text-emerald-600">
                              {row.present}
                            </td>

                            {/* Total Absent */}
                            <td className="px-2 py-2 border-r text-center font-bold text-rose-600">
                              {row.absent}
                            </td>

                            {/* Rate % */}
                            <td className="px-3 py-2 text-center">
                              <Badge
                                variant={isLow ? 'warning' : 'success'}
                                className="text-[11px] font-bold"
                              >
                                {row.percentage}%
                              </Badge>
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

      {/* Sticky Quick-Save Bar */}
      {canEditClass && enrolledStudents.length > 0 && (
        <div className="sticky bottom-4 z-30 flex items-center justify-between gap-4 p-3.5 sm:px-6 bg-card/95 backdrop-blur-xl border border-border shadow-2xl rounded-2xl ring-1 ring-black/10 dark:ring-white/10 animate-in fade-in-50 slide-in-from-bottom-2">
          {activeTab === 'daily' ? (
            <>
              <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
                <span className="font-extrabold text-foreground">
                  {stats.presentCount} of {stats.total} Present ({stats.rate}%)
                </span>
                <span className="text-muted-foreground hidden sm:inline">&bull;</span>
                <span className="text-rose-600 dark:text-rose-400 font-bold">
                  {stats.absentCount} Absent
                </span>
                {stats.lateCount > 0 && (
                  <>
                    <span className="text-muted-foreground hidden sm:inline">&bull;</span>
                    <span className="text-amber-600 dark:text-amber-400 font-bold">
                      {stats.lateCount} Late
                    </span>
                  </>
                )}
                {hasUnsavedChanges && (
                  <Badge variant="warning" className="text-[10px] uppercase font-bold animate-pulse">
                    Unsaved Daily Edits
                  </Badge>
                )}
              </div>

              <Button
                onClick={handleSaveAttendance}
                size="sm"
                className="gap-2 font-bold shadow-md bg-primary hover:bg-primary/90 text-white shrink-0"
              >
                <Save className="h-4 w-4" />
                <span>Save Daily Attendance</span>
              </Button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs">
                <span className="font-extrabold text-foreground">
                  Monthly Matrix Editor ({selectedMonth})
                </span>
                <span className="text-muted-foreground hidden sm:inline">&bull;</span>
                <span className="text-muted-foreground">
                  Click any cell to cycle status (P &rarr; A &rarr; L &rarr; HD &rarr; LV &rarr; EX &rarr; -)
                </span>
                {hasUnsavedMonthlyChanges && (
                  <Badge variant="warning" className="text-[10px] uppercase font-bold animate-pulse">
                    {Object.keys(monthlyEditMap).length} Unsaved Monthly Edits
                  </Badge>
                )}
              </div>

              <Button
                onClick={handleSaveMonthlyAttendance}
                disabled={!hasUnsavedMonthlyChanges}
                size="sm"
                className="gap-2 font-bold shadow-md bg-primary hover:bg-primary/90 text-white shrink-0"
              >
                <Save className="h-4 w-4" />
                <span>Save Monthly Attendance</span>
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
