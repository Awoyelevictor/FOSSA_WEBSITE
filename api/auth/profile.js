import { createClient } from '@supabase/supabase-js';

const send = (res, status, body) => res.status(status).json(body);
const isMissingTable = (err) => err && (err.code === '42P01' || err.code === 'PGRST205');
const todayIso = () => new Date().toISOString().slice(0, 10);

export default async function profileHandler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed.' });
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return send(res, 503, { error: 'Account role verification is not configured. Ask the site owner to complete ADMIN_SETUP.md.' });
  }
  const token = (req.headers.authorization || '').startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
  if (!token) return send(res, 401, { error: 'Sign in to continue.' });

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth?.user) return send(res, 401, { error: 'Session invalid or expired. Please sign in again.' });

    const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || key;
    const userDb = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: 'Bearer ' + token } },
    });

    const { data: statusRows, error: statusErr } = await userDb.rpc('fossa_get_my_role_status');
    const statusRow = Array.isArray(statusRows) ? statusRows[0] : statusRows;
    let profile = statusRow;
    if (statusErr || !profile) {
      const { data: fallback, error } = await db
        .from('fossa_user_roles')
        .select('role,display_name,requested_role,approval_status,matric_number,reviewed_at,reviewed_by')
        .eq('user_id', auth.user.id)
        .maybeSingle();
      if (error) {
        console.error('FOSSA role query failed:', { code: error.code, message: error.message });
        return send(res, 503, { error: 'Could not verify your FOSSA role. Check Supabase configuration and logs.' });
      }
      profile = fallback;
    }
    if (!profile) return send(res, 403, { error: 'No FOSSA role is assigned to this account. Contact the site owner.' });

    const email = String(auth.user.email || '').trim().toLowerCase();
    const superAdminEmail = String(process.env.SUPER_ADMIN_EMAIL || 'fossaadelekeuniversity@gmail.com').trim().toLowerCase();
    if (profile.role === 'super_admin' && email !== superAdminEmail) {
      return send(res, 403, { error: 'Super Admin access is restricted to the designated FOSSA account.' });
    }

    // Check legacy additive content-editor access
    const { data: additionalEditor, error: editorError } = await db
      .from('fossa_content_editor_access')
      .select('user_id')
      .eq('user_id', auth.user.id)
      .maybeSingle();
    if (editorError && !isMissingTable(editorError)) {
      console.error('FOSSA additional editor lookup failed:', editorError);
      return send(res, 503, { error: 'Could not verify content-editor access. Apply the latest FOSSA migration.' });
    }

    // Check official active Editor appointment (additive; preserves base student/lecturer role)
    let editorAppointment = null;
    try {
      const { data: appt, error: apptErr } = await db
        .from('fossa_editor_appointments')
        .select('id,appointment_date,approved_by_title,active,notes')
        .eq('user_id', auth.user.id)
        .eq('active', true)
        .maybeSingle();
      if (!apptErr && appt) editorAppointment = appt;
    } catch {}

    // Check active Level Advisor assignments for approved lecturers (additive)
    let advisorCohorts = [];
    if (profile.role === 'lecturer' && (profile.approval_status || 'approved') === 'approved') {
      try {
        const { data: cohorts, error: cErr } = await db
          .from('fossa_level_advisors')
          .select('id,department,level,active,created_at')
          .eq('lecturer_id', auth.user.id)
          .eq('active', true)
          .order('department')
          .order('level');
        if (!cErr && Array.isArray(cohorts)) advisorCohorts = cohorts;
      } catch {}
    }

    // Check active, non-expired Executive appointment (additive; student keeps role='student')
    let executive = null;
    try {
      const today = todayIso();
      const { data: execRows, error: execErr } = await db
        .from('fossa_executive_appointments')
        .select('id,appointment_type,start_date,end_date,active,administration:fossa_executive_administrations(id,name,academic_session,start_date,end_date,status),position:fossa_executive_positions(id,slug,name,description,permissions)')
        .eq('student_id', auth.user.id)
        .eq('active', true);

      if (!execErr && Array.isArray(execRows)) {
        const valid = execRows.find((row) => {
          const admin = row.administration;
          if (!admin || admin.status !== 'active') return false;
          const start = row.start_date || admin.start_date;
          const end = row.end_date || admin.end_date;
          return (!start || start <= today) && (!end || end >= today);
        });
        if (valid) {
          executive = {
            appointment_id: valid.id,
            appointment_type: valid.appointment_type,
            start_date: valid.start_date,
            end_date: valid.end_date,
            administration: valid.administration,
            position: valid.position,
            permissions: Array.isArray(valid.position?.permissions) ? valid.position.permissions : [],
          };
        }
      }
    } catch {}

    const canEditContent =
      ['editor', 'admin', 'super_admin'].includes(profile.role) ||
      Boolean(additionalEditor) ||
      Boolean(editorAppointment);

    return send(res, 200, {
      user_id: auth.user.id,
      role: profile.role,
      display_name: profile.display_name || '',
      requested_role: profile.requested_role || 'student',
      approval_status: profile.approval_status || 'approved',
      matric_number: profile.matric_number || '',
      reviewed_at: profile.reviewed_at || null,
      reviewed_by: profile.reviewed_by || null,
      can_edit_content: canEditContent,
      is_editor_appointed: Boolean(editorAppointment),
      editor_appointment: editorAppointment,
      is_level_advisor: advisorCohorts.length > 0,
      advisor_cohorts: advisorCohorts,
      is_executive: Boolean(executive),
      executive,
    });
  } catch (error) {
    console.error('FOSSA profile lookup failed:', error);
    return send(res, 500, { error: 'Could not verify your account. Please try again.' });
  }
}
