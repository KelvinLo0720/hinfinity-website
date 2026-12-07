import crypto from "node:crypto";
import { Resend } from "resend";

import { NextResponse } from "next/server";
import { z } from "zod";
import { notionJson, getNotionToken, paragraph, heading2, heading3 } from "@/lib/notion-applications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NOTION_VERSION = "2026-03-11";
const NOTION_BASE = "https://api.notion.com/v1";
const CONSENT_VERSION = "cohort02-2026-11-v2-safety";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const schema = z.object({
  chineseName: z.string().trim().min(1).max(100),
  englishName: z.string().trim().min(1).max(100),
  email: z.email(),
  phone: z.string().trim().min(8).max(30),
  teamName: z.string().trim().max(150),
  biography: z.string().trim().min(1).max(150),
  dietary: z.array(z.enum(["none", "vegetarian", "vegan", "no-beef", "no-pork", "other"])).min(1),
  allergies: z.string().trim().max(1000),
  emergencyName: z.string().trim().min(1).max(100),
  emergencyRelationship: z.string().trim().min(1).max(100),
  emergencyPhone: z.string().trim().min(8).max(30),
  mediaConsent: z.literal(true),
  profileConsent: z.literal(true),
  safetyAcknowledged: z.literal(true),
  privacyAcknowledged: z.literal(true),
  accurateInfoDeclared: z.literal(true),
  signatureName: z.string().trim().min(1).max(100)
});

type SignedInvite = { pageId: string; memberId: string; email: string; chineseName: string; englishName: string; exp: number };

// Correct names for previously issued, still-valid invitations.
// Match the authenticated application and recipient, never an unverified user input.
function correctedInviteNames(invite: SignedInvite): Pick<SignedInvite, "chineseName" | "englishName"> {
  const pageId = invite.pageId.replaceAll("-", "").toLowerCase();
  const email = invite.email.trim().toLowerCase();
  if (pageId === "4139c8b2debf812884c1fd29eb60e9c5") {
    if (email === "chuiyingshum@gmail.com") return { chineseName: "岑翠莹", englishName: "CEN CUIYING" };
    if (email === "cnc.eileen@gmail.com") return { chineseName: "陳寧靜", englishName: "CHAN NING CHING, EILEEN" };
  }
  return { chineseName: invite.chineseName, englishName: invite.englishName };
}


