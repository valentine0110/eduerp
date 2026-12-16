import { cn } from '@/lib/utils';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  trend?: { value: number; isPositive: boolean; label?: string };
  className?: string;
  colorScheme?: 'blue' | 'emerald' | 'indigo' | 'purple' | 'amber' | 'rose';
}

const colorMap = {
  blue: {
    bg: 'from-blue-500/15 via-blue-500/5 to-transparent',
    iconBg: 'bg-blue-500/15 text-blue-500 dark:text-blue-400 border-blue-500/25 shadow-blue-500/10',
    accentBorder: 'group-hover:border-blue-500/40',
  },
  emerald: {
    bg: 'from-emerald-500/15 via-emerald-500/5 to-transparent',
    iconBg: 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 border-emerald-500/25 shadow-emerald-500/10',
    accentBorder: 'group-hover:border-emerald-500/40',
  },
  indigo: {
    bg: 'from-indigo-500/15 via-indigo-500/5 to-transparent',
    iconBg: 'bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 border-indigo-500/25 shadow-indigo-500/10',
    accentBorder: 'group-hover:border-indigo-500/40',
  },
  purple: {
    bg: 'from-purple-500/15 via-purple-500/5 to-transparent',
    iconBg: 'bg-purple-500/15 text-purple-500 dark:text-purple-400 border-purple-500/25 shadow-purple-500/10',
    accentBorder: 'group-hover:border-purple-500/40',
  },
  amber: {
    bg: 'from-amber-500/15 via-amber-500/5 to-transparent',
    iconBg: 'bg-amber-500/15 text-amber-500 dark:text-amber-400 border-amber-500/25 shadow-amber-500/10',
    accentBorder: 'group-hover:border-amber-500/40',
  },
  rose: {
    bg: 'from-rose-500/15 via-rose-500/5 to-transparent',
    iconBg: 'bg-rose-500/15 text-rose-500 dark:text-rose-400 border-rose-500/25 shadow-rose-500/10',
    accentBorder: 'group-hover:border-rose-500/40',
  },
};

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  className,
  colorScheme = 'indigo',
}: StatCardProps) {
  const scheme = colorMap[colorScheme] || colorMap.indigo;

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-2xl border border-border/70 bg-card p-4 sm:p-5 shadow-sm',
        scheme.accentBorder,
        className
      )}
    >
      <div className="relative flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground pr-2">
          {title}
        </p>
        <div
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-xl border shadow-xs transition-all duration-300 ',
            scheme.iconBg
          )}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <div className="relative mt-4 min-w-0">
        <p className="text-lg sm:text-xl lg:text-2xl xl:text-3xl font-semibold tracking-tight text-foreground tabular-nums break-words">
          {value}
        </p>

        {description && (
          <p className="mt-1 text-xs text-muted-foreground leading-normal line-clamp-1 truncate">
            {description}
          </p>
        )}

        {trend && (
          <div className="mt-3 flex items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold backdrop-blur-xs shadow-2xs',
                trend.isPositive
                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-500/30'
              )}
            >
              {trend.isPositive ? (
                <TrendingUp className="h-3 w-3" />
              ) : (
                <TrendingDown className="h-3 w-3" />
              )}
              <span>
                {trend.isPositive ? '+' : '-'}
                {Math.abs(trend.value)}%
              </span>
            </span>
            {trend.label && (
              <span className="text-[11px] text-muted-foreground font-medium">
                {trend.label}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
