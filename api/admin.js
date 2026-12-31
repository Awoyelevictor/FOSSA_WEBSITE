import { createClient } from '@supabase/supabase-js';
const TYPES = new Set(['announcements','events','resources','gallery','site-content']);
const ROLES = new Set(['student','lecturer','editor','admin','super_admin']);
const VALID_LEVELS = new Set([100,200,300,400,500,600]);
const SUPER_ADMIN_EMAIL = String(process.env.SUPER_ADMIN_EMAIL || 'fossaadelekeuniversity@gmail.com').trim().toLowerCase();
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
    if (additionalEditorError) return send(res,503,{error:'Could not verify additional content-editor access. Apply the latest FOSSA migration.'});
    const hasAdditionalEditorAccess = Boolean(additionalEditor);
    if(!['editor','admin','super_admin'].includes(profile.role) && !hasAdditionalEditorAccess) return send(res,403,{error:'This account has no FOSSA content-editor access.'});
    // Enforce the sole Super Admin identity on every server request.
    if(profile.role==='super_admin' && actorEmail!==SUPER_ADMIN_EMAIL) return send(res,403,{error:'Super Admin access is restricted to the designated FOSSA account.'});
    const parts=new URL(req.url,'http://localhost').pathname.replace(/^\/api\/admin\/?/,'').split('/').filter(Boolean);
    const [section,type,id]=parts;
    const superAdmin=profile.role==='super_admin';
    const admin=superAdmin||profile.role==='admin';
    const audit=async(action,entity,entityId,details={})=>{await db.from('fossa_admin_audit_logs').insert({actor_id:actor.id,actor_email:actor.email,action,entity_type:entity,entity_id:entityId==null?null:String(entityId),details});};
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
      if(req.method==='GET'){
        let q=db.from('fossa_content_items').select('*').eq('content_type',type).order('updated_at',{ascending:false});
        if(new URL(req.url,'http://localhost').searchParams.get('published')==='true') q=q.eq('published',true);
        const {data,error}=await q;if(error)throw error;return send(res,200,{items:data||[]});
      }
      if((profile.role==='editor'||hasAdditionalEditorAccess) && type==='site-content') return send(res,403,{error:'Only administrators can edit site-wide content.'});
      if(req.method==='POST'){
        let payload=req.body?.payload;
        if(!payload||typeof payload!=='object'||Array.isArray(payload)||!String(payload.title||'').trim())return send(res,400,{error:'A title is required.'});
        if(type==='resources'||type==='announcements') payload=normalizeResourceTargeting(payload);
        const executiveAccess=type==='site-content'&&req.body.published&&/executive/i.test(String(payload.category||''))?await grantExecutiveEditor(payload):null;
        const {data,error}=await db.from('fossa_content_items').insert({content_type:type,payload,published:Boolean(req.body.published),created_by:actor.id,updated_by:actor.id}).select('*').single();
        if(error)throw error;await audit('create',type,data.id,{title:payload.title});return send(res,201,{item:data,executiveAccess});
      }
      if(!id)return send(res,400,{error:'Content ID is required.'});
      if(req.method==='DELETE'){
        const {data:old}=await db.from('fossa_content_items').select('payload').eq('id',id).eq('content_type',type).maybeSingle();
        const {error}=await db.from('fossa_content_items').delete().eq('id',id).eq('content_type',type);if(error)throw error;
        await audit('delete',type,id,{title:old?.payload?.title||''});return send(res,200,{success:true});
      }
      const updates={updated_by:actor.id,updated_at:new Date().toISOString()};
      if(req.body?.payload!==undefined){
        if(!req.body.payload||typeof req.body.payload!=='object'||Array.isArray(req.body.payload)||!String(req.body.payload.title||'').trim())return send(res,400,{error:'A title is required.'});
        updates.payload=(type==='resources'||type==='announcements')?normalizeResourceTargeting(req.body.payload):req.body.payload;
      }
      if(typeof req.body?.published==='boolean')updates.published=req.body.published;
      const {data:currentItem,error:currentError}=await db.from('fossa_content_items').select('payload,published').eq('id',id).eq('content_type',type).maybeSingle();
      if(currentError)throw currentError;
      if(!currentItem)return send(res,404,{error:'Content item not found.'});
      const nextPayload=updates.payload||currentItem.payload;
      const nextPublished=typeof updates.published==='boolean'?updates.published:currentItem.published;
      const executiveAccess=type==='site-content'&&nextPublished&&/executive/i.test(String(nextPayload?.category||''))?await grantExecutiveEditor(nextPayload):null;
      const {data,error}=await db.from('fossa_content_items').update(updates).eq('id',id).eq('content_type',type).select('*').single();
      if(error)throw error;await audit('update',type,id,{title:data.payload?.title||''});return send(res,200,{item:data,executiveAccess});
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