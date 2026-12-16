import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { schoolService as dataService } from '@/services/dataService';
import { isLocalDemoMode } from '@/lib/supabase';
import type { UserRole } from '@/types';
import {
  School,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  GraduationCap,
  Users,
  AlertCircle,
  Loader2,
  Info,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface DemoAccount {
  role: UserRole;
  title: string;
  badge: string;
  email: string;
  password: string;
  description: string;
  icon: typeof ShieldCheck;
  color: string;
  borderColor: string;
  badgeColor: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = import.meta.env.DEV ? [
  {
    role: 'admin',
    title: 'School Administrator',
    badge: 'Full Access',
    email: 'admin@school.com',
    password: 'admin123',
    description: 'Manage students, faculty, fees, timetable, settings & reports',
    icon: ShieldCheck,
    color: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25',
    borderColor: 'hover:border-indigo-500/60 border-border/70',
    badgeColor: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25',
  },
  {
    role: 'teacher',
    title: 'Faculty / Teacher',
    badge: 'Teacher Portal',
    email: 'teacher@school.com',
    password: 'teacher123',
    description: 'Mark attendance, assign homework, record tests & view schedule',
    icon: GraduationCap,
    color: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25',
    borderColor: 'hover:border-emerald-500/60 border-border/70',
    badgeColor: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25',
  },
  {
    role: 'parent',
    title: 'Parent / Guardian',
    badge: 'Family Portal',
    email: 'parent@school.com',
    password: 'parent123',
    description: 'View only your linked learner’s attendance, progress, tasks, and notices',
    icon: Users,
    color: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/25',
    borderColor: 'hover:border-sky-500/60 border-border/70',
    badgeColor: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border border-sky-500/25',
  },
] : [];

export default function LoginPage() {
  const navigate = useNavigate();
  const { signIn, loginAsDemo } = useAuth();
  const settings = dataService.getSettings();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedRoleTab, setSelectedRoleTab] = useState<UserRole>('admin');

  // One-click demo login
  const handleDemoLogin = async (account: DemoAccount) => {
    setError(null);
    setDemoLoadingRole(account.role);
    try {
      const res = await loginAsDemo(account.role);
      if (res?.error) {
        setError(res.error);
        setDemoLoadingRole(null);
        return;
      }
      navigate('/app/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Login failed. Please try again.');
      setDemoLoadingRole(null);
    }
  };

  // Pre-fill credentials into the form when tab clicked
  const handleSelectTab = (role: UserRole) => {
    setSelectedRoleTab(role);
    const demo = DEMO_ACCOUNTS.find((a) => a.role === role);
    if (demo) {
      setEmail(demo.email);
      setPassword(demo.password);
      setError(null);
    }
  };

  // Form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const res = await signIn(email.trim(), password);
      if (res?.error) {
        setError(res.error);
        setLoading(false);
        return;
      }
      navigate('/app/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password. Please verify your credentials.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden selection:bg-primary/25 selection:text-primary">
      {/* Ambient background glowing orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 h-[500px] w-[500px] rounded-full bg-primary/10 blur-[140px]" />
        <div className="absolute -bottom-40 -left-40 h-[500px] w-[500px] rounded-full bg-indigo-500/10 blur-[140px]" />
      </div>

      <div className="relative max-w-5xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left column: School Branding & Institutional Showcase */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            {/* Back to Public Portal Link */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-primary transition-colors group"
            >
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              <span>Back to Public Academic Portal</span>
            </Link>

            {/* School Crest & Title */}
            <div className="flex items-center gap-3.5">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-primary via-indigo-600 to-primary flex items-center justify-center text-white shadow-lg shadow-primary/25 ring-1 ring-white/20">
                <School className="h-6 w-6" />
              </div>
              <div>
                <span className="text-2xl font-black tracking-tight text-foreground block">
                  {settings.name || 'EduERP Academy'}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
                  NextGen School Management ERP
                </span>
              </div>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl leading-tight">
              Institutional Administration &amp; Faculty Suite
            </h1>

            <p className="text-sm text-muted-foreground leading-relaxed">
              Unified digital campus infrastructure for academic instruction, attendance monitoring, examination grading, fee management, and student dossiers.
            </p>
          </div>

          {/* Role Access Guide */}
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 backdrop-blur-xs p-4 shadow-2xs space-y-1.5">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 font-bold text-xs uppercase tracking-wider">
              <Info className="h-4 w-4 shrink-0" />
              <span>Role-Based Security Matrix</span>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Administrative personnel have full operational command. Faculty members have access to classroom attendance, marks entry, and student scorecards.
            </p>
          </div>

          {/* High-End Feature Bullets */}
          <div className="space-y-3 pt-1 hidden sm:block">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>Granular Role-Based Access Control (RBAC)</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>Real-time daily attendance &amp; instant fee invoicing</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              <span>Comprehensive academic report cards with printable watermarks</span>
            </div>
          </div>

          <div className="pt-2 text-xs text-muted-foreground/80">
            &copy; {new Date().getFullYear()} {settings.name || 'EduERP Academy'}. Institutional Grade Security.
          </div>
        </div>

        {/* Right column: Login Glass Card with 1-Click Demo & Form */}
        <div className="lg:col-span-7">
          <div className="rounded-3xl border border-border/80 bg-card/90 backdrop-blur-xl p-7 sm:p-9 shadow-2xl space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border/70 gap-2">
              <div>
                <h2 className="text-xl font-black text-foreground tracking-tight">
                  Sign In to ERP Portal
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isLocalDemoMode ? 'Enter credentials or use a local demo persona' : 'Use the secure invitation issued by your institution'}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 self-start sm:self-auto">
                <Sparkles className="h-3 w-3 text-primary animate-pulse" />
                <span>{isLocalDemoMode ? 'Local Demo' : 'Secure Access'}</span>
              </span>
            </div>

            {/* Error Message Alert */}
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-rose-500 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-600 dark:text-rose-400">
                  <span className="font-bold block">Authentication Notice</span>
                  {error}
                </div>
              </div>
            )}

            {/* One-click demo accounts are local-development only. */}
            {isLocalDemoMode && <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>Instant 1-Click Demo Logins</span>
                </label>
                <span className="text-[10px] text-muted-foreground font-medium">Click to enter immediately</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {DEMO_ACCOUNTS.map((acc) => {
                  const Icon = acc.icon;
                  const isThisLoading = demoLoadingRole === acc.role;
                  return (
                    <button
                      key={acc.role}
                      type="button"
                      disabled={loading || demoLoadingRole !== null}
                      onClick={() => handleDemoLogin(acc)}
                      className={cn(
                        'text-left p-4 rounded-2xl border transition-all duration-200 relative group overflow-hidden bg-card/60 backdrop-blur-xs shadow-2xs hover:-translate-y-0.5 hover:shadow-md cursor-pointer',
                        acc.borderColor,
                        selectedRoleTab === acc.role
                          ? 'ring-2 ring-primary/40 border-primary/50'
                          : ''
                      )}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className={cn('p-2 rounded-xl', acc.color)}>
                          {isThisLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          ) : (
                            <Icon className="h-4 w-4" />
                          )}
                        </div>
                        <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full', acc.badgeColor)}>
                          {acc.badge}
                        </span>
                      </div>

                      <div className="font-extrabold text-xs text-foreground capitalize">
                        {acc.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono truncate mt-0.5">
                        {acc.email}
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-border/50 text-[11px] text-primary font-bold flex items-center justify-between group-hover:underline">
                        <span>{isThisLoading ? 'Signing in...' : 'Sign In Now'}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>}

            {/* Divider */}
            {isLocalDemoMode && <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border/70" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-3 text-muted-foreground font-bold tracking-wider text-[10px]">
                  Or Sign In with Email
                </span>
              </div>
            </div>}

            {/* Standard Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-foreground">
                  Email Address
                </label>
                <div className="relative rounded-xl shadow-2xs">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                    <Mail className="h-4 w-4" />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. admin@school.com"
                    autoComplete="email"
                    required
                    className="block w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-input/80 bg-background/60 text-foreground placeholder-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all duration-200"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-foreground">
                    Password
                  </label>
                  <Link
                    to="/auth/forgot-password"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative rounded-xl shadow-2xs">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                    <Lock className="h-4 w-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    required
                    className="block w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-input/80 bg-background/60 text-foreground placeholder-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary transition-all duration-200"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={loading || demoLoadingRole !== null}
                className="w-full h-11 text-sm font-bold shadow-md shadow-primary/25"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <span>Sign In to Dashboard</span>
                )}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
