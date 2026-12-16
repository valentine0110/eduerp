import * as Dialog from '@radix-ui/react-dialog';
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useModules } from '@/hooks/useModules';
import { schoolService as dataService } from '@/services/dataService';
import { cn } from '@/lib/utils';
import { getInstitutionProfile } from '@/lib/institution';
import { isSupabaseConfigured } from '@/lib/supabase';
import { modulePermission } from '@/lib/permissions';
import type { ModuleKey, UserRole } from '@/types';
import {
  LayoutDashboard,
  Users,
  Contact,
  GraduationCap,
  School,
  LayoutGrid,
  BookOpen,
  CalendarCheck,
  FileText,
  ClipboardList,
  Award,
  NotebookPen,
  Megaphone,
  Wallet,
  Clock,
  FolderOpen,
  Files,
  ScrollText,
  ClipboardPlus,
  Library,
  Bus,
  CalendarOff,
  BarChart3,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Shield,
  Sparkles,
  Bot,
  Search,
  ChevronDown,
  X,
} from 'lucide-react';

const iconMap: Record<string, React.ElementType> = {
  LayoutDashboard,
  Users,
  Contact,
  GraduationCap,
  School,
  LayoutGrid,
  BookOpen,
  CalendarCheck,
  FileText,
  ClipboardList,
  Award,
  NotebookPen,
  Megaphone,
  Wallet,
  Clock,
  FolderOpen,
  Files,
  ScrollText,
  ClipboardPlus,
  Library,
  Bus,
  CalendarOff,
  BarChart3,
  Settings,
  Bot,
  Search,
  ChevronDown,
  X,
};

interface NavItem {
  label: string;
  path: string;
  icon: string;
  moduleKey: ModuleKey;
  roles?: UserRole[];
  badge?: string;
}

