# H Infinity Cohort 02 — Participant Onboarding (Notion-only)

## Source of truth
The existing **Notion 9_Applications** database is the only record store for submitted form fields. Each individual participant uses a signed invite specifying:
- the EXISTING Notion Application page ID
- a unique per-participant memberId (same team: different memberIds, same pageId)
- that person's invitation email
- expiry timestamp

On successful submit, all fields, uploaded profile photo, independent consent selections, signature and timestamp are appended as **Participant Onboarding** blocks to the corresponding Application page. The original Application fields, selection decisions and team-level information are preserved. Notion page is the authoritative record. No Supabase migration or secondary onboarding database is needed.

## Required server environment
- NOTION_API_KEY, NOTION_APPLICATIONS_DATABASE_ID (already in existing application workflow)
- Optional NOTION_APPLICATIONS_DATA_SOURCE_ID (if configured)
- **PARTICIPANT_ONBOARDING_SIGNING_SECRET**: new unpredictable secret, at least 32 characters. Put only in encrypted server environment settings.
- NEXT_PUBLIC_SITE_URL (if configured; site origin for CSRF check)

## Issuing an invitation
Run locally with a trusted developer environment (never paste secret into chat or emails):

    node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"

Use the output as PARTICIPANT_ONBOARDING_SIGNING_SECRET in the backend and when creating invites. Send only the generated URL from:

    node scripts/create-onboarding-invite.mjs <NotionApplicationPageId> <UniqueMemberId> <participant@example.com> 2026-12-31

For teams, issue a separate link per person; keep team Application page ID the same. Use stable member IDs (not just a shared team reference). Raw invitation token is included in the URL fragment, stripped from the browser address on page load; never add it to Notion, server logs, public index or analytics.

## Integration and verification
- Page: /participant-onboarding (robots noindex/no-follow, no nav link).
- Endpoint: /api/participant-onboarding (POST action=check/submit).
- Verify each invite's signed Application page ID belongs to configured Applications data source; reject expiry, altered signature or mismatched email.
- Upload profile photo using Notion File Upload API and insert it into the same Application page.
- Before append, scan existing page's top-level blocks for same memberId; prevent ordinary duplicate submission.
- Media consent and Profile/Biography consent are separate independent true/false values.
- Record electronic signature and consent version. Signature is typed, not a cryptographic qualified signature.
- No new Notion database; original team record remains one.
- Existing Meta Pixel disabled on this page and page not added to sitemap.
- Test with dummy Application records, including two members submitting to the same Application.

## Pre-launch checks — REQUIRED
1. Set new signing secret on deployed environment. Do not commit it.
2. Verify Notion integration has access to 9_Applications and can PATCH child blocks, create and attach file uploads.
3. Test success end-to-end with 2 member links mapped to same application (all fields and photos appended separately).
4. Test invalid token, expired link, duplicate member submission, wrong email, wrong Application data source, oversize/non-image upload, not-consent selections.
5. Confirm Notion workspace access permissions cover emergency contacts / food allergies, as user instructed these fields be stored in Notion.
6. Have human review consent wording, under-18 process, retention rules, withdrawal/update handling before actual participant onboarding.
7. Consider adding server rate-limiting and transactional lock if simultaneous submissions under same member link are expected; Notion block append is not transactional.
8. Every successful submission recalculates the team-level `Onboarding Progress` property on the existing Applications record using the count of unique submitted member blocks versus `Team Size` (e.g. `3/4 · In progress`). No automatic change to admissions, selection or Deposit fields. If concurrent submissions cause a stale derived count, reconcile by recounting the authoritative member blocks.
9. Confirmation email and invitation email sending are not part of this PR. Successful submission has on-site confirmation. Do not claim emails sent automatically.
10. Website's general privacy page describes the old application flow: revise public notice before launch to include this onboarding data and vendor transfer.

No production write or participant invite has been sent as part of this branch.
