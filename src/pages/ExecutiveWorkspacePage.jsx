import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/adminApi';
import { Award, CalendarDays, FileText, RefreshCw, Send, ShieldCheck, Users } from 'lucide-react';

const RECORD_META = [
  { type: 'proposal', perm: 'proposals', label: 'Proposal' },
  { type: 'report', perm: 'reports', label: 'Report' },
  { type: 'minutes', perm: 'minutes', label: 'Meeting Minutes' },
  { type: 'correspondence', perm: 'correspondence', label: 'Official Correspondence' },
  { type: 'publicity', perm: 'publicity', label: 'Publicity / Media' },
  { type: 'finance', perm: 'finance', label: 'Financial Record' },
  { type: 'treasury', perm: 'treasury', label: 'Treasury Record' },
  { type: 'event_plan', perm: 'event_plan', label: 'Event Plan' },
  { type: 'welfare', perm: 'welfare', label: 'Welfare Initiative' },
  { type: 'sports', perm: 'sports', label: 'Sports Programme' },
];

export default function ExecutiveWorkspacePage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [recordType, setRecordType] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) {
        navigate('/login', { replace: true });
        return;
      }
      const res = await fetch('/api/executive', {
        headers: { Authorization: 'Bearer ' + token },
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not load Executive workspace.');
      setData(json);
      const permSet = new Set(json.permissions || []);
      const firstAllowed = RECORD_META.find((m) => permSet.has(m.perm));
      if (firstAllowed) setRecordType((prev) => prev || firstAllowed.type);
    } catch (e) {
      setError(e.message || 'Executive access is not active for this account.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setError('Authentication is not configured.');
      return;
    }
    load();
  }, [load]);

  const submitRecord = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error('Sign in again.');
      const res = await fetch('/api/executive/records', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ record_type: recordType, title, body }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not submit record.');
      setNotice('Record submitted successfully.');
      setTitle('');
      setBody('');
      await load();
    } catch (e) {
      setError(e.message || 'Submission failed.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="py-16 text-center text-sm text-slate-500">Loading Executive workspace…</p>;
  if (!data) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center dark:border-amber-900/60 dark:bg-amber-950/30">
        <Award className="mx-auto text-amber-600" size={28} />
        <h1 className="mt-3 text-lg font-black text-slate-900 dark:text-white">Executive Workspace Unavailable</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{error || 'You do not currently hold an active Executive appointment.'}</p>
        <button onClick={() => navigate('/dashboard')} className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white">
          Return to Student Dashboard
        </button>
      </div>
    );
  }

  const permSet = new Set(data.permissions || []);
  const allowedRecordTypes = RECORD_META.filter((m) => permSet.has(m.perm));

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <section className="rounded-3xl bg-gradient-to-r from-[#3B2B87] via-[#4936a8] to-[#5E4BFF] p-6 text-white shadow-xl sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider">
              <Award size={14} /> Active Executive Appointment
            </p>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">{data.position?.name || 'FOSSA Executive'}</h1>
            <p className="mt-1 text-sm text-indigo-100">
              {data.administration?.name} • {data.administration?.academic_session}
            </p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-indigo-200">
              <CalendarDays size={14} /> Tenure: {data.appointment?.start_date} to {data.appointment?.end_date} ({data.appointment?.appointment_type})
            </p>
          </div>
          <button onClick={load} className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(data.permissions || []).map((p) => (
            <span key={p} className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize">
              {String(p).replaceAll('_', ' ')}
            </span>
          ))}
        </div>
      </section>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</div>}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Position-Scoped Record Submission */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="flex items-center gap-2">
            <FileText className="text-[#5E4BFF]" size={20} />
            <h2 className="text-lg font-black">Submit Official Record</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Only record types authorized for your position ({data.position?.name}) are available.
          </p>

          {allowedRecordTypes.length ? (
            <form onSubmit={submitRecord} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Record type
                  <select
                    value={recordType}
                    onChange={(e) => setRecordType(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {allowedRecordTypes.map((m) => (
                      <option key={m.type} value={m.type}>{m.label}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Title
                  <input
                    required
                    maxLength={180}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Science Week Budget Proposal"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>
              </div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                Details
                <textarea
                  required
                  rows={4}
                  maxLength={10000}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write the full proposal, minutes, report, or initiative details…"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </label>
              <button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">
                <Send size={15} /> {saving ? 'Submitting…' : 'Submit record'}
              </button>
            </form>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Your position has view-only access to the Executive directory.</p>
          )}

          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <h3 className="text-sm font-bold">Authorized Records ({(data.records || []).length})</h3>
            {(data.records || []).length ? (
              <div className="mt-3 space-y-3">
                {data.records.map((rec) => (
                  <article key={rec.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-bold text-slate-900 dark:text-white">{rec.title}</h4>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {rec.record_type.replaceAll('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{rec.body}</p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      By {rec.created_by_name || 'Executive'} · {new Date(rec.created_at).toLocaleString()}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">No records submitted in your authorized categories yet.</p>
            )}
          </div>
        </section>

        {/* Executive Directory */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Users className="text-[#5E4BFF]" size={20} />
            <h2 className="text-lg font-black">Executive Directory</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">Current officers for {data.administration?.academic_session}.</p>
          <div className="mt-4 space-y-2.5">
            {(data.directory || []).map((ex) => (
              <div key={ex.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
                <p className="text-sm font-bold text-slate-900 dark:text-white">{ex.name}</p>
                <p className="text-xs font-semibold text-[#5E4BFF]">{ex.position}</p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500">{ex.email}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <ShieldCheck size={14} className="mb-1 text-emerald-600" />
            Executive status never grants Admin or Super Admin privileges, and automatically expires on <strong>{data.appointment?.end_date}</strong>.
          </div>
        </section>
      </div>
    </div>
  );
}
