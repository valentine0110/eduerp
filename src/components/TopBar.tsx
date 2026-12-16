import { useSchoolNotices } from '@/hooks/useSchoolNotices';
import React, { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useLocation, useNavigate } from 'react-router-dom';
import { cn, getInitials } from '@/lib/utils';
import { schoolService as dataService } from '@/services/dataService';
import NotificationsPopover from './NotificationsPopover';
import CommandPalette from './CommandPalette';
import { useTheme } from '@/hooks/useTheme';
import { getInstitutionProfile } from '@/lib/institution';
import { isLocalDemoMode } from '@/lib/supabase';
import { modulePermission } from '@/lib/permissions';
import {
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  Plus,
  Calendar,
  LogOut,
  ShieldCheck,
  GraduationCap,
  Users,
  ChevronDown,
  UserPlus,
  Receipt,
  CalendarCheck,
  Megaphone,
  Sparkles,
} from 'lucide-react';

interface TopBarProps {
  onMenuClick: () => void;
}

export default function TopBar({ onMenuClick }: TopBarProps) {
  const { user, signOut, loginAsDemo, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const { isDark, toggleTheme } = useTheme();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [quickActionOpen, setQuickActionOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const canRead = user?.role === 'admin' || (user?.role === 'teacher' && hasPermission(modulePermission('notices')));
  const inbox = useSchoolNotices(user, canRead);
  const [settings, setSettings] = useState(() => dataService.getSettings());
  useEffect(() => {
    const refreshSettings = () => setSettings(dataService.getSettings());
    window.addEventListener('erp-school-settings-change', refreshSettings);
    return () => window.removeEventListener('erp-school-settings-change', refreshSettings);
  }, []);
  const institution = getInstitutionProfile(settings.institution_type);
  const academicYear = dataService.getAcademicYears().find(year => year.is_current);

  // Dynamic breadcrumb title
  const pathParts = location.pathname.split('/').filter(Boolean).slice(1);
  const rawCurrentTitle =
    pathParts.length > 0
      ? pathParts[0].charAt(0).toUpperCase() + pathParts[0].slice(1).replace('-', ' ')
      : 'Dashboard';
  const currentTitle = ({
    Dashboard: 'School overview',
    Workspace: 'School setup',
    Analytics: 'Detailed analytics',
    Students: institution.learners,
    Teachers: institution.staffPlural,
    Classes: institution.academicUnits,
    Sections: institution.value === 'k12' ? 'Sections' : 'Groups',
    Results: institution.recordLabel,
    'Report card': institution.recordLabel,
    Timetable: institution.value === 'k12' ? 'Timetable' : 'Schedule',
  } as Record<string, string>)[rawCurrentTitle] || rawCurrentTitle;

  const roleConfig = user?.role === 'admin'
    ? {
        label: 'Administrator (Full Access)',
        color: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
        icon: ShieldCheck,
      }
    : user?.role === 'teacher'
      ? {
        label: 'Faculty / Teacher',
        color: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
        icon: GraduationCap,
      }
      : {
        label: 'Parent / Guardian',
        color: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25',
        icon: Users,
      };

  const RoleIcon = roleConfig.icon;

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 sm:gap-4 border-b border-border/60 bg-background/80 px-3 sm:px-6 md:px-8 backdrop-blur-xl transition-colors duration-200 shadow-2xs print:hidden">
        {/* Left Section: Mobile Menu + Breadcrumb & Session Tag */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1 max-w-[200px] sm:max-w-[280px] md:max-w-none justify-start">
          <button
            onClick={onMenuClick}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent/80 hover:text-foreground md:hidden transition-all duration-200 active:scale-95"
            aria-label="Toggle Navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 truncate min-w-0">
            <span className="text-sm sm:text-base md:text-lg font-bold tracking-tight text-foreground truncate">
              {currentTitle}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary shrink-0">
              <Calendar className="h-3 w-3" />
              <span>{academicYear?.name || 'No current year'}</span>
            </span>
          </div>
        </div>

        {/* Center: Global Spotlight Search Trigger (Cmd+K) */}
        <div className="hidden lg:flex flex-1 max-w-md mx-4 min-w-0">
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="group flex w-full items-center justify-between rounded-xl border border-border/70 bg-card/60 backdrop-blur-xs px-3.5 py-2 text-xs text-muted-foreground hover:border-primary/50 hover:bg-card/90 hover:text-foreground transition-all duration-200 shadow-2xs min-w-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Search className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
              <span className="truncate">Search students, staff, classes, fees...</span>
            </div>
            <kbd className="inline-flex h-5 items-center gap-0.5 rounded-md border border-border/80 bg-muted/60 px-1.5 font-mono text-[10px] font-semibold text-muted-foreground shadow-2xs">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* Right Section: Quick Action + Theme + Notifications + Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Quick Action Button for Admin & Faculty */}
          <div className="relative">
            <button
              onClick={() => setQuickActionOpen(!quickActionOpen)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white shadow-xs shadow-primary/20 hover:bg-primary/90 transition-all duration-200 active:scale-97 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Quick Action</span>
              <ChevronDown className="h-3 w-3 opacity-80" />
            </button>

            {quickActionOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setQuickActionOpen(false)} />
                <div className="absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl border border-border/80 bg-card/95 p-2 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
                  <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                    Quick Workflows
                  </p>
                  {(user?.role === 'admin' || hasPermission(modulePermission('enrollment', 'create'))) && <button
                    onClick={() => {
                      setQuickActionOpen(false);
                      navigate('/app/students');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/80 transition-colors"
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-500/15 text-blue-500">
                      <UserPlus className="h-3.5 w-3.5" />
                    </div>
                    <span>Enroll Student</span>
                  </button>}
                  {(user?.role === 'admin' || hasPermission(modulePermission('attendance', 'create'))) && <button
                    onClick={() => {
                      setQuickActionOpen(false);
                      navigate('/app/attendance');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/80 transition-colors"
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-500">
                      <CalendarCheck className="h-3.5 w-3.5" />
                    </div>
                    <span>Mark Daily Attendance</span>
                  </button>}
                  {user?.role === 'admin' && (
                    <button
                      onClick={() => {
                        setQuickActionOpen(false);
                        navigate('/app/fees');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/80 transition-colors"
                    >
                      <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/15 text-amber-500">
                        <Receipt className="h-3.5 w-3.5" />
                      </div>
                      <span>Record Fee Collection</span>
                    </button>
                  )}
                  {(user?.role === 'admin' || hasPermission(modulePermission('notices', 'create'))) && <button
                    onClick={() => {
                      setQuickActionOpen(false);
                      navigate('/app/notices');
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/80 transition-colors"
                  >
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-purple-500/15 text-purple-500">
                      <Megaphone className="h-3.5 w-3.5" />
                    </div>
                    <span>Broadcast School Notice</span>
                  </button>}
                </div>
              </>
            )}
          </div>

          {/* Mobile Search Button */}
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="flex lg:hidden h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent/80 hover:text-foreground transition-all duration-200 active:scale-95"
            title="Search (⌘K)"
            aria-label="Search students, staff, modules, fee records"
          >
            <Search className="h-4 w-4" />
          </button>

          {/* Theme Switcher Button */}
          <button
            onClick={toggleTheme}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border/60 bg-card/50 text-muted-foreground hover:bg-accent hover:text-foreground transition-all duration-200 active:scale-95 shadow-2xs"
            title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            aria-label={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400 transition-transform duration-300 hover:rotate-90" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700 dark:text-slate-200 transition-transform duration-300 hover:-rotate-12" />
            )}
          </button>

          {/* Notifications Popover Toggle */}
          {canRead && (<div className="relative">
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border/60 bg-card/50 text-muted-foreground hover:bg-accent hover:text-foreground transition-all duration-200 active:scale-95 shadow-2xs"
              title="Notices & Announcements"
              aria-label="View school notices and announcements"
            >
              <Bell className="h-4 w-4" />
              {inbox.notices.some(n => !inbox.readIds.has(n.id)) && (
                <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                </span>
              )}
            </button>

            {notificationsOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setNotificationsOpen(false)} />
                <div className="fixed right-3 top-16 z-50 sm:absolute sm:right-0 sm:top-full sm:mt-2">
                  <NotificationsPopover {...inbox} onClose={() => setNotificationsOpen(false)} />
                </div>
              </>
            )}
          </div>)}
          <div className="h-6 w-px bg-border/70 hidden sm:block" />

          {/* User Profile Popover */}
          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2.5 rounded-2xl p-1 md:pr-3 hover:bg-accent/70 transition-all duration-200 border border-transparent hover:border-border/60"
            >
              <div className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-indigo-600 to-primary text-xs font-bold text-white shadow-xs">
                {user ? getInitials(user.full_name) : 'U'}
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-500" />
              </div>

              <div className="hidden text-left md:block min-w-0 max-w-[130px] lg:max-w-[160px]">
                <p className="text-xs font-bold leading-tight text-foreground truncate max-w-full">
                  {user?.full_name}
                </p>
                <div className="flex items-center gap-1 mt-0.5">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full px-1.5 py-0.2 text-[9px] font-bold border',
                      roleConfig.color
                    )}
                  >
                    <RoleIcon className="h-2.5 w-2.5" />
                    {user?.role === 'admin' ? 'Admin' : user?.role === 'teacher' ? 'Teacher' : 'Parent'}
                  </span>
                </div>
              </div>

              <ChevronDown className="hidden md:block h-3.5 w-3.5 text-muted-foreground/70" />
            </button>

            {userMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-border/80 bg-card/95 p-2 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
                  <div className="p-3 border-b border-border/60">
                    <p className="text-sm font-bold text-foreground truncate">{user?.full_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className="text-[10px] font-semibold text-muted-foreground truncate max-w-[120px]">
                        {settings.name}
                      </span>
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        Active
                      </span>
                    </div>
                  </div>

                  <div className="p-1 space-y-0.5">
                    {user?.role === 'admin' && (
                      <button
                        onClick={() => {
                          setUserMenuOpen(false);
                          navigate('/app/settings');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/80 transition-colors"
                      >
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        School Settings &amp; Setup
                      </button>
                    )}

                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        setCommandPaletteOpen(true);
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-accent/80 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <Search className="h-4 w-4 text-muted-foreground" />
                        <span>Command Navigator</span>
                      </div>
                      <kbd className="font-mono text-[9px] text-muted-foreground">⌘K</kbd>
                    </button>

                    {isLocalDemoMode && (
                      <>
                    <div className="my-1.5 border-t border-border/60" />

                    {/* Role Persona Quick Switcher — local development only */}
                    <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/75">
                      Switch Role Persona
                    </div>
                    {user?.role !== 'admin' && (
                      <button
                        onClick={async () => {
                          setUserMenuOpen(false);
                          await loginAsDemo('admin');
                          navigate('/app/dashboard');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium text-foreground hover:bg-indigo-500/10 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" />
                        <span>Switch to Administrator</span>
                      </button>
                    )}
                    {user?.role !== 'teacher' && (
                      <button
                        onClick={async () => {
                          setUserMenuOpen(false);
                          await loginAsDemo('teacher');
                          navigate('/app/dashboard');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium text-foreground hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                      >
                        <GraduationCap className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Switch to Faculty / Teacher</span>
                      </button>
                    )}

                    <div className="my-1.5 border-t border-border/60" />
                      </>
                    )}

                    <button
                      onClick={() => {
                        setUserMenuOpen(false);
                        signOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Global Command Palette dialog */}
      <CommandPalette open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen} />
    </>
  );
}
