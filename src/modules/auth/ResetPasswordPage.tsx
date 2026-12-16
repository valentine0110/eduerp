import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Loader2, Lock, School } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setError('Password recovery is not configured for this environment.');
      return;
    }
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) setError('This password-reset link is invalid or has expired. Request a new one from the sign-in screen.');
      else setReady(true);
    }).catch(() => setError('This password-reset link could not be verified. Request a new one from the sign-in screen.'));
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (password.length < 12) {
      setError('Choose a password with at least 12 characters.');
      return;
    }
    if (password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) {
      setError('Your password could not be updated. Request a new recovery link and try again.');
      setSaving(false);
      return;
    }
    setSuccess(true);
    setSaving(false);
    window.setTimeout(() => navigate('/auth/login', { replace: true }), 1600);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <section className="w-full max-w-md rounded-3xl border border-border/80 bg-card p-7 shadow-2xl sm:p-8">
        <Link to="/auth/login" className="inline-flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-primary"><ArrowLeft className="h-3.5 w-3.5" />Return to sign in</Link>
        <div className="mt-7 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><KeyRound className="h-6 w-6" /></div>
        <h1 className="mt-4 text-2xl font-black tracking-tight">Set a new password</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Use a unique password of at least 12 characters. This recovery link can be used only for the invited account.</p>

        {error && <div className="mt-5 flex gap-2 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-xs text-destructive"><AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span></div>}
        {success ? <div className="mt-6 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="mb-2 h-5 w-5" /><p className="font-bold">Password updated</p><p className="mt-1 text-xs">Returning you to secure sign-in.</p></div> : (
          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <label className="block text-xs font-bold">New password<input disabled={!ready || saving} autoComplete="new-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" /></label>
            <label className="block text-xs font-bold">Confirm new password<input disabled={!ready || saving} autoComplete="new-password" type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30" /></label>
            <Button type="submit" disabled={!ready || saving} className="h-11 w-full text-sm font-bold">{saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Updating password…</> : 'Update password'}</Button>
          </form>
        )}
      </section>
    </main>
  );
}
