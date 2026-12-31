import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/adminApi';
import { getEvents as fetchEvents, setEventRegistration } from '../lib/eventsApi';
import { eventDateLabel, isEventPast } from '../lib/eventUtils';

export const UpcomingEvents = () => {
  const [session, setSession] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchEvents(session)
      .then((res) => {
        if (!active) return;
        const upcoming = (res.items || []).filter((ev) => !isEventPast(ev.date));
        setEvents(upcoming.slice(0, 3));
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load events.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session]);

  const handleToggle = async (ev) => {
    if (!session?.access_token) {
      setError('Sign in to register for events.');
      return;
    }
    setSavingId(ev.id);
    setError('');
    try {
      await setEventRegistration(ev.id, !ev.registered, session);
      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, registered: !item.registered } : item))
      );
    } catch (err) {
      setError(err.message || 'Could not update registration.');
    } finally {
      setSavingId('');
    }
  };

  return (
    <section className="flex h-full flex-col bg-transparent pt-2">
      <div className="mb-4 flex items-center justify-between px-1">
        <h2 className="text-[1.05rem] font-bold text-slate-900 dark:text-white">Upcoming Events</h2>
        <Link
          to="/dashboard/events"
          className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          View All
        </Link>
      </div>

      {error && (
        <p className="mb-2 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          {error}
        </p>
      )}

      <div className="flex flex-grow flex-col gap-3">
        {loading ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-6 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
            Loading events…
          </div>
        ) : events.length > 0 ? (
          events.map((e) => (
            <div
              key={e.id}
              className="relative flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 text-left shadow-sm transition hover:border-indigo-200 dark:border-slate-800 dark:bg-slate-900"
            >
              <img
                src={e.image || '/logo.png'}
                onError={(evt) => {
                  evt.currentTarget.onerror = null;
                  evt.currentTarget.src = '/logo.png';
                }}
                className="h-14 w-16 shrink-0 rounded-xl bg-slate-50 object-cover dark:bg-slate-800"
                alt=""
              />
              <div className="min-w-0 flex-1 pr-2">
                <h3 className="truncate text-[0.8rem] font-extrabold leading-tight text-slate-900 dark:text-white">
                  {e.title || 'FOSSA Event'}
                </h3>
                <p className="mt-0.5 truncate text-[0.65rem] font-medium text-slate-500 dark:text-slate-400">
                  {eventDateLabel(e.date)}
                  {e.venue ? ` · ${e.venue}` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={savingId === e.id}
                onClick={() => handleToggle(e)}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[0.65rem] font-bold transition disabled:opacity-50 ${
                  e.registered
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-400'
                    : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400'
                }`}
              >
                {savingId === e.id ? '…' : e.registered ? 'Registered' : 'Register'}
              </button>
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500">
            No upcoming events listed yet.
          </div>
        )}
      </div>
    </section>
  );
};
