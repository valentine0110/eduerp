import { dataService } from '@/services/dataService';
import { schoolStore } from '@/services/persistence/schoolStore';
import { isLocalDemoMode, isSupabaseConfigured } from '@/lib/supabase';
import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import { useAuth } from './useAuth';
import { CORE_MODULES, type ModuleKey, MODULE_INFO } from '@/types';

interface ModuleContextType {
  isModuleEnabled: (key: ModuleKey) => boolean;
  enabledModules: ModuleKey[];
  getModuleInfo: (key: ModuleKey) => typeof MODULE_INFO[ModuleKey];
}

const ModuleContext = createContext<ModuleContextType | null>(null);

function subscribeToDemoModules(refresh: () => void) {
  if (!isLocalDemoMode) return () => {};
  window.addEventListener('erp-data-change', refresh);
  window.addEventListener('storage', refresh);
  return () => {
    window.removeEventListener('erp-data-change', refresh);
    window.removeEventListener('storage', refresh);
  };
}

function demoModules() {
  return isLocalDemoMode ? dataService.getModules().filter(m => m.is_enabled).map(m => m.module_key).join(',') : '';
}

export function ModuleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const store = useSyncExternalStore(schoolStore.subscribe, schoolStore.getState);

  const demoEnabled = useSyncExternalStore(subscribeToDemoModules, demoModules);
  const enabledModules: ModuleKey[] = isSupabaseConfigured && store.lastSynced
    ? dataService.getModules().filter(module => module.is_enabled).map(module => module.module_key)
    : (user?.enabled_modules as ModuleKey[] || [...CORE_MODULES])
      .filter(key => !isLocalDemoMode || demoEnabled.split(',').includes(key));

  const isModuleEnabled = (key: ModuleKey): boolean => {
    // Core modules are always enabled
    if (CORE_MODULES.includes(key)) return true;
    // Settings always accessible to admin
    if (key === 'settings' && user?.role === 'admin') return true;
    return enabledModules.includes(key);
  };

  const getModuleInfo = (key: ModuleKey) => MODULE_INFO[key];

  return (
    <ModuleContext.Provider value={{ isModuleEnabled, enabledModules, getModuleInfo }}>
      {children}
    </ModuleContext.Provider>
  );
}

export function useModules() {
  const context = useContext(ModuleContext);
  if (!context) throw new Error('useModules must be used within ModuleProvider');
  return context;
}
