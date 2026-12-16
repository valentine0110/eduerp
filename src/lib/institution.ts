export type InstitutionProfile = {
  value: string;
  label: string;
  learner: string;
  learners: string;
  staff: string;
  staffPlural: string;
  academicUnit: string;
  academicUnits: string;
  leader: string;
  recordLabel: string;
};

export const INSTITUTION_PROFILES: InstitutionProfile[] = [
  { value: 'k12', label: 'K-12 School', learner: 'Student', learners: 'Students', staff: 'Teacher', staffPlural: 'Teachers', academicUnit: 'Class', academicUnits: 'Classes', leader: 'Principal', recordLabel: 'Report Card' },
  { value: 'college', label: 'College / Higher Education', learner: 'Student', learners: 'Students', staff: 'Faculty Member', staffPlural: 'Faculty', academicUnit: 'Programme', academicUnits: 'Programmes', leader: 'Dean', recordLabel: 'Academic Record' },
  { value: 'university', label: 'University', learner: 'Student', learners: 'Students', staff: 'Faculty Member', staffPlural: 'Faculty', academicUnit: 'Course', academicUnits: 'Courses', leader: 'Registrar', recordLabel: 'Academic Transcript' },
  { value: 'academy', label: 'Coaching & Prep Academy', learner: 'Learner', learners: 'Learners', staff: 'Instructor', staffPlural: 'Instructors', academicUnit: 'Batch', academicUnits: 'Batches', leader: 'Academic Director', recordLabel: 'Progress Record' },
  { value: 'vocational', label: 'Vocational & Technical Institute', learner: 'Trainee', learners: 'Trainees', staff: 'Trainer', staffPlural: 'Trainers', academicUnit: 'Programme', academicUnits: 'Programmes', leader: 'Institute Director', recordLabel: 'Competency Record' },
  { value: 'private', label: 'Tutoring / Learning Centre', learner: 'Learner', learners: 'Learners', staff: 'Tutor', staffPlural: 'Tutors', academicUnit: 'Session', academicUnits: 'Sessions', leader: 'Centre Director', recordLabel: 'Learning Record' },
  { value: 'early-learning', label: 'Early Learning Centre', learner: 'Child', learners: 'Children', staff: 'Educator', staffPlural: 'Educators', academicUnit: 'Group', academicUnits: 'Groups', leader: 'Centre Director', recordLabel: 'Development Record' },
  { value: 'language', label: 'Language Institute', learner: 'Learner', learners: 'Learners', staff: 'Instructor', staffPlural: 'Instructors', academicUnit: 'Course', academicUnits: 'Courses', leader: 'Academic Director', recordLabel: 'Language Progress Record' },
  { value: 'special-education', label: 'Special Education Centre', learner: 'Learner', learners: 'Learners', staff: 'Specialist', staffPlural: 'Specialists', academicUnit: 'Programme', academicUnits: 'Programmes', leader: 'Centre Director', recordLabel: 'Individual Learning Record' },
];

export function getInstitutionProfile(type?: string | null): InstitutionProfile {
  return INSTITUTION_PROFILES.find((profile) => profile.value === type) || INSTITUTION_PROFILES[0];
}

function hexToHsl(hex?: string | null) {
  const normalized = hex?.replace('#', '').trim();
  if (!normalized || !/^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(normalized)) return null;

  const expanded = normalized.length === 3
    ? normalized.split('').map((character) => `${character}${character}`).join('')
    : normalized;
  const red = parseInt(expanded.slice(0, 2), 16) / 255;
  const green = parseInt(expanded.slice(2, 4), 16) / 255;
  const blue = parseInt(expanded.slice(4, 6), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const delta = max - min;
  const saturation = delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;

  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return `${Math.round(hue)} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%`;
}

export function applyInstitutionBranding(settings: { primary_color?: string | null; secondary_color?: string | null }) {
  if (typeof document === 'undefined') return;
  const primary = hexToHsl(settings.primary_color);
  const secondary = hexToHsl(settings.secondary_color);
  const root = document.documentElement;

  if (primary) {
    root.style.setProperty('--primary', primary);
    root.style.setProperty('--sidebar-primary', primary);
  }
  if (secondary) {
    root.style.setProperty('--ring', secondary);
    root.style.setProperty('--sidebar-ring', secondary);
  }
}