function reject(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}
function verifyInvite(raw: unknown): SignedInvite | null {
  const secret = process.env.PARTICIPANT_ONBOARDING_SIGNING_SECRET;
  if (!secret || secret.length < 32 || typeof raw !== "string" || raw.length > 1500) return null;
  const pieces = raw.split(".");
  if (pieces.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(pieces[0]) || !/^[a-f0-9]{64}$/.test(pieces[1])) return null;
  const expected = crypto.createHmac("sha256", secret).update(pieces[0]).digest("hex");
  if (!crypto.timingSafeEqual(Buffer.from(pieces[1], "hex"), Buffer.from(expected, "hex"))) return null;
  try {
    const obj: unknown = JSON.parse(Buffer.from(pieces[0], "base64url").toString("utf8"));
    if (!obj || typeof obj !== "object") return null;
    const x = obj as Record<string, unknown>;
    if (
      typeof x.pageId !== "string" ||
      !/^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(x.pageId) ||
      typeof x.memberId !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(x.memberId) ||
      typeof x.email !== "string" || !z.email().safeParse(x.email).success ||
      typeof x.chineseName !== "string" || !z.string().trim().min(1).max(100).safeParse(x.chineseName).success ||
      typeof x.englishName !== "string" || !z.string().trim().min(1).max(100).safeParse(x.englishName).success ||
      typeof x.exp !== "number" || !Number.isSafeInteger(x.exp) ||
      x.exp * 1000 <= Date.now()
    ) return null;
    return { pageId: x.pageId, memberId: x.memberId, email: x.email, chineseName: x.chineseName.trim(), englishName: x.englishName.trim(), exp: x.exp };
  } catch { return null; }
}
function secureOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const local = new URL(request.url).origin;
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  return origin === local || (!!configured && origin === new URL(configured).origin);
}
function validImage(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/png") return [137,80,78,71,13,10,26,10].every((b,i) => bytes[i] === b);
  if (type === "image/webp") return Buffer.from(bytes.subarray(0,4)).toString() === "RIFF" && Buffer.from(bytes.subarray(8,12)).toString() === "WEBP";
  return false;
}
function marker(invite: SignedInvite) {
  return "Onboarding Member ID: " + invite.memberId;
}
async function listMemberMarkers(pageId: string) {
  let cursor: string | undefined;
  const found = new Set<string>();
  // A large team application may have other application blocks; scan all pages.
  for (let i = 0; i < 30; i++) {
    const path = "/blocks/" + pageId + "/children?page_size=100" + (cursor ? "&start_cursor=" + encodeURIComponent(cursor) : "");
    const response = await notionJson<{ results: any[]; has_more: boolean; next_cursor: string | null }>(path);
    for (const block of response.results || []) {
      if (block.type !== "heading_3") continue;
      const text = (block.heading_3?.rich_text || []).map((t: any) => t.plain_text || t.text?.content || "").join("");
      if (text.startsWith("Onboarding Member ID: ")) found.add(text.slice("Onboarding Member ID: ".length));
    }
    if (!response.has_more) return found;
    if (!response.next_cursor) throw new Error("Notion returned incomplete pagination.");
    cursor = response.next_cursor;
  }
  throw new Error("Application page too long to verify previous onboarding entries.");
}
async function ensureApplication(pageId: string) {
  const page = await notionJson<{
    parent?: { type: string; data_source_id?: string };
    archived?: boolean;
    properties?: Record<string, { type?: string; number?: number }>;
  }>("/pages/" + pageId);
  if (page.archived || page.parent?.type !== "data_source_id") throw new Error("Not a current application record.");
  const { resolveApplicationsDataSourceId } = await import("@/lib/notion-applications");
  if (page.parent.data_source_id !== await resolveApplicationsDataSourceId()) throw new Error("Not in Applications data source.");
  const teamSize = page.properties?.["Team Size"]?.number;
  if (!Number.isInteger(teamSize) || !teamSize || teamSize < 1 || teamSize > 5) {
    throw new Error("Team Size must be between 1 and 5 before issuing an onboarding invitation.");
  }
  return teamSize;
}
async function syncTeamProgress(pageId: string, teamSize: number) {
  // Always recalculate from saved Notion member blocks, never from request claims.
  const completed = await listMemberMarkers(pageId);
  const count = Math.min(completed.size, teamSize);
  const label = count + "/" + teamSize + (count === teamSize ? " · Complete" : " · In progress");
  await notionJson("/pages/" + pageId, {
    method: "PATCH",
    body: JSON.stringify({ properties: { "Onboarding Progress": { rich_text: [{ text: { content: label } }] } } })
  });
  return { completed: count, total: teamSize };
}
async function uploadImage(file: File, bytes: Uint8Array) {
  const authorization = "Bearer " + getNotionToken();
  const filename = "Participant_Profile_" + crypto.randomUUID() +
    ({ "image/jpeg":".jpg", "image/png":".png", "image/webp":".webp" } as Record<string,string>)[file.type];
  const createdResponse = await fetch(NOTION_BASE + "/file_uploads", {
    method: "POST",
    headers: { Authorization: authorization, "Notion-Version": NOTION_VERSION, "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "single_part", filename, content_type: file.type }),
    cache: "no-store"
  });
  const created = await createdResponse.json();
  if (!createdResponse.ok || !created.upload_url) throw new Error("Notion photo upload creation failed.");
  const form = new FormData();
  form.append("file", file, filename);
  const response = await fetch(created.upload_url, {
    method: "POST", headers: { Authorization: authorization, "Notion-Version": NOTION_VERSION },
    body: form, cache: "no-store"
  });
  const uploaded = await response.json();
  if (!response.ok || uploaded.status !== "uploaded") throw new Error("Notion photo upload failed.");
  return uploaded.id as string;
}
function line(label: string, value: string) { return paragraph(label + "：" + value); }

async function sendOnboardingReceipt(invite: SignedInvite, v: z.infer<typeof schema>, signedAt: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("Onboarding receipt skipped: RESEND_API_KEY is not configured.");
    return;
  }
  const notionUrl = "https://www.notion.so/" + invite.pageId.replaceAll("-", "");
  const submittedAt = new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false
  }).format(new Date(signedAt));
  const subject = "H Infinity Cohort 02｜Participant Onboarding 已成功提交｜" + v.chineseName;
  const text = [
    v.chineseName + " 您好：",
    "",
    "我們已收到您的 H Infinity Cohort 02 Participant Onboarding 表格、Consent 及電子簽署。",
    "以下為您的提交確認副本；完整資料及照片已儲存於 H Infinity 的受權限控制系統。",
    "",
    "中文姓名：" + v.chineseName,
    "English Name：" + v.englishName,
    "聯絡電郵：" + v.email,
    "所屬團隊／項目：" + (v.teamName || "未提供"),
    "Biography：" + v.biography,
    "",
    "Media Consent：已同意",
    "Biography／Profile Photo 公開使用：已同意",
    "活動安全確認：已確認",
    "私隱聲明及資料真確聲明：已確認",
    "電子簽署姓名：" + v.signatureName,
    "Consent 條款版本：" + CONSENT_VERSION,
    "提交時間（香港時間）：" + submittedAt,
    "",
    "為保障個人私隱，食物敏感、聯絡電話、緊急聯絡人資料及個人照片不會在電郵中重複傳送。",
    "如需更正資料，請聯絡 info@hinfinityhk.com。",
    "",
    "H Infinity 團隊",
    "香港籽鷂文化 Hong Kong Culture Limited"
  ].join("\n");
  const sender = process.env.APPLICATION_CONFIRMATION_FROM || "H Infinity <info@hinfinityhk.com>";
  const resend = new Resend(apiKey);
  // The copy for the participant is CC'd to the same internal address as the original application flow.
  // Do not attach signed invitation URLs, emergency contacts or uploaded profile photos.
  const { error } = await resend.emails.send({
    from: sender,
    to: v.email,
    cc: "info@hinfinityhk.com",
    replyTo: "info@hinfinityhk.com",
    subject,
    text: text + "\n\n內部申請紀錄／Internal Notion record (staff access only)：\n" + notionUrl
  }, {
    idempotencyKey: "participant-onboarding-receipt/" + invite.pageId.replaceAll("-", "") + "/" + invite.memberId
  });
  if (error) throw new Error("Resend onboarding receipt error: " + error.message);
}

