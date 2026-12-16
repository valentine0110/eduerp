import { SchoolWeekField } from './SchoolWeekField';
import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo, useEffect } from 'react';
import {
  PageHeader,
  StatCard,
  Badge,
  Button,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui';
import {
  Settings,
  Building,
  Building2,
  Layers,
  Calendar,
  History,
  CheckCircle2,
  AlertCircle,
  Plus,
  Save,
  Shield,
  Sparkles,
  Check,
  X,
  Info,
  Download,
  Upload,
  Database,
  Award,
  Trash2,
  Edit,
  RefreshCw,
  DollarSign,
  Globe,
  FileDown,
  FileUp,
  Palette,
  Sun,
  Moon,
  Type,
  PanelLeft,
  Accessibility,
  LayoutDashboard,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import { applyInstitutionBranding, getInstitutionProfile, INSTITUTION_PROFILES } from '@/lib/institution';
import { validateUpload } from '@/lib/files';
import { OPTIONAL_MODULES, MODULE_INFO, type ModuleKey, type AcademicYear, type SchoolSettings, type GradeConfig } from '@/types';
import StaffAccessPanel from './StaffAccessPanel';
import { useAuth } from '@/hooks/useAuth';
import { useInterfacePreferences } from '@/hooks/useInterfacePreferences';
import { isSupabaseConfigured } from '@/lib/supabase';
import { loadSchoolPalette } from '@/services/schoolPaletteService';

function isValidHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

const THEME_PRESETS = [
  { id: 'teal', name: 'Campus Teal', description: 'Balanced and modern', primary: '#0f766e', secondary: '#38bdf8' },
  { id: 'indigo', name: 'Academic Indigo', description: 'Focused and confident', primary: '#4338ca', secondary: '#818cf8' },
  { id: 'blue', name: 'Classic Blue', description: 'Traditional and trusted', primary: '#1d4ed8', secondary: '#60a5fa' },
  { id: 'emerald', name: 'Forest Green', description: 'Calm and grounded', primary: '#047857', secondary: '#34d399' },
  { id: 'rose', name: 'Warm Rose', description: 'Distinctive but restrained', primary: '#be123c', secondary: '#fb7185' },
  { id: 'slate', name: 'Minimal Slate', description: 'Neutral and understated', primary: '#334155', secondary: '#94a3b8' },
] as const;

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab && ['profile', 'appearance', 'academic-years', 'modules', 'staff-access', 'grading', 'data-center', 'audit-logs'].includes(tab) ? tab : 'profile';
  });
  const { user } = useAuth();
  const { preferences, updatePreferences, updateDashboardPreferences, resetPreferences, syncStatus } = useInterfacePreferences(user?.id);
  const [appearanceSaved, setAppearanceSaved] = useState(false);
  const [paletteSyncMessage, setPaletteSyncMessage] = useState<string | null>(null);

  // --- Tab 1: Profile State ---
  const [settings, setSettings] = useState<SchoolSettings>(() => dataService.getSettings());
  const [savedPalette, setSavedPalette] = useState(() => ({ primary_color: settings.primary_color, secondary_color: settings.secondary_color }));
  const [paletteDirty, setPaletteDirty] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  // --- Tab 2: Modules State ---
  const [modules, setModules] = useState(() => dataService.getModules());
  const [confirmDisableModule, setConfirmDisableModule] = useState<ModuleKey | null>(null);
  const [moduleSearch, setModuleSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const visibleModules = modules.filter(mod => {
    const optional = !mod.is_core && OPTIONAL_MODULES.includes(mod.module_key);
    const matches = moduleFilter === 'all' || (moduleFilter === 'optional' && optional)
      || (moduleFilter === 'disabled' && !mod.is_enabled);
    return matches && [mod.name, mod.description].join(' ').toLowerCase().includes(moduleSearch.trim().toLowerCase());
  });
  const [moduleError, setModuleError] = useState<string | null>(null);

  // --- Tab 3: Grading Scales State ---
  const [grades, setGrades] = useState<GradeConfig[]>(() => dataService.getGradingScales());
  const [isGradeModalOpen, setIsGradeModalOpen] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeConfig | null>(null);
  const [gradeForm, setGradeForm] = useState<Omit<GradeConfig, 'id'>>({
    name: '',
    min_percentage: 0,
    max_percentage: 100,
    description: '',
    is_passing: true,
    display_order: 1,
  });

  // --- Tab 4: Academic Years State ---
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>(() => dataService.getAcademicYears());
  const [isYearModalOpen, setIsYearModalOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
  const [newYearName, setNewYearName] = useState('');
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');
  const [newIsCurrent, setNewIsCurrent] = useState(false);
  const [newYearStatus, setNewYearStatus] = useState<AcademicYear['status']>('active');

  // --- Tab 5: Data & Backup Center State ---
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [newInstitutionName, setNewInstitutionName] = useState('');

  // --- Tab 6: Audit Logs State ---
  const [auditLogs, setAuditLogs] = useState(() => dataService.getAuditLogs());
  const institution = getInstitutionProfile(settings.institution_type);

  useEffect(() => {
    let active = true;
    void loadSchoolPalette().then((palette) => {
      if (!active || !palette) return;
      setSettings((current) => ({
        ...current,
        primary_color: palette.primary_color,
        secondary_color: palette.secondary_color,
      }));
      setSavedPalette({ primary_color: palette.primary_color, secondary_color: palette.secondary_color });
      setPaletteDirty(false);
      applyInstitutionBranding(palette);
    });
    return () => { active = false; };
  }, []);

  // Logo upload from device
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const error = validateUpload(file, 'image');
    if (error) {
      setImportStatus({ type: 'error', message: error });
      e.currentTarget.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setSettings((prev) => ({ ...prev, logo_url: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  // Save Settings
  const handleSaveProfile = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    // The Institution Profile tab no longer edits colors; keep the last committed palette intact.
    const profileUpdate = {
      ...settings,
      primary_color: savedPalette.primary_color,
      secondary_color: savedPalette.secondary_color,
    };
    const updated = await dataService.updateSettings(profileUpdate);
    setSettings(updated);
    applyInstitutionBranding(updated);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 4000);

    } catch (error) { reportSchoolError(error); }
  };

  const handleSelectThemePreset = (preset: typeof THEME_PRESETS[number]) => {
    const next = { ...settings, primary_color: preset.primary, secondary_color: preset.secondary };
    setSettings(next);
    setPaletteDirty(true);
    applyInstitutionBranding(next);
    setAppearanceSaved(false);
  };

  const handleSaveAppearanceBranding = async () => {
    try {
    if (!isValidHexColor(settings.primary_color) || !isValidHexColor(settings.secondary_color)) {
      setPaletteSyncMessage('Enter valid six-digit hex colors (for example, #0F766E) before saving.');
      return;
    }
    const updated = await dataService.updateSettings({
      primary_color: settings.primary_color,
      secondary_color: settings.secondary_color,
    });
    setSettings(previous => ({ ...previous, primary_color: updated.primary_color, secondary_color: updated.secondary_color }));
    setSavedPalette({ primary_color: updated.primary_color, secondary_color: updated.secondary_color });
    setPaletteDirty(false);
    applyInstitutionBranding(updated);
    setAppearanceSaved(true);
    setPaletteSyncMessage(null);
    setPaletteSyncMessage(isSupabaseConfigured ? 'School branding saved to the shared database.' : 'Saved in the local preview.');
    window.setTimeout(() => setAppearanceSaved(false), 3500);

    } catch (error) { reportSchoolError(error); }
  };

  // Toggle Module
  const handleToggleModule = async (key: ModuleKey, enable: boolean) => {
    try {
    setModuleError(null);
    if (!enable) {
      // Prompt confirmation on disable
      setConfirmDisableModule(key);
    } else {
      const res = await dataService.toggleModule(key, true);
      if (res.success) {
        setModules(dataService.getModules());
      } else {
        setModuleError(res.message || 'Cannot enable module.');
      }
    }

    } catch (error) { reportSchoolError(error); }
  };

  const handleConfirmDisable = async () => {
    try {
    if (!confirmDisableModule) return;
    const res = await dataService.toggleModule(confirmDisableModule, false);
    if (res.success) {
      setModules(dataService.getModules());
      setConfirmDisableModule(null);
    } else {
      setModuleError(res.message || 'Cannot disable module.');
      setConfirmDisableModule(null);
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Grading Scales Handlers
  const handleOpenAddGrade = () => {
    setEditingGrade(null);
    setGradeForm({
      name: '',
      min_percentage: 0,
      max_percentage: 100,
      description: '',
      is_passing: true,
      display_order: grades.length + 1,
    });
    setIsGradeModalOpen(true);
  };

  const handleOpenEditGrade = (grade: GradeConfig) => {
    setEditingGrade(grade);
    setGradeForm({
      name: grade.name,
      min_percentage: grade.min_percentage,
      max_percentage: grade.max_percentage,
      description: grade.description || '',
      is_passing: grade.is_passing,
      display_order: grade.display_order,
    });
    setIsGradeModalOpen(true);
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!gradeForm.name.trim()) return;

    let updatedGrades: GradeConfig[];
    if (editingGrade) {
      updatedGrades = grades.map((g) =>
        g.id === editingGrade.id ? { ...g, ...gradeForm } : g
      );
    } else {
      const newGrade: GradeConfig = {
        ...gradeForm,
        id: crypto.randomUUID(),
      };
      updatedGrades = [...grades, newGrade];
    }
    updatedGrades.sort((a, b) => a.display_order - b.display_order);
    await dataService.updateGradingScales(updatedGrades);
    setGrades(updatedGrades);
    setIsGradeModalOpen(false);
    setEditingGrade(null);

    } catch (error) { reportSchoolError(error); }
  };

  const handleDeleteGrade = async (id: string) => {
    try {
    if (!confirm('Are you sure you want to delete this grade tier?')) return;
    const updated = grades.filter((g) => g.id !== id);
    await dataService.updateGradingScales(updated);
    setGrades(updated);

    } catch (error) { reportSchoolError(error); }
  };

  // Academic Year Handlers
  const handleOpenAddYear = () => {
    setEditingYear(null);
    setNewYearName('');
    setNewStartDate('');
    setNewEndDate('');
    setNewIsCurrent(false);
    setNewYearStatus('active');
    setIsYearModalOpen(true);
  };

  const handleOpenEditYear = (year: AcademicYear) => {
    setEditingYear(year);
    setNewYearName(year.name);
    setNewStartDate(year.start_date);
    setNewEndDate(year.end_date);
    setNewIsCurrent(year.is_current);
    setNewYearStatus(year.status);
    setIsYearModalOpen(true);
  };

  const handleSaveYear = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!newYearName.trim() || !newStartDate || !newEndDate) {
      alert('Please fill in year name and date ranges.');
      return;
    }

    if (editingYear) {
      await dataService.updateAcademicYear(editingYear.id, {
        name: newYearName.trim(),
        start_date: newStartDate,
        end_date: newEndDate,
        status: newYearStatus,
        is_current: newIsCurrent,
      });
    } else {
      await dataService.createAcademicYear({
        name: newYearName.trim(),
        start_date: newStartDate,
        end_date: newEndDate,
        status: newYearStatus,
        is_current: newIsCurrent,
      });
    }

    setAcademicYears(dataService.getAcademicYears());
    setIsYearModalOpen(false);
    setEditingYear(null);
    setNewYearName('');
    setNewStartDate('');
    setNewEndDate('');
    setNewIsCurrent(false);
    setNewYearStatus('active');

    } catch (error) { reportSchoolError(error); }
  };

  const handleDeleteYear = async (id: string) => {
    try {
    if (!confirm('Are you sure you want to delete this academic session?')) return;
    const res = await dataService.deleteAcademicYear(id);
    if (res.success) {
      setAcademicYears(dataService.getAcademicYears());
    } else {
      alert(res.message || 'Cannot delete academic year.');
    }

    } catch (error) { reportSchoolError(error); }
  };

  // Set Current Academic Year
  const handleSetCurrentYear = async (id: string) => {
    try {
    await dataService.setCurrentAcademicYear(id);
    setAcademicYears(dataService.getAcademicYears());

    } catch (error) { reportSchoolError(error); }
  };

  // Data & Backup Center Handlers
  const handleExportBackup = () => {
    const json = dataService.exportDatabase();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (settings.name || 'school-erp').toLowerCase().replace(/\s+/g, '-');
    a.download = `${slug}-records-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/json' || file.size > 10 * 1024 * 1024) {
      setImportStatus({ type: 'error', message: 'Choose a JSON backup smaller than 10 MB.' });
      e.currentTarget.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = async (event) => {
    try {
      const content = event.target?.result as string;
      const res = await dataService.importDatabase(content);
      if (res.success) {
        setImportStatus({ type: 'success', message: res.message || 'Database restored successfully!' });
        setSettings(dataService.getSettings());
        setModules(dataService.getModules());
        setAcademicYears(dataService.getAcademicYears());
        setGrades(dataService.getGradingScales());
        setAuditLogs(dataService.getAuditLogs());
      } else {
        setImportStatus({ type: 'error', message: res.message || 'Import failed.' });
      }

    } catch (error) { reportSchoolError(error); }
  };
    reader.readAsText(file);
  };

  const handleInitializeBlankSchool = async () => {
    try {
    if (!newInstitutionName.trim()) {
      alert('Please enter an institution name.');
      return;
    }
    await dataService.initializeBlankInstitution(newInstitutionName.trim());
    setSettings(dataService.getSettings());
    setAcademicYears(dataService.getAcademicYears());
    setGrades(dataService.getGradingScales());
    setAuditLogs(dataService.getAuditLogs());
    setIsResetModalOpen(false);
    setNewInstitutionName('');
    alert(`Successfully initialized blank workspace for "${newInstitutionName}".`);

    } catch (error) { reportSchoolError(error); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institution Settings & Administration"
        description="Configure your institution’s identity, terminology, modules, academic calendar, grading approach, and data controls."
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1.5 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8 max-w-7xl">
          <TabsTrigger className="min-h-9 h-auto whitespace-normal px-2 py-2 text-[11px] leading-tight" value="profile">Institution Profile</TabsTrigger>
          <TabsTrigger className="min-h-9 h-auto whitespace-normal px-2 py-2 text-[11px] leading-tight" value="appearance">Customization</TabsTrigger>
          <TabsTrigger className="min-h-9 h-auto whitespace-normal px-2 py-2 text-[11px] leading-tight" value="modules">Modules</TabsTrigger>
          <TabsTrigger className="min-h-9 h-auto whitespace-normal px-2 py-2 text-[11px] leading-tight" value="grading">Grading</TabsTrigger>
          <TabsTrigger className="min-h-9 h-auto whitespace-normal px-2 py-2 text-[11px] leading-tight" value="academic-years">Academic Years</TabsTrigger>
          <TabsTrigger className="min-h-9 h-auto whitespace-normal px-2 py-2 text-[11px] leading-tight" value="data-center">Data &amp; Backup</TabsTrigger>
          <TabsTrigger className="min-h-9 h-auto whitespace-normal px-2 py-2 text-[11px] leading-tight" value="staff-access">Staff Access</TabsTrigger>
          <TabsTrigger className="min-h-9 h-auto whitespace-normal px-2 py-2 text-[11px] leading-tight" value="audit-logs">Audit Logs</TabsTrigger>
        </TabsList>

        {/* =========================================
            Tab 1: School Profile
        ========================================= */}
        <TabsContent value="profile" className="space-y-6">
          {profileSaved && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-800 dark:text-emerald-300 text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span>Institution profile and branding updated successfully!</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setProfileSaved(false)}>
                Dismiss
              </Button>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <Building className="h-4 w-4 text-primary" /> Institutional Profile & Branding
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-5 sm:space-y-6">
                {/* Institution Logo & Identity */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl border border-border/70 bg-muted/30">
                  <div className="flex items-center gap-3.5">
                    {settings.logo_url ? (
                      <img
                        src={settings.logo_url}
                        alt="Institution Logo"
                        className="h-16 w-16 object-contain rounded-xl border-2 border-primary/40 bg-background p-1 shadow-xs"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-xl border-2 border-dashed border-border flex items-center justify-center bg-background text-primary font-bold text-xl shadow-xs">
                        🎓
                      </div>
                    )}
                    <div>
                      <h4 className="font-bold text-sm text-foreground">Institution Logo / Crest</h4>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Upload custom institution crest, seal, or emblem (PNG, SVG, or JPG).
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:ml-auto">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-input bg-background hover:bg-muted text-xs font-semibold cursor-pointer shadow-2xs transition-colors">
                      <FileUp className="h-3.5 w-3.5 text-primary" />
                      <span>Upload Device Logo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoUpload}
                      />
                    </label>

                    {settings.logo_url && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs text-destructive hover:bg-destructive/10"
                        onClick={() => setSettings({ ...settings, logo_url: null })}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="md:col-span-2">
                    <label className="text-xs font-semibold text-foreground">Institution Legal Name *</label>
                    <Input
                      required
                      value={settings.name}
                      onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">Institution Type</label>
                    <select
                      value={settings.institution_type || 'k12'}
                      onChange={(e) => setSettings({ ...settings, institution_type: e.target.value })}
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      {INSTITUTION_PROFILES.map((profile) => (
                        <option key={profile.value} value={profile.value}>{profile.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs sm:grid-cols-4 sm:gap-3 sm:p-4">
                  <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Operating model</p><p className="mt-1 truncate font-bold text-foreground">{institution.label}</p></div>
                  <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">People</p><p className="mt-1 truncate font-bold text-foreground">{institution.learners}</p></div>
                  <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Teaching team</p><p className="mt-1 truncate font-bold text-foreground">{institution.staffPlural}</p></div>
                  <div className="min-w-0"><p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Academic units</p><p className="mt-1 truncate font-bold text-foreground">{institution.academicUnits}</p></div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-foreground">Institution ID</label>
                    <Input
                      value={settings.school_code || ''}
                      onChange={(e) => setSettings({ ...settings, school_code: e.target.value })}
                      placeholder="e.g. SA-2025"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">Currency Symbol &amp; Code</label>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      <select
                        value={settings.currency_symbol || '$'}
                        onChange={(e) => setSettings({ ...settings, currency_symbol: e.target.value })}
                        className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm focus:outline-none"
                      >
                        <option value="$">$ (USD/CAD/AUD)</option>
                        <option value="₹">₹ (INR)</option>
                        <option value="€">€ (EUR)</option>
                        <option value="£">£ (GBP)</option>
                        <option value="AED">AED</option>
                        <option value="₦">₦ (NGN)</option>
                        <option value="¥">¥ (JPY/CNY)</option>
                        <option value="R">R (ZAR)</option>
                        <option value="₱">₱ (PHP)</option>
                        <option value="S$">S$ (SGD)</option>
                      </select>
                      <Input
                        value={settings.currency_code || 'USD'}
                        onChange={(e) => setSettings({ ...settings, currency_code: e.target.value.toUpperCase() })}
                        placeholder="USD"
                        className="uppercase font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">System Date Format</label>
                    <select
                      value={settings.date_format || 'DD/MM/YYYY'}
                      onChange={(e) => setSettings({ ...settings, date_format: e.target.value })}
                      className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none"
                    >
                      <option value="DD/MM/YYYY">DD/MM/YYYY (e.g. 20/10/2026)</option>
                      <option value="MM/DD/YYYY">MM/DD/YYYY (e.g. 10/20/2026)</option>
                      <option value="YYYY-MM-DD">YYYY-MM-DD (e.g. 2026-10-20)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-foreground">Affiliation Board / Accreditation</label>
                    <Input
                      value={settings.board || 'CBSE'}
                      onChange={(e) => setSettings({ ...settings, board: e.target.value })}
                      placeholder="e.g. CBSE, ICSE, Cambridge, IB, State Board, Autonomous"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">Affiliation Number</label>
                    <Input
                      value={settings.affiliation_number || ''}
                      onChange={(e) => setSettings({ ...settings, affiliation_number: e.target.value })}
                      placeholder="e.g. CBSE/AFF/93021"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">Registration / Accreditation No</label>
                    <Input
                      value={settings.registration_number || ''}
                      onChange={(e) => setSettings({ ...settings, registration_number: e.target.value })}
                      placeholder="e.g. REG/2012/8892"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-foreground">{institution.leader} / Institution Head</label>
                    <Input
                      value={settings.principal_name || ''}
                      onChange={(e) => setSettings({ ...settings, principal_name: e.target.value })}
                      placeholder="Dr. Rajesh Sharma"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">Deputy Head / Academic Lead</label>
                    <Input
                      value={settings.vice_principal_name || ''}
                      onChange={(e) => setSettings({ ...settings, vice_principal_name: e.target.value })}
                      placeholder="Mrs. Ananya Sen"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground">Full Campus Address</label>
                  <Input
                    value={settings.address || ''}
                    onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                    placeholder="123 Education Boulevard, Tech City"
                    className="mt-1"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-foreground">Official Phone Number</label>
                    <Input
                      value={settings.phone || ''}
                      onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                      placeholder="+91 80 2345 6789"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">Official Email Address</label>
                    <Input
                      type="email"
                      value={settings.email || ''}
                      onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                      placeholder="contact@sunriseacademy.edu"
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-foreground">Website URL</label>
                    <Input
                      value={settings.website || ''}
                      onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                      placeholder="https://sunriseacademy.edu"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground">Institution Motto / Tagline</label>
                  <Input
                    value={settings.motto || ''}
                    onChange={(e) => setSettings({ ...settings, motto: e.target.value })}
                    placeholder="Excellence in Education and Character"
                    className="mt-1"
                  />
                </div>

                <SchoolWeekField value={settings.working_days}
                  onChange={working_days => setSettings({ ...settings, working_days })} />

                <div className="flex justify-stretch sm:justify-end pt-2 sm:pt-4">
                  <Button type="submit" className="w-full sm:w-auto">
                    <Save className="mr-2 h-4 w-4" /> Save Institution Profile
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* =========================================
            Customization Center
        ========================================= */}
        <TabsContent value="appearance" className="space-y-6">
          <div className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-primary p-2.5 text-primary-foreground"><Palette className="h-5 w-5" /></div>
              <div>
                <h2 className="font-bold text-foreground">Make this workspace yours</h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">Preview school brand colors, tune your personal workspace, and choose which dashboard panels stay visible. Personal preferences save automatically.</p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border/70 bg-background px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
              <span className={`h-2 w-2 rounded-full ${syncStatus === 'synced' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {syncStatus === 'synced' ? 'Synced to account' : isSupabaseConfigured && user?.id ? 'Saved on this device · cloud sync unavailable' : 'Saved in this browser'}
            </span>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><Palette className="h-4 w-4 text-primary" /> School brand palette</CardTitle>
              <p className="text-xs text-muted-foreground">These accent colors are used across buttons, highlights, focus rings and selected navigation. Choose a preset or use custom colors.</p>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {THEME_PRESETS.map((preset) => {
                  const active = settings.primary_color.toLowerCase() === preset.primary && settings.secondary_color.toLowerCase() === preset.secondary;
                  return (
                    <button
                      type="button"
                      key={preset.id}
                      onClick={() => handleSelectThemePreset(preset)}
                      aria-pressed={active}
                      className={`rounded-2xl border p-4 text-left transition-colors ${active ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'border-border/80 bg-background hover:border-primary/40 hover:bg-accent/50'}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-foreground">{preset.name}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{preset.description}</p>
                        </div>
                        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card">
                          {active ? <Check className="h-4 w-4 text-primary" /> : <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: preset.primary }} />}
                        </span>
                      </div>
                      <div className="mt-4 flex items-center gap-2">
                        <span className="h-7 w-10 rounded-lg shadow-sm" style={{ backgroundColor: preset.primary }} />
                        <span className="h-7 w-10 rounded-lg shadow-sm" style={{ backgroundColor: preset.secondary }} />
                        <span className="ml-auto rounded-lg px-3 py-1.5 text-[10px] font-bold text-white" style={{ backgroundColor: preset.primary }}>Preview</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-4 rounded-2xl border border-border/70 bg-muted/25 p-4 md:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-foreground">Primary accent</label>
                  <div className="mt-2 flex items-center gap-3">
                    <input type="color" aria-label="Primary accent color" value={settings.primary_color || '#0f766e'} onChange={(event) => { const next = { ...settings, primary_color: event.target.value }; setSettings(next); setPaletteDirty(true); applyInstitutionBranding(next); setAppearanceSaved(false); }} className="h-10 w-14 cursor-pointer rounded-lg border border-border bg-background p-1" />
                    <Input aria-label="Primary accent hex value" value={settings.primary_color || '#0f766e'} onChange={(event) => { const value = event.target.value; setSettings((current) => ({ ...current, primary_color: value })); setPaletteDirty(true); if (/^#[0-9a-f]{6}$/i.test(value)) applyInstitutionBranding({ primary_color: value, secondary_color: settings.secondary_color }); setAppearanceSaved(false); }} className="font-mono text-xs" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground">Secondary accent</label>
                  <div className="mt-2 flex items-center gap-3">
                    <input type="color" aria-label="Secondary accent color" value={settings.secondary_color || '#38bdf8'} onChange={(event) => { const next = { ...settings, secondary_color: event.target.value }; setSettings(next); setPaletteDirty(true); applyInstitutionBranding(next); setAppearanceSaved(false); }} className="h-10 w-14 cursor-pointer rounded-lg border border-border bg-background p-1" />
                    <Input aria-label="Secondary accent hex value" value={settings.secondary_color || '#38bdf8'} onChange={(event) => { const value = event.target.value; setSettings((current) => ({ ...current, secondary_color: value })); setPaletteDirty(true); if (/^#[0-9a-f]{6}$/i.test(value)) applyInstitutionBranding({ primary_color: settings.primary_color, secondary_color: value }); setAppearanceSaved(false); }} className="font-mono text-xs" />
                  </div>
                </div>
                <div className="md:col-span-2 flex flex-col gap-3 rounded-xl border border-border/70 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground">Live brand preview</p>
                    <p className="mt-1 text-xs text-muted-foreground">{settings.name || 'Your institution'} · sample action and selection colors</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground">Primary action</span>
                      <span className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary">Selected item</span>
                      <span className="h-8 w-8 rounded-lg border border-border bg-background shadow-inner" />
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {paletteDirty && <Button type="button" variant="outline" onClick={() => { const next = { ...settings, ...savedPalette }; setSettings(next); setPaletteDirty(false); setAppearanceSaved(false); setPaletteSyncMessage(null); applyInstitutionBranding(next); }}>Discard preview</Button>}
                    <Button type="button" onClick={handleSaveAppearanceBranding} className="shrink-0">
                      <Save className="h-4 w-4" /> Save school palette
                    </Button>
                  </div>
                </div>
                {appearanceSaved && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300 md:col-span-2"><CheckCircle2 className="mr-1 inline h-4 w-4" />{isSupabaseConfigured ? 'School palette saved to the database.' : 'School palette saved in the preview.'}</p>}
                {paletteSyncMessage && <p role="status" className="text-xs text-muted-foreground md:col-span-2">{paletteSyncMessage}</p>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><PanelLeft className="h-4 w-4 text-primary" /> Personal workspace</CardTitle>
              <p className="text-xs text-muted-foreground">These preferences affect your interface, not other staff members or school records.</p>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <p className="text-xs font-semibold text-foreground">Interface theme</p>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {([{ value: 'light', title: 'Light workspace', detail: 'Bright, clean and print-friendly', Icon: Sun }, { value: 'dark', title: 'Dark workspace', detail: 'Low-glare dark surfaces', Icon: Moon }] as const).map(({ value, title, detail, Icon }) => (
                    <button type="button" key={value} onClick={() => updatePreferences({ theme: value })} aria-pressed={preferences.theme === value} className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-colors ${preferences.theme === value ? 'border-primary bg-primary/5 ring-2 ring-primary/15' : 'border-border/80 hover:bg-accent/50'}`}>
                      <span className="rounded-xl bg-muted p-2.5 text-primary"><Icon className="h-5 w-5" /></span>
                      <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-foreground">{title}</span><span className="mt-1 block text-xs text-muted-foreground">{detail}</span></span>
                      {preferences.theme === value && <Check className="h-4 w-4 shrink-0 text-primary" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-foreground">Workspace density</label>
                  <select value={preferences.density} onChange={(event) => updatePreferences({ density: event.target.value as typeof preferences.density })} className="mt-2 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                    <option value="compact">Compact — more content</option>
                    <option value="comfortable">Comfortable — balanced</option>
                    <option value="spacious">Spacious — more breathing room</option>
                  </select>
                </div>
                <div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-foreground"><Type className="h-4 w-4 text-primary" /> Interface text size</label>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {([{ value: 'small', label: 'Small', glyph: 'A' }, { value: 'default', label: 'Default', glyph: 'A' }, { value: 'large', label: 'Large', glyph: 'A' }] as const).map((item) => (
                      <button type="button" key={item.value} onClick={() => updatePreferences({ fontScale: item.value })} aria-pressed={preferences.fontScale === item.value} className={`rounded-xl border px-2 py-2.5 ${preferences.fontScale === item.value ? 'border-primary bg-primary/5 text-primary' : 'border-border/80 text-foreground hover:bg-accent/50'}`}>
                        <span className={`block font-bold ${item.value === 'small' ? 'text-xs' : item.value === 'large' ? 'text-xl' : 'text-base'}`}>{item.glyph}</span>
                        <span className="mt-1 block text-[10px] font-semibold">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <button type="button" onClick={() => updatePreferences({ sidebarCollapsed: !preferences.sidebarCollapsed })} aria-pressed={preferences.sidebarCollapsed} className="flex items-center justify-between gap-3 rounded-xl border border-border/80 p-4 text-left hover:bg-accent/40">
                  <span className="flex items-start gap-3"><PanelLeft className="mt-0.5 h-4 w-4 text-primary" /><span><span className="block text-xs font-bold text-foreground">Collapsed sidebar</span><span className="mt-1 block text-xs text-muted-foreground">{preferences.sidebarCollapsed ? 'More space for page content' : 'Show labels in navigation'}</span></span></span>
                  <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${preferences.sidebarCollapsed ? 'bg-primary' : 'bg-muted-foreground/30'}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${preferences.sidebarCollapsed ? 'translate-x-4' : 'translate-x-0.5'}`} /></span>
                </button>
                <button type="button" onClick={() => updatePreferences({ reducedMotion: !preferences.reducedMotion })} aria-pressed={preferences.reducedMotion} className="flex items-center justify-between gap-3 rounded-xl border border-border/80 p-4 text-left hover:bg-accent/40">
                  <span className="flex items-start gap-3"><Accessibility className="mt-0.5 h-4 w-4 text-primary" /><span><span className="block text-xs font-bold text-foreground">Reduce animations</span><span className="mt-1 block text-xs text-muted-foreground">Limit transitions and motion effects</span></span></span>
                  <span className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${preferences.reducedMotion ? 'bg-primary' : 'bg-muted-foreground/30'}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${preferences.reducedMotion ? 'translate-x-4' : 'translate-x-0.5'}`} /></span>
                </button>
              </div>
              <div className="flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-muted-foreground">Your preferences save automatically. Cloud syncing requires the included Supabase migration.</p>
                <Button type="button" variant="outline" onClick={resetPreferences}><RotateCcw className="h-4 w-4" /> Reset personal preferences</Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base"><LayoutDashboard className="h-4 w-4 text-primary" /> Dashboard layout</CardTitle>
              <p className="text-xs text-muted-foreground">Choose which admin dashboard panels appear. These options also apply to the dashboard customization controls.</p>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {([
                  ['showQuickActions', 'Quick actions', 'Shortcuts to common tasks'],
                  ['showFinance', 'Financial insights', 'Collected and pending fees'],
                  ['showAnalytics', 'Analytics', 'Master switch for dashboard charts'],
                  ['showActivity', 'Activity feed', 'Recent actions and updates'],
                ] as const).map(([key, label, description]) => {
                  const enabled = preferences.dashboard[key];
                  return (
                    <button type="button" key={key} onClick={() => updateDashboardPreferences({ [key]: !enabled })} aria-pressed={enabled} className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${enabled ? 'border-primary/40 bg-primary/5' : 'border-border/80 bg-background hover:bg-accent/40'}`}>
                      <span className={`mt-0.5 rounded-lg p-1.5 ${enabled ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{enabled ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</span>
                      <span><span className="block text-xs font-bold text-foreground">{label}</span><span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">{description}</span><span className={`mt-2 inline-block text-[10px] font-bold ${enabled ? 'text-emerald-700 dark:text-emerald-300' : 'text-muted-foreground'}`}>{enabled ? 'VISIBLE' : 'HIDDEN'}</span></span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
                <div>
                  <h3 className="text-xs font-bold text-foreground">Individual analytics panels</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Choose the graphs that matter to your school's daily workflow.</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {([
                      ['showEnrollmentByClass', 'Enrollment by class'],
                      ['showStudentDemographics', 'Student demographics'],
                      ['showAttendanceBreakdown', 'Attendance status breakdown'],
                      ['showAcademicPerformance', 'Exam performance trend'],
                    ] as const).map(([key, label]) => {
                      const enabled = preferences.dashboard[key];
                      return (
                        <button type="button" key={key} onClick={() => updateDashboardPreferences({ [key]: !enabled })} aria-pressed={enabled} className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${enabled ? 'border-primary/40 bg-primary/5 text-foreground' : 'border-border/80 bg-background text-muted-foreground hover:bg-accent/40'}`}>
                          <span>{label}</span>
                          {enabled ? <Eye className="h-4 w-4 shrink-0 text-primary" /> : <EyeOff className="h-4 w-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-foreground" htmlFor="dashboard-chart-palette">Analytics color palette</label>
                  <p className="mt-1 text-xs text-muted-foreground">Choose the colors used by dashboard charts.</p>
                  <select id="dashboard-chart-palette" value={preferences.dashboard.chartPalette} onChange={(event) => updateDashboardPreferences({ chartPalette: event.target.value as typeof preferences.dashboard.chartPalette })} className="mt-3 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring">
                    <option value="campus">Campus teal</option>
                    <option value="ocean">Ocean blue</option>
                    <option value="forest">Forest green</option>
                    <option value="sunset">Sunset contrast</option>
                  </select>
                  <div className="mt-3 flex gap-2" aria-label="Chart palette preview">
                    {(preferences.dashboard.chartPalette === 'ocean' ? ['#0369a1', '#0ea5e9', '#14b8a6', '#60a5fa', '#2563eb'] : preferences.dashboard.chartPalette === 'forest' ? ['#166534', '#65a30d', '#0d9488', '#84cc16', '#a3e635'] : preferences.dashboard.chartPalette === 'sunset' ? ['#be123c', '#ea580c', '#f59e0b', '#7c3aed', '#db2777'] : ['#0f766e', '#38bdf8', '#6366f1', '#f59e0b', '#f43f5e']).map((color) => <span key={color} className="h-6 flex-1 rounded-md" style={{ backgroundColor: color }} />)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* =========================================
            Tab 2: Module Selection
        ========================================= */}
        <TabsContent value="modules" className="space-y-6">
          {/* Free modules banner */}
          <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h3 className="font-semibold">{modules.filter(m => m.is_enabled).length} of {modules.length} modules enabled</h3>
              <p className="mt-1 text-xs text-muted-foreground">Turning off a module hides it across the school. Its records are preserved.</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input aria-label="Search modules" placeholder="Search modules" value={moduleSearch}
                onChange={event => setModuleSearch(event.target.value)} />
              <select aria-label="Filter modules" className="rounded-md border bg-background px-3 py-2 text-sm"
                value={moduleFilter} onChange={event => setModuleFilter(event.target.value)}>
                <option value="all">All modules</option>
                <option value="optional">Optional</option>
                <option value="disabled">Disabled</option>
              </select>
            </div>
          </div>
          {!visibleModules.length && (
            <p className="text-sm text-muted-foreground">No matching modules. <button className="text-primary underline"
              onClick={() => { setModuleSearch(''); setModuleFilter('all'); }}>Clear filters</button></p>
          )}

          {moduleError && (
            <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                <span>{moduleError}</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setModuleError(null)}>
                Dismiss
              </Button>
            </div>
          )}

          {/* Module cards grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleModules.map((mod) => {
              const info = MODULE_INFO[mod.module_key];
              const isOptional = !mod.is_core && OPTIONAL_MODULES.includes(mod.module_key);

              return (
                <Card
                  key={mod.id}
                  className={`flex flex-col justify-between transition-all ${
                    mod.is_enabled ? 'border-primary/40 bg-card' : 'opacity-70 bg-muted/20'
                  }`}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <CardTitle className="text-base font-bold flex items-center gap-2">
                          <span>{mod.name}</span>
                          {!isOptional && <Badge variant="secondary" className="text-[10px]">Core</Badge>}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground line-clamp-2">
                          {mod.description || info?.description || 'Institutional ERP capability.'}
                        </p>
                      </div>

                      <Badge variant={mod.is_enabled ? 'success' : 'outline'}>
                        {mod.is_enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    </div>
                  </CardHeader>

                  <CardContent className="pt-2 border-t flex items-center justify-between text-xs">
                    <div>
                      {mod.dependencies && mod.dependencies.length > 0 ? (
                        <div className="text-[11px] text-muted-foreground">
                          Requires: {mod.dependencies.map(key => MODULE_INFO[key as ModuleKey]?.name ?? key).join(', ')}
                        </div>
                      ) : (
                        <div className="text-[11px] text-muted-foreground">Standalone module</div>
                      )}
                    </div>

                    <div>
                      {!isOptional ? (
                        <span className="text-[11px] text-muted-foreground italic">Always Active</span>
                      ) : (
                        <Button
                          size="sm"
                          variant={mod.is_enabled ? 'outline' : 'default'}
                          className="h-7 text-xs font-semibold"
                          onClick={() => handleToggleModule(mod.module_key, !mod.is_enabled)}
                        >
                          {mod.is_enabled ? 'Turn Off' : 'Turn On'}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* =========================================
            Tab: Staff Login Provisioning & RBAC
        ========================================= */}
        <TabsContent value="staff-access" className="space-y-6">
          <StaffAccessPanel />
        </TabsContent>

        {/* =========================================
            Tab 3: Grading Scale Customization
        ========================================= */}
        <TabsContent value="grading" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <Award className="h-4 w-4 text-primary" /> Institutional Grading Scales &amp; Criteria
              </h3>
              <p className="text-xs text-muted-foreground">
                Define and customize letter grades, minimum percentage thresholds, and passing criteria across exams and report cards.
              </p>
            </div>
            <Button size="sm" onClick={handleOpenAddGrade} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add Grade Tier
            </Button>
          </div>

          <Card>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-left text-sm min-w-[650px]">
                <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                  <tr>
                    <th className="px-4 py-3 w-16 text-center">Rank</th>
                    <th className="px-4 py-3">Grade Label</th>
                    <th className="px-4 py-3">Percentage Range</th>
                    <th className="px-4 py-3">Evaluation Descriptor</th>
                    <th className="px-4 py-3 text-center">Passing Grade?</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {grades.map((g) => (
                    <tr key={g.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 text-center font-mono text-xs text-muted-foreground">
                        #{g.display_order}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="font-black text-sm px-2.5 py-0.5 border-primary/40 bg-primary/10 text-primary">
                          {g.name}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold font-mono text-foreground">
                        {g.min_percentage}% &ndash; {g.max_percentage}%
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {g.description || 'Standard academic achievement'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge variant={g.is_passing ? 'success' : 'destructive'} className="text-[10px]">
                          {g.is_passing ? 'Pass' : 'Fail / Remedial'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={() => handleOpenEditGrade(g)}
                            title="Edit Grade Tier"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                            onClick={() => handleDeleteGrade(g.id)}
                            title="Delete Grade Tier"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* =========================================
            Tab 4: Academic Years Management
        ========================================= */}
        <TabsContent value="academic-years" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-foreground">Academic Sessions &amp; Calendars</h3>
              <p className="text-xs text-muted-foreground">
                Manage past, current, and upcoming academic sessions for student enrollment, historical records, and exams.
              </p>
            </div>
            <Button size="sm" onClick={handleOpenAddYear} className="gap-1.5">
              <Plus className="h-4 w-4" /> Add Academic Session
            </Button>
          </div>

          <Card>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-left text-sm min-w-[650px]">
                <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                  <tr>
                    <th className="px-4 py-3">Academic Session</th>
                    <th className="px-4 py-3">Start Date</th>
                    <th className="px-4 py-3">End Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Current Active</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {academicYears.map((year) => (
                    <tr key={year.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-bold text-foreground flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-primary" /> {year.name}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                        {year.start_date}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                        {year.end_date}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            year.status === 'active'
                              ? 'success'
                              : year.status === 'completed'
                              ? 'secondary'
                              : 'outline'
                          }
                          className="capitalize"
                        >
                          {year.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {year.is_current ? (
                          <Badge variant="default" className="bg-primary text-white font-bold text-xs">
                            Current Active
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">&mdash;</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!year.is_current && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs font-semibold"
                              onClick={() => handleSetCurrentYear(year.id)}
                            >
                              Set as Current
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={() => handleOpenEditYear(year)}
                            title="Edit Academic Session"
                          >
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10"
                            onClick={() => handleDeleteYear(year.id)}
                            title="Delete Academic Session"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* =========================================
            Tab 5: Data & Backup Center
        ========================================= */}
        <TabsContent value="data-center" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" /> School data &amp; recovery
              </h3>
              <p className="text-xs text-muted-foreground">
                {isSupabaseConfigured ? 'Export operational records for review. Your provider manages full database backups and restores.' : 'Export or restore local preview data.'}
              </p>
            </div>
          </div>

          {importStatus && (
            <div
              className={`p-4 rounded-xl text-sm flex items-center justify-between border ${
                importStatus.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  : 'bg-destructive/10 border-destructive/30 text-destructive'
              }`}
            >
              <div className="flex items-center gap-2">
                {importStatus.type === 'success' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-destructive" />
                )}
                <span>{importStatus.message}</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setImportStatus(null)}>
                Dismiss
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Export Full Backup */}
            <Card className="flex flex-col justify-between p-6 space-y-4">
              <div className="space-y-2">
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
                  <Download className="h-5 w-5" />
                </div>
                <h4 className="font-bold text-base text-foreground">Export school records</h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Download the records currently loaded for your account. This export excludes authentication, access grants, and external files, and is not a disaster-recovery backup.
                </p>
              </div>

              <Button onClick={handleExportBackup} className="w-full gap-2 font-bold shadow-md">
                <FileDown className="h-4 w-4" />
                <span>Download Database JSON</span>
              </Button>
            </Card>

            {!isSupabaseConfigured && <>
            {/* Card 2: Restore from Backup */}
            <Card className="flex flex-col justify-between p-6 space-y-4">
              <div className="space-y-2">
                <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                  <Upload className="h-5 w-5" />
                </div>
                <h4 className="font-bold text-base text-foreground">Restore from Backup</h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Upload an existing database JSON archive to restore all records, switch institutions, or import historical records onto this instance.
                </p>
              </div>

              <label className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground text-xs font-bold cursor-pointer transition-colors border shadow-xs">
                <FileUp className="h-4 w-4 text-primary" />
                <span>Select Backup JSON File</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleImportBackup}
                />
              </label>
            </Card>

            {/* Card 3: Initialize Fresh Institution */}
            <Card className="flex flex-col justify-between p-6 space-y-4 border-amber-500/30 bg-amber-500/5">
              <div className="space-y-2">
                <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center font-bold">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h4 className="font-bold text-base text-foreground">Initialize New Institution</h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Clear demo student, teacher, and attendance records to start fresh for a brand-new school while preserving core configuration structures.
                </p>
              </div>

              <Button
                variant="outline"
                onClick={() => setIsResetModalOpen(true)}
                className="w-full border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 font-bold"
              >
                <span>Initialize Clean Slate</span>
              </Button>
            </Card>
            </>}
            {isSupabaseConfigured && <Card className="p-6 md:col-span-2"><Shield className="mb-4 h-6 w-6 text-primary" /><h4 className="font-semibold">Managed by your service provider</h4><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Your school has its own database. Contact your provider for scheduled backups, recovery requests, or a transfer to a new deployment. Restores are tested outside the live school workspace first.</p><p className="mt-3 text-xs text-muted-foreground">A record export does not include staff passwords, account permissions, or uploaded files stored outside the database.</p></Card>}
          </div>
        </TabsContent>

        {/* =========================================
            Tab 6: Real-time Audit Logs
        ========================================= */}
        <TabsContent value="audit-logs" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <History className="h-4 w-4 text-primary" /> Chronological System Audit Trail
              </h3>
              <p className="text-xs text-muted-foreground">
                Tamper-evident logs of administrative actions, fee transactions, enrollments, and status changes.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setAuditLogs(dataService.getAuditLogs())}
            >
              Refresh Logs
            </Button>
          </div>

          <Card>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full text-left text-sm min-w-[650px]">
                <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Target Entity</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Details / Metadata</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap font-mono">
                        {new Date(log.created_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            log.action.includes('CREATE') || log.action.includes('RECORD') || log.action.includes('ENROLL')
                              ? 'success'
                              : log.action.includes('DELETE') || log.action.includes('REJECT')
                              ? 'destructive'
                              : 'info'
                          }
                          className="font-mono text-[10px]"
                        >
                          {log.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-semibold text-xs capitalize text-foreground">
                        {log.entity} {log.entity_id ? `(${log.entity_id})` : ''}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                        {log.actor_id || 'System'}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-sm">
                        <code className="bg-muted px-2 py-0.5 rounded text-[11px] font-mono break-all">
                          {JSON.stringify(log.metadata || {})}
                        </code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Confirmation Modal on Disable Module */}
      <Dialog open={!!confirmDisableModule} onOpenChange={(open) => !open && setConfirmDisableModule(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" /> Confirm Disable Module
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p>
              Are you sure you want to disable{' '}
              <strong>{confirmDisableModule ? MODULE_INFO[confirmDisableModule]?.name : ''}</strong>?
            </p>
            <div className="p-3 bg-muted/60 rounded-lg text-xs space-y-1">
              <div className="font-semibold text-foreground flex items-center gap-1">
                <Info className="h-3.5 w-3.5 text-primary" /> Data Guarantee:
              </div>
              <p className="text-muted-foreground">
                Your data is <strong>NEVER deleted</strong>. All records remain safely preserved in storage and will
                reappear whenever you choose to turn this module back on.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDisableModule(null)}>
              Keep Module Active
            </Button>
            <Button variant="destructive" onClick={handleConfirmDisable}>
              Confirm Disable
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Academic Year Modal */}
      <Dialog open={isYearModalOpen} onOpenChange={setIsYearModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingYear ? 'Edit Academic Session' : 'Add Academic Session'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveYear} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Session Name *</label>
              <Input
                required
                value={newYearName}
                onChange={(e) => setNewYearName(e.target.value)}
                placeholder="e.g. 2026-2027"
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Session Start Date *</label>
                <Input
                  type="date"
                  required
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Session End Date *</label>
                <Input
                  type="date"
                  required
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Status</label>
              <select
                value={newYearStatus}
                onChange={(e) => setNewYearStatus(e.target.value as AcademicYear['status'])}
                className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="upcoming">Upcoming</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="isCurrent"
                checked={newIsCurrent}
                onChange={(e) => setNewIsCurrent(e.target.checked)}
                className="rounded border-input text-primary focus:ring-primary h-4 w-4"
              />
              <label htmlFor="isCurrent" className="text-xs font-medium text-foreground cursor-pointer">
                Set as Current Active Session for School
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsYearModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingYear ? 'Save Changes' : 'Create Session'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / Edit Grade Tier Modal */}
      <Dialog open={isGradeModalOpen} onOpenChange={setIsGradeModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingGrade ? 'Edit Grade Tier' : 'Add Grade Tier'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveGrade} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Grade Label *</label>
                <Input
                  required
                  placeholder="e.g. A+, Distinction, 4.0"
                  value={gradeForm.name}
                  onChange={(e) => setGradeForm({ ...gradeForm, name: e.target.value })}
                  className="mt-1 font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Display Rank *</label>
                <Input
                  type="number"
                  required
                  min="1"
                  value={gradeForm.display_order}
                  onChange={(e) => setGradeForm({ ...gradeForm, display_order: Number(e.target.value) })}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-foreground">Min Percentage (%) *</label>
                <Input
                  type="number"
                  required
                  min="0"
                  max="100"
                  step="0.1"
                  value={gradeForm.min_percentage}
                  onChange={(e) => setGradeForm({ ...gradeForm, min_percentage: Number(e.target.value) })}
                  className="mt-1 font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Max Percentage (%) *</label>
                <Input
                  type="number"
                  required
                  min="0"
                  max="100"
                  step="0.1"
                  value={gradeForm.max_percentage}
                  onChange={(e) => setGradeForm({ ...gradeForm, max_percentage: Number(e.target.value) })}
                  className="mt-1 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Evaluation Description</label>
              <Input
                placeholder="e.g. Outstanding Academic Mastery"
                value={gradeForm.description || ''}
                onChange={(e) => setGradeForm({ ...gradeForm, description: e.target.value })}
                className="mt-1"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="isPassing"
                checked={gradeForm.is_passing}
                onChange={(e) => setGradeForm({ ...gradeForm, is_passing: e.target.checked })}
                className="rounded border-input text-primary focus:ring-primary h-4 w-4"
              />
              <label htmlFor="isPassing" className="text-xs font-medium text-foreground cursor-pointer">
                Is Passing Grade (Scholars advance with this score)
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsGradeModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingGrade ? 'Save Grade Tier' : 'Create Grade Tier'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Initialize Blank Institution Modal */}
      <Dialog open={isResetModalOpen} onOpenChange={setIsResetModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <Sparkles className="h-5 w-5" /> Initialize Fresh Institution
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground leading-relaxed">
              This action will clear all demo students, teachers, marks, attendance, and test results, leaving a clean slate ready for a real school or educational institution.
            </p>

            <div>
              <label className="text-xs font-semibold text-foreground">New School / Institution Name *</label>
              <Input
                placeholder="e.g. St. Jude International School"
                value={newInstitutionName}
                onChange={(e) => setNewInstitutionName(e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-800 dark:text-amber-300">
              Tip: You can export your current database first from the Data Center if you wish to keep a copy.
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsResetModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold"
                onClick={handleInitializeBlankSchool}
              >
                Confirm &amp; Initialize
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
