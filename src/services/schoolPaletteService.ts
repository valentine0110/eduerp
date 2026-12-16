import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface SchoolBrandPalette {
  primary_color: string;
  secondary_color: string;
  name?: string | null;
}

export type SchoolPaletteSaveResult =
  | { configured: false; saved: false }
  | { configured: true; saved: true }
  | { configured: true; saved: false; error: string };

function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

/** Read the single school's shared brand palette, if the Supabase row exists. */
export async function loadSchoolPalette(): Promise<SchoolBrandPalette | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase
      .from('school_settings')
      .select('name,primary_color,secondary_color')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    if (!data || !isHexColor(data.primary_color || '') || !isHexColor(data.secondary_color || '')) return null;
    return {
      name: data.name,
      primary_color: data.primary_color,
      secondary_color: data.secondary_color,
    };
  } catch (error) {
    console.warn('Unable to load the school brand palette from Supabase:', error);
    return null;
  }
}

/** Save brand colors to the existing school_settings table; local changes remain available on failure. */
export async function saveSchoolPalette(
  palette: SchoolBrandPalette,
): Promise<SchoolPaletteSaveResult> {
  if (!isSupabaseConfigured) return { configured: false, saved: false };
  if (!isHexColor(palette.primary_color) || !isHexColor(palette.secondary_color)) {
    return { configured: true, saved: false, error: 'Both palette values must be six-digit hex colors.' };
  }

  try {
    const { data: existing, error: readError } = await supabase
      .from('school_settings')
      .select('id')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (readError) throw readError;

    if (existing?.id) {
      const { error } = await supabase
        .from('school_settings')
        .update({
          primary_color: palette.primary_color,
          secondary_color: palette.secondary_color,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);
      if (error) throw error;
    } else {
      const name = (palette.name || 'School ERP').trim().slice(0, 200) || 'School ERP';
      const { error } = await supabase.from('school_settings').insert({
        name,
        primary_color: palette.primary_color,
        secondary_color: palette.secondary_color,
      });
      if (error) throw error;
    }
    return { configured: true, saved: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to save school palette.';
    console.warn('Unable to save the school brand palette to Supabase:', error);
    return { configured: true, saved: false, error: message };
  }
}
