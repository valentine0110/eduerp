import { describe, it, expect, beforeEach } from 'vitest';
import { dataService } from '../dataService';

describe('DataService - Academics, Exam Marks & Timetable Collision Prevention', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('erp_timetable', JSON.stringify([]));
  });

  describe('Timetable Collision Prevention', () => {
    it('prevents scheduling a teacher for two different classes at the same day and period', () => {
      const teachers = dataService.getTeachers();
      const classes = dataService.getClasses();
      const teacher = teachers[0];
      const class1 = classes[0];
      const class2 = classes[1];

      // Schedule first slot
      const slot1 = dataService.createTimetableSlot({
        class_id: class1.id,
        section_id: 'sec-10a',
        subject_id: 'sub-eng',
        teacher_id: teacher.id,
        day: 'Monday',
        period: 1,
        start_time: '09:00',
        end_time: '09:45',
        room: 'Room 101',
      });
      expect(slot1.success).toBe(true);

      // Attempt conflict with same teacher on same day & period
      const conflict = dataService.createTimetableSlot({
        class_id: class2.id,
        section_id: 'sec-10b',
        subject_id: 'sub-mat',
        teacher_id: teacher.id,
        day: 'Monday',
        period: 1,
        start_time: '09:00',
        end_time: '09:45',
        room: 'Room 102',
      });

      expect(conflict.success).toBe(false);
      expect(conflict.error).toMatch(/teacher is already scheduled/i);
    });

    it('prevents scheduling the same class/section for two subjects at the same day and period', () => {
      const teachers = dataService.getTeachers();
      const classes = dataService.getClasses();
      const class1 = classes[0];

      // First slot
      const slot1 = dataService.createTimetableSlot({
        class_id: class1.id,
        section_id: 'sec-10a',
        subject_id: 'sub-eng',
        teacher_id: teachers[0].id,
        day: 'Tuesday',
        period: 2,
        start_time: '09:45',
        end_time: '10:30',
        room: 'Room 201',
      });
      expect(slot1.success).toBe(true);

      // Conflict on the same class & section at period 2
      const conflict = dataService.createTimetableSlot({
        class_id: class1.id,
        section_id: 'sec-10a',
        subject_id: 'sub-sci',
        teacher_id: teachers[1]?.id || 't-other',
        day: 'Tuesday',
        period: 2,
        start_time: '09:45',
        end_time: '10:30',
        room: 'Room 202',
      });

      expect(conflict.success).toBe(false);
      expect(conflict.error).toMatch(/class already has a subject scheduled/i);
    });

    it('prevents booking the same room for two different classes at the same day and period', () => {
      const teachers = dataService.getTeachers();
      const classes = dataService.getClasses();

      const slot1 = dataService.createTimetableSlot({
        class_id: classes[0].id,
        section_id: null,
        subject_id: 'sub-eng',
        teacher_id: teachers[0].id,
        day: 'Wednesday',
        period: 3,
        start_time: '10:45',
        end_time: '11:30',
        room: 'Lab-A',
      });
      expect(slot1.success).toBe(true);

      const conflict = dataService.createTimetableSlot({
        class_id: classes[1].id,
        section_id: null,
        subject_id: 'sub-sci',
        teacher_id: teachers[1]?.id || 't-other',
        day: 'Wednesday',
        period: 3,
        start_time: '10:45',
        end_time: '11:30',
        room: 'Lab-A',
      });

      expect(conflict.success).toBe(false);
      expect(conflict.error).toMatch(/room is already occupied/i);
    });
  });

  describe('Exam Marks & Academic Bounds', () => {
    it('rejects recording exam marks that are negative or exceed max marks', () => {
      const exams = dataService.getExams();
      const exam = exams[0];

      expect(() => {
        dataService.saveExamMarks(exam.id, [
          {
            student_id: 's-001',
            subject_id: 'sub-mat',
            marks: -5,
            grade: null,
          },
        ]);
      }).toThrow(/marks cannot be negative/i);

      expect(() => {
        dataService.saveExamMarks(exam.id, [
          {
            student_id: 's-001',
            subject_id: 'sub-mat',
            marks: 105, // Standard max is 100
            grade: null,
          },
        ]);
      }).toThrow(/cannot exceed maximum/i);
    });

    it('auto-computes grade when valid marks are saved', () => {
      const exams = dataService.getExams();
      const exam = exams[0];

      dataService.saveExamMarks(exam.id, [
        {
          student_id: 's-001',
          subject_id: 'sub-mat',
          marks: 92,
          grade: null, // should be auto-derived
        },
      ]);

      const results = dataService.getExamResults(exam.id);
      const entry = results.find((r) => r.student_id === 's-001' && r.subject_id === 'sub-mat');
      expect(entry).toBeDefined();
      expect(entry?.marks).toBe(92);
      expect(entry?.grade).toBe('A+');
    });
  });

  describe('Multi-Institution Customization & Database Backup', () => {
    it('allows creating, updating, and safely deleting academic years', () => {
      const newYear = dataService.createAcademicYear({
        name: '2027-2028',
        start_date: '2027-04-01',
        end_date: '2028-03-31',
        status: 'draft',
        is_current: false,
      });

      expect(newYear.name).toBe('2027-2028');

      // Update academic year
      const updated = dataService.updateAcademicYear(newYear.id, {
        name: '2027-2028 Academic Session',
        status: 'upcoming' as any,
      });
      expect(updated?.name).toBe('2027-2028 Academic Session');

      // Delete academic year
      const delRes = dataService.deleteAcademicYear(newYear.id);
      expect(delRes.success).toBe(true);

      const years = dataService.getAcademicYears();
      expect(years.find((y) => y.id === newYear.id)).toBeUndefined();
    });

    it('exports and restores complete database JSON for any institution', () => {
      // Export database
      const exportedJson = dataService.exportDatabase();
      expect(typeof exportedJson).toBe('string');
      const parsed = JSON.parse(exportedJson);
      expect(parsed._export_version).toBe('2.0');

      // Modify a setting
      dataService.updateSettings({ name: 'Oxford International School' });
      expect(dataService.getSettings().name).toBe('Oxford International School');

      // Re-import original
      const importRes = dataService.importDatabase(exportedJson);
      expect(importRes.success).toBe(true);
    });

    it('allows updating custom grading scales dynamically', () => {
      const originalScales = dataService.getGradingScales();
      expect(originalScales.length).toBeGreaterThan(0);

      const customScales = [
        { id: 'grd-1', name: 'High Distinction', min_percentage: 85, max_percentage: 100, description: 'Top honors', is_passing: true, display_order: 1 },
        { id: 'grd-2', name: 'Pass', min_percentage: 50, max_percentage: 84.9, description: 'Passing', is_passing: true, display_order: 2 },
        { id: 'grd-3', name: 'Fail', min_percentage: 0, max_percentage: 49.9, description: 'Did not meet requirements', is_passing: false, display_order: 3 },
      ];

      dataService.updateGradingScales(customScales);
      const saved = dataService.getGradingScales();
      expect(saved.length).toBe(3);
      expect(saved[0].name).toBe('High Distinction');

      // Restore
      dataService.updateGradingScales(originalScales);
    });
  });
});
