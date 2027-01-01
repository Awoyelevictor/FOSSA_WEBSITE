import React, { useCallback, useEffect, useState } from 'react';
import { History, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { adminRequest } from '../../lib/adminApi';

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#5E4BFF] dark:border-white/10 dark:bg-[#14141F] dark:text-white';
const cardCls =
  'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#222230]';

export function EditorManagementSection({ onError, onNotice }) {
  const [appointments, setAppointments] = useState([]);
  const [history, setHistory] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [maxActive, setMaxActive] = useState(2);
  const [migrationPending, setMigrationPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState('');
  const [approvedByTitle, setApprovedByTitle] = useState('HOD / Faculty Administrator');
  const [appointmentDate, setAppointmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminRequest('editors');
      setAppointments(data.appointments || []);
      setHistory(data.history || []);
      setCandidates(data.candidates || []);
      setMaxActive(data.maxActive || 2);
      setMigrationPending(Boolean(data.migrationPending));
      if (!userId && data.candidates?.length) setUserId(data.candidates[0].id);
    } catch (e) {
      onError?.(e.message || 'Could not load Editor appointments.');
    } finally {
      setLoading(false);
    }
  }, [onError, userId]);

  useEffect(() => {
    load();
  }, [load]);

  const appoint = async (e) => {
    e.preventDefault();
    setSaving(true);
    onError?.('');
    onNotice?.('');
    try {
      await adminRequest('editors', {
        method: 'POST',
        body: { userId, approvedByTitle, appointmentDate, notes },
      });
      setNotes('');
      onNotice?.('Editor appointed successfully. Their original account role is preserved.');
      await load();
    } catch (e) {
      onError?.(e.message || 'Could not appoint Editor.');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (appt) => {
    if (!window.confirm(`Revoke Editor appointment for ${appt.display_name || appt.email}?`)) return;
    onError?.('');
    onNotice?.('');
    try {
      await adminRequest(`editors/${appt.id}`, {
        method: 'DELETE',
        body: { reason: 'Revoked by administrator' },
      });
      onNotice?.('Editor appointment revoked and archived in history.');
      await load();
    } catch (e) {
      onError?.(e.message || 'Could not revoke Editor.');
    }
  };

  if (loading) return <p className="py-12 text-center text-sm text-slate-500">Loading Editor appointments…</p>;

  return (
    <div className="space-y-6">
      {migrationPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Apply the additive migration <code>supabase/migrations/202701010001_roles_editors_executives_tenure.sql</code> in Supabase SQL Editor to enable Editor appointment persistence.
        </div>
      )}

      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Active Editors ({appointments.length} / {maxActive})</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Maximum of {maxActive} active Editors enforced server-side. Editors submit drafts for administrator approval and cannot manage users, roles, or system settings.
            </p>
          </div>
          <span className="rounded-full bg-[#5E4BFF]/15 px-3 py-1 text-xs font-bold text-[#5E4BFF]">
            {appointments.length >= maxActive ? 'Limit Reached' : `${maxActive - appointments.length} slot(s) available`}
          </span>
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
          {appointments.length ? (
            appointments.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {a.display_name || a.email}
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      Base: {a.base_role}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {a.email} · Appointed {a.appointment_date} · Approved by {a.approved_by_title || 'Admin'}
                  </p>
                  {a.notes && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{a.notes}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => revoke(a)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <Trash2 size={14} /> Revoke
                </button>
              </div>
            ))
          ) : (
            <p className="py-6 text-center text-sm text-slate-500">No active Editor appointments yet.</p>
          )}
        </div>
      </section>

      <form onSubmit={appoint} className={cardCls}>
        <div className="flex items-center gap-2">
          <UserPlus className="text-[#5E4BFF]" size={19} />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Appoint New Editor</h3>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">Select an existing trusted staff member, lecturer, or approved content officer.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Account *
            <select required value={userId} onChange={(e) => setUserId(e.target.value)} className={inputCls}>
              <option value="">Select user</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.display_name ? `${c.display_name} — ` : ''}{c.email} ({c.role})
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Approval authority *
            <input required value={approvedByTitle} onChange={(e) => setApprovedByTitle(e.target.value)} className={inputCls} placeholder="e.g. HOD, Faculty of Science" />
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Appointment date *
            <input type="date" required value={appointmentDate} onChange={(e) => setAppointmentDate(e.target.value)} className={inputCls} />
          </label>
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Notes (optional)
            <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} placeholder="Reference or authorization note" />
          </label>
        </div>
        <button
          disabled={saving || migrationPending || appointments.length >= maxActive || !userId}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B2B87] to-[#5E4BFF] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          <ShieldCheck size={16} /> {saving ? 'Appointing…' : 'Appoint Editor'}
        </button>
      </form>

      <section className={cardCls}>
        <div className="flex items-center gap-2">
          <History className="text-slate-500" size={18} />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Editor Appointment History ({history.length})</h3>
        </div>
        {history.length ? (
          <div className="mt-3 divide-y divide-slate-100 dark:divide-white/10">
            {history.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <p className="font-bold text-slate-800 dark:text-slate-200">{h.display_name || h.email}</p>
                  <p className="text-slate-500">
                    Appointed {h.appointment_date} · Revoked {h.revoked_at ? new Date(h.revoked_at).toLocaleDateString() : '—'}
                    {h.revoke_reason ? ` · ${h.revoke_reason}` : ''}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">Revoked</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-slate-500">No historical Editor appointments recorded yet.</p>
        )}
      </section>
    </div>
  );
}
