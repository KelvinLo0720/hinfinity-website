import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const CONSENT_VERSION = "cohort02-2026-11-v1";
const schema = z.object({
 chineseName:z.string().trim().min(1).max(100),
 englishName:z.string().trim().min(1).max(100),
 email:z.email(), phone:z.string().trim().min(8).max(30),
 teamName:z.string().trim().max(150),
 biography:z.string().trim().min(20).max(1500),
 dietary:z.array(z.enum(["none","vegetarian","vegan","no-beef","no-pork","other"])).min(1),
 allergies:z.string().trim().max(1000),
 emergencyName:z.string().trim().min(1).max(100),
 emergencyRelationship:z.string().trim().min(1).max(100),
 emergencyPhone:z.string().trim().min(8).max(30),
 mediaConsent:z.boolean(),profileConsent:z.boolean(),
 privacyAcknowledged:z.literal(true),
 signatureName:z.string().trim().min(1).max(100)
});
function fail(error:string,status=400) {
 return NextResponse.json({error},{status,headers:{"Cache-Control":"no-store"}});
}
function signature(bytes:Uint8Array,mime:string) {
 if(mime==="image/jpeg") return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(mime==="image/png") return [137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
 if(mime==="image/webp") return Buffer.from(bytes.subarray(0,4)).toString()==="RIFF"&&Buffer.from(bytes.subarray(8,12)).toString()==="WEBP";
 return false;
}
export async function POST(request:Request){
 const origin=request.headers.get("origin");
 const own=new URL(request.url).origin;
 const site=process.env.NEXT_PUBLIC_SITE_URL;
 if(origin && origin!==own && (!site || origin!==new URL(site).origin))return fail("Invalid origin",403);
 const db=getSupabaseAdmin();
 if(!db)return fail("Onboarding service unavailable",503);
 try {
  const f=await request.formData();
  const token=f.get("token");
  if(typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token))return fail("邀請連結無效。",403);
  const hash=crypto.createHash("sha256").update(token).digest("hex");
  const result=await db.from("participant_onboarding_invites").select("id,participant_ref,participant_email,expires_at,used_at").eq("token_hash",hash).maybeSingle();
  if(result.error)throw result.error;
  const invite=result.data;
  if(!invite||Date.parse(invite.expires_at)<=Date.now())return fail("邀請連結無效或已過期。",403);
  if(f.get("action")==="check")return NextResponse.json({valid:true,submitted:!!invite.used_at},{headers:{"Cache-Control":"no-store"}});
  if(f.get("action")!=="submit")return fail("Invalid action");
  if(invite.used_at)return fail("此邀請已提交。",409);
  const raw=f.get("payload");
  if(typeof raw!=="string"||raw.length>16000)return fail("資料格式不正確。");
  let parsed:unknown;
  try{parsed=JSON.parse(raw);}catch{return fail("資料格式不正確。");}
  const r=schema.safeParse(parsed);
  if(!r.success)return fail("請檢查所有必填資料及授權選擇。");
  const v=r.data;
  if(v.email.toLowerCase()!==invite.participant_email.toLowerCase())return fail("電郵與邀請資料不符。",403);
  if(v.signatureName!==v.chineseName&&v.signatureName!==v.englishName)return fail("電子簽署姓名須與個人資料一致。");
  if(v.dietary.includes("none")&&v.dietary.length>1)return fail("飲食要求選項互相衝突。");
  const photo=f.get("photo");
  if(!(photo instanceof File)||photo.size<1||photo.size>5242880)return fail("請上載 5MB 以下個人照片。");
  const exts:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
  if(!exts[photo.type])return fail("只接受 JPG、PNG 或 WEBP。");
  const bytes=new Uint8Array(await photo.arrayBuffer());
  if(!signature(bytes,photo.type))return fail("照片格式不正確。");
  const path=invite.id+"/"+crypto.randomUUID()+"."+exts[photo.type];
  const upload=await db.storage.from("participant-profile-photos").upload(path,bytes,{contentType:photo.type,upsert:false});
  if(upload.error)throw upload.error;
  const ins=await db.from("participant_onboarding_submissions").insert({
   invite_id:invite.id,participant_ref:invite.participant_ref,
   chinese_name:v.chineseName,english_name:v.englishName,email:v.email,
   phone:v.phone,team_name:v.teamName,biography:v.biography,photo_path:path,
   dietary_preferences:v.dietary,food_allergies:v.allergies,
   emergency_name:v.emergencyName,emergency_relationship:v.emergencyRelationship,
   emergency_phone:v.emergencyPhone,media_consent:v.mediaConsent,
   profile_consent:v.profileConsent,privacy_acknowledged:v.privacyAcknowledged,
   signature_name:v.signatureName,consent_version:CONSENT_VERSION
  });
  if(ins.error){
   await db.storage.from("participant-profile-photos").remove([path]);
   if(ins.error.code==="23505")return fail("此邀請已提交。",409);
   throw ins.error;
  }
  const marked=await db.from("participant_onboarding_invites").update({used_at:new Date().toISOString()}).eq("id",invite.id);
  if(marked.error)console.error("Invite state update failed",marked.error.code);
  return NextResponse.json({submitted:true},{headers:{"Cache-Control":"no-store"}});
 }catch(e){console.error("Onboarding error",e instanceof Error?e.message:"unknown");return fail("暫時未能提交，請聯絡團隊。",500);}
}
