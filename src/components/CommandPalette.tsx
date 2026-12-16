import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useModules } from '@/hooks/useModules';
import { schoolService as dataService } from '@/services/dataService';
import { canAccessPaletteModule } from '@/lib/commandPaletteAccess';
import { modulePermission } from '@/lib/permissions';
import type { ModuleKey, UserRole } from '@/types';
import {
  Search,
  Users,
  GraduationCap,
  CalendarCheck,
  Wallet,
  Clock,
  NotebookPen,
  ClipboardList,
  FileText,
  Megaphone,
  BookOpen,
  Award,
  Settings,
  Sparkles,
  Sun,
  Moon,
  ChevronRight,
  ArrowRight,
  UserPlus,
  Receipt,
  FileCheck,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { toggleAppTheme } from '@/hooks/useTheme';

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const { isModuleEnabled } = useModules();
  const [search, setSearch] = useState('');

  // Global keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const canViewStudents = canAccessPaletteModule(user, 'students', ['admin', 'teacher'], isModuleEnabled('students'));
  const canViewTeachers = canAccessPaletteModule(user, 'teachers', ['admin'], isModuleEnabled('teachers'));
  const students = useMemo(() => canViewStudents ? dataService.getStudents() : [], [canViewStudents]);
  const teachers = useMemo(() => canViewTeachers ? dataService.getTeachers() : [], [canViewTeachers]);

  // Filter students
  const filteredStudents = useMemo(() => {
    if (!search.trim() || search.length < 2) return [];
    const q = search.toLowerCase();
    return students
      .filter(
        (s) =>
          s.full_name.toLowerCase().includes(q) ||
          s.admission_number.toLowerCase().includes(q) ||
          s.student_id.toLowerCase().includes(q) ||
          s.roll_number?.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [students, search]);

  // Filter teachers
  const filteredTeachers = useMemo(() => {
    if (!search.trim() || search.length < 2) return [];
    const q = search.toLowerCase();
    return teachers
      .filter(
        (t) =>
          `${t.first_name} ${t.last_name}`.toLowerCase().includes(q) ||
          t.employee_id.toLowerCase().includes(q) ||
          t.department?.toLowerCase().includes(q)
      )
      .slice(0, 4);
  }, [teachers, search]);

  const navigationItems = [
    { label: 'School setup', path: '/app/workspace', icon: Settings, moduleKey: 'settings', roles: ['admin'] },
    { label: 'Detailed analytics', path: '/app/analytics', icon: Sparkles, moduleKey: 'dashboard', roles: ['admin'] },
    { label: 'School overview', path: '/app/dashboard', icon: Sparkles, moduleKey: 'dashboard', roles: ['admin', 'teacher', 'parent'] },
    { label: 'Student Directory', path: '/app/students', icon: Users, moduleKey: 'students', roles: ['admin', 'teacher'] },
    { label: 'Daily Attendance', path: '/app/attendance', icon: CalendarCheck, moduleKey: 'attendance', roles: ['admin', 'teacher'] },
    { label: 'Fee Management & Receipts', path: '/app/fees', icon: Wallet, moduleKey: 'fees', roles: ['admin'] },
    { label: 'Class Timetable', path: '/app/timetable', icon: Clock, moduleKey: 'timetable', roles: ['admin', 'teacher'] },
    { label: 'Homework & Submissions', path: '/app/homework', icon: NotebookPen, moduleKey: 'homework', roles: ['admin', 'teacher'] },
    { label: 'Classroom Tests', path: '/app/tests', icon: FileText, moduleKey: 'tests', roles: ['admin', 'teacher'] },
    { label: 'Examinations Schedule', path: '/app/exams', icon: ClipboardList, moduleKey: 'exams', roles: ['admin', 'teacher'] },
    { label: 'Results & Report Cards', path: '/app/results', icon: Award, moduleKey: 'results', roles: ['admin', 'teacher'] },
    { label: 'Notices & Circulars', path: '/app/notices', icon: Megaphone, moduleKey: 'notices', roles: ['admin', 'teacher'] },
    { label: 'Study Materials', path: '/app/materials', icon: BookOpen, moduleKey: 'study_materials', roles: ['admin', 'teacher'] },
    { label: 'Certificates (Bonafide/TC)', path: '/app/certificates', icon: FileCheck, moduleKey: 'certificates', roles: ['admin'] },
    { label: 'School Settings', path: '/app/settings', icon: Settings, moduleKey: 'settings', roles: ['admin'] },
  ];

  const filteredNavItems = useMemo(() => {
    return navigationItems.filter((item) => {
      if (!canAccessPaletteModule(user, item.moduleKey as ModuleKey, item.roles as UserRole[], isModuleEnabled(item.moduleKey as ModuleKey))) return false;
      if (!search.trim()) return true;
      return item.label.toLowerCase().includes(search.toLowerCase());
    });
  }, [search, isModuleEnabled, user]);

  const canEnrollStudents = canAccessPaletteModule(user, 'students', ['admin', 'teacher'], isModuleEnabled('students')) &&
    isModuleEnabled('enrollment') && hasPermission(modulePermission('enrollment', 'create'));
  const canRecordFees = canAccessPaletteModule(user, 'fees', ['admin'], isModuleEnabled('fees'));
  const canTakeAttendance = canAccessPaletteModule(user, 'attendance', ['admin', 'teacher'], isModuleEnabled('attendance'));

  const handleSelect = (path: string) => {
    onOpenChange(false);
    setSearch('');
    navigate(path);
  };

  const toggleTheme = () => {
    toggleAppTheme();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden p-0 shadow-2xl border border-border/80 bg-popover/95 backdrop-blur-xl">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3.5">
          <Search className="h-5 w-5 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search students, staff, modules, or actions... (Esc to close)"
            className="w-full bg-transparent text-sm md:text-base outline-none placeholder:text-muted-foreground/70"
            autoFocus
          />
          <kbd className="hidden sm:inline-flex h-5 items-center gap-1 rounded border border-border/80 bg-muted/60 px-1.5 font-mono text-[10px] text-muted-foreground">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-[380px] overflow-y-auto p-2 divide-y divide-border/30">
          {/* Quick Actions (when no search) */}
          {!search.trim() && (
            <div className="py-2">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quick Shortcuts
              </p>
              <div className="space-y-0.5">
                {canEnrollStudents && <button
                  onClick={() => handleSelect('/app/students')}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      <UserPlus className="h-4 w-4" />
                    </div>
                    <span>Enroll New Student</span>
                  </div>
                  <span className="text-xs text-muted-foreground">Academics</span>
                </button>}

                {canRecordFees && <button
                  onClick={() => handleSelect('/app/fees')}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      <Receipt className="h-4 w-4" />
                    </div>
                    <span>Record Fee Payment & Download Receipt</span>
                  </div>
                  <span className="text-xs text-muted-foreground">Finance</span>
                </button>}

                {canTakeAttendance && <button
                  onClick={() => handleSelect('/app/attendance')}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <CalendarCheck className="h-4 w-4" />
                    </div>
                    <span>Take Today's Attendance</span>
                  </div>
                  <span className="text-xs text-muted-foreground">Daily Operations</span>
                </button>}

                <button
                  onClick={toggleTheme}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400">
                      <Sun className="h-4 w-4 dark:hidden" />
                      <Moon className="h-4 w-4 hidden dark:inline" />
                    </div>
                    <span>Toggle Dark / Light Theme</span>
                  </div>
                  <span className="text-xs text-muted-foreground">Appearance</span>
                </button>
              </div>
            </div>
          )}

          {/* Students Matches */}
          {filteredStudents.length > 0 && (
            <div className="py-2">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Students
              </p>
              <div className="space-y-0.5">
                {filteredStudents.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => handleSelect(`/app/students/${s.id}`)}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary font-semibold text-xs">
                        {s.first_name[0]}
                      </div>
                      <div className="text-left">
                        <p className="font-medium text-foreground">{s.full_name}</p>
                        <p className="text-xs text-muted-foreground">
                          Adm: {s.admission_number} • Roll: {s.roll_number || 'N/A'} • {s.status}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Teachers Matches */}
          {filteredTeachers.length > 0 && (
            <div className="py-2">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Faculty / Teachers
              </p>
              <div className="space-y-0.5">
                {filteredTeachers.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => handleSelect('/app/teachers')}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 font-semibold text-xs">
                        {t.first_name[0]}
                      </div>
                      <div className="text-left">
                        <p className="font-medium text-foreground">
                          {t.first_name} {t.last_name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          ID: {t.employee_id} • Dept: {t.department || 'Academics'} • {t.designation || 'Faculty'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Navigation / Modules */}
          {filteredNavItems.length > 0 && (
            <div className="py-2">
              <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                ERP Modules
              </p>
              <div className="space-y-0.5">
                {filteredNavItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.path}
                      onClick={() => handleSelect(item.path)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm text-foreground hover:bg-accent transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted text-foreground">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="font-medium">{item.label}</span>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground/60" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Empty search */}
          {search.trim() &&
            filteredStudents.length === 0 &&
            filteredTeachers.length === 0 &&
            filteredNavItems.length === 0 && (
              <div className="p-8 text-center">
                <p className="text-sm text-muted-foreground">No matches found for "{search}"</p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  Try searching by student name, roll number, or module title.
                </p>
              </div>
            )}
        </div>

        {/* Footer info bar */}
        <div className="flex items-center justify-between border-t border-border/60 bg-muted/30 px-4 py-2.5 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>Navigation:</span>
            <kbd className="rounded border border-border/80 bg-background px-1">↑↓</kbd>
            <span>Select:</span>
            <kbd className="rounded border border-border/80 bg-background px-1">↵</kbd>
          </div>
          <div className="flex items-center gap-1.5 text-primary font-medium">
            <Sparkles className="h-3 w-3" />
            <span>Single-School ERP Global Navigator</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
