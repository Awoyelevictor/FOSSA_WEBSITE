import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/adminApi';
import { ArrowLeft, RefreshCw, Trash2, UserRoundCog, Users, History } from 'lucide-react';
import { FOSSA_DEPARTMENTS, FOSSA_LEVELS } from '../lib/resourceTargeting';

export default function AcademicAdminPage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [lecturers, setLecturers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [history, setHistory] = useState([]);
  const [lecturerId, setLecturerId] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [level, setLevel] = useState('200');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deactivatingId, setDeactivatingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const request = useCallback(async (path = '', method = 'GET', body) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw Error('Sign in again.');
    const r = await fetch('/api/academic/advisors' + path, {
      method,
      headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(d.error || 'Request failed.');
    return d;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        navigate('/login');
        return;
      }
      const r = await fetch('/api/auth/profile', {
        headers: { Authorization: 'Bearer ' + data.session.access_token },
      });
      const p = await r.json();
      if (!r.ok) throw Error(p.error || 'Could not verify role.');
      if (!['super_admin', 'admin'].includes(p.role)) {
        navigate('/dashboard');
        return;
      }
      setProfile(p);
      const d = await request();
      setLecturers(d.lecturers || []);
      setAssignments(d.assignments || []);
      setHistory(d.history || []);
      if (!lecturerId && d.lecturers?.length) setLecturerId(d.lecturers[0].user_id);
    } catch (e) {
      setError(e.message || 'Could not load assignments.');
    } finally {
      setLoading(false);
    }
  }, [navigate, request, lecturerId]);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setError('Authentication is not configured.');
      return;
    }
    load();
  }, [load]);

  const assign = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request('', 'POST', { lecturerId, department: department.trim(), level: Number(level) });
      setNotice('Level Advisor assignment saved. Any previous advisor for this cohort was moved to history.');
      await load();
    } catch (e) {
      setError(e.message || 'Could not assign advisor.');
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (assignment) => {
    if (!window.confirm(`Deactivate Level Advisor assignment for ${assignment.department} • ${assignment.level} Level?`)) return;
    setDeactivatingId(assignment.id);
    setError('');
    setNotice('');
    try {
      await request('/' + assignment.id, 'DELETE', { reason: 'Deactivated from Level Advisor management' });
      setNotice('Assignment deactivated and preserved in history.');
      await load();
    } catch (e) {
      setError(e.message || 'Could not deactivate assignment.');
    } finally {
      setDeactivatingId('');
    }
  };

  const lecturerLabel = (id) => {
    const l = lecturers.find((x) => x.user_id === id);
    return l ? `${l.display_name || l.email}${l.email && l.display_name ? ' (' + l.email + ')' : ''}` : id;
  };

  const canManage = ['super_admin', 'admin'].includes(profile?.role);

  return (
    <main className="min-h-screen bg-[#F4F6FA] px-4 py-8 text-slate-900 dark:bg-[#14141F] dark:text-white">
      <div className="mx-auto max-w-5xl space-y-6">
        <button onClick={() => navigate('/admin')} className="inline-flex items-center gap-2 text-sm font-bold text-[#5E4BFF]">
          <ArrowLeft size={16} /> Back to Admin Console
        </button>

        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-[#5E4BFF]">FOSSA • Academic Administration</p>
            <h1 className="mt-1 text-3xl font-black">Level Advisor Management</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Assign approved lecturers to supervise a specific department and level (read-only academic oversight).
            </p>
          </div>
          <button
            onClick={load}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold dark:border-white/10 dark:bg-[#222230]"
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
            {notice}
          </p>
        )}

        {loading ? (
          <p className="py-12 text-center text-slate-500">Loading lecturers and assignments…</p>
        ) : (
          <>
            <form
              onSubmit={assign}
              className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#222230]"
            >
              <div className="flex items-center gap-3">
                <UserRoundCog className="text-[#5E4BFF]" size={24} />
                <div>
                  <h2 className="font-black">Assign or Replace Level Advisor</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Each cohort has one active advisor. Reassigning archives the previous assignment automatically.
                  </p>
                </div>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-3">
                <label className="text-sm font-bold">
                  Approved lecturer
                  <select
                    required
                    value={lecturerId}
                    onChange={(e) => setLecturerId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-white/10 dark:bg-[#14141F]"
                    disabled={!lecturers.length}
                  >
                    <option value="">Select lecturer</option>
                    {lecturers.map((l) => (
                      <option key={l.user_id} value={l.user_id}>
                        {l.display_name || l.email || l.user_id} {l.email ? `(${l.email})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-bold">
                  Department
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-white/10 dark:bg-[#14141F]"
                  >
                    {FOSSA_DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-bold">
                  Level
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-white/10 dark:bg-[#14141F]"
                  >
                    {FOSSA_LEVELS.map((n) => (
                      <option key={n} value={String(n)}>
                        {n} Level
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                disabled={saving || !lecturerId || !canManage}
                className="mt-5 rounded-xl bg-gradient-to-r from-[#3B2B87] to-[#5E4BFF] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Assign Level Advisor'}
              </button>
              {!lecturers.length && (
                <p className="mt-3 text-sm text-slate-500">
                  No approved lecturer accounts found. Approve a lecturer application first.
                </p>
              )}
            </form>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#222230]">
              <div className="flex items-center gap-2">
                <Users className="text-[#5E4BFF]" size={20} />
                <h2 className="font-black">Active Assignments ({assignments.length})</h2>
              </div>
              {assignments.length ? (
                <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
                  {assignments.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <div>
                        <p className="font-bold">{lecturerLabel(a.lecturer_id)}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {a.department} • {a.level} Level · Assigned {a.created_at ? new Date(a.created_at).toLocaleDateString() : '—'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          Active
                        </span>
                        {canManage && (
                          <button
                            type="button"
                            disabled={deactivatingId === a.id}
                            onClick={() => deactivate(a)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30"
                          >
                            <Trash2 size={13} /> {deactivatingId === a.id ? 'Removing…' : 'Deactivate'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-slate-500">No active Level Advisor assignments yet.</p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#222230]">
              <div className="flex items-center gap-2">
                <History className="text-slate-500" size={20} />
                <h2 className="font-black">Assignment History ({history.length})</h2>
              </div>
              {history.length ? (
                <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
                  {history.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">{lecturerLabel(a.lecturer_id)}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {a.department} • {a.level} Level
                          {a.deactivated_reason ? ` · ${a.deactivated_reason}` : ''}
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                        Inactive
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-6 text-center text-xs text-slate-500">No previous advisor assignments recorded yet.</p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
