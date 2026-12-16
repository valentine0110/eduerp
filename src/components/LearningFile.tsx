import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { attachmentHref } from '@/lib/attachment';
import { supabase } from '@/lib/supabase';

interface Props {
  source: string;
  filename?: string;
  className?: string;
  children: ReactNode;
}

export default function LearningFile({ source, filename, className, children }: Props) {
  if (!source.startsWith('school-file:')) {
    const href = attachmentHref(source);
    if (!href) return <span>Attachment unavailable</span>;
    return <a href={href} download={filename || href.startsWith('data:')} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
  }

  async function download() {
    try {
      const { data, error } = await supabase.from('learning_files').select('content').eq('id', source.slice(12)).single();
      if (error || !data?.content?.startsWith('data:')) throw new Error();
      const href = attachmentHref(data.content);
      if (!href) throw new Error();
      const link = document.createElement('a');
      link.href = href;
      link.download = filename || '';
      link.click();
    } catch {
      toast.error('Could not download this attachment. Check your access and try again.');
    }
  }

  return <button type="button" onClick={download} className={className}>{children}</button>;
}
