import { useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { schoolService } from '@/services/dataService';
import { localDateKey } from '@/modules/workspace/operations';
import type { AuthUser, NoticeRecord } from '@/types';

export function useSchoolNotices(user: AuthUser | null, allowed: boolean) {
  const key = 'school-read:' + user?.id;
  const [items, setItems] = useState<NoticeRecord[]>([]);
  const [readIds, setRead] = useState<Set<string>>(new Set());
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    try { setRead(new Set(JSON.parse(localStorage.getItem(key) || '[]'))); }
    catch { setRead(new Set()); }
  }, [key]);
  useEffect(() => {
    setItems([]);
    if (!allowed || !user) return;
    let request = 0;
    async function refresh() {
      const current = ++request;
      const day = localDateKey();
      try {
        let notices: NoticeRecord[];
        if (isSupabaseConfigured) {
          const {data, error} = await supabase.from('notices').select('*')
            .eq('status','published').or('publish_date.is.null,publish_date.lte.'+day)
            .or('expiry_date.is.null,expiry_date.gte.'+day).order('created_at',{ascending:false}).limit(50);
          if (error) throw error;
          notices = data || [];
        } else notices = schoolService.getNotices(user?.role);
        if (current !== request) return;
        setFailed(false);
        setItems(notices.filter(n => n.status === 'published' &&
          (!n.publish_date || n.publish_date.slice(0,10) <= day) &&
          (!n.expiry_date || n.expiry_date.slice(0,10) >= day)));
      } catch { if (current === request) { setItems([]); setFailed(true); } }
    }
    void refresh();
    const interval = window.setInterval(refresh, 60000);
    window.addEventListener('focus',refresh);
    window.addEventListener('erp-data-change',refresh);
    return () => {
      request++;
      window.clearInterval(interval);
      window.removeEventListener('focus',refresh);
      window.removeEventListener('erp-data-change',refresh);
    };
  }, [user?.id, user?.role, allowed]);
  function markRead(id?: string) {
    const next = new Set(items.filter(n => !id || n.id === id || readIds.has(n.id)).map(n => n.id));
    setRead(next);
    try { localStorage.setItem(key, JSON.stringify([...next])); } catch { /* session only */ }
  }
  return { notices:items, readIds, markRead, failed };
}
