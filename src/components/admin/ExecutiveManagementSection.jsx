import React, { useCallback, useEffect, useState } from 'react';
import { Award, CalendarDays, History, Plus, Trash2, Users } from 'lucide-react';
import { adminRequest } from '../../lib/adminApi';

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#5E4BFF] dark:border-white/10 dark:bg-[#14141F] dark:text-white';
const cardCls =
  'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#222230]';

const PERM_OPTIONS = [
  'overview',
  'directory',
  'announcements',
  'events',
  'proposals',
  'reports',
  'minutes',
  'correspondence',
  'leadership_records',
  'publicity',
  'finance',
  'treasury',
  'event_plan',
  'welfare',
  'sports',
];

const addOneYear = (iso) => {
  const d = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};

export function ExecutiveManagementSection({ onError, onNotice }) {
  const [positions, setPositions] = useState([]);
  const [administrations, setAdministrations] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [students, setStudents] = useState([]);
  const [migrationPending, setMigrationPending] = useState(false);
  const [loading, setLoading] = useState(true);

  // Create administration form (default 1-year tenure)
  const today = new Date().toISOString().slice(0, 10);
  const [admName, setAdmName] = useState('');
  const [admSession, setAdmSession] = useState('2026/2027');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(() => addOneYear(today));
  const [activateNow, setActivateNow] = useState(true);

  // Assign student form
  const [selectedAdminId, setSelectedAdminId] = useState('');
  const [positionId, setPositionId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [appointmentType, setAppointmentType] = useState('elected');
  const [referenceNote, setReferenceNote] = useState('');

  // Add configurable position
  const [posName, setPosName] = useState('');
  const [posDesc, setPosDesc] = useState('');
  const [posPerms, setPosPerms] = useState(['overview', 'directory', 'proposals', 'reports']);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminRequest('executives');
      setPositions(data.positions || []);
      setAdministrations(data.administrations || []);
      setAppointments(data.appointments || []);
      setStudents(data.students || []);
      setMigrationPending(Boolean(data.migrationPending));
      if (!selectedAdminId && data.administrations?.length) {
        const activeAdm = data.administrations.find((a) => a.status === 'active') || data.administrations[0];
        setSelectedAdminId(activeAdm.id);
      }
      if (!positionId && data.positions?.length) setPositionId(data.positions[0].id);
      if (!studentId && data.students?.length) setStudentId(data.students[0].id);
    } catch (e) {
      onError?.(e.message || 'Could not load Executive management.');
    } finally {
      setLoading(false);
    }
  }, [onError, selectedAdminId, positionId, studentId]);

  useEffect(() => {
    load();
  }, [load]);

  const createAdministration = async (e) => {
    e.preventDefault();
    onError?.('');
    onNotice?.('');
    try {
      await adminRequest('executives/administrations', {
        method: 'POST',
        body: { name: admName, academicSession: admSession, startDate, endDate, activateNow },
      });
      setAdmName('');
      onNotice?.('Executive administration created.');
      await load();
    } catch (e) {
      onError?.(e.message || 'Could not create administration.');
    }
  };

  const setAdminStatus = async (adm, status) => {
    if (!window.confirm(`Set "${adm.name}" to ${status}?`)) return;
    onError?.('');
    onNotice?.('');
    try {
      await adminRequest(`executives/administrations/${adm.id}`, {
        method: 'PATCH',
        body: { status },
      });
      onNotice?.(`Administration status updated to ${status}.`);
      await load();
    } catch (e) {
      onError?.(e.message || 'Could not update administration.');
    }
  };

  const assignStudent = async (e) => {
    e.preventDefault();
    onError?.('');
    onNotice?.('');
    try {
      await adminRequest('executives/appointments', {
        method: 'POST',
        body: { administrationId: selectedAdminId, positionId, studentId, appointmentType, referenceNote },
      });
      setReferenceNote('');
      onNotice?.('Student appointed. Their base student account remains intact.');
      await load();
    } catch (e) {
      onError?.(e.message || 'Could not assign Executive position.');
    }
  };

  const endAppointment = async (appt) => {
    if (!window.confirm(`End ${appt.position?.name || 'Executive'} appointment for ${appt.student_name || appt.student_email}?`)) return;
    onError?.('');
    onNotice?.('');
    try {
      await adminRequest(`executives/appointments/${appt.id}`, {
        method: 'DELETE',
        body: { reason: 'Ended by administrator' },
      });
      onNotice?.('Appointment ended and preserved in history.');
      await load();
    } catch (e) {
      onError?.(e.message || 'Could not end appointment.');
    }
  };

  const createPosition = async (e) => {
    e.preventDefault();
    onError?.('');
    onNotice?.('');
    try {
      await adminRequest('executives/positions', {
        method: 'POST',
        body: { name: posName, description: posDesc, permissions: posPerms },
      });
      setPosName('');
      setPosDesc('');
      onNotice?.('Executive position saved.');
      await load();
    } catch (e) {
      onError?.(e.message || 'Could not save position.');
    }
  };

  const togglePerm = (p) => {
    setPosPerms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  if (loading) return <p className="py-12 text-center text-sm text-slate-500">Loading Executive Management…</p>;

  const activeAdm = administrations.find((a) => a.status === 'active');
  const activeAppointments = appointments.filter((a) => a.active);
  const historicalAdmins = administrations.filter((a) => a.status !== 'active');

  return (
    <div className="space-y-6">
      {migrationPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Apply the additive migration <code>supabase/migrations/202701010001_roles_editors_executives_tenure.sql</code> in Supabase SQL Editor to enable Executive tenure and administrations.
        </div>
      )}

      {/* Active Administration & Holders */}
      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Award className="text-[#5E4BFF]" size={19} />
              {activeAdm ? `${activeAdm.name} (${activeAdm.academic_session})` : 'No Active Executive Administration'}
            </h2>
            {activeAdm && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Tenure: {activeAdm.start_date} → {activeAdm.end_date} (expired appointments deactivate automatically on server check)
              </p>
            )}
          </div>
          {activeAdm && (
            <div className="flex gap-2">
              <button type="button" onClick={() => setAdminStatus(activeAdm, 'ended')} className="rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-bold text-amber-800 dark:border-amber-800 dark:text-amber-300">
                End Tenure
              </button>
              <button type="button" onClick={() => setAdminStatus(activeAdm, 'archived')} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 dark:border-white/10 dark:text-slate-300">
                Archive
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
          {activeAppointments.length ? (
            activeAppointments.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {a.position?.name || 'Position'} — {a.student_name || a.student_email}
                  </p>
                  <p className="text-xs text-slate-500">
                    {a.student_email} {a.matric_number ? `· ${a.matric_number}` : ''} · {a.appointment_type} · Ends {a.end_date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => endAppointment(a)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400"
                >
                  <Trash2 size={13} /> End Role
                </button>
              </div>
            ))
          ) : (
            <p className="py-6 text-center text-xs text-slate-500">No active Executive appointments yet.</p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Create Administration */}
        <form onSubmit={createAdministration} className={cardCls}>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <CalendarDays className="text-[#5E4BFF]" size={18} /> Create Administration (1-year default)
          </h3>
          <div className="mt-4 space-y-3">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Administration name *
              <input required value={admName} onChange={(e) => setAdmName(e.target.value)} className={inputCls} placeholder="e.g. 2026/2027 Executive Council" />
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Academic session *
              <input required value={admSession} onChange={(e) => setAdmSession(e.target.value)} className={inputCls} placeholder="2026/2027" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Start date *
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setEndDate(addOneYear(e.target.value));
                  }}
                  className={inputCls}
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                End date *
                <input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className={inputCls} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={activateNow} onChange={(e) => setActivateNow(e.target.checked)} className="h-4 w-4 accent-[#5E4BFF]" />
              Activate immediately (ends any previous active administration)
            </label>
            <button disabled={migrationPending} className="w-full rounded-xl bg-gradient-to-r from-[#3B2B87] to-[#5E4BFF] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              Create Administration
            </button>
          </div>
        </form>

        {/* Assign Student to Position */}
        <form onSubmit={assignStudent} className={cardCls}>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Users className="text-[#5E4BFF]" size={18} /> Appoint Student to Executive Office
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">Existing student account keeps its <code>student</code> role.</p>
          <div className="mt-4 space-y-3">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Administration *
              <select required value={selectedAdminId} onChange={(e) => setSelectedAdminId(e.target.value)} className={inputCls}>
                <option value="">Select administration</option>
                {administrations.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.status})</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Position *
              <select required value={positionId} onChange={(e) => setPositionId(e.target.value)} className={inputCls}>
                <option value="">Select position</option>
                {positions.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Registered student *
              <select required value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inputCls}>
                <option value="">Select student</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name ? `${s.display_name} — ` : ''}{s.email} {s.matric_number ? `(${s.matric_number})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Selection type
                <select value={appointmentType} onChange={(e) => setAppointmentType(e.target.value)} className={inputCls}>
                  <option value="elected">Elected</option>
                  <option value="appointed">Appointed</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Note (optional)
                <input value={referenceNote} onChange={(e) => setReferenceNote(e.target.value)} className={inputCls} placeholder="Election ref." />
              </label>
            </div>
            <button disabled={migrationPending || !selectedAdminId || !positionId || !studentId} className="w-full rounded-xl bg-gradient-to-r from-[#3B2B87] to-[#5E4BFF] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
              Assign Executive Position
            </button>
          </div>
        </form>
      </div>

      {/* Configurable Positions */}
      <form onSubmit={createPosition} className={cardCls}>
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <Plus className="text-[#5E4BFF]" size={18} /> Add / Update Configurable Position
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input required value={posName} onChange={(e) => setPosName(e.target.value)} className={inputCls + ' mt-0'} placeholder="Position name (e.g. Academic Director)" />
          <input value={posDesc} onChange={(e) => setPosDesc(e.target.value)} className={inputCls + ' mt-0'} placeholder="Short description of duties" />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {PERM_OPTIONS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => togglePerm(p)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize transition ${
                posPerms.includes(p)
                  ? 'bg-[#5E4BFF] text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-[#14141F] dark:text-slate-300'
              }`}
            >
              {p.replaceAll('_', ' ')}
            </button>
          ))}
        </div>
        <button disabled={migrationPending} className="mt-4 rounded-xl border border-[#5E4BFF] px-4 py-2 text-xs font-bold text-[#5E4BFF] hover:bg-[#5E4BFF]/10 disabled:opacity-50">
          Save Position
        </button>
      </form>

      {/* Administration History */}
      <section className={cardCls}>
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <History className="text-slate-500" size={18} /> Executive Administration History ({historicalAdmins.length})
        </h3>
        {historicalAdmins.length ? (
          <div className="mt-3 space-y-3">
            {historicalAdmins.map((adm) => {
              const holders = appointments.filter((a) => a.administration_id === adm.id);
              return (
                <div key={adm.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{adm.name} · {adm.academic_session}</p>
                      <p className="text-xs text-slate-500">{adm.start_date} → {adm.end_date} · {holders.length} official(s)</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:bg-white/10 dark:text-slate-200">
                        {adm.status}
                      </span>
                      {adm.status !== 'active' && (
                        <button type="button" onClick={() => setAdminStatus(adm, 'active')} className="text-xs font-bold text-[#5E4BFF] hover:underline">
                          Activate
                        </button>
                      )}
                    </div>
                  </div>
                  {holders.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {holders.map((h) => (
                        <span key={h.id} className="rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-slate-700 shadow-xs dark:bg-[#222230] dark:text-slate-300">
                          <strong>{h.position?.name}:</strong> {h.student_name || h.student_email}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-slate-500">No previous or draft administrations yet.</p>
        )}
      </section>
    </div>
  );
}
