#!/usr/bin/env node
// Staff-only: create a signed individual onboarding invitation.
// Usage: PARTICIPANT_ONBOARDING_SIGNING_SECRET=<secret> node scripts/create-onboarding-invite.mjs <notion-page-id> <member-id> <participant-email> <chinese-name> <english-name> <expiry-YYYY-MM-DD>
import crypto from "node:crypto";

const [pageId,memberId,email,chineseName,englishName,date]=process.argv.slice(2);
const secret=process.env.PARTICIPANT_ONBOARDING_SIGNING_SECRET;
if(!secret||secret.length<32)throw new Error("PARTICIPANT_ONBOARDING_SIGNING_SECRET must be >=32 characters");
if(!/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(pageId||""))throw new Error("Invalid Notion page ID");
if(!/^[A-Za-z0-9_-]{1,80}$/.test(memberId||""))throw new Error("Invalid unique member ID");
if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email||""))throw new Error("Invalid participant email");
if(!chineseName?.trim()||chineseName.length>100||!englishName?.trim()||englishName.length>100)throw new Error("Both participant names are required");
if(!/^\d{4}-\d{2}-\d{2}$/.test(date||""))throw new Error("Use YYYY-MM-DD");
const exp=Date.parse(date+"T23:59:59+08:00");
if(!Number.isFinite(exp)||exp<=Date.now())throw new Error("Expiry must be future");
const payload=Buffer.from(JSON.stringify({pageId,memberId,email,chineseName:chineseName.trim(),englishName:englishName.trim(),exp:Math.floor(exp/1000)})).toString("base64url");
const mac=crypto.createHmac("sha256",secret).update(payload).digest("hex");
const base=process.env.NEXT_PUBLIC_SITE_URL||"https://hinfinityhk.com";
console.log(base.replace(/\/$/,"")+"/participant-onboarding#token="+payload+"."+mac);
