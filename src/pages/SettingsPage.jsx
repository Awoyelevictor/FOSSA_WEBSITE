import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/adminApi';
import { ChevronDown } from '../components/animate-ui/icons/chevron-down';
import { ChevronRight } from '../components/animate-ui/icons/chevron-right';
import { AnimateIn, AnimatedText } from '../components/AnimateLoad';

const PREFS_KEY = 'fossa_user_prefs_v1';

function readLocalPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export const SettingsPage = () => {
  const { theme, toggleTheme } = useTheme();
  const [language, setLanguage] = useState(() => readLocalPrefs().language || 'en');
  const [emailNotifications, setEmailNotifications] = useState(() =>
    readLocalPrefs().emailNotifications !== false
  );
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active || !data?.user) return;
      const meta = data.user.user_metadata || {};
      if (typeof meta.email_notifications === 'boolean') {
        setEmailNotifications(meta.email_notifications);
      }
      if (meta.language) {
        setLanguage(meta.language);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const flashSaved = (msg = 'Preference saved.') => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 2200);
  };

  const persistPrefs = async (next) => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ language, emailNotifications, ...next }));
    } catch {}
    if (supabase) {
      await supabase.auth
        .updateUser({
          data: {
            language: next.language ?? language,
            email_notifications: next.emailNotifications ?? emailNotifications,
          },
        })
        .catch(() => {});
    }
    flashSaved();
  };

  const handleLanguageChange = (e) => {
    const val = e.target.value;
    setLanguage(val);
    persistPrefs({ language: val });
  };

  const handleNotificationsToggle = () => {
    const nextVal = !emailNotifications;
    setEmailNotifications(nextVal);
    persistPrefs({ emailNotifications: nextVal });
  };

  return (
    <div className="mx-auto w-full max-w-5xl pb-10 text-left">
      <AnimateIn direction="down" delay={0.05} className="mb-8 hidden md:block">
        <div className="mb-2 flex items-center gap-4">
          <img src="/logo.png" alt="FOSSA" className="h-12 w-12 shrink-0 object-contain" />
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              <AnimatedText text="Settings" />
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage your account and app preferences.
            </p>
          </div>
        </div>
      </AnimateIn>

      {savedNotice && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
        >
          {savedNotice}
        </p>
      )}

      <AnimateIn
        direction="up"
        delay={0.15}
        className="mb-6 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900 md:p-8"
      >
        <div className="space-y-8 text-left">
          {/* General Settings */}
          <div>
            <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
              General Settings
            </h3>

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Language
                </span>
                <div className="relative">
                  <select
                    value={language}
                    onChange={handleLanguageChange}
                    className="cursor-pointer appearance-none bg-transparent pr-6 text-right text-sm font-medium text-slate-500 focus:outline-none dark:text-slate-400"
                  >
                    <option value="en">English</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center text-slate-400">
                    <ChevronDown className="h-4 w-4" animateOnHover={true} animateOnTap={true} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  Theme
                </span>
                <div className="relative">
                  <select
                    value={theme}
                    onChange={(e) => {
                      if (e.target.value !== theme) toggleTheme();
                    }}
                    className="cursor-pointer appearance-none bg-transparent pr-6 text-right text-sm font-medium text-slate-500 focus:outline-none dark:text-slate-400"
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center text-slate-400">
                    <ChevronDown className="h-4 w-4" animateOnHover={true} animateOnTap={true} />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pb-2">
                <div>
                  <span className="block text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Email Notifications
                  </span>
                  <span className="text-xs text-slate-400">
                    {emailNotifications ? 'Enabled for notices and updates' : 'Paused'}
                  </span>
                </div>
                <label className="relative inline-flex cursor-pointer items-center">
                  <input
                    type="checkbox"
                    checked={emailNotifications}
                    onChange={handleNotificationsToggle}
                    className="peer sr-only"
                  />
                  <div className="peer h-6 w-11 rounded-full bg-slate-200 after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-slate-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-indigo-600 peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus:outline-none dark:bg-slate-700" />
                </label>
              </div>
            </div>
          </div>

          {/* Account & Security */}
          <div>
            <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
              Account &amp; Security
            </h3>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <Link
                to="/dashboard/profile"
                className="group flex items-center justify-between py-3"
              >
                <div>
                  <span className="block text-sm font-semibold text-slate-700 transition-colors group-hover:text-indigo-600 dark:text-slate-300 dark:group-hover:text-indigo-400">
                    Edit Profile (Photo, Department &amp; Level)
                  </span>
                  <span className="text-xs text-slate-400">
                    Update your face photo, name, phone, department, or level
                  </span>
                </div>
                <ChevronRight
                  className="h-4 w-4 text-slate-400 transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                  animateOnHover={true}
                  animateOnTap={true}
                />
              </Link>

              <Link
                to="/dashboard/profile#password"
                className="group flex items-center justify-between py-3"
              >
                <div>
                  <span className="block text-sm font-semibold text-slate-700 transition-colors group-hover:text-indigo-600 dark:text-slate-300 dark:group-hover:text-indigo-400">
                    Change Password
                  </span>
                  <span className="text-xs text-slate-400">
                    Set a new password for your FOSSA account
                  </span>
                </div>
                <ChevronRight
                  className="h-4 w-4 text-slate-400 transition-colors group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                  animateOnHover={true}
                  animateOnTap={true}
                />
              </Link>
            </div>
          </div>
        </div>
      </AnimateIn>
    </div>
  );
};