const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Overview',
    items: [
      { label: 'School overview', path: '/app/dashboard', icon: 'LayoutDashboard', moduleKey: 'dashboard' },
    ],
  },
  {
    title: 'Directory',
    items: [
      { label: 'Students', path: '/app/students', icon: 'Users', moduleKey: 'students', roles: ['admin', 'teacher'] },
      { label: 'Parents & Families', path: '/app/parents', icon: 'Contact', moduleKey: 'students', roles: ['admin'] },
      { label: 'Faculty & Staff', path: '/app/teachers', icon: 'GraduationCap', moduleKey: 'teachers', roles: ['admin'] },
    ],
  },
  {
    title: 'Academics & Teaching',
    items: [
      { label: 'Classes', path: '/app/classes', icon: 'School', moduleKey: 'classes', roles: ['admin', 'teacher'] },
      { label: 'Sections', path: '/app/sections', icon: 'LayoutGrid', moduleKey: 'sections', roles: ['admin'] },
      { label: 'Subjects', path: '/app/subjects', icon: 'BookOpen', moduleKey: 'subjects', roles: ['admin', 'teacher'] },
      { label: 'Daily Attendance', path: '/app/attendance', icon: 'CalendarCheck', moduleKey: 'attendance', roles: ['admin', 'teacher'] },
      { label: 'Homework & Diary', path: '/app/homework', icon: 'NotebookPen', moduleKey: 'homework', roles: ['admin', 'teacher'] },
      { label: 'Class Tests', path: '/app/tests', icon: 'FileText', moduleKey: 'tests', roles: ['admin', 'teacher'] },
      { label: 'Examinations', path: '/app/exams', icon: 'ClipboardList', moduleKey: 'exams', roles: ['admin', 'teacher'] },
      { label: 'Results & Marks', path: '/app/results', icon: 'Award', moduleKey: 'results', roles: ['admin', 'teacher'] },
      { label: 'Report Cards', path: '/app/report-card', icon: 'FileText', moduleKey: 'results', roles: ['admin', 'teacher'] },
      { label: 'Subject Notes', path: '/app/notes', icon: 'NotebookPen', moduleKey: 'homework', roles: ['admin', 'teacher'] },
    ],
  },
  {
    title: 'Campus Operations',
    items: [
      { label: 'Timetable Schedules', path: '/app/timetable', icon: 'Clock', moduleKey: 'timetable', roles: ['admin', 'teacher'] },
      { label: 'Fees & Invoicing', path: '/app/fees', icon: 'Wallet', moduleKey: 'fees', roles: ['admin'] },
      { label: 'School Notices', path: '/app/notices', icon: 'Megaphone', moduleKey: 'notices', roles: ['admin', 'teacher'] },
      { label: 'Study Materials', path: '/app/materials', icon: 'FolderOpen', moduleKey: 'study_materials', roles: ['admin', 'teacher'] },
      { label: 'Documents Vault', path: '/app/documents', icon: 'Files', moduleKey: 'documents', roles: ['admin'] },
      { label: 'Certificates', path: '/app/certificates', icon: 'ScrollText', moduleKey: 'certificates', roles: ['admin'] },
      { label: 'Admissions Desk', path: '/app/admissions', icon: 'ClipboardPlus', moduleKey: 'admissions', roles: ['admin'] },
    ],
  },
  {
    title: 'Facilities & Logistics',
    items: [
      { label: 'Library Catalog', path: '/app/library', icon: 'Library', moduleKey: 'library', roles: ['admin', 'teacher'] },
      { label: 'Transport Fleet', path: '/app/transport', icon: 'Bus', moduleKey: 'transport', roles: ['admin'] },
      { label: 'Staff Leave', path: '/app/leave', icon: 'CalendarOff', moduleKey: 'staff_leave', roles: ['admin', 'teacher'] },
    ],
  },
  {
    title: 'Administration',
    items: [
      { label: 'School setup', path: '/app/workspace', icon: 'School', moduleKey: 'settings', roles: ['admin'] },
      { label: 'Detailed analytics', path: '/app/analytics', icon: 'BarChart3', moduleKey: 'dashboard', roles: ['admin'] },
      { label: 'Analytics & Reports', path: '/app/reports', icon: 'BarChart3', moduleKey: 'reports', roles: ['admin'] },
      { label: 'AI Assistant', path: '/app/ai-assistant', icon: 'Bot', moduleKey: 'settings', roles: ['admin'], badge: 'AI' },
      { label: 'Settings & access', path: '/app/settings', icon: 'Settings', moduleKey: 'settings', roles: ['admin'] },
    ],
  },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export default function Sidebar({ open, onClose, collapsed, onToggleCollapse }: SidebarProps) {
  const { user, signOut, hasPermission } = useAuth();
  const { isModuleEnabled } = useModules();
  const location = useLocation();
  const [navSearch, setNavSearch] = useState('');
  const [closedSections, setClosedSections] = useState<string[]>([]);
  useEffect(() => { setNavSearch(''); setClosedSections([]); }, [location.pathname]);
  const [settings, setSettings] = useState(() => dataService.getSettings());
  useEffect(() => {
    const refreshSettings = () => setSettings(dataService.getSettings());
    window.addEventListener('erp-school-settings-change', refreshSettings);
    return () => window.removeEventListener('erp-school-settings-change', refreshSettings);
  }, []);
  const institution = getInstitutionProfile(settings.institution_type);
  const terminology: Partial<Record<ModuleKey, string>> = {
    students: institution.learners,
    teachers: institution.staffPlural,
    classes: institution.academicUnits,
    sections: institution.value === 'k12' ? 'Sections' : 'Groups',
    homework: institution.value === 'k12' ? 'Homework & Diary' : 'Learning Tasks',
    timetable: institution.value === 'k12' ? 'Timetable Schedules' : 'Schedule',
  };

  if (!user) return null;

  // Keep navigation routes unique so an accidental repeated directory definition never creates duplicate menu entries.
  const seenNavPaths = new Set<string>();
  const filteredSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => {
      if (user.role === 'parent') return item.moduleKey === 'dashboard';
      if (!isModuleEnabled(item.moduleKey)) return false;
      if (item.roles && !item.roles.includes(user.role)) return false;
      if (user.role !== 'admin' && !hasPermission(modulePermission(item.moduleKey))) return false;
      return true;
    }).map((item) => ({ ...item, label: item.path === '/app/parents' || item.path === '/app/notes' ? item.label : terminology[item.moduleKey] || item.label }))
      .filter(item => !navSearch.trim() || item.label.toLowerCase().includes(navSearch.trim().toLowerCase()) || section.title.toLowerCase().includes(navSearch.trim().toLowerCase()))
      .filter((item) => {
        if (seenNavPaths.has(item.path)) return false;
        seenNavPaths.add(item.path);
        return true;
      }),
  })).filter((section) => section.items.length > 0);

  const compact = collapsed && !open;
  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-sidebar text-sidebar-foreground selection:bg-primary/30">
      {/* Top Branding Section */}
      <div>
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border/70 px-4">
          <Link
            to="/app/dashboard"
            onClick={onClose}
            className="flex items-center gap-3 min-w-0 group"
          >
            {/* School crest uses the logo uploaded in Institution Profile when available. */}
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-sidebar-border/70 shadow-sm ${settings.logo_url ? 'bg-white p-1' : 'bg-primary text-primary-foreground'}`}>
              {settings.logo_url
                ? <img src={settings.logo_url} alt={`${settings.name || 'School'} logo`} className="h-full w-full object-contain" />
                : <School className="h-5 w-5" />}
            </div>

            {!compact && (
              <div className="flex flex-col min-w-0">
                <span className="truncate text-sm font-bold tracking-tight text-sidebar-foreground group-hover:text-primary transition-colors">
                  {settings.name || 'EduERP Academy'}
                </span>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>School management</span>
                </div>
              </div>
            )}
          </Link>

          {/* Desktop Collapse Toggle */}
          <button
            onClick={onToggleCollapse}
            className="hidden md:flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground transition-all duration-200 active:scale-95"
            aria-label={compact ? 'Expand navigation' : 'Collapse navigation'}
            title={compact ? 'Expand Navigation' : 'Collapse Navigation'}
          >
            {compact ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Role & Access Badge Pill */}
        {!compact && (
          <div className="mx-3 mt-3 rounded-xl border border-sidebar-border/70 bg-sidebar-accent/40 backdrop-blur-xs p-3 space-y-1 shadow-2xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary text-xs font-bold uppercase ring-1 ring-primary/20">
                  {user.role === 'admin' ? 'A' : user.role === 'teacher' ? 'T' : 'P'}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-sidebar-foreground capitalize truncate">
                    {user.role === 'admin' ? 'Administrator' : user.role === 'teacher' ? 'Faculty Member' : 'Parent / Guardian'}
                  </p>
                  <p className="text-[10px] text-muted-foreground font-medium truncate">
                    {user.role === 'admin' ? 'School workspace' : user.role === 'teacher' ? 'Classes & Marks' : 'Linked learners only'}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 text-[9px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                {isSupabaseConfigured ? 'Connected' : 'Preview'}
              </span>
            </div>
          </div>
        )}
      </div>

      {!compact && <div className="px-3 pt-3"><label className="flex items-center gap-2 rounded-lg border border-sidebar-border bg-sidebar-accent/40 px-3 py-2"><Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /><input aria-label="Find a module" value={navSearch} onChange={event => setNavSearch(event.target.value)} placeholder="Find a module…" className="w-full min-w-0 bg-transparent text-xs outline-none placeholder:text-muted-foreground" /></label></div>}
      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {filteredSections.map((section) => (
          <div key={section.title} className="space-y-0.5">
            {!compact && (
              <button type="button" onClick={() => setClosedSections(current => current.includes(section.title) ? current.filter(title => title !== section.title) : [...current, section.title])} aria-expanded={Boolean(navSearch) || !closedSections.includes(section.title)} className="flex w-full items-center justify-between px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground">
                {section.title}<ChevronDown className={cn('h-3 w-3 transition-transform', !navSearch && closedSections.includes(section.title) && '-rotate-90')} />
              </button>
            )}

            {(compact || navSearch || !closedSections.includes(section.title)) && section.items.map((item) => {
              const Icon = iconMap[item.icon] || LayoutDashboard;
              const isActive = location.pathname.startsWith(item.path);

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={onClose}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all duration-200 select-none',
                    isActive
                      ? 'bg-primary/10 text-primary'
                      : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/80 hover:text-sidebar-foreground',
                    compact ? 'justify-center px-2' : ''
                  )}
                  title={compact ? item.label : undefined}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5',
                      isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-primary'
                    )}
                  />

                  {!compact && (
                    <span className="flex-1 truncate">{item.label}</span>
                  )}

                  {isActive && !compact && (
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
        {filteredSections.length === 0 && <p className="px-3 py-6 text-xs text-muted-foreground">No matching modules.</p>}
      </nav>

      {/* Bottom Footer Section */}
      <div className="border-t border-sidebar-border/70 p-3 space-y-2 bg-sidebar/50">
        {!compact && (
          <div className="flex items-center justify-between rounded-xl bg-sidebar-accent/40 border border-sidebar-border/60 px-3 py-2 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              <span className="font-medium">Data workspace</span>
            </div>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">{isSupabaseConfigured ? 'School database' : 'Local preview'}</span>
          </div>
        )}

        <button
          onClick={() => signOut()}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-all duration-200 active:scale-98',
            compact ? 'justify-center px-2' : ''
          )}
          title="Sign Out"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!compact && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-sidebar-border/80 bg-sidebar transition-all duration-300 ease-in-out z-20 h-full print:hidden',
          collapsed ? 'w-20' : 'w-64'
        )}
      >
        {sidebarContent}
      </aside>

      {/* Radix manages focus trapping, Escape, and focus return for the mobile drawer. */}
      <Dialog.Root open={open} onOpenChange={value => { if (!value) onClose(); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm md:hidden print:hidden" />
          <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 h-full w-72 max-w-[85vw] border-r border-sidebar-border bg-sidebar shadow-xl md:hidden print:hidden">
            <Dialog.Title className="sr-only">School navigation</Dialog.Title>
            <Dialog.Close aria-label="Close navigation" className="absolute right-2 top-5 z-10 flex h-7 w-7 items-center justify-center rounded-md bg-sidebar text-muted-foreground hover:bg-sidebar-accent"><X className="h-4 w-4" /></Dialog.Close>
            {sidebarContent}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
