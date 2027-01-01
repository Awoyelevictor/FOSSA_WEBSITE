import React, { useEffect, useState } from 'react';
import { LayoutDashboard } from './animate-ui/icons/layout-dashboard';
import { ClipboardList as BookOpen } from './animate-ui/icons/clipboard-list';
import { ClipboardList as FileText } from './animate-ui/icons/clipboard-list';
import { Clock as Calendar } from './animate-ui/icons/clock';
import { Bell } from './animate-ui/icons/bell';
import { User } from './animate-ui/icons/user';
import { Users } from './animate-ui/icons/users';
import { Settings } from './animate-ui/icons/settings';
import { MessageCircleQuestion as HelpCircle } from './animate-ui/icons/message-circle-question';
import { LogOut } from './animate-ui/icons/log-out';
import { List as ListIcon } from './animate-ui/icons/list';
import { ChevronDown } from './animate-ui/icons/chevron-down';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/adminApi';

const quickAccessLinks = [
  { icon: FileText, label: 'Resources', path: '/dashboard/resources' },
  { icon: FileText, label: 'Past Questions', path: '/dashboard/past-questions' },
  { icon: BookOpen, label: 'Lecture Notes', path: '/dashboard/lecture-notes' },
  { icon: Calendar, label: 'Timetable', path: '/dashboard/timetable' },
  { icon: Calendar, label: 'Events', path: '/dashboard/events' },
  { icon: Bell, label: 'Notices', path: '/dashboard/announcements' },
];

const otherLinks = [
  { icon: Users, label: 'Community', path: '/community' },
  { icon: ListIcon, label: 'Elections', path: '/elections' },
  { icon: User, label: 'Profile', path: '/dashboard/profile' },
  { icon: Settings, label: 'Settings', path: '/dashboard/settings' },
  { icon: HelpCircle, label: 'Help & Support', path: '/dashboard/help' },
];

export const DashboardSidebar = ({ isOpen, setIsOpen }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const isInsideQuickAccess =
    location.pathname === '/dashboard/quick-access' ||
    quickAccessLinks.some(
      (link) => location.pathname === link.path || location.pathname.startsWith(link.path + '/')
    );

  const [quickAccessOpen, setQuickAccessOpen] = useState(isInsideQuickAccess);
  const [isExecutive, setIsExecutive] = useState(false);

  useEffect(() => {
    if (isInsideQuickAccess) setQuickAccessOpen(true);
  }, [isInsideQuickAccess]);

  useEffect(() => {
    let active = true;
    supabase?.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      try {
        const res = await fetch('/api/auth/profile', {
          headers: { Authorization: 'Bearer ' + token },
        });
        const profile = await res.json().catch(() => ({}));
        if (active && res.ok) setIsExecutive(Boolean(profile.is_executive));
      } catch {}
    });
    return () => { active = false; };
  }, []);

  const logout = async () => {
    try {
      await supabase?.auth.signOut();
    } finally {
      if (setIsOpen) setIsOpen(false);
      navigate('/login');
    }
  };

  const linkCls = (path) => {
    const isActive =
      location.pathname === path ||
      (path !== '/dashboard' && location.pathname.startsWith(path + '/'));
    return `flex w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${
      isActive
        ? 'bg-indigo-600 text-white shadow-md'
        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
    }`;
  };

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 flex-col bg-[#0f172a] p-4 text-slate-300 transition-transform duration-300 lg:static lg:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="mb-8 mt-4 flex items-center justify-center">
        <div className="relative flex h-24 w-24 flex-col items-center justify-center overflow-hidden rounded-full border-4 border-indigo-900 bg-white/5 shadow-xl">
          <div className="absolute inset-0 rounded-full bg-blue-900/20" />
          <img
            src="/logo.png"
            alt="FOSSA Logo"
            className="z-10 h-16 w-16 object-contain drop-shadow-lg"
          />
        </div>
      </div>

      <nav className="flex-grow space-y-1 overflow-y-auto pr-2 custom-scrollbar" aria-label="Dashboard navigation">
        {/* Dashboard */}
        <Link
          onClick={() => setIsOpen && setIsOpen(false)}
          to="/dashboard"
          aria-current={location.pathname === '/dashboard' ? 'page' : undefined}
          className={linkCls('/dashboard')}
        >
          <LayoutDashboard className="h-5 w-5" animateOnHover={true} animateOnTap={true} />
          <span className="text-[0.85rem] font-medium">Dashboard</span>
        </Link>

        {/* Quick Access Dropdown */}
        <div>
          <button
            type="button"
            onClick={() => setQuickAccessOpen((prev) => !prev)}
            aria-expanded={quickAccessOpen}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 transition-colors ${
              isInsideQuickAccess
                ? 'bg-slate-800/80 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <span className="flex items-center gap-3">
              <ListIcon className="h-5 w-5" animateOnHover={true} animateOnTap={true} />
              <span className="text-[0.85rem] font-medium">Quick Access</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                quickAccessOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {quickAccessOpen && (
            <div className="ml-4 mt-1 space-y-1 border-l border-slate-800 pl-3">
              {quickAccessLinks.map((link) => {
                const isActive =
                  location.pathname === link.path ||
                  location.pathname.startsWith(link.path + '/');
                return (
                  <Link
                    key={link.path}
                    onClick={() => setIsOpen && setIsOpen(false)}
                    to={link.path}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 transition-colors ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <link.icon className="h-4 w-4 shrink-0" animateOnHover={true} animateOnTap={true} />
                    <span className="text-[0.82rem] font-medium">{link.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Executive Workspace (dynamically shown only for active Executive appointees) */}
        {isExecutive && (
          <Link
            onClick={() => setIsOpen && setIsOpen(false)}
            to="/dashboard/executive"
            aria-current={location.pathname === '/dashboard/executive' ? 'page' : undefined}
            className={linkCls('/dashboard/executive')}
          >
            <BookOpen className="h-5 w-5" animateOnHover={true} animateOnTap={true} />
            <span className="text-[0.85rem] font-medium">Executive Council</span>
          </Link>
        )}

        {/* Remaining links */}
        {otherLinks.map((link) => {
          const isActive =
            location.pathname === link.path ||
            location.pathname.startsWith(link.path + '/');
          return (
            <Link
              key={link.path}
              onClick={() => setIsOpen && setIsOpen(false)}
              to={link.path}
              aria-current={isActive ? 'page' : undefined}
              className={linkCls(link.path)}
            >
              <link.icon className="h-5 w-5" animateOnHover={true} animateOnTap={true} />
              <span className="text-[0.85rem] font-medium">{link.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 space-y-1 border-t border-slate-800/80 pb-2 pt-4">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <LogOut className="h-5 w-5" animateOnHover={true} animateOnTap={true} />
          <span className="text-[0.85rem] font-medium">Log out</span>
        </button>
      </div>
    </aside>
  );
};
