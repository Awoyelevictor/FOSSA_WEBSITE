import { createClient } from '@supabase/supabase-js';

const send = (res, status, body) => res.status(status).json(body);
const isMissingTable = (err) => Boolean(err && (err.code === '42P01' || err.code === 'PGRST205'));
const VALID_LEVELS = new Set([100, 200, 300, 400, 500, 600]);
const VALID_SEMESTERS = new Set(['First', 'Second', 'Summer']);

export default async function catalogueHandler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) return send(res, 405, { error: 'Method not allowed.' });

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return send(res, 503, { error: 'Academic catalogue is not configured on the server.' });

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const parts = new URL(req.url, 'http://localhost').pathname.replace(/^\/api\/catalogue\/?/, '').split('/').filter(Boolean);
    const [section, id] = parts;

    // Public read of active departments, programmes, and courses for dropdowns across the site
    if (req.method === 'GET' && !section) {
      const includeInactive = new URL(req.url, 'http://localhost').searchParams.get('all') === 'true';
      const [deptRes, progRes, courseRes] = await Promise.all([
        includeInactive
          ? db.from('fossa_academic_departments').select('*').order('name')
          : db.from('fossa_academic_departments').select('*').eq('active', true).order('name'),
        includeInactive
          ? db.from('fossa_academic_programmes').select('*').order('name')
          : db.from('fossa_academic_programmes').select('*').eq('active', true).order('name'),
        includeInactive
          ? db.from('fossa_academic_courses').select('*').order('course_code')
          : db.from('fossa_academic_courses').select('*').order('course_code'),
      ]);
      if (deptRes.error || progRes.error) {
        if (isMissingTable(deptRes.error) || isMissingTable(progRes.error)) {
          return send(res, 200, { departments: [], programmes: [], courses: courseRes.data || [], migrationPending: true });
        }
        throw deptRes.error || progRes.error;
      }
      return send(res, 200, {
        departments: deptRes.data || [],
        programmes: progRes.data || [],
        courses: (courseRes.data || []).filter((c) => includeInactive || c.active !== false),
      });
    }

    // All mutations and change-log reads require Admin / Super Admin
    const token = (req.headers.authorization || '').startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
    if (!token) return send(res, 401, { error: 'Sign in to continue.' });
    const { data: auth, error: authErr } = await db.auth.getUser(token);
    if (authErr || !auth?.user) return send(res, 401, { error: 'Session invalid or expired.' });
    const actor = auth.user;
    const { data: roleRow } = await db.from('fossa_user_roles').select('role').eq('user_id', actor.id).maybeSingle();
    if (!['admin', 'super_admin'].includes(roleRow?.role)) {
      return send(res, 403, { error: 'Only authorized administrators can modify the academic catalogue.' });
    }

    const logChange = async (entityType, entityId, action, details = {}) => {
      try {
        await db.from('fossa_academic_catalogue_logs').insert({
          actor_id: actor.id,
          actor_email: actor.email,
          entity_type: entityType,
          entity_id: entityId ? String(entityId) : null,
          action,
          details,
        });
      } catch {}
    };

    if (section === 'logs' && req.method === 'GET') {
      const { data, error } = await db.from('fossa_academic_catalogue_logs').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) {
        if (isMissingTable(error)) return send(res, 200, { logs: [], migrationPending: true });
        throw error;
      }
      return send(res, 200, { logs: data || [] });
    }

    if (section === 'departments') {
      if (req.method === 'POST') {
        const code = String(req.body?.code || '').trim().toUpperCase();
        const name = String(req.body?.name || '').trim();
        const faculty = String(req.body?.faculty || 'Faculty of Science').trim();
        if (code.length < 2 || code.length > 20 || name.length < 2 || name.length > 120) {
          return send(res, 400, { error: 'Enter a valid department code (2–20 chars) and name.' });
        }
        const { data, error } = await db.from('fossa_academic_departments').insert({ code, name, faculty, active: true }).select('*').single();
        if (error?.code === '23505') return send(res, 409, { error: 'A department with that code or name already exists.' });
        if (error) throw error;
        await logChange('department', data.id, 'create', { code, name });
        return send(res, 201, { department: data });
      }
      if (req.method === 'PATCH' && id) {
        const updates = {};
        if (req.body?.code !== undefined) updates.code = String(req.body.code).trim().toUpperCase();
        if (req.body?.name !== undefined) updates.name = String(req.body.name).trim();
        if (req.body?.faculty !== undefined) updates.faculty = String(req.body.faculty).trim();
        if (typeof req.body?.active === 'boolean') updates.active = req.body.active;
        const { data, error } = await db.from('fossa_academic_departments').update(updates).eq('id', id).select('*').single();
        if (error) throw error;
        await logChange('department', id, 'update', updates);
        return send(res, 200, { department: data });
      }
    }

    if (section === 'programmes') {
      if (req.method === 'POST') {
        const code = String(req.body?.code || '').trim().toUpperCase();
        const name = String(req.body?.name || '').trim();
        const departmentId = String(req.body?.departmentId || '').trim() || null;
        const levels = (Array.isArray(req.body?.levels) ? req.body.levels : [100, 200, 300, 400])
          .map(Number)
          .filter((l) => VALID_LEVELS.has(l));
        if (code.length < 2 || code.length > 20 || name.length < 2 || name.length > 120) {
          return send(res, 400, { error: 'Enter a valid programme code and name.' });
        }
        const { data, error } = await db.from('fossa_academic_programmes').insert({
          code, name, department_id: departmentId, levels: levels.length ? levels : [100, 200, 300, 400], active: true,
        }).select('*').single();
        if (error?.code === '23505') return send(res, 409, { error: 'A programme with that code already exists.' });
        if (error) throw error;
        await logChange('programme', data.id, 'create', { code, name, departmentId });
        return send(res, 201, { programme: data });
      }
      if (req.method === 'PATCH' && id) {
        const updates = {};
        if (req.body?.code !== undefined) updates.code = String(req.body.code).trim().toUpperCase();
        if (req.body?.name !== undefined) updates.name = String(req.body.name).trim();
        if (req.body?.departmentId !== undefined) updates.department_id = req.body.departmentId || null;
        if (Array.isArray(req.body?.levels)) {
          const valid = req.body.levels.map(Number).filter((l) => VALID_LEVELS.has(l));
          if (valid.length) updates.levels = valid;
        }
        if (typeof req.body?.active === 'boolean') updates.active = req.body.active;
        const { data, error } = await db.from('fossa_academic_programmes').update(updates).eq('id', id).select('*').single();
        if (error) throw error;
        await logChange('programme', id, 'update', updates);
        return send(res, 200, { programme: data });
      }
    }

    if (section === 'courses') {
      if (req.method === 'POST') {
        const courseCode = String(req.body?.course_code || req.body?.courseCode || '').trim().toUpperCase();
        const title = String(req.body?.title || '').trim();
        const department = String(req.body?.department || '').trim();
        const level = Number(req.body?.level);
        const creditUnits = Number(req.body?.credit_units || req.body?.creditUnits || 3);
        const semester = String(req.body?.semester || '').trim() || null;
        const programmeId = String(req.body?.programme_id || req.body?.programmeId || '').trim() || null;
        const description = String(req.body?.description || '').trim();
        const prerequisites = String(req.body?.prerequisites || '').trim();
        const academicSession = String(req.body?.academic_session || '').trim();
        if (!courseCode || !title || !department || !VALID_LEVELS.has(level)) {
          return send(res, 400, { error: 'Course code, title, department, and valid level (100–600) are required.' });
        }
        if (creditUnits < 1 || creditUnits > 10) return send(res, 400, { error: 'Credit units must be between 1 and 10.' });
        if (semester && !VALID_SEMESTERS.has(semester)) return send(res, 400, { error: 'Semester must be First, Second, or Summer.' });
        const payload = { course_code: courseCode, title, department, level, credit_units: creditUnits };
        const rich = { ...payload, programme_id: programmeId, semester, description, prerequisites, academic_session: academicSession, active: true };
        let result = await db.from('fossa_academic_courses').insert(rich).select('*').single();
        if (result.error && (result.error.code === '42703' || result.error.code === 'PGRST204')) {
          result = await db.from('fossa_academic_courses').insert(payload).select('*').single();
        }
        if (result.error?.code === '23505') return send(res, 409, { error: 'A course with that code already exists in this department.' });
        if (result.error) throw result.error;
        await logChange('course', result.data.id, 'create', { courseCode, title, department, level });
        return send(res, 201, { course: result.data });
      }
      if (req.method === 'PATCH' && id) {
        const updates = {};
        if (req.body?.title !== undefined) updates.title = String(req.body.title).trim();
        if (req.body?.credit_units !== undefined) updates.credit_units = Number(req.body.credit_units);
        if (req.body?.level !== undefined && VALID_LEVELS.has(Number(req.body.level))) updates.level = Number(req.body.level);
        if (req.body?.semester !== undefined) updates.semester = req.body.semester || null;
        if (req.body?.description !== undefined) updates.description = String(req.body.description).trim();
        if (req.body?.prerequisites !== undefined) updates.prerequisites = String(req.body.prerequisites).trim();
        if (typeof req.body?.active === 'boolean') updates.active = req.body.active;
        const { data, error } = await db.from('fossa_academic_courses').update(updates).eq('id', id).select('*').single();
        if (error) throw error;
        await logChange('course', id, 'update', updates);
        return send(res, 200, { course: data });
      }
    }

    return send(res, 404, { error: 'Catalogue endpoint not found.' });
  } catch (err) {
    console.error('FOSSA catalogue API error:', err?.message || err);
    return send(res, 500, { error: 'Could not complete catalogue request.' });
  }
}
