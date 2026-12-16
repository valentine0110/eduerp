import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { isLocalDemoMode, isSupabaseConfigured } from '@/lib/supabase';
import { schoolService as dataService } from '@/services/dataService';
import {
  School,
  Mail,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Info,
  KeyRound,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const settings = dataService.getSettings();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);

    try {
      if (isLocalDemoMode) {
        setError('Password recovery is unavailable for local demo accounts. Restart the local demo session instead.');
        setLoading(false);
        return;
      }

      if (!isSupabaseConfigured) {
        setError('Password recovery is not configured yet. Add Supabase credentials before deploying this portal.');
        setLoading(false);
        return;
      }

      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });

      // Always use a neutral response so the screen does not reveal whether a
      // particular email address has an account.
      if (resetError) console.warn('Password-reset request could not be completed.', resetError.message);
      setSuccess(true);
      setLoading(false);
    } catch {
      setSuccess(true);
      setLoading(false);
    }
  };

  const handleResend = () => {
    setSuccess(false);
    setError(null);
  };

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden selection:bg-primary/25 selection:text-primary">
      {/* Ambient background glowing orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 h-[450px] w-[450px] rounded-full bg-primary/10 blur-[140px]" />
        <div className="absolute -bottom-40 -left-40 h-[450px] w-[450px] rounded-full bg-indigo-500/10 blur-[140px]" />
      </div>

      <div className="relative max-w-md mx-auto w-full space-y-6">
        {/* School branding header */}
        <div className="text-center space-y-3">
          <Link
            to="/auth/login"
            className="inline-flex items-center gap-3 justify-center group"
          >
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-primary via-indigo-600 to-primary flex items-center justify-center text-white shadow-md shadow-primary/25 ring-1 ring-white/20 group-hover:scale-105 transition-transform duration-200">
              <School className="h-6 w-6" />
            </div>
            <div className="text-left">
              <span className="text-xl font-black tracking-tight text-foreground block">
                {settings.name || 'EduERP Academy'}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                Institutional Access Recovery
              </span>
            </div>
          </Link>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-foreground">
              Reset Your Password
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Enter your registered email address to receive password recovery instructions
            </p>
          </div>
        </div>

        {/* Main card */}
        <div className="rounded-3xl border border-border/80 bg-card/90 backdrop-blur-xl p-7 sm:p-8 shadow-2xl space-y-6">
          {success ? (
            /* Success State */
            <div className="text-center py-3 space-y-4">
              <div className="h-14 w-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-black text-foreground">
                  Instructions Dispatched
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  If an account exists for <span className="font-bold text-foreground">{email}</span>, we have sent instructions to reset your password.
                </p>
              </div>

              <div className="rounded-2xl bg-card/50 p-4 text-left text-xs text-muted-foreground space-y-1.5 border border-border/70">
                <p className="font-bold text-foreground">Next Steps:</p>
                <p>1. Check your email inbox and spam folder.</p>
                <p>2. Click the secure link in the email to configure your new password.</p>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <Link to="/auth/login">
                  <Button className="w-full text-xs font-bold gap-2">
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Return to Sign In</span>
                  </Button>
                </Link>
                <button
                  type="button"
                  onClick={handleResend}
                  className="text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline pt-1 cursor-pointer"
                >
                  Didn't receive the email? Try again
                </button>
              </div>
            </div>
          ) : (
            /* Request Form State */
            <>
              {error && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                  <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                    {error}
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-foreground">
                    Registered Email Address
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

                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-11 text-xs font-bold gap-2 shadow-md shadow-primary/25"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Sending Instructions...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Send Recovery Instructions</span>
                    </>
                  )}
                </Button>
              </form>

              <div className="pt-2 text-center border-t border-border/70">
                <Link
                  to="/auth/login"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </>
          )}
        </div>

        <div className="text-center text-xs text-muted-foreground">
          Need assistance? Contact school IT administration at{' '}
          <span className="text-foreground font-semibold">
            {settings.email || 'admin@school.com'}
          </span>
        </div>
      </div>
    </div>
  );
}
