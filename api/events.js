import { createClient } from '@supabase/supabase-js';

const send = (res, status, body) => res.status(status).json(body);
const clean = value => String(value ?? '').trim();
const eventEndTimestamp = value => {
  const text = clean(value);
  if (!text) return null;
  const parts = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  let date;
  if (parts) {
    const day = Number(parts[1]), month = Number(parts[2]);
    const year = Number(parts[3]) < 100 ? Number(parts[3]) + 2000 : Number(parts[3]);
    const hasTime = parts[4] !== undefined;
    date = new Date(Date.UTC(year, month - 1, day, hasTime ? Number(parts[4]) : 23, hasTime ? Number(parts[5]) : 59, hasTime ? Number(parts[6] || 0) : 59, hasTime ? 0 : 999));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  } else {
    date = new Date(text);
    if (Number.isNaN(date.getTime())) return null;
    if (!/(?:T\d{2}:?\d{2}|\b\d{1,2}:\d{2}\b)/i.test(text)) date.setUTCHours(23, 59, 59, 999);
  }
  return date.getTime();
};

export default async function eventsHandler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) return send(res, 405, { error: 'Method not allowed.' });

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return send(res, 503, { error: 'Events are not configured on the server.' });

  try {
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const token = (req.headers.authorization || '').startsWith('Bearer ')
      ? req.headers.authorization.slice(7) : '';
    let user = null;
    let role = null;

    if (token) {
      const { data, error } = await db.auth.getUser(token);
      if (error || !data?.user) return send(res, 401, { error: 'Session invalid or expired. Sign in again.' });
      user = data.user;
      const { data: profile, error: roleError } = await db.from('fossa_user_roles')
        .select('role').eq('user_id', user.id).maybeSingle();
      if (roleError) throw roleError;
      role = profile?.role || null;
    }

    if (req.method === 'GET') {
      const { data, error } = await db.from('fossa_content_items')
        .select('id,payload,created_at,updated_at')
        .eq('content_type', 'events').eq('published', true)
        .order('updated_at', { ascending: false });
      if (error) throw error;

      let registeredIds = [];
      if (user && role === 'student') {
        const { data: registrations, error: registrationError } = await db.from('fossa_event_registrations')
          .select('event_id').eq('user_id', user.id);
        if (registrationError) throw registrationError;
        registeredIds = (registrations || []).map(item => item.event_id);
      }

      const registeredSet = new Set(registeredIds);
      const items = (data || []).map(item => ({
        id: item.id,
        ...(item.payload || {}),
        payload: item.payload || {},
        created_at: item.created_at,
        updated_at: item.updated_at,
        pinned: Boolean(item.payload?.pinned),
        pin_order: Number(item.payload?.pin_order || 999),
        registered: registeredSet.has(item.id)
      })).sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (a.pinned && b.pinned && a.pin_order !== b.pin_order) return a.pin_order - b.pin_order;
        return new Date(b.updated_at || 0) - new Date(a.updated_at || 0);
      });
      return send(res, 200, { items, viewerRole: role, registeredIds });
    }

    if (req.method === 'PATCH') {
      if (!user) return send(res, 401, { error: 'Sign in to continue.' });
      if (!['admin', 'super_admin'].includes(role)) {
        return send(res, 403, { error: 'Only authorized administrators can pin or unpin events.' });
      }
      const parts = new URL(req.url, 'http://localhost').pathname.replace(/^\/api\/events\/?/, '').split('/').filter(Boolean);
      const targetId = clean(parts[0] || req.body?.eventId);
      if (!targetId) return send(res, 400, { error: 'Event ID is required.' });
      const { data: existing, error: findErr } = await db.from('fossa_content_items')
        .select('id,payload').eq('id', targetId).eq('content_type', 'events').maybeSingle();
      if (findErr) throw findErr;
      if (!existing) return send(res, 404, { error: 'Event not found.' });
      const pinned = Boolean(req.body?.pinned);
      const pinOrder = pinned ? Number(req.body?.pinOrder || 1) : 999;
      const nextPayload = { ...(existing.payload || {}), pinned, pin_order: pinOrder };
      const { data: updated, error: updErr } = await db.from('fossa_content_items')
        .update({ payload: nextPayload, updated_by: user.id, updated_at: new Date().toISOString() })
        .eq('id', targetId).eq('content_type', 'events').select('id,payload,published').single();
      if (updErr) throw updErr;
      return send(res, 200, { event: { id: updated.id, ...(updated.payload || {}), published: updated.published } });
    }

    if (!user) return send(res, 401, { error: 'Sign in to register for an event.' });
    if (role !== 'student') return send(res, 403, { error: 'Only student accounts can register for events.' });

    const eventId = clean(req.body?.eventId || new URL(req.url, 'http://localhost').searchParams.get('eventId'));
    if (!eventId) return send(res, 400, { error: 'Choose a valid event.' });

    const { data: event, error: eventError } = await db.from('fossa_content_items')
      .select('id,payload').eq('id', eventId).eq('content_type', 'events').eq('published', true).maybeSingle();
    if (eventError) throw eventError;
    if (!event) return send(res, 404, { error: 'This event is no longer published.' });

    if (req.method === 'POST') {
      const parsedDate = eventEndTimestamp(event.payload?.date);
      if (parsedDate !== null && parsedDate < Date.now()) {
        return send(res, 409, { error: 'Registration is closed because this event has already passed.' });
      }
      const { error } = await db.from('fossa_event_registrations').insert({ event_id: eventId, user_id: user.id });
      if (error?.code === '23505') return send(res, 409, { error: 'You are already registered for this event.' });
      if (error) throw error;
      return send(res, 201, { success: true, registered: true, eventId });
    }

    const { error } = await db.from('fossa_event_registrations')
      .delete().eq('event_id', eventId).eq('user_id', user.id);
    if (error) throw error;
    return send(res, 200, { success: true, registered: false, eventId });
  } catch (error) {
    console.error('FOSSA events API failure:', error?.message || error);
    return send(res, 500, { error: 'Could not complete this event request. Please try again.' });
  }
}
