import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  Bell,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Compass,
  FolderKanban,
  LayoutDashboard,
  Library,
  LifeBuoy,
  Lightbulb,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { CampusLogo } from '../common/Brand';
import { Badge, Input, Modal } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';
import { useSocket } from '../../context/SocketContext';
import { api } from '../../services/api';
import { cn } from '../../utils/cn';

interface NavGroup {
  label: string;
  items: { to: string; label: string; icon: ReactNode; roles?: string[] }[];
}

export const AppShell = ({ children }: { children: ReactNode }) => {
  const { user, logout } = useAuth();
  const {
    t,
    language,
    setLanguage,
    highContrast,
    setHighContrast,
    reducedMotion,
    setReducedMotion,
    fontScale,
    setFontScale,
  } = useAccessibility();
  const { connected } = useSocket();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Record<string, { _id: string; title?: string; name?: string; code?: string }[]> | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [notifications, setNotifications] = useState<{ _id: string; title: string; message: string; isRead: boolean; link?: string }[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const isAdmin = user && ['DEPARTMENT_ADMIN', 'ADMIN', 'SUPER_ADMIN'].includes(user.role);

  const navGroups: NavGroup[] = [
    {
      label: 'Core',
      items: [
        { to: '/app', label: t('navDashboard'), icon: <LayoutDashboard className="w-4 h-4" /> },
        { to: '/app/academics', label: t('navAcademics'), icon: <BookOpen className="w-4 h-4" /> },
        { to: '/app/timetable', label: t('navTimetable'), icon: <CalendarClock className="w-4 h-4" /> },
        { to: '/app/events', label: t('navEvents'), icon: <CalendarDays className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Intelligence & Growth',
      items: [
        { to: '/app/radar', label: t('navRadar'), icon: <Compass className="w-4 h-4" /> },
        { to: '/app/passport', label: t('navPassport'), icon: <Award className="w-4 h-4" /> },
        { to: '/app/projects', label: t('navProjects'), icon: <FolderKanban className="w-4 h-4" /> },
        { to: '/app/pulse', label: t('navPulse'), icon: <Activity className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Campus Network',
      items: [
        { to: '/app/community', label: t('navCommunity'), icon: <MessageSquare className="w-4 h-4" /> },
        { to: '/app/helpdesk', label: t('navHelpdesk'), icon: <LifeBuoy className="w-4 h-4" /> },
        { to: '/app/services', label: t('navServices'), icon: <Wallet className="w-4 h-4" /> },
        { to: '/app/map', label: t('navMap'), icon: <MapPin className="w-4 h-4" /> },
      ],
    },
    {
      label: 'Resources & Governance',
      items: [
        { to: '/app/knowledge', label: t('navKnowledge'), icon: <Library className="w-4 h-4" /> },
        { to: '/app/feedback', label: t('navFeedback'), icon: <Lightbulb className="w-4 h-4" /> },
        { to: '/app/emergency', label: t('navEmergency'), icon: <ShieldAlert className="w-4 h-4" /> },
        { to: '/app/settings', label: t('navSettings'), icon: <Settings className="w-4 h-4" /> },
        ...(isAdmin
          ? [{ to: '/app/admin', label: t('navAdmin'), icon: <ShieldCheck className="w-4 h-4" /> }]
          : []),
      ],
    },
  ];

  const loadNotifications = async () => {
    try {
      const res = await api.get<{ items: typeof notifications; unreadCount: number }>('/notifications');
      setNotifications(res.data.items);
      setUnreadCount(res.data.unreadCount);
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    void loadNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!searchOpen || searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.get<typeof searchResults>(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res.data);
      } catch {
        setSearchResults(null);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/all/read');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const searchCategoryRoutes: Record<string, string> = {
    courses: '/app/academics',
    assignments: '/app/academics',
    events: '/app/events',
    resources: '/app/academics',
    announcements: '/app',
    discussions: '/app/community',
    projects: '/app/projects',
    knowledge: '/app/knowledge',
  };

  return (
    <div className="min-h-screen flex bg-[#070b14] text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 border-r border-slate-800/90 bg-[#0b1120] flex flex-col transition-transform lg:translate-x-0 no-print',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="h-16 px-4 border-b border-slate-800/90 flex items-center justify-between">
          <CampusLogo />
          <button
            className="lg:hidden p-1.5 text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Workspace navigation">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/app'}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-blue-600/20 text-sky-300 border border-blue-500/30'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                      )
                    }
                  >
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-800/90 space-y-2.5 bg-[#090e1a]">
          <Link
            to="/about"
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] text-[#e6cca0]/90 bg-[#d4b06a]/10 border border-[#d4b06a]/20 hover:bg-[#d4b06a]/15 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Built by Pradeepto Dixit</span>
          </Link>
          <div className="flex items-center justify-between gap-2 px-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user?.fullName}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {user?.role} · {user?.institutionalId}
              </p>
            </div>
            <button
              onClick={handleLogout}
              title={t('signOut')}
              aria-label={t('signOut')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-800/90 bg-[#070b14]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2.5 w-full max-w-md px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0d1424] text-sm text-slate-400 hover:border-slate-700 cursor-pointer"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('searchPlaceholder')}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge tone={connected ? 'emerald' : 'slate'} className="hidden sm:inline-flex">
              <span
                className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-slate-500'}`}
              />
              {connected ? 'Live' : 'Sync'}
            </Badge>

            <button
              onClick={() => setA11yOpen(true)}
              aria-label={t('accessibility')}
              className="p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setNotifOpen(true);
                loadNotifications();
              }}
              aria-label="Notifications"
              className="relative p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Global Ecosystem Search"
        subtitle="Permission-aware search across courses, assignments, events, projects, discussions, and knowledge docs."
        maxWidth="max-w-xl"
      >
        <Input
          autoFocus
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Type at least 2 characters (e.g., MongoDB, Hackathon, SLA)..."
        />
        <div className="mt-4 space-y-4 max-h-96 overflow-y-auto">
          {!searchResults && searchQuery.trim().length < 2 && (
            <p className="text-xs text-slate-400">
              Start typing to query authorized institutional records in real time.
            </p>
          )}
          {searchResults &&
            Object.entries(searchResults).every(([, list]) => list.length === 0) && (
              <p className="text-xs text-slate-400">No matching authorized records found.</p>
            )}
          {searchResults &&
            Object.entries(searchResults).map(([group, list]) =>
              list.length > 0 ? (
                <div key={group}>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold mb-1.5">
                    {group}
                  </p>
                  <div className="space-y-1.5">
                    {list.map((item) => (
                      <button
                        key={item._id}
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(searchCategoryRoutes[group] || '/app');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg bg-[#10182b] border border-slate-800 hover:border-blue-500/50 text-sm text-slate-100 cursor-pointer"
                      >
                        {item.code ? `${item.code} — ` : ''}
                        {item.title || item.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null
            )}
        </div>
      </Modal>

      {/* Notifications Modal */}
      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Notifications"
        subtitle="Real-time alerts persisted securely in MongoDB."
      >
        <div className="flex justify-end mb-3">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
            >
              Mark all as read
            </button>
          )}
        </div>
        <div className="space-y-2.5 max-h-96 overflow-y-auto">
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <button
                key={n._id}
                onClick={() => {
                  setNotifOpen(false);
                  if (n.link) navigate(n.link);
                }}
                className={cn(
                  'w-full text-left p-3 rounded-xl border transition-colors cursor-pointer',
                  n.isRead
                    ? 'bg-[#0b1220] border-slate-800 text-slate-300'
                    : 'bg-blue-500/10 border-blue-500/30 text-white'
                )}
              >
                <p className="text-xs font-semibold">{n.title}</p>
                <p className="text-xs text-slate-400 mt-0.5">{n.message}</p>
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Accessibility Modal */}
      <Modal
        open={a11yOpen}
        onClose={() => setA11yOpen(false)}
        title={t('accessibility')}
        subtitle="Customize contrast, typography scale, motion, and interface language."
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-slate-200">{t('language')}</span>
            <div className="flex gap-2">
              <button
                onClick={() => setLanguage('en')}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs border cursor-pointer',
                  language === 'en'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'border-slate-700 text-slate-300'
                )}
              >
                English
              </button>
              <button
                onClick={() => setLanguage('hi')}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs border cursor-pointer',
                  language === 'hi'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'border-slate-700 text-slate-300'
                )}
              >
                हिन्दी
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-slate-200">{t('highContrast')}</span>
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setHighContrast(e.target.checked)}
              className="w-4 h-4 accent-blue-500"
            />
          </label>

          <label className="flex items-center justify-between cursor-pointer">
            <span className="text-sm text-slate-200">{t('reducedMotion')}</span>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="w-4 h-4 accent-blue-500"
            />
          </label>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm text-slate-200">{t('fontSize')}</span>
              <span className="text-xs text-slate-400">{Math.round(fontScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.9}
              max={1.25}
              step={0.05}
              value={fontScale}
              onChange={(e) => setFontScale(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
