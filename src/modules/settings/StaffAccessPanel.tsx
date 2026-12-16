import { useEffect, useMemo, useState } from 'react';
import { Check, KeyRound, Mail, Power, RefreshCw, ShieldCheck, UserCog, UserPlus, X } from 'lucide-react';
import { Button, Card, CardContent, CardHeader, CardTitle, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from '@/components/ui';
import { MODULE_INFO, type ModuleKey } from '@/types';
import { modulePermission, PERMISSION_ACTIONS, type PermissionAction } from '@/lib/permissions';
import { adminAccessService, type InviteTeacherPayload, type StaffAccessRecord } from '@/services/adminAccessService';

type Notice = { type: 'success' | 'warning' | 'error'; message: string } | null;

const DEFAULT_STAFF_ACCESS = [
  modulePermission('dashboard'),
  modulePermission('staff_leave'),
  modulePermission('staff_leave', 'create'),
];

const actionLabels: Record<PermissionAction, string> = {
  view: 'View',
  create: 'Create',
  update: 'Edit',
  delete: 'Delete',
  approve: 'Approve',
  manage: 'Full control',
};

function PermissionMatrix({ selected, onChange }: { selected: string[]; onChange: (keys: string[]) => void }) {
  const selectedKeys = new Set(selected);
  const modules = useMemo(() => Object.entries(MODULE_INFO) as [ModuleKey, typeof MODULE_INFO[ModuleKey]][], []);

  const toggle = (key: string) => {
    const next = new Set(selectedKeys);
    next.has(key) ? next.delete(key) : next.add(key);
    onChange(Array.from(next));
  };

  const toggleModule = (moduleKey: ModuleKey, enable: boolean) => {
    const next = new Set(selectedKeys);
    PERMISSION_ACTIONS.forEach((action) => {
      const key = modulePermission(moduleKey, action);
      enable ? next.add(key) : next.delete(key);
    });
    onChange(Array.from(next));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-3 rounded-lg border border-primary/15 bg-primary/5 p-3">
        <div>
          <p className="text-xs font-bold text-foreground">Permission matrix</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">Start with only the minimum access required. “Full control” is intended for trusted coordinators.</p>
        </div>
        <span className="shrink-0 rounded-full bg-background px-2 py-1 text-[10px] font-bold text-primary ring-1 ring-primary/20">{selected.length} grants</span>
      </div>

      <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
        {modules.map(([moduleKey, info]) => {
          const count = PERMISSION_ACTIONS.filter((action) => selectedKeys.has(modulePermission(moduleKey, action))).length;
          return (
            <details key={moduleKey} className="rounded-lg border border-border/70 bg-card" open={count > 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-xs font-semibold text-foreground marker:content-none">
                <span className="min-w-0 truncate">{info.name}</span>
                <span className="shrink-0 text-[10px] text-muted-foreground">{count ? `${count} enabled` : 'No access'}</span>
              </summary>
              <div className="border-t border-border/60 px-3 py-3">
                <div className="mb-2 flex justify-end">
                  <button type="button" onClick={() => toggleModule(moduleKey, count !== PERMISSION_ACTIONS.length)} className="text-[10px] font-bold text-primary hover:underline">
                    {count === PERMISSION_ACTIONS.length ? 'Clear module' : 'Allow all actions'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PERMISSION_ACTIONS.map((action) => {
                    const key = modulePermission(moduleKey, action);
                    const checked = selectedKeys.has(key);
                    return (
                      <label key={key} className={`flex cursor-pointer items-center gap-2 rounded-md border px-2 py-1.5 text-[11px] transition-colors ${checked ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border/70 text-muted-foreground hover:bg-muted/60'}`}>
                        <input type="checkbox" checked={checked} onChange={() => toggle(key)} className="h-3.5 w-3.5 accent-primary" />
                        <span>{actionLabels[action]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

export default function StaffAccessPanel() {
  const [staff, setStaff] = useState<StaffAccessRecord[]>([]);
  const [loading, setLoading] = useState(adminAccessService.isConfigured);
  const [notice, setNotice] = useState<Notice>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<StaffAccessRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [inviteForm, setInviteForm] = useState<InviteTeacherPayload>({
    fullName: '', email: '', employeeId: '', designation: 'Faculty Member', department: 'Academics', permissionKeys: DEFAULT_STAFF_ACCESS,
  });
  const [editingKeys, setEditingKeys] = useState<string[]>([]);

  const loadStaff = async () => {
    if (!adminAccessService.isConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setStaff(await adminAccessService.listStaff());
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to load staff access.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadStaff(); }, []);

  const openInvite = () => {
    setInviteForm({
      fullName: '', email: '', employeeId: '', designation: 'Faculty Member', department: 'Academics', permissionKeys: DEFAULT_STAFF_ACCESS,
    });
    setInviteOpen(true);
  };

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const created = await adminAccessService.inviteTeacher({ ...inviteForm, fullName: inviteForm.fullName.trim(), email: inviteForm.email.trim().toLowerCase(), employeeId: inviteForm.employeeId.trim() });
      setStaff((current) => [created, ...current]);
      setInviteOpen(false);
      setNotice({ type: created.auditWarning ? 'warning' : 'success', message: `An invitation was sent to ${created.email}. They set their own password securely.${created.auditWarning ? ` ${created.auditWarning}` : ''}` });
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to invite staff member.' });
    } finally {
      setSaving(false);
    }
  };

  const savePermissions = async () => {
    if (!editTarget) return;
    setSaving(true);
    try {
      const updated = await adminAccessService.updatePermissions(editTarget.userId, editingKeys);
      setStaff((current) => current.map((person) => person.userId === updated.userId ? updated : person));
      setEditTarget(null);
      setNotice({ type: updated.auditWarning ? 'warning' : 'success', message: `Permissions updated for ${updated.fullName}.${updated.auditWarning ? ` ${updated.auditWarning}` : ''}` });
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to update permissions.' });
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (person: StaffAccessRecord) => {
    setSaving(true);
    try {
      const updated = await adminAccessService.setStaffActive(person.userId, !person.isActive);
      setStaff((current) => current.map((entry) => entry.userId === updated.userId ? updated : entry));
      setNotice({ type: updated.auditWarning ? 'warning' : 'success', message: `${updated.fullName} is now ${updated.isActive ? 'active' : 'disabled'}.${updated.auditWarning ? ` ${updated.auditWarning}` : ''}` });
    } catch (error) {
      setNotice({ type: 'error', message: error instanceof Error ? error.message : 'Unable to update account status.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-foreground"><ShieldCheck className="h-4 w-4 text-primary" /> Staff logins & module access</h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">Invite faculty securely and grant only the exact module actions each person needs. Passwords are never created or displayed by an administrator.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadStaff()} disabled={!adminAccessService.isConfigured || loading}><RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />Refresh</Button>
          <Button size="sm" onClick={openInvite} disabled={!adminAccessService.isConfigured}><UserPlus className="mr-1.5 h-3.5 w-3.5" />Invite staff</Button>
        </div>
      </div>

      {!adminAccessService.isConfigured && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-100">
          <p className="font-bold">Live account provisioning is waiting for Supabase.</p>
          <p className="mt-1 text-xs leading-relaxed opacity-90">Add your project URL and publishable key in Cloudflare, deploy the included <code>admin-staff</code> function, then this panel will invite teachers and save their permissions.</p>
        </div>
      )}

      {notice && (
        <div className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-xs ${notice.type === 'success' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200' : notice.type === 'warning' ? 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-100' : 'border-destructive/30 bg-destructive/10 text-destructive'}`}>
          <span>{notice.message}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss"><X className="h-4 w-4" /></button>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm">Faculty account directory</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p className="py-8 text-center text-sm text-muted-foreground">Loading secured staff access…</p> : staff.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center"><KeyRound className="mx-auto h-6 w-6 text-muted-foreground" /><p className="mt-3 text-sm font-semibold text-foreground">No live faculty accounts to show</p><p className="mt-1 text-xs text-muted-foreground">Invite a staff member after connecting Supabase.</p></div>
          ) : (
            <div className="space-y-3">
              {staff.map((person) => (
                <div key={person.userId} className="flex flex-col gap-3 rounded-xl border border-border/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0"><p className="truncate text-sm font-bold text-foreground">{person.fullName}</p><p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground"><Mail className="h-3 w-3" />{person.email}</p><p className="mt-1 text-[11px] text-muted-foreground">{person.designation || 'Faculty'} · {person.department || 'Academics'} · {person.permissionKeys.length} permissions</p></div>
                  <div className="flex flex-wrap gap-2"><span className={`inline-flex items-center rounded-full px-2 py-1 text-[10px] font-bold ${person.isActive ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-muted text-muted-foreground'}`}>{person.isActive ? 'Active' : 'Disabled'}</span><Button size="sm" variant="outline" onClick={() => { setEditTarget(person); setEditingKeys(person.permissionKeys); }} disabled={saving}><UserCog className="mr-1.5 h-3.5 w-3.5" />Access</Button><Button size="sm" variant="outline" onClick={() => void toggleActive(person)} disabled={saving}><Power className="mr-1.5 h-3.5 w-3.5" />{person.isActive ? 'Disable' : 'Enable'}</Button></div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Invite faculty member</DialogTitle><DialogDescription>The teacher receives a secure email invitation to set their own password.</DialogDescription></DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2"><div><label className="text-xs font-semibold">Full name *</label><Input required value={inviteForm.fullName} onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })} className="mt-1" /></div><div><label className="text-xs font-semibold">Work email *</label><Input type="email" required value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} className="mt-1" /></div><div><label className="text-xs font-semibold">Employee ID *</label><Input required value={inviteForm.employeeId} onChange={(e) => setInviteForm({ ...inviteForm, employeeId: e.target.value })} className="mt-1" /></div><div><label className="text-xs font-semibold">Designation</label><Input value={inviteForm.designation || ''} onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })} className="mt-1" /></div></div>
            <div><label className="text-xs font-semibold">Department</label><Input value={inviteForm.department || ''} onChange={(e) => setInviteForm({ ...inviteForm, department: e.target.value })} className="mt-1" /></div>
            <PermissionMatrix selected={inviteForm.permissionKeys} onChange={(permissionKeys) => setInviteForm({ ...inviteForm, permissionKeys })} />
            <DialogFooter><Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Sending invitation…' : <><Check className="mr-1.5 h-4 w-4" />Send invitation</>}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Edit module access</DialogTitle><DialogDescription>{editTarget?.fullName} can only use the selected actions.</DialogDescription></DialogHeader><PermissionMatrix selected={editingKeys} onChange={setEditingKeys} /><DialogFooter><Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button><Button onClick={() => void savePermissions()} disabled={saving}>{saving ? 'Saving…' : 'Save permissions'}</Button></DialogFooter></DialogContent>
      </Dialog>
    </div>
  );
}
