import SchoolOverview from '@/modules/workspace/SchoolOverview';
import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import type {
  StudentRecord,
  HomeworkRecord,
  NoticeRecord,
  AuditLogRecord,
  TimetableEntry,
} from '@/types';
import {
  Users,
  GraduationCap,
  School,
  Wallet,
  CalendarCheck,
  Calendar,
  Clock,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  Megaphone,
  UserPlus,
  FileText,
  DollarSign,
  TrendingUp,
  Sparkles,
  ChevronRight,
  ExternalLink,
  Shield,
  Layers,
  Award,
  Activity,
  Check,
  Send,
  SlidersHorizontal,
  RotateCcw,
  Eye,
  EyeOff,
} from 'lucide-react';
import { getInstitutionProfile } from '@/lib/institution';
import { useInterfacePreferences } from '@/hooks/useInterfacePreferences';
import { isSupabaseConfigured } from '@/lib/supabase';
import { getParentPortalSnapshot, type ParentPortalSnapshot } from '@/services/parentPortalService';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
  PieChart,
  Pie,
} from 'recharts';

export default function DashboardPage() {
  const { user } = useAuth();
  const role = user?.role || 'admin';

  return (
    <div className="space-y-6 pb-12">
      {role === 'admin' && <SchoolOverview />}
      {role === 'teacher' && <TeacherDashboard />}
      {role === 'parent' && <ParentDashboard />}
    </div>
  );
}

