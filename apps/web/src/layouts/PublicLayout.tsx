import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Logo } from '../components/brand/Logo.js';
import { LanguageToggle } from '../components/ui/LanguageToggle.js';
import { useAuth } from '../context/AuthContext.js';
import { useLanguage } from '../context/LanguageContext.js';
import {
  Menu,
  X,
  BookOpen,
  Award,
  Users,
  ArrowRight,
  ShieldCheck,
  Globe,
  Sparkles
} from 'lucide-react';

export function PublicLayout() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        menuButton.current?.focus();
      }
    };
    const desktop = window.matchMedia('(min-width: 1280px)');
    const closeOnResize = () => { if (desktop.matches) setMobileMenuOpen(false); };
    desktop.addEventListener('change', closeOnResize);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      desktop.removeEventListener('change', closeOnResize);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [mobileMenuOpen]);
  useEffect(() => { setMobileMenuOpen(false); }, [location.pathname]);

  const navLinks = [
    { href: '/courses', label: t('nav.courses') },
    { href: '/vocabulary', label: t('nav.vocabulary') },
    { href: '/about', label: t('nav.about') },
    { href: '/contact', label: t('nav.contact') },
    { href: '/teach/apply', label: language === 'de' ? 'Als Lehrkraft bewerben' : 'Teach with us' }
  ];

  const getDashboardLink = () => {
    if (!user) return '/login';
    if (user.role === 'ADMIN') return '/admin';
    if (user.role === 'TEACHER') return '/teacher';
    return '/student';
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9ff] font-sans text-gray-900 antialiased">
      {/* Top Subtle Announcement Ribbon */}
      <div className="border-b border-white/10 bg-navy-950 px-4 py-2 text-center text-xs font-medium text-white">
        <span className="inline-flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-sm bg-mint text-forest-950 text-[11px] font-bold tracking-wider uppercase border border-mint/30">
            {t('nav.ribbon.badge')}
          </span>
          <span>{t('nav.ribbon.text')}</span>
          <Link
            to="/courses"
            className="underline decoration-mint underline-offset-2 font-bold text-mint hover:text-white transition-colors ml-1 hidden sm:inline"
          >
            {t('nav.ribbon.cta')}
          </Link>
        </span>
      </div>

      {/* Main Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#dfe3f4] bg-white/95 shadow-xs backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-2 min-[360px]:px-4 sm:px-6 lg:px-8 h-16 xl:h-20 flex items-center justify-between">
          <Logo size="md" />

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-4">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.href;
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`text-sm font-semibold transition-colors ${
                    isActive
                      ? 'border-b-2 border-germanRed pb-0.5 font-bold text-navy-950'
                      : 'text-gray-600 hover:text-navy-950'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Action Buttons */}
          <div className="hidden xl:flex items-center space-x-3">
            <LanguageToggle />

            {user ? (
              <Link to={getDashboardLink()} className="inline-flex items-center gap-2 rounded-full bg-navy-900 px-5 py-2.5 text-center text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-navy-800 hover:shadow-lg">
                  <span>{t('nav.dashboard')}</span>
                  <ArrowRight className="w-4 h-4 text-mint" />
                </Link>
            ) : (
              <>
                <Link to="/login" className="text-center px-4 py-2 rounded-full border border-gray-200 bg-white hover:bg-gray-50 text-gray-800 text-sm font-semibold transition-all shadow-xs">
                    {t('nav.login')}
                  </Link>
                <Link to="/register" className="inline-flex items-center gap-1.5 rounded-full bg-germanRed px-5 py-2 text-center text-sm font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-germanRed-600 hover:shadow-lg">
                    <span>{t('nav.register')}</span>
                  </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger button */}
          <div className="xl:hidden flex items-center gap-2">
            <LanguageToggle />
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              ref={menuButton}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-menu"
              className="p-2.5 rounded-xl text-gray-700 hover:bg-gray-100"
              aria-label={language === 'de' ? 'Navigationsmenü' : 'Navigation menu'}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {mobileMenuOpen && (
          <div id="public-menu" className="max-h-[calc(100dvh-4rem)] space-y-4 overflow-y-auto overscroll-contain border-b border-[#dfe3f4] bg-white px-4 pb-6 pt-3 shadow-card xl:hidden">
            <nav className="flex flex-col space-y-3">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-base font-semibold text-gray-800 hover:text-forest-900 py-2 border-b border-gray-100"
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            <div className="pt-2 flex flex-col gap-2">
              {user ? (
                <Link to={getDashboardLink()} onClick={() => setMobileMenuOpen(false)} className="text-center w-full py-3 rounded-full bg-forest-900 text-white text-sm font-bold shadow-md">
                    {t('nav.mobile.dashboard')}
                  </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="text-center w-full py-2.5 rounded-full border border-gray-200 text-gray-800 text-sm font-bold">
                      {t('nav.login')}
                    </Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="w-full rounded-full bg-germanRed py-2.5 text-center text-sm font-bold text-white">
                      {t('nav.mobile.startFree')}
                    </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Page Content */}
      <main className="flex-1">
        {location.pathname === '/vocabulary' ? <div className="course-page max-w-7xl"><Outlet /></div> : <Outlet />}
      </main>

      {/* Cinematic Forest Dark Footer */}
      <footer className="border-t-4 border-germanRed bg-navy-950 pb-8 pt-12 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 border-b border-white/10 pb-12 sm:grid-cols-2 lg:grid-cols-5">
            {/* Brand column */}
            <div className="sm:col-span-2 space-y-4">
              <div className="inline-block">
                <Logo size="md" asLink={false} tone="inverse" />
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-white/65">
                {t('footer.tagline')}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-xs text-white/65">
                <span className="flex min-w-0 items-center gap-1.5">
                  <Globe className="h-4 w-4 shrink-0 text-[#ffcf1b]" /> <span className="break-words">{t('contact.office')}</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#ffcf1b]" /> <span>{t('footer.cefrLevels')}</span>
                </span>
              </div>
            </div>

            {/* Courses Column */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                {t('footer.colCourses')}
              </h4>
              <ul className="space-y-2 text-sm text-white/60 [&_a:hover]:text-white">
                <li><Link to="/courses?level=A1" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.a1')}</Link></li>
                <li><Link to="/courses?level=A2" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.a2')}</Link></li>
                <li><Link to="/courses?level=B1" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.b1')}</Link></li>
                <li><Link to="/courses?level=B2" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.b2')}</Link></li>
                <li><Link to="/courses" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.examPrep')}</Link></li>
              </ul>
            </div>

            {/* Practice Tools Column */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                {t('footer.colTools')}
              </h4>
              <ul className="space-y-2 text-sm text-white/60 [&_a:hover]:text-white">
                <li><Link to="/vocabulary" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.srs')}</Link></li>
                <li><Link to="/login" state={{ from: { pathname: '/student/speaking' } }} className="hover:text-forest-950 hover:underline transition-colors">{t('footer.speakingLab')}</Link></li>
                <li><Link to="/login" state={{ from: { pathname: '/student/schedule' } }} className="hover:text-forest-950 hover:underline transition-colors">{t('footer.liveClasses')}</Link></li>
                <li><Link to="/vocabulary" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.flashcards')}</Link></li>
                <li><Link to="/contact" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.mentorship')}</Link></li>
              </ul>
            </div>

            {/* Academy & Legal Column */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                {t('footer.colAcademy')}
              </h4>
              <ul className="space-y-2 text-sm text-white/60 [&_a:hover]:text-white">
                <li><Link to="/about" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.about')}</Link></li>
                <li><Link to="/contact" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.contact')}</Link></li>
                <li><Link to="/privacy" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.privacy')}</Link></li>
                <li><Link to="/terms" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.terms')}</Link></li>
                <li><Link to="/cookies" className="hover:text-forest-950 hover:underline transition-colors">{t('footer.cookies')}</Link></li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-4 pt-8 text-xs text-white/50 sm:flex-row">
            <p>© {new Date().getFullYear()} DeutschWelt Coaching. {t('footer.rights')}</p>
            <p className="flex items-center gap-1 font-medium">
              {t('footer.certNote')}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
