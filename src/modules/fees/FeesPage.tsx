import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
import { toast } from 'sonner';
import {
  PageHeader,
  StatCard,
  Badge,
  Button,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Card,
  CardHeader,
  CardTitle,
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
  Wallet,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Download,
  Search,
  FileSpreadsheet,
  Receipt as ReceiptIcon,
  CreditCard,
  Building2,
  FileText,
  Edit2,
  Trash2,
  Users,
  LayoutGrid,
  List,
  Sparkles,
  Layers,
  ArrowRight,
  Filter,
  UserPlus,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import { generateFeeReceiptPDF } from '@/lib/pdf';
import { exportToExcel, exportToCSV } from '@/lib/excel';
import type { StudentFee, FeeStructure, FeeCategory, Payment } from '@/types';

export default function FeesPage() {
  const [fees, setFees] = useState<StudentFee[]>(() => dataService.getStudentFees());
  const [structures, setStructures] = useState<FeeStructure[]>(() => dataService.getFeeStructures());
  const [categories, setCategories] = useState<FeeCategory[]>(() => dataService.getFeeCategories());
  const classes = useMemo(() => dataService.getClasses(), []);
  const students = useMemo(() => dataService.getStudents(), []);
  const settings = useMemo(() => dataService.getSettings(), []);
  const currency = settings.currency_symbol || '₹';

  // Filter states
  const [classFilter, setClassFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Structure class filter
  const [structureClassFilter, setStructureClassFilter] = useState<string>('all');

  // Payment modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedFee, setSelectedFee] = useState<StudentFee | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<Payment['payment_method']>('online');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [generatedReceipt, setGeneratedReceipt] = useState<{ receiptNumber: string; download: () => Promise<void> } | null>(null);

  // New Structure modal state
  const [isStructureModalOpen, setIsStructureModalOpen] = useState(false);
  const [newClassId, setNewClassId] = useState<string>('all');
  const [newCategoryId, setNewCategoryId] = useState<string>(categories[0]?.id || '');
  const [newFrequency, setNewFrequency] = useState<FeeStructure['frequency']>('quarterly');
  const [newAmount, setNewAmount] = useState<string>('');
  const [newDueDate, setNewDueDate] = useState<string>('');
  const [newLateFee, setNewLateFee] = useState<string>('500');

  // Edit Structure modal state
  const [isEditStructureModalOpen, setIsEditStructureModalOpen] = useState(false);
  const [editingStructure, setEditingStructure] = useState<FeeStructure | null>(null);
  const [editClassId, setEditClassId] = useState<string>('');
  const [editCategoryId, setEditCategoryId] = useState<string>('');
  const [editFrequency, setEditFrequency] = useState<FeeStructure['frequency']>('quarterly');
  const [editAmount, setEditAmount] = useState<string>('');
  const [editDueDate, setEditDueDate] = useState<string>('');
  const [editLateFee, setEditLateFee] = useState<string>('0');

  // Delete Structure Dialog state
  const [structureToDelete, setStructureToDelete] = useState<FeeStructure | null>(null);

  // Edit Student Fee modal state
  const [isEditStudentFeeModalOpen, setIsEditStudentFeeModalOpen] = useState(false);
  const [editingStudentFee, setEditingStudentFee] = useState<StudentFee | null>(null);
  const [editFeeAmount, setEditFeeAmount] = useState<string>('');
  const [editFeeDiscount, setEditFeeDiscount] = useState<string>('');
  const [editFeeDueDate, setEditFeeDueDate] = useState<string>('');
  const [editFeeStatus, setEditFeeStatus] = useState<StudentFee['status']>('pending');

  // Delete Student Fee Dialog state
  const [studentFeeToDelete, setStudentFeeToDelete] = useState<StudentFee | null>(null);

  // Custom Student Fee Creation Modal
  const [isAddStudentFeeModalOpen, setIsAddStudentFeeModalOpen] = useState(false);
  const [customStudentId, setCustomStudentId] = useState<string>(students[0]?.id || '');
  const [customFeeStructureId, setCustomFeeStructureId] = useState<string>(structures[0]?.id || '');
  const [customAmount, setCustomAmount] = useState<string>('');
  const [customDiscount, setCustomDiscount] = useState<string>('0');
  const [customDueDate, setCustomDueDate] = useState<string>('');

  // Add Fee Category Modal
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [newCategoryDescription, setNewCategoryDescription] = useState<string>('');

  // Stats calculation
  const totalAmount = useMemo(() => fees.reduce((acc, f) => acc + f.final_amount, 0), [fees]);
  const totalPaid = useMemo(() => fees.reduce((acc, f) => acc + f.paid, 0), [fees]);
  const totalPending = useMemo(() => fees.reduce((acc, f) => acc + f.pending, 0), [fees]);
  const overdueCount = useMemo(() => fees.filter((f) => f.status === 'overdue').length, [fees]);

  // Filtered Student Fees
  const filteredFees = useMemo(() => {
    return fees.filter((fee) => {
      const studentName = fee.student?.full_name?.toLowerCase() || '';
      const rollNo = fee.student?.roll_number?.toLowerCase() || '';
      const admissionNo = fee.student?.admission_number?.toLowerCase() || '';
      const query = searchQuery.toLowerCase();

      const matchesSearch = !query || studentName.includes(query) || rollNo.includes(query) || admissionNo.includes(query);
      const matchesStatus = statusFilter === 'all' || fee.status === statusFilter;
      const matchesClass = classFilter === 'all' || fee.student?.current_enrollment?.class_id === classFilter;

      return matchesSearch && matchesStatus && matchesClass;
    });
  }, [fees, searchQuery, statusFilter, classFilter]);

  // Filtered Fee Structures
  const filteredStructures = useMemo(() => {
    if (structureClassFilter === 'all') return structures;
    return structures.filter((s) => s.class_id === structureClassFilter);
  }, [structures, structureClassFilter]);

  // Open payment modal
  const handleOpenPayment = (fee: StudentFee) => {
    setSelectedFee(fee);
    setPaymentAmount(String(fee.pending || fee.final_amount));
    setReferenceNo(`TXN-${Math.floor(100000 + Math.random() * 900000)}`);
    setRemarks(`Fee payment for ${fee.student?.full_name || 'student'}`);
    setGeneratedReceipt(null);
    setIsPaymentModalOpen(true);
  };

  // Submit payment
  const handleRecordPayment = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!selectedFee) return;

    const amountNum = parseFloat(paymentAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error('Please enter a valid payment amount greater than zero.');
      return;
    }

    setIsSubmittingPayment(true);
    try {
      const { payment, receipt } = await dataService.recordPayment(
        selectedFee.student_id,
        selectedFee.id,
        amountNum,
        paymentMethod,
        'usr-admin',
        referenceNo,
        remarks
      );

      // Refresh data
      setFees(dataService.getStudentFees());

      const targetStudent = selectedFee.student || dataService.getStudentById(selectedFee.student_id);

      const downloadReceiptFn = async () => {
        if (targetStudent) {
          const cat = categories.find((c) => c.id === structures.find((s) => s.id === selectedFee.fee_structure_id)?.fee_category_id);
          await generateFeeReceiptPDF({
            receipt,
            student: targetStudent,
            fee: selectedFee,
            feeTypeName: cat ? cat.name : 'Tuition & Development Fee',
            payment,
            settings,
          });
        }
      };

      setGeneratedReceipt({
        receiptNumber: receipt.receipt_number,
        download: downloadReceiptFn,
      });

      toast.success(`Payment of ${currency}${amountNum.toLocaleString('en-IN')} recorded! Receipt #${receipt.receipt_number} generated.`);
      await downloadReceiptFn();
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : 'Error recording payment.');
    } finally {
      setIsSubmittingPayment(false);
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Create Structure (Single class or All classes)
  const handleCreateStructure = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    const amountNum = parseFloat(newAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error('Please enter a valid structure amount greater than zero.');
      return;
    }

    const currentYear = dataService.getAcademicYears().find((y) => y.is_current);
    if (!currentYear) throw new Error('Choose a current academic year in Settings first.');
    const academicYearId = currentYear.id;

    if (newClassId === 'all') {
      const created = await dataService.applyFeeStructureToAllClasses({
        academic_year_id: academicYearId,
        fee_category_id: newCategoryId,
        frequency: newFrequency,
        amount: amountNum,
        due_date: newDueDate || null,
        late_fee: parseFloat(newLateFee) || 0,
        discount_allowed: true,
      });
      setStructures(dataService.getFeeStructures());
      setIsStructureModalOpen(false);
      setNewAmount('');
      toast.success(`Fee structure created and applied across all ${created.length} classes!`);
    } else {
      const newStruct = await dataService.createFeeStructure({
        academic_year_id: academicYearId,
        class_id: newClassId,
        fee_category_id: newCategoryId,
        frequency: newFrequency,
        amount: amountNum,
        due_date: newDueDate || null,
        late_fee: parseFloat(newLateFee) || 0,
        discount_allowed: true,
      });
      setStructures([...structures, newStruct]);
      setIsStructureModalOpen(false);
      setNewAmount('');
      const clsName = classes.find((c) => c.id === newClassId)?.name || 'Class';
      toast.success(`Fee structure created for ${clsName}!`);
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Open Edit Structure modal
  const handleOpenEditStructure = (st: FeeStructure) => {
    setEditingStructure(st);
    setEditClassId(st.class_id);
    setEditCategoryId(st.fee_category_id);
    setEditFrequency(st.frequency);
    setEditAmount(String(st.amount));
    setEditDueDate(st.due_date || '');
    setEditLateFee(String(st.late_fee || 0));
    setIsEditStructureModalOpen(true);
  };

  // Save Edited Structure
  const handleSaveEditStructure = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!editingStructure) return;

    const amountNum = parseFloat(editAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error('Please enter a valid structure amount.');
      return;
    }

    try {
      await dataService.updateFeeStructure(editingStructure.id, {
        class_id: editClassId,
        fee_category_id: editCategoryId,
        frequency: editFrequency,
        amount: amountNum,
        due_date: editDueDate || null,
        late_fee: parseFloat(editLateFee) || 0,
      });
      setStructures(dataService.getFeeStructures());
      setIsEditStructureModalOpen(false);
      toast.success('Fee structure updated successfully.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update structure.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Delete Structure Confirm
  const handleConfirmDeleteStructure = async () => {
    try {
    if (!structureToDelete) return;
    try {
      await dataService.deleteFeeStructure(structureToDelete.id);
      setStructures(dataService.getFeeStructures());
      setStructureToDelete(null);
      toast.success('Fee structure deleted successfully.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete fee structure.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Batch Assign Fee Structure to Class Students
  const handleBatchGenerateInvoices = async (st: FeeStructure) => {
    try {
    const cls = classes.find((c) => c.id === st.class_id);
    const clsName = cls?.name || 'Class';
    try {
      const res = await dataService.generateClassFees(st.class_id, st.id);
      setFees(dataService.getStudentFees());
      if (res.generatedCount === 0) {
        toast.info(`All ${res.studentCount} students in ${clsName} already have invoices for this structure.`);
      } else {
        toast.success(`Generated ${res.generatedCount} new invoices for students in ${clsName} (${res.studentCount} students total)!`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error generating class fee invoices.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Open Edit Student Fee Modal
  const handleOpenEditStudentFee = (fee: StudentFee) => {
    setEditingStudentFee(fee);
    setEditFeeAmount(String(fee.amount));
    setEditFeeDiscount(String(fee.discount || 0));
    setEditFeeDueDate(fee.due_date || '');
    setEditFeeStatus(fee.status);
    setIsEditStudentFeeModalOpen(true);
  };

  // Save Edit Student Fee
  const handleSaveEditStudentFee = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!editingStudentFee) return;

    const amountNum = parseFloat(editFeeAmount);
    const discountNum = parseFloat(editFeeDiscount) || 0;
    if (isNaN(amountNum) || amountNum < 0) {
      toast.error('Please enter a valid fee amount.');
      return;
    }

    try {
      await dataService.updateStudentFee(editingStudentFee.id, {
        amount: amountNum,
        discount: discountNum,
        due_date: editFeeDueDate || null,
        status: editFeeStatus,
      });
      setFees(dataService.getStudentFees());
      setIsEditStudentFeeModalOpen(false);
      toast.success('Student fee invoice updated successfully.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update invoice.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Delete Student Fee Confirm
  const handleConfirmDeleteStudentFee = async () => {
    try {
    if (!studentFeeToDelete) return;
    try {
      await dataService.deleteStudentFee(studentFeeToDelete.id);
      setFees(dataService.getStudentFees());
      setStudentFeeToDelete(null);
      toast.success('Student invoice removed successfully.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete student invoice.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Create Custom Student Fee
  const handleCreateCustomStudentFee = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    const amountNum = parseFloat(customAmount);
    const discountNum = parseFloat(customDiscount) || 0;
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error('Please enter a valid fee amount.');
      return;
    }

    const currentYear = dataService.getAcademicYears().find((y) => y.is_current);
    if (!currentYear) throw new Error('Choose a current academic year in Settings first.');

    try {
      await dataService.createStudentFee({
        student_id: customStudentId,
        fee_structure_id: customFeeStructureId || structures[0]?.id || 'fs-001',
        academic_year_id: currentYear.id,
        amount: amountNum,
        discount: discountNum,
        due_date: customDueDate || new Date().toISOString().slice(0, 10),
      });
      setFees(dataService.getStudentFees());
      setIsAddStudentFeeModalOpen(false);
      setCustomAmount('');
      toast.success('Custom student fee invoice created successfully.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create student invoice.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Create Fee Category
  const handleCreateFeeCategory = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      toast.error('Please enter a category name.');
      return;
    }

    try {
      await dataService.createFeeCategory({
        name: newCategoryName.trim(),
        description: newCategoryDescription.trim(),
        is_active: true,
      });
      setCategories(dataService.getFeeCategories());
      setIsAddCategoryModalOpen(false);
      setNewCategoryName('');
      setNewCategoryDescription('');
      toast.success('Fee category added successfully.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create category.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Export handlers
  const handleExportCSV = () => {
    const exportData = filteredFees.map((f) => {
      const st = structures.find((s) => s.id === f.fee_structure_id);
      const cat = categories.find((c) => c.id === st?.fee_category_id);
      return {
        'Student ID': f.student?.student_id || f.student_id,
        'Student Name': f.student?.full_name || 'N/A',
        'Admission No': f.student?.admission_number || 'N/A',
        'Class': f.student?.current_enrollment?.class?.name || 'Class 10',
        'Fee Category': cat?.name || 'Tuition Fee',
        'Frequency': st?.frequency || 'Quarterly',
        [`Total Amount (${currency})`]: f.final_amount,
        [`Paid (${currency})`]: f.paid,
        [`Pending (${currency})`]: f.pending,
        'Due Date': f.due_date || 'N/A',
        'Status': f.status.toUpperCase(),
      };
    });
    exportToCSV(exportData, 'School_Fees_Report');
  };

  const handleExportExcel = () => {
    const exportData = filteredFees.map((f) => {
      const st = structures.find((s) => s.id === f.fee_structure_id);
      const cat = categories.find((c) => c.id === st?.fee_category_id);
      return {
        'Student ID': f.student?.student_id || f.student_id,
        'Student Name': f.student?.full_name || 'N/A',
        'Admission No': f.student?.admission_number || 'N/A',
        'Class': f.student?.current_enrollment?.class?.name || 'Class 10',
        'Fee Category': cat?.name || 'Tuition Fee',
        'Frequency': st?.frequency || 'Quarterly',
        [`Total Amount (${currency})`]: f.final_amount,
        [`Paid (${currency})`]: f.paid,
        [`Pending (${currency})`]: f.pending,
        'Due Date': f.due_date || 'N/A',
        'Status': f.status.toUpperCase(),
      };
    });
    exportToExcel(exportData, 'School_Fees_Report');
  };

  const getStatusBadge = (status: StudentFee['status']) => {
    switch (status) {
      case 'paid':
        return <Badge variant="success">Paid</Badge>;
      case 'partially_paid':
        return <Badge variant="warning">Partially Paid</Badge>;
      case 'pending':
        return <Badge variant="secondary">Pending</Badge>;
      case 'overdue':
        return <Badge variant="destructive">Overdue</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee Management & Accounts"
        description="Configure customizable fee structures by class, batch generate student fee invoices, record collections, and export audited financial reports."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="mr-1.5 h-4 w-4" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportExcel}>
              <FileSpreadsheet className="mr-1.5 h-4 w-4 text-emerald-600" /> Excel
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsAddStudentFeeModalOpen(true)}>
              <UserPlus className="mr-1.5 h-4 w-4 text-primary" /> Custom Invoice
            </Button>
            <Button size="sm" onClick={() => setIsStructureModalOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" /> Add Fee Structure
            </Button>
          </div>
        }
      />

      {/* Stats Overview */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
        <StatCard
          title="Total Billed"
          value={`${currency}${totalAmount.toLocaleString('en-IN')}`}
          description="Total fee receivables"
          icon={Wallet}
        />
        <StatCard
          title="Total Collected"
          value={`${currency}${totalPaid.toLocaleString('en-IN')}`}
          description={`${((totalPaid / (totalAmount || 1)) * 100).toFixed(1)}% recovery rate`}
          icon={CheckCircle2}
        />
        <StatCard
          title="Pending Dues"
          value={`${currency}${totalPending.toLocaleString('en-IN')}`}
          description="Awaiting collection"
          icon={Clock}
        />
        <StatCard
          title="Overdue Invoices"
          value={overdueCount}
          description="Past due deadline"
          icon={AlertCircle}
        />
      </div>

      {/* Tabs */}
      <Tabs defaultValue="student-fees" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="student-fees" className="text-xs sm:text-sm">Student Invoices</TabsTrigger>
          <TabsTrigger value="fee-structures" className="text-xs sm:text-sm">Class Fee Structures</TabsTrigger>
        </TabsList>

        {/* Tab 1: Student Fees List */}
        <TabsContent value="student-fees" className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between bg-card/60 border border-border/70 p-3 sm:p-4 rounded-2xl backdrop-blur-xs">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by student, roll no..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs sm:text-sm"
              />
            </div>

            {/* Class & Status Filters */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Class Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-muted-foreground hidden sm:inline">Class:</span>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="h-9 rounded-lg border border-input bg-background px-2.5 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="all">All Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-muted-foreground hidden sm:inline">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-lg border border-input bg-background px-2.5 py-1 text-xs font-medium capitalize focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="all">All Statuses</option>
                  <option value="paid">Paid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="pending">Pending</option>
                  <option value="overdue">Overdue</option>
                </select>
              </div>

              {/* View Toggle */}
              <div className="flex items-center border rounded-lg p-0.5 bg-muted/40 ml-auto">
                <Button
                  size="sm"
                  variant={viewMode === 'table' ? 'default' : 'ghost'}
                  className="h-7 w-7 p-0"
                  onClick={() => setViewMode('table')}
                  title="Table View"
                >
                  <List className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant={viewMode === 'cards' ? 'default' : 'ghost'}
                  className="h-7 w-7 p-0"
                  onClick={() => setViewMode('cards')}
                  title="Card View"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>

          {/* Table View */}
          {viewMode === 'table' ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full text-left text-sm min-w-[850px]">
                  <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                    <tr>
                      <th className="px-4 py-3">Student</th>
                      <th className="px-4 py-3">Class</th>
                      <th className="px-4 py-3">Fee Type</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Paid</th>
                      <th className="px-4 py-3">Pending</th>
                      <th className="px-4 py-3">Due Date</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredFees.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="p-8">
                          <EmptyState
                            title="No Fee Records Found"
                            description="No student invoices match the current filters or search query."
                          />
                        </td>
                      </tr>
                    ) : (
                      filteredFees.map((fee) => {
                        const st = structures.find((s) => s.id === fee.fee_structure_id);
                        const cat = categories.find((c) => c.id === st?.fee_category_id);
                        const className = fee.student?.current_enrollment?.class?.name || 'Class 10';

                        return (
                          <tr key={fee.id} className="hover:bg-muted/30 transition-colors">
                            <td className="px-4 py-3">
                              <div className="font-semibold text-foreground">{fee.student?.full_name || 'Student'}</div>
                              <div className="text-xs text-muted-foreground">
                                Adm: {fee.student?.admission_number || 'N/A'} {fee.student?.roll_number ? `• Roll: ${fee.student.roll_number}` : ''}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-primary/10 text-primary border border-primary/20">
                                {className}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-medium text-foreground">{cat?.name || 'Academic Fee'}</span>
                              <div className="text-xs text-muted-foreground capitalize">{st?.frequency || 'Quarterly'}</div>
                            </td>
                            <td className="px-4 py-3 font-semibold text-foreground">
                              {currency}{fee.final_amount.toLocaleString('en-IN')}
                              {fee.discount > 0 && (
                                <span className="block text-[10px] text-emerald-600 font-normal">
                                  Disc: -{currency}{fee.discount}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-emerald-600 font-medium">
                              {currency}{fee.paid.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3 text-amber-600 font-semibold">
                              {currency}{fee.pending.toLocaleString('en-IN')}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground text-xs">
                              {fee.due_date ? new Date(fee.due_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'}
                            </td>
                            <td className="px-4 py-3">{getStatusBadge(fee.status)}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {fee.pending > 0 ? (
                                  <Button
                                    size="sm"
                                    variant="default"
                                    className="h-8 text-xs px-2.5"
                                    onClick={() => handleOpenPayment(fee)}
                                  >
                                    <CreditCard className="mr-1 h-3.5 w-3.5" /> Pay
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs px-2.5"
                                    onClick={() => {
                                      const receipts = dataService.getInvoiceReceipts(fee);
                              if (!receipts.length) return toast.error('No payment receipt is linked to this invoice.');
                                      const student = fee.student || dataService.getStudentById(fee.student_id);
                                      if (receipts.length > 0 && student) {
                                        generateFeeReceiptPDF({
                                          receipt: receipts[0],
                                          student,
                                          fee,
                                          feeTypeName: cat?.name,
                                          settings,
                                        });
                                      }
                                    }}
                                  >
                                    <ReceiptIcon className="mr-1 h-3.5 w-3.5 text-primary" /> Receipt
                                  </Button>
                                )}

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                  onClick={() => handleOpenEditStudentFee(fee)}
                                  title="Edit Fee Invoice"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                  onClick={() => setStudentFeeToDelete(fee)}
                                  title="Delete Invoice"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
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
          ) : (
            /* Cards View for Small Screens / Mobile */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredFees.length === 0 ? (
                <div className="col-span-full">
                  <EmptyState
                    title="No Fee Records Found"
                    description="No student invoices match the current filters."
                  />
                </div>
              ) : (
                filteredFees.map((fee) => {
                  const st = structures.find((s) => s.id === fee.fee_structure_id);
                  const cat = categories.find((c) => c.id === st?.fee_category_id);
                  const className = fee.student?.current_enrollment?.class?.name || 'Class 10';

                  return (
                    <Card key={fee.id} className="p-4 space-y-3 relative hover:border-primary/50 transition-all shadow-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-base text-foreground">{fee.student?.full_name || 'Student'}</div>
                          <div className="text-xs text-muted-foreground">
                            Adm: {fee.student?.admission_number || 'N/A'} {fee.student?.roll_number ? `• Roll: ${fee.student.roll_number}` : ''}
                          </div>
                        </div>
                        {getStatusBadge(fee.status)}
                      </div>

                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary font-semibold border border-primary/20">
                          {className}
                        </span>
                        <span className="font-medium text-foreground">{cat?.name || 'Fee'}</span>
                        <span className="text-muted-foreground capitalize">({st?.frequency || 'Quarterly'})</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-muted/40 rounded-xl text-center text-xs">
                        <div>
                          <span className="text-[10px] text-muted-foreground block uppercase">Billed</span>
                          <span className="font-bold text-foreground">{currency}{fee.final_amount.toLocaleString('en-IN')}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-emerald-600 block uppercase">Paid</span>
                          <span className="font-bold text-emerald-600">{currency}{fee.paid.toLocaleString('en-IN')}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-amber-600 block uppercase">Pending</span>
                          <span className="font-bold text-amber-600">{currency}{fee.pending.toLocaleString('en-IN')}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/60">
                        <span>Due: {fee.due_date || 'N/A'}</span>
                        <div className="flex items-center gap-1">
                          {fee.pending > 0 ? (
                            <Button size="sm" className="h-7 text-xs px-2.5" onClick={() => handleOpenPayment(fee)}>
                              Pay Now
                            </Button>
                          ) : (
                            <Button size="sm" variant="outline" className="h-7 text-xs px-2.5" onClick={() => {
                              const receipts = dataService.getInvoiceReceipts(fee);
                              if (!receipts.length) return toast.error('No payment receipt is linked to this invoice.');
                              const student = fee.student || dataService.getStudentById(fee.student_id);
                              if (receipts.length > 0 && student) {
                                generateFeeReceiptPDF({ receipt: receipts[0], student, fee, feeTypeName: cat?.name, settings });
                              }
                            }}>
                              Receipt
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => handleOpenEditStudentFee(fee)}>
                            <Edit2 className="h-3 w-3" />
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive" onClick={() => setStudentFeeToDelete(fee)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Class Fee Structures & Categories */}
        <TabsContent value="fee-structures" className="space-y-6">
          {/* Class Filter Bar for Structures */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card/60 border border-border/70 p-3 sm:p-4 rounded-2xl backdrop-blur-xs">
            <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <span className="text-xs font-bold text-muted-foreground mr-1 flex items-center gap-1">
                <Filter className="h-3.5 w-3.5" /> Class:
              </span>
              <Button
                size="sm"
                variant={structureClassFilter === 'all' ? 'default' : 'outline'}
                className="h-8 text-xs rounded-lg"
                onClick={() => setStructureClassFilter('all')}
              >
                All Classes
              </Button>
              {classes.map((cls) => (
                <Button
                  key={cls.id}
                  size="sm"
                  variant={structureClassFilter === cls.id ? 'default' : 'outline'}
                  className="h-8 text-xs rounded-lg whitespace-nowrap"
                  onClick={() => setStructureClassFilter(cls.id)}
                >
                  {cls.name}
                </Button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button size="sm" variant="outline" onClick={() => setIsAddCategoryModalOpen(true)}>
                <Building2 className="mr-1.5 h-3.5 w-3.5 text-primary" /> + Category
              </Button>
              <Button size="sm" onClick={() => setIsStructureModalOpen(true)}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Fee Structure
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStructures.length === 0 ? (
              <div className="col-span-full">
                <EmptyState
                  title="No Fee Structures Found"
                  description="No fee structures have been configured for the selected class."
                  actionLabel="Create Structure"
                  onAction={() => setIsStructureModalOpen(true)}
                />
              </div>
            ) : (
              filteredStructures.map((st) => {
                const cat = categories.find((c) => c.id === st.fee_category_id);
                const cls = classes.find((c) => c.id === st.class_id);
                return (
                  <Card key={st.id} className="p-4 space-y-3 relative hover:border-primary/60 transition-all shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                          {cls?.name || 'Class'}
                        </span>
                        <Badge variant="outline" className="capitalize text-[11px]">
                          {st.frequency.replace('_', ' ')}
                        </Badge>
                      </div>

                      <div className="mt-2.5">
                        <h4 className="text-base font-bold text-foreground flex items-center gap-1.5">
                          <Layers className="h-4 w-4 text-primary" /> {cat?.name || 'Academic Fee'}
                        </h4>
                        <p className="text-2xl font-black text-foreground mt-1 tabular-nums">
                          {currency}{st.amount.toLocaleString('en-IN')}
                          <span className="text-xs font-normal text-muted-foreground ml-1">/ {st.frequency}</span>
                        </p>
                      </div>

                      <div className="mt-2 text-xs text-muted-foreground space-y-1">
                        <div className="flex justify-between">
                          <span>Standard Due Date:</span>
                          <span className="font-medium text-foreground">{st.due_date || '15th of term'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Late Surcharge:</span>
                          <span className="font-medium text-rose-600">{currency}{st.late_fee || 0}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border/70 flex items-center justify-between gap-1.5">
                      <Button
                        size="sm"
                        variant="default"
                        className="h-8 text-xs flex-1 bg-primary/15 text-primary hover:bg-primary/25 border border-primary/30"
                        onClick={() => handleBatchGenerateInvoices(st)}
                        title="Generate invoices for all students in this class"
                      >
                        <Sparkles className="mr-1 h-3.5 w-3.5" /> Assign to Class
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 w-8 p-0"
                        onClick={() => handleOpenEditStructure(st)}
                        title="Edit Structure"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                        onClick={() => setStructureToDelete(st)}
                        title="Delete Structure"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          {/* Fee Categories Directory Card */}
          <Card className="mt-6">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" /> Active Fee Categories
              </CardTitle>
              <Button size="sm" variant="outline" onClick={() => setIsAddCategoryModalOpen(true)}>
                <Plus className="mr-1 h-3.5 w-3.5" /> New Category
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {categories.map((cat) => (
                  <div key={cat.id} className="p-3 border rounded-xl flex items-center justify-between bg-muted/20">
                    <div>
                      <div className="font-bold text-sm text-foreground">{cat.name}</div>
                      <div className="text-xs text-muted-foreground line-clamp-1">{cat.description || 'Standard institutional fee component'}</div>
                    </div>
                    <Badge variant={cat.is_active ? 'success' : 'secondary'}>
                      {cat.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Record Payment Modal */}
      <Dialog open={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle>Record Fee Payment</DialogTitle>
          </DialogHeader>
          {selectedFee && (
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div className="p-3 bg-muted/40 rounded-xl text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Student:</span>
                  <span className="font-semibold">{selectedFee.student?.full_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Admission No:</span>
                  <span>{selectedFee.student?.admission_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Fee:</span>
                  <span>{currency}{selectedFee.final_amount.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-amber-600 font-medium">
                  <span>Current Pending:</span>
                  <span>{currency}{selectedFee.pending.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Amount to Pay ({currency}) *</label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  max={selectedFee.pending || selectedFee.final_amount}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Payment Method *</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as Payment['payment_method'])}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="online">Online / UPI</option>
                  <option value="bank_transfer">Bank Transfer (NEFT/RTGS)</option>
                  <option value="cheque">Cheque</option>
                  <option value="cash">Cash</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Reference / Transaction Number</label>
                <Input
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="e.g. UPI-983281 or Cheque #4928"
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Remarks / Notes</label>
                <Input
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional payment notes"
                  className="mt-1"
                />
              </div>

              {generatedReceipt && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 rounded-xl flex items-center justify-between text-sm">
                  <div>
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300">Receipt Generated!</span>
                    <div className="text-xs text-muted-foreground">{generatedReceipt.receiptNumber}</div>
                  </div>
                  <Button size="sm" type="button" variant="outline" onClick={generatedReceipt.download}>
                    <Download className="mr-1 h-3.5 w-3.5" /> PDF
                  </Button>
                </div>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsPaymentModalOpen(false)}>
                  Close
                </Button>
                <Button type="submit" disabled={isSubmittingPayment}>
                  {isSubmittingPayment ? 'Processing...' : 'Confirm Payment & Download PDF'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Fee Structure Modal */}
      <Dialog open={isStructureModalOpen} onOpenChange={setIsStructureModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle>Configure Fee Structure</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateStructure} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Target Class *</label>
              <select
                value={newClassId}
                onChange={(e) => setNewClassId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="all">Apply across All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Fee Category *</label>
              <select
                value={newCategoryId}
                onChange={(e) => setNewCategoryId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Frequency *</label>
                <select
                  value={newFrequency}
                  onChange={(e) => setNewFrequency(e.target.value as FeeStructure['frequency'])}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="half_yearly">Half Yearly</option>
                  <option value="yearly">Yearly</option>
                  <option value="one_time">One Time</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Amount ({currency}) *</label>
                <Input
                  type="number"
                  required
                  placeholder="e.g. 15000"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Due Date</label>
                <Input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Late Fee ({currency})</label>
                <Input
                  type="number"
                  value={newLateFee}
                  onChange={(e) => setNewLateFee(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsStructureModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Structure</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Fee Structure Modal */}
      <Dialog open={isEditStructureModalOpen} onOpenChange={setIsEditStructureModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle>Edit Fee Structure</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEditStructure} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Class *</label>
              <select
                value={editClassId}
                onChange={(e) => setEditClassId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Fee Category *</label>
              <select
                value={editCategoryId}
                onChange={(e) => setEditCategoryId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Frequency *</label>
                <select
                  value={editFrequency}
                  onChange={(e) => setEditFrequency(e.target.value as FeeStructure['frequency'])}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="half_yearly">Half Yearly</option>
                  <option value="yearly">Yearly</option>
                  <option value="one_time">One Time</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Amount ({currency}) *</label>
                <Input
                  type="number"
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Due Date</label>
                <Input
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Late Surcharge ({currency})</label>
                <Input
                  type="number"
                  value={editLateFee}
                  onChange={(e) => setEditLateFee(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditStructureModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Student Fee Modal */}
      <Dialog open={isEditStudentFeeModalOpen} onOpenChange={setIsEditStudentFeeModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle>Edit Student Invoice</DialogTitle>
          </DialogHeader>
          {editingStudentFee && (
            <form onSubmit={handleSaveEditStudentFee} className="space-y-4">
              <div className="p-3 bg-muted/40 rounded-xl text-xs space-y-1">
                <div>
                  <span className="text-muted-foreground">Student:</span>{' '}
                  <span className="font-semibold text-foreground">{editingStudentFee.student?.full_name}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Already Paid:</span>{' '}
                  <span className="font-semibold text-emerald-600">{currency}{editingStudentFee.paid}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Gross Amount ({currency}) *</label>
                  <Input
                    type="number"
                    required
                    value={editFeeAmount}
                    onChange={(e) => setEditFeeAmount(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground">Discount ({currency})</label>
                  <Input
                    type="number"
                    value={editFeeDiscount}
                    onChange={(e) => setEditFeeDiscount(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground">Due Date</label>
                  <Input
                    type="date"
                    value={editFeeDueDate}
                    onChange={(e) => setEditFeeDueDate(e.target.value)}
                    className="mt-1"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground">Invoice Status</label>
                  <select
                    value={editFeeStatus}
                    onChange={(e) => setEditFeeStatus(e.target.value as StudentFee['status'])}
                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="pending">Pending</option>
                    <option value="partially_paid">Partially Paid</option>
                    <option value="paid">Paid</option>
                    <option value="overdue">Overdue</option>
                  </select>
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditStudentFeeModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Update Invoice</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Custom Student Fee Modal */}
      <Dialog open={isAddStudentFeeModalOpen} onOpenChange={setIsAddStudentFeeModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle>Create Custom Student Invoice</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCustomStudentFee} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Student *</label>
              <select
                value={customStudentId}
                onChange={(e) => setCustomStudentId(e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.admission_number} - {s.current_enrollment?.class?.name || 'Class'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Fee Structure Reference</label>
              <select
                value={customFeeStructureId}
                onChange={(e) => {
                  setCustomFeeStructureId(e.target.value);
                  const found = structures.find((s) => s.id === e.target.value);
                  if (found) setCustomAmount(String(found.amount));
                }}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {structures.map((s) => {
                  const cat = categories.find((c) => c.id === s.fee_category_id);
                  const cls = classes.find((c) => c.id === s.class_id);
                  return (
                    <option key={s.id} value={s.id}>
                      {cls?.name || 'Class'} - {cat?.name || 'Fee'} ({currency}{s.amount})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Amount ({currency}) *</label>
                <Input
                  type="number"
                  required
                  placeholder="e.g. 12000"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Discount ({currency})</label>
                <Input
                  type="number"
                  value={customDiscount}
                  onChange={(e) => setCustomDiscount(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Due Date</label>
              <Input
                type="date"
                value={customDueDate}
                onChange={(e) => setCustomDueDate(e.target.value)}
                className="mt-1"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddStudentFeeModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Invoice</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Fee Category Modal */}
      <Dialog open={isAddCategoryModalOpen} onOpenChange={setIsAddCategoryModalOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle>Add Fee Category</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateFeeCategory} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Category Name *</label>
              <Input
                required
                placeholder="e.g. Computer Science Lab Fee"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Description</label>
              <Input
                placeholder="e.g. Annual equipment and software license fee"
                value={newCategoryDescription}
                onChange={(e) => setNewCategoryDescription(e.target.value)}
                className="mt-1"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddCategoryModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create Category</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Fee Structure Confirmation Dialog */}
      <ConfirmDialog
        open={!!structureToDelete}
        onOpenChange={(open) => !open && setStructureToDelete(null)}
        title="Delete Fee Structure?"
        description="Are you sure you want to delete this class fee structure? Existing student invoices will not be deleted."
        confirmLabel="Delete Structure"
        variant="destructive"
        onConfirm={handleConfirmDeleteStructure}
      />

      {/* Delete Student Fee Confirmation Dialog */}
      <ConfirmDialog
        open={!!studentFeeToDelete}
        onOpenChange={(open) => !open && setStudentFeeToDelete(null)}
        title="Delete Student Invoice?"
        description={`Are you sure you want to delete this invoice for ${studentFeeToDelete?.student?.full_name || 'student'}? This action cannot be undone.`}
        confirmLabel="Delete Invoice"
        variant="destructive"
        onConfirm={handleConfirmDeleteStudentFee}
      />
    </div>
  );
}
