import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type ParentLearnerSummary = {
  id: string;
  fullName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  attendancePercent: number | null;
  pendingFees: number;
  latestAverage: number | null;
};

export type ParentHomeworkItem = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  studentId: string;
  studentName: string;
  className: string | null;
  subjectName: string | null;
  submissionStatus: string | null;
  marks: number | null;
  feedback: string | null;
};

export type ParentResultItem = {
  id: string;
  studentId: string;
  studentName: string;
  assessmentName: string;
  subjectName: string | null;
  marks: number | null;
  maxMarks: number | null;
  percentage: number | null;
  grade: string | null;
  date: string | null;
  kind: 'exam' | 'test';
};

export type ParentNoticeItem = {
  id: string;
  title: string;
  content: string;
  publishDate: string | null;
  expiryDate: string | null;
  priority: string;
  attachmentUrl: string | null;
};

export type ParentAttendanceItem = {
  id: string;
  studentId: string;
  studentName: string;
  date: string;
  status: string;
};

export type ParentPortalSnapshot = {
  learners: ParentLearnerSummary[];
  homework: ParentHomeworkItem[];
  results: ParentResultItem[];
  notices: ParentNoticeItem[];
  attendance: ParentAttendanceItem[];
};

type Relation<T> = T | T[] | null | undefined;
const emptySnapshot = (): ParentPortalSnapshot => ({ learners: [], homework: [], results: [], notices: [], attendance: [] });

