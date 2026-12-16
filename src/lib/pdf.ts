import { isSupabaseConfigured } from '@/lib/supabase';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { StudentRecord, Receipt, Payment, StudentFee, SchoolSettings, CertificateRecord } from '@/types';

/**
 * Trigger download of Uint8Array as PDF file in the browser
 */
export function downloadPDF(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const triggerBrowserDownload = downloadPDF;

export interface FeeReceiptPDFProps {
  receipt: Receipt;
  student: StudentRecord;
  fee?: StudentFee;
  feeTypeName?: string;
  payment?: Payment;
  settings?: SchoolSettings;
}

/**
 * Generate a receipt preview PDF. Do not treat browser-local data as a
 * verified financial record; server-side issuance is required for production.
 */
export async function generateFeeReceiptPDF({
  receipt,
  student,
  fee,
  feeTypeName,
  payment,
  settings,
}: FeeReceiptPDFProps): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const primaryColor = rgb(0.12, 0.25, 0.69); // Dark blue
  const darkGray = rgb(0.2, 0.2, 0.2);
  const lightGray = rgb(0.6, 0.6, 0.6);
  const tableHeaderBg = rgb(0.93, 0.95, 0.98);

  const schoolName = settings?.name || 'School';
  const schoolAddress = settings?.address || '123 Education Boulevard, Tech City, Bengaluru';
  const schoolContact = `Phone: ${settings?.phone || '+91 80 2345 6789'} | Email: ${settings?.email || 'contact@sunriseacademy.edu'}`;
  const affiliation = settings?.affiliation_number ? `Affiliation No: ${settings.affiliation_number}` : (settings?.board ? `Board: ${settings.board}` : '');

  // Outer decorative border
  page.drawRectangle({
    x: 20,
    y: 20,
    width: width - 40,
    height: height - 40,
    borderColor: primaryColor,
    borderWidth: 2,
  });

  // Header banner background
  page.drawRectangle({
    x: 25,
    y: height - 130,
    width: width - 50,
    height: 100,
    color: tableHeaderBg,
  });

  // School Header
  const nameWidth = boldFont.widthOfTextAtSize(schoolName.toUpperCase(), 18);
  page.drawText(schoolName.toUpperCase(), {
    x: (width - nameWidth) / 2,
    y: height - 60,
    size: 18,
    font: boldFont,
    color: primaryColor,
  });

  const addrWidth = font.widthOfTextAtSize(schoolAddress, 10);
  page.drawText(schoolAddress, {
    x: (width - addrWidth) / 2,
    y: height - 80,
    size: 10,
    font,
    color: darkGray,
  });

  const contactText = affiliation ? `${affiliation} | ${schoolContact}` : schoolContact;
  const contactWidth = font.widthOfTextAtSize(contactText, 9);
  page.drawText(contactText, {
    x: (width - contactWidth) / 2,
    y: height - 100,
    size: 9,
    font,
    color: darkGray,
  });

  // Document Title Badge
  const title = 'FEE RECEIPT PREVIEW';
  const titleWidth = boldFont.widthOfTextAtSize(title, 13);
  page.drawRectangle({
    x: (width - titleWidth - 40) / 2,
    y: height - 165,
    width: titleWidth + 40,
    height: 25,
    color: primaryColor,
  });
  page.drawText(title, {
    x: (width - titleWidth) / 2,
    y: height - 157,
    size: 13,
    font: boldFont,
    color: rgb(1, 1, 1),
  });

  // Receipt Meta Grid
  const metaY = height - 200;
  page.drawText('Receipt No:', { x: 45, y: metaY, size: 10, font: boldFont, color: darkGray });
  page.drawText(receipt.receipt_number, { x: 125, y: metaY, size: 10, font, color: darkGray });

  page.drawText('Receipt Date:', { x: 340, y: metaY, size: 10, font: boldFont, color: darkGray });
  const receiptDate = new Date(receipt.created_at).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  page.drawText(receiptDate, { x: 430, y: metaY, size: 10, font, color: darkGray });

  page.drawText('Payment Mode:', { x: 45, y: metaY - 20, size: 10, font: boldFont, color: darkGray });
  const mode = payment?.payment_method ? payment.payment_method.toUpperCase().replace('_', ' ') : 'ONLINE / CASH';
  page.drawText(mode, { x: 125, y: metaY - 20, size: 10, font, color: darkGray });

  page.drawText('Txn Ref No:', { x: 340, y: metaY - 20, size: 10, font: boldFont, color: darkGray });
  page.drawText(payment?.reference_number || 'N/A', { x: 430, y: metaY - 20, size: 10, font, color: darkGray });

  // Divider
  page.drawLine({
    start: { x: 45, y: metaY - 35 },
    end: { x: width - 45, y: metaY - 35 },
    thickness: 1,
    color: lightGray,
  });

  // Student Details
  const stuY = metaY - 55;
  page.drawText('Student Name:', { x: 45, y: stuY, size: 10, font: boldFont, color: darkGray });
  page.drawText(student.full_name, { x: 140, y: stuY, size: 10, font: boldFont, color: primaryColor });

  page.drawText('Admission No:', { x: 340, y: stuY, size: 10, font: boldFont, color: darkGray });
  page.drawText(student.admission_number, { x: 430, y: stuY, size: 10, font, color: darkGray });

  page.drawText('Roll Number:', { x: 45, y: stuY - 20, size: 10, font: boldFont, color: darkGray });
  page.drawText(student.roll_number || 'N/A', { x: 140, y: stuY - 20, size: 10, font, color: darkGray });

  page.drawText('Class / Section:', { x: 340, y: stuY - 20, size: 10, font: boldFont, color: darkGray });
  page.drawText(student.current_enrollment?.class?.name || 'Class 10 A', { x: 430, y: stuY - 20, size: 10, font, color: darkGray });

  // Table header
  const tableY = stuY - 55;
  page.drawRectangle({
    x: 45,
    y: tableY - 5,
    width: width - 90,
    height: 24,
    color: primaryColor,
  });
  page.drawText('#', { x: 55, y: tableY + 2, size: 10, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText('Fee Description / Category', { x: 80, y: tableY + 2, size: 10, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText('Total Dues', { x: 340, y: tableY + 2, size: 10, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText('Amount Paid (INR)', { x: 450, y: tableY + 2, size: 10, font: boldFont, color: rgb(1, 1, 1) });

  // Table row
  const rowY = tableY - 30;
  page.drawText('1', { x: 55, y: rowY, size: 10, font, color: darkGray });
  const desc = feeTypeName || 'Term Academic Tuition & Educational Fee';
  page.drawText(desc, { x: 80, y: rowY, size: 10, font, color: darkGray });
  const totalAmt = fee ? `Rs. ${fee.final_amount.toLocaleString('en-IN')}` : `Rs. ${receipt.amount.toLocaleString('en-IN')}`;
  page.drawText(totalAmt, { x: 340, y: rowY, size: 10, font, color: darkGray });
  page.drawText(`Rs. ${receipt.amount.toLocaleString('en-IN')}`, { x: 450, y: rowY, size: 10, font: boldFont, color: primaryColor });

  // Line below row
  page.drawLine({
    start: { x: 45, y: rowY - 15 },
    end: { x: width - 45, y: rowY - 15 },
    thickness: 1,
    color: lightGray,
  });

  // Totals Box
  const totalsY = rowY - 45;
  page.drawText('Total Paid Amount:', { x: 340, y: totalsY, size: 11, font: boldFont, color: darkGray });
  page.drawText(`Rs. ${receipt.amount.toLocaleString('en-IN')}`, { x: 460, y: totalsY, size: 11, font: boldFont, color: rgb(0.1, 0.6, 0.2) });

  page.drawText('Remaining Balance:', { x: 340, y: totalsY - 20, size: 10, font: boldFont, color: darkGray });
  page.drawText(`Rs. ${receipt.balance.toLocaleString('en-IN')}`, { x: 460, y: totalsY - 20, size: 10, font, color: receipt.balance > 0 ? rgb(0.8, 0.2, 0.2) : darkGray });

  // Payment remarks if present
  if (payment?.remarks) {
    page.drawText(`Note: ${payment.remarks}`, {
      x: 45,
      y: totalsY - 20,
      size: 9,
      font,
      color: lightGray,
    });
  }

  // Footer & Signatures
  const footerY = 110;
  page.drawLine({
    start: { x: 45, y: footerY },
    end: { x: width - 45, y: footerY },
    thickness: 1,
    color: lightGray,
  });

  page.drawText('Cashier / Accounts Officer', { x: 60, y: footerY - 40, size: 9, font: boldFont, color: darkGray });
  page.drawText('Authorized Principal Signatory', { x: 410, y: footerY - 40, size: 9, font: boldFont, color: darkGray });

  page.drawText(isSupabaseConfigured ? 'School payment receipt. Please quote the receipt number for payment enquiries.' : 'Preview receipt generated from local sample records.', {
    x: 100,
    y: 40,
    size: 8,
    font,
    color: lightGray,
  });

  const pdfBytes = await pdfDoc.save();
  downloadPDF(pdfBytes, `${receipt.receipt_number}.pdf`);
  return pdfBytes;
}

export type CertificatePDFProps =
  | {
      certificate: CertificateRecord;
      student: StudentRecord;
      className?: string;
      settings?: SchoolSettings;
    }
  | {
      certificateType: string;
      certificateNo: string;
      date: string;
      schoolName: string;
      schoolAddress: string;
      studentName: string;
      admissionNo: string;
      rollNo?: string;
      className?: string;
      fatherName?: string;
      academicYear?: string;
      purpose?: string;
      remarks?: string;
      principalName?: string;
      signatory?: string;
      [key: string]: any;
    };

/**
 * Generate official School Certificate PDF (Bonafide, Transfer, Character, Study) and trigger download
 */
export async function generateCertificatePDF(props: CertificatePDFProps): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const italicFont = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const primaryColor = rgb(0.12, 0.25, 0.69);
  const darkGray = rgb(0.2, 0.2, 0.2);
  const lightGray = rgb(0.6, 0.6, 0.6);

  let schoolName = 'School';
  let schoolAddress = '123 Education Boulevard, Tech City, Bengaluru';
  let certTypeStr = 'bonafide';
  let certNumber = 'CERT-2025-001';
  let issueDateStr = new Date().toISOString().slice(0, 10);
  let studentName = 'Student';
  let parentName = 'Guardian';
  let admissionNo = 'ADM-001';
  let rollNo = '';
  let className = 'Class 10';
  let dobStr = 'as per records';
  let purpose = '';
  let remarks = '';
  let signatory = 'Principal';

  if ('certificate' in props) {
    const { certificate, student, settings } = props;
    schoolName = settings?.name || schoolName;
    schoolAddress = settings?.address || schoolAddress;
    certTypeStr = certificate.certificate_type;
    certNumber = certificate.certificate_number;
    issueDateStr = certificate.issue_date;
    studentName = student.full_name;
    parentName = student.father_name || student.mother_name || student.guardian_name || 'Guardian';
    admissionNo = student.admission_number;
    rollNo = student.roll_number || '';
    className = props.className || student.current_enrollment?.class?.name || 'Class 10';
    dobStr = student.date_of_birth || 'as per records';
    purpose = certificate.purpose || '';
    remarks = certificate.remarks || '';
    signatory = certificate.signatory || 'Principal';
  } else {
    schoolName = props.schoolName || schoolName;
    schoolAddress = props.schoolAddress || schoolAddress;
    certTypeStr = props.certificateType.toLowerCase();
    certNumber = props.certificateNo;
    issueDateStr = props.date;
    studentName = props.studentName;
    parentName = props.fatherName || 'Guardian';
    admissionNo = props.admissionNo;
    rollNo = props.rollNo || '';
    className = props.className || 'Class 10';
    dobStr = props.dob || 'as per records';
    purpose = props.purpose || '';
    remarks = props.remarks || '';
    signatory = props.principalName || 'Principal';
  }

  const schoolContact = `Affiliation: CBSE/AFF/93021 | Certificate preview`;

  // Double decorative border
  page.drawRectangle({
    x: 25,
    y: 25,
    width: width - 50,
    height: height - 50,
    borderColor: primaryColor,
    borderWidth: 2,
  });
  page.drawRectangle({
    x: 30,
    y: 30,
    width: width - 60,
    height: height - 60,
    borderColor: lightGray,
    borderWidth: 0.8,
  });

  // School Header
  const nameWidth = boldFont.widthOfTextAtSize(schoolName.toUpperCase(), 20);
  page.drawText(schoolName.toUpperCase(), {
    x: (width - nameWidth) / 2,
    y: height - 85,
    size: 20,
    font: boldFont,
    color: primaryColor,
  });

  const addrWidth = font.widthOfTextAtSize(schoolAddress, 10);
  page.drawText(schoolAddress, {
    x: (width - addrWidth) / 2,
    y: height - 105,
    size: 10,
    font,
    color: darkGray,
  });

  const contactWidth = font.widthOfTextAtSize(schoolContact, 9);
  page.drawText(schoolContact, {
    x: (width - contactWidth) / 2,
    y: height - 120,
    size: 9,
    font,
    color: darkGray,
  });

  // Certificate Type Title
  const titlesMap: Record<string, string> = {
    bonafide: 'BONAFIDE CERTIFICATE',
    character: 'CHARACTER & CONDUCT CERTIFICATE',
    study: 'STUDY & CONDUCT CERTIFICATE',
    transfer: 'TRANSFER CERTIFICATE',
    custom: 'SPECIAL MERIT CERTIFICATE',
  };
  const certTitle = titlesMap[certTypeStr] || `${certTypeStr.toUpperCase()} CERTIFICATE`;
  const titleWidth = boldFont.widthOfTextAtSize(certTitle, 16);

  page.drawRectangle({
    x: (width - titleWidth - 50) / 2,
    y: height - 180,
    width: titleWidth + 50,
    height: 32,
    color: primaryColor,
  });
  page.drawText(certTitle, {
    x: (width - titleWidth) / 2,
    y: height - 169,
    size: 16,
    font: boldFont,
    color: rgb(1, 1, 1),
  });

  // Meta info: Cert No & Date
  const metaY = height - 225;
  page.drawText(`Certificate No: ${certNumber}`, {
    x: 50,
    y: metaY,
    size: 10,
    font: boldFont,
    color: darkGray,
  });

  const dateText = `Date of Issue: ${issueDateStr}`;
  const dateWidth = font.widthOfTextAtSize(dateText, 10);
  page.drawText(dateText, {
    x: width - 50 - dateWidth,
    y: metaY,
    size: 10,
    font,
    color: darkGray,
  });

  const bodyParagraphs = [
    `This is to certify that Master / Miss ${studentName},`,
    `Son / Daughter of Shri / Smt. ${parentName},`,
    `holding Admission Number: ${admissionNo}${rollNo ? ` and Roll Number: ${rollNo}` : ''},`,
    `is / was a bona fide student of this institution studying in ${className}.`,
    '',
    `Date of Birth according to the Admission Register is: ${dobStr}.`,
    '',
    purpose ? `This certificate is issued for the purpose of: ${purpose}.` : 'This certificate is issued upon request for official verification purposes.',
    remarks ? `Remarks: ${remarks}.` : 'His / Her moral conduct, attendance, and character have been consistently SATISFACTORY.',
    '',
    'We wish him / her all success and fruitful achievements in all future endeavors.',
  ];

  let currentY = height - 280;
  bodyParagraphs.forEach((line) => {
    if (line === '') {
      currentY -= 15;
    } else {
      const isBold = line.startsWith('This is to certify') || line.startsWith('Date of Birth');
      page.drawText(line, {
        x: 65,
        y: currentY,
        size: 12,
        font: isBold ? boldFont : font,
        color: darkGray,
        lineHeight: 18,
      });
      currentY -= 26;
    }
  });

  // Signatures Section
  const signY = 130;
  page.drawLine({
    start: { x: 65, y: signY },
    end: { x: 220, y: signY },
    thickness: 1,
    color: darkGray,
  });
  page.drawText('Prepared By / Office Clerk', { x: 75, y: signY - 20, size: 10, font, color: darkGray });

  page.drawLine({
    start: { x: width - 230, y: signY },
    end: { x: width - 65, y: signY },
    thickness: 1,
    color: darkGray,
  });
  page.drawText(signatory, { x: width - 225, y: signY - 20, size: 10, font: boldFont, color: primaryColor });

  // Preview seal — institutional release must be applied server-side.
  page.drawCircle({
    x: width / 2,
    y: signY - 10,
    size: 35,
    borderColor: lightGray,
    borderWidth: 1,
  });
  page.drawText('PREVIEW', { x: (width / 2) - 20, y: signY - 5, size: 8, font: italicFont, color: lightGray });
  page.drawText('ONLY', { x: (width / 2) - 10, y: signY - 17, size: 8, font: italicFont, color: lightGray });

  const pdfBytes = await pdfDoc.save();
  downloadPDF(pdfBytes, `${certNumber}.pdf`);
  return pdfBytes;
}

export type ReportCardData = any;

export async function generateReportCardPDF(data: any, autoDownload?: boolean): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const primaryColor = rgb(0.12, 0.25, 0.69);
  const darkGray = rgb(0.2, 0.2, 0.2);

  page.drawText('ACADEMIC REPORT CARD', {
    x: 180,
    y: height - 60,
    size: 18,
    font: boldFont,
    color: primaryColor,
  });

  const studentName = data.studentName || 'Student';
  page.drawText(`Student Name: ${studentName}`, { x: 50, y: height - 100, size: 12, font: boldFont, color: darkGray });
  page.drawText(`Class: ${data.className || 'Class 10'}`, { x: 50, y: height - 120, size: 10, font, color: darkGray });
  page.drawText(`Roll No: ${data.rollNo || '101'}`, { x: 300, y: height - 120, size: 10, font, color: darkGray });

  page.drawText(`Overall Percentage: ${data.percentage || 85}%`, { x: 50, y: height - 150, size: 11, font: boldFont, color: primaryColor });
  page.drawText(`Result: ${data.result || 'PASS'}`, { x: 300, y: height - 150, size: 11, font: boldFont, color: rgb(0.1, 0.6, 0.2) });

  const pdfBytes = await pdfDoc.save();
  if (autoDownload) {
    downloadPDF(pdfBytes, `ReportCard_${data.admissionNo || 'student'}.pdf`);
  }
  return pdfBytes;
}