export async function POST(request: Request) {
  if (!secureOrigin(request)) return reject("Invalid origin", 403);
  if (!process.env.NOTION_API_KEY || !process.env.PARTICIPANT_ONBOARDING_SIGNING_SECRET) {
    return reject("Onboarding 尚未設定完成，請聯絡團隊。", 503);
  }
  try {
    const form = await request.formData();
    const invite = verifyInvite(form.get("token"));
    if (!invite) return reject("邀請連結無效或已過期。", 403);
    const teamSize = await ensureApplication(invite.pageId);
    const correctedNames = correctedInviteNames(invite);
    const existing = await listMemberMarkers(invite.pageId);
    if (form.get("action") === "check") {
      return NextResponse.json({ valid: true, submitted: existing.has(invite.memberId), email: invite.email, chineseName: correctedNames.chineseName, englishName: correctedNames.englishName }, {
        headers: { "Cache-Control": "no-store" }
      });
    }
    if (form.get("action") !== "submit") return reject("Invalid action.");
    if (existing.has(invite.memberId)) return reject("你已經完成提交，無需重複填寫。", 409);
    const raw = form.get("payload");
    if (typeof raw !== "string" || raw.length > 16000) return reject("資料格式不正確。");
    let obj: unknown;
    try { obj = JSON.parse(raw); } catch { return reject("資料格式不正確。"); }
    const parsed = schema.safeParse(obj);
    if (!parsed.success) return reject("請檢查必填資料、授權選擇及電子簽署。");
    const v = parsed.data;
    if (v.email.toLowerCase() !== invite.email.toLowerCase() || v.chineseName !== correctedNames.chineseName || v.englishName !== correctedNames.englishName) return reject("參加者資料與專屬邀請連結不一致，請檢查連結。", 403);
    if (v.signatureName !== v.chineseName && v.signatureName !== v.englishName) return reject("簽署姓名須與填寫資料一致。");
    if (v.dietary.includes("none") && v.dietary.length > 1) return reject("飲食要求選項互相衝突。");
    const photo = form.get("photo");
    if (!(photo instanceof File) || photo.size < 1 || photo.size > MAX_IMAGE_BYTES) return reject("個人照片必須為 5MB 或以下。");
    if (!["image/jpeg","image/png","image/webp"].includes(photo.type)) return reject("只接受 JPG、PNG 或 WEBP。");
    const bytes = new Uint8Array(await photo.arrayBuffer());
    if (!validImage(bytes, photo.type)) return reject("個人照片格式無效。");

    const uploadId = await uploadImage(photo, bytes);
    const signedAt = new Date().toISOString();
    const blocks = [
      heading2("Participant Onboarding｜" + v.chineseName),
      heading3(marker(invite)),
      line("中文姓名", v.chineseName),
      line("English Name", v.englishName),
      line("Email", v.email),
      line("電話", v.phone),
      line("團隊／項目名稱", v.teamName || "未提供"),
      line("Biography", v.biography),
      {
        object: "block", type: "image",
        image: { type: "file_upload", file_upload: { id: uploadId }, caption: [{ type:"text", text:{content:"Profile Photo｜" + v.chineseName} }] }
      },
      line("飲食要求", v.dietary.join(", ")),
      line("食物敏感", v.allergies || "無申報"),
      line("緊急聯絡人", v.emergencyName),
      line("緊急聯絡人關係", v.emergencyRelationship),
      line("緊急聯絡電話", v.emergencyPhone),
      line("公開媒體宣傳使用授權", v.mediaConsent ? "同意" : "不同意"),
      line("Biography 及照片公開使用授權", v.profileConsent ? "同意" : "不同意"),
      line("活動安全及參加者責任確認", v.safetyAcknowledged ? "已閱讀、理解及同意遵守" : "未確認"),
      line("私隱聲明確認", "已閱讀及確認"),
      line("資料真確聲明", "已確認"),
      line("電子簽署姓名", v.signatureName),
      line("Consent 條款版本", CONSENT_VERSION),
      line("簽署及提交時間（UTC）", signedAt)
    ];
    const savedBlocks = await notionJson<{ results: Array<{ id: string; type: string }> }>("/blocks/" + invite.pageId + "/children", {
      method: "PATCH", body: JSON.stringify({ children: blocks })
    });
    // Point the existing Applications record directly to its saved Onboarding
    // heading. This avoids scrolling past recruitment answers and properties.
    // No duplicate profile data or secondary database is created.
    const onboardingHeadingId = savedBlocks.results?.find(b => b.type === "heading_2")?.id;
    if (onboardingHeadingId) {
      try {
        await notionJson("/pages/" + invite.pageId, {
          method: "PATCH",
          body: JSON.stringify({ properties: {
            "Click here to redirect ": {
              url: "https://www.notion.so/" + invite.pageId.replaceAll("-", "") + "#" + onboardingHeadingId.replaceAll("-", "")
            }
          } })
        });
      } catch (err) {
        console.error("Onboarding quick-link update failed", err instanceof Error ? err.message : "unknown");
      }
    }
    // Submission is saved before the derived progress is updated. A failed progress update
    // must not mislead the participant into submitting the same consent a second time.
    let progress = { completed: existing.size + 1, total: teamSize };
    try { progress = await syncTeamProgress(invite.pageId, teamSize); }
    catch (err) { console.error("Onboarding progress sync failed", err instanceof Error ? err.message : "unknown"); }
    // Notion is authoritative: notification errors do not invalidate a saved submission.
    try { await sendOnboardingReceipt(invite, v, signedAt); }
    catch (err) { console.error("Onboarding receipt email failed", err instanceof Error ? err.message : "unknown"); }
    return NextResponse.json({ submitted: true, progress }, { headers: { "Cache-Control":"no-store" } });
  } catch (error) {
    console.error("Onboarding submission error", error instanceof Error ? error.message : "unknown");
    return reject("暫時未能儲存資料，請稍後再試或聯絡團隊。", 500);
  }
}
