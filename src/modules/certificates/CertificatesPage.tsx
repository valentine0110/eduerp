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
  Award,
  ScrollText,
  FileCheck2,
  FileBadge,
  Plus,
  Search,
  Download,
  GraduationCap,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import { generateCertificatePDF } from '@/lib/pdf';
import type { CertificateRecord } from '@/types';

export default function CertificatesPage() {
  const [certificates, setCertificates] = useState<CertificateRecord[]>(() => dataService.getCertificates());
  const students = useMemo(() => dataService.getStudents(), []);
  const settings = useMemo(() => dataService.getSettings(), []);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Issue modal state
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');
  const [certType, setCertType] = useState<CertificateRecord['certificate_type']>('bonafide');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [purpose, setPurpose] = useState('');
  const [remarks, setRemarks] = useState('');
  const [signatory, setSignatory] = useState(
    settings.principal_name ? `${settings.principal_name}, Principal` : 'Dr. Rajesh Sharma, Principal'
  );
  const [isGenerating, setIsGenerating] = useState(false);

  // Stats
  const bonafideCount = useMemo(() => certificates.filter((c) => c.certificate_type === 'bonafide').length, [certificates]);
  const transferCount = useMemo(() => certificates.filter((c) => c.certificate_type === 'transfer').length, [certificates]);
  const studyCount = useMemo(() => certificates.filter((c) => c.certificate_type === 'study').length, [certificates]);

  // Filtered certificates
  const filteredCerts = useMemo(() => {
    return certificates.filter((cert) => {
      const q = searchQuery.toLowerCase();
      const studentName = cert.student?.full_name?.toLowerCase() || '';
      const certNo = cert.certificate_number.toLowerCase();
      const admNo = cert.student?.admission_number?.toLowerCase() || '';

      const matchesSearch = !q || studentName.includes(q) || certNo.includes(q) || admNo.includes(q);
      const matchesType = typeFilter === 'all' || cert.certificate_type === typeFilter;

      return matchesSearch && matchesType;
    });
  }, [certificates, searchQuery, typeFilter]);

  const handleIssueCertificate = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!selectedStudentId) {
      alert('Please select a student.');
      return;
    }

    setIsGenerating(true);
    try {
      const newCert = await dataService.issueCertificate({
        student_id: selectedStudentId,
        certificate_type: certType,
        issue_date: issueDate,
        purpose: purpose.trim() || 'Institutional review',
        remarks: remarks.trim() || 'Conduct and character have been satisfactory.',
        signatory: signatory.trim() || 'Principal',
        status: 'issued',
      });

      const updated = dataService.getCertificates();
      setCertificates(updated);

      const targetStudent = students.find((s) => s.id === selectedStudentId);
      if (targetStudent) {
        await generateCertificatePDF({
          certificate: newCert,
          student: targetStudent,
          className: targetStudent.current_enrollment?.class?.name || 'Class 10',
          settings,
        });
      }

      setIsIssueModalOpen(false);
      setPurpose('');
      setRemarks('');
    } catch (err) {
      console.error(err);
      alert('Error generating certificate.');
    } finally {
      setIsGenerating(false);
    }

    } catch (error) { reportSchoolError(error); }
  };

  const handleDownloadPDF = async (cert: CertificateRecord) => {
    const targetStudent = cert.student || students.find((s) => s.id === cert.student_id);
    if (!targetStudent) {
      alert('Student record not found.');
      return;
    }

    await generateCertificatePDF({
      certificate: cert,
      student: targetStudent,
      className: targetStudent.current_enrollment?.class?.name || 'Class 10',
      settings,
    });
  };

  const getCertTypeBadge = (type: CertificateRecord['certificate_type']) => {
    switch (type) {
      case 'bonafide':
        return <Badge variant="info">Bonafide Certificate</Badge>;
      case 'transfer':
        return <Badge variant="destructive">Transfer Certificate (TC)</Badge>;
      case 'study':
        return <Badge variant="success">Study & Conduct</Badge>;
      case 'character':
        return <Badge variant="warning">Character Certificate</Badge>;
      default:
        return <Badge variant="outline">{type}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Certificate Generation"
        description="Issue verified Bonafide, Study, Character, and Transfer Certificates with official institution letterhead."
        action={
          <Button onClick={() => setIsIssueModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Issue Certificate
          </Button>
        }
      />

      {/* Stats Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Issued"
          value={certificates.length}
          description="Institutional certifications"
          icon={ScrollText}
        />
        <StatCard
          title="Bonafide Certificates"
          value={bonafideCount}
          description="Enrollment verifications"
          icon={FileCheck2}
        />
        <StatCard
          title="Study & Character"
          value={studyCount}
          description="Conduct & merit attestations"
          icon={Award}
        />
        <StatCard
          title="Transfer Certificates (TC)"
          value={transferCount}
          description="School-leaving documents"
          icon={FileBadge}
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
                placeholder="Search by student, certificate no..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Certificate Type Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Certificate:</span>
              {[
                { id: 'all', label: 'All Certificates' },
                { id: 'bonafide', label: 'Bonafide' },
                { id: 'study', label: 'Study' },
                { id: 'character', label: 'Character' },
                { id: 'transfer', label: 'Transfer (TC)' },
              ].map((item) => (
                <Button
                  key={item.id}
                  variant={typeFilter === item.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setTypeFilter(item.id)}
                  className="text-xs h-8"
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Issued Certificates Table */}
      <Card>
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <table className="w-full text-left text-sm min-w-[640px] sm:min-w-[700px]">
            <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
              <tr>
                <th className="px-4 py-3">Certificate No</th>
                <th className="px-4 py-3">Student Name</th>
                <th className="px-4 py-3">Certificate Type</th>
                <th className="px-4 py-3">Issue Date</th>
                <th className="px-4 py-3">Purpose</th>
                <th className="px-4 py-3">Signatory</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredCerts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8">
                    <EmptyState
                      icon={ScrollText}
                      title="No Certificates Found"
                      description="No records match your query. Issue a new certificate to generate a PDF document."
                      actionLabel="Issue Certificate"
                      onAction={() => setIsIssueModalOpen(true)}
                    />
                  </td>
                </tr>
              ) : (
                filteredCerts.map((cert) => (
                  <tr key={cert.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-primary">{cert.certificate_number}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{cert.student?.full_name || 'Student'}</div>
                      <div className="text-xs text-muted-foreground">
                        Adm No: {cert.student?.admission_number || 'N/A'}
                      </div>
                    </td>
                    <td className="px-4 py-3">{getCertTypeBadge(cert.certificate_type)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(cert.issue_date).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-foreground">
                      {cert.purpose || 'Verification'}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {cert.signatory || 'Principal'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadPDF(cert)}
                        className="h-8 text-xs font-semibold"
                      >
                        <Download className="mr-1.5 h-3.5 w-3.5 text-primary" /> Download PDF
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Issue Certificate Modal */}
      <Dialog open={isIssueModalOpen} onOpenChange={setIsIssueModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Prepare Certificate Preview</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleIssueCertificate} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Select Student *</label>
              <select
                required
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.admission_number}) - {s.current_enrollment?.class?.name || 'Class 10'}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Certificate Type *</label>
                <select
                  value={certType}
                  onChange={(e) => setCertType(e.target.value as any)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="bonafide">Bonafide Certificate</option>
                  <option value="study">Study Certificate</option>
                  <option value="character">Character Certificate</option>
                  <option value="transfer">Transfer Certificate (TC)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Date of Issue *</label>
                <Input
                  type="date"
                  required
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Purpose of Issuance *</label>
              <Input
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g. Passport Application / Visa / Scholarship"
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Authorized Signatory *</label>
              <Input
                required
                value={signatory}
                onChange={(e) => setSignatory(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Remarks / Custom Endorsement</label>
              <Input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Completed academic year with distinction"
                className="mt-1"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsIssueModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isGenerating}>
                {isGenerating ? 'Generating PDF...' : 'Issue & Download PDF'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
