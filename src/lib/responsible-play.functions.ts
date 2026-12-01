import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth, requireResponsiblePlayIdentity } from '@/integrations/supabase/auth-middleware';
import { notifySupportOnce } from '@/lib/support-notify.server';

type Ctx = { supabase: any; userId: string; claims: Record<string, unknown> };
type Result = { ok: true; id?: string } | { ok: false; message: string };
const text = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const adminDb = async (ctx: Ctx) => {
  const { data } = await ctx.supabase.rpc('is_admin');
  if (data !== true) return null;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin as any;
};

export const startResponsiblePlayRestriction = createServerFn({method:'POST'})
.middleware([requireResponsiblePlayIdentity])
.validator((v: unknown) => {
  const x = (v && typeof v === 'object' ? v : {}) as Record<string,unknown>;
  const kind = x.kind === 'self_exclusion' ? 'self_exclusion' : x.kind === 'take_a_break' ? 'take_a_break' : '';
  const duration = Number(x.duration);
  if (!kind || !Number.isInteger(duration)) throw new Error('Invalid restriction request.');
  return {kind,duration};
})
.handler(async ({data,context}):Promise<Result> => {
  const {data:id,error} = await (context.supabase as any).rpc('start_responsible_play_restriction',{p_kind:data.kind,p_duration:data.duration});
  if(error) return {ok:false,message:error.message.includes('restriction_already_active')?'An active restriction already exists.': 'Could not activate the restriction. Please contact support.'};
  return {ok:true,id:String(id)};
});

export const requestResponsiblePlayReinstatement = createServerFn({method:'POST'})
.middleware([requireResponsiblePlayIdentity])
.handler(async ({context}):Promise<Result> => {
  const {data:id,error}=await (context.supabase as any).rpc('request_responsible_play_reinstatement');
  if(error) return {ok:false,message:'A reinstatement request is only available after the restriction period ends.'};
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  await supabaseAdmin.from('responsible_play_restrictions').update({status:'reinstatement_requested',reinstatement_requested_at:new Date().toISOString()}).eq('id',id);
  await notifySupportOnce({event:'responsible_play_reinstatement',key:`rp-reinstate:${id}`,subject:'Puntr Responsible Play reinstatement request',rows:[['Member ID',context.userId],['Request ID',String(id)]]});
  return {ok:true,id:String(id)};
});

export const submitCounsellingRequest = createServerFn({method:'POST'})
.middleware([requireResponsiblePlayIdentity])
.validator((v: unknown) => {
  const x=(v&&typeof v==='object'?v:{}) as Record<string,unknown>;
  const preferredName=text(x.preferredName,80),contactDetail=text(x.contactDetail,160),message=text(x.message,500);
  const contactMethod=x.contactMethod,preferredTime=x.preferredTime;
  if(preferredName.length<2||contactDetail.length<5||!['email','phone','whatsapp'].includes(String(contactMethod))||!['morning','afternoon','evening','any'].includes(String(preferredTime))||x.consent!==true) throw new Error('Please complete the required fields and consent.');
  return {preferredName,contactDetail,message,contactMethod:String(contactMethod),preferredTime:String(preferredTime)};
})
.handler(async ({data,context}):Promise<Result> => {
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:row,error}=await supabaseAdmin.from('responsible_play_counselling_requests').insert({
    user_id:context.userId,preferred_name:data.preferredName,contact_detail:data.contactDetail,
    contact_method:data.contactMethod,preferred_time:data.preferredTime,message:data.message||null
  }).select('id').single();
  if(error||!row) return {ok:false,message:'Your request could not be submitted. Please use the helpline on this page.'};
  await notifySupportOnce({event:'responsible_play_counselling',key:`rp-counselling:${row.id}`,subject:'Puntr counselling / referral request',rows:[['Request ID',row.id],['Preferred name',data.preferredName],['Contact',data.contactDetail],['Contact method',data.contactMethod],['Preferred time',data.preferredTime],['Message',data.message||'Not provided']]});
  return {ok:true,id:row.id};
});

