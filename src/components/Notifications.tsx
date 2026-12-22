import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell,
  CheckCheck,
  Wallet,
  AlertCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  RefreshCcw,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import { api } from '../services/api';

// Multi-stage Unicode Mojibake dictionary for instant client repair
const MOJIBAKE_MAP: Record<string, string> = {
  'ðŸ”¥': '🔥',
  'ðŸ”¦': '🔹',
  'ðŸ•Œ': '🕌',
  'ðŸ¤²': '🤲',
  'ðŸŸ¢': '🟢',
  'ðŸ”´': '🔴',
  'ðŸ’°': '💰',
  'ðŸ“²': '📲',
  'ðŸ“¢': '📢',
  'ðŸš€': '🚀',
  'â€“': '–',
  'â€”': '—',
  'â€™': '’',
  'â€˜': '‘',
  'â€œ': '“',
  'â€': '"',
  'â‚¦': '₦',
  'Ã¢â‚¬"': '-',
  'Ã¢â€šÂ¦': '₦',
  'Ã‚': '',
  'É“': 'ɓ',
  'É—': 'ɗ',
  'Æ™': 'ƙ',
  'Æ´': 'ƴ',
};

function cleanMojibake(text: string): string {
  if (!text) return '';
  let cleaned = text;
  for (const [bad, good] of Object.entries(MOJIBAKE_MAP)) {
    if (cleaned.includes(bad)) {
      cleaned = cleaned.replaceAll(bad, good);
    }
  }
  return cleaned.trim();
}

interface NotificationsProps {
  onBack: () => void;
}

interface NotificationItem {
  id: number;
  title: string;
  message: string;
  upload_path: string | null;
  created_at: string;
  isRead: boolean;
}

