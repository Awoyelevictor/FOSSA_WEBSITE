import { createClient } from '@supabase/supabase-js';
const TYPES = new Set(['announcements','events','resources','gallery','site-content']);
const ROLES = new Set(['student','lecturer','editor','admin','super_admin']);
const VALID_LEVELS = new Set([100,200,300,400,500,600]);
const SUPER_ADMIN_EMAIL = String(process.env.SUPER_ADMIN_EMAIL || 'fossaadelekeuniversity@gmail.com').trim().toLowerCase();
const MAX_ACTIVE_EDITORS = 2;
const isMissingTable = (err) => Boolean(err && (err.code === '42P01' || err.code === 'PGRST205'));
const isProtectedSiteCategory = (cat) => /semester\s+calendar|system\s+setting|global\s+setting/i.test(String(cat || ''));
const todayIso = () => new Date().toISOString().slice(0, 10);
const addOneYearIso = (dateStr) => {
  const d = new Date(dateStr + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
};
const send = (res, code, body) => res.status(code).json(body);
function normalizeResourceTargeting(rawPayload) {
  const payload = { ...rawPayload };
  const rawAudience = String(payload.audience || '').trim().toLowerCase();
  const rawDept = String(payload.department || '').trim();
  const rawLevel = String(payload.level ?? '').trim();
  const isAll = rawAudience === 'all';
  const department = isAll || /^all(\s+departments)?$/i.test(rawDept) ? '' : rawDept;
  const levelStr = isAll || !rawLevel || /^all(\s+levels)?$/i.test(rawLevel) ? '' : rawLevel.replace(/\D/g, '');
  const levelNum = levelStr ? Number(levelStr) : null;
  if (department.length > 120) {
    throw Object.assign(new Error('Department name is too long.'), { status: 400 });
  }
  if (levelNum !== null && !VALID_LEVELS.has(levelNum)) {
    throw Object.assign(new Error('Choose a valid student level (100–600).'), { status: 400 });
  }
  const audience = isAll || (!department && levelNum === null) ? 'all' : 'targeted';
  payload.audience = audience;
  payload.department = department;
  payload.level = levelNum || '';
  return payload;
}
export default async function adminHandler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!['GET','POST','PUT','PATCH','DELETE'].includes(req.method)) return send(res,405,{error:'Method not allowed.'});
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return send(res,503,{error:'Admin database is not configured. Ask the site owner to complete ADMIN_SETUP.md.'});
  try {
    const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const token = (req.headers.authorization || '').startsWith('Bearer ') ? req.headers.authorization.slice(7) : '';
    if (!token) return send(res,401,{error:'Sign in to continue.'});
    const {data:auth,error:authError}=await db.auth.getUser(token);
    if(authError || !auth?.user) return send(res,401,{error:'Session invalid or expired. Sign in again.'});
    const actor=auth.user;
    const actorEmail=String(actor.email||'').trim().toLowerCase();
    const {data:profile,error:profileError}=await db.from('fossa_user_roles').select('role,display_name').eq('user_id',actor.id).maybeSingle();
    if(profileError){console.error('FOSSA admin role query failed:',{code:profileError.code,message:profileError.message,details:profileError.details,hint:profileError.hint,host:(()=>{try{return new URL(url).host}catch{return 'invalid-url'}})()});return send(res,503,{error:'Could not verify role. Check the Supabase project URL, service-role key, and function logs.'});}
    if(!profile) return send(res,403,{error:'This account has no FOSSA role.'});
    const { data: additionalEditor, error: additionalEditorError } = await db.from('fossa_content_editor_access').select('user_id').eq('user_id',actor.id).maybeSingle();
    if (additionalEditorError && !isMissingTable(additionalEditorError)) return send(res,503,{error:'Could not verify additional content-editor access. Apply the latest FOSSA migration.'});
    let activeEditorAppointment = null;
    try {
      const { data: appt, error: apptErr } = await db.from('fossa_editor_appointments').select('id,active').eq('user_id',actor.id).eq('active',true).maybeSingle();
      if (!apptErr && appt) activeEditorAppointment = appt;
    } catch {}
    const hasAdditionalEditorAccess = Boolean(additionalEditor) || Boolean(activeEditorAppointment);
    if(!['editor','admin','super_admin'].includes(profile.role) && !hasAdditionalEditorAccess) return send(res,403,{error:'This account has no FOSSA content-editor access.'});
    // Enforce the sole Super Admin identity on every server request.
    if(profile.role==='super_admin' && actorEmail!==SUPER_ADMIN_EMAIL) return send(res,403,{error:'Super Admin access is restricted to the designated FOSSA account.'});
    const parts=new URL(req.url,'http://localhost').pathname.replace(/^\/api\/admin\/?/,'').split('/').filter(Boolean);
    const [section,type,id,subAction]=parts;
    const superAdmin=profile.role==='super_admin';
    const admin=superAdmin||profile.role==='admin';
    const isEditorOnly=!admin;
    const audit=async(action,entity,entityId,details={})=>{await db.from('fossa_admin_audit_logs').insert({actor_id:actor.id,actor_email:actor.email,action,entity_type:entity,entity_id:entityId==null?null:String(entityId),details});};
    const recordRevision=async(contentId,contentType,payload,published,revisionAction)=>{
      try{
        await db.from('fossa_content_revisions').insert({
          content_id:contentId,content_type:contentType,payload:payload||{},published:Boolean(published),
          revision_action:revisionAction,edited_by:actor.id,edited_by_email:actor.email
        });
      }catch{}
    };
    const grantExecutiveEditor = async (payload, executiveId) => {
      if (!/executive/i.test(String(payload?.category || ''))) return null;
      const email = String(payload.account_email || '').trim().toLowerCase();
      if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
        throw Object.assign(new Error('Add the executive’s registered FOSSA account email to grant content-editor access automatically.'), { status: 400 });
      }
      const { data: users, error: usersError } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (usersError) throw usersError;
      const account = (users?.users || []).find(item => String(item.email || '').toLowerCase() === email);
      if (!account) throw Object.assign(new Error('No FOSSA account exists for this email. Invite the executive as a student first, then publish the profile.'), { status: 400 });
      const { data: existing, error: roleError } = await db.from('fossa_user_roles').select('role').eq('user_id', account.id).maybeSingle();
      if (roleError) throw roleError;
      if (['admin', 'super_admin', 'editor'].includes(existing?.role)) return { email, role: existing.role, granted: false };
      const { error: grantError } = await db.from('fossa_content_editor_access').upsert({
        user_id: account.id, granted_by: actor.id, source: 'executive_profile:' + String(executiveId || 'new')
      }, { onConflict: 'user_id' });
      if (grantError) throw grantError;
      await audit('executive_editor_granted', 'user', account.id, { email, source: 'published executive profile' });
      return { email, role: existing?.role || 'student', can_edit_content: true, granted: true };
    };
    if(section==='content'){
      if(!TYPES.has(type)) return send(res,400,{error:'Unknown content section.'});
      if(req.method==='GET'&&id&&subAction==='revisions'){
        const {data:revs,error:revErr}=await db.from('fossa_content_revisions').select('id,content_id,content_type,payload,published,revision_action,edited_by_email,created_at').eq('content_id',id).eq('content_type',type).order('created_at',{ascending:false}).limit(50);
        if(revErr){
          if(isMissingTable(revErr))return send(res,200,{revisions:[],migrationPending:true});
          throw revErr;
        }
        return send(res,200,{revisions:revs||[]});
      }
      if(req.method==='GET'){
        let q=db.from('fossa_content_items').select('*').eq('content_type',type).order('updated_at',{ascending:false});
        if(new URL(req.url,'http://localhost').searchParams.get('published')==='true') q=q.eq('published',true);
        const {data,error}=await q;if(error)throw error;
        // Hide protected administrative site-content (e.g. Semester Calendar) from Editors
        const items=(isEditorOnly&&type==='site-content')?(data||[]).filter(item=>!isProtectedSiteCategory(item.payload?.category)):(data||[]);
        return send(res,200,{items});
      }
      if(req.method==='POST'){
        let payload=req.body?.payload;
        if(!payload||typeof payload!=='object'||Array.isArray(payload)||!String(payload.title||'').trim())return send(res,400,{error:'A title is required.'});
        if(isEditorOnly&&type==='site-content'){
          if(isProtectedSiteCategory(payload.category))return send(res,403,{error:'Only administrators can manage protected administrative site content such as Semester Calendar.'});
          if(/executive/i.test(String(payload.category||'')))delete payload.account_email;
        }
        if(type==='resources'||type==='announcements') payload=normalizeResourceTargeting(payload);
        // Editors cannot publish directly: items are saved as drafts awaiting admin approval.
        const nextPublished=isEditorOnly?false:Boolean(req.body.published);
        const executiveAccess=(!isEditorOnly&&type==='site-content'&&nextPublished&&/executive/i.test(String(payload.category||'')))?await grantExecutiveEditor(payload):null;
        const {data,error}=await db.from('fossa_content_items').insert({content_type:type,payload,published:nextPublished,created_by:actor.id,updated_by:actor.id}).select('*').single();
        if(error)throw error;
        await recordRevision(data.id,type,payload,nextPublished,isEditorOnly?'submit_draft':'create');
        await audit(isEditorOnly?'submit_draft':'create',type,data.id,{title:payload.title});
        return send(res,201,{item:data,executiveAccess,submittedForReview:isEditorOnly});
      }
      if(!id)return send(res,400,{error:'Content ID is required.'});
      if(req.method==='DELETE'){
        if(isEditorOnly)return send(res,403,{error:'Only administrators can delete content items. Contact an administrator if an item should be removed.'});
        const {data:old}=await db.from('fossa_content_items').select('payload').eq('id',id).eq('content_type',type).maybeSingle();
        const {error}=await db.from('fossa_content_items').delete().eq('id',id).eq('content_type',type);if(error)throw error;
        await audit('delete',type,id,{title:old?.payload?.title||''});return send(res,200,{success:true});
      }
      const {data:currentItem,error:currentError}=await db.from('fossa_content_items').select('payload,published').eq('id',id).eq('content_type',type).maybeSingle();
      if(currentError)throw currentError;
      if(!currentItem)return send(res,404,{error:'Content item not found.'});
      if(isEditorOnly&&type==='site-content'&&isProtectedSiteCategory(currentItem.payload?.category)){
        return send(res,403,{error:'Only administrators can edit protected administrative site content.'});
      }
      const updates={updated_by:actor.id,updated_at:new Date().toISOString()};
      if(req.body?.payload!==undefined){
        if(!req.body.payload||typeof req.body.payload!=='object'||Array.isArray(req.body.payload)||!String(req.body.payload.title||'').trim())return send(res,400,{error:'A title is required.'});
        let nextP=(type==='resources'||type==='announcements')?normalizeResourceTargeting(req.body.payload):{...req.body.payload};
        if(isEditorOnly&&type==='site-content'){
          if(isProtectedSiteCategory(nextP.category))return send(res,403,{error:'Only administrators can manage protected administrative site content.'});
          if(/executive/i.test(String(nextP.category||'')))delete nextP.account_email;
        }
        updates.payload=nextP;
      }
      if(typeof req.body?.published==='boolean'){
        if(isEditorOnly&&req.body.published===true){
          return send(res,403,{error:'Editors submit drafts for review. An administrator must approve and publish content.'});
        }
        updates.published=isEditorOnly?false:req.body.published;
      } else if (isEditorOnly && updates.payload && currentItem.published) {
        // Editing a previously published item by an Editor moves the edit into draft pending admin re-approval.
        updates.published=false;
      }
      const nextPayload=updates.payload||currentItem.payload;
      const nextPublished=typeof updates.published==='boolean'?updates.published:currentItem.published;
      const executiveAccess=(!isEditorOnly&&type==='site-content'&&nextPublished&&/executive/i.test(String(nextPayload?.category||'')))?await grantExecutiveEditor(nextPayload):null;
      const {data,error}=await db.from('fossa_content_items').update(updates).eq('id',id).eq('content_type',type).select('*').single();
      if(error)throw error;
      const revAction=(typeof updates.published==='boolean'&&updates.published!==currentItem.published)?(updates.published?'publish':'unpublish'):(isEditorOnly?'submit_revision':'update');
      await recordRevision(id,type,data.payload,data.published,revAction);
      await audit(revAction,type,id,{title:data.payload?.title||''});
      return send(res,200,{item:data,executiveAccess,submittedForReview:isEditorOnly});
    }
    if(section==='users'){
      if(!admin)return send(res,403,{error:'Only admins can manage student accounts.'});
      if(req.method==='GET'&&!type){
        const {data:list,error}=await db.auth.admin.listUsers({page:1,perPage:200});if(error)throw error;
        const {data:roles,error:roleErr}=await db.from('fossa_user_roles').select('user_id,role,display_name,requested_role,approval_status,matric_number,reviewed_at,reviewed_by');if(roleErr)throw roleErr;
        const map=new Map((roles||[]).map(r=>[r.user_id,r]));
        return send(res,200,{users:(list.users||[]).map(u=>({id:u.id,email:u.email,created_at:u.created_at,last_sign_in_at:u.last_sign_in_at,...map.get(u.id)}))});
      }
      if(req.method==='POST'&&!type){
        const {email,displayName,role='student'}=req.body||{};
        if(!email||!/^\S+@\S+\.\S+$/.test(email))return send(res,400,{error:'Enter a valid email.'});
        if(!ROLES.has(role)||(['admin','super_admin'].includes(role)&&!superAdmin))return send(res,403,{error:'You cannot assign that role.'});
        if(role==='super_admin')return send(res,403,{error:'Super Admin is a single protected account and cannot be granted through invitations.'});
        const {data,error}=await db.auth.admin.inviteUserByEmail(email,{data:{display_name:displayName||''}});if(error)throw error;
        const {error:roleErr}=await db.from('fossa_user_roles').upsert({user_id:data.user.id,role,display_name:displayName||''});if(roleErr)throw roleErr;
        await audit('invite','user',data.user.id,{email,role});return send(res,201,{user:{id:data.user.id,email:data.user.email,role}});
      }
      if(req.method==='PATCH'&&type){
        const targetId=type,role=req.body?.role;
        if(!ROLES.has(role))return send(res,400,{error:'Unknown role.'});
        if(targetId===actor.id)return send(res,400,{error:'You cannot change your own role.'});
        if(['admin','super_admin'].includes(role)&&!superAdmin)return send(res,403,{error:'Only a super administrator can grant admin access.'});
        const {data:target}=await db.from('fossa_user_roles').select('role,display_name').eq('user_id',targetId).maybeSingle();
        if(target?.role==='super_admin'&&!superAdmin)return send(res,403,{error:'Only a super administrator can change this account.'});
        if(role==='super_admin')return send(res,403,{error:'Super Admin is restricted to the designated account and cannot be granted here.'});
        const {data,error}=target
          ? await db.from('fossa_user_roles').update({role}).eq('user_id',targetId).select('user_id,role,display_name').single()
          : await db.from('fossa_user_roles').insert({user_id:targetId,role}).select('user_id,role,display_name').single();
        if(error)throw error;
        await audit('role_change','user',targetId,{role});return send(res,200,{user:data});
      }
      if(req.method==='DELETE'&&type){
        if(!superAdmin)return send(res,403,{error:'Only a super administrator can delete accounts.'});
        if(type===actor.id)return send(res,400,{error:'You cannot delete your own account.'});
        const {error}=await db.auth.admin.deleteUser(type);if(error)throw error;
        await audit('delete','user',type);return send(res,200,{success:true});
      }
      return send(res,405,{error:'Unsupported account operation.'});
    }
    if(section==='lecturer-applications'){
      if(!admin)return send(res,403,{error:'Only authorized administrators can manage lecturer applications.'});
      const anonKey=process.env.VITE_SUPABASE_ANON_KEY||process.env.SUPABASE_ANON_KEY||key;
      const userDb=createClient(url,anonKey,{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:'Bearer '+token}}});
      if(req.method==='GET'&&!type){
        const {data:apps,error:appErr}=await userDb.rpc('fossa_admin_list_lecturer_applications');
        if(appErr)throw Object.assign(new Error(appErr.message||'Could not load lecturer applications.'),{status:appErr.code==='42501'?403:500});
        const {data:list}=await db.auth.admin.listUsers({page:1,perPage:1000});
        const emailMap=new Map((list?.users||[]).map(u=>[u.id,u.email]));
        return send(res,200,{applications:(apps||[]).map(a=>({...a,email:a.email||emailMap.get(a.user_id)||''}))});
      }
      if(req.method==='POST'&&type&&id==='review'){
        const raw=String(req.body?.decision||'').trim().toLowerCase();
        const decision=raw==='approve'?'approved':raw==='reject'?'rejected':raw;
        if(!['approved','rejected'].includes(decision))return send(res,400,{error:'Decision must be approved or rejected.'});
        const {data,error}=await userDb.rpc('fossa_admin_review_lecturer_application',{
          target_user_id:type,
          decision
        });
        if(error)throw Object.assign(new Error(error.message||'Could not review lecturer application.'),{status:error.code==='42501'?403:error.code==='P0002'?404:400});
        await audit(decision==='approved'?'lecturer_application_approved':'lecturer_application_rejected','user',type,{decision});
        return send(res,200,{application:data,decision});
      }
      return send(res,405,{error:'Unsupported lecturer application operation.'});
    }
    if(section==='editors'){
      if(!admin)return send(res,403,{error:'Only authorized administrators can manage Editor appointments.'});
      if(req.method==='GET'&&!type){
        const[{data:appts,error:apptErr},{data:list,error:listErr},{data:roles,error:roleErr}]=await Promise.all([
          db.from('fossa_editor_appointments').select('*').order('active',{ascending:false}).order('created_at',{ascending:false}),
          db.auth.admin.listUsers({page:1,perPage:1000}),
          db.from('fossa_user_roles').select('user_id,role,display_name,approval_status')
        ]);
        if(apptErr){
          if(isMissingTable(apptErr))return send(res,200,{appointments:[],history:[],candidates:[],maxActive:MAX_ACTIVE_EDITORS,migrationPending:true});
          throw apptErr;
        }
        if(listErr||roleErr)throw listErr||roleErr;
        const userMap=new Map((list?.users||[]).map(u=>[u.id,u]));
        const roleMap=new Map((roles||[]).map(r=>[r.user_id,r]));
        const enrich=(a)=>({
          ...a,
          email:userMap.get(a.user_id)?.email||'',
          display_name:roleMap.get(a.user_id)?.display_name||userMap.get(a.user_id)?.user_metadata?.display_name||'',
          base_role:roleMap.get(a.user_id)?.role||'student',
          appointed_by_email:a.appointed_by?(userMap.get(a.appointed_by)?.email||''):'',
          revoked_by_email:a.revoked_by?(userMap.get(a.revoked_by)?.email||''):'',
        });
        const appointments=(appts||[]).filter(a=>a.active).map(enrich);
        const history=(appts||[]).filter(a=>!a.active).map(enrich);
        const candidates=(list?.users||[]).map(u=>({
          id:u.id,email:u.email,
          display_name:roleMap.get(u.id)?.display_name||u.user_metadata?.display_name||'',
          role:roleMap.get(u.id)?.role||'student',
          approval_status:roleMap.get(u.id)?.approval_status||'approved'
        })).filter(u=>u.role!=='super_admin');
        return send(res,200,{appointments,history,candidates,maxActive:MAX_ACTIVE_EDITORS});
      }
      if(req.method==='POST'&&!type){
        const{userId,approvedByTitle='HOD / Administrator',appointmentDate,notes=''}=req.body||{};
        if(!userId)return send(res,400,{error:'Select an existing FOSSA account to appoint as Editor.'});
        const{data:targetRole,error:trErr}=await db.from('fossa_user_roles').select('role,display_name').eq('user_id',userId).maybeSingle();
        if(trErr)throw trErr;
        if(!targetRole)return send(res,404,{error:'Target account has no FOSSA role record.'});
        if(targetRole.role==='super_admin')return send(res,400,{error:'Super Admin already has full permissions.'});
        const{data:activeList,error:actErr}=await db.from('fossa_editor_appointments').select('id,user_id').eq('active',true);
        if(actErr){
          if(isMissingTable(actErr))return send(res,503,{error:'Apply the latest Supabase migration (202701010001_roles_editors_executives_tenure.sql) first.'});
          throw actErr;
        }
        if((activeList||[]).some(a=>a.user_id===userId)){
          return send(res,409,{error:'This user already holds an active Editor appointment.'});
        }
        if((activeList||[]).length>=MAX_ACTIVE_EDITORS){
          return send(res,409,{error:`Maximum of ${MAX_ACTIVE_EDITORS} active Editors allowed. Revoke an existing Editor before appointing a replacement.`});
        }
        const dateVal=/^\d{4}-\d{2}-\d{2}$/.test(String(appointmentDate||''))?appointmentDate:todayIso();
        const{data:created,error:insErr}=await db.from('fossa_editor_appointments').insert({
          user_id:userId,appointed_by:actor.id,approved_by_title:String(approvedByTitle||'HOD / Administrator').trim().slice(0,120),
          appointment_date:dateVal,active:true,notes:String(notes||'').trim().slice(0,500)
        }).select('*').single();
        if(insErr)throw insErr;
        await audit('appoint_editor','editor_appointment',created.id,{userId,appointmentDate:dateVal,approvedByTitle});
        return send(res,201,{appointment:created});
      }
      if(req.method==='DELETE'&&type){
        const reason=String(req.body?.reason||new URL(req.url,'http://localhost').searchParams.get('reason')||'Revoked by administrator').trim().slice(0,300);
        const{data:existing,error:findErr}=await db.from('fossa_editor_appointments').select('*').eq('id',type).maybeSingle();
        if(findErr)throw findErr;
        if(!existing)return send(res,404,{error:'Editor appointment not found.'});
        if(!existing.active)return send(res,409,{error:'Editor appointment is already revoked.'});
        const{error:updErr}=await db.from('fossa_editor_appointments').update({
          active:false,revoked_at:new Date().toISOString(),revoked_by:actor.id,revoke_reason:reason
        }).eq('id',type);
        if(updErr)throw updErr;
        await audit('revoke_editor','editor_appointment',type,{userId:existing.user_id,reason});
        return send(res,200,{success:true});
      }
      return send(res,405,{error:'Unsupported editor management operation.'});
    }
    if(section==='executives'){
      if(!admin)return send(res,403,{error:'Only authorized administrators can manage Executive administrations and appointments.'});
      const today=todayIso();
      if(req.method==='GET'&&!type){
        const[posRes,admRes,apptRes,listRes,roleRes]=await Promise.all([
          db.from('fossa_executive_positions').select('*').order('display_order').order('name'),
          db.from('fossa_executive_administrations').select('*').order('start_date',{ascending:false}),
          db.from('fossa_executive_appointments').select('*,position:fossa_executive_positions(id,slug,name,allow_multiple_holders,permissions),administration:fossa_executive_administrations(id,name,academic_session,status,start_date,end_date)').order('created_at',{ascending:false}),
          db.auth.admin.listUsers({page:1,perPage:1000}),
          db.from('fossa_user_roles').select('user_id,role,display_name,matric_number')
        ]);
        if(posRes.error||admRes.error||apptRes.error){
          if(isMissingTable(posRes.error)||isMissingTable(admRes.error)||isMissingTable(apptRes.error)){
            return send(res,200,{positions:[],administrations:[],appointments:[],students:[],migrationPending:true});
          }
          throw posRes.error||admRes.error||apptRes.error;
        }
        // Automatically deactivate any appointments whose end_date has passed.
        const expiredApptIds=(apptRes.data||[]).filter(a=>a.active&&a.end_date&&a.end_date<today).map(a=>a.id);
        if(expiredApptIds.length){
          await db.from('fossa_executive_appointments').update({active:false,ended_at:new Date().toISOString(),ended_reason:'Tenure expired automatically'}).in('id',expiredApptIds);
        }
        // Automatically mark expired active administrations as ended.
        const expiredAdminIds=(admRes.data||[]).filter(a=>a.status==='active'&&a.end_date&&a.end_date<today).map(a=>a.id);
        if(expiredAdminIds.length){
          await db.from('fossa_executive_administrations').update({status:'ended',ended_at:new Date().toISOString()}).in('id',expiredAdminIds);
        }
        const userMap=new Map((listRes.data?.users||[]).map(u=>[u.id,u]));
        const roleMap=new Map((roleRes.data||[]).map(r=>[r.user_id,r]));
        const students=(listRes.data?.users||[]).map(u=>({
          id:u.id,email:u.email,
          display_name:roleMap.get(u.id)?.display_name||u.user_metadata?.display_name||'',
          matric_number:roleMap.get(u.id)?.matric_number||u.user_metadata?.matric_number||'',
          role:roleMap.get(u.id)?.role||'student'
        })).filter(u=>u.role==='student');
        const administrations=(admRes.data||[]).map(a=>expiredAdminIds.includes(a.id)?{...a,status:'ended'}:a);
        const appointments=(apptRes.data||[]).map(a=>({
          ...a,
          active:expiredApptIds.includes(a.id)?false:a.active,
          student_name:roleMap.get(a.student_id)?.display_name||userMap.get(a.student_id)?.user_metadata?.display_name||'',
          student_email:userMap.get(a.student_id)?.email||'',
          matric_number:roleMap.get(a.student_id)?.matric_number||'',
        }));
        return send(res,200,{positions:posRes.data||[],administrations,appointments,students});
      }
      if(type==='positions'&&req.method==='POST'){
        const{name,description='',permissions=[],allowMultipleHolders=false,displayOrder=100}=req.body||{};
        const cleanName=String(name||'').trim();
        if(!cleanName||cleanName.length>80)return send(res,400,{error:'Enter a valid position name.'});
        const slug=cleanName.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
        const allowedPerms=new Set(['overview','directory','announcements','events','proposals','reports','minutes','correspondence','leadership_records','publicity','finance','treasury','event_plan','welfare','sports']);
        const cleanPerms=(Array.isArray(permissions)?permissions:[]).filter(p=>allowedPerms.has(p));
        if(!cleanPerms.includes('overview'))cleanPerms.unshift('overview');
        if(!cleanPerms.includes('directory'))cleanPerms.push('directory');
        const{data:position,error:pErr}=await db.from('fossa_executive_positions').upsert({
          slug,name:cleanName,description:String(description||'').trim().slice(0,300),
          permissions:cleanPerms,allow_multiple_holders:Boolean(allowMultipleHolders),
          display_order:Number(displayOrder)||100,active:true
        },{onConflict:'slug'}).select('*').single();
        if(pErr)throw pErr;
        await audit('upsert_executive_position','executive_position',position.id,{name:cleanName,slug});
        return send(res,201,{position});
      }
      if(type==='administrations'&&req.method==='POST'){
        const{name,academicSession,startDate,endDate,notes='',activateNow=false}=req.body||{};
        const cleanName=String(name||'').trim();
        const cleanSession=String(academicSession||'').trim();
        if(!cleanName||!cleanSession)return send(res,400,{error:'Administration name and academic session are required.'});
        const start=/^\d{4}-\d{2}-\d{2}$/.test(String(startDate||''))?startDate:today;
        const end=/^\d{4}-\d{2}-\d{2}$/.test(String(endDate||''))?endDate:addOneYearIso(start);
        if(!end||end<start)return send(res,400,{error:'End date must be on or after the start date.'});
        if(activateNow){
          await db.from('fossa_executive_administrations').update({status:'ended',ended_at:new Date().toISOString()}).eq('status','active');
        }
        const{data:administration,error:aErr}=await db.from('fossa_executive_administrations').insert({
          name:cleanName,academic_session:cleanSession,start_date:start,end_date:end,
          status:activateNow?'active':'draft',notes:String(notes||'').trim().slice(0,500),
          created_by:actor.id,activated_at:activateNow?new Date().toISOString():null
        }).select('*').single();
        if(aErr)throw aErr;
        await audit('create_executive_administration','executive_administration',administration.id,{name:cleanName,academicSession:cleanSession,start,end});
        return send(res,201,{administration});
      }
      if(type==='administrations'&&id&&req.method==='PATCH'){
        const status=String(req.body?.status||'').trim().toLowerCase();
        if(!['draft','active','ended','archived'].includes(status))return send(res,400,{error:'Invalid administration status.'});
        const{data:currentAdm,error:fErr}=await db.from('fossa_executive_administrations').select('*').eq('id',id).maybeSingle();
        if(fErr)throw fErr;
        if(!currentAdm)return send(res,404,{error:'Administration not found.'});
        if(status==='active'){
          await db.from('fossa_executive_administrations').update({status:'ended',ended_at:new Date().toISOString()}).eq('status','active').neq('id',id);
        }
        const updates={status};
        if(status==='active')updates.activated_at=new Date().toISOString();
        if(status==='ended'||status==='archived'){
          updates.ended_at=new Date().toISOString();
          await db.from('fossa_executive_appointments').update({active:false,ended_at:new Date().toISOString(),ended_reason:'Administration '+status}).eq('administration_id',id).eq('active',true);
        }
        const{data:administration,error:uErr}=await db.from('fossa_executive_administrations').update(updates).eq('id',id).select('*').single();
        if(uErr)throw uErr;
        await audit('update_executive_administration','executive_administration',id,{status});
        return send(res,200,{administration});
      }
      if(type==='appointments'&&req.method==='POST'){
        const{administrationId,positionId,studentId,appointmentType='elected',referenceNote=''}=req.body||{};
        if(!administrationId||!positionId||!studentId)return send(res,400,{error:'Choose an administration, position, and registered student.'});
        if(!['elected','appointed'].includes(appointmentType))return send(res,400,{error:'Appointment type must be elected or appointed.'});
        const[{data:adm,error:admErr},{data:pos,error:posErr},{data:stuRole,error:srErr}]=await Promise.all([
          db.from('fossa_executive_administrations').select('*').eq('id',administrationId).maybeSingle(),
          db.from('fossa_executive_positions').select('*').eq('id',positionId).maybeSingle(),
          db.from('fossa_user_roles').select('role,display_name').eq('user_id',studentId).maybeSingle()
        ]);
        if(admErr||posErr||srErr)throw admErr||posErr||srErr;
        if(!adm)return send(res,404,{error:'Administration not found.'});
        if(!pos)return send(res,404,{error:'Executive position not found.'});
        if(!stuRole||stuRole.role!=='student')return send(res,400,{error:'Only registered student accounts can be appointed to Executive positions.'});
        // Prevent conflicting duplicate appointments for the same student in the same administration
        const{data:dupStudent}=await db.from('fossa_executive_appointments').select('id').eq('administration_id',administrationId).eq('student_id',studentId).eq('active',true).maybeSingle();
        if(dupStudent)return send(res,409,{error:'This student already holds an active Executive position in this administration.'});
        // Prevent multiple holders for single-holder positions unless configured otherwise
        if(!pos.allow_multiple_holders){
          const{data:existingHolder}=await db.from('fossa_executive_appointments').select('id').eq('administration_id',administrationId).eq('position_id',positionId).eq('active',true).maybeSingle();
          if(existingHolder)return send(res,409,{error:`${pos.name} already has an active holder in this administration. End the current holder first to replace them.`});
        }
        const{data:appointment,error:insErr}=await db.from('fossa_executive_appointments').insert({
          administration_id:administrationId,position_id:positionId,student_id:studentId,
          appointment_type:appointmentType,reference_note:String(referenceNote||'').trim().slice(0,300),
          start_date:adm.start_date,end_date:adm.end_date,active:true,appointed_by:actor.id
        }).select('*').single();
        if(insErr)throw insErr;
        await audit('appoint_executive','executive_appointment',appointment.id,{administrationId,position:pos.name,studentId,appointmentType});
        return send(res,201,{appointment});
      }
      if(type==='appointments'&&id&&req.method==='DELETE'){
        const reason=String(req.body?.reason||new URL(req.url,'http://localhost').searchParams.get('reason')||'Ended by administrator').trim().slice(0,300);
        const{data:existing,error:fErr}=await db.from('fossa_executive_appointments').select('*').eq('id',id).maybeSingle();
        if(fErr)throw fErr;
        if(!existing)return send(res,404,{error:'Appointment not found.'});
        const{error:uErr}=await db.from('fossa_executive_appointments').update({active:false,ended_at:new Date().toISOString(),ended_reason:reason}).eq('id',id);
        if(uErr)throw uErr;
        await audit('end_executive_appointment','executive_appointment',id,{studentId:existing.student_id,reason});
        return send(res,200,{success:true});
      }
      return send(res,405,{error:'Unsupported executive management operation.'});
    }
    if(section==='audit'&&req.method==='GET'){
      if(!admin)return send(res,403,{error:'Only administrators can view audit logs.'});
      const {data,error}=await db.from('fossa_admin_audit_logs').select('id,actor_email,action,entity_type,entity_id,details,created_at').order('created_at',{ascending:false}).limit(100);
      if(error)throw error;return send(res,200,{logs:data||[]});
    }
    if(section==='promote-levels'&&req.method==='POST'){
      if(!admin)return send(res,403,{error:'Only administrators can promote student levels.'});
      const {data:students,error:studentsError}=await db.from('fossa_academic_students').select('user_id,level');
      if(studentsError)throw studentsError;
      let promoted=0;
      for(const student of students||[]){
        const current=Number(student.level||100);
        const next=Math.min(600,current+100);
        if(next!==current){
          const {error:updErr}=await db.from('fossa_academic_students').update({level:next}).eq('user_id',student.user_id);
          if(updErr)throw updErr;
          promoted++;
        }
      }
      const {data:userList}=await db.auth.admin.listUsers({page:1,perPage:1000});
      let authUpdated=0;
      for(const u of userList?.users||[]){
        const meta=u.user_metadata||{};
        if(meta.requested_role==='lecturer')continue;
        const lv=Number(String(meta.level||'').replace(/\D/g,''));
        if([100,200,300,400,500].includes(lv)){
          await db.auth.admin.updateUserById(u.id,{user_metadata:{...meta,level:lv+100}}).catch(()=>{});
          authUpdated++;
        }
      }
      await audit('promote_levels','academic',null,{promotedAcademicRecords:promoted,updatedProfiles:authUpdated});
      return send(res,200,{promoted,authUpdated});
    }
    return send(res,404,{error:'Admin endpoint not found.'});
  } catch(err) {
    console.error('FOSSA admin API failure:',err?.message||err);
    return send(res,err.status||500,{error:err.status?err.message:'The request failed. Check server configuration and database migration.'});
  }
}