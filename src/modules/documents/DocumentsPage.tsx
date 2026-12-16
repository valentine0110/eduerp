import { attachmentHref } from '@/lib/attachment';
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
  ConfirmDialog,
} from '@/components/ui';
import {
  Files,
  FileCheck,
  Shield,
  GraduationCap,
  Users,
  Plus,
  Search,
  ExternalLink,
  Trash2,
  Lock,
  Globe,
  Eye,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import type { DocumentRecord } from '@/types';

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocumentRecord[]>(() => dataService.getDocuments());
  const students = useMemo(() => dataService.getStudents(), []);
  const teachers = useMemo(() => dataService.getTeachers(), []);

  // Filter states
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'student' | 'teacher'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Upload modal state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState('Birth Certificate');
  const [ownerType, setOwnerType] = useState<'student' | 'teacher'>('student');
  const [ownerId, setOwnerId] = useState(students[0]?.id || '');
  const [visibility, setVisibility] = useState<'public' | 'private' | 'restricted'>('restricted');
  const [fileUrl, setFileUrl] = useState('');
  const [docToDelete, setDocToDelete] = useState<string | null>(null);

  // Stats
  const studentDocCount = useMemo(() => documents.filter((d) => d.owner_type === 'student').length, [documents]);
  const teacherDocCount = useMemo(() => documents.filter((d) => d.owner_type === 'teacher').length, [documents]);
  const restrictedCount = useMemo(() => documents.filter((d) => d.visibility === 'restricted' || d.visibility === 'private').length, [documents]);

  // Filtered documents
  const filteredDocs = useMemo(() => {
    return documents.filter((doc) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.document_type.toLowerCase().includes(q) ||
        (doc.owner_name && doc.owner_name.toLowerCase().includes(q));

      const matchesOwner = ownerFilter === 'all' || doc.owner_type === ownerFilter;
      const matchesType = typeFilter === 'all' || doc.document_type === typeFilter;

      return matchesSearch && matchesOwner && matchesType;
    });
  }, [documents, searchQuery, ownerFilter, typeFilter]);

  const handleUpload = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!docName.trim()) {
      alert('Please provide a document title.');
      return;
    }

    const created = await dataService.createDocument({
      name: docName.trim(),
      document_type: docType,
      owner_type: ownerType,
      owner_id: ownerId,
      file_url: fileUrl.trim() || 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&q=80&w=800',
      issue_date: new Date().toISOString().slice(0, 10),
      expiry_date: null,
      visibility,
      uploaded_by: 'usr-admin',
    });

    setDocuments(dataService.getDocuments());
    setIsUploadOpen(false);

    // Reset
    setDocName('');
    setFileUrl('');

    } catch (error) { reportSchoolError(error); }
  };

  const handleDelete = (id: string) => {
    setDocToDelete(id);
  };

  const getVisibilityBadge = (vis: DocumentRecord['visibility']) => {
    switch (vis) {
      case 'public':
        return (
          <Badge variant="success" className="flex items-center gap-1">
            <Globe className="h-3 w-3" /> Public
          </Badge>
        );
      case 'private':
        return (
          <Badge variant="secondary" className="flex items-center gap-1">
            <Eye className="h-3 w-3" /> Confidential
          </Badge>
        );
      case 'restricted':
      default:
        return (
          <Badge variant="warning" className="flex items-center gap-1">
            <Lock className="h-3 w-3" /> Restricted
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Central Document Archive"
        description="Encrypted compliance and identity document repository for students, faculty, and administrative staff."
        action={
          <Button onClick={() => setIsUploadOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Upload Document
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Documents"
          value={documents.length}
          description="Digital record previews"
          icon={Files}
        />
        <StatCard
          title="Student Records"
          value={studentDocCount}
          description="Birth certs, TCs, IDs"
          icon={GraduationCap}
        />
        <StatCard
          title="Staff Dossiers"
          value={teacherDocCount}
          description="Degrees, IDs, contracts"
          icon={Users}
        />
        <StatCard
          title="Secure & Restricted"
          value={restrictedCount}
          description="Authorized access only"
          icon={Shield}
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
                placeholder="Search by title, owner name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Owner Type Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Owner:</span>
              {[
                { id: 'all', label: 'All Records' },
                { id: 'student', label: 'Students' },
                { id: 'teacher', label: 'Teachers / Staff' },
              ].map((item) => (
                <Button
                  key={item.id}
                  variant={ownerFilter === item.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setOwnerFilter(item.id as any)}
                  className="text-xs h-8"
                >
                  {item.label}
                </Button>
              ))}
            </div>

            {/* Document Type Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Type:</span>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-md border border-input bg-background px-3 py-1.5 text-xs ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">All Document Types</option>
                <option value="Birth Certificate">Birth Certificate</option>
                <option value="Transfer Certificate">Transfer Certificate</option>
                <option value="ID Proof">ID Proof</option>
                <option value="Degree Certificate">Degree / Qualification</option>
                <option value="Medical Record">Medical Record</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Documents Table */}
      <Card>
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <table className="w-full text-left text-sm min-w-[640px] sm:min-w-[700px]">
            <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
              <tr>
                <th className="px-4 py-3">Document Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Visibility</th>
                <th className="px-4 py-3">Uploaded On</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8">
                    <EmptyState
                      icon={Files}
                      title="No Archive Records Found"
                      description="No compliance documents match your current filter criteria."
                      actionLabel="Upload First Document"
                      onAction={() => setIsUploadOpen(true)}
                    />
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground flex items-center gap-2">
                        <FileCheck className="h-4 w-4 text-primary shrink-0" />
                        <span className="line-clamp-1">{doc.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{doc.document_type}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{doc.owner_name || 'Individual'}</div>
                    </td>
                    <td className="px-4 py-3 capitalize text-xs text-muted-foreground">
                      {doc.owner_type === 'student' ? 'Student File' : 'Teacher Record'}
                    </td>
                    <td className="px-4 py-3">{getVisibilityBadge(doc.visibility)}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(doc.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <a
                          href={attachmentHref(doc.file_url)}
                          download={doc.file_url?.startsWith('data:') || undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline bg-muted px-2.5 py-1.5 rounded-md"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> View
                        </a>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(doc.id)}
                          title="Delete document"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Upload Document Modal */}
      <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upload Document to Archive</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpload} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Document Name / Title *</label>
              <Input
                required
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="e.g. Birth Certificate - Aarav Sharma"
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Document Type *</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="Birth Certificate">Birth Certificate</option>
                  <option value="Transfer Certificate">Transfer Certificate (TC)</option>
                  <option value="ID Proof">ID Proof (Aadhaar / Passport)</option>
                  <option value="Degree Certificate">Degree / Qualification</option>
                  <option value="Medical Record">Medical Record</option>
                  <option value="Other">Other Certificate</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Visibility *</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as any)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="restricted">Restricted (Staff Only)</option>
                  <option value="private">Private (Confidential)</option>
                  <option value="public">Public Record</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Owner Category *</label>
                <select
                  value={ownerType}
                  onChange={(e) => {
                    const next = e.target.value as 'student' | 'teacher';
                    setOwnerType(next);
                    setOwnerId(next === 'student' ? students[0]?.id || '' : teachers[0]?.id || '');
                  }}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher / Faculty</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Select Individual *</label>
                <select
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {ownerType === 'student'
                    ? students.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.full_name} ({s.admission_number})
                        </option>
                      ))
                    : teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.first_name} {t.last_name} ({t.employee_id})
                        </option>
                      ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Document File URL *</label>
              <Input
                required
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="https://... or /files/document.pdf"
                className="mt-1"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Direct URL to cloud storage or digital PDF document.
              </p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsUploadOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Upload & Save Record</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!docToDelete}
        onOpenChange={(open) => !open && setDocToDelete(null)}
        title="Delete Document"
        description="Are you sure you want to permanently delete this document from the school digital archive? This action cannot be reversed."
        confirmLabel="Delete Document"
        variant="destructive"
        onConfirm={async () => {
    try {
          if (docToDelete) {
            await dataService.deleteDocument(docToDelete);
            setDocuments(dataService.getDocuments());
            setDocToDelete(null);
          }

    } catch (error) { reportSchoolError(error); }
  }}
      />
    </div>
  );
}
