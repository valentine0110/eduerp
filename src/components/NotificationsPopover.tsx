import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { schoolService as dataService } from '@/services/dataService';
import type { NoticeRecord } from '@/types';
import {
  Bell,
  Check,
  Megaphone,
  AlertTriangle,
  Clock,
  ExternalLink,
  Sparkles,
} from 'lucide-react';

interface NotificationsPopoverProps {
  notices: NoticeRecord[];
  failed: boolean;
  readIds: Set<string>;
  markRead: (id?: string) => void;
  onClose?: () => void;
}

export default function NotificationsPopover({ onClose, notices, failed, readIds, markRead }: NotificationsPopoverProps) {
  const navigate = useNavigate();
  const unreadCount = useMemo(() => {
    return notices.filter((n) => !readIds.has(n.id)).length;
  }, [notices, readIds]);

  const markAllAsRead = () => {
    markRead();
  };

  const handleNoticeClick = (notice: NoticeRecord) => {
    markRead(notice.id);
    if (onClose) onClose();
    navigate('/app/notices');
  };

  return (
    <div className="w-80 max-w-[94vw] md:w-96 rounded-xl border border-border/80 bg-popover/95 p-0 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground">Notifications & Notices</h4>
            <p className="text-[11px] text-muted-foreground">
              {unreadCount > 0 ? `${unreadCount} unread notices` : 'All caught up'}
            </p>
          </div>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
          >
            <Check className="h-3 w-3" />
            Mark all read
          </button>
        )}
      </div>

      {/* Notifications list */}
      <div className="max-h-[320px] overflow-y-auto divide-y divide-border/40">
        {notices.slice(0, 5).map((notice) => {
          const isRead = readIds.has(notice.id);
          const isUrgent = notice.priority === 'urgent';
          const isImportant = notice.priority === 'important';

          return (
            <div
              role="button" tabIndex={0}
              onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleNoticeClick(notice); } }}
              key={notice.id}
              onClick={() => handleNoticeClick(notice)}
              className={`flex items-start gap-3 p-3.5 transition-colors cursor-pointer hover:bg-accent/60 ${
                !isRead ? 'bg-primary/5 dark:bg-primary/10' : ''
              }`}
            >
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  isUrgent
                    ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                    : isImportant
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    : 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                }`}
              >
                {isUrgent ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <Megaphone className="h-3.5 w-3.5" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <p
                    className={`text-xs font-semibold truncate ${
                      !isRead ? 'text-foreground font-bold' : 'text-muted-foreground'
                    }`}
                  >
                    {notice.title}
                  </p>
                  {!isRead && (
                    <span className="h-2 w-2 rounded-full bg-primary shrink-0 animate-pulse" />
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-2">
                  {notice.content}
                </p>
                <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground/80">
                  <span className="capitalize font-medium text-foreground/80">
                    For: {notice.audience}
                  </span>
                  <span>•</span>
                  <span>
                    {notice.publish_date
                      ? new Date(notice.publish_date).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })
                      : 'Today'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {notices.length === 0 && (
          <div className="p-8 text-center">
            <Sparkles className="mx-auto h-6 w-6 text-muted-foreground/60" />
            <p className="mt-2 text-xs text-muted-foreground">{failed ? 'Could not load notices. Retrying automatically.' : 'No current notifications'}</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-border/60 bg-muted/30 p-2 text-center">
        <button
          onClick={() => {
            if (onClose) onClose();
            navigate('/app/notices');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          View All School Notices & Circulars
          <ExternalLink className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
