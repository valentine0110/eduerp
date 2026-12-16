import { isSupabaseConfigured } from '@/lib/supabase';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownToLine, ArrowRight, CalendarCheck, Check, ChevronRight, ClipboardList, GraduationCap, Megaphone, RefreshCw, School, Users, Wallet } from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import { useModules } from '@/hooks/useModules';
import { localDateKey, summarizeOperations } from './operations';
import type { ModuleKey } from '@/types';

export default function SchoolOverview() {
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState<'all' | 'finance' | 'academic'>('all');
  const { isModuleEnabled } = useModules();
  useEffect(() => {
    const refresh = () => setRevision(value => value + 1);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener('erp-data-change', refresh);
    const timer = window.setInterval(refresh, 60000);
    return () => { window.removeEventListener('focus', refresh); window.removeEventListener('storage', refresh); window.removeEventListener('erp-data-change', refresh); window.clearInterval(timer); };
  }, []);
  const snapshot = useMemo(() => {
    const today = localDateKey();
    const settings = dataService.getSettings();
    const year = dataService.getAcademicYears().find(item => item.is_current);
    const students = dataService.getStudents();
    const classes = dataService.getClasses().filter(item => item.status === 'active' && item.academic_year_id === year?.id);
    const attendance = dataService.getAttendance({ date: today });
    const summary = summarizeOperations({ students, attendance, fees: dataService.getStudentFees(), admissions: isModuleEnabled('admissions') ? dataService.getAdmissions() : [], academicYearId: year?.id, today });
    const notices = dataService.getNotices().filter(item => item.status === 'published' && (!item.publish_date || item.publish_date.slice(0, 10) <= today) && (!item.expiry_date || item.expiry_date.slice(0, 10) >= today)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 3);
    const leaves = isModuleEnabled('staff_leave') ? dataService.getLeaveRequests().filter(item => item.status === 'pending') : [];
    return { attendance, today, settings, year, classes, summary, notices, leaves };
  }, [revision, isModuleEnabled]);
  const { summary, settings, year, today } = snapshot;
  const money = (value: number) => `${settings.currency_symbol || '₹'}${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  const availableActions: { title: string; description: string; count: number; path: string; module: ModuleKey; category: string; icon: typeof Users; tone: string }[] = [
    { title: 'Complete today’s attendance', description: 'Active students with no attendance record today', count: summary.unmarked, path: '/app/attendance', module: 'attendance', category: 'academic', icon: CalendarCheck, tone: 'amber' },
    { title: 'Follow up overdue fees', description: `${money(summary.overdueAmount)} outstanding past the due date`, count: summary.overdue.length, path: '/app/fees', module: 'fees', category: 'finance', icon: Wallet, tone: 'rose' },
    { title: 'Review admission applications', description: 'Applications awaiting a decision or review', count: summary.pendingAdmissions.length, path: '/app/admissions', module: 'admissions', category: 'academic', icon: GraduationCap, tone: 'blue' },
    { title: 'Review staff leave', description: 'Requests awaiting approval', count: snapshot.leaves.length, path: '/app/leave', module: 'staff_leave', category: 'academic', icon: ClipboardList, tone: 'violet' },
  ];
  const actions = availableActions.filter(action => isModuleEnabled(action.module) && action.count > 0);
  const visibleActions = actions.filter(action => view === 'all' || action.category === view);
  const quickLinks: { label: string; path: string; icon: typeof Users; module: ModuleKey }[] = [
    { label: 'Student directory', path: '/app/students', icon: Users, module: 'students' },
    { label: 'Mark attendance', path: '/app/attendance', icon: CalendarCheck, module: 'attendance' },
    { label: 'Collect fees', path: '/app/fees', icon: Wallet, module: 'fees' },
    { label: 'School notices', path: '/app/notices', icon: Megaphone, module: 'notices' },
  ];
  const exportSummary = () => {
    const rows = [['School operations snapshot', today], ['Data source', isSupabaseConfigured ? 'School database' : 'Local preview records'], ['Academic year', year?.name || 'Not configured'], ['Active students', summary.activeStudents.length], ['Attendance recorded', summary.marked], ['Attendance not recorded', summary.unmarked], ['Collected', year ? summary.collected : 'Not available'], ['Outstanding', year ? summary.outstanding : 'Not available'], ['Overdue invoices', summary.overdue.length]];
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/^[=+@-]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `school-overview-${today}.csv`; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <div className="school-overview space-y-6 pb-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> SCHOOL WORKSPACE <span className="text-border">/</span> {year?.name || 'Academic year not set'}</div><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Your school, at a glance.</h1><p className="mt-2 text-sm text-muted-foreground">A clear view of the day. A focused place to get things done.</p></div>
      <div className="flex items-center gap-2"><button className="workspace-button" onClick={() => setRevision(value => value + 1)} aria-label="Refresh overview"><RefreshCw className="h-4 w-4" /></button><button onClick={exportSummary} className="workspace-button"><ArrowDownToLine className="h-4 w-4" /> Export summary</button></div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-0"><div className="flex gap-6"><span className="border-b-2 border-primary pb-3 text-sm font-semibold text-primary">Overview</span><Link to="/app/analytics" className="pb-3 text-sm text-muted-foreground hover:text-foreground">Detailed analytics</Link><Link to="/app/workspace" className="pb-3 text-sm text-muted-foreground hover:text-foreground">School setup</Link></div><p className="pb-3 text-xs text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p></div>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="School metrics">
      {[
        { label: 'Active students', value: summary.activeStudents.length.toLocaleString(), detail: `${snapshot.classes.length} active classes this academic year`, icon: Users, tone: 'blue' },
        { label: 'Attendance today', value: summary.attendanceRate === null ? 'Not recorded' : `${summary.attendanceRate}%`, detail: `${summary.present} present or late · ${summary.marked} records`, icon: CalendarCheck, tone: 'teal' },
        { label: 'Fees collected', value: year ? money(summary.collected) : '—', detail: year ? `${year.name} · recorded payments` : 'Set a current academic year', icon: Wallet, tone: 'violet' },
        { label: 'Outstanding balance', value: year ? money(summary.outstanding) : '—', detail: `${summary.overdue.length} overdue invoices this year`, icon: ClipboardList, tone: 'amber' },
      ].map(metric => <article key={metric.label} className="workspace-panel p-5"><div className="flex items-center justify-between"><p className="text-sm font-medium text-muted-foreground">{metric.label}</p><span className={`workspace-icon ${metric.tone}`}><metric.icon className="h-4 w-4" /></span></div><p className="mt-5 text-3xl font-semibold tracking-tight tabular-nums">{metric.value}</p><p className="mt-2 text-xs text-muted-foreground">{metric.detail}</p></article>)}
    </section>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]">
      <div className="space-y-6"><section className="workspace-panel overflow-hidden"><div className="flex flex-wrap items-start justify-between gap-3 p-5 sm:p-6"><div className="flex items-center gap-3"><span className="workspace-icon amber"><ClipboardList className="h-5 w-5" /></span><div><h2 className="text-base font-semibold">Needs your attention</h2><p className="mt-1 text-xs text-muted-foreground">Follow through on the work that matters today.</p></div></div><span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{actions.length} workflows</span></div><div className="flex gap-2 border-b border-border px-5 pb-4" role="group" aria-label="Filter workflows">{(['all', 'academic', 'finance'] as const).map(filter => <button key={filter} aria-pressed={view === filter} onClick={() => setView(filter)} className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${view === filter ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>{filter === 'all' ? 'All activity' : filter === 'academic' ? 'School operations' : 'Finance'}</button>)}</div><div className="divide-y divide-border">{visibleActions.map(action => <Link key={action.path} to={action.path} className="flex items-center gap-4 p-5 transition-colors hover:bg-muted/50 sm:px-6"><span className={`workspace-icon ${action.tone}`}><action.icon className="h-4 w-4" /></span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">{action.title}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{action.description}</p></div><span className="text-lg font-semibold tabular-nums">{action.count}</span><ChevronRight className="h-4 w-4 text-muted-foreground" /></Link>)}{visibleActions.length === 0 && <div className="p-10 text-center"><Check className="mx-auto mb-3 h-7 w-7 text-primary" /><h3 className="font-semibold">You’re all caught up here</h3><p className="mt-1 text-sm text-muted-foreground">No pending items in this category based on the available records.</p></div>}</div></section>
      <section className="workspace-panel p-5 sm:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold">Attendance coverage</h2><p className="mt-1 text-xs text-muted-foreground">Today’s register completion by active class</p></div><Link to="/app/attendance" className="text-xs font-semibold text-primary">Open register <span aria-hidden="true">↗</span></Link></div><div className="space-y-5">{snapshot.classes.slice(0, 6).map(classRecord => {
        const students = summary.activeStudents.filter(student => student.current_enrollment?.class_id === classRecord.id);
        const ids = new Set(students.map(student => student.id));
        const marked = new Set(snapshot.attendance.filter(record => record.class_id === classRecord.id && ids.has(record.student_id)).map(record => record.student_id)).size;
        const percent = students.length ? Math.round(marked / students.length * 100) : 0;
        return <div key={classRecord.id}><div className="mb-2 flex items-center justify-between text-xs"><span className="font-medium">{classRecord.name}</span><span className="text-muted-foreground">{marked} / {students.length} recorded</span></div><div role="progressbar" aria-label={`${classRecord.name} attendance recorded`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} /></div></div>;
      })}{snapshot.classes.length === 0 && <p className="py-5 text-sm text-muted-foreground">Set up classes in the current academic year to see coverage.</p>}</div>{snapshot.classes.length > 6 && <p className="mt-5 text-xs text-muted-foreground">Showing 6 of {snapshot.classes.length} classes. Open the register for all classes.</p>}</section></div>
      <div className="space-y-6"><section className="workspace-panel p-5 sm:p-6"><h2 className="font-semibold">Everyday essentials</h2><p className="mt-1 text-xs text-muted-foreground">Your most-used school workflows.</p><div className="mt-5 grid grid-cols-2 gap-3">{quickLinks.filter(item => isModuleEnabled(item.module)).map(item => <Link key={item.path} to={item.path} className="rounded-xl border border-border p-4 transition-colors hover:border-primary/40 hover:bg-primary/5"><item.icon className="mb-3 h-5 w-5 text-primary" /><p className="text-xs font-semibold">{item.label}</p></Link>)}</div></section>
      <section className="rounded-2xl bg-[#123c37] p-6 text-white"><School className="mb-4 h-6 w-6 text-emerald-200" /><p className="text-xs font-medium uppercase tracking-widest text-emerald-200">Built around your school</p><h2 className="mt-2 text-xl font-semibold">A strong start, every term.</h2><p className="mt-3 text-sm leading-relaxed text-emerald-50/75">Review your school profile, academic structure, and team before the next term begins.</p><Link to="/app/workspace" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-[#123c37]">Review school setup <ArrowRight className="h-4 w-4" /></Link></section>
      <section className="workspace-panel p-5 sm:p-6"><div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Notice board</h2><Link to="/app/notices" className="text-xs font-semibold text-primary">View all</Link></div>{snapshot.notices.length ? <div className="divide-y divide-border">{snapshot.notices.map(notice => <Link key={notice.id} to="/app/notices" className="block py-4 first:pt-0"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-primary">{notice.audience} · {notice.priority}</p><h3 className="text-sm font-medium leading-relaxed">{notice.title}</h3><p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{notice.content}</p></Link>)}</div> : <p className="py-4 text-sm text-muted-foreground">No current notices. Published announcements will appear here.</p>}</section></div>
    </div>
    <p className="text-center text-[11px] text-muted-foreground">Operational overview · {isSupabaseConfigured ? 'School database records · Use Refresh records for the latest staff updates' : 'Local preview records'}</p>
  </div>;
}
