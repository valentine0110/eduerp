import { useEffect, useRef, useState } from 'react';
import { Download, FileUp, KeyRound, Link2, Mail, Power, RefreshCw, X } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, PageHeader } from '@/components/ui';
import { parentAccessService, type ParentAccessRecord, type ParentImportRow } from '@/services/parentAccessService';
import { parseCsvRecords } from '@/lib/csv';

type Notice = { type: 'success' | 'warning' | 'error'; message: string } | null;
const REQUIRED_HEADERS = ['parent_name', 'parent_email', 'student_admission_number'];

function downloadTemplate() {
  const csv = 'parent_name,parent_email,parent_phone,relationship,student_admission_number\nAsha Verma,asha@example.com,+15551234567,Mother,ADM-001\nAsha Verma,asha@example.com,+15551234567,Mother,ADM-002\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'parent-invitation-template.csv'; anchor.click(); URL.revokeObjectURL(url);
}

export default function ParentAccessPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [parents, setParents] = useState<ParentAccessRecord[]>([]);
  const [notice, setNotice] = useState<Notice>(null);
  const [loading, setLoading] = useState(parentAccessService.isConfigured);
  const [busy, setBusy] = useState(false);
  const [linkTarget, setLinkTarget] = useState<ParentAccessRecord | null>(null);
  const [admissionNumbers, setAdmissionNumbers] = useState('');

  const load = async () => {
    if (!parentAccessService.isConfigured) { setLoading(false); return; }
    setLoading(true);
    try { setParents(await parentAccessService.list()); }
    catch (error) { setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to load parent access.' }); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.currentTarget.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') || file.size > 2 * 1024 * 1024) { setNotice({ type: 'error', message: 'Upload a CSV file smaller than 2 MB. Open the template in Excel or Google Sheets, then export as CSV.' }); return; }
    try {
      const parsed = parseCsvRecords(await file.text(), REQUIRED_HEADERS, 500);
      const rows: ParentImportRow[] = parsed.map((row) => ({ parentName: row.parent_name, parentEmail: row.parent_email, parentPhone: row.parent_phone, relationship: row.relationship || 'Guardian', studentAdmissionNumber: row.student_admission_number }));
      setBusy(true);
      const result = await parentAccessService.bulkInvite(rows);
      await load();
      const emailsSent = result.invited.filter((parent) => parent.accessEmailSent).length;
      const emailWarnings = result.invited.filter((parent) => parent.setupEmailWarning).length;
      const warningCount = (result.auditWarnings?.length || 0) + emailWarnings;
      const status = result.failures.length ? 'error' : warningCount ? 'warning' : 'success';
      const emailSummary = emailsSent
        ? ` ${emailsSent} password setup email(s) requested.`
        : ' No setup emails were confirmed as sent; existing accounts may already have access.';
      setNotice({
        type: status,
        message: `${result.invited.length} parent account(s) processed.${emailSummary}${result.failures.length ? ` ${result.failures.length} row group(s) need correction.` : ''}${emailWarnings ? ` ${emailWarnings} setup email(s) could not be requested; use Resend after checking SMTP.` : ''}${result.auditWarnings?.length ? ` ${result.auditWarnings.length} audit warning(s) need review in the audit log.` : ''}`,
      });
    } catch (error) { setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to import parent invitations.' }); }
    finally { setBusy(false); }
  };

  const updateParent = async (parent: ParentAccessRecord, action: () => Promise<ParentAccessRecord>, success: string) => {
    setBusy(true);
    try { const updated = await action(); setParents((all) => all.map((item) => item.parentId === parent.parentId ? updated : item)); setNotice({ type: updated.auditWarning ? 'warning' : 'success', message: `${success}${updated.auditWarning ? ` ${updated.auditWarning}` : ''}` }); }
    catch (error) { setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to update parent access.' }); }
    finally { setBusy(false); }
  };

  return <div className="space-y-6 pb-10">
    <PageHeader title="Parent & Family Access" description="Bulk-invite parents, securely link siblings, and control family portal access." />
    {!parentAccessService.isConfigured && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-100"><p className="font-bold">Live parent invitations need Supabase.</p><p className="mt-1 text-xs">The CSV workflow is ready, but email links are intentionally disabled until Supabase SMTP and the protected admin-staff function are configured.</p></div>}
    {notice && <div className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-sm ${notice.type === 'success' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100' : notice.type === 'warning' ? 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-100' : 'border-destructive/30 bg-destructive/10 text-destructive'}`}><span>{notice.message}</span><button onClick={() => setNotice(null)}><X className="h-4 w-4" /></button></div>}
    <Card><CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-bold text-foreground">Bulk parent invitation</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Download the CSV template, enter parent details and child admission numbers, then import. Repeat the same parent email on multiple rows to link siblings to one account.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={downloadTemplate}><Download className="mr-1.5 h-4 w-4" />CSV template</Button><Button onClick={() => inputRef.current?.click()} disabled={!parentAccessService.isConfigured || busy}><FileUp className="mr-1.5 h-4 w-4" />{busy ? 'Processing…' : 'Import & invite'}</Button><input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => void handleFile(event)} /></div></CardContent></Card>
    <Card><CardHeader className="flex-row items-center justify-between pb-3"><CardTitle className="text-base">Parent account directory</CardTitle><Button size="sm" variant="outline" onClick={() => void load()} disabled={!parentAccessService.isConfigured || loading}><RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</Button></CardHeader><CardContent>{loading ? <p className="py-10 text-center text-sm text-muted-foreground">Loading parent accounts…</p> : parents.length === 0 ? <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">No parent accounts yet. Import the CSV template after connecting Supabase.</p> : <div className="space-y-3">{parents.map((parent) => <div key={parent.parentId} className="flex flex-col gap-3 rounded-xl border border-border/70 p-4 lg:flex-row lg:items-center lg:justify-between"><div className="min-w-0"><p className="font-bold text-foreground">{parent.fullName}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Mail className="h-3 w-3" />{parent.email || 'No email'}</p><p className="mt-2 text-xs text-muted-foreground">Linked learners: {parent.linkedStudents.map((student) => `${student.full_name} (${student.admission_number})`).join(', ') || 'None'}</p></div><div className="flex flex-wrap gap-2"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${parent.isActive ? 'bg-emerald-500/10 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>{parent.isActive ? 'Active' : 'Disabled'}</span><Button size="sm" variant="outline" onClick={() => void updateParent(parent, () => parentAccessService.resend(parent.parentId), 'Password setup email sent.')} disabled={busy || !parent.isActive} title={parent.isActive ? 'Send password setup email' : 'Enable parent access before resending setup email'}><KeyRound className="mr-1.5 h-3.5 w-3.5" />Resend</Button><Button size="sm" variant="outline" onClick={() => { setLinkTarget(parent); setAdmissionNumbers(parent.linkedStudents.map((student) => student.admission_number).join(', ')); }} disabled={busy}><Link2 className="mr-1.5 h-3.5 w-3.5" />Learners</Button><Button size="sm" variant="outline" onClick={() => void updateParent(parent, () => parentAccessService.setActive(parent.parentId, !parent.isActive), parent.isActive ? 'Parent access disabled.' : 'Parent access enabled.')} disabled={busy}><Power className="mr-1.5 h-3.5 w-3.5" />{parent.isActive ? 'Disable' : 'Enable'}</Button></div></div>)}</div>}</CardContent></Card>
    <Dialog open={Boolean(linkTarget)} onOpenChange={(open) => !open && setLinkTarget(null)}><DialogContent><DialogHeader><DialogTitle>Linked learners</DialogTitle><DialogDescription>Enter admission numbers separated by commas. Leave the field empty to unlink all learners. Saving replaces this parent’s existing child links.</DialogDescription></DialogHeader><Input value={admissionNumbers} onChange={(event) => setAdmissionNumbers(event.target.value)} placeholder="ADM-001, ADM-002" /><DialogFooter><Button variant="outline" onClick={() => setLinkTarget(null)}>Cancel</Button><Button disabled={busy} onClick={() => { if (!linkTarget) return; void updateParent(linkTarget, () => parentAccessService.updateLinks(linkTarget.parentId, admissionNumbers.split(',').map((value) => value.trim()).filter(Boolean)), 'Linked learners updated.').then(() => setLinkTarget(null)); }}>Save links</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
