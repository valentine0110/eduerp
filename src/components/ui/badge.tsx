import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border select-none',
  {
    variants: {
      variant: {
        default:
          'border-primary/30 bg-primary/15 text-primary shadow-2xs hover:bg-primary/25',
        secondary:
          'border-border/70 bg-secondary/80 text-secondary-foreground hover:bg-secondary',
        destructive:
          'border-rose-500/30 bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500/25',
        outline:
          'border-border/80 bg-background/50 text-foreground hover:bg-accent',
        success:
          'border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-500/25',
        warning:
          'border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25',
        info:
          'border-blue-500/30 bg-blue-500/15 text-blue-800 dark:text-blue-300 hover:bg-blue-500/25',
        purple:
          'border-purple-500/30 bg-purple-500/15 text-purple-800 dark:text-purple-300 hover:bg-purple-500/25',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

function Badge({ className, variant, dot, children, ...props }: BadgeProps) {
  const dotColor = {
    default: 'bg-primary ring-1 ring-primary/40',
    secondary: 'bg-secondary-foreground/70',
    destructive: 'bg-rose-500 ring-1 ring-rose-400/50',
    outline: 'bg-foreground/70',
    success: 'bg-emerald-500 ring-1 ring-emerald-400/50',
    warning: 'bg-amber-500 ring-1 ring-amber-400/50',
    info: 'bg-blue-500 ring-1 ring-blue-400/50',
    purple: 'bg-purple-500 ring-1 ring-purple-400/50',
  }[variant || 'default'];

  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotColor)} />}
      <span>{children}</span>
    </div>
  );
}

export { Badge, badgeVariants };
