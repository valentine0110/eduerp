import { toast } from 'sonner';
export function reportSchoolError(error: unknown): void {
  const message = error instanceof Error ? error.message : 'The operation could not be completed. Please try again.';
  toast.error('Changes were not completed', { description: message, duration: 8000 });
}