export const adminResponsiblePlayOverview = createServerFn({method:'GET'})
.middleware([requireSupabaseAuth])
.handler(async ({context}) => {
  const db=await adminDb(context as Ctx); if(!db) return null;
  const [restrictions,counselling]=await Promise.all([
    db.from('responsible_play_restrictions').select('id,user_id,kind,status,started_at,ends_at,reinstatement_requested_at,reviewed_at,reviewed_by').order('created_at',{ascending:false}).limit(300),
    db.from('responsible_play_counselling_requests').select('id,user_id,preferred_name,contact_detail,contact_method,preferred_time,message,status,created_at').order('created_at',{ascending:false}).limit(300)
  ]);
  if(restrictions.error||counselling.error) throw new Error('Responsible Play records unavailable.');
  return {restrictions:restrictions.data??[],counselling:counselling.data??[]};
});

export const adminReviewResponsiblePlayReinstatement = createServerFn({method:'POST'})
.middleware([requireSupabaseAuth])
.validator((v:unknown)=>{
 const x=(v&&typeof v==='object'?v:{}) as Record<string,unknown>;
 if(typeof x.id!=='string'||!/^[0-9a-f-]{36}$/i.test(x.id)||typeof x.approve!=='boolean') throw new Error('Invalid review.');
 return {id:x.id,approve:x.approve};
})
.handler(async ({data,context}):Promise<Result>=>{
 const db=await adminDb(context as Ctx); if(!db) return {ok:false,message:'Admin only.'};
 const {data:request,error}=await db.from('responsible_play_restrictions').select('id,user_id,kind,status,ends_at').eq('id',data.id).maybeSingle();
 if(error||!request||request.status!=='reinstatement_requested') return {ok:false,message:'No pending reinstatement request found.'};
 if(request.kind==='self_exclusion'&&request.ends_at&&new Date(request.ends_at)>new Date()) return {ok:false,message:'The self-exclusion period has not ended.'};
 if(data.approve){
   const {error:updateError}=await db.from('profiles').update({responsible_play_locked:false,responsible_play_lock_reason:null,responsible_play_locked_until:null}).eq('id',request.user_id);
   if(updateError) return {ok:false,message:'Could not restore account access.'};
 }
 const {error:reviewError}=await db.from('responsible_play_restrictions').update({status:data.approve?'reinstated':'active',reviewed_at:new Date().toISOString(),reviewed_by:context.userId}).eq('id',data.id);
 if(reviewError) return {ok:false,message:'Could not save the review.'};
 return {ok:true};
});

export const adminInternalDocumentsList = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async ({context})=>{
 const db=await adminDb(context as Ctx);if(!db)return null;
 const {data,error}=await db.storage.from('puntr-internal-documents').list('',{limit:200,sortBy:{column:'created_at',order:'desc'}});
 if(error)throw new Error('Internal documents unavailable.');
 return Promise.all((data??[]).filter((x:any)=>x.id).map(async(x:any)=>{
  const {data:s}=await db.storage.from('puntr-internal-documents').createSignedUrl(x.name,300);
  return {name:x.name,createdAt:x.created_at??null,size:x.metadata?.size??null,url:s?.signedUrl??null};
 }));
});
export const adminDeleteInternalDocument=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).validator((v:unknown)=>{const x=(v&&typeof v==='object'?v:{}) as any;if(typeof x.name!=='string'||x.name.length>240||x.name.includes('..'))throw new Error('Invalid path');return {name:x.name};}).handler(async({data,context}):Promise<Result>=>{const db=await adminDb(context as Ctx);if(!db)return {ok:false,message:'Admin only.'};const {error}=await db.storage.from('puntr-internal-documents').remove([data.name]);return error?{ok:false,message:'Delete failed.'}:{ok:true};});
