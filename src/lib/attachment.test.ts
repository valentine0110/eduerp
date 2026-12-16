import { it, expect } from 'vitest';
import { attachmentHref } from './attachment';

it('rejects executable attachment URLs and retains safe legacy files', () => {
  expect(attachmentHref(' java\nscript:alert(1)')).toBeUndefined();
  expect(attachmentHref('data:text/html;base64,SGk=')).toBeUndefined();
  expect(attachmentHref('data:application/pdf;base64,SGk=')).toBe('data:application/pdf;base64,SGk=');
  expect(attachmentHref('https://example.org/test')).toBe('https://example.org/test');
});
