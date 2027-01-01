import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Building2, GraduationCap, Plus } from 'lucide-react';
import { supabase } from '../../lib/adminApi';

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#5E4BFF] dark:border-white/10 dark:bg-[#14141F] dark:text-white';
const cardCls =
  'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#222230]';

const LEVELS = [100, 200, 300, 400, 500, 600];

export function AcademicCatalogueSection({ onError, onNotice }) {
  const [departments, setDepartments] = useState([]);
  const [programmes, setProgrammes] = useState([]);
  const [courses, setCourses] = useState([]);
  const [migrationPending, setMigrationPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Add department
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');

  // Add programme
  const [progCode, setProgCode] = useState('');
  const [progName, setProgName] = useState('');
  const [progDeptId, setProgDeptId] = useState('');

  // Add course
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDept, setCourseDept] = useState('');
  const [courseLevel, setCourseLevel] = useState('100');
  const [courseUnits, setCourseUnits] = useState('3');
  const [courseSemester, setCourseSemester] = useState('First');

  const request = useCallback(async (path = '', method = 'GET', body) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    const res = await fetch('/api/catalogue' + path, {
      method,
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'Catalogue request failed.');
    return json;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await request('?all=true');
      setDepartments(data.departments || []);
      setProgrammes(data.programmes || []);
      setCourses(data.courses || []);
      setMigrationPending(Boolean(data.migrationPending));
      if (!progDeptId && data.departments?.length) setProgDeptId(data.departments[0].id);
      if (!courseDept && data.departments?.length) setCourseDept(data.departments[0].name);
    } catch (e) {
      onError?.(e.message || 'Could not load academic catalogue.');
    } finally {
      setLoading(false);
    }
  }, [request, onError, progDeptId, courseDept]);

  useEffect(() => {
    load();
  }, [load]);

  const addDepartment = async (e) => {
    e.preventDefault();
    onError?.('');
    onNotice?.('');
    try {
      await request('/departments', 'POST', { code: deptCode, name: deptName });
      setDeptCode('');
      setDeptName('');
      onNotice?.('Department added.');
      await load();
    } catch (e) {
      onError?.(e.message);
    }
  };

  const toggleDept = async (dept) => {
    try {
      await request(`/departments/${dept.id}`, 'PATCH', { active: !dept.active });
      await load();
    } catch (e) {
      onError?.(e.message);
    }
  };

  const addProgramme = async (e) => {
    e.preventDefault();
    onError?.('');
    onNotice?.('');
    try {
      await request('/programmes', 'POST', { code: progCode, name: progName, departmentId: progDeptId });
      setProgCode('');
      setProgName('');
      onNotice?.('Programme added.');
      await load();
    } catch (e) {
      onError?.(e.message);
    }
  };

  const addCourse = async (e) => {
    e.preventDefault();
    onError?.('');
    onNotice?.('');
    try {
      await request('/courses', 'POST', {
        course_code: courseCode,
        title: courseTitle,
        department: courseDept,
        level: Number(courseLevel),
        credit_units: Number(courseUnits),
        semester: courseSemester,
      });
      setCourseCode('');
      setCourseTitle('');
      onNotice?.('Course added to catalogue.');
      await load();
    } catch (e) {
      onError?.(e.message);
    }
  };

  if (loading) return <p className="py-12 text-center text-sm text-slate-500">Loading Academic Catalogue…</p>;

  const q = search.trim().toLowerCase();
  const filteredCourses = courses.filter(
    (c) => !q || [c.course_code, c.title, c.department, c.level].some((v) => String(v || '').toLowerCase().includes(q))
  );

  return (
    <div className="space-y-6">
      {migrationPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Apply <code>supabase/migrations/202701010002_catalogue_elections_events_community.sql</code> in Supabase SQL Editor to enable full Department, Programme, and Course Catalogue management.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Departments */}
        <section className={cardCls}>
          <div className="flex items-center gap-2">
            <Building2 className="text-[#5E4BFF]" size={19} />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Departments ({departments.length})</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">Canonical department codes &amp; names (records are deactivated, never hard-deleted).</p>
          <form onSubmit={addDepartment} className="mt-4 flex flex-wrap gap-2">
            <input required value={deptCode} onChange={(e) => setDeptCode(e.target.value)} placeholder="Code (e.g. CSC)" className={inputCls + ' mt-0 w-28'} />
            <input required value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="Department name" className={inputCls + ' mt-0 flex-1'} />
            <button disabled={migrationPending} className="rounded-xl bg-[#5E4BFF] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50">
              <Plus size={14} className="inline" /> Add
            </button>
          </form>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
            {departments.length ? departments.map((d) => (
              <div key={d.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                <div>
                  <span className="font-mono text-xs font-bold text-[#5E4BFF]">{d.code}</span>
                  <span className="ml-2 font-semibold text-slate-900 dark:text-white">{d.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleDept(d)}
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${d.active ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300'}`}
                >
                  {d.active ? 'Active' : 'Inactive'}
                </button>
              </div>
            )) : <p className="py-4 text-xs text-slate-500">No departments added yet.</p>}
          </div>
        </section>

        {/* Programmes */}
        <section className={cardCls}>
          <div className="flex items-center gap-2">
            <GraduationCap className="text-[#5E4BFF]" size={19} />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Programmes ({programmes.length})</h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">Link degree programmes (e.g. CSC, SEN) to their owning department.</p>
          <form onSubmit={addProgramme} className="mt-4 space-y-2">
            <div className="flex flex-wrap gap-2">
              <input required value={progCode} onChange={(e) => setProgCode(e.target.value)} placeholder="Code (e.g. SEN)" className={inputCls + ' mt-0 w-28'} />
              <input required value={progName} onChange={(e) => setProgName(e.target.value)} placeholder="Programme name" className={inputCls + ' mt-0 flex-1'} />
            </div>
            <div className="flex gap-2">
              <select value={progDeptId} onChange={(e) => setProgDeptId(e.target.value)} className={inputCls + ' mt-0 flex-1'}>
                <option value="">Select owning department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.code} — {d.name}</option>)}
              </select>
              <button disabled={migrationPending} className="rounded-xl bg-[#5E4BFF] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50">
                <Plus size={14} className="inline" /> Add
              </button>
            </div>
          </form>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
            {programmes.length ? programmes.map((p) => {
              const dept = departments.find((d) => d.id === p.department_id);
              return (
                <div key={p.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#5E4BFF]">{p.code}</span>
                    <span className="ml-2 font-semibold text-slate-900 dark:text-white">{p.name}</span>
                    {dept && <span className="ml-2 text-xs text-slate-500">({dept.name})</span>}
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${p.active ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                    {p.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              );
            }) : <p className="py-4 text-xs text-slate-500">No programmes added yet.</p>}
          </div>
        </section>
      </div>

      {/* Course Catalogue */}
      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="text-[#5E4BFF]" size={19} />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Course Catalogue ({courses.length})</h2>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses…"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-[#5E4BFF] dark:border-white/10 dark:bg-[#14141F]"
          />
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Add only verified institutional course codes, titles, and credit units. No fake courses are pre-seeded.
        </p>

        <form onSubmit={addCourse} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input required value={courseCode} onChange={(e) => setCourseCode(e.target.value)} placeholder="Code (e.g. CSC 201)" className={inputCls + ' mt-0'} />
          <input required value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} placeholder="Course title" className={inputCls + ' mt-0 lg:col-span-2'} />
          <select
            required
            value={courseDept}
            onChange={(e) => setCourseDept(e.target.value)}
            className={inputCls + ' mt-0'}
          >
            <option value="">Select department</option>
            {departments.map((d) => (
              <option key={d.id} value={d.name}>
                {d.code} — {d.name}
              </option>
            ))}
          </select>
          <select value={courseLevel} onChange={(e) => setCourseLevel(e.target.value)} className={inputCls + ' mt-0'}>
            {LEVELS.map((l) => <option key={l} value={String(l)}>{l}L</option>)}
          </select>
          <button className="rounded-xl bg-gradient-to-r from-[#3B2B87] to-[#5E4BFF] px-3 py-2 text-xs font-bold text-white">
            + Add Course
          </button>
          <select value={courseSemester} onChange={(e) => setCourseSemester(e.target.value)} className={inputCls + ' mt-0'}>
            <option value="First">First Semester</option>
            <option value="Second">Second Semester</option>
            <option value="Summer">Summer</option>
          </select>
          <input type="number" min="1" max="10" value={courseUnits} onChange={(e) => setCourseUnits(e.target.value)} placeholder="Units" className={inputCls + ' mt-0'} />
        </form>

        <div className="mt-5 overflow-x-auto">
          {filteredCourses.length ? (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-white/5 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2 font-semibold">Code</th>
                  <th className="px-3 py-2 font-semibold">Title</th>
                  <th className="px-3 py-2 font-semibold">Department</th>
                  <th className="px-3 py-2 font-semibold">Level</th>
                  <th className="px-3 py-2 font-semibold">Units</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {filteredCourses.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2 font-mono font-bold text-[#5E4BFF]">{c.course_code}</td>
                    <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">{c.title}</td>
                    <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{c.department}</td>
                    <td className="px-3 py-2">{c.level}L</td>
                    <td className="px-3 py-2">{c.credit_units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="py-6 text-center text-xs text-slate-500">
              No courses in the catalogue yet. Populate verified courses using the form above.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
