import { createClient } from '@supabase/supabase-js';

const send = (res, status, body) => res.status(status).json(body);
const isMissingTable = (err) => err && (err.code === '42P01' || err.code === 'PGRST205');
const todayIso = () => new Date().toISOString().slice(0, 10);

// Map record types to the position permission required to view/create them.
const RECORD_PERMISSION = {
  proposal: 'proposals',
  report: 'reports',
  minutes: 'minutes',
  correspondence: 'correspondence',
  welfare: 'welfare',
  finance: 'finance',
  treasury: 'treasury',
  event_plan: 'event_plan',
  publicity: 'publicity',
  sports: 'sports',
};

const VALID_RECORD_TYPES = new Set(Object.keys(RECORD_PERMISSION));

export default async function executiveHandler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'Method not allowed.' });
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return send(res, 503, { error: 'Executive workspace is not configured on the server.' });

  const token = (req.headers.authorization || '').startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
  if (!token) return send(res, 401, { error: 'Sign in to continue.' });

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authErr } = await db.auth.getUser(token);
    if (authErr || !auth?.user) return send(res, 401, { error: 'Session invalid or expired. Sign in again.' });
    const user = auth.user;

    const today = todayIso();
    const { data: appts, error: apptErr } = await db
      .from('fossa_executive_appointments')
      .select('id,student_id,appointment_type,reference_note,start_date,end_date,active,administration:fossa_executive_administrations(id,name,academic_session,start_date,end_date,status),position:fossa_executive_positions(id,slug,name,description,permissions)')
      .eq('student_id', user.id)
      .eq('active', true);

    if (apptErr) {
      if (isMissingTable(apptErr)) {
        return send(res, 503, { error: 'Executive management migration has not been applied yet.' });
      }
      throw apptErr;
    }

    // Automatically deactivate any expired appointments we encounter for this user.
    const expiredIds = (appts || [])
      .filter((row) => {
        const end = row.end_date || row.administration?.end_date;
        return end && end < today;
      })
      .map((row) => row.id);
    if (expiredIds.length) {
      await db
        .from('fossa_executive_appointments')
        .update({ active: false, ended_at: new Date().toISOString(), ended_reason: 'Tenure expired automatically' })
        .in('id', expiredIds);
    }

    const activeAppt = (appts || []).find((row) => {
      if (expiredIds.includes(row.id)) return false;
      const admin = row.administration;
      if (!admin || admin.status !== 'active') return false;
      const start = row.start_date || admin.start_date;
      const end = row.end_date || admin.end_date;
      return (!start || start <= today) && (!end || end >= today);
    });

    if (!activeAppt) {
      return send(res, 403, { error: 'You do not have an active Executive appointment.' });
    }

    const perms = new Set(Array.isArray(activeAppt.position?.permissions) ? activeAppt.position.permissions : []);
    const adminId = activeAppt.administration.id;
    const parts = new URL(req.url, 'http://localhost').pathname.replace(/^\/api\/executive\/?/, '').split('/').filter(Boolean);
    const [section] = parts;

    if (req.method === 'GET' && (!section || section === 'me')) {
      // Load executive directory for the current active administration
      const { data: dirRows, error: dirErr } = await db
        .from('fossa_executive_appointments')
        .select('id,student_id,appointment_type,start_date,end_date,position:fossa_executive_positions(name,slug,display_order)')
        .eq('administration_id', adminId)
        .eq('active', true);
      if (dirErr) throw dirErr;

      const { data: usersData } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const { data: rolesData } = await db.from('fossa_user_roles').select('user_id,display_name,matric_number');
      const roleMap = new Map((rolesData || []).map((r) => [r.user_id, r]));
      const userMap = new Map((usersData?.users || []).map((u) => [u.id, u]));

      const directory = (dirRows || [])
        .map((r) => ({
          id: r.id,
          student_id: r.student_id,
          name: roleMap.get(r.student_id)?.display_name || userMap.get(r.student_id)?.user_metadata?.display_name || userMap.get(r.student_id)?.email || 'Executive',
          email: userMap.get(r.student_id)?.email || '',
          position: r.position?.name || 'Executive',
          slug: r.position?.slug || '',
          display_order: r.position?.display_order ?? 100,
          appointment_type: r.appointment_type,
        }))
        .sort((a, b) => a.display_order - b.display_order);

      // Only return records whose required permission this position holds.
      // E.g. PRO must NOT see finance or treasury records.
      const allowedTypes = Object.entries(RECORD_PERMISSION)
        .filter(([, perm]) => perms.has(perm))
        .map(([type]) => type);

      let records = [];
      if (allowedTypes.length) {
        const { data: recRows, error: recErr } = await db
          .from('fossa_executive_records')
          .select('id,record_type,title,body,status,created_by,created_by_name,created_at,updated_at')
          .eq('administration_id', adminId)
          .in('record_type', allowedTypes)
          .order('created_at', { ascending: false })
          .limit(100);
        if (recErr) throw recErr;
        records = recRows || [];
      }

      return send(res, 200, {
        appointment: {
          id: activeAppt.id,
          appointment_type: activeAppt.appointment_type,
          start_date: activeAppt.start_date,
          end_date: activeAppt.end_date,
        },
        administration: activeAppt.administration,
        position: activeAppt.position,
        permissions: [...perms],
        directory,
        records,
      });
    }

    if (req.method === 'POST' && section === 'records') {
      const body = req.body || {};
      const recordType = String(body.record_type || '').trim().toLowerCase();
      const title = String(body.title || '').trim();
      const content = String(body.body || '').trim();
      if (!VALID_RECORD_TYPES.has(recordType)) {
        return send(res, 400, { error: 'Choose a valid record type.' });
      }
      const requiredPerm = RECORD_PERMISSION[recordType];
      if (!perms.has(requiredPerm)) {
        return send(res, 403, { error: `Your position (${activeAppt.position?.name || 'Executive'}) does not have permission to submit ${recordType} records.` });
      }
      if (!title || title.length > 180) return send(res, 400, { error: 'Enter a title (maximum 180 characters).' });
      if (content.length > 10000) return send(res, 400, { error: 'Body text is too long.' });

      const { data: roleRow } = await db.from('fossa_user_roles').select('display_name').eq('user_id', user.id).maybeSingle();
      const createdByName = roleRow?.display_name || user.user_metadata?.display_name || user.email || 'Executive';

      const { data: record, error: insErr } = await db
        .from('fossa_executive_records')
        .insert({
          administration_id: adminId,
          position_id: activeAppt.position?.id || null,
          record_type: recordType,
          title,
          body: content,
          status: 'submitted',
          created_by: user.id,
          created_by_name: createdByName,
        })
        .select('*')
        .single();
      if (insErr) throw insErr;

      await db.from('fossa_admin_audit_logs').insert({
        actor_id: user.id,
        actor_email: user.email,
        action: 'executive_record_submitted',
        entity_type: 'executive_record',
        entity_id: record.id,
        details: { title, record_type: recordType, position: activeAppt.position?.name || '' },
      });

      return send(res, 201, { record });
    }

    return send(res, 404, { error: 'Executive endpoint not found.' });
  } catch (err) {
    console.error('FOSSA executive API error:', err?.message || err);
    return send(res, 500, { error: 'Could not complete executive request.' });
  }
}
