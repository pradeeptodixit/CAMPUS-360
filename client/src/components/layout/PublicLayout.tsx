import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { CampusLogo } from '../common/Brand';
import { Button } from '../ui';
import { useAuth } from '../../context/AuthContext';
import { useAccessibility } from '../../context/AccessibilityContext';

export const PublicLayout = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const { language, setLanguage, t } = useAccessibility();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const navItems = [
    { to: '/', label: 'Overview' },
    { to: '/about', label: 'About CAMPUS360' },
    { to: '/verify', label: 'Verify Certificate' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#070b14] text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070b14]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <CampusLogo />

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary navigation">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`text-sm font-medium transition-colors ${
                  location.pathname === item.to
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
              className="text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-700/80 text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              aria-label="Switch language"
            >
              {language === 'en' ? 'हिन्दी' : 'English'}
            </button>
            {user ? (
              <Link to="/app">
                <Button size="sm">Open Command Centre</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    {t('signIn')}
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">{t('getStarted')}</Button>
                </Link>
              </>
            )}
          </div>

          <button
            className="md:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-slate-800 bg-[#0b1220] px-4 py-4 space-y-3">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-1.5 text-sm text-slate-200"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 border-t border-slate-800 flex gap-2">
              {user ? (
                <Link to="/app" className="w-full" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full" size="sm">
                    Open Command Centre
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" className="w-full" size="sm">
                      {t('signIn')}
                    </Button>
                  </Link>
                  <Link to="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full" size="sm">
                      {t('getStarted')}
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Standalone product footer — strictly zero repository or external project-access links */}
      <footer className="border-t border-slate-800/80 bg-[#060a12]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <CampusLogo />
            <p className="mt-3 text-xs text-slate-400 max-w-md">
              {t('brandTagline')} — An enterprise-oriented digital university operating ecosystem
              built for academics, collaboration, institutional intelligence, and student growth.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-slate-400">
            <Link to="/" className="hover:text-white">
              Overview
            </Link>
            <Link to="/about" className="hover:text-white">
              About CAMPUS360
            </Link>
            <Link to="/verify" className="hover:text-white">
              Verify Certificate
            </Link>
            <Link to="/login" className="hover:text-white">
              Campus Sign In
            </Link>
          </div>
        </div>
        <div className="border-t border-slate-900 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Copyright © 2026 Pradeepto Dixit. All rights reserved.</span>
          <span className="text-[#d4b06a]/85 font-medium">
            Created &amp; Engineered by Pradeepto Dixit
          </span>
        </div>
      </footer>
    </div>
  );
};