export default function Notifications({ onBack }: NotificationsProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);

  useEffect(() => {
    fetchNotifications();
  }, []);

  const handleSelectNotification = (notification: NotificationItem) => {
    setSelectedNotification(notification);
    if (!notification.isRead) {
      markAsRead(notification.id);
    }
  };

  const fetchNotifications = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await api.getNotifications();
      if (res.success && res.data && Array.isArray(res.data.notifications)) {
        const mappedNotifs: NotificationItem[] = res.data.notifications.map((n: any) => ({
          id: Number(n.id),
          title: cleanMojibake(n.title || 'Broadcast Update'),
          message: cleanMojibake(n.message || ''),
          upload_path: n.upload_path || null,
          created_at: n.created_at || '',
          isRead: Number(n.is_read) === 1,
        }));

        setNotifications(mappedNotifs);
      } else {
        setError(res.message || 'Failed to fetch broadcast messages.');
      }
    } catch {
      setError('Connection to notification gateway lost.');
    } finally {
      setIsLoading(false);
    }
  };

  const markAsRead = async (id: number) => {
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, isRead: true } : n))
    );
    try {
      await api.markNotificationAsRead(id);
    } catch (err) {
      console.error('Failed to mark notification as read on server:', err);
    }
  };

  const markAllAsRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    try {
      await api.markAllNotificationsAsRead();
    } catch (err) {
      console.error('Failed to mark all notifications as read on server:', err);
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const filteredNotifications = useMemo(() => {
    return notifications.filter(n => (activeTab === 'unread' ? !n.isRead : true));
  }, [notifications, activeTab]);

  // Group notifications into Today / Yesterday / Earlier for native inbox scannability
  const groupedNotifications = useMemo(() => {
    const groups: { label: string; items: NotificationItem[] }[] = [
      { label: 'Today', items: [] },
      { label: 'Yesterday', items: [] },
      { label: 'Earlier', items: [] },
    ];

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 86400000;

    for (const item of filteredNotifications) {
      const parsed = item.created_at ? new Date(item.created_at.replace(/-/g, '/')).getTime() : 0;
      if (!Number.isNaN(parsed) && parsed >= todayStart) {
        groups[0].items.push(item);
      } else if (!Number.isNaN(parsed) && parsed >= yesterdayStart) {
        groups[1].items.push(item);
      } else {
        groups[2].items.push(item);
      }
    }

    return groups.filter(g => g.items.length > 0);
  }, [filteredNotifications]);

  const getCategoryMeta = (title: string, message: string) => {
    const t = (title + ' ' + message).toLowerCase();
    if (
      t.includes('wallet') ||
      t.includes('fund') ||
      t.includes('credit') ||
      t.includes('transfer') ||
      t.includes('commission') ||
      t.includes('credited')
    ) {
      return {
        label: 'Wallet',
        icon: Wallet,
        color: 'text-[#66df75]',
        bg: 'bg-[#66df75]/15',
        pill: 'bg-[#66df75]/10 text-[#66df75] border-[#66df75]/25',
      };
    }
    if (
      t.includes('downtime') ||
      t.includes('offline') ||
      t.includes('maintenance') ||
      t.includes('delay') ||
      t.includes('issue') ||
      t.includes('error') ||
      t.includes('lock')
    ) {
      return {
        label: 'Service Alert',
        icon: AlertCircle,
        color: 'text-amber-400',
        bg: 'bg-amber-500/15',
        pill: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
      };
    }
    if (t.includes('promo') || t.includes('slash') || t.includes('gift') || t.includes('bonus') || t.includes('free')) {
      return {
        label: 'Offer',
        icon: Sparkles,
        color: 'text-purple-400',
        bg: 'bg-purple-500/15',
        pill: 'bg-purple-500/10 text-purple-400 border-purple-500/25',
      };
    }
    return {
      label: 'Update',
      icon: Megaphone,
      color: 'text-sky-400',
      bg: 'bg-sky-500/15',
      pill: 'bg-sky-500/10 text-sky-400 border-sky-500/25',
    };
  };

  const renderDetailMessage = (message: string) => {
    const cleaned = cleanMojibake(message);
    const lines = cleaned.split('\n').map(l => l.trim()).filter(Boolean);

    if (lines.length > 1) {
      return (
        <div className="space-y-2.5 my-4">
          {lines.map((line, i) => {
            const isPlanRow = line.includes('|') && (line.includes('₦') || line.includes('MB') || line.includes('GB'));
            if (isPlanRow) {
              const parts = line.split('|').map(p => p.trim());
              return (
                <div
                  key={i}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-xs font-mono"
                >
                  <span className="font-semibold text-white truncate">{parts[0]}</span>
                  {parts[1] && (
                    <span className="text-[11px] font-black px-2.5 py-0.5 rounded-md bg-[#66df75]/15 text-[#66df75] border border-[#66df75]/25 shrink-0">
                      {parts[1]}
                    </span>
                  )}
                </div>
              );
            }
            return (
              <p key={i} className="text-[13px] sm:text-sm leading-relaxed text-[#e1e3e4]/85">
                {line}
              </p>
            );
          })}
        </div>
      );
    }

    return (
      <p className="text-[13px] sm:text-sm leading-relaxed break-words whitespace-pre-wrap text-[#e1e3e4]/85 my-4">
        {cleaned}
      </p>
    );
  };

  const formatRelativeTime = (dateStr: string) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr.replace(/-/g, '/'));
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 30) return `${diffDays}d ago`;

      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return dateStr;
    }
  };

  const getImageUrl = (path: string | null) => {
    if (!path) return '';
    let cleanPath = path.replace(/^\/+/, '');
    cleanPath = cleanPath.replace(/saukiglobal\/vtu\//gi, '');
    cleanPath = cleanPath.replace(/vtu\//gi, '');
    cleanPath = cleanPath.replace(/saukiglobal\//gi, '');

    if (!cleanPath.startsWith('uploads/') && !cleanPath.startsWith('assets/')) {
      if (cleanPath.startsWith('ads/')) {
        cleanPath = 'uploads/' + cleanPath;
      } else {
        cleanPath = 'uploads/ads/' + cleanPath;
      }
    }
    return `https://saukiglobal.com/${cleanPath}`;
  };

  // ───────────────────────────────────────────────────────────────────────────
  // DETAIL VIEW
  // ───────────────────────────────────────────────────────────────────────────
  if (selectedNotification) {
    const meta = getCategoryMeta(selectedNotification.title, selectedNotification.message);
    const Icon = meta.icon;

    return (
      <div className="min-h-screen bg-[#111415] text-[#e1e3e4] font-sans mesh-gradient pb-12">
        <div className="mobile-shell relative">
          <header className="sticky top-0 z-30 safe-top pt-4 pb-3.5 bg-[#111415]/85 backdrop-blur-xl border-b border-white/5 -mx-4 px-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSelectedNotification(null)}
                className="w-9 h-9 glass-panel flex items-center justify-center hover:bg-white/10 active:scale-95"
              >
                <ChevronLeft size={20} />
              </button>
              <h1 className="text-base font-black tracking-tight">Notification</h1>
            </div>
            <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${meta.pill}`}>
              {meta.label}
            </span>
          </header>

          <div className="mt-5 animate-in slide-in-from-bottom-4 duration-300">
            <div className="glass-panel p-5 sm:p-6 border-white/10 relative overflow-hidden">
              {/* Sender & Time Header */}
              <div className="flex justify-between items-center pb-4 border-b border-white/5 mb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${meta.bg} ${meta.color}`}>
                    <Icon size={19} />
                  </div>
                  <div>
                    <span className="text-[10px] text-[#e1e3e4]/45 uppercase font-black tracking-wider block">From</span>
                    <span className="text-xs font-black text-white tracking-wide">SaukiGlobal Team</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#e1e3e4]/50">
                  <Clock size={12} />
                  <span>{formatRelativeTime(selectedNotification.created_at)}</span>
                </div>
              </div>

              {/* Subject */}
              <h2 className="text-lg sm:text-xl font-black text-white leading-snug tracking-tight break-words">
                {cleanMojibake(selectedNotification.title)}
              </h2>

              {/* Body */}
              {renderDetailMessage(selectedNotification.message)}

              {/* Attachment */}
              {selectedNotification.upload_path && (
                <div className="rounded-xl overflow-hidden border border-white/10 bg-black/20 shadow-lg mt-4">
                  <img
                    src={getImageUrl(selectedNotification.upload_path)}
                    alt="Notification attachment"
                    className="object-contain w-full max-h-96"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
              )}
            </div>

            <button
              onClick={() => setSelectedNotification(null)}
              className="w-full btn-primary py-3.5 mt-5 text-xs uppercase tracking-widest font-black"
            >
              Back to Inbox
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // INBOX LIST VIEW
  // ───────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#111415] text-[#e1e3e4] font-sans mesh-gradient pb-12">
      <div className="mobile-shell relative">
        {/* Sticky Mobile Header */}
        <header className="sticky top-0 z-30 safe-top pt-4 pb-3 bg-[#111415]/85 backdrop-blur-xl border-b border-white/5 -mx-4 px-4 space-y-3">
          <div className="flex justify-between items-center gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={onBack}
                className="w-9 h-9 glass-panel flex items-center justify-center hover:bg-white/10 active:scale-95 shrink-0"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-lg font-black tracking-tight truncate">Notifications</h1>
                {unreadCount > 0 && (
                  <span className="bg-[#ef4444] text-white text-[10px] font-black px-2 py-0.5 rounded-full shrink-0">
                    {unreadCount}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {unreadCount > 0 && (
                <button
                  onClick={markAllAsRead}
                  className="h-9 px-2.5 glass-panel flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#66df75] hover:bg-white/10 active:scale-95"
                  title="Mark all as read"
                >
                  <CheckCheck size={14} />
                  <span className="hidden xs:inline">Read All</span>
                </button>
              )}
              <button
                onClick={fetchNotifications}
                disabled={isLoading}
                className="w-9 h-9 glass-panel flex items-center justify-center hover:bg-white/10 text-[#66df75] disabled:opacity-40 active:scale-95"
                title="Refresh"
              >
                <RefreshCcw size={16} className={isLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {/* Segmented Filter Tabs */}
          <div className="flex p-1 bg-white/5 border border-white/5 rounded-xl">
            <button
              onClick={() => setActiveTab('all')}
              className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all ${
                activeTab === 'all' ? 'bg-[#66df75] text-[#111415] shadow-md' : 'text-[#e1e3e4]/60 hover:text-white'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              onClick={() => setActiveTab('unread')}
              className={`flex-1 py-2 text-[11px] font-black uppercase tracking-wider rounded-lg transition-all flex justify-center items-center gap-1.5 ${
                activeTab === 'unread' ? 'bg-[#66df75] text-[#111415] shadow-md' : 'text-[#e1e3e4]/60 hover:text-white'
              }`}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span
                  className={`text-[9px] font-black px-1.5 py-0.2 rounded-full ${
                    activeTab === 'unread' ? 'bg-[#111415]/15 text-[#111415]' : 'bg-[#ef4444] text-white'
                  }`}
                >
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Inbox Feed */}
        <div className="mt-4 space-y-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <RefreshCcw size={26} className="animate-spin text-[#66df75]" />
              <p className="text-xs text-[#e1e3e4]/45 font-bold uppercase tracking-widest">Loading Notifications...</p>
            </div>
          ) : error ? (
            <div className="glass-panel p-6 border-red-500/20 text-center space-y-3">
              <AlertCircle size={26} className="text-red-400 mx-auto" />
              <p className="text-xs font-semibold text-red-400">{error}</p>
              <button
                onClick={fetchNotifications}
                className="bg-red-500/15 border border-red-500/30 text-white font-black text-[10px] uppercase tracking-widest px-4 py-2 rounded-xl hover:bg-red-500/25"
              >
                Retry
              </button>
            </div>
          ) : groupedNotifications.length > 0 ? (
            groupedNotifications.map((group) => (
              <section key={group.label} className="space-y-2.5">
                <h2 className="text-[10px] font-black uppercase tracking-[0.18em] text-[#66df75] px-1">
                  {group.label}
                </h2>
                <div className="space-y-2.5">
                  {group.items.map((notification) => {
                    const meta = getCategoryMeta(notification.title, notification.message);
                    const Icon = meta.icon;
                    const previewText = cleanMojibake(notification.message).replace(/\s+/g, ' ').trim();

                    return (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() => handleSelectNotification(notification)}
                        className={`w-full text-left glass-panel p-3.5 sm:p-4 flex items-start gap-3 transition-all relative overflow-hidden cursor-pointer hover:bg-white/[0.06] active:scale-[0.99] ${
                          !notification.isRead
                            ? 'border-emerald-500/25 shadow-sm'
                            : 'border-white/5 opacity-85'
                        }`}
                      >
                        {/* Category Icon with Unread Corner Dot */}
                        <div className="relative shrink-0 mt-0.5">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${meta.bg} ${meta.color}`}>
                            <Icon size={18} />
                          </div>
                          {!notification.isRead && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#10b981] ring-2 ring-[#111415]"></span>
                          )}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <h3
                              className={`text-[13px] leading-snug truncate ${
                                !notification.isRead ? 'font-black text-white' : 'font-semibold text-[#e1e3e4]/75'
                              }`}
                            >
                              {cleanMojibake(notification.title)}
                            </h3>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {notification.isRead ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/5 border border-white/10 text-[9px] font-bold text-[#e1e3e4]/55">
                                  <CheckCheck size={11} className="text-[#66df75]" />
                                  Read
                                </span>
                              ) : (
                                <span className="sg-icon-badge inline-flex items-center px-1.5 py-0.5 rounded-md bg-gradient-to-r from-[#10b981] to-[#059669] text-[9px] font-black uppercase tracking-wider text-white shadow-xs">
                                  New
                                </span>
                              )}
                              <span className="text-[10px] font-bold text-[#e1e3e4]/45 whitespace-nowrap">
                                {formatRelativeTime(notification.created_at)}
                              </span>
                            </div>
                          </div>

                          <p
                            className={`text-xs leading-relaxed line-clamp-2 break-words ${
                              !notification.isRead ? 'text-[#e1e3e4]/85 font-medium' : 'text-[#e1e3e4]/55'
                            }`}
                          >
                            {previewText}
                          </p>

                          <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-white/5">
                            <div className="flex items-center gap-2">
                              <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${meta.pill}`}>
                                {meta.label}
                              </span>
                              {notification.upload_path && (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold text-[#e1e3e4]/55 bg-white/5 px-2 py-0.5 rounded-md border border-white/10">
                                  <ImageIcon size={10} /> Attachment
                                </span>
                              )}
                            </div>
                            <span className={`inline-flex items-center gap-0.5 text-[10px] font-bold ${!notification.isRead ? 'text-[#66df75]' : 'text-[#e1e3e4]/50'}`}>
                              {notification.isRead ? 'View' : 'Open'} <ChevronRight size={12} />
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          ) : (
            <div className="glass-panel p-10 flex flex-col items-center justify-center text-center gap-3.5 border-white/5 mt-6">
              <div className="w-14 h-14 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-[#e1e3e4]/30">
                <Bell size={24} />
              </div>
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">You're All Caught Up</h3>
                <p className="text-xs text-[#e1e3e4]/50 mt-1 max-w-[230px] mx-auto leading-relaxed">
                  {activeTab === 'unread'
                    ? 'You have no unread notifications right now.'
                    : 'No announcements or alerts have been broadcast yet.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
