import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useEffect, useMemo, useState } from 'react';
import {
  PageHeader,
  StatCard,
  Badge,
  Button,
  Input,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  EmptyState,
} from '@/components/ui';
import {
  CalendarOff,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  Search,
  Check,
  X,
  User,
  Calendar,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import { useAuth } from '@/hooks/useAuth';
import type { LeaveRequestRecord } from '@/types';

export default function LeavePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [leaves, setLeaves] = useState(() => dataService.getLeaveRequests(isAdmin ? undefined : user?.id));
  const teachers = useMemo(() => dataService.getTeachers(), []);

  // Filter states
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Apply Leave Modal state
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState(teachers.find(teacher => teacher.user_id)?.user_id || '');
  const [leaveType, setLeaveType] = useState('Casual Leave');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState('');

  const refreshLeaves = () => {
    setLeaves(dataService.getLeaveRequests(isAdmin ? undefined : user?.id));
  };

  useEffect(() => {
    refreshLeaves();
  }, [isAdmin, user?.id]);

  // Stats
  const pendingCount = useMemo(() => leaves.filter((l) => l.status === 'pending').length, [leaves]);
  const approvedCount = useMemo(() => leaves.filter((l) => l.status === 'approved').length, [leaves]);
  const rejectedCount = useMemo(() => leaves.filter((l) => l.status === 'rejected').length, [leaves]);

  // Filtered requests
  const filteredLeaves = useMemo(() => {
    return leaves.filter((l) => {
      const q = searchQuery.toLowerCase();
      const teacherName = l.teacher ? `${l.teacher.first_name} ${l.teacher.last_name}`.toLowerCase() : '';
      const leaveReason = l.reason?.toLowerCase() || '';

      const matchesSearch = !q || teacherName.includes(q) || leaveReason.includes(q) || l.leave_type.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || l.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [leaves, searchQuery, statusFilter]);

  // Handle Apply
  const handleApplyLeave = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!user) return;
    if (!reason.trim()) {
      alert('Please specify reason for leave.');
      return;
    }
    if (endDate < startDate) {
      alert('End date cannot be before the start date.');
      return;
    }

    try {
      await dataService.submitLeaveRequest({
        user_id: isAdmin ? selectedTeacherId : user.id,
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim(),
      }, { id: user.id, role: user.role });

      refreshLeaves();
      setIsApplyOpen(false);

      // Reset
      setReason('');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to submit the leave request.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Handle Admin Decision
  const handleDecision = async (id: string, status: 'approved' | 'rejected') => {
    try {
    if (!user || !isAdmin) return;
    try {
      await dataService.updateLeaveStatus(id, status, { id: user.id, role: user.role });
      refreshLeaves();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to update this leave request.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  const handleWithdraw = async (id: string) => {
    try {
    if (!user) return;
    try {
      await dataService.cancelLeaveRequest(id, { id: user.id, role: user.role });
      refreshLeaves();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Unable to withdraw this leave request.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  const getStatusBadge = (status: LeaveRequestRecord['status']) => {
    switch (status) {
      case 'approved':
        return <Badge variant="success">Approved</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      case 'pending':
      default:
        return <Badge variant="warning">Pending Approval</Badge>;
      case 'cancelled':
        return <Badge variant="outline">Withdrawn</Badge>;
    }
  };

  const calculateDays = (start: string, end: string) => {
    try {
      const d1 = new Date(start).getTime();
      const d2 = new Date(end).getTime();
      const diff = Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
      return diff > 0 ? diff : 1;
    } catch {
      return 1;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? 'Staff Leave Management' : 'My Leave Requests'}
        description={isAdmin
          ? 'Review faculty leave applications, track departmental absence schedules, and manage approvals.'
          : 'Submit and track your personal leave applications. Administrators review approval decisions.'}
        action={
          <Button onClick={() => setIsApplyOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Apply for Leave
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={isAdmin ? 'Total Applications' : 'My Applications'}
          value={leaves.length}
          description={isAdmin ? 'Recorded this semester' : 'Your recorded requests'}
          icon={CalendarOff}
        />
        <StatCard
          title="Pending Approvals"
          value={pendingCount}
          description="Awaiting administrator review"
          icon={Clock}
        />
        <StatCard
          title="Approved Leaves"
          value={approvedCount}
          description="Authorized time-off"
          icon={CheckCircle2}
        />
        <StatCard
          title="Rejected Requests"
          value={rejectedCount}
          description="Unapproved submissions"
          icon={XCircle}
        />
      </div>

      {/* Filters Bar */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Search */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={isAdmin ? 'Search faculty or leave reason...' : 'Search your leave requests...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Status Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Status:</span>
              {[
                { id: 'all', label: 'All Requests' },
                { id: 'pending', label: 'Pending' },
                { id: 'approved', label: 'Approved' },
                { id: 'rejected', label: 'Rejected' },
              ].map((item) => (
                <Button
                  key={item.id}
                  variant={statusFilter === item.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatusFilter(item.id)}
                  className="text-xs h-8"
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Leave Requests Table */}
      <Card>
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <table className="w-full text-left text-sm min-w-[640px] sm:min-w-[700px]">
            <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
              <tr>
                {isAdmin && <th className="px-4 py-3">Faculty / Teacher</th>}
                <th className="px-4 py-3">Leave Type</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">{isAdmin ? 'Admin Actions' : 'Request Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredLeaves.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="p-8">
                    <EmptyState
                      icon={CalendarOff}
                      title={isAdmin ? 'No Leave Requests Found' : 'No Leave Requests Yet'}
                      description={isAdmin
                        ? 'No faculty leave applications match the selected filter.'
                        : 'Your submitted leave applications will appear here.'}
                      actionLabel="Apply for Leave"
                      onAction={() => setIsApplyOpen(true)}
                    />
                  </td>
                </tr>
              ) : (
                filteredLeaves.map((leave) => {
                  const teacherName = leave.teacher
                    ? `${leave.teacher.first_name} ${leave.teacher.last_name}`
                    : 'Faculty Member';
                  const designation = leave.teacher?.designation || 'Teacher';
                  const days = calculateDays(leave.start_date, leave.end_date);

                  return (
                    <tr key={leave.id} className="hover:bg-muted/30 transition-colors">
                      {isAdmin && (
                        <td className="px-4 py-3">
                          <div className="font-semibold text-foreground flex items-center gap-2">
                            <User className="h-4 w-4 text-primary shrink-0" />
                            <span>{teacherName}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">{designation}</div>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <Badge variant="outline">{leave.leave_type}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        <div className="font-medium text-foreground">
                          {new Date(leave.start_date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                          })}{' '}
                          -{' '}
                          {new Date(leave.end_date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-bold text-xs">{days} Day{days > 1 ? 's' : ''}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-xs">
                        <span className="line-clamp-2">{leave.reason || 'Personal reasons'}</span>
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(leave.status)}</td>
                      <td className="px-4 py-3 text-right">
                        {isAdmin && leave.status === 'pending' ? (
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="default"
                              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => handleDecision(leave.id, 'approved')}
                            >
                              <Check className="mr-1 h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs text-destructive hover:bg-destructive/10 border-destructive/30"
                              onClick={() => handleDecision(leave.id, 'rejected')}
                            >
                              <X className="mr-1 h-3.5 w-3.5" /> Reject
                            </Button>
                          </div>
                        ) : !isAdmin && leave.status === 'pending' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-xs text-destructive hover:bg-destructive/10 border-destructive/30"
                            onClick={() => handleWithdraw(leave.id)}
                          >
                            <X className="mr-1 h-3.5 w-3.5" /> Withdraw
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">Actioned</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Apply for Leave Modal */}
      <Dialog open={isApplyOpen} onOpenChange={setIsApplyOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Apply for Leave</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleApplyLeave} className="space-y-4">
            {isAdmin ? (
              <div>
                <label className="text-xs font-semibold text-foreground">Faculty Member *</label>
                <select
                  required
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {teachers.filter(teacher => teacher.user_id).map((t) => (
                    <option key={t.id} value={t.user_id}>
                      {t.first_name} {t.last_name} ({t.designation || 'Teacher'})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm">
                <span className="text-muted-foreground">Submitting as </span>
                <span className="font-semibold text-foreground">{user?.full_name || 'Faculty member'}</span>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-foreground">Leave Category *</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="Casual Leave">Casual Leave (CL)</option>
                <option value="Medical Leave">Medical Leave (ML)</option>
                <option value="Maternity Leave">Maternity Leave</option>
                <option value="Paternity Leave">Paternity Leave</option>
                <option value="Privilege Leave">Privilege / Annual Leave (PL)</option>
                <option value="Bereavement Leave">Bereavement Leave</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Start Date *</label>
                <Input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">End Date *</label>
                <Input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Reason & Justification *</label>
              <textarea
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain the necessity for leave..."
                className="mt-1 w-full rounded-md border border-input bg-background p-2.5 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsApplyOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Submit Leave Application</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
