import { describe, it, expect, beforeEach } from 'vitest';
import { dataService } from '../dataService';

describe('DataService - Leaderboard, Electives & Academic Scoping', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('Student Elective Subjects', () => {
    it('persists and returns elective_subject_ids when creating a student', () => {
      const student = dataService.createStudent(
        {
          first_name: 'Kavya',
          last_name: 'Nair',
          admission_number: 'ADM-999',
          gender: 'female',
          elective_subject_ids: ['sbj-5', 'sbj-6'],
        },
        { class_id: 'cls-10', academic_year_id: 'ay-2024-25' }
      );

      expect(student.elective_subject_ids).toEqual(['sbj-5', 'sbj-6']);

      const found = dataService.getStudents().find((s) => s.id === student.id);
      expect(found).toBeDefined();
      expect(found?.elective_subject_ids).toEqual(['sbj-5', 'sbj-6']);
    });
  });

  describe('Class & Subject Notes', () => {
    it('retrieves initial class notes and filters by class and subject', () => {
      const allNotes = dataService.getClassSubjectNotes();
      expect(allNotes.length).toBeGreaterThanOrEqual(1);

      const mathNotes = dataService.getClassSubjectNotes('cls-10', 'sbj-1');
      expect(mathNotes.every((n) => n.class_id === 'cls-10' && n.subject_id === 'sbj-1')).toBe(true);
    });

    it('creates a new class note and permits deletion', () => {
      const newNote = dataService.createClassSubjectNote({
        class_id: 'cls-10',
        subject_id: 'sbj-3',
        teacher_id: 'tch-3',
        teacher_name: 'Amit Patel',
        title: 'Grammar Unit 4 Test Alert',
        content: 'Review prepositional phrases before Thursday.',
      });

      expect(newNote.id).toBeDefined();
      expect(newNote.title).toBe('Grammar Unit 4 Test Alert');

      const notesAfter = dataService.getClassSubjectNotes('cls-10', 'sbj-3');
      expect(notesAfter.some((n) => n.id === newNote.id)).toBe(true);

      dataService.deleteClassSubjectNote(newNote.id);
      const notesAfterDelete = dataService.getClassSubjectNotes('cls-10', 'sbj-3');
      expect(notesAfterDelete.some((n) => n.id === newNote.id)).toBe(false);
    });
  });

  describe('Teacher Marks Scoping Authorization', () => {
    it('permits teacher assigned to a subject and denies unassigned teacher', () => {
      // In mock data: tch-1 is assigned to sbj-1 (Math) in cls-10
      const isAllowedAssigned = dataService.canTeacherEnterMarks('tch-1', 'cls-10', 'sbj-1');
      expect(isAllowedAssigned).toBe(true);

      // tch-4 is not assigned to sbj-1 in cls-10
      const isAllowedUnassigned = dataService.canTeacherEnterMarks('tch-4', 'cls-10', 'sbj-1');
      expect(isAllowedUnassigned).toBe(false);

      // Admin or null teacher bypasses or non-existent rejects gracefully
      expect(dataService.canTeacherEnterMarks('unknown-tch', 'cls-10', 'sbj-1')).toBe(false);
    });
  });

  describe('Student Academic Summary', () => {
    it('computes academic summary with core and elective subjects without NaN', () => {
      const summary = dataService.getStudentAcademicSummary('std-1');
      expect(summary).toBeDefined();
      expect(summary.student_id).toBe('std-1');
      expect(typeof summary.overall_percentage).toBe('number');
      expect(isNaN(summary.overall_percentage)).toBe(false);
      expect(typeof summary.attendance_percentage).toBe('number');
      expect(isNaN(summary.attendance_percentage)).toBe(false);
      expect(summary.core_subjects.length).toBeGreaterThan(0);
      expect(Array.isArray(summary.subject_breakdowns)).toBe(true);
    });

    it('handles student with no marks or attendance safely', () => {
      const freshStudent = dataService.createStudent(
        {
          first_name: 'Fresh',
          last_name: 'Student',
          admission_number: 'ADM-ZERO',
          gender: 'other',
        },
        { class_id: 'cls-10', academic_year_id: 'ay-2024-25' }
      );

      const summary = dataService.getStudentAcademicSummary(freshStudent.id);
      expect(summary.overall_percentage).toBe(0);
      expect(summary.attendance_percentage).toBe(0);
      expect(summary.test_total_obtained).toBe(0);
      expect(summary.exam_total_obtained).toBe(0);
      expect(summary.overall_grade).toBe('N/A');
    });
  });

  describe('Leaderboard Query & Ranking', () => {
    it('returns ranked students with sequential ranks starting at 1', () => {
      const leaderboard = dataService.getLeaderboard();
      expect(leaderboard.length).toBeGreaterThan(0);
      expect(leaderboard[0].rank).toBe(1);
      if (leaderboard.length > 1) {
        expect(leaderboard[1].rank).toBe(2);
      }
    });

    it('sorts by attendance when sortBy=attendance is requested', () => {
      const leaderboard = dataService.getLeaderboard({ sortBy: 'attendance' });
      for (let i = 0; i < leaderboard.length - 1; i++) {
        expect(leaderboard[i].attendance_percentage).toBeGreaterThanOrEqual(
          leaderboard[i + 1].attendance_percentage
        );
      }
    });

    it('filters leaderboard by search query (name or roll number)', () => {
      const results = dataService.getLeaderboard({ search: 'Aarav' });
      expect(results.length).toBeGreaterThanOrEqual(1);
      expect(results[0].student_name).toContain('Aarav');
    });
  });
});