function one<T>(value: Relation<T>): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function average(values: number[]): number | null {
  if (!values.length) return null;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

/**
 * Load the parent-facing data from Supabase. The user id is cross-checked
 * against the authenticated session; RLS is still the final row-level boundary.
 */
export async function getParentPortalSnapshot(userId: string): Promise<ParentPortalSnapshot> {
  if (!isSupabaseConfigured) return emptySnapshot();
  if (!userId) throw new Error('Sign in to view the family portal.');

  const { data: authData, error: authError } = await supabase.auth.getUser();
  const user = authData?.user;
  if (authError || !user || user.id !== userId) throw new Error('Your parent session has expired. Sign in again.');

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, is_active')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (!profile || profile.role !== 'parent' || !profile.is_active) {
    throw new Error('This account does not have active parent portal access. Contact the school office.');
  }

  const { data: parent, error: parentError } = await supabase
    .from('parents')
    .select('id')
    .eq('user_id', user.id)
    .eq('portal_status', 'active')
    .maybeSingle();
  if (parentError) throw parentError;
  if (!parent) return emptySnapshot();

  const { data: links, error: linksError } = await supabase
    .from('parent_students')
    .select('student_id, students(id, full_name, admission_number)')
    .eq('parent_id', parent.id);
  if (linksError) throw linksError;

  const linkedLearners = (links || [])
    .map((link) => one(link.students as Relation<{ id: string; full_name: string; admission_number: string }>))
    .filter((student): student is { id: string; full_name: string; admission_number: string } => Boolean(student));
  if (!linkedLearners.length) return emptySnapshot();

  const learnerIds = linkedLearners.map((student) => student.id);
  const today = dateOnly(new Date());
  const since = new Date();
  since.setDate(since.getDate() - 90);
  const attendanceStart = dateOnly(since);
  const homeworkStart = new Date();
  homeworkStart.setDate(homeworkStart.getDate() - 30);
  const homeworkStartDate = dateOnly(homeworkStart);

  const [enrollmentResponse, attendanceResponse, feeResponse, examResultResponse, testResultResponse] = await Promise.all([
    supabase.from('enrollments')
      .select('student_id, status, class_id, section_id, classes(name), sections(name)')
      .in('student_id', learnerIds)
      .eq('status', 'active'),
    supabase.from('attendance')
      .select('id, student_id, date, status')
      .in('student_id', learnerIds)
      .gte('date', attendanceStart)
      .lte('date', today)
      .order('date', { ascending: false })
      .limit(1000),
    supabase.from('student_fees')
      .select('student_id, pending, status, due_date')
      .in('student_id', learnerIds),
    supabase.from('exam_results')
      .select('id, student_id, exam_id, subject_id, marks, grade, status, created_at, exams(name, start_date, end_date, status), subjects(name, max_marks)')
      .in('student_id', learnerIds)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase.from('test_results')
      .select('id, student_id, test_id, marks, percentage, grade, status, created_at, tests(name, date, max_marks, subjects(name, max_marks))')
      .in('student_id', learnerIds)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  for (const response of [enrollmentResponse, attendanceResponse, feeResponse, examResultResponse, testResultResponse]) {
    if (response.error) throw response.error;
  }

  const enrollments = (enrollmentResponse.data || []) as unknown as {
    student_id: string; class_id: string; section_id: string | null;
    classes: Relation<{ name: string }>; sections: Relation<{ name: string }>;
  }[];
  const enrollmentByStudent = new Map<string, typeof enrollments[number]>();
  enrollments.forEach((enrollment) => {
    if (!enrollmentByStudent.has(enrollment.student_id)) enrollmentByStudent.set(enrollment.student_id, enrollment);
  });

  const attendanceRows = attendanceResponse.data || [];
  const fees = feeResponse.data || [];
  const examRows = (examResultResponse.data || []) as unknown as {
    id: string; student_id: string; exam_id: string; subject_id: string; marks: unknown; grade: string | null; created_at: string;
    exams: Relation<{ name: string; start_date: string | null; end_date: string | null; status: string }>;
    subjects: Relation<{ name: string; max_marks: unknown }>;
  }[];
  const testRows = (testResultResponse.data || []) as unknown as {
    id: string; student_id: string; test_id: string; marks: unknown; percentage: unknown; grade: string | null; created_at: string;
    tests: Relation<{ name: string; date: string | null; max_marks: unknown; subjects: Relation<{ name: string; max_marks: unknown }> }>;
  }[];

  const resultItems: ParentResultItem[] = [
    ...examRows.map((row): ParentResultItem => {
      const exam = one(row.exams);
      const subject = one(row.subjects);
      const marks = numeric(row.marks);
      const maxMarks = numeric(subject?.max_marks);
      return {
        id: `exam-${row.id}`,
        studentId: row.student_id,
        studentName: linkedLearners.find((student) => student.id === row.student_id)?.full_name || 'Learner',
        assessmentName: exam?.name || 'Published examination',
        subjectName: subject?.name || null,
        marks,
        maxMarks,
        percentage: marks !== null && maxMarks !== null && maxMarks > 0 ? Math.round((marks / maxMarks) * 1000) / 10 : null,
        grade: row.grade,
        date: exam?.end_date || exam?.start_date || row.created_at?.slice(0, 10) || null,
        kind: 'exam',
      };
    }),
    ...testRows.map((row): ParentResultItem => {
      const test = one(row.tests);
      const subject = one(test?.subjects);
      const marks = numeric(row.marks);
      const maxMarks = numeric(test?.max_marks) ?? numeric(subject?.max_marks);
      const storedPercentage = numeric(row.percentage);
      return {
        id: `test-${row.id}`,
        studentId: row.student_id,
        studentName: linkedLearners.find((student) => student.id === row.student_id)?.full_name || 'Learner',
        assessmentName: test?.name || 'Published test',
        subjectName: subject?.name || null,
        marks,
        maxMarks,
        percentage: storedPercentage ?? (marks !== null && maxMarks !== null && maxMarks > 0 ? Math.round((marks / maxMarks) * 1000) / 10 : null),
        grade: row.grade,
        date: test?.date || row.created_at?.slice(0, 10) || null,
        kind: 'test',
      };
    }),
  ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const latestAverageByStudent = new Map<string, number | null>();
  for (const learner of linkedLearners) {
    const rows = resultItems.filter((item) => item.studentId === learner.id && item.percentage !== null);
    if (!rows.length) { latestAverageByStudent.set(learner.id, null); continue; }
    const latestAssessment = rows[0];
    const latestGroup = `${latestAssessment.kind}:${latestAssessment.assessmentName}:${latestAssessment.date || ''}`;
    latestAverageByStudent.set(learner.id, average(rows.filter((item) => `${item.kind}:${item.assessmentName}:${item.date || ''}` === latestGroup).map((item) => item.percentage!)));
  }

  const classIds = [...new Set(enrollments.map((item) => item.class_id))];
  const homeworkResponse = classIds.length
    ? await supabase.from('homework')
      .select('id, title, description, due_date, class_id, section_id, subject_id, status, classes(name), subjects(name)')
      .in('class_id', classIds)
      .eq('status', 'published')
      .gte('due_date', homeworkStartDate)
      .order('due_date', { ascending: true })
      .limit(100)
    : { data: [], error: null };
  if (homeworkResponse.error) throw homeworkResponse.error;

  const homeworkRows = (homeworkResponse.data || []) as unknown as {
    id: string; title: string; description: string | null; due_date: string; class_id: string; section_id: string | null; subject_id: string;
    classes: Relation<{ name: string }>; subjects: Relation<{ name: string }>;
  }[];
  const homeworkIds = homeworkRows.map((item) => item.id);
  const submissionResponse = homeworkIds.length
    ? await supabase.from('homework_submissions')
      .select('homework_id, student_id, status, marks, feedback')
      .in('homework_id', homeworkIds)
      .in('student_id', learnerIds)
    : { data: [], error: null };
  if (submissionResponse.error) throw submissionResponse.error;
  const submissionByKey = new Map((submissionResponse.data || []).map((row) => [`${row.homework_id}:${row.student_id}`, row] as const));

  const homework: ParentHomeworkItem[] = [];
  for (const item of homeworkRows) {
    const classInfo = one(item.classes);
    const subjectInfo = one(item.subjects);
    for (const learner of linkedLearners) {
      const enrollment = enrollmentByStudent.get(learner.id);
      if (!enrollment || enrollment.class_id !== item.class_id || (item.section_id && enrollment.section_id !== item.section_id)) continue;
      const submission = submissionByKey.get(`${item.id}:${learner.id}`);
      homework.push({
        id: item.id,
        title: item.title,
        description: item.description,
        dueDate: item.due_date,
        studentId: learner.id,
        studentName: learner.full_name,
        className: classInfo?.name || one(enrollment.classes)?.name || null,
        subjectName: subjectInfo?.name || null,
        submissionStatus: submission?.status || null,
        marks: numeric(submission?.marks),
        feedback: submission?.feedback || null,
      });
    }
  }
  homework.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const noticeResponse = await supabase.from('notices')
    .select('id, title, content, audience, class_id, section_id, publish_date, expiry_date, priority, attachment_url, status')
    .eq('status', 'published')
    .in('audience', ['everyone', 'parents', 'class', 'section'])
    .lte('publish_date', today)
    .or(`expiry_date.is.null,expiry_date.gte.${today}`)
    .order('publish_date', { ascending: false })
    .limit(50);
  if (noticeResponse.error) throw noticeResponse.error;

  const notices: ParentNoticeItem[] = ((noticeResponse.data || []) as unknown as {
    id: string; title: string; content: string; audience: string; class_id: string | null; section_id: string | null;
    publish_date: string | null; expiry_date: string | null; priority: string; attachment_url: string | null;
  }[]).filter((notice) => {
    if (notice.audience === 'everyone' || notice.audience === 'parents') return true;
    return enrollments.some((enrollment) => notice.audience === 'class'
      ? enrollment.class_id === notice.class_id
      : notice.audience === 'section' && Boolean(notice.section_id) && enrollment.section_id === notice.section_id);
  }).slice(0, 12).map((notice) => ({
    id: notice.id,
    title: notice.title,
    content: notice.content,
    publishDate: notice.publish_date,
    expiryDate: notice.expiry_date,
    priority: notice.priority,
    attachmentUrl: notice.attachment_url,
  }));

  const learners: ParentLearnerSummary[] = linkedLearners.map((learner) => {
    const attendance = attendanceRows.filter((row) => row.student_id === learner.id && row.status !== 'leave' && row.status !== 'excused');
    const attended = attendance.reduce((sum, row) => sum + (row.status === 'present' || row.status === 'late' ? 1 : row.status === 'half_day' ? 0.5 : 0), 0);
    const feeRows = fees.filter((row) => row.student_id === learner.id && !['paid', 'waived'].includes(row.status));
    const enrollment = enrollmentByStudent.get(learner.id);
    return {
      id: learner.id,
      fullName: learner.full_name,
      admissionNumber: learner.admission_number,
      className: one(enrollment?.classes)?.name || null,
      sectionName: one(enrollment?.sections)?.name || null,
      attendancePercent: attendance.length ? Math.round((attended / attendance.length) * 100) : null,
      pendingFees: Math.round(feeRows.reduce((sum, row) => sum + Math.max(0, numeric(row.pending) || 0), 0) * 100) / 100,
      latestAverage: latestAverageByStudent.get(learner.id) ?? null,
    };
  });

  const studentNameById = new Map(linkedLearners.map((student) => [student.id, student.full_name]));
  const attendance: ParentAttendanceItem[] = attendanceRows.slice(0, 20).map((row) => ({
    id: row.id,
    studentId: row.student_id,
    studentName: studentNameById.get(row.student_id) || 'Learner',
    date: row.date,
    status: row.status,
  }));

  return { learners, homework: homework.slice(0, 30), results: resultItems.slice(0, 30), notices, attendance };
}
