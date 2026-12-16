import { describe, it, expect, beforeEach } from 'vitest';
import { dataService } from '../dataService';

describe('DataService - Financial Ledger & Fee Hardening', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('rejects recording a payment with zero or negative amount', () => {
    const fees = dataService.getStudentFees();
    expect(fees.length).toBeGreaterThan(0);
    const targetFee = fees[0];

    // Zero amount
    expect(() => {
      dataService.recordPayment(targetFee.student_id, targetFee.id, 0, 'cash', 'usr-admin');
    }).toThrow(/greater than zero/i);

    // Negative amount
    expect(() => {
      dataService.recordPayment(targetFee.student_id, targetFee.id, -500, 'cash', 'usr-admin');
    }).toThrow(/greater than zero/i);
  });

  it('rejects recording a payment for a non-existent fee invoice', () => {
    expect(() => {
      dataService.recordPayment('s-non-existent', 'fee-invalid-id', 1000, 'cash', 'usr-admin');
    }).toThrow(/invoice not found/i);
  });

  it('rejects recording a payment that exceeds the pending balance', () => {
    const fees = dataService.getStudentFees();
    const targetFee = fees[0];
    const excessiveAmount = targetFee.pending + 10000;

    expect(() => {
      dataService.recordPayment(
        targetFee.student_id,
        targetFee.id,
        excessiveAmount,
        'online',
        'usr-admin'
      );
    }).toThrow(/exceeds pending balance/i);
  });

  it('successfully records a partial payment and updates pending balance and status to partially_paid', () => {
    const fees = dataService.getStudentFees();
    const targetFee = fees.find((f) => f.pending > 1000)!;
    const initialPaid = targetFee.paid;
    const initialPending = targetFee.pending;
    const payAmount = 500;

    const { payment, receipt } = dataService.recordPayment(
      targetFee.student_id,
      targetFee.id,
      payAmount,
      'online',
      'usr-admin'
    );

    expect(payment).toBeDefined();
    expect(payment.amount).toBe(payAmount);
    expect(receipt).toBeDefined();
    expect(receipt.amount).toBe(payAmount);
    expect(receipt.receipt_number).toMatch(/^REC-\d{4}-\d+/);

    const updatedFees = dataService.getStudentFees();
    const updated = updatedFees.find((f) => f.id === targetFee.id)!;
    expect(updated.paid).toBe(initialPaid + payAmount);
    expect(updated.pending).toBe(initialPending - payAmount);
    expect(updated.status).toBe('partially_paid');
  });

  it('successfully records a full payment and updates status to paid with 0 pending balance', () => {
    const fees = dataService.getStudentFees();
    const targetFee = fees.find((f) => f.pending > 0)!;
    const payAmount = targetFee.pending;

    const { payment, receipt } = dataService.recordPayment(
      targetFee.student_id,
      targetFee.id,
      payAmount,
      'cash',
      'usr-admin'
    );

    expect(payment.amount).toBe(payAmount);
    expect(receipt.balance).toBe(0);

    const updatedFees = dataService.getStudentFees();
    const updated = updatedFees.find((f) => f.id === targetFee.id)!;
    expect(updated.pending).toBe(0);
    expect(updated.status).toBe('paid');
  });

  it('creates a new student fee with proper discount calculation and pending balance', () => {
    const newFee = dataService.createStudentFee({
      student_id: 's-001',
      fee_structure_id: 'fs-001',
      academic_year_id: 'ay-2025-26',
      amount: 15000,
      discount: 1500,
      due_date: '2025-08-31',
    });

    expect(newFee).toBeDefined();
    expect(newFee.final_amount).toBe(13500);
    expect(newFee.paid).toBe(0);
    expect(newFee.pending).toBe(13500);
    expect(newFee.status).toBe('pending');
  });

  it('updates an existing fee structure and modifies its amount and frequency', () => {
    const structures = dataService.getFeeStructures();
    expect(structures.length).toBeGreaterThan(0);
    const target = structures[0];

    const updated = dataService.updateFeeStructure(target.id, {
      amount: 22000,
      frequency: 'monthly',
    });

    expect(updated.amount).toBe(22000);
    expect(updated.frequency).toBe('monthly');

    const fresh = dataService.getFeeStructures().find((s) => s.id === target.id);
    expect(fresh?.amount).toBe(22000);
    expect(fresh?.frequency).toBe('monthly');
  });

  it('deletes a fee structure and prevents fetching it', () => {
    const initialStructures = dataService.getFeeStructures();
    const toDelete = initialStructures[0];

    dataService.deleteFeeStructure(toDelete.id);

    const afterDelete = dataService.getFeeStructures();
    expect(afterDelete.length).toBe(initialStructures.length - 1);
    expect(afterDelete.some((s) => s.id === toDelete.id)).toBe(false);
  });

  it('updates a student fee invoice with custom discount and recomputes pending balance', () => {
    const fees = dataService.getStudentFees();
    const targetFee = fees[0];

    const updated = dataService.updateStudentFee(targetFee.id, {
      amount: 10000,
      discount: 2000,
      due_date: '2026-06-30',
    });

    expect(updated.amount).toBe(10000);
    expect(updated.discount).toBe(2000);
    expect(updated.final_amount).toBe(8000);
    expect(updated.pending).toBe(Math.max(0, 8000 - updated.paid));
  });

  it('deletes a student fee invoice successfully', () => {
    const initialFees = dataService.getStudentFees();
    const toDelete = initialFees[0];

    dataService.deleteStudentFee(toDelete.id);

    const afterDelete = dataService.getStudentFees();
    expect(afterDelete.length).toBe(initialFees.length - 1);
    expect(afterDelete.some((f) => f.id === toDelete.id)).toBe(false);
  });

  it('generates class fees for all enrolled students in a class', () => {
    const classes = dataService.getClasses();
    const students = dataService.getStudents();
    const testClass = classes[0];
    const enrolledInClass = students.filter((s) => s.current_enrollment?.class_id === testClass.id);

    // Create a new fee structure for this class
    const structure = dataService.createFeeStructure({
      academic_year_id: 'ay-2025',
      class_id: testClass.id,
      fee_category_id: 'fc-001',
      frequency: 'yearly',
      amount: 18000,
      due_date: '2026-05-01',
      late_fee: 500,
      discount_allowed: true,
    });

    const result = dataService.generateClassFees(testClass.id, structure.id, 'ay-2025');
    expect(result.studentCount).toBe(enrolledInClass.length);
    expect(result.generatedCount).toBe(enrolledInClass.length);

    // Generating again should create 0 duplicates
    const rerun = dataService.generateClassFees(testClass.id, structure.id, 'ay-2025');
    expect(rerun.generatedCount).toBe(0);
  });

  it('applies a fee structure to all classes at once', () => {
    const classes = dataService.getClasses();
    const beforeCount = dataService.getFeeStructures().length;

    const created = dataService.applyFeeStructureToAllClasses({
      academic_year_id: 'ay-2025',
      fee_category_id: 'fc-002',
      frequency: 'quarterly',
      amount: 7500,
      due_date: '2026-04-10',
      late_fee: 200,
      discount_allowed: true,
    });

    expect(created.length).toBe(classes.length);
    const afterCount = dataService.getFeeStructures().length;
    expect(afterCount).toBe(beforeCount + classes.length);
  });
});

it('prints only receipts tied to the selected invoice for a student with multiple payments', () => {
  localStorage.clear();
  const invoice = dataService.getStudentFees().find(f => f.pending > 0)!;
  const other = dataService.createStudentFee({
    student_id: invoice.student_id, fee_structure_id: invoice.fee_structure_id,
    academic_year_id: invoice.academic_year_id, amount: 250,
  });
  const first = dataService.recordPayment(invoice.student_id, invoice.id, 1, 'cash', 'admin');
  dataService.recordPayment(other.student_id, other.id, 250, 'cash', 'admin');
  const matches = dataService.getInvoiceReceipts(invoice);
  expect(matches.some(r => r.id === first.receipt.id)).toBe(true);
  expect(dataService.getInvoiceReceipts(other)).toHaveLength(1);
  expect(dataService.getInvoiceReceipts(other)[0].id).not.toEqual(first.receipt.id);
  expect(dataService.getInvoiceReceipts({...invoice, id: 'unpaid'})).toEqual([]);
  localStorage.clear();
});
