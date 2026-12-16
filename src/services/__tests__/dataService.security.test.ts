import { describe, it, expect, beforeEach } from 'vitest';
import { dataService } from '../dataService';
import { modulePermission, userHasPermission } from '@/lib/permissions';

describe('DataService - Student Uniqueness & Parent-Child Security Isolation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('Student Uniqueness', () => {
    it('rejects creating a student with a duplicate admission number', () => {
      const existingStudents = dataService.getStudents();
      expect(existingStudents.length).toBeGreaterThan(0);
      const existingAdmission = existingStudents[0].admission_number;

      expect(() => {
        dataService.createStudent({
          first_name: 'Test',
          last_name: 'Duplicate',
          admission_number: existingAdmission, // duplicate
          date_of_birth: '2012-05-10',
          gender: 'male',
          status: 'active',
          blood_group: null,
          category: null,
          emergency_contact: null,
          photo_url: null,
          roll_number: null,
        });
      }).toThrow(/already exists/i);
    });

    it('rejects creating a student without an admission number', () => {
      expect(() => {
        dataService.createStudent({
          first_name: 'No',
          last_name: 'Admission',
          admission_number: '   ',
          date_of_birth: '2012-05-10',
          gender: 'female',
          status: 'active',
          blood_group: null,
          category: null,
          emergency_contact: null,
          photo_url: null,
          roll_number: null,
        });
      }).toThrow(/admission number is required/i);
    });
  });

  describe('Parent-Child Security Isolation', () => {
    it('verifies whether a student is legitimately linked to a parent', () => {
      const parents = dataService.getParents();
      const parentWithChild = parents.find((p) => p.children && p.children.length > 0)!;
      const linkedChild = parentWithChild.children![0];

      expect(dataService.isStudentLinkedToParent(parentWithChild.id, linkedChild.id)).toBe(true);
      expect(dataService.isStudentLinkedToParent(parentWithChild.id, 'std-unlinked-random')).toBe(false);
    });

    it('allows a parent to access fees for their linked child, but denies access to unlinked child', () => {
      const parents = dataService.getParents();
      const parentWithChild = parents.find((p) => p.children && p.children.length > 0)!;
      const linkedChild = parentWithChild.children![0];

      // Linked child access succeeds
      const fees = dataService.getStudentFeesForParent(parentWithChild.id, linkedChild.id);
      expect(Array.isArray(fees)).toBe(true);

      // Unlinked child access is denied with Access Denied error
      expect(() => {
        dataService.getStudentFeesForParent(parentWithChild.id, 'std-foreign-child-999');
      }).toThrow(/access denied/i);
    });

    it('denies parent access to attendance records of unlinked students', () => {
      const parents = dataService.getParents();
      const parent = parents[0];

      expect(() => {
        dataService.getStudentAttendanceForParent(parent.id, 'std-unlinked-attacker-target');
      }).toThrow(/access denied/i);
    });
  });

  describe('Staff Leave Authorization', () => {
    it('prevents a staff member from approving or rejecting a leave request', () => {
      const pendingLeave = dataService.getLeaveRequests().find((leave) => leave.status === 'pending')!;

      expect(() => {
        dataService.updateLeaveStatus(pendingLeave.id, 'approved', {
          id: 'usr-teacher-1',
          role: 'teacher',
        });
      }).toThrow(/only administrators/i);

      expect(dataService.getLeaveRequests().find((leave) => leave.id === pendingLeave.id)?.status).toBe('pending');
    });

    it('limits staff leave requests to the authenticated staff member', () => {
      expect(() => {
        dataService.submitLeaveRequest({
          user_id: 'usr-teacher-3',
          leave_type: 'Casual Leave',
          start_date: '2026-11-10',
          end_date: '2026-11-10',
          reason: 'Attempting to submit for a different staff member',
        }, {
          id: 'usr-teacher-1',
          role: 'teacher',
        });
      }).toThrow(/only submit their own/i);
    });

    it('lets a staff member withdraw only their own pending leave request', () => {
      const ownRequest = dataService.submitLeaveRequest({
        user_id: 'usr-teacher-1',
        leave_type: 'Casual Leave',
        start_date: '2026-11-12',
        end_date: '2026-11-12',
        reason: 'Personal appointment',
      }, {
        id: 'usr-teacher-1',
        role: 'teacher',
      });

      dataService.cancelLeaveRequest(ownRequest.id, { id: 'usr-teacher-1', role: 'teacher' });

      expect(dataService.getLeaveRequests('usr-teacher-1').find((leave) => leave.id === ownRequest.id)?.status).toBe('cancelled');
    });

    it('prevents a staff member from withdrawing another staff member’s request', () => {
      const anotherStaffRequest = dataService.getLeaveRequests().find((leave) => leave.user_id === 'usr-teacher-3')!;

      expect(() => {
        dataService.cancelLeaveRequest(anotherStaffRequest.id, { id: 'usr-teacher-1', role: 'teacher' });
      }).toThrow(/only withdraw their own/i);
    });

    it('allows an administrator to make an approval decision', () => {
      const pendingLeave = dataService.getLeaveRequests().find((leave) => leave.status === 'pending')!;

      dataService.updateLeaveStatus(pendingLeave.id, 'approved', { id: 'usr-admin', role: 'admin' });

      expect(dataService.getLeaveRequests().find((leave) => leave.id === pendingLeave.id)?.status).toBe('approved');
    });
  });

  describe('Module Permission Authorization', () => {
    it('does not infer enrolment access from a generic teacher role', () => {
      const teacher = {
        id: 'usr-teacher-1',
        email: 'teacher@example.com',
        role: 'teacher' as const,
        full_name: 'Restricted Teacher',
        permissions: [modulePermission('students')],
        enabled_modules: ['students'],
      };

      expect(userHasPermission(teacher, modulePermission('students'))).toBe(true);
      expect(userHasPermission(teacher, modulePermission('enrollment', 'create'))).toBe(false);
    });

    it('allows an explicit enrolment grant while preserving least privilege', () => {
      const teacher = {
        id: 'usr-teacher-2',
        email: 'enrolment@example.com',
        role: 'teacher' as const,
        full_name: 'Admissions Teacher',
        permissions: [modulePermission('enrollment', 'create')],
        enabled_modules: ['students'],
      };

      expect(userHasPermission(teacher, modulePermission('enrollment', 'create'))).toBe(true);
      expect(userHasPermission(teacher, modulePermission('students', 'delete'))).toBe(false);
    });
  });
});
