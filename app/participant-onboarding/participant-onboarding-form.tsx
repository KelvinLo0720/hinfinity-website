"use client";

import { useEffect, useState, type FormEvent } from "react";
import styles from "./participant-onboarding.module.css";

type Values = {
 chineseName:string; englishName:string; email:string; phone:string;
 teamName:string; biography:string; dietary:string[]; allergies:string;
 emergencyName:string; emergencyRelationship:string; emergencyPhone:string;
 mediaConsent:boolean|null; profileConsent:boolean|null;
 privacyAcknowledged:boolean; accurateInfoDeclared:boolean;
 signatureName:string;
};
const empty:Values={
 chineseName:"",englishName:"",email:"",phone:"",teamName:"",biography:"",
 dietary:["none"],allergies:"",emergencyName:"",emergencyRelationship:"",
 emergencyPhone:"",mediaConsent:null,profileConsent:null,
 privacyAcknowledged:false,accurateInfoDeclared:false,signatureName:""
};
const dietOptions=[
 ["none","無特別要求 No special requirements"],
 ["vegetarian","素食 Vegetarian"],
 ["vegan","全素 Vegan"],
 ["no-beef","不吃牛肉 No beef"],
 ["no-pork","不吃豬肉 No pork"],
 ["other","其他 Other"]
];
export function ParticipantOnboardingForm(){
 const [token,setToken]=useState("");
 const [status,setStatus]=useState<"loading"|"invalid"|"ready"|"submitted">("loading");
 const [step,setStep]=useState<1|2>(1);
 const [data,setData]=useState<Values>(empty);
 const [photo,setPhoto]=useState<File|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 function change<K extends keyof Values>(key:K,value:Values[K]){setData(prev=>({...prev,[key]:value}));}
 useEffect(()=>{
  const raw=window.location.hash.replace(/^#/,"");
  const supplied=new URLSearchParams(raw).get("token")||"";
  window.history.replaceState(null,"",window.location.pathname);
  if(!supplied || supplied.length>1500){setStatus("invalid");return;}
  setToken(supplied);
  const payload=new FormData();
  payload.set("action","check");payload.set("token",supplied);
  fetch("/api/participant-onboarding",{method:"POST",body:payload,cache:"no-store"})
   .then(async r=>{const v=await r.json();return {ok:r.ok,...v};})
   .then(v=>{
     if(!v.ok||!v.valid){setStatus("invalid");return;}
     if(v.submitted){setStatus("submitted");return;}
     setData(prev=>({...prev,email:v.email||""}));
     setStatus("ready");
   })
   .catch(()=>setStatus("invalid"));
 },[]);
 function toggleDiet(key:string){
   setData(prev=>{
     if(key==="none")return {...prev,dietary:["none"]};
     const rest=prev.dietary.filter(x=>x!=="none");
     const changed=rest.includes(key)?rest.filter(x=>x!==key):[...rest,key];
     return {...prev,dietary:changed.length?changed:["none"]};
   });
 }
 function toStepTwo(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  setError("");
  if(!photo){setError("請上載一張個人照片。");return;}
  if(photo.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(photo.type)){
    setError("個人照片必須為 JPG／PNG／WEBP，並且少於 5MB。");return;
  }
  setStep(2);
  window.scrollTo({top:0,behavior:"smooth"});
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setError("");
  if(data.mediaConsent===null||data.profileConsent===null){setError("請分別選擇兩項公開授權意願。");return;}
  if(data.signatureName.trim()!==data.chineseName.trim()&&data.signatureName.trim()!==data.englishName.trim()){
   setError("請輸入同個人資料一致嘅中文或英文姓名作電子簽署。");return;
  }
  if(!photo){setError("請重新上載個人照片。");return;}
  setBusy(true);
  try{
    const payload=new FormData();
    payload.set("action","submit");payload.set("token",token);
    payload.set("payload",JSON.stringify(data));
    payload.set("photo",photo);
    const response=await fetch("/api/participant-onboarding",{method:"POST",body:payload});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||"提交未能完成。");
    setStatus("submitted");window.scrollTo({top:0,behavior:"smooth"});
  }catch(err){setError(err instanceof Error?err.message:"提交失敗。");}
  finally{setBusy(false);}
 }
 if(status==="loading")return <section className={styles.center}><p>正在驗證邀請連結…</p></section>;
 if(status==="invalid")return <section className={styles.center}><h1>邀請連結無效或已過期。</h1><p>請聯絡 <a href="mailto:info@hinfinityhk.com">info@hinfinityhk.com</a> 取得最新參加者連結。</p></section>;
 if(status==="submitted")return <section className={styles.center}><span className={styles.kicker}>SUBMISSION RECEIVED</span><h1>收到。準備一齊開始。</h1><p>你嘅資料、照片、同意選擇同電子簽署已提交到 H Infinity 內部 Notion Application Record。</p><p>如需更正資料或更改公開使用授權，請聯絡 info@hinfinityhk.com。</p></section>;
 return <div className={styles.wrap}>
  <header className={styles.hero}>
   <span className={styles.kicker}>H INFINITY / COHORT 02 / PARTICIPANT ONLY</span>
   <h1>正式開始之前，<br/><strong>我哋想認識多你一點。</strong></h1>
   <p>兩個部分：先填參加者資料，再閱讀並簽署 Consent。每位參加者都要獨立填一次，包括同一團隊嘅組員。</p>
   <div className={styles.progress}><span className={step===1?styles.active:""}>01 — YOUR PROFILE</span><span className={step===2?styles.active:""}>02 — YOUR CONSENT</span></div>
  </header>
  <div className={styles.panel}>
   {step===1?<form onSubmit={toStepTwo}>
    <div className={styles.heading}><span>01 / PARTICIPANT INFORMATION</span><h2>介紹一下自己。</h2><p>唔需要寫得太正式，我哋想了解你真實嘅興趣同想法。</p></div>
    <div className={styles.grid}>
      <label className={styles.field}>中文姓名 <b>*</b><input required maxLength={100} value={data.chineseName} onChange={e=>change("chineseName",e.target.value)}/></label>
      <label className={styles.field}>English Name <b>*</b><input required maxLength={100} value={data.englishName} onChange={e=>change("englishName",e.target.value)}/></label>
      <label className={styles.field}>聯絡電郵 <b>*</b><input required type="email" value={data.email} readOnly aria-readonly="true" title="電郵以邀請紀錄為準；需更改請聯絡團隊。"/></label>
      <label className={styles.field}>聯絡電話 <b>*</b><input required type="tel" minLength={8} maxLength={30} value={data.phone} onChange={e=>change("phone",e.target.value)}/></label>
      <label className={styles.field+" "+styles.full}>所屬團隊／項目名稱（如適用）<input maxLength={150} value={data.teamName} onChange={e=>change("teamName",e.target.value)}/></label>
    </div>
    <label className={styles.field}>Biography｜個人簡介（約 150 字／words）
      <textarea required minLength={20} maxLength={1500} rows={5} value={data.biography} onChange={e=>change("biography",e.target.value)} placeholder="你嘅興趣、生活背景，或者最近有啲咩香港文化同社區議題令你好奇？"/>
      <small>{data.biography.length} / 1500 characters（建議約 150 字）</small>
    </label>
    <label className={styles.field}>Profile Photo｜個人照片 <b>*</b><input required type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/><small>清晰正面或半身照，JPG／PNG／WEBP，最多 5MB。是否用於公開宣傳由你下一頁決定。</small></label>
    <div className={styles.heading}><span>02 / FOOD & EMERGENCY</span><h2>照顧好大家。</h2><p>以下資料會記錄到 H Infinity 嘅內部 Notion，供活動安排及緊急聯絡使用。</p></div>
    <fieldset className={styles.fieldset}><legend>飲食要求 Dietary Preference <b>*</b></legend><div className={styles.options}>{dietOptions.map(([value,label])=><label key={value}><input type="checkbox" checked={data.dietary.includes(value)} onChange={()=>toggleDiet(value)}/>{label}</label>)}</div></fieldset>
    <label className={styles.field}>食物敏感 Food Allergies（如無可留空）<textarea rows={2} maxLength={1000} value={data.allergies} onChange={e=>change("allergies",e.target.value)} placeholder="食物種類、敏感程度及注意事項"/></label>
    <div className={styles.grid}>
     <label className={styles.field}>緊急聯絡人姓名 <b>*</b><input required maxLength={100} value={data.emergencyName} onChange={e=>change("emergencyName",e.target.value)}/></label>
     <label className={styles.field}>與參加者關係 <b>*</b><input required maxLength={100} value={data.emergencyRelationship} onChange={e=>change("emergencyRelationship",e.target.value)}/></label>
     <label className={styles.field+" "+styles.full}>緊急聯絡人電話 <b>*</b><input required type="tel" minLength={8} maxLength={30} value={data.emergencyPhone} onChange={e=>change("emergencyPhone",e.target.value)}/></label>
    </div>
    <p className={styles.note}>請預先通知緊急聯絡人已提供其資料。緊急聯絡資料不會用作宣傳。</p>
    {error&&<p className={styles.error} role="alert">{error}</p>}
    <button type="submit" className={styles.primary}>下一步：同意事項及簽署 →</button>
   </form>:<form onSubmit={submit}>
    <div className={styles.heading}><span>03 / CONSENT & SIGNATURE</span><h2>你嘅影像，你自己決定。</h2><p>公開授權有兩項獨立選擇。選擇「不同意」唔會令你失去參加資格。</p></div>
    <div className={styles.privacy}><h3>活動紀錄及內部使用</h3><p>計劃期間可能進行攝影、錄影、錄音，作項目紀錄、活動行政、內部檢討及必要嘅資助報告。可識別身份嘅影像、聲音或個人簡介如要對外宣傳，會按你以下同意選項處理。</p></div>
    <fieldset className={styles.fieldset}><legend>公開宣傳及成果展示 Media Consent <b>*</b></legend><p>是否同意香港籽鷂文化喺官方網站、社交媒體、計劃回顧、海報、招募宣傳、報告及媒體介紹中，使用你可識別嘅肖像、聲音、姓名或訪問內容？</p><div className={styles.options}><label><input type="radio" name="media" checked={data.mediaConsent===true} onChange={()=>change("mediaConsent",true)}/>我同意 I consent</label><label><input type="radio" name="media" checked={data.mediaConsent===false} onChange={()=>change("mediaConsent",false)}/>我不同意 I do not consent</label></div></fieldset>
    <fieldset className={styles.fieldset}><legend>Biography / Profile Photo 公開使用 <b>*</b></legend><p>是否授權 H Infinity 對外刊登本表提供嘅 Biography 同個人照片，作參加者介紹及相關宣傳？</p><div className={styles.options}><label><input type="radio" name="profile" checked={data.profileConsent===true} onChange={()=>change("profileConsent",true)}/>同意公開 Public use permitted</label><label><input type="radio" name="profile" checked={data.profileConsent===false} onChange={()=>change("profileConsent",false)}/>只供內部使用 Internal use only</label></div></fieldset>
    <div className={styles.privacy}><h3>個人資料使用及更正</h3><p>資料由香港籽鷂文化作 H Infinity 參加者管理、飲食安排、緊急聯絡及經另外授權嘅宣傳用途。包括照片、食物敏感及緊急聯絡資料，均會記錄於 H Infinity 受權限控制嘅內部 Notion Application 頁面，供相關授權工作人員處理。Notion 作為第三方服務供應商會處理相關資料。資料不會出售予第三方。</p><p>你可透過 info@hinfinityhk.com 要求查閱、更正資料或撤回日後公開使用授權；已發布嘅素材會於合理可行範圍內處理。</p><p>詳情參閱 <a href="/privacy" target="_blank" rel="noopener noreferrer">網站私隱及個人資料政策</a>。</p></div>
    <div className={styles.checks}><label><input required type="checkbox" checked={data.privacyAcknowledged} onChange={e=>change("privacyAcknowledged",e.target.checked)}/>我已閱讀並理解資料收集、活動紀錄及公開使用授權安排。</label><label><input required type="checkbox" checked={data.accurateInfoDeclared} onChange={e=>change("accurateInfoDeclared",e.target.checked)}/>我確認填寫資料真確，並知道可向 H Infinity 查詢或修改。</label></div>
    <label className={styles.field}>電子簽署 Electronic Signature <b>*</b><input required maxLength={100} value={data.signatureName} onChange={e=>change("signatureName",e.target.value)} placeholder="填寫同上面一致嘅中文或英文姓名"/><small>提交時會記錄姓名、簽署時間及 Consent 條款版本。未成年參加者應另行取得監護人確認。</small></label>
    {error&&<p className={styles.error} role="alert">{error}</p>}
    <div className={styles.actions}><button type="button" className={styles.secondary} onClick={()=>{setError("");setStep(1);}}>← 返回修改</button><button type="submit" className={styles.primary} disabled={busy}>{busy?"提交中…":"簽署並提交 →"}</button></div>
   </form>}
  </div>
  <p className={styles.footer}>H Infinity Cohort 02 · Hong Kong Culture Limited · PARTICIPANT ONLY</p>
 </div>;
}
