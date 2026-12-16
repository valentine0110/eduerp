export type UploadKind = 'image' | 'learning-resource' | 'document';

const RULES: Record<UploadKind, { maxBytes: number; allowed: RegExp; label: string }> = {
  image: {
    maxBytes: 2 * 1024 * 1024,
    allowed: /^image\/(png|jpeg|webp)$/i,
    label: 'PNG, JPG, or WEBP image',
  },
  'learning-resource': {
    maxBytes: 5 * 1024 * 1024,
    allowed: /^(application\/pdf|application\/(msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document|vnd\.openxmlformats-officedocument\.presentationml\.presentation)|image\/(png|jpeg|webp)|video\/mp4)$/i,
    label: 'PDF, Word, PowerPoint, MP4, PNG, JPG, or WEBP file',
  },
  document: {
    maxBytes: 5 * 1024 * 1024,
    allowed: /^(application\/pdf|application\/(msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|image\/(png|jpeg|webp))$/i,
    label: 'PDF, Word, PNG, JPG, or WEBP file',
  },
};

/** Client-side guard only. The same checks must be enforced by Storage policies/server code. */
export function validateUpload(file: File, kind: UploadKind): string | null {
  const rule = RULES[kind];
  if (!rule.allowed.test(file.type)) return `Choose a ${rule.label}.`;
  if (file.size > rule.maxBytes) return `Choose a file smaller than ${Math.round(rule.maxBytes / 1024 / 1024)} MB.`;
  return null;
}

export function allowedResourceType(mime: string): boolean {
  return RULES['learning-resource'].allowed.test(mime) || mime === 'text/plain';
}
