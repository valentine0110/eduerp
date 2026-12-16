import { allowedResourceType } from './files';

export function attachmentHref(value?: string | null): string | undefined {
  if (!value) return;
  if (value.startsWith('data:')) {
    const [header, payload] = value.split(',', 2);
    const mime = header.match(/^data:([^;]+);base64$/i)?.[1];
    if (mime && allowedResourceType(mime) && payload && /^[a-z0-9+/]+=*$/i.test(payload)) return value;
    return;
  }
  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {
    return;
  }
}