function ParentDashboard() {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState<ParentPortalSnapshot>({ learners: [], homework: [], results: [], notices: [], attendance: [] });
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured || !user?.id) {
      setLoading(false);
      setSnapshot({ learners: [], homework: [], results: [], notices: [], attendance: [] });
      return () => { active = false; };
    }
    setLoading(true);
    setError(null);
    void getParentPortalSnapshot(user.id)
      .then((data) => { if (active) setSnapshot(data); })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load family portal data.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, refreshKey]);

  const formatDate = (value: string | null | undefined) => {
    if (!value) return 'Date unavailable';
    const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? 'Date unavailable' : parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const safeExternalHref = (value: string | null | undefined) => {
    if (!value) return null;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
    } catch {
      return null;
    }
  };
  const learners = snapshot.learners;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="overflow-hidden rounded-3xl border border-sky-500/25 bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-sky-100">Family portal</p>
            <h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Welcome, {user?.full_name || 'Parent / Guardian'}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-sky-100">View linked learners, published results, attendance, homework, school notices, and fee balances from one place.</p>
          </div>
          <button type="button" onClick={() => setRefreshKey((value) => value + 1)} disabled={loading || !isSupabaseConfigured} className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60">
            <RotateCcw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </section>

      {!isSupabaseConfigured && <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-muted-foreground">Connect Supabase to load live parent portal data. Demo/local storage records are not visible to a parent account.</section>}
      {error && <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-sm text-destructive"><span>{error}</span><button type="button" onClick={() => setRefreshKey((value) => value + 1)} className="rounded-lg border border-current/30 px-3 py-1.5 font-semibold">Retry</button></section>}
      {loading && <p className="py-10 text-center text-sm text-muted-foreground">Loading secure parent portal data…</p>}

      {!loading && !error && isSupabaseConfigured && learners.length === 0 && <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
        <div className="flex gap-3">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <h2 className="font-bold text-foreground">No learner linked yet</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Ask the school office to open Parent & Family Access, invite this email address, and link it to the correct student admission number.</p>
          </div>
        </div>
      </section>}

      {!loading && learners.length > 0 && <>
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-foreground">My learners</h2><p className="text-sm text-muted-foreground">Attendance is calculated from recorded sessions in the last 90 days.</p></div><span className="text-xs text-muted-foreground">{learners.length} linked</span></div>
          <div className="grid gap-4 lg:grid-cols-2">{learners.map((learner) => <article key={learner.id} className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4"><div><h3 className="font-bold text-foreground">{learner.fullName}</h3><p className="mt-1 text-xs text-muted-foreground">{[learner.className, learner.sectionName].filter(Boolean).join(' · ') || 'Class not recorded'} · {learner.admissionNumber}</p></div><span className="rounded-full bg-sky-500/10 px-2 py-1 text-[10px] font-bold text-sky-700">Linked learner</span></div>
            <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3 text-center">
              <div className="rounded-xl bg-muted/60 p-3"><CalendarCheck className="mx-auto h-4 w-4 text-primary" /><p className="mt-2 text-sm font-black text-foreground">{learner.attendancePercent === null ? '—' : `${learner.attendancePercent}%`}</p><p className="text-[10px] text-muted-foreground">Attendance</p></div>
              <div className="rounded-xl bg-muted/60 p-3"><Award className="mx-auto h-4 w-4 text-primary" /><p className="mt-2 text-sm font-black text-foreground">{learner.latestAverage === null ? '—' : `${learner.latestAverage}%`}</p><p className="text-[10px] text-muted-foreground">Latest average</p></div>
              <div className="rounded-xl bg-muted/60 p-3"><Wallet className="mx-auto h-4 w-4 text-primary" /><p className="mt-2 text-sm font-black text-foreground">₹{learner.pendingFees.toLocaleString(undefined, { maximumFractionDigits: 2 })}</p><p className="text-[10px] text-muted-foreground">Fee balance</p></div>
            </div>
          </article>)}</div>
        </section>

        <div className="grid gap-5 xl:grid-cols-2">
          <section className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="mb-4 flex items-center gap-2"><BookOpen className="h-5 w-5 text-primary" /><div><h2 className="font-bold text-foreground">Homework</h2><p className="text-xs text-muted-foreground">Published assignments and submission status</p></div></div>
            {snapshot.homework.length === 0 ? <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No current homework was found for linked learners.</p> : <div className="space-y-3">{snapshot.homework.slice(0, 8).map((item, index) => <div key={`${item.id}-${item.studentId}-${index}`} className="flex flex-col gap-2 border-b border-border/60 pb-3 last:border-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><p className="font-semibold text-foreground">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.studentName}{item.subjectName ? ` · ${item.subjectName}` : ''}</p>{item.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>}</div><div className="shrink-0 sm:text-right"><p className="text-xs font-semibold text-foreground">Due {formatDate(item.dueDate)}</p><span className={`mt-1 inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${item.submissionStatus === 'reviewed' ? 'bg-emerald-500/10 text-emerald-700' : item.submissionStatus ? 'bg-sky-500/10 text-sky-700' : 'bg-amber-500/10 text-amber-700'}`}>{item.submissionStatus ? item.submissionStatus.replaceAll('_', ' ') : 'Not submitted'}</span>{item.feedback && <p className="mt-1 max-w-48 text-xs text-muted-foreground">{item.feedback}</p>}</div></div>)}</div>}
          </section>

          <section className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="mb-4 flex items-center gap-2"><Award className="h-5 w-5 text-primary" /><div><h2 className="font-bold text-foreground">Published results</h2><p className="text-xs text-muted-foreground">Only released marks are shown</p></div></div>
            {snapshot.results.length === 0 ? <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No published results are available yet.</p> : <div className="space-y-3">{snapshot.results.slice(0, 8).map((item) => <div key={item.id} className="flex items-start justify-between gap-3 border-b border-border/60 pb-3 last:border-0 last:pb-0"><div className="min-w-0"><p className="font-semibold text-foreground">{item.assessmentName}</p><p className="mt-1 text-xs text-muted-foreground">{item.studentName}{item.subjectName ? ` · ${item.subjectName}` : ''} · {formatDate(item.date)}</p></div><div className="shrink-0 text-right"><p className="text-sm font-bold text-foreground">{item.marks === null ? '—' : `${item.marks}${item.maxMarks !== null ? ` / ${item.maxMarks}` : ''}`}</p><p className="text-xs text-muted-foreground">{item.percentage === null ? (item.grade || 'Marks') : `${item.percentage}%`}{item.grade && item.percentage !== null ? ` · ${item.grade}` : ''}</p></div></div>)}</div>}
          </section>

          <section className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="mb-4 flex items-center gap-2"><Megaphone className="h-5 w-5 text-primary" /><div><h2 className="font-bold text-foreground">School notices</h2><p className="text-xs text-muted-foreground">Announcements addressed to families and linked classes</p></div></div>
            {snapshot.notices.length === 0 ? <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">No active notices are available.</p> : <div className="space-y-3">{snapshot.notices.slice(0, 6).map((notice) => <article key={notice.id} className="border-b border-border/60 pb-3 last:border-0 last:pb-0"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-foreground">{notice.title}</h3><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${notice.priority === 'urgent' ? 'bg-destructive/10 text-destructive' : notice.priority === 'important' ? 'bg-amber-500/10 text-amber-700' : 'bg-muted text-muted-foreground'}`}>{notice.priority}</span></div><p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{notice.content}</p><p className="mt-2 text-[11px] text-muted-foreground">Published {formatDate(notice.publishDate)}{notice.expiryDate ? ` · Expires ${formatDate(notice.expiryDate)}` : ''}</p>{safeExternalHref(notice.attachmentUrl) && <a className="mt-2 inline-flex text-xs font-semibold text-primary underline" href={safeExternalHref(notice.attachmentUrl)!} target="_blank" rel="noopener noreferrer">Open attachment</a>}</article>)}</div>}
          </section>

          <section className="rounded-2xl border border-border/80 bg-card p-5">
            <div className="mb-4 flex items-center gap-2"><CalendarCheck className="h-5 w-5 text-primary" /><div><h2 className="font-bold text-foreground">Recent attendance</h2><p className="text-xs text-muted-foreground">Latest attendance records for linked learners</p></div></div>
            {snapshot.attendance.length === 0 ? <p className="rounded-xl bg-muted/50 p-4 text-sm text-muted-foreground">Attendance records have not been published or recorded.</p> : <div className="space-y-3">{snapshot.attendance.slice(0, 8).map((item) => <div key={item.id} className="flex items-center justify-between gap-3 border-b border-border/60 pb-3 last:border-0 last:pb-0"><div><p className="text-sm font-semibold text-foreground">{item.studentName}</p><p className="text-xs text-muted-foreground">{formatDate(item.date)}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${item.status === 'present' || item.status === 'late' ? 'bg-emerald-500/10 text-emerald-700' : 'bg-amber-500/10 text-amber-700'}`}>{item.status.replaceAll('_', ' ')}</span></div>)}</div>}
          </section>
        </div>
      </>}
    </div>
  );
}

