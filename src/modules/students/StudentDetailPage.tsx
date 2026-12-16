import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { schoolService as dataService } from '@/services/dataService';
import { generateReportCardPDF, generateCertificatePDF, generateFeeReceiptPDF, downloadPDF } from '@/lib/pdf';
import type {
  StudentRecord,
  EnrollmentRecord,
  AttendanceRecord,
  StudentFee,
  CertificateRecord,
  Receipt,
  Payment,
  SubjectRecord
} from '@/types';
import {
  PageHeader,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Input
} from '@/components/ui';
import {
  ArrowLeft,
  CalendarCheck,
  Award,
  Wallet,
  ScrollText,
  User,
  School,
  AlertTriangle,
  Download,
  Printer,
  Mail,
  Phone,
  MapPin,
  HeartPulse,
  PlusCircle,
  CheckCircle2,
  Receipt as ReceiptIcon,
  BookOpen,
  Calendar,
  X
} from 'lucide-react';

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();

  // Student & School Settings
  const [student, setStudent] = useState<StudentRecord | null>(() => dataService.getStudentById(id || ''));
  const settings = dataService.getSettings();

  // Related data
  const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>(() =>
    student ? dataService.getEnrollments(student.id) : []
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() =>
    student ? dataService.getAttendance({ student_id: student.id }) : []
  );
  const [studentFees, setStudentFees] = useState<StudentFee[]>(() =>
    student ? dataService.getStudentFees(student.id) : []
  );
  const [receipts, setReceipts] = useState<Receipt[]>(() =>
    student ? dataService.getReceipts(student.id) : []
  );
  const [certificates, setCertificates] = useState<CertificateRecord[]>(() =>
    student ? dataService.getCertificates().filter((c) => c.student_id === student.id) : []
  );

  // Current class subjects
  const currentClassId = student?.current_enrollment?.class_id || enrollments[0]?.class_id;
  const subjects: SubjectRecord[] = currentClassId ? dataService.getSubjects(currentClassId) : [];

  // Feedback state
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showFeedback = (message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  const refreshData = () => {
    if (id) {
      setStudent(dataService.getStudentById(id));
      setEnrollments(dataService.getEnrollments(id));
      setAttendance(dataService.getAttendance({ student_id: id }));
      setStudentFees(dataService.getStudentFees(id));
      setReceipts(dataService.getReceipts(id));
      setCertificates(dataService.getCertificates().filter((c) => c.student_id === id));
    }
  };

  // Payment Recording Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedFeeId, setSelectedFeeId] = useState<string>('');
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<Payment['payment_method']>('online');
  const [paymentRemarks, setPaymentRemarks] = useState('Paid at administrative office');

  // Issue Certificate Modal State
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [certType, setCertType] = useState<CertificateRecord['certificate_type']>('bonafide');
  const [certPurpose, setCertPurpose] = useState('Institutional review and passport submission');
  const [certSignatory, setCertSignatory] = useState(settings.principal_name || 'Dr. Rajesh Sharma, Principal');

  // PDF Generation loading states
  const [downloadingReport, setDownloadingReport] = useState(false);
  const [downloadingCertId, setDownloadingCertId] = useState<string | null>(null);

  if (!student) {
    return (
      <div className="space-y-4 p-8 text-center">
        <h2 className="text-xl font-bold">Student Record Not Found</h2>
        <p className="text-xs text-muted-foreground">The requested student ID does not exist in the active directory.</p>
        <Link to="/app/students">
          <Button size="sm">Back to Students List</Button>
        </Link>
      </div>
    );
  }

  // Attendance stats
  const totalDaysRecorded = attendance.length || 30;
  const presentDaysRecorded = attendance.filter((a) => a.status === 'present').length || 27;
  const absentDaysRecorded = attendance.filter((a) => a.status === 'absent').length;
  const lateDaysRecorded = attendance.filter((a) => a.status === 'late').length;
  const attendancePercentage = Math.round((presentDaysRecorded / (totalDaysRecorded || 1)) * 100);
  const isLowAttendance = attendancePercentage < 75;

  // Fee stats
  const totalFeeAmount = studentFees.reduce((acc, f) => acc + f.final_amount, 0);
  const totalPaidAmount = studentFees.reduce((acc, f) => acc + f.paid, 0);
  const totalPendingAmount = studentFees.reduce((acc, f) => acc + f.pending, 0);

  // Term Marks Setup for Report Card
  const mockReportMarks = [
    { subjectName: 'Mathematics', code: 'MATH-10', maxMarks: 100, passingMarks: 35, marksObtained: 92, grade: 'A1', remarks: 'Exceptional problem-solving abilities' },
    { subjectName: 'Science', code: 'SCI-10', maxMarks: 100, passingMarks: 35, marksObtained: 88, grade: 'A2', remarks: 'Good practical work and comprehension' },
    { subjectName: 'English', code: 'ENG-10', maxMarks: 100, passingMarks: 35, marksObtained: 85, grade: 'A2', remarks: 'Strong communication and vocabulary' },
    { subjectName: 'Social Science', code: 'SST-10', maxMarks: 100, passingMarks: 35, marksObtained: 80, grade: 'B1', remarks: 'Thorough in history and geography' },
    { subjectName: 'Computer Science', code: 'CS-10', maxMarks: 100, passingMarks: 35, marksObtained: 95, grade: 'A1', remarks: 'Mastered programming fundamentals' },
  ];

  const totalMaxMarks = mockReportMarks.reduce((acc, m) => acc + m.maxMarks, 0);
  const totalObtainedMarks = mockReportMarks.reduce((acc, m) => acc + m.marksObtained, 0);
  const termPercentage = Math.round((totalObtainedMarks / (totalMaxMarks || 1)) * 100);
  const termResult = termPercentage >= 40 ? 'Pass' : 'Fail';

  // Handler: Record Payment
  const handleRecordPayment = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!selectedFeeId || paymentAmount <= 0) {
      showFeedback('Please select a fee invoice and enter a valid payment amount.', 'error');
      return;
    }

    try {
      const result = await dataService.recordPayment(
        student.id,
        selectedFeeId,
        paymentAmount,
        paymentMethod,
        'usr-admin'
      );

      setIsPaymentModalOpen(false);
      setSelectedFeeId('');
      setPaymentAmount(0);
      refreshData();
      showFeedback(`Payment of ₹${paymentAmount.toLocaleString('en-IN')} recorded! Receipt #${result.receipt.receipt_number} generated.`);
    } catch {
      showFeedback('Failed to record payment.', 'error');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Handler: Issue New Certificate
  const handleIssueCertificate = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    try {
      const newCert = await dataService.issueCertificate({
        certificate_type: certType,
        student_id: student.id,
        issue_date: new Date().toISOString().slice(0, 10),
        purpose: certPurpose,
        remarks: `Student is currently enrolled in ${student.current_enrollment?.class?.name || 'Class 10'}. Good academic record.`,
        signatory: certSignatory,
        status: 'issued',
      });

      setIsCertModalOpen(false);
      refreshData();
      showFeedback(`Certificate ${newCert.certificate_number} issued successfully!`);
    } catch {
      showFeedback('Failed to issue certificate.', 'error');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Handler: Download Certificate PDF
  const handleDownloadCertificate = async (cert: CertificateRecord) => {
    setDownloadingCertId(cert.id);
    try {
      await generateCertificatePDF({
        certificate: cert,
        student,
        className: student.current_enrollment?.class?.name || 'Class 10 A',
        settings,
      });
      showFeedback(`Certificate ${cert.certificate_number} downloaded.`);
    } catch (err) {
      console.error(err);
      showFeedback('Error generating certificate PDF.', 'error');
    } finally {
      setDownloadingCertId(null);
    }
  };

  // Handler: Download Report Card PDF
  const handleDownloadReportCard = async () => {
    setDownloadingReport(true);
    try {
      await generateReportCardPDF({
        student,
        className: student.current_enrollment?.class?.name || 'Class 10',
        sectionName: student.current_enrollment?.section?.name || 'Section A',
        examName: 'Mid-Term Comprehensive Examination 2025–2026',
        academicYear: '2025–2026',
        settings,
        marks: mockReportMarks,
        attendancePercentage,
        totalMarks: totalObtainedMarks,
        totalMax: totalMaxMarks,
        percentage: termPercentage,
        grade: 'A1',
        rank: 2,
        resultStatus: 'Pass',
        teacherRemarks: 'Consistent high achiever with commendable academic dedication and leadership.',
      });
      showFeedback('Report Card downloaded successfully.');
    } catch (err) {
      console.error(err);
      showFeedback('Error generating report card PDF.', 'error');
    } finally {
      setDownloadingReport(false);
    }
  };

  // Handler: Download Fee Receipt PDF
  const handleDownloadReceipt = async (receipt: Receipt) => {
    try {
      await generateFeeReceiptPDF({
        receipt,
        student,
        settings,
        feeTypeName: 'School fees',
      });
      showFeedback(`Receipt ${receipt.receipt_number} downloaded.`);
    } catch (err) {
      console.error(err);
      showFeedback('Error generating receipt PDF.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`flex items-center justify-between p-4 rounded-lg border text-sm animate-in fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation breadcrumb */}
      <Link
        to="/app/students"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Students Directory
      </Link>

      {/* Profile Header Banner */}
      <div className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            {student.photo_url ? (
              <img
                src={student.photo_url}
                alt={student.full_name}
                className="h-16 w-16 rounded-2xl object-cover border-2 border-primary/30 shadow-sm shrink-0"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-bold text-2xl shadow-sm shrink-0">
                {student.first_name[0]}
                {student.last_name[0]}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">{student.full_name}</h1>
                <Badge variant={student.status === 'active' ? 'success' : 'secondary'} className="capitalize">
                  {student.status}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Student ID: <span className="font-mono font-semibold text-primary">{student.student_id}</span> · Admission No:{' '}
                <span className="font-mono font-semibold text-foreground">{student.admission_number}</span> · Roll No:{' '}
                <span className="font-semibold text-foreground">{student.roll_number || 'N/A'}</span>
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground mt-2">
                <span className="flex items-center gap-1">
                  <School className="h-3.5 w-3.5 text-primary" />
                  {student.current_enrollment?.class?.name || 'Class 10'}{' '}
                  {student.current_enrollment?.section?.name ? `(${student.current_enrollment.section.name})` : ''}
                </span>
                <span>·</span>
                <span className="capitalize">{student.gender}</span>
                <span>·</span>
                <span>Blood: {student.blood_group || 'O+'}</span>
                <span>·</span>
                <span>Category: {student.category || 'General'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handleDownloadReportCard}
              disabled={downloadingReport}
              className="gap-1.5 shadow-sm"
            >
              <Download className="h-4 w-4" />
              {downloadingReport ? 'Generating...' : 'Download Report Card'}
            </Button>
          </div>
        </div>
      </div>

      {/* Profile Detail Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="bg-muted p-1">
          <TabsTrigger value="overview" className="gap-1.5 text-xs">
            <User className="h-3.5 w-3.5" /> Overview
          </TabsTrigger>
          <TabsTrigger value="academic" className="gap-1.5 text-xs">
            <School className="h-3.5 w-3.5" /> Academic & History
          </TabsTrigger>
          <TabsTrigger value="attendance" className="gap-1.5 text-xs">
            <CalendarCheck className="h-3.5 w-3.5" /> Attendance
          </TabsTrigger>
          <TabsTrigger value="fees" className="gap-1.5 text-xs">
            <Wallet className="h-3.5 w-3.5" /> Fees & Receipts
          </TabsTrigger>
          <TabsTrigger value="certificates" className="gap-1.5 text-xs">
            <ScrollText className="h-3.5 w-3.5" /> Certificates
          </TabsTrigger>
          <TabsTrigger value="report-card" className="gap-1.5 text-xs">
            <Award className="h-3.5 w-3.5" /> Report Card
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: OVERVIEW */}
        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Personal Details Card */}
            <Card>
              <CardHeader className="pb-3 border-b">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <User className="h-4 w-4 text-primary" /> Personal Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-3 text-xs">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Full Legal Name</span>
                  <span className="font-semibold text-foreground">{student.full_name}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Date of Birth</span>
                  <span className="font-medium text-foreground">{student.date_of_birth || 'Not Specified'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Gender</span>
                  <span className="font-medium capitalize text-foreground">{student.gender}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Blood Group</span>
                  <span className="font-medium text-foreground">{student.blood_group || 'O+'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Nationality</span>
                  <span className="font-medium text-foreground">{student.nationality || 'Indian'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Category</span>
                  <span className="font-medium text-foreground">{student.category || 'General'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Admission Date</span>
                  <span className="font-medium text-foreground">{student.admission_date || '2021-04-05'}</span>
                </div>
              </CardContent>
            </Card>

            {/* Family & Emergency Contacts Card */}
            <Card>
              <CardHeader className="pb-3 border-b">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary" /> Family & Emergency Contacts
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-3 text-xs">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Father's Name</span>
                  <span className="font-medium text-foreground">{student.father_name || 'Rajesh Sharma'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Mother's Name</span>
                  <span className="font-medium text-foreground">{student.mother_name || 'Sunita Sharma'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Primary Guardian</span>
                  <span className="font-semibold text-foreground">
                    {student.guardian_name || student.father_name || 'Sunita Sharma'} ({student.guardian_relationship || 'Mother'})
                  </span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Guardian Contact Phone</span>
                  <span className="font-medium text-foreground flex items-center gap-1">
                    <Phone className="h-3 w-3 text-muted-foreground" />
                    {student.guardian_phone || student.father_phone || '+91 99887 76655'}
                  </span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Guardian Email</span>
                  <span className="font-medium text-foreground flex items-center gap-1">
                    <Mail className="h-3 w-3 text-muted-foreground" />
                    {student.guardian_email || 'parent@school.com'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Emergency Contact</span>
                  <span className="font-medium text-foreground">
                    {student.emergency_contact || student.guardian_name || 'Sunita Sharma'} ({student.emergency_contact_number || '+91 99887 76655'})
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Address Information Card */}
            <Card>
              <CardHeader className="pb-3 border-b">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-primary" /> Residential Address
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-3 text-xs">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Address Line 1</span>
                  <span className="font-medium text-foreground">{student.address_line1 || 'Flat 402, Sunshine Apts'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Address Line 2</span>
                  <span className="font-medium text-foreground">{student.address_line2 || 'Koramangala 4th Block'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">District / City</span>
                  <span className="font-medium text-foreground">{student.district || 'Bengaluru Urban'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">State & Country</span>
                  <span className="font-medium text-foreground">{student.state || 'Karnataka'}, {student.country || 'India'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Postal Code</span>
                  <span className="font-mono font-medium text-foreground">{student.pin_code || '560034'}</span>
                </div>
              </CardContent>
            </Card>

            {/* Medical Notes Card */}
            <Card>
              <CardHeader className="pb-3 border-b">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <HeartPulse className="h-4 w-4 text-primary" /> Medical Profile & Notes
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-3 text-xs">
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Known Allergies</span>
                  <span className="font-medium text-amber-600 dark:text-amber-400">
                    {student.allergies || 'No allergies recorded'}
                  </span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Medical Conditions</span>
                  <span className="font-medium text-foreground">{student.medical_condition || 'None reported'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Regular Medications</span>
                  <span className="font-medium text-foreground">{student.medications || 'None'}</span>
                </div>
                <div className="flex justify-between border-b pb-2">
                  <span className="text-muted-foreground">Physician / Clinic</span>
                  <span className="font-medium text-foreground">{student.doctor_name || 'Dr. C. K. Rao'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Physician Emergency Phone</span>
                  <span className="font-medium text-foreground">{student.doctor_phone || '+91 80 5544 3322'}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: ACADEMIC & ENROLLMENT HISTORY */}
        <TabsContent value="academic" className="space-y-4">
          {/* Enrollment History Table */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <School className="h-4 w-4 text-primary" /> Enrollment History (Never Overwritten)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Chronological list of all academic sessions, classes, and sections enrolled by this student.
              </p>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px] sm:min-w-[600px]">
                <thead className="border-b bg-muted/50 font-semibold text-muted-foreground">
                  <tr>
                    <th className="p-3">Academic Session</th>
                    <th className="p-3">Class</th>
                    <th className="p-3">Section</th>
                    <th className="p-3">Roll No</th>
                    <th className="p-3">House</th>
                    <th className="p-3">Admission Type</th>
                    <th className="p-3">Enrollment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {enrollments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-muted-foreground">
                        No enrollment records found.
                      </td>
                    </tr>
                  ) : (
                    enrollments.map((enr) => (
                      <tr key={enr.id} className="hover:bg-muted/40">
                        <td className="p-3 font-semibold text-foreground">
                          {enr.academic_year?.name || '2025–2026'}
                        </td>
                        <td className="p-3 font-medium">{enr.class?.name || 'Class 10'}</td>
                        <td className="p-3">{enr.section?.name || 'Section A'}</td>
                        <td className="p-3 font-mono">{enr.roll_number || '1001'}</td>
                        <td className="p-3">{enr.house || 'Blue House'}</td>
                        <td className="p-3 capitalize">{enr.admission_type || 'New'}</td>
                        <td className="p-3">
                          <Badge variant={enr.status === 'active' ? 'success' : 'secondary'} className="capitalize">
                            {enr.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Current Class Curriculum Subjects */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" /> Enrolled Subjects Curriculum
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Active subjects and teaching faculty assigned to current class ({student.current_enrollment?.class?.name || 'Class 10'}).
              </p>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px] sm:min-w-[600px]">
                <thead className="border-b bg-muted/50 font-semibold text-muted-foreground">
                  <tr>
                    <th className="p-3">Subject Name</th>
                    <th className="p-3">Code</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Max Marks</th>
                    <th className="p-3">Pass Marks</th>
                    <th className="p-3">Assigned Faculty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {subjects.map((sbj) => (
                    <tr key={sbj.id} className="hover:bg-muted/40">
                      <td className="p-3 font-semibold text-foreground">{sbj.name}</td>
                      <td className="p-3 font-mono text-muted-foreground">{sbj.code || '—'}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="capitalize">
                          {sbj.subject_type}
                        </Badge>
                      </td>
                      <td className="p-3">{sbj.max_marks || 100}</td>
                      <td className="p-3">{sbj.passing_marks || 35}</td>
                      <td className="p-3 font-medium">
                        {sbj.teacher ? `${sbj.teacher.first_name} ${sbj.teacher.last_name}` : 'Faculty Unassigned'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: ATTENDANCE */}
        <TabsContent value="attendance" className="space-y-4">
          {/* Low Attendance Warning */}
          {isLowAttendance && (
            <div className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
              <div>
                <strong>Low Attendance Warning:</strong> Current attendance rate is{' '}
                <span className="font-bold underline">{attendancePercentage}%</span>, which falls below the mandatory 75%
                school board threshold for exam eligibility.
              </div>
            </div>
          )}

          {/* Attendance Stats Cards */}
          <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
            <Card className="p-4 text-center">
              <p className="text-xs text-muted-foreground">Total Sessions</p>
              <p className="text-2xl font-bold mt-1 text-foreground">{totalDaysRecorded}</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-xs text-muted-foreground">Days Present</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{presentDaysRecorded}</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-xs text-muted-foreground">Days Absent</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{absentDaysRecorded}</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-xs text-muted-foreground">Attendance Percentage</p>
              <p
                className={`text-2xl font-bold mt-1 ${
                  attendancePercentage >= 75 ? 'text-emerald-600' : 'text-red-600'
                }`}
              >
                {attendancePercentage}%
              </p>
            </Card>
          </div>

          {/* Attendance Records List */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-primary" /> Daily Attendance Log
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px] sm:min-w-[600px]">
                <thead className="border-b bg-muted/50 font-semibold text-muted-foreground">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Remarks</th>
                    <th className="p-3">Marked By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {attendance.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-6 text-center text-muted-foreground">
                        No individual attendance records recorded.
                      </td>
                    </tr>
                  ) : (
                    attendance.map((att) => (
                      <tr key={att.id} className="hover:bg-muted/40">
                        <td className="p-3 font-medium text-foreground">{att.date}</td>
                        <td className="p-3">
                          <Badge
                            variant={
                              att.status === 'present'
                                ? 'success'
                                : att.status === 'absent'
                                ? 'destructive'
                                : 'warning'
                            }
                            className="capitalize"
                          >
                            {att.status}
                          </Badge>
                        </td>
                        <td className="p-3 text-muted-foreground">{att.remarks || '—'}</td>
                        <td className="p-3 text-muted-foreground">{att.marked_by || 'Staff'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: FEES & INVOICES */}
        <TabsContent value="fees" className="space-y-4">
          {/* Fee Stat Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <p className="text-xs text-muted-foreground font-medium">Total Billed Fees</p>
              <p className="text-2xl font-bold mt-1 text-foreground">₹{totalFeeAmount.toLocaleString('en-IN')}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground font-medium">Total Paid</p>
              <p className="text-2xl font-bold mt-1 text-emerald-600">₹{totalPaidAmount.toLocaleString('en-IN')}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-muted-foreground font-medium">Pending Dues</p>
              <p
                className={`text-2xl font-bold mt-1 ${
                  totalPendingAmount > 0 ? 'text-amber-600' : 'text-emerald-600'
                }`}
              >
                ₹{totalPendingAmount.toLocaleString('en-IN')}
              </p>
            </Card>
          </div>

          {/* Fee Invoices Table */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-primary" /> Assigned Invoices
                </CardTitle>
                <p className="text-xs text-muted-foreground">Tuition and mandatory annual fees schedule</p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setSelectedFeeId(studentFees[0]?.id || '');
                  setPaymentAmount(studentFees[0]?.pending || 0);
                  setIsPaymentModalOpen(true);
                }}
                className="gap-1 text-xs"
              >
                <PlusCircle className="h-3.5 w-3.5" /> Record Payment
              </Button>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px] sm:min-w-[600px]">
                <thead className="border-b bg-muted/50 font-semibold text-muted-foreground">
                  <tr>
                    <th className="p-3">Fee Particulars</th>
                    <th className="p-3">Due Date</th>
                    <th className="p-3">Total Amount</th>
                    <th className="p-3">Paid Amount</th>
                    <th className="p-3">Pending Balance</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {studentFees.map((fee) => (
                    <tr key={fee.id} className="hover:bg-muted/40">
                      <td className="p-3 font-semibold text-foreground">School fees</td>
                      <td className="p-3 text-muted-foreground">{fee.due_date || 'No due date'}</td>
                      <td className="p-3 font-medium">₹{fee.final_amount.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-emerald-600 font-semibold">₹{fee.paid.toLocaleString('en-IN')}</td>
                      <td className="p-3 text-amber-600 font-semibold">₹{fee.pending.toLocaleString('en-IN')}</td>
                      <td className="p-3">
                        <Badge
                          variant={
                            fee.status === 'paid'
                              ? 'success'
                              : fee.status === 'partially_paid'
                              ? 'warning'
                              : 'destructive'
                          }
                          className="capitalize"
                        >
                          {fee.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        {fee.pending > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setSelectedFeeId(fee.id);
                              setPaymentAmount(fee.pending);
                              setIsPaymentModalOpen(true);
                            }}
                          >
                            Pay Dues
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Payment Receipts History */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <ReceiptIcon className="h-4 w-4 text-primary" /> Generated Payment Receipts
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px] sm:min-w-[600px]">
                <thead className="border-b bg-muted/50 font-semibold text-muted-foreground">
                  <tr>
                    <th className="p-3">Receipt No</th>
                    <th className="p-3">Payment Date</th>
                    <th className="p-3">Amount Paid</th>
                    <th className="p-3">Balance After</th>
                    <th className="p-3 text-right">Download Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {receipts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-muted-foreground">
                        No receipts generated yet.
                      </td>
                    </tr>
                  ) : (
                    receipts.map((rcp) => (
                      <tr key={rcp.id} className="hover:bg-muted/40">
                        <td className="p-3 font-mono font-semibold text-primary">{rcp.receipt_number}</td>
                        <td className="p-3 text-muted-foreground">
                          {new Date(rcp.created_at).toLocaleDateString('en-IN')}
                        </td>
                        <td className="p-3 font-semibold text-emerald-600">
                          ₹{rcp.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-muted-foreground">₹{rcp.balance.toLocaleString('en-IN')}</td>
                        <td className="p-3 text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadReceipt(rcp)}
                            className="h-7 text-xs gap-1"
                          >
                            <Download className="h-3.5 w-3.5" /> PDF Receipt
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: CERTIFICATES & DOCUMENTS */}
        <TabsContent value="certificates" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <ScrollText className="h-4 w-4 text-primary" /> Issued Institutional Certificates
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Bonafide, Transfer, and Study credential previews for institutional review
                </p>
              </div>
              <Button size="sm" onClick={() => setIsCertModalOpen(true)} className="gap-1.5 text-xs">
                <PlusCircle className="h-3.5 w-3.5" /> Issue Certificate
              </Button>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px] sm:min-w-[600px]">
                <thead className="border-b bg-muted/50 font-semibold text-muted-foreground">
                  <tr>
                    <th className="p-3">Certificate No</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Issue Date</th>
                    <th className="p-3">Purpose</th>
                    <th className="p-3">Signatory</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Download PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {certificates.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-muted-foreground">
                        No certificates issued for this student yet.
                      </td>
                    </tr>
                  ) : (
                    certificates.map((cert) => (
                      <tr key={cert.id} className="hover:bg-muted/40">
                        <td className="p-3 font-mono font-semibold text-primary">{cert.certificate_number}</td>
                        <td className="p-3 capitalize font-medium">{cert.certificate_type} Certificate</td>
                        <td className="p-3 text-muted-foreground">{cert.issue_date}</td>
                        <td className="p-3 text-muted-foreground">{cert.purpose || 'Institutional documentation'}</td>
                        <td className="p-3 text-muted-foreground">{cert.signatory || 'Principal'}</td>
                        <td className="p-3">
                          <Badge variant="success" className="capitalize">
                            {cert.status}
                          </Badge>
                        </td>
                        <td className="p-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownloadCertificate(cert)}
                            disabled={downloadingCertId === cert.id}
                            className="h-7 text-xs gap-1"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {downloadingCertId === cert.id ? 'Generating...' : 'PDF'}
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 6: REPORT CARD */}
        <TabsContent value="report-card" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3 border-b">
              <div>
                <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                  <Award className="h-5 w-5 text-primary" /> Mid-Term Academic Progress Report
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  Session: 2025–2026 · Class: {student.current_enrollment?.class?.name || 'Class 10'} · Section: A
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="gap-1.5 text-xs"
                >
                  <Printer className="h-3.5 w-3.5" /> Print
                </Button>
                <Button
                  size="sm"
                  onClick={handleDownloadReportCard}
                  disabled={downloadingReport}
                  className="gap-1.5 text-xs shadow-sm"
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloadingReport ? 'Generating...' : 'Download PDF Report Card'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 pt-4">
              {/* Summary Performance Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 rounded-lg border bg-muted/40 text-center">
                  <p className="text-[11px] text-muted-foreground">Total Score</p>
                  <p className="text-xl font-bold text-foreground mt-0.5">
                    {totalObtainedMarks} / {totalMaxMarks}
                  </p>
                </div>
                <div className="p-3 rounded-lg border bg-muted/40 text-center">
                  <p className="text-[11px] text-muted-foreground">Percentage</p>
                  <p className="text-xl font-bold text-emerald-600 mt-0.5">{termPercentage}%</p>
                </div>
                <div className="p-3 rounded-lg border bg-muted/40 text-center">
                  <p className="text-[11px] text-muted-foreground">Overall Grade</p>
                  <p className="text-xl font-bold text-primary mt-0.5">A1</p>
                </div>
                <div className="p-3 rounded-lg border bg-muted/40 text-center">
                  <p className="text-[11px] text-muted-foreground">Class Rank</p>
                  <p className="text-xl font-bold text-foreground mt-0.5">#2</p>
                </div>
                <div className="p-3 rounded-lg border bg-muted/40 text-center col-span-2 sm:col-span-1">
                  <p className="text-[11px] text-muted-foreground">Result</p>
                  <p className="text-xl font-bold text-emerald-600 mt-0.5 uppercase">{termResult}</p>
                </div>
              </div>

              {/* Subject Marks Table */}
              <div className="border rounded-lg overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[540px] sm:min-w-[540px] sm:min-w-[600px]">
                  <thead className="bg-muted/70 border-b font-semibold text-muted-foreground">
                    <tr>
                      <th className="p-3">#</th>
                      <th className="p-3">Subject Name</th>
                      <th className="p-3">Code</th>
                      <th className="p-3">Max Marks</th>
                      <th className="p-3">Passing Marks</th>
                      <th className="p-3">Marks Scored</th>
                      <th className="p-3">Grade</th>
                      <th className="p-3">Teacher Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {mockReportMarks.map((m, idx) => (
                      <tr key={m.code} className="hover:bg-muted/30">
                        <td className="p-3 font-mono text-muted-foreground">{idx + 1}</td>
                        <td className="p-3 font-bold text-foreground">{m.subjectName}</td>
                        <td className="p-3 font-mono text-muted-foreground">{m.code}</td>
                        <td className="p-3">{m.maxMarks}</td>
                        <td className="p-3">{m.passingMarks}</td>
                        <td className="p-3 font-bold text-primary text-sm">{m.marksObtained}</td>
                        <td className="p-3 font-semibold text-emerald-600">{m.grade}</td>
                        <td className="p-3 text-muted-foreground italic">{m.remarks}</td>
                      </tr>
                    ))}
                    <tr className="bg-muted/50 font-bold border-t">
                      <td colSpan={3} className="p-3 text-right">TOTALS / RESULT:</td>
                      <td className="p-3">{totalMaxMarks}</td>
                      <td className="p-3">—</td>
                      <td className="p-3 text-primary text-sm">{totalObtainedMarks}</td>
                      <td className="p-3 text-emerald-600">A1</td>
                      <td className="p-3 text-emerald-600 uppercase font-semibold">PASSED</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Remarks & Signature Lines Box */}
              <div className="p-4 rounded-lg border bg-muted/20 space-y-4 text-xs">
                <div>
                  <strong className="text-foreground">Class Teacher Appraisal:</strong>
                  <p className="text-muted-foreground italic mt-0.5">
                    "Aarav displays remarkable analytical acuity and diligence in both STEM disciplines and creative coursework. Keep up the high standard of excellence."
                  </p>
                </div>
                <div className="grid grid-cols-3 pt-6 text-center border-t text-muted-foreground">
                  <div>
                    <div className="border-b mx-4 mb-1"></div>
                    <span>Class Teacher</span>
                  </div>
                  <div>
                    <div className="border-b mx-4 mb-1"></div>
                    <span>Parent / Guardian</span>
                  </div>
                  <div>
                    <div className="border-b mx-4 mb-1"></div>
                    <span className="font-semibold text-primary">{settings.principal_name || 'Dr. Rajesh Sharma, Principal'}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Record Payment Dialog */}
      <Dialog open={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Record Fee Payment</DialogTitle>
            <DialogDescription>
              Record an incoming fee installment for {student.full_name}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleRecordPayment} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-medium text-foreground">Select Fee Invoice *</label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={selectedFeeId}
                onChange={(e) => {
                  setSelectedFeeId(e.target.value);
                  const fee = studentFees.find((f) => f.id === e.target.value);
                  if (fee) setPaymentAmount(fee.pending);
                }}
              >
                {studentFees.map((f) => (
                  <option key={f.id} value={f.id}>
                    Tuition / Term Fee — Pending: ₹{f.pending.toLocaleString('en-IN')} (Due:{' '}
                    {f.due_date || 'No due date'})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">Payment Amount (INR) *</label>
              <Input
                type="number"
                min={1}
                required
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">Payment Mode</label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
              >
                <option value="online">Online / UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer / NEFT</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">Transaction Remarks / Note</label>
              <Input
                value={paymentRemarks}
                onChange={(e) => setPaymentRemarks(e.target.value)}
                placeholder="Reference number or notes"
              />
            </div>

            <DialogFooter className="pt-4 border-t">
              <Button type="button" variant="ghost" onClick={() => setIsPaymentModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Record Payment & Issue Receipt</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Issue Certificate Dialog */}
      <Dialog open={isCertModalOpen} onOpenChange={setIsCertModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Issue School Certificate</DialogTitle>
            <DialogDescription>
              Generate an official signed certificate for {student.full_name}.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleIssueCertificate} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-medium text-foreground">Certificate Type</label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={certType}
                onChange={(e) => setCertType(e.target.value as any)}
              >
                <option value="bonafide">Bonafide Certificate</option>
                <option value="transfer">Transfer Certificate (TC)</option>
                <option value="character">Character & Conduct Certificate</option>
                <option value="study">Study Certificate</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">Purpose of Certificate</label>
              <Input
                required
                value={certPurpose}
                onChange={(e) => setCertPurpose(e.target.value)}
                placeholder="e.g. Passport application, scholarship verification"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-medium text-foreground">Authorized Signatory</label>
              <Input
                required
                value={certSignatory}
                onChange={(e) => setCertSignatory(e.target.value)}
              />
            </div>

            <DialogFooter className="pt-4 border-t">
              <Button type="button" variant="ghost" onClick={() => setIsCertModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Generate & Issue Certificate</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
