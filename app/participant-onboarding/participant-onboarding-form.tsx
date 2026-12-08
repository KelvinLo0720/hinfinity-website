"use client";

import { useEffect, useState, type FormEvent } from "react";
import styles from "./participant-onboarding.module.css";

type Values = {
 chineseName:string; englishName:string; email:string; phone:string;
 teamName:string; biography:string; dietary:string[]; allergies:string;
 emergencyName:string; emergencyRelationship:string; emergencyPhone:string;
 mediaConsent:boolean; profileConsent:boolean; safetyAcknowledged:boolean;
 privacyAcknowledged:boolean; accurateInfoDeclared:boolean;
 signatureName:string;
};
const empty:Values={
 chineseName:"",englishName:"",email:"",phone:"",teamName:"",biography:"",
 dietary:["none"],allergies:"",emergencyName:"",emergencyRelationship:"",
 emergencyPhone:"",mediaConsent:false,profileConsent:false,
 privacyAcknowledged:false,accurateInfoDeclared:false,safetyAcknowledged:false,signatureName:""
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
 const [demo,setDemo]=useState(false);
 const [status,setStatus]=useState<"loading"|"invalid"|"ready"|"submitted">("loading");
 const [step,setStep]=useState<1|2>(1);
 const [data,setData]=useState<Values>(empty);
 const [photo,setPhoto]=useState<File|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 function change<K extends keyof Values>(key:K,value:Values[K]){setData(prev=>({...prev,[key]:value}));}
 useEffect(()=>{
  // Browser-only demo. Never sends any data to the onboarding API.
  if(new URLSearchParams(window.location.search).get("demo")==="1"){
   setDemo(true);
   setData({...empty,chineseName:"測試參加者",englishName:"Demo Participant",email:"demo@example.com"});
   setStatus("ready");
   return;
  }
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
     setData(prev=>({...prev,email:v.email||"",chineseName:v.chineseName||"",englishName:v.englishName||""}));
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
  if(!data.mediaConsent||!data.profileConsent||!data.safetyAcknowledged){setError("請先閱讀並勾選公開使用授權及活動安全確認事項。");return;}
  if(data.signatureName.trim()!==data.chineseName.trim()&&data.signatureName.trim()!==data.englishName.trim()){
   setError("請輸入同個人資料一致嘅中文或英文姓名作電子簽署。");return;
  }
  if(!photo){setError("請重新上載個人照片。");return;}
  if(demo){
   // Local success screen only; no network request, Notion write or email.
   setStatus("submitted");window.scrollTo({top:0,behavior:"smooth"});return;
  }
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
 if(status==="submitted"&&demo)return <section className={styles.center}><span className={styles.kicker}>DEMO COMPLETED / NO DATA SAVED</span><h1>示範流程完成！</h1><p>呢個係測試畫面，所有填寫資料、相片及簽署都冇提交或儲存。</p><p><a href="/participant-onboarding?demo=1">重新體驗 Demo →</a></p></section>;
 if(status==="submitted")return <section className={styles.center}><span className={styles.kicker}>SUBMISSION RECEIVED</span><h1>收到。準備一齊開始。</h1><p>你嘅參加者資料、照片、同意選擇及電子簽署已成功提交。我哋期待同你一齊展開 H Infinity 嘅文化實踐旅程！</p><p>如需更正資料或更改公開使用授權，請聯絡 info@hinfinityhk.com。</p></section>;
 return <div className={styles.wrap}>
  {demo&&<div className={styles.privacy} role="status"><strong>DEMO MODE｜示範表格</strong><p>只供體驗填寫流程，資料唔會送出、儲存或加入正式參加者紀錄。請勿輸入真實個人資料。</p></div>}
  <header className={styles.hero}>
   <span className={styles.kicker}>H INFINITY / COHORT 02 / PARTICIPANT ONLY</span>
   <h1>正式開始之前，<br/><strong>我哋想認識多你一點。</strong></h1>
   <p>兩個部分：先填參加者資料，再閱讀並簽署 Consent。每位參加者都要獨立填一次，包括同一團隊嘅組員。</p>
   <div className={styles.progress}><span className={step===1?styles.active:""}>01 — YOUR PROFILE</span><span className={step===2?styles.active:""}>02 — YOUR CONSENT</span></div>
  </header>
  <div className={styles.panel}>
   {step===1?<form onSubmit={toStepTwo}>
    <div className={styles.heading}><span>01 / PARTICIPANT INFORMATION</span><h2>介紹一下自己。</h2><p>唔需要寫得太正式，我哋想了解你真實嘅興趣同想法。</p></div>
    <div className={styles.privacy} role="status"><h3>{demo?"示範參加者資料":"呢份係你嘅專屬表格"}</h3><p><strong>{data.chineseName}（{data.englishName}）</strong></p><p>{demo?"以下為虛構示範身份，讓你體驗正式表格流程。":"以下姓名及電郵已根據你嘅個人邀請連結確認。請核對是否本人；如果姓名有誤，請勿替其他人填寫，並聯絡 H Infinity 團隊。"}</p></div>
    <div className={styles.grid}>
      <label className={styles.field}>中文姓名 <b>*</b><input required maxLength={100} value={data.chineseName} readOnly aria-readonly="true" title="姓名已綁定個人邀請連結，如需更正請聯絡團隊。"/></label>
      <label className={styles.field}>English Name <b>*</b><input required maxLength={100} value={data.englishName} readOnly aria-readonly="true" title="姓名已綁定個人邀請連結，如需更正請聯絡團隊。"/></label>
      <label className={styles.field}>聯絡電郵 <b>*</b><input required type="email" value={data.email} readOnly aria-readonly="true" title="電郵以邀請紀錄為準；需更改請聯絡團隊。"/></label>
      <label className={styles.field}>聯絡電話 <b>*</b><input required type="tel" minLength={8} maxLength={30} value={data.phone} onChange={e=>change("phone",e.target.value)}/></label>
      <label className={styles.field+" "+styles.full}>所屬團隊／項目名稱（如適用）<input maxLength={150} value={data.teamName} onChange={e=>change("teamName",e.target.value)}/></label>
    </div>
    <label className={styles.field}>Biography｜個人簡介（最多 150 字）
      <textarea required minLength={1} maxLength={150} rows={5} value={data.biography} onChange={e=>change("biography",e.target.value)} placeholder="簡單介紹你自己、興趣或關心嘅文化議題，讓 Mentor / Advisor 事前認識你。"/>
      <small>{data.biography.length} / 150 字（上限 150 字，無最低字數要求）。此簡介主要供 Mentor／Advisor 於活動開始前認識你、了解你嘅興趣及背景。</small>
    </label>
    <label className={styles.field}>Profile Photo｜個人照片 <b>*</b><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)}/><small>清晰正面或半身照，JPG／PNG／WEBP，最多 5MB。是否用於公開宣傳由你下一頁決定。</small></label>
    <div className={styles.heading}><span>02 / FOOD & EMERGENCY</span><h2>照顧好大家。</h2><p>以下資料只用於活動安排、飲食協調及必要時嘅緊急聯絡，不會作公開宣傳。</p></div>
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
    <div className={styles.heading}><span>03 / CONSENT & SIGNATURE</span><h2>每個故事，都值得被好好記錄。</h2><p>H Infinity 會記錄計劃嘅真實實踐過程。請先細閱攝錄及公開使用範圍，再逐項勾選確認授權。</p></div>
    <div className={styles.privacy}><h3>活動紀錄及內部使用</h3><p>計劃期間可能進行攝影、錄影、錄音，作項目紀錄、活動行政、內部檢討及必要嘅資助報告。可識別身份嘅影像、聲音或個人簡介如要對外宣傳，會按你以下授權範圍處理。</p></div>
    <fieldset className={styles.fieldset}><legend>公開宣傳及成果展示 Media Consent <b>*</b></legend><p>我明白並同意香港籽鷂文化於 H Infinity 相關官方網站、社交媒體、活動回顧、海報、招募宣傳、成果報告及媒體介紹中，使用可辨認本人身份嘅肖像、聲音、姓名或訪問內容。</p><div className={styles.checks}><label><input type="checkbox" required checked={data.mediaConsent} onChange={e=>change("mediaConsent",e.target.checked)}/>我已閱讀以上用途，並明確同意相關攝錄及公開使用。 I have read and consent to this use.</label></div></fieldset>
    <fieldset className={styles.fieldset}><legend>Biography / Profile Photo 公開使用 <b>*</b></legend><p>我同意 H Infinity 將本表提交嘅個人簡介及相片，用於參加者介紹、計劃相關官方宣傳、成果展示及項目刊物。</p><div className={styles.checks}><label><input type="checkbox" required checked={data.profileConsent} onChange={e=>change("profileConsent",e.target.checked)}/>我已閱讀以上用途，並明確同意公開使用我的 Biography 及 Profile Photo。 I consent to public use.</label></div></fieldset>
    <div className={styles.privacy}><h3>個人資料使用及更正</h3><p>資料由香港籽鷂文化作 H Infinity 參加者管理、飲食安排、緊急聯絡及經另外授權嘅宣傳用途。包括照片、食物敏感及緊急聯絡資料，均會記錄於受權限控制嘅 H Infinity 內部管理系統，僅供獲授權嘅工作人員按需要處理。資料不會出售予第三方。</p><p>如你對攝錄或公開使用有任何疑問，請在提交前聯絡 info@hinfinityhk.com。你亦可申請查閱、更正資料或撤回日後公開使用授權；已發布嘅素材會於合理可行範圍內處理。</p><p>詳情參閱 <a href="/privacy" target="_blank" rel="noopener noreferrer">網站私隱及個人資料政策</a>。</p></div>
    <fieldset className={styles.fieldset}><legend>活動安全及參加者責任 <b>*</b></legend>
     <p>為確保大家能夠安心參與 H Infinity，請細閱以下事項：</p>
     <p><strong>1. 個人財物</strong></p>
     <p>參加者應自行妥善保管個人財物，包括手機、電腦、相機及其他隨身物品。活動期間如有遺失或損壞，請盡快通知工作人員。</p>
     <p><strong>2. 個人安全</strong></p>
     <p>參加者應留意自身安全及現場環境，特別是在戶外活動、社區考察、實地研究及項目測試期間，並遵守場地規則及工作人員的合理安全指示。</p>
     <p><strong>3. 健康及身體狀況</strong></p>
     <p>參加者應按自身健康及身體狀況判斷是否適合參與個別活動。如感到不適、受傷，或遇到任何安全問題，應立即通知工作人員，以便安排適切協助。</p>
     <p><strong>4. 個人行為及對他人的尊重</strong></p>
     <p>參加者應以負責任及尊重他人的態度參與活動，避免作出可能危及自己或他人安全的行為，並尊重社區居民、活動場地及公共設施。</p>
     <p><strong>5. 主辦方的責任</strong></p>
     <p>香港籽鷂文化會在合理可行範圍內採取適當的活動安全措施。參加者須為其個人行為及財物保管承擔合理責任。任何事故或損失的責任，將按實際情況及適用法律處理。</p>
     <div className={styles.checks}><label><input required type="checkbox" checked={data.safetyAcknowledged} onChange={e=>change("safetyAcknowledged",e.target.checked)}/>我已閱讀並理解上述活動安全及參加者責任事項，並同意在參與 H Infinity 期間遵守相關安排。</label></div>
    </fieldset>
    <div className={styles.checks}><label><input required type="checkbox" checked={data.privacyAcknowledged} onChange={e=>change("privacyAcknowledged",e.target.checked)}/>我已閱讀並理解資料收集、活動紀錄及公開使用授權安排。</label><label><input required type="checkbox" checked={data.accurateInfoDeclared} onChange={e=>change("accurateInfoDeclared",e.target.checked)}/>我確認填寫資料真確，並知道可向 H Infinity 查詢或修改。</label></div>
    <label className={styles.field}>電子簽署 Electronic Signature <b>*</b><input required maxLength={100} value={data.signatureName} onChange={e=>change("signatureName",e.target.value)} placeholder="填寫同上面一致嘅中文或英文姓名"/><small>提交時會記錄簽署姓名、簽署時間及同意條款版本。未成年參加者應另行取得監護人確認。</small></label>
    {error&&<p className={styles.error} role="alert">{error}</p>}
    <div className={styles.actions}><button type="button" className={styles.secondary} onClick={()=>{setError("");setStep(1);}}>← 返回修改</button><button type="submit" className={styles.primary} disabled={busy}>{busy?"提交中…":demo?"完成示範（不會提交） →":"簽署並提交 →"}</button></div>
   </form>}
  </div>
  <p className={styles.footer}>H Infinity Cohort 02 · Hong Kong Culture Limited · PARTICIPANT ONLY</p>
 </div>;
}
