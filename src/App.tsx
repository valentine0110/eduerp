import SchoolDataGate from '@/components/SchoolDataGate';
import { lazy, Suspense, type ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/hooks/useAuth';
import { ModuleProvider } from '@/hooks/useModules';
import AuthGuard from '@/components/AuthGuard';
import ModuleGuard from '@/components/ModuleGuard';
import AppLayout from '@/components/AppLayout';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Loader2 } from 'lucide-react';
import type { ModuleKey, UserRole } from '@/types';

// Lazy loaded page modules
const WorkspacePage = lazy(() => import('@/modules/workspace/WorkspacePage'));
const AnalyticsPage = lazy(() => import('@/modules/dashboard/DashboardPage').then(module => ({ default: module.AdminDashboard })));
const HomePage = lazy(() => import('@/pages/HomePage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const LoginPage = lazy(() => import('@/modules/auth/LoginPage'));
const ForgotPasswordPage = lazy(() => import('@/modules/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/modules/auth/ResetPasswordPage'));
const DashboardPage = lazy(() => import('@/modules/dashboard/DashboardPage'));
const StudentsPage = lazy(() => import('@/modules/students/StudentsPage'));
const StudentDetailPage = lazy(() => import('@/modules/students/StudentDetailPage'));
const TeachersPage = lazy(() => import('@/modules/teachers/TeachersPage'));
const ParentAccessPage = lazy(() => import('@/modules/parents/ParentAccessPage'));
const ClassesPage = lazy(() => import('@/modules/classes/ClassesPage'));
const SectionsPage = lazy(() => import('@/modules/sections/SectionsPage'));
const SubjectsPage = lazy(() => import('@/modules/subjects/SubjectsPage'));
const AttendancePage = lazy(() => import('@/modules/attendance/AttendancePage'));
const HomeworkPage = lazy(() => import('@/modules/homework/HomeworkPage'));
const TestsPage = lazy(() => import('@/modules/tests/TestsPage'));
const ExamsPage = lazy(() => import('@/modules/exams/ExamsPage'));
const ResultsPage = lazy(() => import('@/modules/results/ResultsPage'));
const ReportCardPage = lazy(() => import('@/modules/results/ReportCardPage'));
const TimetablePage = lazy(() => import('@/modules/timetable/TimetablePage'));
const FeesPage = lazy(() => import('@/modules/fees/FeesPage'));
const NoticesPage = lazy(() => import('@/modules/notices/NoticesPage'));
const MaterialsPage = lazy(() => import('@/modules/materials/MaterialsPage'));
const DocumentsPage = lazy(() => import('@/modules/documents/DocumentsPage'));
const CertificatesPage = lazy(() => import('@/modules/certificates/CertificatesPage'));
const AdmissionsPage = lazy(() => import('@/modules/admissions/AdmissionsPage'));
const LibraryPage = lazy(() => import('@/modules/library/LibraryPage'));
const TransportPage = lazy(() => import('@/modules/transport/TransportPage'));
const LeavePage = lazy(() => import('@/modules/leave/LeavePage'));
const ReportsPage = lazy(() => import('@/modules/reports/ReportsPage'));
const SettingsPage = lazy(() => import('@/modules/settings/SettingsPage'));
const AiAssistantPage = lazy(() => import('@/modules/ai/AiAssistantPage'));
const ClassSubjectNotesPage = lazy(() => import('@/modules/academics/ClassSubjectNotesPage'));

function PageLoader() {
  return (
    <div className="flex min-h-[400px] w-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

function ModuleRoute({
  children,
  moduleKey,
  roles,
}: {
  children: ReactNode;
  moduleKey: ModuleKey;
  roles: UserRole[];
}) {
  return (
    <ModuleGuard moduleKey={moduleKey} roles={roles}>
      {children}
    </ModuleGuard>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ModuleProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Auth routes */}
              <Route path="/auth/login" element={<LoginPage />} />
              <Route path="/auth/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/auth/reset-password" element={<ResetPasswordPage />} />

              {/* App routes - protected */}
              <Route path="/app" element={<AuthGuard><SchoolDataGate><AppLayout /></SchoolDataGate></AuthGuard>}>
                <Route index element={<Navigate to="dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="analytics" element={<ModuleRoute moduleKey="dashboard" roles={['admin']}><AnalyticsPage /></ModuleRoute>} />
                <Route path="workspace" element={<ModuleRoute moduleKey="settings" roles={['admin']}><WorkspacePage /></ModuleRoute>} />
                <Route path="students" element={<ModuleRoute moduleKey="students" roles={['admin', 'teacher']}><StudentsPage /></ModuleRoute>} />
                <Route path="students/:id" element={<ModuleRoute moduleKey="students" roles={['admin', 'teacher']}><StudentDetailPage /></ModuleRoute>} />
                <Route path="teachers" element={<ModuleRoute moduleKey="teachers" roles={['admin']}><TeachersPage /></ModuleRoute>} />
                <Route path="parents" element={<ModuleRoute moduleKey="students" roles={['admin']}><ParentAccessPage /></ModuleRoute>} />
                <Route path="classes" element={<ModuleRoute moduleKey="classes" roles={['admin', 'teacher']}><ClassesPage /></ModuleRoute>} />
                <Route path="sections" element={<ModuleRoute moduleKey="sections" roles={['admin']}><SectionsPage /></ModuleRoute>} />
                <Route path="subjects" element={<ModuleRoute moduleKey="subjects" roles={['admin', 'teacher']}><SubjectsPage /></ModuleRoute>} />
                <Route path="attendance" element={<ModuleRoute moduleKey="attendance" roles={['admin', 'teacher']}><AttendancePage /></ModuleRoute>} />
                <Route path="homework" element={<ModuleRoute moduleKey="homework" roles={['admin', 'teacher']}><HomeworkPage /></ModuleRoute>} />
                <Route path="tests" element={<ModuleRoute moduleKey="tests" roles={['admin', 'teacher']}><TestsPage /></ModuleRoute>} />
                <Route path="exams" element={<ModuleRoute moduleKey="exams" roles={['admin', 'teacher']}><ExamsPage /></ModuleRoute>} />
                <Route path="results" element={<ModuleRoute moduleKey="results" roles={['admin', 'teacher']}><ResultsPage /></ModuleRoute>} />
                <Route path="report-card" element={<ModuleRoute moduleKey="results" roles={['admin', 'teacher']}><ReportCardPage /></ModuleRoute>} />
                <Route path="timetable" element={<ModuleRoute moduleKey="timetable" roles={['admin', 'teacher']}><TimetablePage /></ModuleRoute>} />
                <Route path="fees" element={<ModuleRoute moduleKey="fees" roles={['admin']}><FeesPage /></ModuleRoute>} />
                <Route path="notices" element={<ModuleRoute moduleKey="notices" roles={['admin', 'teacher']}><NoticesPage /></ModuleRoute>} />
                <Route path="materials" element={<ModuleRoute moduleKey="study_materials" roles={['admin', 'teacher']}><MaterialsPage /></ModuleRoute>} />
                <Route path="documents" element={<ModuleRoute moduleKey="documents" roles={['admin']}><DocumentsPage /></ModuleRoute>} />
                <Route path="certificates" element={<ModuleRoute moduleKey="certificates" roles={['admin']}><CertificatesPage /></ModuleRoute>} />
                <Route path="admissions" element={<ModuleRoute moduleKey="admissions" roles={['admin']}><AdmissionsPage /></ModuleRoute>} />
                <Route path="library" element={<ModuleRoute moduleKey="library" roles={['admin', 'teacher']}><LibraryPage /></ModuleRoute>} />
                <Route path="transport" element={<ModuleRoute moduleKey="transport" roles={['admin']}><TransportPage /></ModuleRoute>} />
                <Route path="leave" element={<ModuleRoute moduleKey="staff_leave" roles={['admin', 'teacher']}><LeavePage /></ModuleRoute>} />
                <Route path="notes" element={<ModuleRoute moduleKey="homework" roles={['admin', 'teacher']}><ClassSubjectNotesPage /></ModuleRoute>} />
                <Route path="reports" element={<ModuleRoute moduleKey="reports" roles={['admin']}><ReportsPage /></ModuleRoute>} />
                <Route path="settings" element={<ModuleRoute moduleKey="settings" roles={['admin']}><SettingsPage /></ModuleRoute>} />
                <Route path="ai-assistant" element={<ModuleRoute moduleKey="settings" roles={['admin']}><AiAssistantPage /></ModuleRoute>} />
              </Route>

              {/* Public Portal & 404 */}
              <Route path="/" element={<HomePage />} />
              <Route path="/portal" element={<HomePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </ModuleProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
