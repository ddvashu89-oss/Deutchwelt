import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import { Logo } from '../components/brand/Logo.js';
import { Button } from '../components/ui/Button.js';
import { LanguageToggle } from '../components/ui/LanguageToggle.js';
import { HelpChatWidget } from '../components/HelpChatWidget.js';
import { api } from '../lib/api.js';
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  BarChart2,
  Users,
  Settings,
  HelpCircle,
  LogOut,
  Search,
  Mail,
  Bell,
  Menu,
  X,
  Smartphone,
  BookOpen,
  Video,
  Layers,
  Mic,
  PenTool,
  GraduationCap,
  BriefcaseBusiness,
  FileCheck,
  ShieldCheck,
  Sparkles
} from 'lucide-react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

export function DashboardLayout() {
  const { user, logout, isStudent, isTeacher, isAdmin } = useAuth();
  const { t, language } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installMessage, setInstallMessage] = useState('');
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notificationsError, setNotificationsError] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  const menuTrigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const workspace = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sidebarOpen) return;
    const content = workspace.current;
    if (content) content.inert = true;
    closeButton.current?.focus();
    const close = () => setSidebarOpen(false);
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    const desktop = window.matchMedia('(min-width: 1024px)');
    desktop.addEventListener('change', close);
    document.addEventListener('keydown', onKey);
    return () => {
      if (content) content.inert = false;
      desktop.removeEventListener('change', close);
      document.removeEventListener('keydown', onKey);
      if (!desktop.matches) menuTrigger.current?.focus();
    };
  }, [sidebarOpen]);

  useEffect(() => {
    const captureInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const clearInstallPrompt = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', captureInstallPrompt);
    window.addEventListener('appinstalled', clearInstallPrompt);
    return () => {
      window.removeEventListener('beforeinstallprompt', captureInstallPrompt);
      window.removeEventListener('appinstalled', clearInstallPrompt);
    };
  }, []);

  useEffect(() => {
    if (!notificationsOpen || !isStudent) return;
    let active = true;
    api.get('/student/notifications')
      .then((response: any) => {
        if (active) {
          setNotifications(response?.notifications || []);
          setNotificationsError('');
        }
      })
      .catch((error: any) => {
        if (active) setNotificationsError(error?.message || 'Could not load notifications.');
      });
    return () => { active = false; };
  }, [notificationsOpen, isStudent]);

  const openNotification = async (notification: any) => {
    if (!notification.isRead) {
      try {
        await api.patch(`/student/notifications/${notification.id}/read`);
        setNotifications(current => current.map(item => item.id === notification.id ? { ...item, isRead: true } : item));
      } catch {
        // Continue to the linked item even if marking the notification read fails.
      }
    }
    setNotificationsOpen(false);
    const link = notification.linkUrl;
    if (typeof link === 'string' && link.startsWith('/') && !link.startsWith('//')) navigate(link);
  };

  const handleInstallApp = async () => {
    if (!installPrompt) {
      setInstallMessage(t('dash.app.installHelp'));
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallMessage(choice.outcome === 'accepted' ? t('dash.app.installed') : '');
    setInstallPrompt(null);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Student Navigation mapped to Donezo menu structure
  const studentMenu = [
    { label: t('dash.menu.dashboard'), href: '/student/dashboard', icon: LayoutDashboard },
    { label: 'My courses', href: '/student/courses', icon: BookOpen },
    { label: 'Learning materials', href: '/student/materials', icon: FileCheck },
    { label: 'Assignments', href: '/student/assignments', icon: CheckSquare },
    { label: 'Vocabulary trainer', href: '/student/vocabulary', icon: BookOpen },
    { label: 'Live schedule', href: '/student/schedule', icon: Calendar },
    { label: 'Progress report', href: '/student/progress', icon: BarChart2 },
    { label: 'Placement & plan', href: '/student/placement-test', icon: GraduationCap },
    { label: 'AI tutor', href: '/student/ai-tutor', icon: Sparkles },
    { label: 'Community Q&A', href: '/student/community', icon: Users },
    { label: 'Speaking lab', href: '/student/speaking', icon: Mic },
    { label: t('dash.menu.exams'), href: '/student/exams', icon: GraduationCap },
  ];

  const teacherMenu = [
    { label: t('dash.menu.dashboard'), href: '/teacher/dashboard', icon: LayoutDashboard },
    { label: 'Submissions', href: '/teacher/submissions', icon: CheckSquare },
    { label: 'Class schedule', href: '/teacher/schedule', icon: Calendar },
    { label: 'Create assignment', href: '/teacher/assignments/new', icon: PenTool },
    { label: 'My batches', href: '/teacher/batches', icon: Users },
    { label: 'Learning materials', href: '/teacher/materials', icon: FileCheck },
    { label: 'Community Q&A', href: '/teacher/community', icon: Users },
    { label: t('dash.menu.exams'), href: '/teacher/exams', icon: GraduationCap },
  ];

  const adminMenu = [
    { label: t('dash.menu.dashboard'), href: '/admin/dashboard', icon: LayoutDashboard },
    { label: t('dash.menu.exams'), href: '/admin/exams', icon: GraduationCap },
    { label: t('ops.overview'), href: '/admin/exam-overview', icon: GraduationCap },
    { label: 'Course content', href: '/admin/courses', icon: CheckSquare },
    { label: 'Learning materials & notices', href: '/teacher/materials', icon: FileCheck },
    { label: 'Admissions enquiries', href: '/admin/enquiries', icon: Mail },
    { label: 'Audit logs', href: '/admin/audit-logs', icon: ShieldCheck },
    { label: 'Students', href: '/admin/students', icon: Users },
    { label: language === 'de' ? 'Unvollständige Anmeldungen' : 'Incomplete registrations', href: '/admin/registration-progress', icon: FileCheck },
    { label: 'Teachers', href: '/admin/teachers', icon: GraduationCap },
    { label: 'Batches', href: '/admin/batches', icon: Users },
    { label: language === 'de' ? 'Lehrkraft-Bewerbungen' : 'Teacher applications', href: '/admin/teacher-applications', icon: BriefcaseBusiness },
  ];

  const generalMenu = [
    ...(isTeacher ? [] : [{ label: t('dash.menu.settings'), href: isStudent ? '/student/profile' : '/admin/settings', icon: Settings }]),
    { label: t('dash.menu.help'), href: '/faq', icon: HelpCircle },
  ];

  const currentMenu: Array<{ label: string; href: string; icon: React.ComponentType<any>; badge?: string }> = isAdmin ? adminMenu : isTeacher ? teacherMenu : studentMenu;
  const dashboardRoot = isAdmin ? '/admin' : isTeacher ? '/teacher' : '/student';
  const messageDestination = isAdmin ? '/admin/enquiries' : isTeacher ? '/teacher/submissions' : '/student/community';
  const searchMatches = searchQuery.trim()
    ? currentMenu.filter(item => item.label.toLocaleLowerCase().includes(searchQuery.trim().toLocaleLowerCase()))
    : [];
  const isActivePath = (href: string) => {
    const currentPath = location.pathname === dashboardRoot ? `${dashboardRoot}/dashboard` : location.pathname;
    return currentPath === href || currentPath.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-[#f7f2e8] font-sans text-[#101a35] antialiased selection:bg-[#f2dfb5] selection:text-[#102a43] lg:flex lg:flex-row">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#050d1e]/70 backdrop-blur-sm lg:hidden"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Workspace navigation shared by students, teachers and admins. */}
      <aside id="workspace-menu"
        className={`dw-sidebar fixed inset-y-0 left-0 z-50 flex w-[min(88vw,290px)] shrink-0 flex-col justify-between overflow-y-auto bg-[#102a43] text-white transition-transform duration-300 ease-out lg:sticky lg:top-0 lg:h-screen lg:w-[250px] lg:translate-x-0 lg:visible ${
          sidebarOpen ? 'translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="flex min-h-full flex-col justify-between">
          <div>
            {/* Logo Header */}
            <div className="flex min-h-24 items-center justify-between border-b border-white/10 px-4 py-4 sm:px-5">
              <Logo size="md" showTagline tone="inverse" />
              <button
                onClick={() => setSidebarOpen(false)}
                ref={closeButton}
                aria-label={language === 'de' ? 'Menü schließen' : 'Close navigation menu'}
                className="rounded-xl p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Menu Group 1: MENU */}
            <div className="px-4 pb-2 pt-5 sm:px-5 sm:pt-6">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
                {language === 'de' ? 'Arbeitsbereich' : 'Workspace'}
              </p>
              <nav aria-label={isAdmin ? 'Admin navigation' : isTeacher ? 'Teacher navigation' : 'Student navigation'} className="space-y-1">
                {currentMenu.map((item) => {
                  const Icon = item.icon;
                  const isActive = isActivePath(item.href);
                  return (
                    <Link
                      key={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      to={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`group relative flex min-h-11 items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-[#946313] to-[#744b12] font-bold text-white shadow-[0_10px_24px_-14px_rgba(116,75,18,.8)]'
                          : 'text-white/70 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`h-4 w-4 transition-colors ${isActive ? 'text-white' : 'text-[#d8c19a] group-hover:text-white'}`} />
                        <span>{item.label}</span>
                      </div>

                      {/* Pill badge if present (e.g. 12+) */}
                      {item.badge && (
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-white/10 text-white/70'
                        }`}>
                          {item.badge}
                        </span>
                      )}

                      {/* Left vertical active bar */}
                      {isActive && (
                        <span className="absolute bottom-2 left-0 top-2 w-1 rounded-r-full bg-white" />
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {/* Menu Group 2: GENERAL */}
            <div className="px-4 pb-2 pt-5 sm:px-5 sm:pt-6">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">
                {language === 'de' ? 'Konto' : 'Account'}
              </p>
              <nav aria-label="General navigation" className="space-y-1">
                {generalMenu.map((item) => {
                  const Icon = item.icon;
                  const isActive = isActivePath(item.href);
                  return (
                    <Link
                      key={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      to={item.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`group flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                        isActive
                          ? 'bg-white/20 font-bold text-white'
                          : 'text-white/70 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className={`h-4 w-4 transition-colors ${isActive ? 'text-[#e5b751]' : 'text-[#d8c19a] group-hover:text-white'}`} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
                <button
                  onClick={handleLogout}
                  className="group flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-white/70 transition-colors hover:bg-[#946313]/15 hover:text-white"
                >
                  <LogOut className="h-4 w-4 text-[#d8c19a] transition-colors group-hover:text-[#e8c375]" />
                  <span>{t('dash.menu.logout')}</span>
                </button>
              </nav>
            </div>
          </div>

          {/* Bottom Sidebar Widget: Download Mobile App */}
          <div className="relative m-3 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#1a3c58] to-[#0a1730] p-4 text-white shadow-card sm:m-4">
            {/* Background circular overlay */}
            <div className="pointer-events-none absolute -bottom-6 -right-6 h-24 w-24 rounded-full bg-white/5" />

            <div className="relative z-10 space-y-3">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/10 text-[#f2d394]">
                <Smartphone className="w-3.5 h-3.5" />
              </div>

              <div>
                <h4 className="text-xs font-bold leading-tight text-white">
                  {t('dash.app.title')}
                </h4>
                <p className="mt-1 text-[11px] text-white/65">
                  {t('dash.app.subtitle')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleInstallApp()}
                className="w-full rounded-md border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-bold text-white shadow-xs transition-colors hover:bg-white/15 active:scale-[0.98]"
              >
                {installPrompt ? t('dash.app.btn') : t('dash.app.installHelpButton')}
              </button>
              {installMessage && <p role="status" className="text-[11px] leading-relaxed text-white/75">{installMessage}</p>}
            </div>
          </div>
        </div>
      </aside>

      {/* 2. MAIN CONTENT BODY */}
      <div ref={workspace} className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {/* Workspace header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[#e5d8bf] bg-[#fffcf6]/90 px-3 backdrop-blur-xl sm:h-[76px] sm:px-5 lg:px-8">
          {/* Left: Mobile Toggle & Search Bar */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-md sm:gap-4">
            <button
              onClick={() => setSidebarOpen(true)}
              ref={menuTrigger}
              aria-controls="workspace-menu"
              aria-label={language === 'de' ? 'Menü öffnen' : 'Open navigation menu'}
              aria-expanded={sidebarOpen}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#1a3c58] transition-colors hover:bg-[#f4ead5] lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Pill Search Input with Keyboard Badge */}
            <div className="relative hidden w-full max-w-sm sm:block">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#98a0ab]" />
              <input
                type="text"
                placeholder={t('dash.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && searchMatches[0]) {
                    navigate(searchMatches[0].href);
                    setSearchQuery('');
                  }
                  if (event.key === 'Escape') setSearchQuery('');
                }}
                aria-label={t('dash.searchPlaceholder')}
                aria-expanded={searchMatches.length > 0}
                className="w-full rounded-full border border-[#1a3c58]/5 bg-[#102a43] py-2.5 pl-10 pr-12 text-xs text-white placeholder:text-white/55 shadow-sm transition-all focus:border-[#c49a4a] focus:outline-none focus:ring-4 focus:ring-[#c49a4a]/15"
              />
              {searchMatches.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-[#e5d8bf] bg-white p-1.5 shadow-card">
                  {searchMatches.slice(0, 6).map(item => (
                    <Link key={item.href} to={item.href} onClick={() => setSearchQuery('')} className="flex items-center rounded-xl px-3 py-2.5 text-xs font-semibold text-[#34445a] hover:bg-[#f5f2eb]">
                      {item.label}
                    </Link>
                  ))}
                </div>
              )}

            </div>
          </div>

          {/* Right: Language Toggle, Message Icon, Notification Bell, User Profile Pill */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <LanguageToggle />

            {/* Mail Icon Button */}
            <Link
              to={messageDestination}
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-[#e5d8bf] bg-[#f7f2e8] text-[#1a3c58] shadow-2xs transition-colors hover:border-[#d8c19a] hover:text-[#946313] sm:flex"
              aria-label={isAdmin ? 'Open admissions enquiries' : isTeacher ? 'Open student submissions' : 'Open student community'}
              title={isAdmin ? 'Admissions enquiries' : isTeacher ? 'Student submissions' : 'Student community'}
            >
              <Mail className="w-4 h-4" />
            </Link>

            {/* Bell Icon Button */}
            {isStudent && <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#e5d8bf] bg-[#f7f2e8] text-[#1a3c58] shadow-2xs transition-colors hover:border-[#d8c19a] hover:text-[#946313]"
              >
                <Bell className="w-4 h-4" />
                {notifications.some(item => !item.isRead) && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#946313] ring-2 ring-white" />}
              </button>

              {notificationsOpen && (
                <div className="fixed inset-x-2 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-[#e5d8bf] bg-white py-3 shadow-card sm:absolute sm:inset-x-auto sm:right-0 sm:w-80">
                  <div className="flex items-center justify-between border-b border-[#eee9df] px-4 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-navy-950">Notifications</span>
                    <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-germanRed">{notifications.filter(item => !item.isRead).length} New</span>
                  </div>
                  <div className="max-h-[min(15rem,calc(100dvh-7rem))] divide-y divide-[#f2efe8] overflow-y-auto text-xs">
                    {notificationsError ? <p role="alert" className="p-4 text-rose-700">{notificationsError}</p> : notifications.length === 0 ? <p className="p-4 text-slate-500">No notifications yet.</p> : notifications.map(notification => (
                      <button key={notification.id} type="button" onClick={() => void openNotification(notification)} className="block w-full p-3 text-left transition-colors hover:bg-[#f8f6f0]">
                        <p className="font-bold text-navy-950">{notification.title}</p>
                        <p className="mt-0.5 text-slate-500">{notification.message}</p>
                        <span className="mt-1 block text-[11px] text-[#647781]">{new Date(notification.createdAt).toLocaleString()}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>}

            {/* User Profile Pill matching screenshot */}
            <div className="flex items-center gap-2 pl-0 sm:pl-1">
              <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-gradient-to-br from-[#c49a4a] to-[#1a3c58] text-sm font-extrabold text-white shadow-card sm:h-10 sm:w-10">
                {/* 3D avatar representation */}
                <span className="text-xs font-bold">
                  {user?.firstName?.[0] || 'U'}{user?.lastName?.[0] || ''}
                </span>
              </div>
              <div className="hidden lg:block max-w-40 truncate text-left leading-tight">
                <p className="text-xs font-bold text-dark">{user?.firstName} {user?.lastName}</p>
                <p className="text-[11px] text-gray-400">{user?.email}</p>
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Nested Route Content */}
        <main className="dashboard-main min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3 sm:p-5 lg:p-7">
          <div className="dashboard-content mx-auto w-full min-w-0 max-w-screen-2xl">
            <Outlet />
          </div>
        </main>
      </div>
      {(isStudent || isTeacher) && <HelpChatWidget />}
    </div>
  );
}

export default DashboardLayout;
