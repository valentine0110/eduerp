import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LockKeyhole,
  Mail,
  Phone,
  School,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { schoolService as dataService } from '@/services/dataService';

/** Public landing page: no student lookup or personally identifiable student data. */
export default function HomePage() {
  const settings = useMemo(() => dataService.getSettings(), []);
  const institutionName = settings.name || 'SchoolERP';

  return (
    <div className="min-h-screen overflow-hidden bg-[#f7fafb] text-slate-900 selection:bg-teal-100 selection:text-teal-950">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-3" aria-label={`${institutionName} home`}>
            {settings.logo_url ? (
              <img src={settings.logo_url} alt={`${institutionName} crest`} className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1" />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-800 text-white shadow-sm">
                <School className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-slate-950 sm:text-base">{institutionName}</p>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-teal-800">School operations portal</p>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-slate-500 md:flex">
              <ShieldCheck className="h-4 w-4 text-teal-700" /> Private by design
            </span>
            <Link to="/auth/login">
              <Button size="sm" className="h-10 gap-2 rounded-xl bg-teal-800 px-4 text-xs font-bold text-white shadow-sm hover:bg-teal-900 sm:px-5">
                <LockKeyhole className="h-3.5 w-3.5" /> Secure sign in <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative border-b border-slate-200/70 px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-16 h-[28rem] w-[28rem] rounded-full bg-teal-200/35 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-[18%] h-72 w-72 rounded-full bg-cyan-100/55 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-3.5 py-2 text-[11px] font-bold text-teal-900 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-teal-600" /> A clearer way to manage school life
              </div>
              <h1 className="mt-6 text-[2.7rem] font-black leading-[1.04] tracking-[-0.055em] text-slate-950 sm:text-5xl lg:text-[3.8rem]">
                One school. One workspace. <span className="text-teal-800">Every detail in place.</span>
              </h1>
              <p className="mt-6 max-w-xl text-sm leading-7 text-slate-600 sm:text-base sm:leading-8">
                A central portal for school teams and invited families to access the tools and information relevant to them—from academic workflows to everyday campus operations.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to="/auth/login">
                  <Button size="lg" className="h-12 w-full gap-2 rounded-xl bg-teal-800 px-5 text-sm font-bold text-white shadow-md shadow-teal-900/10 hover:bg-teal-900 sm:w-auto">
                    Open your portal <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                {settings.email && <a href={`mailto:${settings.email}`} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-bold text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50">
                  Contact the school <Mail className="h-4 w-4" />
                </a>}
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Role-specific access</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-teal-700" /> Private student records</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[560px]">
              <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-teal-200/70 via-white to-cyan-100/70" />
              <div className="relative overflow-hidden rounded-[1.6rem] border border-slate-200 bg-white shadow-[0_28px_80px_-36px_rgba(15,23,42,0.25)]">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><School className="h-5 w-5" /></div>
                    <div><p className="text-sm font-extrabold text-slate-900">Institution workspace</p><p className="mt-0.5 text-[11px] text-slate-500">A single place for daily operations</p></div>
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">Access controlled</span>
                </div>
                <div className="grid grid-cols-2 gap-3 bg-slate-50/80 p-4 sm:gap-4 sm:p-6">
                  <PortalTile icon={Users} title="People directory" description="Student, family and staff records" />
                  <PortalTile icon={CalendarCheck} title="Daily workflows" description="Attendance, timetable and tasks" />
                  <PortalTile icon={BookOpen} title="Teaching & learning" description="Classes, coursework and results" />
                  <PortalTile icon={FileText} title="Office operations" description="Documents, notices and reports" />
                </div>
                <div className="flex items-start gap-3 border-t border-slate-200 px-5 py-4 sm:px-6">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><LockKeyhole className="h-4 w-4" /></div>
                  <div><p className="text-xs font-bold text-slate-800">No public student search</p><p className="mt-1 text-[11px] leading-5 text-slate-500">Personal academic details are shown only inside the appropriate signed-in account.</p></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-teal-800">Designed around real roles</p>
              <h2 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">The right information for the right people.</h2>
              <p className="mt-3 text-sm leading-7 text-slate-600">Workflows are organized by responsibilities, with access managed by the institution.</p>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <Principle icon={GraduationCap} title="Faculty & staff" description="Reach permitted teaching and administrative workflows without navigating unrelated tools." />
              <Principle icon={Users} title="Parents & guardians" description="Access information for children explicitly linked to the signed-in family account." />
              <Principle icon={ClipboardCheck} title="School administration" description="Manage institutional settings, permissions, records and day-to-day operations in one workspace." />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-7 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2"><School className="h-4 w-4 text-teal-800" /><span className="font-semibold text-slate-700">{institutionName}</span><span>· Secure institutional portal</span></div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {settings.phone && <span className="inline-flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />{settings.phone}</span>}
            {settings.email && <a href={`mailto:${settings.email}`} className="inline-flex items-center gap-1.5 transition-colors hover:text-teal-800"><Mail className="h-3.5 w-3.5" />{settings.email}</a>}
          </div>
        </div>
      </footer>
    </div>
  );
}

function PortalTile({ icon: Icon, title, description }: { icon: typeof School; title: string; description: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-teal-200 sm:p-5">
    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Icon className="h-4 w-4" /></div>
    <h3 className="mt-4 text-xs font-extrabold text-slate-900">{title}</h3>
    <p className="mt-1.5 text-[11px] leading-5 text-slate-500">{description}</p>
  </div>;
}

function Principle({ icon: Icon, title, description }: { icon: typeof School; title: string; description: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Icon className="h-5 w-5" /></div>
    <h3 className="mt-4 text-sm font-extrabold text-slate-900">{title}</h3>
    <p className="mt-2 text-xs leading-6 text-slate-600">{description}</p>
  </div>;
}
