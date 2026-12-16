import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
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
  ClipboardPlus,
  UserCheck,
  Clock,
  AlertCircle,
  Plus,
  Search,
  Check,
  X,
  Phone,
  Mail,
  UserPlus,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import type { AdmissionRecord } from '@/types';

export default function AdmissionsPage() {
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(() => dataService.getAdmissions());
  const classes = useMemo(() => dataService.getClasses(), []);

  // Filter states
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // New Application Modal state
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [applyingClassId, setApplyingClassId] = useState(classes[0]?.id || '');
  const [remarks, setRemarks] = useState('');

  // Enroll Confirmation Modal
  const [enrollModalApp, setEnrollModalApp] = useState<AdmissionRecord | null>(null);
  const [enrollClassId, setEnrollClassId] = useState(classes[0]?.id || '');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Stats
  const pendingCount = useMemo(() => admissions.filter((a) => a.status === 'pending' || a.status === 'under_review').length, [admissions]);
  const acceptedCount = useMemo(() => admissions.filter((a) => a.status === 'accepted').length, [admissions]);
  const waitlistedCount = useMemo(() => admissions.filter((a) => a.status === 'waitlisted').length, [admissions]);

  // Filtered applications
  const filteredAdmissions = useMemo(() => {
    return admissions.filter((adm) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        adm.student_name.toLowerCase().includes(q) ||
        adm.application_number.toLowerCase().includes(q) ||
        (adm.parent_name && adm.parent_name.toLowerCase().includes(q)) ||
        (adm.parent_phone && adm.parent_phone.toLowerCase().includes(q));

      const matchesStatus = statusFilter === 'all' || adm.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [admissions, searchQuery, statusFilter]);

  // Handle create new application
  const handleCreateApplication = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!studentName.trim() || !parentName.trim() || !parentPhone.trim()) {
      alert('Please fill in Student Name, Parent Name, and Parent Phone.');
      return;
    }

    const newAdm = await dataService.createAdmission({
      student_name: studentName.trim(),
      date_of_birth: dateOfBirth || null,
      gender,
      parent_name: parentName.trim(),
      parent_phone: parentPhone.trim(),
      parent_email: parentEmail.trim() || null,
      previous_school: previousSchool.trim() || null,
      applying_class_id: applyingClassId || null,
      status: 'pending',
      remarks: remarks.trim() || null,
    });

    setAdmissions([newAdm, ...admissions]);
    setIsNewModalOpen(false);

    // Reset form
    setStudentName('');
    setDateOfBirth('');
    setParentName('');
    setParentPhone('');
    setParentEmail('');
    setPreviousSchool('');
    setRemarks('');

    } catch (error) { reportSchoolError(error); }
  };

  // Handle status update
  const handleUpdateStatus = async (id: string, newStatus: AdmissionRecord['status']) => {
    try {
    await dataService.updateAdmissionStatus(id, newStatus);
    setAdmissions(dataService.getAdmissions());

    } catch (error) { reportSchoolError(error); }
  };

  // Open Accept modal
  const handleOpenAcceptModal = (adm: AdmissionRecord) => {
    setEnrollModalApp(adm);
    setEnrollClassId(adm.applying_class_id || classes[0]?.id || '');
  };

  // Confirm Accept and Enroll
  const handleConfirmAccept = async () => {
    try {
    if (!enrollModalApp) return;

    const res = await dataService.acceptAdmission(enrollModalApp.id, enrollClassId);
    if (res.success && res.student) {
      setAdmissions(dataService.getAdmissions());
      setSuccessMessage(
        `Application ${enrollModalApp.application_number} accepted! ${res.student.full_name} is now enrolled in ${
          classes.find((c) => c.id === enrollClassId)?.name || 'Class'
        } (Admission No: ${res.student.admission_number}).`
      );
      setEnrollModalApp(null);
      setTimeout(() => setSuccessMessage(null), 7000);
    } else {
      alert(res.error || 'Failed to accept application.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  const getStatusBadge = (status: AdmissionRecord['status']) => {
    switch (status) {
      case 'accepted':
        return <Badge variant="success">Accepted & Enrolled</Badge>;
      case 'under_review':
        return <Badge variant="warning">Under Review</Badge>;
      case 'pending':
        return <Badge variant="secondary">Pending Review</Badge>;
      case 'waitlisted':
        return <Badge variant="info">Waitlisted</Badge>;
      case 'rejected':
        return <Badge variant="destructive">Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admissions & Application Tracking"
        description="Review online admission candidates, update screening statuses, and seamlessly enroll approved students."
        action={
          <Button onClick={() => setIsNewModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> New Application
          </Button>
        }
      />

      {/* Success Notification Banner */}
      {successMessage && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-800 dark:text-emerald-300 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Check className="h-5 w-5 text-emerald-600" />
            <span>{successMessage}</span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setSuccessMessage(null)}>
            Dismiss
          </Button>
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Applications"
          value={admissions.length}
          description="Received this academic cycle"
          icon={ClipboardPlus}
        />
        <StatCard
          title="Awaiting Review"
          value={pendingCount}
          description="Pending screening"
          icon={Clock}
        />
        <StatCard
          title="Accepted & Enrolled"
          value={acceptedCount}
          description="Converted into student records"
          icon={UserCheck}
        />
        <StatCard
          title="Waitlisted Pool"
          value={waitlistedCount}
          description="Secondary queue"
          icon={AlertCircle}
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
                placeholder="Search by student, parent, phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Status Filter Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Status:</span>
              {[
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending' },
                { id: 'under_review', label: 'Under Review' },
                { id: 'accepted', label: 'Accepted' },
                { id: 'waitlisted', label: 'Waitlisted' },
                { id: 'rejected', label: 'Rejected' },
              ].map((item) => (
                <Button
                  key={item.id}
                  variant={statusFilter === item.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStatusFilter(item.id)}
                  className="text-xs h-8 capitalize"
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Applications Table */}
      <Card>
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <table className="w-full text-left text-sm min-w-[680px] sm:min-w-[750px]">
            <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
              <tr>
                <th className="px-4 py-3">App No</th>
                <th className="px-4 py-3">Student Name</th>
                <th className="px-4 py-3">Applying Class</th>
                <th className="px-4 py-3">Parent Details</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredAdmissions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8">
                    <EmptyState
                      icon={ClipboardPlus}
                      title="No Applications Found"
                      description="No admission requests match the current search filters."
                      actionLabel="Create Application"
                      onAction={() => setIsNewModalOpen(true)}
                    />
                  </td>
                </tr>
              ) : (
                filteredAdmissions.map((adm) => {
                  const targetClass = classes.find((c) => c.id === adm.applying_class_id);

                  return (
                    <tr key={adm.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-primary">{adm.application_number}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">{adm.student_name}</div>
                        <div className="text-xs text-muted-foreground capitalize">
                          {adm.gender || 'student'} • {adm.date_of_birth ? `DOB: ${adm.date_of_birth}` : 'No DOB'}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {targetClass ? targetClass.name : 'Class 10'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{adm.parent_name || 'Parent'}</div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {adm.parent_phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="h-3 w-3" /> {adm.parent_phone}
                            </span>
                          )}
                          {adm.parent_email && (
                            <span className="flex items-center gap-1">
                              <Mail className="h-3 w-3" /> {adm.parent_email}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(adm.application_date).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(adm.status)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {adm.status !== 'accepted' && (
                            <Button
                              size="sm"
                              variant="default"
                              className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                              onClick={() => handleOpenAcceptModal(adm)}
                            >
                              <UserPlus className="mr-1 h-3.5 w-3.5" /> Accept & Enroll
                            </Button>
                          )}

                          {adm.status === 'pending' && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              onClick={() => handleUpdateStatus(adm.id, 'under_review')}
                            >
                              Review
                            </Button>
                          )}

                          {adm.status !== 'rejected' && adm.status !== 'accepted' && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 text-xs text-destructive hover:bg-destructive/10"
                              onClick={() => handleUpdateStatus(adm.id, 'rejected')}
                              title="Reject application"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Accept & Enroll Confirmation Modal */}
      <Dialog open={!!enrollModalApp} onOpenChange={(open) => !open && setEnrollModalApp(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Accept Application & Enroll Student</DialogTitle>
          </DialogHeader>
          {enrollModalApp && (
            <div className="space-y-4">
              <div className="p-3 bg-muted/40 rounded-lg text-sm space-y-1">
                <div>
                  <span className="text-muted-foreground">Applicant: </span>
                  <span className="font-semibold">{enrollModalApp.student_name}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Application No: </span>
                  <span className="font-mono">{enrollModalApp.application_number}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Parent: </span>
                  <span>{enrollModalApp.parent_name} ({enrollModalApp.parent_phone})</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Enroll into Class *</label>
                <select
                  value={enrollClassId}
                  onChange={(e) => setEnrollClassId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground mt-1">
                  This will generate an official Student Record, assign an Admission Number, and link active class enrollment.
                </p>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setEnrollModalApp(null)}>
                  Cancel
                </Button>
                <Button onClick={handleConfirmAccept} className="bg-emerald-600 hover:bg-emerald-700">
                  <Check className="mr-1.5 h-4 w-4" /> Confirm & Enroll Student
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* New Application Modal */}
      <Dialog open={isNewModalOpen} onOpenChange={setIsNewModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Register New Admission Application</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateApplication} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Student Full Name *</label>
                <Input
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g. Diya Patel"
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Date of Birth</label>
                <Input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Applying for Class *</label>
                <select
                  value={applyingClassId}
                  onChange={(e) => setApplyingClassId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Parent / Guardian Name *</label>
                <Input
                  required
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="e.g. Vikram Patel"
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Parent Contact Phone *</label>
                <Input
                  required
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Parent Email</label>
                <Input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Previous Institution</label>
                <Input
                  value={previousSchool}
                  onChange={(e) => setPreviousSchool(e.target.value)}
                  placeholder="Previous School Name"
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Remarks & Notes</label>
              <Input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Relocating from Pune; sibling already enrolled"
                className="mt-1"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsNewModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Submit Application</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
