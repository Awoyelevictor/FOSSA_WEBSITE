import React, { useEffect, useState } from 'react';
import { Clock as CalendarIcon } from './animate-ui/icons/clock';
import { getPublishedContent } from '../lib/publicContent';

function formatRange(dateText = '') {
  return String(dateText || '').trim() || 'Date TBA';
}

export const SemesterCalendar = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getPublishedContent('site-content')
      .then((all) => {
        if (!active) return;
        const calendarItems = (all || [])
          .filter((item) => /semester calendar/i.test(String(item.category || '')))
          .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
        setItems(calendarItems);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading || items.length === 0) return null;

  return (
    <section className="mb-6 rounded-3xl border border-indigo-100 bg-white p-5 shadow-sm dark:border-indigo-900/40 dark:bg-slate-900 md:p-7">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
          <CalendarIcon className="h-5 w-5" animateOnHover={true} />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Official Semester Calendar
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Key academic dates published by FOSSA administration.
          </p>
        </div>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((item) => {
          const badge = String(item.category || '')
            .replace(/^semester calendar\s*[:—–-]?\s*/i, '')
            .trim();
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-slate-900 dark:text-white">{item.title}</p>
                  {badge && (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {badge}
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {item.description}
                  </p>
                )}
              </div>
              <span className="shrink-0 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {formatRange(item.date)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
};
