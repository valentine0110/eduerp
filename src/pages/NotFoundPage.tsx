import { Button } from '@/components/ui/button';
import { FileQuestion, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary mb-4">
        <FileQuestion className="h-8 w-8" />
      </div>
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Page not found</h1>
      <p className="mt-2 text-sm text-muted-foreground max-w-md">
        Sorry, we couldn't find the page you're looking for. It might have been moved, deleted, or never existed.
      </p>
      <div className="mt-6 flex gap-4">
        <Button
          onClick={() => navigate('/app/dashboard')}
          className="inline-flex items-center gap-2"
        >
          <Home className="h-4 w-4" />
          Back to Dashboard
        </Button>
        <Button
          variant="outline"
          onClick={() => navigate('/')}
        >
          Home Portal
        </Button>
      </div>
    </div>
  );
}
