import { schoolWeek, WEEK } from '@/lib/schoolWeek';

export function SchoolWeekField({ value, onChange }: {
  value?: string[] | null;
  onChange: (days: string[]) => void;
}) {
  const days = schoolWeek(value);
  return (
    <fieldset className="space-y-3 rounded-xl border bg-muted/20 p-4">
      <legend className="px-1 text-sm font-semibold">School week</legend>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span>{days.length} working {days.length === 1 ? 'day' : 'days'} per week</span>
        <div className="flex gap-3 text-primary font-medium">
          {[5, 6].map(n => (
            <button key={n} type="button" className="hover:underline" onClick={() => onChange(WEEK.slice(0, n))}>
              Mon–{WEEK[n - 1].slice(0, 3)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {WEEK.map(day => {
          const selected = days.includes(day);
          return (
            <button key={day} type="button" aria-label={day} aria-pressed={selected}
              disabled={selected && days.length === 1}
              onClick={() => onChange(selected ? days.filter(d => d !== day) : [...days, day])}
              className={`rounded-lg border py-2.5 text-sm font-medium ${selected ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-muted'}`}>
              {day.slice(0, 3)}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">New lessons and monthly attendance fills use these days. Existing lessons and attendance stay on record.</p>
    </fieldset>
  );
}
