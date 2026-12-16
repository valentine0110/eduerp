import { attachmentHref } from '@/lib/attachment';
import { reportSchoolError } from '@/services/reportSchoolError';
import React, { useState, useMemo } from 'react';
import {
  PageHeader,
  StatCard,
  Badge,
  Button,
  Input,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  EmptyState,
  ConfirmDialog,
} from '@/components/ui';
import {
  Megaphone,
  AlertTriangle,
  Pin,
  Trash2,
  Plus,
  Search,
  Calendar,
  User,
  Paperclip,
  CheckCircle,
  ExternalLink,
} from 'lucide-react';
import { schoolService as dataService } from '@/services/dataService';
import type { NoticeRecord } from '@/types';

export default function NoticesPage() {
  const [notices, setNotices] = useState<NoticeRecord[]>(() => dataService.getNotices());

  // Filter states
  const [audienceFilter, setAudienceFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Post Notice Modal state
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newAudience, setNewAudience] = useState<NoticeRecord['audience']>('everyone');
  const [newPriority, setNewPriority] = useState<NoticeRecord['priority']>('normal');
  const [newExpiryDate, setNewExpiryDate] = useState('');
  const [newAttachmentUrl, setNewAttachmentUrl] = useState('');
  const [noticeToDelete, setNoticeToDelete] = useState<string | null>(null);

  // Stats
  const urgentCount = useMemo(() => notices.filter((n) => n.priority === 'urgent').length, [notices]);
  const activeCount = useMemo(() => notices.filter((n) => n.status === 'published').length, [notices]);
  const teachersCount = useMemo(() => notices.filter((n) => n.audience === 'teachers').length, [notices]);

  // Filtered notices
  const filteredNotices = useMemo(() => {
    return notices
      .filter((notice) => {
        const q = searchQuery.toLowerCase();
        const matchesSearch = !q || notice.title.toLowerCase().includes(q) || notice.content.toLowerCase().includes(q);
        const matchesAudience = audienceFilter === 'all' || notice.audience === audienceFilter;
        const matchesPriority = priorityFilter === 'all' || notice.priority === priorityFilter;
        return matchesSearch && matchesAudience && matchesPriority;
      })
      .sort((a, b) => {
        // Urgent first, then publish date desc
        if (a.priority === 'urgent' && b.priority !== 'urgent') return -1;
        if (b.priority === 'urgent' && a.priority !== 'urgent') return 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [notices, searchQuery, audienceFilter, priorityFilter]);

  // Handle post notice
  const handlePostNotice = async (e: React.FormEvent) => {
    try {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) {
      alert('Please fill in both title and content.');
      return;
    }

    const created = await dataService.createNotice({
      title: newTitle.trim(),
      content: newContent.trim(),
      audience: newAudience,
      priority: newPriority,
      status: 'published',
      publish_date: new Date().toISOString().slice(0, 10),
      expiry_date: newExpiryDate || null,
      attachment_url: newAttachmentUrl.trim() || null,
      author_id: 'usr-admin',
    });

    setNotices([created, ...notices]);
    setIsPostModalOpen(false);
    // Reset form
    setNewTitle('');
    setNewContent('');
    setNewAudience('everyone');
    setNewPriority('normal');
    setNewExpiryDate('');
    setNewAttachmentUrl('');

    } catch (error) { reportSchoolError(error); }
  };

  // Handle delete
  const handleDeleteNotice = (id: string) => {
    setNoticeToDelete(id);
  };

  // Handle pin / toggle priority
  const handleTogglePin = async (id: string) => {
    try {
    const updated = await dataService.togglePinNotice(id);
    if (updated) {
      setNotices(notices.map((n) => (n.id === id ? updated : n)));
    }

    } catch (error) { reportSchoolError(error); }
  };

  const getPriorityBadge = (priority: NoticeRecord['priority']) => {
    switch (priority) {
      case 'urgent':
        return <Badge variant="destructive">Urgent</Badge>;
      case 'important':
        return <Badge variant="warning">Important</Badge>;
      case 'normal':
      default:
        return <Badge variant="info">Normal</Badge>;
    }
  };

  const getAudienceBadge = (audience: NoticeRecord['audience']) => {
    switch (audience) {
      case 'everyone':
        return <Badge variant="outline">Campus-wide</Badge>;
      case 'teachers':
        return <Badge variant="secondary">Faculty Only</Badge>;
      default:
        return <Badge variant="outline">{audience}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notice Board & Announcements"
        description="Publish institutional circulars, academic notices, and emergency alerts across campus and faculty."
        action={
          <Button onClick={() => setIsPostModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" /> Post Notice
          </Button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Notices"
          value={activeCount}
          description="Live on dashboard"
          icon={Megaphone}
        />
        <StatCard
          title="Urgent Alerts"
          value={urgentCount}
          description="High priority pinned"
          icon={AlertTriangle}
        />
        <StatCard
          title="Faculty Notices"
          value={teachersCount}
          description="Targeted to teachers"
          icon={User}
        />
        <StatCard
          title="Audience Reach"
          value="100%"
          description="Portal & Mobile active"
          icon={CheckCircle}
        />
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Search */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search notices by keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Target Audience Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Audience:</span>
              {[
                { id: 'all', label: 'All Notices' },
                { id: 'everyone', label: 'Campus-wide' },
                { id: 'teachers', label: 'Faculty & Staff' },
              ].map((item) => (
                <Button
                  key={item.id}
                  variant={audienceFilter === item.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setAudienceFilter(item.id)}
                  className="text-xs h-8"
                >
                  {item.label}
                </Button>
              ))}
            </div>

            {/* Priority Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground mr-1">Priority:</span>
              {[
                { id: 'all', label: 'All' },
                { id: 'urgent', label: 'Urgent' },
                { id: 'important', label: 'Important' },
                { id: 'normal', label: 'Normal' },
              ].map((item) => (
                <Button
                  key={item.id}
                  variant={priorityFilter === item.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setPriorityFilter(item.id)}
                  className="text-xs h-8"
                >
                  {item.label}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Notice Feed */}
      <div className="space-y-4">
        {filteredNotices.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No Notices Available"
            description="There are currently no active announcements matching your selected filters."
            actionLabel="Post Notice"
            onAction={() => setIsPostModalOpen(true)}
          />
        ) : (
          filteredNotices.map((notice) => (
            <Card
              key={notice.id}
              className={`transition-all duration-200 hover:shadow-md ${
                notice.priority === 'urgent' ? 'border-l-4 border-l-red-500 bg-red-500/5' : ''
              }`}
            >
              <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {notice.priority === 'urgent' && (
                      <span className="flex items-center text-xs font-bold text-red-600 dark:text-red-400">
                        <Pin className="mr-1 h-3.5 w-3.5 fill-current" /> Pinned
                      </span>
                    )}
                    {getPriorityBadge(notice.priority)}
                    {getAudienceBadge(notice.audience)}
                  </div>
                  <CardTitle className="text-lg font-bold text-foreground pt-1">
                    {notice.title}
                  </CardTitle>
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {notice.publish_date
                      ? new Date(notice.publish_date).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Today'}
                  </span>

                  <div className="flex items-center ml-2 border-l pl-2 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-primary"
                      title={notice.priority === 'urgent' ? 'Unpin' : 'Pin to top'}
                      onClick={() => handleTogglePin(notice.id)}
                    >
                      <Pin className={`h-4 w-4 ${notice.priority === 'urgent' ? 'fill-current text-primary' : ''}`} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      title="Delete notice"
                      onClick={() => handleDeleteNotice(notice.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3 pt-2">
                <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">
                  {notice.content}
                </p>

                <div className="flex flex-wrap items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <User className="h-3.5 w-3.5" /> Published by Principal Office
                    </div>
                    {notice.expiry_date && (
                      <span className="text-amber-600 dark:text-amber-400">
                        • Valid until: {new Date(notice.expiry_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                      </span>
                    )}
                  </div>

                  {notice.attachment_url && (
                    <a
                      href={attachmentHref(notice.attachment_url)}
                      download={notice.attachment_url?.startsWith('data:') || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      View Attachment
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Post Notice Modal */}
      <Dialog open={isPostModalOpen} onOpenChange={setIsPostModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Post New Announcement</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePostNotice} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground">Notice Title *</label>
              <Input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Schedule for Annual Sports Meet 2026"
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground">Content / Body *</label>
              <textarea
                required
                rows={4}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Write announcement details..."
                className="mt-1 w-full rounded-md border border-input bg-background p-3 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-foreground">Target Audience *</label>
                <select
                  value={newAudience}
                  onChange={(e) => setNewAudience(e.target.value as NoticeRecord['audience'])}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="everyone">Campus-wide (School-Wide)</option>
                  <option value="teachers">Faculty / Staff Only</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Priority *</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as NoticeRecord['priority'])}
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="normal">Normal Announcement</option>
                  <option value="important">Important Notice</option>
                  <option value="urgent">Urgent / Pin to Top</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-foreground">Expiry Date (Optional)</label>
                <Input
                  type="date"
                  value={newExpiryDate}
                  onChange={(e) => setNewExpiryDate(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground">Attachment URL (Optional)</label>
                <Input
                  type="url"
                  value={newAttachmentUrl}
                  onChange={(e) => setNewAttachmentUrl(e.target.value)}
                  placeholder="https://... or /files/..."
                  className="mt-1"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsPostModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Publish Notice</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!noticeToDelete}
        onOpenChange={(open) => !open && setNoticeToDelete(null)}
        title="Delete Notice"
        description="Are you sure you want to delete this notice? It will immediately be removed from the school notice board."
        confirmLabel="Delete Notice"
        variant="destructive"
        onConfirm={async () => {
    try {
          if (noticeToDelete) {
            await dataService.deleteNotice(noticeToDelete);
            setNotices((prev) => prev.filter((n) => n.id !== noticeToDelete));
            setNoticeToDelete(null);
          }

    } catch (error) { reportSchoolError(error); }
  }}
      />
    </div>
  );
}