/* =========================================================================
   1. ADMIN DASHBOARD
   ========================================================================= */

export function AdminDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { preferences, updatePreferences, updateDashboardPreferences, resetDashboardPreferences } = useInterfacePreferences(user?.id);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);

  // Load live data from dataService
  const students = useMemo(() => dataService.getStudents(), []);
  const teachers = useMemo(() => dataService.getTeachers(), []);
  const classes = useMemo(() => dataService.getClasses(), []);
  const auditLogs = useMemo(() => dataService.getAuditLogs(), []);
  const studentFees = useMemo(() => dataService.getStudentFees(), []);
  const attendance = useMemo(() => dataService.getAttendance(), []);
  const feeCategories = useMemo(() => dataService.getFeeCategories(), []);
  const feeStructures = useMemo(() => dataService.getFeeStructures(), []);
  const currentAcademicYear = useMemo(() => dataService.getAcademicYears().find((year) => year.is_current), []);
  const settings = useMemo(() => dataService.getSettings(), []);
  const exams = useMemo(() => dataService.getExams(), []);
  const examResults = useMemo(() => dataService.getExamResults(), []);
  const currency = settings.currency_symbol || '₹';
  const institution = getInstitutionProfile(settings.institution_type);
  const chartColors = useMemo(() => {
    const palettes = {
      campus: ['#0f766e', '#38bdf8', '#6366f1', '#f59e0b', '#f43f5e'],
      ocean: ['#0369a1', '#0ea5e9', '#14b8a6', '#60a5fa', '#2563eb'],
      forest: ['#166534', '#65a30d', '#0d9488', '#84cc16', '#a3e635'],
      sunset: ['#be123c', '#ea580c', '#f59e0b', '#7c3aed', '#db2777'],
    } as const;
    return palettes[preferences.dashboard.chartPalette] || palettes.campus;
  }, [preferences.dashboard.chartPalette]);

  // Compute fee stats
  const feeStats = useMemo(() => {
    let totalExpected = 0;
    let totalPaid = 0;
    let totalPending = 0;

    studentFees.forEach((sf) => {
      totalExpected += sf.final_amount || 0;
      totalPaid += sf.paid || 0;
      totalPending += sf.pending || 0;
    });

    const collectionPercentage = totalExpected > 0 ? Math.round((totalPaid / totalExpected) * 100) : 0;

    return {
      collected: totalPaid,
      pending: totalPending,
      target: totalExpected,
      percentage: collectionPercentage,
    };
  }, [studentFees]);

  const attendanceTrendData = useMemo(() => {
    const dates = Array.from(new Set(attendance.map((record) => record.date))).sort().slice(-7);
    return dates.map((date) => {
      const records = attendance.filter((record) => record.date === date);
      const presentCount = records.filter((record) => ['present', 'late', 'half_day', 'excused'].includes(record.status)).length;
      const present = records.length ? Math.round((presentCount / records.length) * 1000) / 10 : 0;
      return { day: new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), present, absent: Math.round((100 - present) * 10) / 10, studentsPresent: presentCount };
    });
  }, [attendance]);

  const enrollmentByClassData = useMemo(() => classes
    .map((classRecord) => ({
      className: classRecord.name,
      students: students.filter((student) => student.current_enrollment?.class_id === classRecord.id).length,
    }))
    .sort((a, b) => b.students - a.students)
    .slice(0, 10), [classes, students]);

  const studentDemographicsData = useMemo(() => {
    const counts = students.reduce((result, student) => {
      const key = student.gender === 'male' ? 'Male' : student.gender === 'female' ? 'Female' : 'Other';
      result[key] = (result[key] || 0) + 1;
      return result;
    }, {} as Record<string, number>);
    return ['Male', 'Female', 'Other'].map((name) => ({ name, value: counts[name] || 0 })).filter((item) => item.value > 0);
  }, [students]);

  const attendanceStatusData = useMemo(() => {
    const labels: Record<string, string> = {
      present: 'Present', absent: 'Absent', late: 'Late', half_day: 'Half day', leave: 'Leave', excused: 'Excused',
    };
    const counts = attendance.reduce((result, record) => {
      const key = labels[record.status] || 'Other';
      result[key] = (result[key] || 0) + 1;
      return result;
    }, {} as Record<string, number>);
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }, [attendance]);

  const academicPerformanceData = useMemo(() => {
    return exams.map((exam) => {
      const marks = examResults
        .filter((result) => result.exam_id === exam.id && typeof result.marks === 'number')
        .map((result) => result.marks as number);
      return {
        exam: exam.name.length > 18 ? `${exam.name.slice(0, 16)}…` : exam.name,
        average: marks.length ? Math.round((marks.reduce((total, mark) => total + mark, 0) / marks.length) * 10) / 10 : null,
        records: marks.length,
      };
    }).filter((item) => item.records > 0).slice(0, 8);
  }, [examResults, exams]);

  const feeBreakdownData = useMemo(() => {
    const structureCategories = new Map(feeStructures.map((structure) => [structure.id, feeCategories.find((category) => category.id === structure.fee_category_id)?.name || 'Uncategorised']));
    const grouped = new Map<string, { category: string; collected: number; pending: number }>();
    studentFees.forEach((fee) => {
      const category = structureCategories.get(fee.fee_structure_id) || 'Uncategorised';
      const current = grouped.get(category) || { category, collected: 0, pending: 0 };
      current.collected += fee.paid || 0;
      current.pending += fee.pending || 0;
      grouped.set(category, current);
    });
    return Array.from(grouped.values());
  }, [feeCategories, feeStructures, studentFees]);

  const attendanceToday = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const records = attendance.filter((record) => record.date === today);
    const present = records.filter((record) => ['present', 'late', 'half_day', 'excused'].includes(record.status)).length;
    return { present, total: records.length, percentage: records.length ? Math.round((present / records.length) * 1000) / 10 : null };
  }, [attendance]);

  const averageAttendance = attendanceTrendData.length
    ? Math.round((attendanceTrendData.reduce((sum, record) => sum + record.present, 0) / attendanceTrendData.length) * 10) / 10
    : null;

  const feePieData = [
    { name: 'Collected', value: feeStats.collected, color: '#10b981' },
    { name: 'Pending', value: feeStats.pending, color: '#f59e0b' },
  ];

  const formatCurrency = (amt: number) => {
    return currency + amt.toLocaleString('en-IN');
  };

  return (
    <div className={preferences.density === 'compact' ? 'space-y-4' : preferences.density === 'spacious' ? 'space-y-7' : 'space-y-6'}>
      <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card/70 p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground">Workspace preferences</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Personalize the dashboard without changing institutional data.</p>
        </div>
        <button
          onClick={() => setIsCustomizeOpen((open) => !open)}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-border/70 bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
          {isCustomizeOpen ? 'Close preferences' : 'Customize dashboard'}
        </button>
      </div>

      {isCustomizeOpen && (
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-3.5 sm:grid-cols-2 lg:grid-cols-5 sm:p-4">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/70 p-3 text-xs font-semibold text-foreground">
            Display density
            <select value={preferences.density} onChange={(event) => updatePreferences({ density: event.target.value as typeof preferences.density })} className="rounded-lg border border-input bg-background px-2 py-1 text-[11px] font-medium">
              <option value="compact">Compact</option>
              <option value="comfortable">Comfortable</option>
              <option value="spacious">Spacious</option>
            </select>
          </label>
          {([
            ['showQuickActions', 'Quick actions'],
            ['showFinance', 'Financial insights'],
            ['showAnalytics', 'All analytics'],
            ['showActivity', 'Activity feed'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => updateDashboardPreferences({ [key]: !preferences.dashboard[key] })}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/70 p-3 text-left text-xs font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <span>{label}</span>
              {preferences.dashboard[key] ? <Eye className="h-4 w-4 text-emerald-500" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
            </button>
          ))}
          {([
            ['showEnrollmentByClass', 'Enrollment by class'],
            ['showStudentDemographics', 'Student demographics'],
            ['showAttendanceBreakdown', 'Attendance breakdown'],
            ['showAcademicPerformance', 'Exam performance'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => updateDashboardPreferences({ [key]: !preferences.dashboard[key] })}
              className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/70 p-3 text-left text-xs font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <span>{label}</span>
              {preferences.dashboard[key] ? <Eye className="h-4 w-4 text-emerald-500" /> : <EyeOff className="h-4 w-4 text-muted-foreground" />}
            </button>
          ))}
          <label className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/70 p-3 text-xs font-semibold text-foreground">
            Chart colors
            <select value={preferences.dashboard.chartPalette} onChange={(event) => updateDashboardPreferences({ chartPalette: event.target.value as typeof preferences.dashboard.chartPalette })} className="max-w-32 rounded-lg border border-input bg-background px-2 py-1 text-[11px] font-medium">
              <option value="campus">Campus</option><option value="ocean">Ocean</option><option value="forest">Forest</option><option value="sunset">Sunset</option>
            </select>
          </label>
          <button onClick={resetDashboardPreferences} className="inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10 sm:col-span-2 lg:col-span-5">
            <RotateCcw className="h-3.5 w-3.5" /> Reset dashboard defaults
          </button>
        </div>
      )}

      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-teal-800 via-teal-900 to-slate-900 rounded-2xl p-4 sm:p-5 md:p-6 text-white shadow-md min-w-0">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 text-white backdrop-blur-sm">
              Administrator Console
            </span>
            <span className="text-xs text-teal-100">{currentAcademicYear?.name || 'Academic year not configured'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight break-words">
            {settings.name || 'School'} Overview
          </h1>
          <p className="text-xs sm:text-sm text-teal-50 max-w-xl">
            Recorded status of {students.length} active {institution.learners.toLowerCase()}, {teachers.length} {institution.staffPlural.toLowerCase()}, fee collections, and attendance entries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 self-start md:self-auto w-full sm:w-auto">
          <button
            onClick={() => navigate('/app/attendance')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-teal-950 hover:bg-teal-50 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer w-full sm:w-auto justify-center sm:justify-start"
          >
            <CalendarCheck className="h-4 w-4 text-teal-800" />
            Mark Attendance
          </button>
          <button
            onClick={() => navigate('/app/fees')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-500/40 hover:bg-indigo-500/60 text-white border border-white/20 transition-colors flex items-center gap-1.5 cursor-pointer w-full sm:w-auto justify-center sm:justify-start"
          >
            <Wallet className="h-4 w-4" />
            Collect Fees
          </button>
        </div>
      </div>

      {/* 5 Primary StatCards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-3.5">
        {/* Total Students */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total {institution.learners}</span>
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-slate-900 dark:text-white">{students.length}</span>
            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-emerald-600 font-semibold truncate">
              <TrendingUp className="h-3 w-3 shrink-0" />
              <span>Active institution records</span>
            </div>
          </div>
        </div>

        {/* Total Teachers */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total {institution.staffPlural}</span>
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <GraduationCap className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {teachers.length}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Active teaching team
            </div>
          </div>
        </div>

        {/* Active Classes */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Active {institution.academicUnits}</span>
            <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <School className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-slate-900 dark:text-white">
              {classes.length}
            </span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              Academic units on record
            </div>
          </div>
        </div>

        {/* Fee Collection */}
        <div className={`${preferences.dashboard.showFinance ? '' : 'hidden'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Fee Collection ({currency})</span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums truncate block">
              {formatCurrency(feeStats.collected)}
            </span>
            <div className="flex items-center justify-between text-[11px] mt-1 text-slate-500">
              <span>{feeStats.percentage}% collected</span>
              <span className="text-amber-600 font-medium truncate">{formatCurrency(feeStats.pending)} pending</span>
            </div>
          </div>
        </div>

        {/* Attendance Today */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Attendance Today</span>
            <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400">
              <CalendarCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{attendanceToday.percentage === null ? '—' : `${attendanceToday.percentage}%`}</span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              {attendanceToday.total ? `${attendanceToday.present} present / ${attendanceToday.total - attendanceToday.present} absent` : 'No attendance recorded today'}
            </div>
          </div>
        </div>
      </div>

      {/* Module Quick Actions Bar */}
      <div className={`${preferences.dashboard.showQuickActions ? '' : 'hidden'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm`}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Administrative Quick Actions
          </h2>
          <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">Common workflows</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={() => navigate('/app/students')}
            className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all text-left group cursor-pointer"
          >
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 group-hover:scale-105 transition-transform">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Enroll Student</div>
              <div className="text-[10px] text-slate-500">Admissions & profiles</div>
            </div>
          </button>

          <button
            onClick={() => navigate('/app/attendance')}
            className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all text-left group cursor-pointer"
          >
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 group-hover:scale-105 transition-transform">
              <CalendarCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Mark Attendance</div>
              <div className="text-[10px] text-slate-500">Daily roll call & leaves</div>
            </div>
          </button>

          <button
            onClick={() => navigate('/app/notices')}
            className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all text-left group cursor-pointer"
          >
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 group-hover:scale-105 transition-transform">
              <Megaphone className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Issue Notice</div>
              <div className="text-[10px] text-slate-500">Circulate school memo</div>
            </div>
          </button>

          <button
            onClick={() => navigate('/app/fees')}
            className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all text-left group cursor-pointer"
          >
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 group-hover:scale-105 transition-transform">
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white">Record Fee</div>
              <div className="text-[10px] text-slate-500">Payments & receipts</div>
            </div>
          </button>
        </div>
      </div>

      {/* Analytics Charts Row */}
      <div className={`${preferences.dashboard.showAnalytics ? '' : 'hidden'} grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 min-w-0`}>
        {/* Left: 7-day Attendance Trend (AreaChart) */}
        <div className={`${preferences.dashboard.showFinance ? 'xl:col-span-7' : 'xl:col-span-12'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 md:p-5 shadow-sm space-y-4 min-w-0 overflow-hidden`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-indigo-600" />
                7-Day Attendance Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Calculated from the most recent recorded attendance dates
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 self-start sm:self-auto">
              {averageAttendance === null ? 'No recorded data' : `Average ${averageAttendance}% Present`}
            </span>
          </div>

          <div className="h-56 sm:h-64 w-full pt-2 min-w-0 overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={attendanceTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="attendanceGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColors[0]} stopOpacity={0.4} />
                    <stop offset="95%" stopColor={chartColors[0]} stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="absentGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColors[4]} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={chartColors[4]} stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.6} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#cbd5e1' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} unit="%" />
                <Tooltip
                  formatter={(val, name) => [
                    `${val}%`,
                    name === 'present' ? 'Present %' : 'Absent %',
                  ]}
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderRadius: '0.75rem',
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Area
                  type="monotone"
                  dataKey="present"
                  name="Present %"
                  stroke={chartColors[0]}
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#attendanceGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="absent"
                  name="Absent %"
                  stroke={chartColors[4]}
                  strokeWidth={1.5}
                  fillOpacity={1}
                  fill="url(#absentGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Fee Collection vs Pending (BarChart) */}
        <div className={`${preferences.dashboard.showFinance ? '' : 'hidden'} xl:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 md:p-5 shadow-sm space-y-4 min-w-0 overflow-hidden`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wallet className="h-4 w-4 text-emerald-600" />
                Fee Collection Status
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Calculated from recorded student fee balances
              </p>
            </div>
            <button
              onClick={() => navigate('/app/fees')}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
            >
              Details →
            </button>
          </div>

          <div className="h-56 sm:h-64 w-full pt-2 min-w-0 overflow-hidden">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={feeBreakdownData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.6} />
                <XAxis dataKey="category" tick={{ fontSize: 10 }} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `₹${v / 1000}k`}
                />
                <Tooltip
                  formatter={(val: any) => formatCurrency(Number(val))}
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderRadius: '0.75rem',
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Bar dataKey="collected" name="Collected" fill={chartColors[0]} radius={[4, 4, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill={chartColors[3]} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Additional configurable analytics */}
      <div className={`${preferences.dashboard.showAnalytics ? '' : 'hidden'} grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-2 min-w-0`}>
        {preferences.dashboard.showEnrollmentByClass && (
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div><h2 className="text-sm font-bold text-slate-900 dark:text-white">Enrollment by class</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Current active enrollment grouped by academic class</p></div>
              <School className="h-4 w-4 shrink-0" style={{ color: chartColors[0] }} />
            </div>
            {enrollmentByClassData.some((item) => item.students > 0) ? (
              <div className="h-64 w-full min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={enrollmentByClassData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.65} /><XAxis dataKey="className" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip contentStyle={{ backgroundColor: '#1e293b', borderRadius: '0.75rem', border: 'none', color: '#fff', fontSize: '12px' }} /><Bar dataKey="students" name="Students" fill={chartColors[0]} radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div>
            ) : <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 dark:border-slate-800">No class enrollment data recorded</div>}
          </section>
        )}

        {preferences.dashboard.showStudentDemographics && (
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div><h2 className="text-sm font-bold text-slate-900 dark:text-white">Student demographics</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Gender distribution across recorded student profiles</p></div>
              <Users className="h-4 w-4 shrink-0" style={{ color: chartColors[1] }} />
            </div>
            {studentDemographicsData.length ? (
              <div className="h-64 w-full min-w-0"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={studentDemographicsData} dataKey="value" nameKey="name" cx="50%" cy="48%" innerRadius={55} outerRadius={88} paddingAngle={3} label={({ name, percent }) => `${name} ${Math.round((percent || 0) * 100)}%`} labelLine={false}>{studentDemographicsData.map((item, index) => <Cell key={item.name} fill={chartColors[index % chartColors.length]} />)}</Pie><Tooltip contentStyle={{ backgroundColor: '#1e293b', borderRadius: '0.75rem', border: 'none', color: '#fff', fontSize: '12px' }} /><Legend wrapperStyle={{ fontSize: '11px' }} /></PieChart></ResponsiveContainer></div>
            ) : <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 dark:border-slate-800">No student demographic data recorded</div>}
          </section>
        )}

        {preferences.dashboard.showAttendanceBreakdown && (
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div><h2 className="text-sm font-bold text-slate-900 dark:text-white">Attendance status breakdown</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Recorded present, absent, late and leave statuses</p></div>
              <CalendarCheck className="h-4 w-4 shrink-0" style={{ color: chartColors[2] }} />
            </div>
            {attendanceStatusData.length ? (
              <div className="h-64 w-full min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={attendanceStatusData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.65} /><XAxis dataKey="status" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip contentStyle={{ backgroundColor: '#1e293b', borderRadius: '0.75rem', border: 'none', color: '#fff', fontSize: '12px' }} /><Bar dataKey="count" name="Records" radius={[5, 5, 0, 0]}>{attendanceStatusData.map((item, index) => <Cell key={item.status} fill={chartColors[index % chartColors.length]} />)}</Bar></BarChart></ResponsiveContainer></div>
            ) : <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 dark:border-slate-800">No attendance records available</div>}
          </section>
        )}

        {preferences.dashboard.showAcademicPerformance && (
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div><h2 className="text-sm font-bold text-slate-900 dark:text-white">Exam performance trend</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Average recorded marks by examination</p></div>
              <Award className="h-4 w-4 shrink-0" style={{ color: chartColors[3] }} />
            </div>
            {academicPerformanceData.length ? (
              <div className="h-64 w-full min-w-0"><ResponsiveContainer width="100%" height="100%"><LineChart data={academicPerformanceData} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.65} /><XAxis dataKey="exam" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} /><YAxis domain={[0, 100]} tick={{ fontSize: 10 }} tickLine={false} axisLine={false} /><Tooltip formatter={(value: unknown) => [`${value}%`, 'Average marks']} contentStyle={{ backgroundColor: '#1e293b', borderRadius: '0.75rem', border: 'none', color: '#fff', fontSize: '12px' }} /><Line type="monotone" dataKey="average" name="Average marks" stroke={chartColors[3]} strokeWidth={2.5} dot={{ r: 4, fill: chartColors[3] }} activeDot={{ r: 6 }} /></LineChart></ResponsiveContainer></div>
            ) : <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 dark:border-slate-800">No exam marks recorded yet</div>}
          </section>
        )}
      </div>

      {/* Audit Activity Log Feed */}
      <div className={`${preferences.dashboard.showActivity ? '' : 'hidden'} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Recent System & Audit Activity
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">Live school event stream</span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {auditLogs.slice(0, 5).map((log) => {
            const dateStr = new Date(log.created_at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const isPayment = log.action.includes('PAYMENT');
            const isAttendance = log.action.includes('ATTENDANCE');
            const isCreate = log.action.includes('CREATE');

            return (
              <div key={log.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                      isPayment
                        ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60'
                        : isAttendance
                        ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60'
                        : 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60'
                    }`}
                  >
                    {isPayment ? (
                      <Wallet className="h-3.5 w-3.5" />
                    ) : isAttendance ? (
                      <CalendarCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Layers className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{log.action.replace(/_/g, ' ')}</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        {log.entity}
                      </span>
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5">
                      {log.metadata
                        ? Object.entries(log.metadata)
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(' • ')
                        : `Target ID: ${log.entity_id}`}
                    </div>
                  </div>
                </div>

                <div className="text-right text-[11px] text-slate-400 font-mono shrink-0">
                  {dateStr}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   2. TEACHER DASHBOARD
   ========================================================================= */

function TeacherDashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const teachers = useMemo(() => dataService.getTeachers(), []);
  const classes = useMemo(() => dataService.getClasses(), []);
  const subjects = useMemo(() => dataService.getSubjects(), []);
  const timetable = useMemo(() => dataService.getTimetable(), []);
  const attendance = useMemo(() => dataService.getAttendance(), []);
  const students = useMemo(() => dataService.getStudents(), []);
  const currentTeacher = teachers.find((teacher) => teacher.user_id === user?.id || teacher.email === user?.email);
  const today = new Date();
  const todayKey = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const todayName = today.toLocaleDateString('en-US', { weekday: 'long' });

  const myClasses = useMemo(() => {
    if (!currentTeacher) return [];
    const classIds = Array.from(new Set([
      ...classes.filter((classRecord) => classRecord.class_teacher_id === currentTeacher.id).map((classRecord) => classRecord.id),
      ...timetable.filter((entry) => entry.teacher_id === currentTeacher.id).map((entry) => entry.class_id),
    ]));
    return classIds.map((classId) => {
      const classRecord = classes.find((item) => item.id === classId);
      const relevantSlot = timetable.find((entry) => entry.teacher_id === currentTeacher.id && entry.class_id === classId);
      const classAttendance = attendance.filter((record) => record.class_id === classId && record.date === todayKey);
      return {
        id: classId,
        name: classRecord?.name || 'Assigned class',
        subject: subjects.find((subject) => subject.id === relevantSlot?.subject_id)?.name || 'Assigned subject',
        room: relevantSlot?.room || 'Room not assigned',
        students: students.filter((student) => student.current_enrollment?.class_id === classId).length,
        isClassTeacher: classRecord?.class_teacher_id === currentTeacher.id,
        attendanceDone: classAttendance.length > 0,
      };
    });
  }, [attendance, classes, currentTeacher, students, subjects, timetable, todayKey]);

  const todaySchedule = useMemo(() => {
    if (!currentTeacher) return [];
    const nowMinutes = today.getHours() * 60 + today.getMinutes();
    return timetable
      .filter((entry) => entry.teacher_id === currentTeacher.id && entry.day === todayName)
      .sort((a, b) => a.period - b.period)
      .map((entry) => {
        const [startHour, startMinute] = entry.start_time.split(':').map(Number);
        const [endHour, endMinute] = entry.end_time.split(':').map(Number);
        const start = startHour * 60 + startMinute;
        const end = endHour * 60 + endMinute;
        return {
          period: entry.period,
          time: `${entry.start_time} – ${entry.end_time}`,
          class: classes.find((classRecord) => classRecord.id === entry.class_id)?.name || 'Assigned class',
          subject: subjects.find((subject) => subject.id === entry.subject_id)?.name || 'Assigned subject',
          room: entry.room || 'Room not assigned',
          status: nowMinutes > end ? 'completed' : nowMinutes >= start ? 'in_progress' : 'upcoming',
        };
      });
  }, [classes, currentTeacher, subjects, timetable, today, todayName]);

  const pendingAttendance = myClasses.filter((classRecord) => !classRecord.attendanceDone).length;
  const assignedSubjects = new Set(todaySchedule.map((slot) => slot.subject));

  return (
    <div className="space-y-6">
      {/* Teacher Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-emerald-700 via-teal-700 to-teal-900 rounded-2xl p-6 text-white shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 text-white backdrop-blur-sm">
              Faculty Portal
            </span>
            <span className="text-xs text-teal-200">{currentTeacher?.department || 'Faculty workspace'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.full_name || 'Faculty member'}
          </h1>
          <p className="text-xs sm:text-sm text-teal-100 max-w-xl">
            You have {todaySchedule.length} teaching period{todaySchedule.length === 1 ? '' : 's'} scheduled today. {pendingAttendance} assigned class{pendingAttendance === 1 ? '' : 'es'} need attendance attention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            onClick={() => navigate('/app/attendance')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-teal-900 hover:bg-emerald-50 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <CalendarCheck className="h-4 w-4 text-emerald-700" />
            Mark Attendance
          </button>
          <button
            onClick={() => navigate('/app/homework')}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-teal-600/50 hover:bg-teal-600/70 text-white border border-white/20 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
            Add Homework
          </button>
        </div>
      </div>

      {/* 4 StatCards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">My Classes</span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <School className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-slate-900 dark:text-white">{myClasses.length} {myClasses.length === 1 ? 'Class' : 'Classes'}</span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {myClasses.reduce((total, classRecord) => total + classRecord.students, 0)} enrolled learners across assigned classes
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Assigned Subjects</span>
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <BookOpen className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-slate-900 dark:text-white">{assignedSubjects.size} {assignedSubjects.size === 1 ? 'Subject' : 'Subjects'}</span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {assignedSubjects.size ? Array.from(assignedSubjects).join(' · ') : 'No timetable subjects assigned'}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Today's Classes</span>
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-slate-900 dark:text-white">{todaySchedule.length} Periods</span>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">
              {todaySchedule.filter((slot) => slot.status === 'completed').length} completed • {todaySchedule.filter((slot) => slot.status === 'in_progress').length} ongoing
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Attendance</span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400">{pendingAttendance} {pendingAttendance === 1 ? 'Section' : 'Sections'}</span>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {pendingAttendance ? 'Attendance has not been recorded for these classes today' : 'Attendance is recorded for assigned classes today'}
            </div>
          </div>
        </div>
      </div>

      {/* Main Teacher Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 min-w-0">
        {/* Left Column: Quick Access to Assigned Classes */}
        <div className="xl:col-span-6 space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <School className="h-4 w-4 text-emerald-600" />
              My Assigned Classes
            </h2>
            <span className="text-xs text-slate-500">Your assigned academic units</span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {myClasses.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">No class assignments are linked to this account yet.</div> : myClasses.map((cls) => (
              <div
                key={cls.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-800 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {cls.name}
                      </span>
                      {cls.isClassTeacher && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Class Teacher
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {cls.subject} • {cls.room} • {cls.students} enrolled students
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      cls.attendanceDone
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400'
                    }`}
                  >
                    {cls.attendanceDone ? 'Attendance Marked' : 'Attendance Due'}
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                  <button
                    onClick={() => navigate('/app/attendance')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer"
                  >
                    Mark Attendance
                  </button>
                  <button
                    onClick={() => navigate('/app/homework')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Assignments
                  </button>
                  <button
                    onClick={() => navigate('/app/students')}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    View Roster
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Today's Timetable Schedule */}
        <div className="xl:col-span-6 space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-600" />
              Today's Teaching Schedule
            </h2>
            <button
              onClick={() => navigate('/app/timetable')}
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
            >
              Full Timetable →
            </button>
          </div>

          <div className="space-y-2.5">
            {todaySchedule.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">No timetable period is assigned to this account for {todayName}.</div> : todaySchedule.map((slot) => {
              const isNow = slot.status === 'in_progress';
              const isDone = slot.status === 'completed';

              return (
                <div
                  key={slot.period}
                  className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between ${
                    isNow
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 ring-2 ring-emerald-500/20'
                      : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                        isNow
                          ? 'bg-emerald-600 text-white animate-pulse'
                          : isDone
                          ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                          : 'bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                      }`}
                    >
                      P{slot.period}
                    </div>
                    <div>
                      <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{slot.subject}</span>
                        <span className="text-[11px] font-normal text-slate-500">({slot.class})</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {slot.time} • {slot.room}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      isNow
                        ? 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100'
                        : isDone
                        ? 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {isNow ? 'In Progress' : isDone ? 'Done' : 'Upcoming'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
