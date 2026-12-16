#!/usr/bin/env node
// Provider workstation only. Never expose the service-role credential to Vite.
import fs from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
const args = process.argv.slice(2);
const configPath = args.find(arg => !arg.startsWith('--'));
if (!configPath) { console.error('Usage: node scripts/provision-school.mjs school.json [--apply]'); process.exit(1); }
try {
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const required = ['schoolName','adminName','adminEmail','adminUserId'];
  for (const key of required) if (typeof config[key] !== 'string' || !config[key].trim()) throw new Error(`Missing ${key}`);
  if (!/^[0-9a-f-]{36}$/i.test(config.adminUserId)) throw new Error('adminUserId must be the UUID from Supabase Auth.');
  if (!config.academicYear?.name || !/^\d{4}-\d{2}-\d{2}$/.test(config.academicYear?.startDate || '') || !/^\d{4}-\d{2}-\d{2}$/.test(config.academicYear?.endDate || '') || config.academicYear.startDate >= config.academicYear.endDate) throw new Error('A named academic year with valid start/end dates is required.');
  for (const key of ['primaryColor','secondaryColor']) if (config[key] && !/^#[0-9a-f]{6}$/i.test(config[key])) throw new Error(`${key} must be a six-digit hex color.`);
  const catalog = JSON.parse(await fs.readFile(new URL('./school-modules.json', import.meta.url), 'utf8'));
  if (config.enabledModules && (!Array.isArray(config.enabledModules) || config.enabledModules.some(key => !catalog.some(module => module.module_key === key)))) throw new Error('enabledModules contains an unknown module.');
  const modules = catalog.map(module => ({ ...module, is_enabled: module.is_core || module.module_key === 'settings' || !config.enabledModules || config.enabledModules.includes(module.module_key) }));
  if (!args.includes('--apply')) {
    console.log(JSON.stringify({ mode: 'dry-run', school: config.schoolName, academicYear: config.academicYear.name, enabledModules: modules.filter(module => module.is_enabled).map(module => module.module_key), next: 'Create the school’s separate Supabase project, apply schema and migrations, create/invite the administrator, then run with --apply and server-only environment credentials.' }, null, 2));
    process.exit(0);
  }
  const url = process.env.SCHOOL_SUPABASE_URL;
  const key = process.env.SCHOOL_SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) || !key) throw new Error('Set SCHOOL_SUPABASE_URL and SCHOOL_SUPABASE_SERVICE_ROLE_KEY on the provider workstation.');
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.rpc('provision_school', { config, modules });
  if (error) throw new Error(error.message);
  console.log(`School provisioned: ${config.schoolName}. No sample student records were created. Configure the frontend URL and complete the school setup checklist before handover.`);
} catch (error) { console.error(error instanceof Error ? error.message : 'Provisioning failed.'); process.exitCode = 1; }
